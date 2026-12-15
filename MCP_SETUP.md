# 🔌 MindVault MCP Server Setup Guide

Easily connect **MindVault** to **Gemini**, **Claude**, **ChatGPT**, and other LLMs using the **Model Context Protocol (MCP)**. This lets your AI read, write, search, and update notes directly.

---

## 🛠️ Step 1: Generate your API Key

1. Open the **MindVault** Web UI.
2. Click the ⚙️ **Settings** icon at the bottom of the sidebar.
3. Find the **MCP Integration** section.
4. Click **Generate API Key** (and click the copy button to copy it).

---

## 💻 Step 2: Configure Claude Desktop (Official MCP Client)

To connect Claude Desktop to your local MindVault MCP server:

1. Open Claude Desktop's configuration file:
   - **macOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`
   - **Windows**: `%APPDATA%\Claude\claude_desktop_config.json`

2. Paste or merge the following configuration (replace `YOUR_API_KEY_HERE` with your copied key):

```json
{
  "mcpServers": {
    "mindvault": {
      "command": "node",
      "args": [
        "/Users/unsuredev/Repos/Personal/mynotes/apps/mcp/index.js"
      ],
      "env": {
        "MYNOTES_API_KEY": "YOUR_API_KEY_HERE",
        "MYNOTES_API_URL": "https://hearty-mallard-303.convex.site"
      }
    }
  }
}
```

3. Restart Claude Desktop. You will see a small **plug icon** 🔌 in the chat input indicating the tools are successfully loaded!

---

## 🤖 Step 3: Using with Gemini, ChatGPT, and other LLMs

Since Gemini and ChatGPT do not have local filesystem MCP clients built-in yet, you can run them via the following standard methods:

### 1. ⚡ Cursor or Windsurf (AI Code Editors)
Both Cursor and Windsurf fully support MCP tools natively:
- **Cursor Settings** → **Models** → **MCP**.
- Click **+ Add New MCP Server**.
- Configure:
  - **Name**: `MindVault`
  - **Type**: `stdio`
  - **Command**: `node /Users/unsuredev/Repos/Personal/mynotes/apps/mcp/index.js`
- Set Env Variables:
  - `MYNOTES_API_KEY` = `YOUR_API_KEY_HERE`
  - `MYNOTES_API_URL` = `https://hearty-mallard-303.convex.site`

### 2. 🐍 Using the python/node-based MCP-cli or MCP-agent
You can connect our MCP server to LLM APIs (like Google Gemini API or OpenAI API) using the standard `@modelcontextprotocol/inspector` or other runners.

To test the server locally with the MCP Inspector, run:
```bash
npx @modelcontextprotocol/inspector node /Users/unsuredev/Repos/Personal/mynotes/apps/mcp/index.js
```
*Note: Make sure to export `MYNOTES_API_KEY=your_key` in your terminal first!*

---

## 🧰 Available MCP Tools

Once connected, the LLM will automatically have access to these actions:

| Tool | Parameters | Description |
|---|---|---|
| `create_note` | `title`, `content`, `labels[]`, `pinned`, `color` | Create a new note |
| `list_notes` | `source`, `label` | Retrieve list of notes (filtered by source/label) |
| `search_notes` | `query`, `source` | Search note titles/contents |
| `update_note` | `id`, `title`, `content`, `labels[]`, `pinned`, `archived`, `color` | Update fields of an existing note |
| `trash_note` | `id` | Move note to trash |
| `delete_note` | `id` | Permanently delete note |
