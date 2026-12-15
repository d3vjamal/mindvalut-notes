import { v } from 'convex/values';
import { mutation, query, internalMutation, internalQuery, QueryCtx, MutationCtx } from './_generated/server';
import { getAuthUserId } from '@convex-dev/auth/server';

// --- Shared Helper Functions ---

export async function listHelper(ctx: QueryCtx | MutationCtx, { userId, source, label }: { userId: any; source?: string; label?: string }) {
  let notes = await ctx.db
    .query('notes')
    .withIndex('by_user', q => q.eq('userId', userId))
    .collect();

  if (source === 'trash') {
    notes = notes.filter(n => n.trashed);
  } else if (source === 'archive') {
    notes = notes.filter(n => n.archived && !n.trashed);
  } else if (source === 'reminders') {
    notes = notes.filter(n => n.reminder != null && !n.trashed);
  } else if (source && source !== 'all') {
    notes = notes.filter(n => n.source === source && !n.archived && !n.trashed);
  } else {
    notes = notes.filter(n => !n.trashed && !n.archived);
  }

  if (label) notes = notes.filter(n => n.labels?.includes(label));

  return notes.sort((a, b) => (b.updatedAt ?? b._creationTime) - (a.updatedAt ?? a._creationTime));
}

export async function getByNotionIdHelper(ctx: QueryCtx | MutationCtx, { userId, notionId }: { userId: any; notionId: string }) {
  return ctx.db
    .query('notes')
    .withIndex('by_notionId', q => q.eq('notionId', notionId))
    .filter(q => q.eq(q.field('userId'), userId))
    .unique();
}

export async function createHelper(ctx: MutationCtx, args: any) {
  return ctx.db.insert('notes', { ...args, updatedAt: Date.now() });
}

export async function updateHelper(ctx: MutationCtx, { id, userId, ...fields }: any) {
  const note = await ctx.db.get('notes', id);
  if (!note || note.userId !== userId) throw new Error('Not found');
  await ctx.db.patch(id, { ...fields, updatedAt: Date.now() });
}

export async function removeHelper(ctx: MutationCtx, { id, userId }: { id: any; userId: any }) {
  const note = await ctx.db.get('notes', id);
  if (!note || note.userId !== userId) throw new Error('Not found');
  await ctx.db.delete(id);
}

// --- Public Queries ---

export const list = query({
  args: {
    source: v.optional(v.string()),
    label: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    return listHelper(ctx, { ...args, userId });
  },
});

function rankNote(note: { title?: string; content?: string }, terms: string[]): number {
  const title = (note.title ?? '').toLowerCase();
  const content = (note.content ?? '').toLowerCase();
  const matches = terms.reduce((score, term) => {
    return score + (title.includes(term) ? 2 : 0) + (content.includes(term) ? 1 : 0);
  }, 0);
  return Math.min(matches / Math.max(terms.length * 3, 1), 1);
}

export const search = query({
  args: {
    q: v.string(),
    source: v.optional(v.string()),
    topK: v.optional(v.number()),
  },
  handler: async (ctx, { q, source, topK = 50 }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];

    return searchNotes(ctx, userId, q, source, topK);
  },
});

export const internalSearch = internalQuery({
  args: { userId: v.id('users'), q: v.string(), source: v.optional(v.string()), topK: v.number() },
  handler: (ctx, { userId, q, source, topK }) => searchNotes(ctx, userId, q, source, topK),
});

async function searchNotes(ctx: QueryCtx, userId: import('./_generated/dataModel').Id<'users'>,
  q: string, source: string | undefined, topK: number) {
    const byContent = await ctx.db.query('notes')
      .withSearchIndex('search_content', s => s.search('content', q).eq('userId', userId))
      .collect();
    const byTitle = await ctx.db.query('notes')
      .withSearchIndex('search_title', s => s.search('title', q).eq('userId', userId))
      .collect();

    const seen = new Set<string>();
    const merged = [...byContent, ...byTitle].filter(n => {
      if (seen.has(n._id)) return false;
      seen.add(n._id);
      if (n.trashed) return source === 'trash';
      if (n.archived) return source === 'archive';
      if (source && source !== 'all') return n.source === source;
      return true;
    });

    const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return merged
      .map(n => ({ ...n, score: rankNote(n, terms) }))
      .sort((a, b) => b.score - a.score || (b.updatedAt ?? b._creationTime) - (a.updatedAt ?? a._creationTime))
      .slice(0, Math.min(topK, 200));
}


export const getByNotionId = query({
  args: { notionId: v.string() },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    return getByNotionIdHelper(ctx, { ...args, userId });
  },
});

// --- Public Mutations ---

export const create = mutation({
  args: {
    title: v.optional(v.string()),
    content: v.optional(v.string()),
    color: v.optional(v.string()),
    labels: v.optional(v.array(v.string())),
    pinned: v.optional(v.boolean()),
    source: v.optional(v.string()),
    notionId: v.optional(v.string()),
    reminder: v.optional(v.union(v.number(), v.null())),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error('Not authenticated');
    return createHelper(ctx, { ...args, userId });
  },
});

export const update = mutation({
  args: {
    id: v.id('notes'),
    title: v.optional(v.string()),
    content: v.optional(v.string()),
    color: v.optional(v.string()),
    labels: v.optional(v.array(v.string())),
    pinned: v.optional(v.boolean()),
    trashed: v.optional(v.boolean()),
    archived: v.optional(v.boolean()),
    notionId: v.optional(v.string()),
    reminder: v.optional(v.union(v.number(), v.null())),
    source: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error('Not authenticated');
    return updateHelper(ctx, { ...args, userId });
  },
});

export const remove = mutation({
  args: { id: v.id('notes') },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error('Not authenticated');
    return removeHelper(ctx, { ...args, userId });
  },
});

// --- Internal Queries ---

export const internalList = internalQuery({
  args: {
    userId: v.id('users'),
    source: v.optional(v.string()),
    label: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return listHelper(ctx, args);
  },
});

export const internalGetByNotionId = internalQuery({
  args: { userId: v.id('users'), notionId: v.string() },
  handler: async (ctx, args) => {
    return getByNotionIdHelper(ctx, args);
  },
});

// --- Internal Mutations ---

export const internalCreate = internalMutation({
  args: {
    userId: v.id('users'),
    title: v.optional(v.string()),
    content: v.optional(v.string()),
    color: v.optional(v.string()),
    labels: v.optional(v.array(v.string())),
    pinned: v.optional(v.boolean()),
    source: v.optional(v.string()),
    notionId: v.optional(v.string()),
    reminder: v.optional(v.union(v.number(), v.null())),
  },
  handler: async (ctx, args) => {
    return createHelper(ctx, args);
  },
});

export const internalUpdate = internalMutation({
  args: {
    id: v.id('notes'),
    userId: v.id('users'),
    title: v.optional(v.string()),
    content: v.optional(v.string()),
    color: v.optional(v.string()),
    labels: v.optional(v.array(v.string())),
    pinned: v.optional(v.boolean()),
    trashed: v.optional(v.boolean()),
    archived: v.optional(v.boolean()),
    notionId: v.optional(v.string()),
    reminder: v.optional(v.union(v.number(), v.null())),
    source: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return updateHelper(ctx, args);
  },
});

export const internalRemove = internalMutation({
  args: { id: v.id('notes'), userId: v.id('users') },
  handler: async (ctx, args) => {
    return removeHelper(ctx, args);
  },
});


// Convex serializes competing reservations by the indexed key.
export const captureState = internalMutation({
  args: {
    key: v.string(),
    operation: v.union(v.literal('reserve'), v.literal('release'), v.literal('confirm')),
    fingerprint: v.optional(v.string()),
    page: v.optional(v.object({ id: v.string(), url: v.string() })),
  },
  handler: async (ctx, { key, operation, fingerprint, page }) => {
    const row = await ctx.db.query('captures').withIndex('by_key', q => q.eq('key', key)).unique();
    if (operation === 'reserve' && fingerprint) {
      if (row) return { ...row, owner: false };
      await ctx.db.insert('captures', { key, fingerprint });
      return { fingerprint, owner: true };
    }
    if (row && !row.page) {
      if (operation === 'release') await ctx.db.delete(row._id);
      if (operation === 'confirm' && page) await ctx.db.patch(row._id, { page });
    }
  },
});
