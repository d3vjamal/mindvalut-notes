import { messages, runAction } from '../lib/uiErrors';
import NotionConnection from '../components/NotionConnection';
import { useState } from 'react';
import { useQuery, useMutation } from 'convex/react';
import { Button, Input, Field } from '../components/ui';
import { ArrowLeft, Key, Copy } from 'lucide-react';
import { api } from '../lib/api';

export default function SettingsPage({ onBack, connectionError }) {
  const stored = useQuery(api.user.getSettings);
  const generateApiKey = useMutation(api.user.generateApiKey);

  const [error, setError] = useState('');

  const loading = stored === undefined;
  const currentApiKey = stored?.apiKey ?? '';

  async function handleGenerateKey() {
    await runAction(() => generateApiKey(), setError, messages.key);
  }

  if (loading) return <div className="p-8 text-center">Loading settings...</div>;

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <div className="mb-8 flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={onBack} className="rounded-full">
          <ArrowLeft size={20} />
        </Button>
        <h1 className="text-2xl font-bold">Settings</h1>
      </div>

      <div className="space-y-8">
        <NotionConnection notion={stored?.notion} connectionError={connectionError} />

        <section className="rounded-xl border border-border bg-card p-6">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">MCP Integration</h2>
            <p className="text-sm text-muted-foreground">Use your notes with AI platforms using Model Context Protocol</p>
          </div>
          <div className="space-y-4">
            <Field label="API Key">
              <div className="flex gap-2">
                <Input type="text" readOnly placeholder="Generate a key to get started" value={currentApiKey} />
                <Button variant="outline" size="icon" aria-label="Copy API key" onClick={() => runAction(() => navigator.clipboard.writeText(currentApiKey), setError, messages.clipboard)} disabled={!currentApiKey}>
                  <Copy size={18} />
                </Button>
              </div>
            </Field>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button onClick={handleGenerateKey} variant="secondary" className="w-full">
              <Key size={16} />
              {currentApiKey ? 'Regenerate API Key' : 'Generate API Key'}
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
