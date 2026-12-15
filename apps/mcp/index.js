#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerCapture } from "./capture.js";
import { serveChatGPT } from "./http.js";
import { z } from "zod";

const API_KEY = process.env.MYNOTES_API_KEY;
const API_URL = (process.env.MYNOTES_API_URL || "https://hearty-mallard-303.convex.site").replace(/\/$/, "");

if (!API_KEY) {
  console.error("Error: MYNOTES_API_KEY environment variable is required.");
  console.error("Generate one from MindVault → Settings → API Key, then set it.");
  process.exit(1);
}

// ── Shared HTTP helper ──────────────────────────────────────────────────────

async function api(method, path, body) {
  const opts = {
    method,
    headers: {
      Authorization: `Bearer ${API_KEY}`,
      "Content-Type": "application/json",
    },
  };
  if (body) opts.body = JSON.stringify(body);

  const res = await fetch(`${API_URL}${path}`, opts);
  if (res.status === 204) return null;
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

// ── MCP Server ──────────────────────────────────────────────────────────────

const server = new McpServer({
  name: "MindVault",
  version: "1.0.0",
});

// ── Tool: create_note ───────────────────────────────────────────────────────

server.registerTool(
  "create_note",
  {
    description:
      "Create a new note in MindVault. Use this when the user wants to save, jot down, or remember something.",
    inputSchema: {
      title: z.string().optional().describe("Title of the note"),
      content: z.string().describe("The note content (plain text or HTML)"),
      labels: z
        .array(z.string())
        .optional()
        .describe("Labels/tags for the note"),
      pinned: z.boolean().optional().describe("Pin the note to the top"),
      color: z.string().optional().describe("Card color (e.g. #f28b82)"),
    },
  },
  async ({ title, content, labels, pinned, color }) => {
    const data = await api("POST", "/api/notes", {
      title,
      content,
      labels,
      pinned,
      color,
      source: "mcp",
    });
    return {
      content: [
        {
          type: "text",
          text: `✅ Note created successfully!\nID: ${data.id}\nTitle: ${title || "(untitled)"}`,
        },
      ],
    };
  }
);

// ── Tool: list_notes ────────────────────────────────────────────────────────

server.registerTool(
  "list_notes",
  {
    description:
      "List notes from MindVault. Can filter by source or label. Returns the most recent notes.",
    inputSchema: {
      source: z
        .string()
        .optional()
        .describe("Filter by source: 'notion', 'mcp', 'trash', 'archive'"),
      label: z.string().optional().describe("Filter by label name"),
    },
  },
  async ({ source, label }) => {
    const params = new URLSearchParams();
    if (source) params.set("source", source);
    if (label) params.set("label", label);
    const qs = params.toString();

    const data = await api("GET", `/api/notes${qs ? `?${qs}` : ""}`);
    const notes = data.results || [];

    if (notes.length === 0) {
      return {
        content: [{ type: "text", text: "No notes found." }],
      };
    }

    const text = notes
      .map(
        (n, i) =>
          `${i + 1}. **${n.title || "(untitled)"}** (ID: ${n._id})\n   ${(n.content || "").replace(/<[^>]+>/g, "").slice(0, 120)}${(n.content || "").length > 120 ? "..." : ""}${n.labels?.length ? `\n   Labels: ${n.labels.join(", ")}` : ""}${n.source ? `\n   Source: ${n.source}` : ""}`
      )
      .join("\n\n");

    return {
      content: [
        {
          type: "text",
          text: `Found ${notes.length} note(s):\n\n${text}`,
        },
      ],
    };
  }
);

// ── Tool: search_notes ──────────────────────────────────────────────────────

server.registerTool(
  "search_notes",
  {
    description:
      "Search notes by keyword. Searches both title and content.",
    inputSchema: {
      query: z.string().describe("Search query"),
      source: z
        .string()
        .optional()
        .describe("Filter by source: 'notion', 'mcp', etc."),
    },
  },
  async ({ query, source }) => {
    const params = new URLSearchParams({ q: query });
    if (source) params.set("source", source);

    const data = await api("GET", `/api/notes?${params.toString()}`);
    const notes = data.results || [];

    if (notes.length === 0) {
      return {
        content: [
          { type: "text", text: `No notes matching "${query}".` },
        ],
      };
    }

    const text = notes
      .slice(0, 10)
      .map(
        (n, i) =>
          `${i + 1}. **${n.title || "(untitled)"}** (ID: ${n._id})\n   ${(n.content || "").replace(/<[^>]+>/g, "").slice(0, 150)}...`
      )
      .join("\n\n");

    return {
      content: [
        {
          type: "text",
          text: `Found ${notes.length} note(s) for "${query}":\n\n${text}`,
        },
      ],
    };
  }
);

// ── Tool: update_note ───────────────────────────────────────────────────────

server.registerTool(
  "update_note",
  {
    description:
      "Update an existing note. Provide the note ID and any fields to change.",
    inputSchema: {
      id: z.string().describe("The note ID (from list_notes or search_notes)"),
      title: z.string().optional().describe("New title"),
      content: z.string().optional().describe("New content"),
      labels: z
        .array(z.string())
        .optional()
        .describe("Replace labels"),
      pinned: z.boolean().optional().describe("Pin or unpin"),
      archived: z.boolean().optional().describe("Archive or unarchive"),
      color: z.string().optional().describe("Card color"),
    },
  },
  async ({ id, ...fields }) => {
    await api("PUT", `/api/notes/${id}`, fields);
    return {
      content: [
        {
          type: "text",
          text: `✅ Note ${id} updated successfully.`,
        },
      ],
    };
  }
);

// ── Tool: delete_note ───────────────────────────────────────────────────────

server.registerTool(
  "delete_note",
  {
    description: "Permanently delete a note by ID.",
    inputSchema: {
      id: z.string().describe("The note ID to delete"),
    },
  },
  async ({ id }) => {
    await api("DELETE", `/api/notes/${id}`);
    return {
      content: [
        {
          type: "text",
          text: `🗑️ Note ${id} deleted permanently.`,
        },
      ],
    };
  }
);

// ── Tool: trash_note ────────────────────────────────────────────────────────

server.registerTool(
  "trash_note",
  {
    description: "Move a note to trash (soft delete, can be restored).",
    inputSchema: {
      id: z.string().describe("The note ID to trash"),
    },
  },
  async ({ id }) => {
    await api("PUT", `/api/notes/${id}`, { trashed: true });
    return {
      content: [
        {
          type: "text",
          text: `🗑️ Note ${id} moved to trash.`,
        },
      ],
    };
  }
);

// ── Start ───────────────────────────────────────────────────────────────────

async function main() {
  const limit = z.coerce.number().int().min(1).max(60000).parse(process.env.CAPTURE_MAX_CHARS || 60000);
  if (process.env.MCP_TRANSPORT === "http") {
    return serveChatGPT(() => {
      const remote = new McpServer({ name: "MindVault", version: "1.0.0" });
      registerCapture(remote, API_URL, API_KEY, limit, "chatgpt");
      return remote;
    });
  }
  registerCapture(server, API_URL, API_KEY, limit);
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("MindVault MCP Server running on stdio");
  console.error(`API URL: ${API_URL}`);
}

main().catch((error) => {
  console.error("Server error:", error);
  process.exit(1);
});
