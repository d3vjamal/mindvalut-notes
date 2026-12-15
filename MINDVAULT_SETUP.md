# MindVault setup

## Development website

Push to `dev` to rebuild [MindVault](https://keepforgetting.netlify.app)
on Netlify. This site tracks the development branch only. The frontend uses
`hearty-mallard-303.convex.cloud` and the backend is deployed separately
with `cd apps/web && node_modules/.bin/convex dev --once`.
Keep OAuth secrets in the development Convex environment. Its `SITE_URL`
is `https://keepforgetting.netlify.app`. To test workspace authorization,
use the hosted site so the browser returns to the same origin.

This MVP uses the existing Node MCP server, Convex backend and MindVault settings.
ChatGPT supplies the selected content. The server has no transcript access.
The local HTTP listener is a single-account backend for an authenticated gateway.

## Notion test database

1. Install the locked workspace dependencies with `bun install --frozen-lockfile`.
   Deploy the updated `apps/web/convex` functions and schema to a dedicated development deployment.
   Point the MindVault web app at that deployment.
2. Create a single-source Notion test database. Share it with an integration
   allowed to read and insert content. Configure these properties.

   | Name | Notion type | Use |
   |---|---|---|
   | Name | Title | Generated or supplied title |
   | Date | Date | Capture time |
   | Source | Select | Include chatgpt and MCP |
   | Capture ID | Text (rich text) | Retry reconciliation |
   | Author | Text (rich text) | Note sync only |

   Category, tags and optional source URL appear in the Details section.
   Use Connect Notion in Settings, select the test database and confirm it. Leave scheduled sync off. Manual and scheduled sync can import
   Notion pages into MindVault. Capture itself stores only hashes and page references in Convex.
   Existing settings store the integration token in Convex. Migrate it to managed
   secrets before production.

## Web sign-in with Notion

1. Create a public OAuth connection in [Notion integrations](https://www.notion.so/my-integrations).
   Allow read and insert content, plus access to the authorizing user's identity.
   Email is optional. Register both redirect URIs in the Notion connection.
   - `https://hearty-mallard-303.convex.site/api/auth/callback/notion` handles sign-in on the current development deployment.
   - `https://keepforgetting.netlify.app/notion/connected` connects an existing account. Use the exact origin from SITE_URL and route this path to the React app.
2. In the Convex deployment's environment settings add `AUTH_NOTION_ID` and
   `AUTH_NOTION_SECRET` from the connection. Set `SITE_URL` to the web app origin
   where the sign-in started. Keep the secret out of Vite and browser variables.
   Keep Convex Auth's existing signing keys configured. Leave auth debug logging off.
3. Deploy the updated Convex functions and web app. Choose **Continue with Notion**
   and share the test database. Notion is the only web sign-in provider. First
   sign-in creates a MindVault account tied to the Notion person ID.
   Before deployment, plan access for any legacy password users. They cannot
   sign back in by password after the change. Their records remain separate,
   even if the Notion email matches. No automatic data migration occurs.
4. Use **Manage access** in Settings to update the shared pages.
   Complete authorization in the same tab within ten minutes. Settings loads all pages of
   shared databases. Use **Refresh** if Notion has not indexed a new share yet.
   Search by name, review the workspace and select **Confirm database**. The app
   stores the destination and leaves scheduled sync off. Reauthorizing from Settings
   resets the selection. Multi-source databases appear but cannot be selected because
   the sync and capture adapters still require a single source. Confirming a destination
   does not modify its properties. Use the [test schema](#notion-test-database).
   Manual sync and optional scheduled sync can transfer existing notes. Signing in
   alone does not initiate a sync. If access expires, sign in with Notion again.
   Revoke workspace access from Notion's connection settings when needed.

The web UI uses fixed messages for failed operations. The database checker
retains column guidance. For connection failures, verify the Convex variables
and registered redirect URLs above. Keep credentials and technical errors
out of user-facing messages.

The Web OAuth client is independent of the ChatGPT MCP gateway. OAuth credentials
are stored in the existing Convex user settings and excluded from public settings responses.

## Check the selected database without writing

Run `node --env-file=apps/mcp/.env apps/mcp/check-schema.js` with Node 22
and the same MindVault account key and Convex URL as Lambda. This checks
the title, Date, Source and Capture ID property types without reading notes.
A 401 from MindVault means the key was rejected before Notion was contacted.

After a Notion HTTP 400, the Convex capture service checks database metadata
once and reports missing or mistyped required columns when possible. This
check never repeats the write. Other validation failures retain the generic
NOTION_INVALID_REQUEST message. Deploy Convex to apply this behavior.

On the hosted site, open Settings → Notion → Check database under the
confirmed destination. This checks the signed-in account's columns without
syncing notes. Lambda must use a key from the same account for the result
to apply to ChatGPT. A matching schema does not verify write permissions.

## Notion sync

**Check database** reads column metadata only. **Sync now** and the header
sync button send all unsynced notes and import new pages from the selected
database. The result shows counts in each direction. Scheduled sync runs
every 15 minutes when enabled. Keep it off for isolated capture tests.

Sync strips HTML from outgoing notes. Date uses the last edit time, Author
uses the account email or `Unknown User`, and Source uses the note source or
`Manual`. Imported notes use source `notion` and retain the Notion page ID.
An MCP capture can appear in the web app after import.

## ChatGPT over authenticated HTTP

1. Generate the test account's MindVault API key in **Settings → MCP Integration**. Copy `.env.example` to
   `apps/mcp/.env`, fill in the deployment site URL and API key, and generate a random
   gateway secret with at least 32 characters. Keep both credentials server-side.
   Run `node --env-file=apps/mcp/.env apps/mcp/index.js` with Node 22.
2. Put an OAuth gateway on the same host in front of the listener. It must provide
   HTTPS, OAuth discovery and token validation for this resource, restrict access
   to the test owner, strip incoming X-MindVault-Gateway headers, then set
   X-MindVault-Gateway to the private shared secret and forward /mcp to
   http://127.0.0.1:3000/mcp with a loopback Host header. Never expose the listener
   or share this one-account gateway with other users. The gateway is external.
3. In ChatGPT developer mode connect the public HTTPS /mcp URL using OAuth and
   streaming HTTP. See [OpenAI's custom MCP guide](https://developers.openai.com/api/docs/guides/custom-mcp-server).
   Verify that only capture_knowledge appears. Local stdio mode retains the six
   MindVault tools alongside capture_knowledge.

## Local MCP clients over stdio

Generate a MindVault API key in **Settings → MCP Integration**. Put it and
`MYNOTES_API_URL` in `apps/mcp/.env` using the template in `.env.example`.
Set `MCP_TRANSPORT=stdio` in that file. The HTTP gateway secret is unused
in this mode. Keep the file private.

Run from the repository root to inspect the tools with Node 22.

```sh
npx @modelcontextprotocol/inspector node --env-file=apps/mcp/.env apps/mcp/index.js
```

For clients that support an `mcpServers` configuration, merge the following
entry and replace both paths with absolute paths on your computer. Restart
the client after changes. Editors with a separate command field can use the
same Node command and arguments.

```json
{
  "mcpServers": {
    "mindvault": {
      "command": "node",
      "args": [
        "--env-file=/path/to/mindvault/apps/mcp/.env",
        "/path/to/mindvault/apps/mcp/index.js"
      ]
    }
  }
}
```

The stdio server exposes `capture_knowledge`, `create_note`, `list_notes`,
`search_notes`, `update_note`, `trash_note` and `delete_note`. The last
permanently deletes a note. See [capture contracts](MCP_TOOLS.md).

## AWS Lambda ZIP for temporary ChatGPT testing

Run `bun install --frozen-lockfile` and `sh apps/mcp/package-lambda.sh` from the repo root.
Upload `.build/mindvault-lambda.zip` to a new Node.js 22 Lambda with handler
`index.handler`, timeout 30 seconds and 256 MB memory. This entry point is
independent of the local OAuth gateway. It exposes only capture_knowledge.

For discovery, leave all application variables unset. A Function URL with
auth type NONE is public and can incur charges. Use buffered responses.
Append /mcp to the URL without doubling the slash. Add that URL to ChatGPT
as a custom MCP server with no authentication if your workspace permits it.
A browser GET returns 405. Tool calls return WRITES_DISABLED by default.

Optional end-to-end testing allows **any caller** to write as the configured
account for one hour. Use only a disposable account with an isolated test
database. Set these Lambda variables together under Configuration → Environment variables.

- MYNOTES_API_URL is the Convex site origin, e.g. https://hearty-mallard-303.convex.site
  for development, without a trailing slash.
- MYNOTES_API_KEY is generated under MindVault → Settings → MCP Integration
  for the isolated account. It can grant broader access than this tool.
- TEST_WRITES_FROM is the current UTC timestamp from `date -u +%FT%TZ`.
  Writes stop one hour after that timestamp. Clear it to stop earlier.

Delete the public Function URL after testing, remove the variables and rotate
the test key. Use the OAuth gateway flow for personal or production data.

## Acceptance checks

Use synthetic data in a new chat. Give ChatGPT the command instructions from
[MCP_TOOLS.md](MCP_TOOLS.md) and enable the app. Discuss a weather example,
then switch to a pagination decision. Ask for `/save summary`. Inspect the proposed
tool arguments before approval. Only the pagination summary should appear.
Open the confirmed URL and compare the title, content and source. Replay the same
arguments and verify a single page. Check `/save: hello world` preserves exactly
`hello world` as source. An ambiguous request should prompt a question without a call.
Only `/save full discussion` permits selecting the full discussion.

## Failure and retry behavior

The MCP content limit is configurable from 1 to 60,000 UTF-16 code units.
The backend hard limit is 60,000. Keep HTTP requests below the SDK JSON body
limit (100 KB). Notion requests time out after eight seconds. One rate-limit
retry is allowed for waits up to three seconds. The MCP backend timeout is 25 seconds.
Identical validated payloads without a key deduplicate per account and database.
Use a new key for an intentional second copy. On uncertain writes retry the same
payload and key. The service looks up Capture ID and never blindly repeats creation.
If a reservation persists with no matching page, an operator must verify the
original request has stopped and reconcile the reservation before recreating it.

## Local verification

- `node --test apps/mcp/*.test.js` uses temporary loopback ports and mocked Notion responses.
- `bun test apps/web/tests` exercises the Convex route and mutation with a simulated database.
- `tsc -p apps/web/convex --noEmit` checks the Convex TypeScript project.
