import { timingSafeEqual } from "node:crypto";
import { createMcpExpressApp } from "@modelcontextprotocol/sdk/server/express.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";

// Single-user backend. The OAuth gateway authenticates the owner and overwrites
// this private header. Never publish this loopback listener directly.
export function serveChatGPT(makeServer) {
  const secret = process.env.MCP_GATEWAY_SECRET;
  if (!secret || secret.length < 32) throw new Error("Configure MCP_GATEWAY_SECRET (32+ characters)");
  const app = createMcpExpressApp({ host: "127.0.0.1" });
  app.post("/mcp", async (req, res) => {
    const supplied = Buffer.from(req.get("x-mindvault-gateway") || "");
    const expected = Buffer.from(secret);
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected))
      return res.sendStatus(401);
    const server = makeServer();
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on("close", () => server.close());
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch {
      if (!res.headersSent) res.sendStatus(500);
    }
  });
  app.all("/mcp", (_req, res) => res.sendStatus(405));
  return app.listen(Number(process.env.PORT || 3000), "127.0.0.1");
}
