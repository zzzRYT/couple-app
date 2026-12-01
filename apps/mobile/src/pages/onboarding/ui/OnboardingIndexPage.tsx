import { useEffect, useState } from 'react';
import { JoinPage } from './JoinPage';
import { peekPendingInvite } from '../../../entities/space';
import { Redirect } from 'expo-router';
import { useSpace } from '../../../entities/space';

export function OnboardingIndexPage() {
  const [pending, setPending] = useState<string | null | undefined>(undefined);
  const { entry, state } = useSpace();
  useEffect(() => { void peekPendingInvite().then(setPending); }, []);
  if (pending === undefined) return null;
  if (entry === 'active' && state.snapshot?.me.displayName == null) return <Redirect href="/profile" />;
  if (pending) return <JoinPage />;
  return <Redirect href="/choose-space" />;
}
