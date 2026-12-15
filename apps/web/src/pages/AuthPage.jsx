import { useState } from 'react';
import { Button, Input, Field, Card, CardHeader, CardTitle, CardContent } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { LogoWithText } from '@/components/Logo';
import { CheckCircle2, LockKeyhole, Sparkles } from 'lucide-react';

export default function AuthPage() {
  const { login, loginWithNotion } = useAuth();
  const [tab, setTab] = useState('signIn'); // 'signIn' | 'signUp'
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  async function startNotion() {
    setLoading(true);
    setError('');
    try {
      await loginWithNotion();
    } catch {
      setError('Notion sign-in is unavailable. Try again or use your email.');
    } finally {
      setLoading(false);
    }
  }

  async function submit(e) {
    e.preventDefault();
    if (!form.email || !form.password) { setError('Email and password are required.'); return; }
    setError('');
    setLoading(true);
    try {
      await login({ email: form.email, password: form.password, flow: tab });
    } catch (err) {
      setError(err.message ?? 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,hsl(var(--primary)/0.12),transparent_32rem),linear-gradient(135deg,hsl(var(--background)),hsl(var(--secondary)))] px-4 py-8">
      <div className="mx-auto grid min-h-[calc(100vh-4rem)] w-full max-w-6xl items-center gap-8 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="hidden lg:block">
          <div className="mb-8 inline-flex items-center gap-2 rounded-full border border-border bg-background/70 px-3 py-1.5 text-xs font-medium text-muted-foreground shadow-sm">
            <Sparkles size={14} className="text-primary" />
            Notes workspace
          </div>
          <h1 className="max-w-2xl text-5xl font-bold leading-tight tracking-tight text-foreground">
            Capture ideas, then find them fast.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground">
            MindVault keeps quick thoughts and meeting takeaways in one calm dashboard built for search.
          </p>
          <div className="mt-9 grid max-w-2xl grid-cols-3 gap-3">
            {[
              ['Quick capture', 'Draft without friction'],
              ['Smart search', 'Find anything instantly'],
              ['Labels', 'Organise your way'],
            ].map(([title, text]) => (
              <div key={title} className="rounded-lg border border-border bg-card/80 p-4 shadow-sm">
                <CheckCircle2 size={17} className="mb-3 text-primary" />
                <p className="text-sm font-semibold">{title}</p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">{text}</p>
              </div>
            ))}
          </div>
        </section>

        <Card className="mx-auto w-full max-w-md border-border/80 bg-card/95 shadow-2xl shadow-slate-900/10 backdrop-blur">
          <CardHeader className="space-y-5 pb-4">
            <div className="flex items-center gap-3">
              <LogoWithText size={36} />
            </div>
            <p className="text-xs text-muted-foreground">
              {tab === 'signIn' ? 'Welcome back to your workspace' : 'Create your notes workspace'}
            </p>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
              {[['signIn', 'Sign in'], ['signUp', 'Register']].map(([t, label]) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => { setTab(t); setError(''); }}
                  className={`h-9 rounded-md text-sm font-medium transition-colors ${
                    tab === t ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </CardHeader>

          <CardContent>
            <Button type="button" variant="outline" className="h-11 w-full" disabled={loading} onClick={startNotion}>
              <span aria-hidden="true" className="grid size-5 place-items-center rounded border border-current font-serif font-bold">N</span>
              Continue with Notion
            </Button>
            <p className="mt-2 text-center text-xs text-muted-foreground">
              Choose which pages to share. Sync stays off until you enable it.
            </p>
            <div className="my-4 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />or use email<span className="h-px flex-1 bg-border" />
            </div>
            <form onSubmit={submit} className="space-y-4">
              <Field label="Email">
                <Input type="email" placeholder="you@example.com" value={form.email} onChange={set('email')} autoComplete="email" />
              </Field>
              <Field label="Password">
                <Input type="password" placeholder="Minimum 6 characters" value={form.password} onChange={set('password')} autoComplete={tab === 'signIn' ? 'current-password' : 'new-password'} />
              </Field>
              {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</p>}
              <Button type="submit" className="h-11 w-full" disabled={loading}>
                <LockKeyhole size={16} />
                {loading ? 'Please wait...' : tab === 'signIn' ? 'Sign in' : 'Create account'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
