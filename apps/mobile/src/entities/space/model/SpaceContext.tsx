import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useApp } from '../../../shared/api/AppContext';
import { useSpaceSnapshot } from './useSpaceSnapshot';
type SpaceValue = ReturnType<typeof useSpaceSnapshot> & { inviteAfterActivation: boolean; queueInviteAfterActivation: () => void; clearInviteAfterActivation: () => void };
const SpaceContext = createContext<SpaceValue | null>(null);
export function SpaceProvider({ children }: { children: ReactNode }) {
  const { client, realtime, userId } = useApp();
  const value = useSpaceSnapshot({ client, realtime, userId });
  const [inviteAfterActivation, setInviteAfterActivation] = useState(false);
  const queueInviteAfterActivation = useCallback(() => setInviteAfterActivation(true), []);
  const clearInviteAfterActivation = useCallback(() => setInviteAfterActivation(false), []);
  const reset = useCallback(() => { value.reset(); setInviteAfterActivation(false); }, [value.reset]);
  // About forty screens read this context; a new object on every provider render would redraw them all.
  const { entry, ended, spaceId, state, refresh, reload } = value;
  const shared = useMemo(() => ({ entry, ended, spaceId, state, refresh, reload, reset, inviteAfterActivation, queueInviteAfterActivation, clearInviteAfterActivation }),
    [entry, ended, spaceId, state, refresh, reload, reset, inviteAfterActivation, queueInviteAfterActivation, clearInviteAfterActivation]);
  return <SpaceContext.Provider value={shared}>{children}</SpaceContext.Provider>;
}
export function useSpace(): SpaceValue {
  const value = useContext(SpaceContext);
  if (!value) throw new Error('SpaceProvider missing');
  return value;
}
/** For components that also render outside the provider (tests, previews): null instead of throwing. */
export const useOptionalSpace = (): SpaceValue | null => useContext(SpaceContext);
