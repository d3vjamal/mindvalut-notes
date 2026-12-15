import type { MutationCtx } from './_generated/server';
import { convexAuth } from '@convex-dev/auth/server';
import { notionProvider } from './notionOAuth';

const { AUTH_NOTION_ID, AUTH_NOTION_SECRET } = process.env;

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: AUTH_NOTION_ID && AUTH_NOTION_SECRET
    ? [notionProvider(AUTH_NOTION_ID, AUTH_NOTION_SECRET)]
    : [],
  callbacks: {
    async createOrUpdateUser(ctx, { existingUserId, profile }) {
      // Only a previously linked provider ID identifies an existing account.
      const userId = existingUserId ?? await ctx.db.insert('users', {
        ...(profile.email ? { email: profile.email } : {}),
        ...(profile.name ? { name: profile.name } : {}),
      });
      const settings = await (ctx as MutationCtx).db.query('userSettings')
        .withIndex('by_user', q => q.eq('userId', userId)).unique();
      const prior = settings?.notion;
      const notion = {
        ...(prior?.workspaceId === profile.workspaceId ? prior :
          { enabled: false, autoSync: false, databaseId: '' }),
        token: profile.notionToken,
        workspaceId: profile.workspaceId,
        workspaceName: profile.workspaceName,
      };
      if (settings) await ctx.db.patch(settings._id, { notion });
      else await ctx.db.insert('userSettings', { userId, notion });
      return userId;
    },
  },
});
