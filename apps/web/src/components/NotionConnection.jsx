import { useEffect, useState } from 'react';
import { useAction, useMutation } from 'convex/react';
import { Check, Database, RefreshCw } from 'lucide-react';
import { api } from '../lib/api';
import { beginConnection, listDatabases } from '../lib/notionConnection';
import { Button, Input } from './ui';

export default function NotionConnection({ notion, connectionError }) {
  const connect = useAction(api.notionOAuth.connect);
  const fetchPage = useAction(api.sync.databases);
  const update = useMutation(api.user.updateSettings);
  const checkDatabase = useAction(api.sync.checkDatabase);
  const [report, setReport] = useState(null);
  const sync = useAction(api.sync.syncNotion);
  const [items, setItems] = useState(null);
  const [refresh, setRefresh] = useState(0);
  const [filter, setFilter] = useState('');
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(connectionError ? 'Authorization cancelled or expired. Try again.' : '');
  const connected = notion?.connected;
  const current = items?.find(db => db.id.replaceAll('-', '') === notion?.databaseId?.replaceAll('-', ''));
  const matches = items?.filter(db => db.name.toLowerCase().includes(filter.trim().toLowerCase()));

  useEffect(() => {
    if (!connected) return;
    let active = true;
    setItems(null);
    setSelected(null);
    const timer = setTimeout(() => {
      listDatabases(fetchPage, () => active).then(list => {
        if (active) setItems(list);
      }).catch(() => {
        if (!active) return;
        setItems([]);
        setError('Could not load databases. Refresh or authorize Notion again.');
      });
    }, 0);
    return () => { active = false; clearTimeout(timer); };
  }, [connected, notion?.workspaceId, fetchPage, refresh]);

  async function run(task, failure) {
    setBusy(true);
    setReport(null);
    setError('');
    setMessage('');
    try { await task(); }
    catch (err) {
      setError(err?.data?.kind === 'notionSetup' ? err.data.message : failure);
    }
    finally { setBusy(false); }
  }

  function save(databaseId, enabled, autoSync) {
    run(async () => {
      await update({ notion: { databaseId, enabled, autoSync } });
      setSelected(null);
      setMessage(enabled ? 'Notion settings saved.' : 'Notion sync and capture paused.');
    }, 'Could not save the destination. Refresh and try again.');
  }

  return (
    <section className="space-y-4 rounded-xl border border-border bg-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Notion</h2>
          <p className="text-sm text-muted-foreground">
            {connected ? notion.workspaceName || 'Connected workspace' : 'Choose which databases MindVault can access.'}
          </p>
        </div>
        <Button disabled={busy} variant={connected ? 'outline' : 'default'} onClick={() => run(
          async () => {
            const connection = await connect({});
            if (new URL(connection.url).searchParams.get('redirect_uri') !== window.location.origin + '/notion/connected') {
              setError('Set SITE_URL in Convex to ' + window.location.origin + ' so Notion returns to this browser session.');
              return;
            }
            beginConnection(connection);
          },
          'Notion authorization is unavailable. Check the OAuth setup and try again.'
        )}>{connected ? 'Manage access' : 'Connect Notion'}</Button>
      </div>
      {connected && <p className="text-xs text-muted-foreground">Reauthorizing pauses sync until you confirm a database again.</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {message && <p role="status" className="text-sm text-primary">{message}</p>}
      {connected && selected ? (
        <div className="space-y-4 rounded-lg border border-border p-4">
          <h3 className="font-semibold">Confirm your destination</h3>
          <p className="break-words text-sm">Save future captures to <strong>{selected.name}</strong> in {notion.workspaceName || 'Notion'}?</p>
          <p className="text-sm text-muted-foreground">Existing notes stay where they are. Scheduled sync will be off.</p>
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy} onClick={() => save(selected.id, true, false)}>
              <Check size={16} />Confirm database
            </Button>
            <Button disabled={busy} variant="outline" onClick={() => setSelected(null)}>Back</Button>
          </div>
        </div>
      ) : connected && <>
        {notion.databaseId && (
          <div className="space-y-3 rounded-lg bg-muted p-4 text-sm">
            <p className="break-words font-medium">{notion.enabled ? 'Destination' : 'Paused'} · {current?.name || (items ? 'Saved database unavailable' : 'Loading…')}</p>
            {notion.enabled && <>
              <div className="space-y-2">
                <Button variant="outline" disabled={busy} onClick={() => run(async () => {
                  const result = await checkDatabase({});
                  setReport({ ...result, id: notion.databaseId });
                }, 'Could not read the database. Check Notion access and confirm the destination.')}>
                  Check database
                </Button>
                <p className="text-xs text-muted-foreground">Checks column types without reading or syncing notes.</p>
                {report?.id === notion.databaseId && (
                  <div role="status" className="space-y-1">
                    <p className="font-medium">{report.issues.length
                      ? 'Fix these columns for ChatGPT capture'
                      : 'ChatGPT capture columns match.'}</p>
                    {report.issues.map(issue => <p key={issue}>{issue}</p>)}
                    {report.sourceWarning && <p>{report.sourceWarning}</p>}
                    {report.syncWarning && <p>{report.syncWarning}</p>}
                  </div>
                )}
              </div>
              <label className="flex items-start gap-2">
                <input type="checkbox" className="mt-1" disabled={busy || !current && !notion.autoSync}
                  checked={notion.autoSync} onChange={e => save(notion.databaseId, true, e.target.checked)} />
                Sync unsynced notes and import database pages every 15 minutes
              </label>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" disabled={busy || !current} onClick={() => run(async () => {
                  const result = await sync({});
                  setMessage(`Sent ${result.notionPush} notes and imported ${result.notionPull} pages.`);
                }, 'Sync failed. Check database permissions and properties.')}>Sync now</Button>
                <Button variant="ghost" disabled={busy} onClick={() => save(notion.databaseId, false, false)}>Pause integration</Button>
              </div>
            </>}
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-medium">Shared databases {items && '(' + items.length + ')'}</h3>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => {
            setError(''); setMessage(''); setRefresh(n => n + 1);
          }}><RefreshCw size={14} />Refresh</Button>
        </div>
        {items === null ? <p role="status" className="text-sm">Finding databases…</p> :
          !items.length ? <p className="text-sm text-muted-foreground">No databases found. Share a database through Manage access, then refresh.</p> :
          <>
            <Input aria-label="Filter databases" placeholder="Find a database" value={filter} onChange={e => setFilter(e.target.value)} />
            <div className="max-h-64 overflow-y-auto rounded-lg border border-border">
              {!matches.length && <p className="p-3 text-sm">No matches</p>}
              {matches.map(db => (
                <button key={db.id} type="button" disabled={busy || db.multiple} onClick={() => {
                  setSelected(db); setMessage(''); setError('');
                }} className="flex w-full items-center gap-3 border-b border-border p-3 text-left text-sm last:border-0 hover:bg-muted">
                  <Database size={16} className="shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1 break-words">{db.name}
                    {db.multiple && <small className="block text-muted-foreground">Multiple data sources · unavailable for sync</small>}
                  </span>
                  <span className="text-xs text-muted-foreground">{db.id.slice(-6)}</span>
                  {notion.enabled && db === current && <Check size={16} aria-label="Current destination" />}
                </button>
              ))}
            </div>
          </>}
      </>}
    </section>
  );
}
