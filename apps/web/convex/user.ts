import { v } from 'convex/values';
import { mutation, query, internalMutation, internalQuery, QueryCtx, MutationCtx } from './_generated/server';
import { getAuthUserId } from '@convex-dev/auth/server';

// --- Shared Helper Functions ---

export async function getSettingsHelper(ctx: QueryCtx | MutationCtx, userId: any) {
  const settings = await ctx.db
    .query('userSettings')
    .withIndex('by_user', q => q.eq('userId', userId))
    .unique();
  if (!settings) return { userId, notion: null, apiKey: null };
  const { googleKeep: _legacy, ...current } = settings;
  return current;
}

export async function updateSettingsHelper(ctx: MutationCtx, userId: any, args: any) {
  const existing = await ctx.db
    .query('userSettings')
    .withIndex('by_user', q => q.eq('userId', userId))
    .unique();
  if (existing) {
    const update: any = { ...args };
    if (args.notion) update.notion = { ...(existing.notion || {}), ...args.notion };
    await ctx.db.patch(existing._id, update);
  } else {
    await ctx.db.insert('userSettings', { userId, ...args });
  }
}

// --- Public Queries ---

// Used by HTTP actions to authenticate API key requests
export const findByApiKey = internalQuery({
  args: { apiKey: v.string() },
  handler: async (ctx, { apiKey }) => {
    return ctx.db
      .query('userSettings')
      .filter(q => q.eq(q.field('apiKey'), apiKey))
      .collect();
  },
});

export const viewer = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    return ctx.db.get(userId);
  },
});

export const getSettings = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const settings = await getSettingsHelper(ctx, userId);
    if (!settings.notion) return settings;
    const { token, ...notion } = settings.notion;
    return { ...settings, notion: { ...notion, connected: !!token } };
  },
});

// --- Public Mutations ---

export const updateSettings = mutation({
  args: {
    notion: v.optional(v.object({
      token: v.optional(v.string()),
      databaseId: v.string(),
      enabled: v.boolean(),
      autoSync: v.boolean(),
      lastSync: v.optional(v.number()),
    })),
    apiKey: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error('Not authenticated');
    if (args.notion) {
      const { notion } = await getSettingsHelper(ctx, userId);
      if (notion?.workspaceId && args.notion.token) throw new Error('Reconnect through Notion sign-in');
      const token = args.notion.token?.trim() || notion?.token || '';
      if (args.notion.enabled && (!token || !args.notion.databaseId.trim()))
        throw new Error('Connect Notion and enter a database ID before enabling sync.');
      args.notion.token = token;
    }
    return updateSettingsHelper(ctx, userId, args);
  },
});

export const generateApiKey = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error('Not authenticated');
    const apiKey = Array.from(crypto.getRandomValues(new Uint8Array(32)))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
    await updateSettingsHelper(ctx, userId, { apiKey });
    return apiKey;
  },
});

// --- Internal Queries ---

export const internalGet = internalQuery({
  args: { userId: v.id('users') },
  handler: async (ctx, { userId }) => {
    return ctx.db.get(userId);
  },
});

export const internalGetSettings = internalQuery({
  args: { userId: v.id('users') },
  handler: async (ctx, { userId }) => {
    return getSettingsHelper(ctx, userId);
  },
});

// --- Internal Mutations ---

export const internalUpdateSettings = internalMutation({
  args: {
    userId: v.id('users'),
    notion: v.optional(v.object({
      token: v.string(),
      workspaceId: v.optional(v.string()),
      workspaceName: v.optional(v.string()),
      databaseId: v.string(),
      enabled: v.boolean(),
      autoSync: v.boolean(),
      lastSync: v.optional(v.number()),
    })),
    apiKey: v.optional(v.string()),
  },
  handler: async (ctx, { userId, ...args }) => {
    return updateSettingsHelper(ctx, userId, args);
  },
});

