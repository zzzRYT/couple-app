import { assertEquals } from 'jsr:@std/assert@1.0.14';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { claimedSubject, clientVerifier } from '../db.ts';

const me = '00000000-0000-4000-8000-0000000000a1';
const jwt = (sub: string) => `h.${btoa(JSON.stringify({ sub })).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')}.s`;
function fakeClient(verified: string | null, blocked: Record<string, boolean> = {}) {
  const log: string[] = [];
  let release!: () => void;
  const tokenChecked = new Promise<void>((resolve) => { release = resolve; });
  const client = {
    auth: { async getUser() { log.push('getUser'); await tokenChecked; return verified ? { data: { user: { id: verified } }, error: null } : { data: { user: null }, error: 'bad token' }; } },
    rpc(name: string, args: { actor: string }) { log.push(`${name}:${args.actor}`); return Promise.resolve({ data: blocked[args.actor] ?? false, error: null }); },
  };
  return { client: client as unknown as SupabaseClient, log, release };
}

Deno.test('claimedSubject reads the unverified sub and refuses anything that is not a JWT', () => {
  assertEquals(claimedSubject(jwt(me)), me);
  for (const token of ['', 'opaque', 'a.%%%.c', `h.${btoa('{"sub":1}')}.s`]) assertEquals(claimedSubject(token), null);
});

Deno.test('the account check runs alongside the token check, so a request waits for two round trips, not three', async () => {
  const { client, log, release } = fakeClient(me);
  const user = clientVerifier(client).getUser(jwt(me));
  await Promise.resolve();
  // Both requests are out before the token check has answered.
  assertEquals(log, [`account_blocked:${me}`, 'getUser']);
  release();
  assertEquals((await user).user?.id, me);
  assertEquals(log.length, 2);
});

Deno.test('the early account answer counts only for the id the token proves; a blocked account or a bad token is refused', async () => {
  const other = '00000000-0000-4000-8000-0000000000b2';
  const forged = fakeClient(me, { [other]: false, [me]: true });
  forged.release();
  assertEquals(await clientVerifier(forged.client).getUser(jwt(other)), { user: null, error: 'ACCOUNT_DELETING' });
  assertEquals(forged.log, [`account_blocked:${other}`, 'getUser', `account_blocked:${me}`]);
  const bad = fakeClient(null);
  bad.release();
  assertEquals((await clientVerifier(bad.client).getUser(jwt(me))).user, null);
});
