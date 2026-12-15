import { capture } from '../../mcp/service.js';
import { notionAdapter } from '../../mcp/notion.js';
import { failure } from '../../mcp/capture.js';
import { httpRouter, HttpRouter } from 'convex/server';
import { httpAction } from './_generated/server';
import { internal } from './_generated/api';
import { auth } from './auth';

const http = httpRouter();
auth.addHttpRoutes(http);

// Helper: authenticate via Bearer API key, return userId or null
async function authenticateApiKey(ctx: any, request: Request): Promise<any | null> {
  const authHeader = request.headers.get('Authorization') ?? '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  if (!token) return null;

  // Search all userSettings for matching apiKey
  const rows: any[] = await ctx.runQuery(internal.user.findByApiKey, { apiKey: token });
  return rows?.[0]?.userId ?? null;
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

// GET /api/notes?source=&label=&q=&topK=
http.route({
  path: '/api/notes',
  method: 'GET',
  handler: httpAction(async (ctx, request) => {
    const userId = await authenticateApiKey(ctx, request);
    if (!userId) return json({ error: 'Unauthorized' }, 401);

    const url = new URL(request.url);
    const q = url.searchParams.get('q') ?? '';
    const source = url.searchParams.get('source') ?? undefined;
    const label = url.searchParams.get('label') ?? undefined;
    const topK = Number(url.searchParams.get('topK') ?? 50);

    if (q) {
      const results = await ctx.runQuery(internal.notes.internalSearch, { q, userId, source, topK });
      return json({ query: q, results });
    }

    const results = await ctx.runQuery(internal.notes.internalList, { userId, source, label });
    return json({ results });
  }),
});

// POST /api/notes
http.route({
  path: '/api/notes',
  method: 'POST',
  handler: httpAction(async (ctx, request) => {
    const userId = await authenticateApiKey(ctx, request);
    if (!userId) return json({ error: 'Unauthorized' }, 401);

    let body: any;
    try { body = await request.json(); } catch { return json({ error: 'Invalid JSON' }, 400); }

    const { title, content, source, pinned, color, reminder, labels } = body;
    if (!content) return json({ error: 'content required' }, 400);

    const id = await ctx.runMutation(internal.notes.internalCreate, {
      userId,
      title, content, source, pinned, color,
      reminder: reminder != null ? Number(reminder) : undefined,
      labels,
    });
    return json({ id }, 201);
  }),
});

// PUT /api/notes/:id
http.route({
  pathPrefix: '/api/notes/',
  method: 'PUT',
  handler: httpAction(async (ctx, request) => {
    const userId = await authenticateApiKey(ctx, request);
    if (!userId) return json({ error: 'Unauthorized' }, 401);

    const id = new URL(request.url).pathname.split('/').pop() as any;
    let body: any;
    try { body = await request.json(); } catch { return json({ error: 'Invalid JSON' }, 400); }

    const { title, content, source, pinned, color, reminder, archived, trashed, labels } = body;
    try {
      await ctx.runMutation(internal.notes.internalUpdate, {
        id,
        userId,
        title, content, source, pinned, color, archived, trashed, labels,
        reminder: reminder != null ? Number(reminder) : undefined,
      });
      return json({ success: true });
    } catch (err: any) {
      return json({ error: err.message }, 404);
    }
  }),
});

// DELETE /api/notes/:id
http.route({
  pathPrefix: '/api/notes/',
  method: 'DELETE',
  handler: httpAction(async (ctx, request) => {
    const userId = await authenticateApiKey(ctx, request);
    if (!userId) return json({ error: 'Unauthorized' }, 401);

    const id = new URL(request.url).pathname.split('/').pop() as any;
    try {
      await ctx.runMutation(internal.notes.internalRemove, { id, userId });
      return new Response(null, { status: 204 });
    } catch (err: any) {
      return json({ error: err.message }, 404);
    }
  }),
});

// POST /api/sync
http.route({
  path: '/api/sync',
  method: 'POST',
  handler: httpAction(async (ctx, request) => {
    const userId = await authenticateApiKey(ctx, request);
    if (!userId) return json({ error: 'Unauthorized' }, 401);

    try {
      const results = await ctx.runAction(internal.sync.syncUserNotion, { userId });
      return json({ message: 'Sync complete', results });
    } catch (err: any) {
      return json({ error: err.message }, 400);
    }
  }),
});

// GET /api/user/settings
http.route({
  path: '/api/user/settings',
  method: 'GET',
  handler: httpAction(async (ctx, request) => {
    const userId = await authenticateApiKey(ctx, request);
    if (!userId) return json({ error: 'Unauthorized' }, 401);

    const settings = await ctx.runQuery(internal.user.internalGetSettings, { userId });
    return json({
      integrations: {
        notion: settings?.notion ?? null,
      },
      apiKey: settings?.apiKey ?? null,
    });
  }),
});

// PATCH /api/user/settings
http.route({
  path: '/api/user/settings',
  method: 'PATCH',
  handler: httpAction(async (ctx, request) => {
    const userId = await authenticateApiKey(ctx, request);
    if (!userId) return json({ error: 'Unauthorized' }, 401);

    let body: any;
    try { body = await request.json(); } catch { return json({ error: 'Invalid JSON' }, 400); }

    if (!body?.notion) return json({ error: 'Notion settings required' }, 400);
    await ctx.runMutation(internal.user.internalUpdateSettings, {
      userId,
      notion: body.notion,
    });
    return json({ success: true });
  }),
});

// POST /api/user/api-key
http.route({
  path: '/api/user/api-key',
  method: 'POST',
  handler: httpAction(async (ctx, request) => {
    const userId = await authenticateApiKey(ctx, request);
    if (!userId) return json({ error: 'Unauthorized' }, 401);

    const apiKey = await ctx.runMutation(internal.user.internalUpdateSettings, {
      userId,
      apiKey: Array.from(crypto.getRandomValues(new Uint8Array(32)))
        .map(b => b.toString(16).padStart(2, '0'))
        .join(''),
    });
    return json({ apiKey });
  }),
});


// GET /api/health
http.route({
  path: '/api/health',
  method: 'GET',
  handler: httpAction(async () => json({ status: 'ok' })),
});

http.route({
  path: '/api/capture',
  method: 'POST',
  handler: httpAction(async (ctx, request) => {
    try {
      const userId = await authenticateApiKey(ctx, request);
      if (!userId) return json(failure('UNAUTHORIZED', 'Check your MindVault API key.'), 401);
      const { notion } = await ctx.runQuery(internal.user.internalGetSettings, { userId });
      if (!notion?.enabled || !notion.token || !notion.databaseId)
        return json(failure('NOT_CONFIGURED', 'Enable the Notion integration in MindVault.'), 400);
      const raw = await request.json().catch(() => null);
      const state = internal.notes.captureState;
      const store = {
        reserve: (key: string, fingerprint: string) => ctx.runMutation(state, { operation: 'reserve', key, fingerprint }),
        release: (key: string) => ctx.runMutation(state, { operation: 'release', key }),
        confirm: (key: string, page: { id: string; url: string }) => ctx.runMutation(state, { operation: 'confirm', key, page }),
      };
      const result = await capture(raw, [userId, notion.databaseId], store, notionAdapter(notion));
      console.info('capture_knowledge', result.status, 'error_code' in result ? result.error_code : '');
      return json(result, result.success ? 200 : 400);
    } catch {
      return json(failure('UNCONFIRMED', 'Unable to confirm capture. Retry the same request.'), 503);
    }
  }),
});

export default http;
