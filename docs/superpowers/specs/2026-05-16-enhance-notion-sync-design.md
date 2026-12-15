# Spec: Enhance Notion Sync with Metadata

## Overview
Enhance the Notion synchronization process to include additional metadata for each note: Date, Author, and Source. This ensures that notes in Notion are better organized and traceable.

## Goals
- Include the last updated date of the note.
- Include the email of the user who owns the note.
- Include the source of the note (e.g., 'notion', 'googleKeep', 'Manual').

## Architecture

### User Settings Enhancement
The `userSettings` table does not store the user's email. We will modify the `getSettingsHelper` in `apps/web/convex/user.ts` to fetch the user record from the `users` table and include the `email` field in the returned settings object.

### Sync Logic Enhancement
The `doNotionSync` function in `apps/web/convex/sync.ts` will be updated to:
1. Retrieve the user settings (which now include the email).
2. Construct the Notion API payload with additional properties:
    - `Date`: A `date` property using `note.updatedAt` or current time.
    - `Author`: A `rich_text` property using the user's email.
    - `Source`: A `select` property using the note's `source` field.

## Data Model Changes
None. We are only changing how data is fetched and transmitted.

## Implementation Details

### `apps/web/convex/user.ts`
Modify `getSettingsHelper` to:
```typescript
export async function getSettingsHelper(ctx: QueryCtx | MutationCtx, userId: any) {
  const settings = await ctx.db
    .query('userSettings')
    .withIndex('by_user', q => q.eq('userId', userId))
    .unique();
  const user = await ctx.db.get(userId);
  return {
    ...(settings ?? { userId, notion: null, googleKeep: null, apiKey: null }),
    email: user?.email,
  };
}
```

### `apps/web/convex/sync.ts`
Modify the push logic in `doNotionSync`:
```typescript
  // Push: notes without a notionId
  const allNotes: any[] = await ctx.runQuery(internal.notes.internalList, { userId });
  const unsynced = allNotes.filter((n: any) => !n.notionId);
  
  // Get user details for Author field
  const settings = await ctx.runQuery(internal.user.internalGetSettings, { userId });
  const authorName = settings?.email || 'Unknown User';

  let notionPush = 0;
  for (const note of unsynced) {
    try {
      const res = await fetch('https://api.notion.com/v1/pages', {
        method: 'POST',
        headers,
        body: JSON.stringify({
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
        }),
      });
      // ...
    } catch { /* skip failed notes */ }
  }
```

## Error Handling
- If the user has no email, 'Unknown User' will be used as the author.
- If the note has no source, 'Manual' will be used as the source.
- Standard error handling for Notion API calls (skipping failed notes) remains in place.

## Testing
- Verify `internal.user.getSettings` returns the email.
- Verify the Notion API payload construction logic.
- (Optional) Use a mock or logging to verify the sent payload.
