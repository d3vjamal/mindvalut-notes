import { test, expect, spyOn } from 'bun:test';
import { readConnection, listDatabases } from '../src/lib/notionConnection';
import { connect, finishConnection } from '../convex/notionOAuth';
import { databases } from '../convex/sync';

const auth = { getUserIdentity: async () => ({ subject: 'alice|session' }) };

test('workspace callback consumes matching state once and clears the address bar', () => {
  const callback = (search, expires = Date.now() + 60000) => {
    let pending = JSON.stringify({ state: 'random', userId: 'alice', expires });
    const storage = { getItem: () => pending, removeItem: () => { pending = null; } };
    const history = { replaceState: (_, __, url) => expect(url).toBe('/') };
    const invoke = () => readConnection({ pathname: '/notion/connected', search }, history, storage);
    const result = invoke();
    expect(invoke()).toEqual({ error: true });
    return result;
  };
  expect(callback('?code=one&state=random')).toEqual({ userId: 'alice', code: 'one' });
  expect(callback('?code=one&state=invalid')).toEqual({ error: true });
  expect(callback('?error=access_denied&state=random')).toEqual({ error: true });
  expect(callback('?code=one&state=random', 1)).toEqual({ error: true });
});

test('linking preserves login identity, only stores credentials server-side and defers sync', async () => {
  Object.assign(process.env, { AUTH_NOTION_ID: 'client', AUTH_NOTION_SECRET: 'secret', SITE_URL: 'https://app.example.org' });
  const start = await connect._handler({ auth }, {});
  const url = new URL(start.url);
  expect(url.searchParams.get('redirect_uri')).toBe('https://app.example.org/notion/connected');
  expect(url.searchParams.get('state')).toBe(start.state);
  expect(start.userId).toBe('alice');
  const mock = spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json({
    access_token: 'private', workspace_id: 'ws', workspace_name: 'Example',
  }));
  let stored;
  const ctx = { auth, runMutation: (_, args) => { stored = args; } };
  try {
    await expect(finishConnection._handler(ctx, { userId: 'bob', code: 'one' })).rejects.toThrow();
    expect(mock).toHaveBeenCalledTimes(0);
    expect(await finishConnection._handler(ctx, { userId: 'alice', code: 'one' })).toBeUndefined();
    expect(stored.userId).toBe('alice');
    expect(stored.notion).toEqual({ workspaceName: 'Example', workspaceId: 'ws', token: 'private',
      databaseId: '', enabled: false, autoSync: false });
  } finally { mock.mockRestore(); }
});

test('discovery visits all pages and returns only unique active database names and IDs', async () => {
  const ctx = { auth, runQuery: () => ({ notion: { token: 'private', enabled: false } }) };
  const db = { object: 'data_source', parent: { database_id: '1' }, id: 's1', title: [{ plain_text: 'Team' }, { plain_text: ' notes' }], extra: 'private' };
  const mock = spyOn(globalThis, 'fetch').mockImplementation(async (url, options) => {
    expect(url).toBe('https://api.notion.com/v1/search');
    expect(options.headers.Authorization).toBe('Bearer private');
    const body = JSON.parse(options.body);
    expect(body.filter.value).toBe('data_source');
    return Response.json(body.start_cursor === 'second'
      ? { results: [db, { ...db, id: 's3' }, { ...db, parent: { database_id: '2' }, id: 's2', title: [] }], has_more: false }
      : { results: [db, { ...db, id: '3', archived: true }, { object: 'page' }], has_more: true, next_cursor: 'second' });
  });
  try {
    const result = await listDatabases(args => databases._handler(ctx, args), () => true);
    expect(result).toEqual([{ id: '1', sourceId: 's1', multiple: true, name: 'Team notes' }, { id: '2', sourceId: 's2', name: 'Untitled database' }]);
    expect(mock).toHaveBeenCalledTimes(2);
  } finally { mock.mockRestore(); }
});

test('connection identifies missing configuration without disclosing values', async () => {
  const saved = { ...process.env };
  try {
    process.env.SITE_URL = 'https://app.example.org';
    delete process.env.AUTH_NOTION_ID;
    delete process.env.AUTH_NOTION_SECRET;
    const check = async () => {
      const error = await connect._handler({ auth }, {}).catch(err => err);
      expect(error.data.kind).toBe('notionSetup');
      return error.data.message;
    };
    expect(await check()).toContain('AUTH_NOTION_ID, AUTH_NOTION_SECRET');
    process.env.AUTH_NOTION_SECRET = 'private-test-value';
    const message = await check();
    expect(message).toContain('AUTH_NOTION_ID');
    expect(message).not.toContain('AUTH_NOTION_SECRET');
    expect(message).not.toContain('private-test-value');
    process.env.AUTH_NOTION_ID = 'client';
    process.env.SITE_URL = 'bad origin';
    expect(await check()).toContain('SITE_URL');
  } finally {
    for (const name of ['AUTH_NOTION_SECRET', 'AUTH_NOTION_ID', 'SITE_URL']) {
      if (saved[name] === undefined) delete process.env[name];
      else process.env[name] = saved[name];
    }
  }
});

test('database check reads only the signed-in destination and separates sync requirements', async () => {
  const { checkDatabase } = await import('../convex/sync');
  const mock = spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ properties: {
    Name: { type: 'title' }, Date: { type: 'date' },
    Source: { type: 'select', select: { options: [{ name: 'chatgpt' }] } },
  } }));
  try {
    const runQuery = async (_, args) => {
      expect(args).toEqual({ userId: 'alice' });
      return { notion: { token: 'private', databaseId: 'dest', enabled: true } };
    };
    await expect(checkDatabase._handler({ auth: { getUserIdentity: async () => null }, runQuery }, {})).rejects.toThrow();
    const result = await checkDatabase._handler({ auth, runQuery }, {});
    expect(mock).toHaveBeenCalledTimes(1);
    expect(mock.mock.calls[0][0]).toBe('https://api.notion.com/v1/databases/dest');
    expect(mock.mock.calls[0][1].method).toBe('GET');
    expect(result.issues).toEqual(['Add “Capture ID” as Text.']);
    expect(result.syncWarning).toContain('Author');
    expect(JSON.stringify(result)).not.toContain('private');
  } finally {
    mock.mockRestore();
  }
});
