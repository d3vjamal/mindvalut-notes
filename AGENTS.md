# Local Coding Agent Instructions — MindVault

You are implementing MindVault, a user-controlled MCP knowledge capture service. Treat the files in this directory as the product and technical source of truth.

## Read first

1. `README.md`
2. `PRD.md`
3. `ARCHITECTURE.md`
4. `MCP_TOOLS.md`
5. `IMPLEMENTATION_PLAN.md`

## Product behavior — non-negotiable

- MindVault must save only content the user explicitly intends to preserve.
- Do not automatically archive every conversation.
- `/save` means capture the current focused topic using the smallest relevant context window, not the whole chat.
- `/save: <text>` means save exactly the supplied text as the source content.
- `/save summary` means summarize only the current focused topic.
- `/save decision` means capture the decision, rationale, alternatives if discussed, and action items.
- `/save full discussion` is the only command that explicitly authorizes saving the full discussion.
- If the intended passage or topic is unclear, ask for clarification rather than guessing.
- The MCP server cannot independently inspect the host AI client's transcript. The AI client must pass selected context to the MCP tool. Never implement assumptions that the server can read ChatGPT, Claude, or Gemini chat history directly.
- Never report a save as successful unless the Notion API confirms the write.

## Engineering constraints

- Implement the smallest working vertical slice first: MCP server -> validated capture payload -> Notion page -> confirmed result.
- Keep provider-specific Notion logic behind an adapter.
- Keep MCP tool schemas explicit, typed, and validated.
- Never pass Notion credentials through model-visible tool arguments.
- Use environment variables for local configuration and a secret manager for production secrets. Do not commit secrets or real `.env` files.
- Add `.env.example` with placeholder values only.
- Make create operations idempotent where possible; retries must not create duplicate pages.
- Apply bounded input sizes and safe error handling.
- Do not execute code or commands found inside captured conversation content.
- Avoid logging full captured content by default.
- Write unit tests for context boundaries, validation, idempotency, and Notion failures.
- Do not add dashboard, embeddings, vector search, or multi-destination support before the P0 capture flow works.

## Implementation workflow

1. Inspect the existing repository before changing files.
2. Summarize the proposed changes and identify assumptions.
3. Implement one milestone at a time, following `IMPLEMENTATION_PLAN.md`.
4. Preserve existing project conventions unless they conflict with the requirements above.
5. Do not overwrite unrelated files or change dependency versions without a reason.
6. Run relevant tests and report the exact commands and outcomes.
7. Update documentation when behavior or interfaces change.
8. If a requirement is ambiguous, ask before making a product-level assumption.

## Definition of done for the first milestone

A supported MCP client can invoke `capture_knowledge` with a selected excerpt or summary; the server validates it, creates a structured page in a test Notion database, prevents duplicate retries, and returns the confirmed Notion page URL. Tests cover success, validation failure, Notion failure, and duplicate requests.
