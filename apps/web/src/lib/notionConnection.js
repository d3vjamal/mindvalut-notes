// Handle the workspace callback before Convex Auth looks for its own login code.
const key = 'notion-connect';
export function beginConnection({ url, state, userId }) {
  sessionStorage.setItem(key, JSON.stringify({ state, userId, expires: Date.now() + 600000 }));
  window.location.assign(url);
}

export function readConnection(location, history, storage) {
  if (location.pathname !== '/notion/connected') return null;
  const params = new URLSearchParams(location.search);
  history.replaceState(null, '', '/');
  let pending;
  try {
    const saved = storage.getItem(key);
    storage.removeItem(key);
    pending = saved && JSON.parse(saved);
  } catch {
    return { error: true };
  }
  const code = params.get('code');
  if (!pending || pending.expires <= Date.now() || !code || params.get('state') !== pending.state)
    return { error: true };
  return { code, userId: pending.userId };
}

export async function listDatabases(fetchPage, active) {
  const items = new Map();
  const seen = new Set();
  let cursor;
  do {
    if (seen.has(cursor)) throw new Error('Repeated cursor');
    seen.add(cursor);
    const page = await fetchPage(cursor ? { cursor } : {});
    if (!active()) return [];
    for (const db of page.items) {
      const prior = items.get(db.id);
      if (!prior) items.set(db.id, db);
      else if (prior.sourceId !== db.sourceId) prior.multiple = true;
    }
    cursor = page.next;
    if (cursor) await new Promise(resolve => setTimeout(resolve, 350));
  } while (cursor && active());
  return [...items.values()].sort((a, b) => a.name.localeCompare(b.name));
}
