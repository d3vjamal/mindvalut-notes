# MindVault — Technical Architecture

## 1. High-level design

```mermaid
flowchart TD
    A[AI client: ChatGPT / Claude / Gemini] -->|Selected context + save intent| B[MCP Server]
    B --> C[Authentication and validation]
    C --> D[Capture orchestration]
    D --> E[Normalization and structuring]
    E --> F[Notion adapter]
    F --> G[(Notion database)]
    D --> H[(Convex capture reservations)]
    B -->|Save result and page URL| A
    I[MindVault React] --> J[Convex settings]
    J --> H
    J --> F
```

## 2. Main components

### AI client

The AI client interprets the user's `/save` instruction and supplies the selected context. Different clients may expose MCP tools differently. The implementation must be tested separately in each target client.

### MCP server

Responsibilities:
- Expose tools and schemas.
- Authenticate callers where supported by the deployment/client.
- Validate and normalize input.
- Call the capture service.
- Return machine-readable results.

### Capture service

Responsibilities:
- Enforce context-selection rules.
- Normalize whitespace without damaging code blocks.
- Generate a title if one was not supplied.
- Structure the note into sections.
- Apply tags/category.
- Create an idempotency fingerprint.
- Invoke the destination adapter.

### Notion adapter

Responsibilities:
- Authenticate using a Notion integration token or supported OAuth flow.
- Verify that the integration has access to the target database.
- Create a database page and append content blocks.
- Handle Notion API limits and errors.
- Return the page ID and URL.

### PostgreSQL (recommended after the first thin slice)

Store:
- User and integration configuration.
- Capture metadata.
- Idempotency keys and content hashes.
- Destination page IDs.
- Processing status and audit metadata.

Notion can remain the primary human-readable knowledge repository.

## 3. Capture sequence

```mermaid
sequenceDiagram
    participant U as User
    participant AI as AI Client
    participant MCP as MindVault MCP
    participant S as Capture Service
    participant N as Notion API

    U->>AI: /save summary
    AI->>AI: Select relevant bounded context
    AI->>MCP: capture_knowledge(payload)
    MCP->>S: Validate and normalize
    S->>S: Check idempotency
    S->>N: Create page and content blocks
    N-->>S: Page ID and URL
    S-->>MCP: Structured success
    MCP-->>AI: Saved confirmation
    AI-->>U: Title and Notion link
```

## 4. Suggested data model

### CaptureRequest

- `title`: optional string
- `content`: required string containing only selected content
- `summary`: optional string
- `capture_type`: `excerpt | summary | decision | full_discussion | meeting_notes | code_note`
- `source_platform`: optional string
- `source_url`: optional URL
- `category`: optional string
- `tags`: list of strings
- `created_at`: optional ISO-8601 timestamp
- `idempotency_key`: optional string

### CaptureRecord (PostgreSQL)

- `id` UUID primary key
- `user_id` UUID
- `title` text
- `capture_type` text
- `source_platform` text nullable
- `source_url` text nullable
- `content_hash` text
- `notion_page_id` text nullable
- `notion_url` text nullable
- `status` text
- `created_at` timestamp
- `updated_at` timestamp

Do not store the full conversation unless the user explicitly selected it.

## 5. Implemented layout

- `apps/mcp/index.js` registers capture alongside MindVault stdio tools or starts a capture-only HTTP listener.
- `apps/mcp/http.js` accepts requests from a single-owner OAuth gateway.
- `apps/mcp/capture.js` defines the shared Zod contract and client instructions.
- `apps/web/convex/http.ts` authenticates the MindVault API key and resolves the user's Notion settings.
- `apps/mcp/service.js` and `apps/mcp/notion.js` execute inside Convex for capture.
- `apps/web/convex/notes.ts` reserves a scoped key transactionally and records confirmed page references.
- Existing MindVault sync remains independent. PostgreSQL is optional future work.

### Web notes and sync

Convex handles web authentication, note storage and HTTP routes. There is no
separate Express API service. The React app uses Convex actions for Notion
sync and optional grammar checks. Grammar checks use Groq with a server-side
`GROQ_API_KEY` and return the correction and error details.

The header sync control shows progress during the same manual sync available
in Settings. Sync identifies pages by Notion ID, reads the title by property
type and imports block text for new pages. See [sync behavior](MINDVAULT_SETUP.md#notion-sync)
for metadata and scheduling. MCP capture uses its own Capture ID and retry logic.

## 6. Security boundaries

- Never expose a Notion secret to the AI model as a tool argument.
- Keep credentials in server-side configuration or a secret manager.
- Scope access to the intended Notion workspace/database.
- Authenticate remote MCP clients.
- Treat all model-provided content as untrusted input.
- Do not execute captured code or commands.
- Avoid storing sensitive content in application logs.
- Require explicit user intent for writes and destructive updates.

## 7. Platform limitation

MCP standardizes tool discovery and invocation; it does not grant a server universal access to the host AI conversation. The AI client must provide the content. Therefore, the client-side instruction/prompt and tool descriptions are part of the product design, and behavior must be validated in each target client.
