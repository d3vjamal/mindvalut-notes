# Product Requirements Document — MindVault

## 1. Product summary

MindVault is a user-controlled knowledge capture layer that works with MCP-compatible AI clients. A user can explicitly mark a discussion, selected passage, summary, or decision for permanent documentation. MindVault turns that selection into a useful, structured note and saves it to Notion.

## 2. Problem

Useful information is distributed across multiple AI conversations and platforms. Saving an entire conversation is noisy, expensive to review, and often captures irrelevant personal or transient content. Users need a deliberate way to preserve only the valuable parts.

## 3. Product principles

- **Explicit capture:** nothing is saved unless the user asks.
- **Bounded context:** save the selected passage or topic, not the whole chat by default.
- **User intent first:** preserve the user's meaning; do not invent decisions or facts.
- **Traceability:** retain source platform and capture date; include a source conversation URL only when supplied.
- **Safe writes:** validate, deduplicate, and optionally preview before writing.
- **Portable design:** keep the capture model independent of Notion so other destinations can be added later.

## 4. Primary user stories

1. As a user, I can type `/save` after a useful discussion and save the relevant current topic.
2. As a user, I can specify exact text using `/save: ...` and save only that text.
3. As a user, I can ask to save a summary, a decision, code explanation, meeting note, or action items.
4. As a user, I can choose a Notion category or let the system suggest one.
5. As a user, I receive a confirmation containing the saved title and Notion page URL.
6. As a user, I can search and retrieve notes through an MCP-compatible assistant.
7. As a user, I can correct or update an existing note without creating duplicates.

## 5. Capture command behavior

The slash command is a text convention understood by the assistant. It is not guaranteed to be a native command in every AI client.

| User instruction | Expected behavior |
|---|---|
| `/save` | Save the current focused topic using only relevant recent context |
| `/save this` | Save the immediately referenced explanation or exchange |
| `/save: <text>` | Save only the supplied text |
| `/save summary` | Produce and save a concise topic summary |
| `/save decision` | Capture decision, rationale, alternatives, and follow-ups |
| `/save with context` | Include selected content plus minimum context needed for clarity |
| `/save full discussion` | Save the full discussion explicitly requested by the user |

### Context selection rules

1. Prefer exact user-selected text when present.
2. Otherwise use the smallest contiguous portion of the conversation that answers the user's stated intent.
3. If the target is ambiguous, ask one concise clarification before saving.
4. Do not silently expand `/save` to the entire conversation.
5. Exclude unrelated topics, greetings, filler, and repeated content.
6. Do not claim to have captured content that was not provided to the MCP tool.
7. Preserve code, commands, identifiers, numbers, units, caveats, and decisions accurately.

## 6. Functional requirements

### P0 — MVP

- MCP server exposes `capture_knowledge`.
- Accepts bounded content and metadata.
- Validates title/content/source and enforces configurable size limits.
- Generates or accepts a summary and tags.
- Creates a page in a configured Notion database.
- Returns page ID, URL, title, and status.
- Supports idempotency to prevent duplicate writes.
- Logs operation metadata without unnecessarily logging full sensitive content.

### P1 — Retrieval and management

- `search_knowledge` searches saved pages.
- `get_knowledge` retrieves a page.
- `update_knowledge` updates a page with explicit target identification.
- Category and tag management.
- Capture history in dashboard.

### P2 — Product expansion

- Multiple destinations.
- Semantic search and embeddings.
- Relationships between notes.
- Browser-based dashboard and review queue.
- User-configurable capture templates.

## 7. Non-functional requirements

- Authentication required for remote MCP access.
- HTTPS for network transport.
- Secrets stored encrypted or in a managed secret store.
- Least-privilege Notion integration.
- Clear timeout and retry behavior.
- Idempotent create operations.
- Structured logs and audit trail.
- Data deletion and export strategy.
- Tests for context boundaries and duplicate prevention.

## 8. Acceptance criteria

- Given `/save: hello world`, only `hello world` is saved as the source content.
- Given an ambiguous `/save`, the assistant asks for clarification rather than saving the full chat.
- Given a clear focused discussion and `/save summary`, a concise summary is saved.
- A successful save returns a valid Notion page URL.
- Repeating the same request with the same idempotency key does not create another page.
- If Notion fails, the tool reports failure and does not claim the note was saved.
