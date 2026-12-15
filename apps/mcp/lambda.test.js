import test from "node:test";
import assert from "node:assert/strict";
import { handler } from "./lambda.js";

const event = {
  rawPath: "/mcp", requestContext: { http: { method: "POST" } },
  headers: { accept: "application/json, text/event-stream", "content-type": "application/json" },
};
async function call(method, params) {
  const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method, params });
  const response = await handler({ ...event, body });
  assert.equal(response.statusCode, 200);
  return JSON.parse(response.body).result;
}

test("Lambda exposes only capture and gates writes to a one-hour test window", async () => {
  const original = globalThis.fetch;
  const previous = process.env;
  process.env = { ...previous, MYNOTES_API_URL: "https://test.convex.site", MYNOTES_API_KEY: "example", TEST_WRITES_FROM: "" };
  let calls = 0;
  globalThis.fetch = async (url, options) => {
    calls++;
    assert.equal(url, "https://test.convex.site/api/capture");
    assert.equal(options.headers.Authorization, "Bearer example");
    return Response.json({ success: true, status: "saved", notion_page_id: "test",
      title: "Test", notion_url: "https://www.notion.so/example" });
  };
  try {
    assert.equal((await handler({})).statusCode, 404);
    assert.equal((await handler({ ...event, body: "x".repeat(102401) })).statusCode, 413);
    const init = await call("initialize", { protocolVersion: "2025-06-18",
      clientInfo: { name: "test", version: "1" }, capabilities: {} });
    assert.equal(init.serverInfo.name, "MindVault");
    assert.deepEqual((await call("tools/list", {})).tools.map(t => t.name), ["capture_knowledge"]);
    const save = () => call("tools/call", { name: "capture_knowledge",
      arguments: { content: "example", capture_type: "excerpt" } });
    assert.equal((await save()).structuredContent.error_code, "WRITES_DISABLED");
    process.env.TEST_WRITES_FROM = new Date(Date.now() - 3700000).toISOString();
    assert.equal((await save()).isError, true);
    assert.equal(calls, 0);
    process.env.TEST_WRITES_FROM = new Date().toISOString();
    assert.equal((await save()).structuredContent.status, "saved");
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = original;
    process.env = previous;
  }
});
