import { test, expect, spyOn } from "bun:test";
import http from "../convex/http";
import { captureState } from "../convex/notes";
import { getFunctionName } from "convex/server";

test("authenticated Convex capture route reserves and confirms once per user", async () => {
  const [route] = http.lookup("/api/capture", "POST");
  const rows = new Map();
  const db = {
    query: () => ({
      withIndex: (_, select) => ({
        unique: () => rows.get(select({ eq: (_, key) => key })),
      }),
    }),
    insert: (_, row) => rows.set(row.key, { ...row, _id: row.key }),
    patch: (id, fields) => Object.assign(rows.get(id), fields),
  };
  const ctx = {
    runQuery(ref, args) {
      switch (getFunctionName(ref)) {
        case "user:findByApiKey": return args.apiKey === "invalid" ? [] : [{ userId: args.apiKey }];
        case "user:internalGetSettings": return { notion: { enabled: true, databaseId: "db", token: "private-token" } };
        default: throw new Error("unexpected query");
      }
    },
    runMutation(ref, args) {
      expect(getFunctionName(ref)).toBe("notes:captureState");
      return captureState._handler({ db }, args);
    },
  };
  const call = key => route._handler(ctx, new Request("https://example.org/api/capture", {
    method: "POST", headers: { authorization: "Bearer " + key },
    body: JSON.stringify({ capture_type: "summary", content: "Selected topic" }),
  }));
  const mock = spyOn(globalThis, "fetch").mockImplementation(async (url, options) => {
    expect(url).toBe("https://api.notion.com/v1/pages");
    expect(options.headers.Authorization).toBe("Bearer private-token");
    return Response.json({ id: "abc", url: "https://www.notion.so/abc" });
  });
  try {
    expect((await call("invalid")).status).toBe(401);
    const result = await (await call("first")).json();
    expect(result.success).toBe(true);
    expect(await (await call("first")).json()).toEqual(result);
    expect(mock).toHaveBeenCalledTimes(1);
    expect((await call("second")).status).toBe(200);
    expect(mock).toHaveBeenCalledTimes(2);
    expect(JSON.stringify([...rows.values()])).not.toContain("Selected topic");
  } finally {
    mock.mockRestore();
  }
});
