import { getAuthUserId } from '@convex-dev/auth/server';
import { action } from './_generated/server';
import { internal } from './_generated/api';
import { ConvexError, v } from 'convex/values';

import { customFetch } from '@auth/core';
import type { OAuthConfig } from '@auth/core/providers';

const tokenUrl = 'https://api.notion.com/v1/oauth/token';

export function notionProvider(clientId: string, clientSecret: string): OAuthConfig<any> {
  return {
    id: 'notion',
    name: 'Notion',
    type: 'oauth',
    clientId,
    clientSecret,
    checks: ['state'],
    authorization: {
      url: 'https://api.notion.com/v1/oauth/authorize',
      params: { owner: 'user', response_type: 'code' },
    },
    token: tokenUrl,
    async [customFetch](url, init) {
      if (String(url) !== tokenUrl || !(init?.body instanceof URLSearchParams))
        throw new Error('Unexpected Notion authorization request');
      const headers = new Headers(init.headers);
      headers.set('Content-Type', 'application/json');
      return fetch(tokenUrl, {
        ...init, headers, redirect: 'error',
        body: JSON.stringify(Object.fromEntries(init.body)),
      });
    },
    userinfo: {
      url: 'https://api.notion.com/v1/users/me',
      async request({ tokens }: { tokens: Record<string, unknown> }) {
        // Notion includes the authorizing person in the code exchange.
        const owner = tokens.owner as { type?: string; user?: { id?: string } } | undefined;
        if (owner?.type !== 'user' || !owner.user?.id) throw new Error('Notion user access required');
        return owner.user;
      },
    },
    profile(user, tokens) {
      if (!user.id || !tokens.access_token || typeof tokens.workspace_id !== 'string')
        throw new Error('Incomplete Notion authorization');
      return {
        id: user.id,
        name: user.name || 'Notion user',
        ...(user.person?.email ? { email: user.person.email } : {}),
        notionToken: tokens.access_token,
        workspaceId: tokens.workspace_id,
        workspaceName: tokens.workspace_name || 'Notion workspace',
      };
    },
  };
}

function connectionConfig() {
  const id = process.env.AUTH_NOTION_ID?.trim();
  const secret = process.env.AUTH_NOTION_SECRET?.trim();
  const site = process.env.SITE_URL?.trim();
  const missing = [
    !id && 'AUTH_NOTION_ID',
    !secret && 'AUTH_NOTION_SECRET',
    !site && 'SITE_URL',
  ].filter(Boolean);
  if (!id || !secret || !site) {
    throw new ConvexError({ kind: 'notionSetup', message:
      'Notion needs these Convex environment variables before it can connect — ' + missing.join(', ') + '.' });
  }
  try {
    const redirect = new URL('/notion/connected', site);
    if (!['http:', 'https:'].includes(redirect.protocol) || redirect.username || redirect.password)
      throw new Error();
    return { id, secret, redirect: redirect.href };
  } catch {
    throw new ConvexError({ kind: 'notionSetup', message: 'Set SITE_URL in Convex to the web app origin, including https:// or http://.' });
  }
}

// Authorize a workspace for an existing session without switching login identities.
export const connect = action({
  args: {},
  handler: async ctx => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError({ kind: 'notionSetup', message: 'Sign in again before connecting Notion.' });
    const { id, redirect } = connectionConfig();
    const state = crypto.randomUUID();
    const params = new URLSearchParams({
      client_id: id, owner: 'user', response_type: 'code', redirect_uri: redirect, state,
    });
    return { userId, state, url: 'https://api.notion.com/v1/oauth/authorize?' + params };
  },
});

export const finishConnection = action({
  args: { code: v.string(), userId: v.id('users') },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId || userId !== args.userId || !args.code || args.code.length > 2048)
      throw new Error('Invalid Notion connection');
    const { id, secret, redirect } = connectionConfig();
    const response = await fetch(tokenUrl, {
      method: 'POST', redirect: 'error',
      headers: { Authorization: 'Basic ' + btoa(id + ':' + secret), 'Content-Type': 'application/json' },
      body: JSON.stringify({ grant_type: 'authorization_code', code: args.code, redirect_uri: redirect }),
    });
    if (!response.ok) throw new Error('Notion authorization failed');
    const data = await response.json();
    if (!data.access_token || !data.workspace_id) throw new Error('Incomplete Notion connection');
    await ctx.runMutation(internal.user.internalUpdateSettings, {
      userId, notion: {
        token: data.access_token, workspaceId: data.workspace_id,
        workspaceName: data.workspace_name || 'Notion workspace',
        databaseId: '', enabled: false, autoSync: false,
      },
    });
  },
});
