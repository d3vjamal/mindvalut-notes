import { test, expect, spyOn } from 'bun:test';
import { messages, runAction } from '../src/lib/uiErrors';
import { readConnection } from '../src/lib/notionConnection';
import { check } from '../convex/grammar';

test('UI actions discard failures and clear the alert on retry', async () => {
  const seen = [];
  const report = value => seen.push(value);
  const error = Object.assign(new Error('private request ID'), { data: { message: 'secret' } });
  expect(await runAction(() => Promise.reject(error), report, messages.login)).toBe(false);
  expect(await runAction(() => { throw error; }, report, messages.save)).toBe(false);
  expect(await runAction(async () => {}, report, messages.save)).toBe(true);
  expect(seen).toEqual(['', messages.login, '', messages.save, '']);
});

test('invalid OAuth session data is handled without displaying parsing details', () => {
  const result = readConnection({ pathname: '/notion/connected', search: '?code=example' },
    { replaceState() {} }, { getItem: () => 'broken', removeItem() {} });
  expect(result).toEqual({ error: true });
});

test('grammar provider errors are replaced before reaching the web client', async () => {
  const original = process.env.GROQ_API_KEY;
  process.env.GROQ_API_KEY = 'test';
  const mock = spyOn(globalThis, 'fetch').mockResolvedValue(
    Response.json({ error: { message: 'sensitive provider information' } }, { status: 400 }));
  try {
    await expect(check._handler({}, { text: 'Example.' })).rejects.toThrow(/^Grammar check unavailable\.$/);
  } finally {
    mock.mockRestore();
    if (original === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = original;
  }
});
