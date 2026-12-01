import type { Session } from '@supabase/supabase-js';
import { functionsCaller, type createSupabase } from '../supabase';

const session = (token: string, expiresAt: number) => ({ access_token: token, expires_at: expiresAt / 1000 }) as Session;
function fakeAuth(stored: Session | null) {
  let listener: (event: string, next: Session | null) => void = () => {};
  const auth = { getSession: jest.fn(async () => ({ data: { session: stored } })), onAuthStateChange: jest.fn((callback: typeof listener) => { listener = callback; return { data: { subscription: { unsubscribe: jest.fn() } } }; }) };
  return { client: { auth } as unknown as ReturnType<typeof createSupabase>, auth, emit: (event: string, next: Session | null) => listener(event, next), store: (next: Session | null) => { stored = next; } };
}
const sentToken = (fetchMock: jest.Mock, call: number) => (fetchMock.mock.calls[call]![1] as RequestInit & { headers: Headers }).headers.get('Authorization');

it('reads the stored session once and keeps it for parallel calls, then follows auth events', async () => {
  const fetchMock = jest.fn(async () => new Response('{}'));
  global.fetch = fetchMock as unknown as typeof fetch;
  let now = 0;
  const fake = fakeAuth(session('first', 60 * 60_000));
  const call = functionsCaller(fake.client, 'https://x.supabase.co', 'key', undefined, () => now);
  fake.emit('INITIAL_SESSION', session('first', 60 * 60_000));
  await Promise.all([call('/a', {}), call('/b', {}), call('/c', {})]);
  expect(fake.auth.getSession).not.toHaveBeenCalled();
  expect(sentToken(fetchMock, 2)).toBe('Bearer first');
  fake.emit('TOKEN_REFRESHED', session('second', 2 * 60 * 60_000));
  await call('/d', {});
  expect(sentToken(fetchMock, 3)).toBe('Bearer second');
  // Close to expiry the supabase client is asked, which refreshes the token.
  now = 2 * 60 * 60_000 - 30_000;
  fake.store(session('third', 3 * 60 * 60_000));
  await call('/e', {});
  expect(fake.auth.getSession).toHaveBeenCalledTimes(1);
  expect(sentToken(fetchMock, 4)).toBe('Bearer third');
  fake.emit('SIGNED_OUT', null);
  fake.store(null);
  await call('/f', {});
  expect(sentToken(fetchMock, 5)).toBeNull();
});
