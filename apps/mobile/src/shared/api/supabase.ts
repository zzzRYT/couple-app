import { createClient, type Session } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
const secureStorage = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};
export function createSupabase(url: string, publishableKey: string) {
  return createClient(url, publishableKey, { auth: { storage: secureStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false } });
}

/** A kept session is used until this close to its expiry; then getSession refreshes it. */
const SESSION_MARGIN_MS = 60_000;
/** Invoke local or owner-configured Functions without embedding credentials in source. */
export function functionsCaller(client: ReturnType<typeof createSupabase>, url: string, publishableKey: string, onUnauthorized?: () => void, now: () => number = Date.now) {
  // getSession reads the Keychain under the auth lock, so parallel calls queued behind each other; the auth events keep this copy current.
  let kept: Session | null = null;
  client.auth.onAuthStateChange((_event, next) => { kept = next; });
  const currentSession = async () => {
    if (kept && (kept.expires_at ?? 0) * 1000 - now() > SESSION_MARGIN_MS) return kept;
    kept = (await client.auth.getSession()).data.session;
    return kept;
  };
  return async (path: string, request: RequestInit): Promise<Response> => {
    const session = await currentSession();
    const headers = new Headers(request.headers);
    headers.set('apikey', publishableKey);
    if (session?.access_token) headers.set('Authorization', `Bearer ${session.access_token}`);
    const response = await fetch(`${url.replace(/\/$/, '')}/functions/v1/${path.replace(/^\//, '')}`, { ...request, headers });
    // A refused re-authentication (account deletion) is not an expired session.
    if (response.status === 401 && session && (await response.clone().json().catch(() => null))?.error?.code !== 'REAUTH_REQUIRED') onUnauthorized?.();
    return response;
  };
}
