// AWS Lambda Function URL (payload v2). Separate from the OAuth-gated HTTP server.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { registerCapture } from "./capture.js";

export async function handler(event) {
  if (event.rawPath !== "/mcp") return { statusCode: 404 };
  if (event.requestContext?.http?.method !== "POST")
    return { statusCode: 405, headers: { allow: "POST" } };
  const body = Buffer.from(event.body || "", event.isBase64Encoded ? "base64" : "utf8");
  if (body.length > 102400) return { statusCode: 413 };

  const server = new McpServer({ name: "MindVault", version: "1.0.0" });
  try {
    const { MYNOTES_API_URL: url, MYNOTES_API_KEY: key, TEST_WRITES_FROM } = process.env;
    const elapsed = Date.now() - Date.parse(TEST_WRITES_FROM);
    const enabled = elapsed >= 0 && elapsed < 3600000 && key &&
      /^https:\/\/[a-z0-9-]+\.convex\.site$/.test(url);
    registerCapture(server, url, key, 60000, "chatgpt", !!enabled);
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined, enableJsonResponse: true,
    });
    await server.connect(transport);
    const request = new Request("https://lambda.invalid/mcp", {
      method: "POST", headers: event.headers, body,
    });
    const response = await transport.handleRequest(request);
    return { statusCode: response.status, headers: Object.fromEntries(response.headers),
      body: await response.text() };
  } catch {
    return { statusCode: 500, body: "MCP request failed" };
  } finally {
    await server.close();
  }
}
