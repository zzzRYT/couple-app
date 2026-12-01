import { Redirect, router, useFocusEffect } from 'expo-router';
import { V0_FEATURES } from '../../../shared/config/features';
import { useCallback, useRef } from 'react';
import { RoomScreen } from './RoomScreen';
import { useRoom } from '../model/useRoom';
import { useApp } from '../../../shared/api/AppContext';
import { useSpace } from '../../../entities/space';
import { useNow } from '../../../shared/lib/useNow';
import { useMilestone } from '../../../entities/milestone';
export function RoomPage() {
  if (!V0_FEATURES.room) return <Redirect href="/home" />;
  return <RoomContent />;
}
function RoomContent() {
  const { client, userId } = useApp();
  const { spaceId, state, refresh } = useSpace();
  const milestone = useMilestone(spaceId, userId, !state.offline && state.status !== 'error', client, 'room', state.offline,
    state.snapshot ? `${state.snapshot.space.updatedAt}:${state.snapshot.versionNumber}:${state.snapshot.space.timeZone}:${state.snapshot.space.anniversaryDate}` : '');
  const decorating = useRef(false);
  const focusedOnce = useRef(false);
  useFocusEffect(useCallback(() => { decorating.current = false; if (focusedOnce.current) void milestone.reload(); else focusedOnce.current = true; return () => { decorating.current = false; }; }, [milestone.reload]));
  const openPrompt = () => { if (decorating.current) return; decorating.current = true; router.push('/prompt'); };
  const room = useRoom(spaceId, { client }, { state, refresh });
  const now = useNow(1000);
  return <RoomScreen state={room.state} now={now} onDecorate={openPrompt} onRecall={room.recall} onRetry={room.refresh}
    milestone={milestone.celebration} milestonePreset={milestone.preset} onMilestoneSeen={() => { if (milestone.celebration) void milestone.seen(milestone.celebration); }}
    onMilestoneSuggest={() => { if (milestone.preset?.presetAvailable) router.push({ pathname: '/prompt', params: { milestone: milestone.preset.id, milestoneKey: milestone.preset.key } }); }} />;
}
