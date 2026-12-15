import { useConvexAuth, useQuery } from 'convex/react';
import { useAuthActions } from '@convex-dev/auth/react';
import { api } from '@convex/_generated/api';

export function useAuth() {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const { signIn, signOut } = useAuthActions();
  const viewer = useQuery(api.user.viewer, isAuthenticated ? {} : 'skip');

  return {
    isAuthed: isAuthenticated,
    isLoading,
    email: viewer?.email ?? viewer?.name ?? null,
    login: ({ email, password, flow = 'signIn' }) =>
      signIn('password', { email, password, flow }),
    loginWithNotion: () => signIn('notion', { redirectTo: '/?setup=notion' }),
    logout: signOut,
  };
}

export function AuthProvider({ children }) {
  return children;
}
