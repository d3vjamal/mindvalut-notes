# MindVault MCP Tools and Contracts

## 1. Tool design principles

- Tools should be small, explicit, and predictable.
- Write tools must require clear user intent.
- The AI client supplies only the selected conversation excerpt or summary.
- Never assume the server can fetch the entire host conversation.
- Return structured success/failure details.

## 2. `capture_knowledge` — P0

Creates a structured Notion note.

### Input schema

```json
{
  "title": "AgentCore session management",
  "content": "The selected discussion or excerpt...",
  "capture_type": "summary",
  "summary": "Key explanation of session management.",
  "source_platform": "chatgpt",
  "source_url": null,
  "category": "Agentic AI",
  "tags": ["AWS", "AgentCore", "Sessions"],
  "idempotency_key": "optional-stable-request-key"
}
```

### Field rules

- `title`: optional; generate a useful title if absent.
- `content`: required; bounded selected content, not automatically the full chat.
- `capture_type`: required enum: `excerpt`, `summary`, `decision`, `full_discussion`, `meeting_notes`, `code_note`.
- `summary`: optional.
- `source_platform`: optional; e.g. `chatgpt`, `claude`, `gemini`.
- `source_url`: optional; include only if the client/user supplies it.
- `category`: optional.
- `tags`: optional list.
- `idempotency_key`: optional; recommended for safe retries.

### Success response

```json
{
  "success": true,
  "status": "saved",
  "title": "AgentCore session management",
  "notion_page_id": "returned-page-id",
  "notion_url": "https://www.notion.so/...",
  "message": "Knowledge saved to Notion."
}
```

### Failure response

```json
{
  "success": false,
  "status": "failed",
  "error_code": "NOTION_PERMISSION_DENIED",
  "message": "The Notion integration does not have access to the target database."
}
```

## 3. Future tools

### `search_knowledge` — P1

Input:
- `query`: required search text
- `category`: optional
- `tags`: optional
- `limit`: optional, bounded

Returns matching titles, summaries, dates, and page URLs.

### `get_knowledge` — P1

Input:
- `page_id` or a unique internal capture ID

Returns the selected note content and metadata.

### `update_knowledge` — P1

Input:
- `page_id`: required
- `content`: required update content
- `change_summary`: required explanation of the change

Require a specific page target. Do not allow broad, ambiguous updates.

### `list_categories` — P1

Returns the categories configured for the user's knowledge base.

### `get_recent_knowledge` — P1

Input:
- `limit`: optional, bounded

Returns recently saved notes.

## 4. Slash-command interpretation guidance for the AI client

Use the following behavior in the MCP tool description or client instructions:

```text
When the user explicitly types or says /save:
1. Identify the content the user intends to preserve.
2. Prefer explicitly selected or quoted content.
3. If the user says /save: followed by text, save only that text.
4. If the user says /save summary, summarize only the current focused topic.
5. If the user says /save decision, capture the decision, rationale, and action items.
6. Do not save the entire conversation unless the user explicitly says /save full discussion.
7. If the intended content cannot be identified confidently, ask a short clarification.
8. Call capture_knowledge with the selected content and metadata.
9. Report success only when the tool confirms the Notion write.
```

## 5. Example user interactions

- `/save: The API should use cursor-based pagination.`
- `/save summary`
- `/save decision`
- `/save this code explanation`
- `/save full discussion`

The assistant should not interpret an ordinary mention of the word "save" as authorization unless the user's intent is clear.
