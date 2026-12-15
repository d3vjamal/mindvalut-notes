import { captureSchemaIssues, notionAdapter } from '../../mcp/notion.js';
import { action, internalAction, internalQuery } from './_generated/server';
import { getAuthUserId } from '@convex-dev/auth/server';
import { internal } from './_generated/api';
import { v } from 'convex/values';

// Helper to make Notion API requests via fetch (SDK not compatible with Convex runtime)
async function notionFetch(endpoint: string, token: string, method = 'GET', body?: any, version = '2022-06-28') {
  const res = await fetch(`https://api.notion.com/v1${endpoint}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Notion-Version': version,
      'Content-Type': 'application/json',
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const data = await res.json();
  if (!res.ok) {
    const err: any = new Error(data.message || res.statusText);
    err.status = res.status;
    throw err;
  }
  return data;
}

// Fetch all block children of a Notion page and extract plain text content
async function fetchPageContent(pageId: string, token: string): Promise<string> {
  try {
    const data = await notionFetch(`/blocks/${pageId}/children?page_size=100`, token);
    const lines: string[] = [];
    for (const block of data.results ?? []) {
      const type = block.type;
      const richTexts = block[type]?.rich_text;
      if (Array.isArray(richTexts)) {
        const text = richTexts.map((rt: any) => rt.plain_text ?? '').join('');
        if (type === 'bulleted_list_item') {
          lines.push(`• ${text}`);
        } else if (type === 'numbered_list_item') {
          lines.push(`- ${text}`);
        } else if (type === 'to_do') {
          const checked = block.to_do?.checked ? '☑' : '☐';
          lines.push(`${checked} ${text}`);
        } else if (type?.startsWith('heading')) {
          lines.push(`\n${text}\n`);
        } else {
          lines.push(text);
        }
      }
    }
    return lines.join('\n').trim() || '';
  } catch (err) {
    console.error(`[fetchPageContent] Failed for page ${pageId}:`, err);
    return '';
  }
}

async function doNotionSync(
  ctx: any,
  userId: any,
  notion: { token: string; databaseId: string; enabled: boolean; autoSync: boolean; lastSync?: number },
): Promise<{ notionPush: number; notionPull: number }> {

  // Validate connection first
  try {
    await notionFetch(`/databases/${notion.databaseId}`, notion.token);
  } catch (error: any) {
    if (error.status === 401) {
      throw new Error("Invalid Integration Token. Please check your token in Notion Settings.");
    } else if (error.status === 404) {
      throw new Error("Database ID not found. Ensure the ID is correct and you have SHARED the database with your integration in Notion.");
    } else {
      throw new Error(`Notion API Error: ${error.message}`);
    }
  }

  // Push: notes without a notionId
  const allNotes: any[] = await ctx.runQuery(internal.notes.internalList, { userId });
  const unsynced = allNotes.filter((n: any) => !n.notionId);
  
  const user = await ctx.runQuery(internal.user.internalGet, { userId });
  const authorName = user?.email || 'Unknown User';

  let notionPush = 0;
  for (const note of unsynced) {
    try {
      const data = await notionFetch('/pages', notion.token, 'POST', {
        parent: { database_id: notion.databaseId },
        properties: {
          title: { title: [{ text: { content: note.title || 'Untitled' } }] },
          Date: { date: { start: new Date(note.updatedAt || Date.now()).toISOString() } },
          Author: { rich_text: [{ text: { content: authorName } }] },
          Source: { select: { name: note.source || 'Manual' } }
        },
        children: [{
          object: 'block',
          type: 'paragraph',
          paragraph: {
            rich_text: [{ text: { content: (note.content || '').replace(/<[^>]*>?/gm, '') } }],
          },
        }],
      });
      if (data.id) {
        await ctx.runMutation(internal.notes.internalUpdate, { id: note._id, userId, notionId: data.id });
        notionPush++;
      }
    } catch (e) {
      console.error(`[doNotionSync] Failed to push note ${note._id}:`, e);
    }
  }

  // Pull: pages from Notion not yet in our DB
  let notionPull = 0;
  try {
    console.log(`[doNotionSync] Pulling from Notion database: ${notion.databaseId}`);
    
    // NOTE: The query endpoint requires a POST with a JSON body (even if empty)
    const data = await notionFetch(`/databases/${notion.databaseId}/query`, notion.token, 'POST', {});
    
    console.log(`[doNotionSync] Found ${data.results?.length || 0} results in Notion.`);
    
    for (const page of data.results ?? []) {
      const notionId = page.id;
      const exists: any = await ctx.runQuery(internal.notes.internalGetByNotionId, { userId, notionId });
      
      if (!exists) {
        // Robust title detection: find the FIRST property of type 'title'
        const titleProp = Object.values(page.properties).find((p: any) => p.type === 'title') as any;
        const title = titleProp?.title?.[0]?.plain_text || 'Untitled Notion Note';
        
        // Fetch actual block content from the Notion page
        const content = await fetchPageContent(notionId, notion.token);
        
        console.log(`[doNotionSync] Importing new note: "${title}" (${notionId}) - ${content.length} chars`);
        
        await ctx.runMutation(internal.notes.internalCreate, {
          userId,
          title,
          content: content || 'Empty note from Notion.',
          source: 'notion',
          notionId,
        });
        notionPull++;
      } else if (exists.content === 'Pulled from Notion.' || !exists.content) {
        // Re-fetch content for notes that had placeholder text
        const content = await fetchPageContent(notionId, notion.token);
        if (content) {
          await ctx.runMutation(internal.notes.internalUpdate, { id: exists._id, userId, content });
          console.log(`[doNotionSync] Updated content for "${exists.title}" (${notionId}) - ${content.length} chars`);
        }
      }
    }
  } catch (err) {
    console.error("[doNotionSync] Fatal error during pull:", err);
  }

  await ctx.runMutation(internal.user.internalUpdateSettings, {
    userId,
    notion: { ...notion, lastSync: Date.now() },
  });

  return { notionPush, notionPull };
}

// Manual sync triggered by the authenticated user
export const syncNotion = action({
  args: {
    config: v.optional(v.object({
      token: v.string(),
      databaseId: v.string(),
    })),
  },
  handler: async (ctx, args): Promise<{ notionPush: number; notionPull: number }> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error('Not authenticated');

    let notion: any;
    
    if (args.config) {
      console.log(`[syncNotion] Using provided config for user ${userId}`);
      notion = { ...args.config, enabled: true, autoSync: false };
    } else {
      const settings = await ctx.runQuery(internal.user.internalGetSettings, { userId });
      notion = settings?.notion;
      
      console.log(`[syncNotion] User: ${userId}`);
      console.log(`[syncNotion] Integration Enabled: ${notion?.enabled}`);

      if (!notion || !notion.enabled || !notion.token || !notion.databaseId) {
        const missing = !notion ? 'No settings found' : !notion.enabled ? 'Integration disabled' : !notion.token ? 'Token missing' : 'Database ID missing';
        throw new Error(`Notion Sync Not Ready: ${missing}. Connect Notion in Settings and confirm a destination first.`);
      }
    }

    return doNotionSync(ctx, userId, notion);
  },
});


// Internal action to sync a single user by userId (used by scheduler)
export const syncUserNotion = internalAction({
  args: { userId: v.id('users') },
  handler: async (ctx, { userId }) => {
    const settings = await ctx.runQuery(internal.user.internalGetSettings, { userId });
    const notion = settings?.notion;
    if (!notion?.enabled || !notion.autoSync) {
      console.log(`[syncUserNotion] Skipping user ${userId}: enabled=${notion?.enabled}, autoSync=${notion?.autoSync}`);
      return;
    }
    try {
      await doNotionSync(ctx, userId, notion);
    } catch (err) {
      console.error(`[autoSync] Failed for user ${userId}:`, err);
    }
  },
});


// Scheduled action: runs every 15 minutes, syncs all eligible users
export const autoSyncAll = internalAction({
  args: {},
  handler: async (ctx) => {
    const rows: any[] = await ctx.runQuery(internal.sync.getUsersWithAutoSync);
    for (const row of rows) {
      try {
        await doNotionSync(ctx, row.userId, row.notion);
      } catch (err) {
        console.error(`[autoSync] Failed for user ${row.userId}:`, err);
      }
    }
  },
});

// Internal query to get all users with autoSync enabled
export const getUsersWithAutoSync = internalQuery({
  args: {},
  handler: async (ctx) => {
    const settings = await ctx.db.query('userSettings').collect();
    return settings.filter(s => s.notion?.enabled && s.notion?.autoSync);
  },
});


// Fetch one page at a time so a large workspace does not exhaust an action's limits.
export const databases = action({
  args: { cursor: v.optional(v.string()) },
  handler: async (ctx, { cursor }): Promise<{
    items: { id: string; sourceId: string; name: string }[]; next: string | null;
  }> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error('Sign in first');
    const { notion } = await ctx.runQuery(internal.user.internalGetSettings, { userId });
    if (!notion?.token) throw new Error('Connect Notion first');
    try {
      const data = await notionFetch('/search', notion.token, 'POST', {
        filter: { property: 'object', value: 'data_source' },
        page_size: 100,
        ...(cursor ? { start_cursor: cursor } : {}),
      }, '2025-09-03');
      return {
        items: data.results
          .filter((db: any) => db.object === 'data_source' && db.parent?.database_id && !db.archived && !db.in_trash)
          .map((db: any) => ({
            id: db.parent.database_id,
            sourceId: db.id,
            name: db.title?.map((part: any) => part.plain_text).join('').trim() || 'Untitled database',
          })),
        next: data.has_more ? data.next_cursor : null,
      };
    } catch {
      throw new Error('Unable to list shared Notion databases');
    }
  },
});


export const checkDatabase = action({
  args: {},
  handler: async (ctx): Promise<{ issues: string[]; syncWarning?: string; sourceWarning?: string }> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error('Sign in first');
    const { notion } = await ctx.runQuery(internal.user.internalGetSettings, { userId });
    if (!notion?.enabled || !notion.token || !notion.databaseId)
      throw new Error('Confirm a Notion destination first');
    const { properties } = await notionAdapter(notion).describe();
    const issues = captureSchemaIssues(properties);
    if (!properties) return { issues };
    return {
      issues,
      ...(properties.Author?.type !== 'rich_text' && {
        syncWarning: 'For note sync only, set “Author” to Text. ChatGPT capture does not require it.',
      }),
      ...(properties.Source?.type === 'select' &&
        !properties.Source.select?.options?.some((option: { name: string }) => option.name === 'chatgpt') && {
          sourceWarning: 'Add “chatgpt” to Source if your integration cannot create select options.',
        }),
    };
  },
});
