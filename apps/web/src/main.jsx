import ErrorBoundary from './components/ErrorBoundary';
import { readConnection } from './lib/notionConnection';
import { api } from './lib/api';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ConvexReactClient } from 'convex/react';
import { ConvexAuthProvider } from '@convex-dev/auth/react';
import './index.css';
import App from './App';
import AuthPage from './pages/AuthPage';
import { useAuth } from './context/AuthContext';

let convex;
function Workspace() {
  convex ??= new ConvexReactClient(import.meta.env.VITE_CONVEX_URL);
  return (
    <ConvexAuthProvider client={convex}>
      <Root />
    </ConvexAuthProvider>
  );
}

function AppSkeleton() {
  return (
    <div className="flex h-screen bg-background text-foreground">
      {/* Sidebar skeleton */}
      <aside className="hidden sm:flex w-72 flex-col border-r border-border bg-background p-4 gap-3">
        <div className="flex items-center gap-2 mb-6 px-2">
          <div className="h-8 w-8 rounded-lg bg-primary/20 animate-pulse" />
          <div className="h-5 w-24 rounded bg-muted animate-pulse" />
        </div>
        {[...Array(6)].map((_, i) => (
          <div key={i} className="h-10 rounded-lg bg-muted/40 animate-pulse" style={{ width: `${70 + Math.random() * 30}%` }} />
        ))}
      </aside>
      {/* Main content skeleton */}
      <main className="flex-1 overflow-hidden p-6 sm:p-8">
        {/* Search bar */}
        <div className="mx-auto max-w-3xl mb-8">
          <div className="h-12 rounded-lg bg-muted/40 animate-pulse" />
        </div>
        {/* Note input */}
        <div className="mx-auto max-w-3xl mb-12">
          <div className="h-12 rounded-lg bg-muted/30 animate-pulse shadow-sm" />
        </div>
        {/* Note cards grid */}
        <div className="mx-auto max-w-7xl columns-1 gap-4 sm:columns-2 lg:columns-3 xl:columns-4">
          {[160, 200, 140, 220, 180, 160, 200, 140].map((h, i) => (
            <div key={i} className="mb-4 break-inside-avoid rounded-xl bg-muted/30 animate-pulse" style={{ height: h }} />
          ))}
        </div>
      </main>
    </div>
  );
}

const callback = readConnection(window.location, window.history, window.sessionStorage);
const setup = new URLSearchParams(location.search).get('setup') === 'notion';
let exchange;

function Root() {
  const { isAuthed, isLoading } = useAuth();

  const [status, setStatus] = useState(callback?.error ? 'failed' : callback ? 'pending' : 'ready');
  useEffect(() => {
    if (!isAuthed || status !== 'pending') return;
    // Share the single-use exchange across StrictMode effect replays.
    exchange ??= convex.action(api.notionOAuth.finishConnection, callback);
    exchange.then(() => setStatus('ready'), () => setStatus('failed'));
  }, [isAuthed, status]);

  if (isLoading || (isAuthed && status === 'pending')) return <AppSkeleton />;

  return isAuthed ? <App openSettings={setup || !!callback} connectionError={status === 'failed'} /> : <AuthPage />;
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <Workspace />
    </ErrorBoundary>
  </StrictMode>
);
