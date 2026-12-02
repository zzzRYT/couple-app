import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { rpcDb, serviceClient } from './db.ts';
import { appleClient, appleConfigFromEnv } from './providers/apple.ts';
import { kakaoClientFromEnv } from './providers/kakao.ts';
import { credentialBox } from './credentialBox.ts';
import { safeLogFields } from './logging.ts';
import { feedR2Config, r2Bucket } from './r2.ts';
import { bucketStorage, PROFILE_PHOTO_BUCKET, withFeedR2 } from './spaceStorage.ts';
import { PROVIDERS, type Provider } from './reauth.ts';
import type { AuthAdmin, DeletionPorts } from './accountDeletion.ts';

/** Supabase Auth admin calls for the runner. Identity field names are from supabase-js v2 and not yet checked against a Kakao identity. */
export function authAdmin(client: SupabaseClient): AuthAdmin {
  return {
    async providerUserId(userId, provider) {
      const { data, error } = await client.auth.admin.getUserById(userId);
      if (error) { if ((error as { status?: number }).status === 404) return null; throw new Error('AUTH_LOOKUP_FAILED'); }
      const identity = data.user?.identities?.find((entry) => entry.provider === provider) as { provider_id?: string; id?: string } | undefined;
      return identity?.provider_id ?? identity?.id ?? null;
    },
    async deleteUser(userId) {
      // A hard delete (not soft): the same login can sign up again as a new, empty account.
      const { error } = await client.auth.admin.deleteUser(userId, false);
      if (error && (error as { status?: number }).status !== 404) throw new Error('AUTH_DELETE_FAILED');
    },
  };
}

/** Server wiring: service-role client, Storage and R2 purge, Apple and Kakao clients from Supabase secrets, and the sealing key. */
export async function defaultDeletionPorts(env: (name: string) => string | undefined = Deno.env.get) {
  const client = serviceClient(env);
  const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY')!;
  const r2 = feedR2Config(env);
  const ports: DeletionPorts = {
    db: rpcDb(client), storage: withFeedR2(bucketStorage(client), r2 && r2Bucket(r2)), photos: bucketStorage(client, PROFILE_PHOTO_BUCKET), auth: authAdmin(client),
    apple: appleClient(appleConfigFromEnv(env)), kakao: kakaoClientFromEnv(env),
    box: await credentialBox(env('ACCOUNT_CREDENTIAL_KEY') ?? serviceKey),
    warn: (code) => console.warn(JSON.stringify(safeLogFields({ event: 'account-deletion-alert', code }))),
  };
  return {
    ports, serviceKey,
    async signOutEverywhere(jwt: string) { await client.auth.admin.signOut(jwt, 'global'); },
    async providerOf(userId: string): Promise<Provider | null> {
      const { data } = await client.auth.admin.getUserById(userId);
      // An Apple identity must be revoked whichever provider came first.
      const providers = data.user?.app_metadata?.providers;
      const value = Array.isArray(providers) && providers.includes('apple') ? 'apple' : data.user?.app_metadata?.provider;
      return typeof value === 'string' && (PROVIDERS as readonly string[]).includes(value) ? value as Provider : null;
    },
  };
}
