# MindVault — Implementation Plan

See [ChatGPT setup](MINDVAULT_SETUP.md) for live verification.

## Milestone 0 — Confirm integration path

- [x] Select ChatGPT as the first MCP client.
- [ ] Create a Notion integration.
- [ ] Create a Notion database for MindVault notes.
- [ ] Share the database with the integration.
- [ ] Store the Notion token securely.
- [x] Confirm the MCP client supports connecting to the chosen server transport.

Deliverable: a working Notion integration and a documented client connection path.

## Milestone 1 — Thin-slice MCP capture

- [x] Reuse the Node MCP SDK, Convex and React.
- [x] Implement `CaptureRequest` validation.
- [x] Implement `notionAdapter.create`.
- [x] Implement `capture_knowledge`.
- [x] Add configurable maximum content size.
- [x] Add safe error mapping.
- [x] Add idempotency handling.
- [x] Add unit tests with a mocked Notion client.
- [ ] Test one real save in a dedicated test database.

Deliverable: one MCP tool reliably saves a user-selected excerpt to Notion.

## Milestone 2 — Selective capture quality

- [x] Add capture types: excerpt, summary, decision, code note.
- [x] Add title and tag normalization.
- [ ] Add category mapping.
- [x] Add ambiguity handling instructions.
- [ ] Test that `/save` does not capture unrelated conversation turns.
- [ ] Test that `/save: ...` preserves only the supplied text.
- [ ] Test that full conversation capture requires explicit wording.

Deliverable: predictable, user-controlled capture.

## Milestone 3 — Retrieval

- [ ] Implement `search_knowledge`.
- [ ] Implement `get_knowledge`.
- [ ] Add pagination and result limits.
- [ ] Return concise snippets and Notion URLs.
- [ ] Add tests for empty and ambiguous search results.

Deliverable: users can retrieve previously saved knowledge through their AI assistant.

## Milestone 4 — Dashboard

- [ ] Build React + TypeScript dashboard.
- [ ] Show recent captures.
- [ ] Filter by category, source, and tags.
- [ ] Display capture status and Notion link.
- [ ] Manage categories and integration settings.
- [ ] Add secure authentication.

Deliverable: a visual interface for managing the knowledge base.

## Milestone 5 — Production readiness

- [ ] Deploy MCP server over HTTPS.
- [ ] Configure authentication and authorization.
- [ ] Add rate limiting.
- [ ] Add structured logs and metrics.
- [ ] Add secret management.
- [ ] Add backups and retention policy.
- [ ] Add integration health checks.
- [ ] Test retries, timeouts, and Notion API limits.
- [ ] Document data export and deletion.

Deliverable: secure, observable production deployment.

## Web sync follow-up

- [ ] Test imports with a renamed title column and verify empty-title handling.
- [ ] Test Date, Author and Source mappings, including missing email and source.
- [ ] Verify keyboard access and the progress indicator on the header sync button.
- [ ] Evaluate an explicit single-note push action. Any automatic push on edit
  would require a separate opt-in and must preserve user control.

## Definition of done for MVP

The MVP is complete when a supported MCP client can receive `/save summary`, identify only the current focused topic, call `capture_knowledge`, create a structured Notion page, and return the confirmed page URL. An ambiguous save request must not silently capture the entire conversation.
