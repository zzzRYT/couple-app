import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useApp } from '../../../shared/api/AppContext';
import type { PasswordState } from '../../../shared/auth/passwordPort';
import { authOptions } from '../../../shared/config/auth';

type Value = {
  /** `undefined` while loading, `null` when it could not be read. */
  state: PasswordState | null | undefined;
  /** An Apple account with an email, no password and no earlier answer: V0-auth-setpw-prompt or the sheet on home. */
  shouldPrompt: boolean | undefined;
  /** A mail link opened a session that must set a new password first (V0-auth-newpw). */
  recovery: boolean;
  setRecovery: (value: boolean) => void;
  /** The address to open V0-auth-reset with once the stale link session is signed out (V0-auth-link-exp from V0-auth-newpw). */
  pendingReset: string | null;
  setPendingReset: (email: string | null) => void;
  apple: boolean;
  reload: () => Promise<void>;
  markPromptSeen: () => Promise<void>;
};
const PasswordContext = createContext<Value | null>(null);
export function isAppleAccount(metadata: { provider?: unknown; providers?: unknown } | undefined): boolean {
  return metadata?.provider === 'apple' || (Array.isArray(metadata?.providers) && metadata.providers.includes('apple'));
}
/** Loads once per signed-in account. A failed read never blocks the app: the prompt simply does not appear. */
export function PasswordProvider({ children }: { children: ReactNode }) {
  const { password, userId, session } = useApp();
  const [state, setState] = useState<PasswordState | null | undefined>(undefined);
  const [recovery, setRecovery] = useState(false);
  const [pendingReset, setPendingReset] = useState<string | null>(null);
  const reload = useCallback(async () => {
    setState(await password.state().catch(() => null));
  }, [password]);
  useEffect(() => {
    setState(undefined);
    if (userId) void reload(); else setRecovery(false);
  }, [userId, reload]);
  const apple = isAppleAccount(session?.user.app_metadata);
  const value = useMemo<Value>(() => ({
    state, recovery, setRecovery, pendingReset, setPendingReset, apple, reload,
    shouldPrompt: state === undefined ? undefined : authOptions.devEmail && !!state && apple && !state.hasPassword && !state.promptSeen && !!state.email,
    async markPromptSeen() {
      setState((current) => current && { ...current, promptSeen: true });
      await password.promptSeen().catch(() => undefined);
    },
  }), [state, recovery, pendingReset, apple, reload, password]);
  return <PasswordContext.Provider value={value}>{children}</PasswordContext.Provider>;
}
export function usePassword(): Value {
  const value = useContext(PasswordContext);
  if (!value) throw new Error('PasswordProvider missing');
  return value;
}
