import { test, expect, spyOn } from 'bun:test';

test('Notion OAuth uses state, exchanges code on server and returns a one-time login code', async () => {
  Object.assign(process.env, {
    AUTH_NOTION_ID: 'test-client', AUTH_NOTION_SECRET: 'test-secret',
    CONVEX_SITE_URL: 'https://test.convex.site', SITE_URL: 'https://app.example.org',
  });
  const { httpRouter } = await import('convex/server');
  const { convexAuth } = await import('@convex-dev/auth/server');
  const { notionProvider } = await import('../convex/notionOAuth');
  const http = httpRouter();
  const { auth } = convexAuth({ providers: [notionProvider('test-client', 'test-secret')] });
  auth.addHttpRoutes(http);
  const invoke = (path, headers = {}) => {
    const request = new Request(process.env.CONVEX_SITE_URL + path, { headers });
    const [route] = http.lookup(new URL(request.url).pathname, 'GET');
    return route._handler(ctx, request);
  };
  let profile;
  const ctx = {
    async runMutation(_, { args }) {
      if (args.type === 'userOAuth') {
        profile = args.profile;
        return 'temporary';
      }
    },
  };
  const start = await invoke('/api/auth/signin/notion?code=verifier');
  const url = new URL(start.headers.get('location'));
  expect(url.origin).toBe('https://api.notion.com');
  expect(url.searchParams.get('client_id')).toBe('test-client');
  expect(url.searchParams.get('owner')).toBe('user');
  const state = url.searchParams.get('state');
  expect(state).toBeTruthy();
  const cookie = start.headers.get('set-cookie').split(';')[0];
  const mock = spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json({
    token_type: 'bearer', access_token: 'server-only', workspace_id: 'ws',
    owner: { type: 'user', user: { id: 'person', name: 'Example' } },
  }));
  try {
    const response = await invoke('/api/auth/callback/notion?code=code&state=' + encodeURIComponent(state), { cookie });
    expect(mock).toHaveBeenCalledTimes(1);
    const [, options] = mock.mock.calls[0];
    expect(JSON.parse(options.body).redirect_uri).toBe('https://test.convex.site/api/auth/callback/notion');
    expect(profile.notionToken).toBe('server-only');
    expect(response.headers.get('location')).toBe('https://app.example.org/?code=temporary');
  } finally {
    mock.mockRestore();
  }
});

test('settings redact credentials and preserve them on database changes', async () => {
  const { getSettings, updateSettings } = await import('../convex/user');
  const row = {
    _id: 'settings', userId: 'person', googleKeep: { enabled: true },
    notion: { token: 'private', workspaceId: 'ws', databaseId: '', enabled: false, autoSync: false },
  };
  const ctx = {
    auth: { getUserIdentity: async () => ({ subject: 'person|session' }) },
    db: {
      query: () => ({ withIndex: () => ({ unique: () => row }) }),
      patch: (_, fields) => Object.assign(row, fields),
    },
  };
  const result = await getSettings._handler(ctx, {});
  expect(result).not.toHaveProperty('googleKeep');
  expect(result.notion.connected).toBe(true);
  expect(result.notion.token).toBeUndefined();
  const notion = { databaseId: 'db', enabled: true, autoSync: false };
  await updateSettings._handler(ctx, { notion: { ...notion } });
  expect(row.notion.token).toBe('private');
  expect(row.notion.databaseId).toBe('db');
  await expect(updateSettings._handler(ctx, { notion: { ...notion, token: 'replacement' } })).rejects.toThrow();
});

test('web auth rejects password sign-in and registration', async () => {
  const { signIn } = await import('../convex/auth');
  const log = spyOn(console, 'error').mockImplementation(() => {});
  try {
    for (const flow of ['signIn', 'signUp']) {
      await expect(signIn._handler({}, { provider: 'password', params: { flow } }))
        .rejects.toThrow(/Provider .*password.* is not configured/);
    }
  } finally {
    log.mockRestore();
  }
});
