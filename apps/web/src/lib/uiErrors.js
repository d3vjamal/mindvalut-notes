// Only application-owned copy goes into alerts. Never interpolate thrown values.
export const messages = {
  login: 'We couldn’t sign you in with Notion. Please try again.',
  logout: 'We couldn’t sign you out. Please try again.',
  connect: 'We couldn’t connect to Notion. Please try again.',
  sync: 'Sync couldn’t finish. Check your Notion connection in Settings.',
  grammar: 'Grammar check is unavailable. Please try again later.',
  save: 'We couldn’t save your note. Your draft is still here. Try again.',
  update: 'We couldn’t update your note. Please try again.',
  copy: 'We couldn’t duplicate your note. Please try again.',
  delete: 'We couldn’t move your note to the trash. Please try again.',
  labels: 'We couldn’t save all label changes. Please check your notes and try again.',
  key: 'We couldn’t generate a key. Please try again.',
  clipboard: 'We couldn’t copy to the clipboard. Please copy manually.',
};

export async function runAction(task, setError, message) {
  setError('');
  try {
    await task();
    return true;
  } catch {
    setError(message);
    return false;
  }
}
