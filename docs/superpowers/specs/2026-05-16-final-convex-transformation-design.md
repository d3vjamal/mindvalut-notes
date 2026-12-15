# Spec: Final Convex Transformation & Express Decommissioning

**Goal:** Complete the migration to Convex, integrate Groq for grammar suggestions, enhance Notion sync with specific metadata, and remove all legacy Express API code.

## 1. Architecture Refinement

### 1.1 Notion Sync Enhancements (`apps/web/convex/sync.ts`)
- **Metadata Inclusion:** Update the `pushToNotion` logic to include the following properties in the Notion page creation:
    - `Date`: Type `date`. Value: Note creation/update timestamp.
    - `Author`: Type `rich_text`. Value: User's name or email.
    - `Source`: Type `select` or `rich_text`. Value: "Manual", "Gemini", "ChatGPT", or "MCP".
- **Validation:** Maintain the existing detailed error reporting for Token and Database ID issues.

### 1.2 Groq Integration (`apps/web/convex/grammar.ts`)
- **API Switch:** Replace the OpenAI fetch call with a call to the Groq API.
- **Endpoint:** `https://api.groq.com/openai/v1/chat/completions`
- **Model:** `llama-3.3-70b-versatile` or `llama3-8b-8192` for high-speed grammar analysis.
- **Environment Variable:** Use `GROQ_API_KEY` stored in Convex environment variables.
- **Output Format:** Maintain the JSON structure (hasErrors, corrected, errors array).

### 1.3 Text-Only Focus
- **UI Audit:** Sweep `App.jsx`, `NoteCard.jsx`, and `CreateNoteDialog.jsx` to remove any remaining media/image handling logic or icons.
- **Functionality:** Ensure the "Google Keep" experience is optimized for fast text capture.

## 2. Express API Decommissioning

### 2.1 File Removal
- **Action:** Delete the `apps/api` directory entirely.
- **Documentation:** Remove any mentions of the local Express API from `README.md` or `DESIGN.md`.

### 2.2 Configuration Cleanup
- **Root `package.json`**: Remove `apps/api` from the `workspaces` array. Remove Express-related scripts (e.g., `dev:api`).
- **`turbo.json`**: Remove any tasks specific to the `api` workspace.
- **Environment Variables**: Clean up root `.env` files to only contain Convex and Vite related keys.

## 3. Data Integrity & Validation

### 3.1 Schema Consistency
- **Convex Schema (`apps/web/convex/schema.ts`)**: Ensure `updatedAt` and `createdAt` (provided by Convex) are correctly used for the Notion `Date` property.
- **Note Source**: Ensure the `source` field in the `notes` table is always populated (defaults to "Manual").

## 4. Success Criteria
1. Notion pages created via sync show "Date", "Author", and "Source" columns filled.
2. Grammar suggestions are powered by Groq and respond in < 500ms.
3. The project root is clean of Express code and dependencies.
4. All existing note functionality (colors, labels, pinning) works flawlessly on Convex.
