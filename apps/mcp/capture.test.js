import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerCapture } from "./capture.js";
import { serveChatGPT } from "./http.js";
import { capture } from "./service.js";
import { notionAdapter } from "./notion.js";

const sample = { capture_type: "excerpt", content: "  <T>\n\t🙂  ", idempotency_key: "one" };
const page = { id: "abc", url: "https://www.notion.so/abc" };
function fixture(request, timeout) {
  const rows = new Map();
  const store = {
    reserve(key, fingerprint) {
      if (rows.has(key)) return { ...rows.get(key), owner: false };
      rows.set(key, { fingerprint });
      return { owner: true, fingerprint };
    },
    release(key) { rows.delete(key); },
    confirm(key, page) { rows.get(key).page = page; },
  };
  const adapter = notionAdapter({ databaseId: "db", token: "fake" }, request, timeout);
  return input => capture(input, ["user", "db"], store, adapter);
}

test("exact selected text, duplicate replay and conflicting key", async () => {
  const bodies = [];
  const save = fixture(async (_, options) => {
    bodies.push(JSON.parse(options.body));
    return Response.json(page);
  });
  const result = await save(sample);
  assert.equal(result.notion_url, page.url);
  assert.deepEqual(await save(sample), result);
  assert.equal((await save({ ...sample, content: "other" })).error_code, "KEY_CONFLICT");
  assert.equal(bodies.length, 1);
  assert.equal(bodies[0].children[1].paragraph.rich_text[0].text.content, sample.content);
});

test("long code splits at Unicode boundaries without losing text", async () => {
  const content = "x🙂".repeat(15000);
  let children;
  const save = fixture(async (_, opts) => {
    children = JSON.parse(opts.body).children;
    return Response.json(page);
  });
  await save({ capture_type: "code_note", content });
  assert.ok(children.length > 2);
  const parts = children.slice(1).flatMap(block => block.code.rich_text.map(t => t.text.content));
  assert.ok(parts.every(s => s.length <= 1900 && s.isWellFormed()));
  assert.equal(parts.join(""), content);
});

test("reject blank, oversized, invalid metadata and extra transcript fields", async () => {
  let calls = 0;
  const save = fixture(() => calls++);
  for (const patch of [{ content: " " }, { content: "a".repeat(60001) }, { transcript: "private" },
    { capture_type: "all" }, { source_url: "file:///tmp" }]) {
    assert.equal((await save({ ...sample, ...patch })).error_code, "INVALID_CAPTURE");
  }
  assert.equal(calls, 0);
});

test("permission errors sanitized, rate limit retries bounded", async () => {
  let calls = 0;
  const save = fixture(async () => new Response("sensitive", {
    status: ++calls === 1 ? 403 : 429, headers: { "retry-after": "0" },
  }));
  const result = await save(sample);
  assert.equal(result.error_code, "NOTION_PERMISSION_DENIED");
  assert.ok(!JSON.stringify(result).includes("sensitive"));
  assert.equal((await save(sample)).error_code, "NOTION_RATE_LIMIT");
  assert.equal(calls, 3);
});

test("timeout and concurrent retry reconcile without another create", async () => {
  let writes = 0;
  let found = false;
  const save = fixture(async (url, opts) => {
    if (url.endsWith("/query")) return Response.json({ results: found ? [page] : [] });
    writes++;
    await once(opts.signal, "abort");
    throw new Error();
  }, 15);
  const results = await Promise.all([save(sample), save(sample)]);
  assert.ok(results.every(r => r.error_code === "NOTION_UNCONFIRMED"));
  found = true;
  assert.equal((await save(sample)).notion_url, page.url);
  assert.equal(writes, 1);
});

test("streaming HTTP MCP receives only the client-selected /save summary", async t => {
  const pages = [];
  const save = fixture(async (_, opts) => {
    pages.push(JSON.parse(opts.body));
    return Response.json(page);
  });
  const backend = createServer(async (req, res) => {
    assert.equal(req.url, "/api/capture");
    assert.equal(req.headers.authorization, "Bearer fake");
    let body = "";
    for await (const chunk of req) body += chunk;
    res.end(JSON.stringify(await save(JSON.parse(body))));
  }).listen(0, "127.0.0.1");
  t.after(() => backend.close());
  await once(backend, "listening");
  process.env.PORT = "0";
  process.env.MCP_GATEWAY_SECRET = "test".repeat(10);
  const listener = serveChatGPT(() => {
    const server = new McpServer({ name: "test", version: "1" });
    registerCapture(server, "http://127.0.0.1:" + backend.address().port, "fake", 100, "chatgpt");
    return server;
  });
  t.after(() => listener.close());
  await once(listener, "listening");
  const url = new URL("http://127.0.0.1:" + listener.address().port + "/mcp");
  assert.equal((await fetch(url, { method: "POST" })).status, 401);
  const client = new Client({ name: "test", version: "1" });
  await client.connect(new StreamableHTTPClientTransport(url, {
    requestInit: { headers: { "x-mindvault-gateway": process.env.MCP_GATEWAY_SECRET } },
  }));
  t.after(() => client.close());
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map(t => t.name), ["capture_knowledge"]);
  assert.match(tools[0].description, /ask before calling/);
  const call = content => client.callTool({ name: tools[0].name, arguments: { content, capture_type: "summary" } });
  assert.equal((await call("x".repeat(101))).isError, true);
  const summary = "Use cursor pagination.";
  assert.equal((await call(summary)).structuredContent.notion_url, page.url);
  assert.equal(pages.length, 1);
  assert.equal(pages[0].properties.Source.select.name, "chatgpt");
  assert.equal(pages[0].children[1].paragraph.rich_text[0].text.content, summary);
});

test("schema inspection only retrieves database metadata", async () => {
  const adapter = notionAdapter({ token: "test", databaseId: "db" }, async (url, options) => {
    assert.equal(url, "https://api.notion.com/v1/databases/db");
    assert.equal(options.method, "GET");
    assert.equal(options.body, undefined);
    return Response.json({ properties: { Date: { type: "date" } } });
  });
  assert.equal((await adapter.describe()).properties.Date.type, "date");
});

test("Notion validation failure checks column types without repeating the write", async () => {
  const methods = [];
  const save = fixture(async (_, { method }) => {
    methods.push(method);
    if (method === "POST") return Response.json({ message: "private" }, { status: 400 });
    return Response.json({ properties: {
      Subject: { type: "title" }, Date: { type: "date" }, Source: { type: "multi_select" },
    } });
  });
  const result = await save(sample);
  assert.equal(result.error_code, "NOTION_INVALID_REQUEST");
  assert.equal(result.message, "“Source” must be Select. Add “Capture ID” as Text.");
  assert.deepEqual(methods, ["POST", "GET"]);
});

test("unavailable schema preserves the original sanitized validation failure", async () => {
  const save = fixture(async () => Response.json({ message: "private" }, { status: 400 }));
  const result = await save(sample);
  assert.equal(result.error_code, "NOTION_INVALID_REQUEST");
  assert.equal(result.message, "Check the Notion database schema and capture properties.");
});
