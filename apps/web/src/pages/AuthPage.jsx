import { useState } from 'react';
import { Button } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { LogoWithText } from '../components/Logo';
import { messages, runAction } from '../lib/uiErrors';

export default function AuthPage() {
  const { loginWithNotion } = useAuth();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function startNotion() {
    if (loading) return;
    setLoading(true);
    await runAction(loginWithNotion, setError, messages.login);
    setLoading(false);
  }

  return (
    <main className="grid min-h-screen place-items-center bg-background px-6 py-12 text-foreground">
      <div className="flex w-full max-w-sm flex-col items-center text-center">
        <LogoWithText size={40} />
        <h1 className="mt-8 text-2xl font-semibold tracking-tight">Sign in to MindVault</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Use your Notion account to access your notes and choose which pages to share.
        </p>
        <Button className="mt-7 h-12 w-full" disabled={loading} aria-busy={loading} onClick={startNotion}>
          <span aria-hidden="true" className="grid size-5 place-items-center rounded border border-current font-serif font-bold">N</span>
          {loading ? 'Connecting to Notion…' : 'Continue with Notion'}
        </Button>
        {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
      </div>
    </main>
  );
}
