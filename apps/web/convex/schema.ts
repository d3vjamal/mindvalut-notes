import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';
import { authTables } from '@convex-dev/auth/server';

export default defineSchema({
  ...authTables,
  userSettings: defineTable({
    userId: v.id('users'),
    apiKey: v.optional(v.string()),
    notion: v.optional(v.object({
      token: v.string(),
      workspaceId: v.optional(v.string()),
      workspaceName: v.optional(v.string()),
      databaseId: v.string(),
      enabled: v.boolean(),
      autoSync: v.boolean(),
      lastSync: v.optional(v.number()),
    })),
    // Legacy field retained for existing records only.
    googleKeep: v.optional(v.object({
      enabled: v.boolean(),
    })),
  }).index('by_user', ['userId']),
  captures: defineTable({
    key: v.string(),
    fingerprint: v.string(),
    page: v.optional(v.object({ id: v.string(), url: v.string() })),
  }).index('by_key', ['key']),
  notes: defineTable({
    userId: v.id('users'),
    title: v.optional(v.string()),
    content: v.optional(v.string()),
    color: v.optional(v.string()),
    labels: v.optional(v.array(v.string())),
    pinned: v.optional(v.boolean()),
    trashed: v.optional(v.boolean()),
    archived: v.optional(v.boolean()),
    notionId: v.optional(v.string()),
    // Legacy field retained for existing records only.
    keepId: v.optional(v.string()),
    source: v.optional(v.string()),
    reminder: v.optional(v.number()),
    updatedAt: v.optional(v.number()),
  })
    .index('by_user', ['userId'])
    .index('by_notionId', ['notionId'])
    .searchIndex('search_content', {
      searchField: 'content',
      filterFields: ['userId'],
    })
    .searchIndex('search_title', {
      searchField: 'title',
      filterFields: ['userId'],
    }),
});
