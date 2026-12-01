import { clearMilestoneStorage } from '../milestone/useMilestone';
import { cancelV0Notifications } from '../notifications/scheduler';
import { clearV0LocalData } from '../space/v0LocalData';
import { clearWidgets } from '../widgets/writer';

/** Drops what this phone keeps for a space it leaves (milestone cache, local space data, reminders, widgets). Each step is best effort. */
export async function forgetSpaceOnDevice(userId: string | null, spaceId: string | undefined): Promise<void> {
  if (spaceId && userId) await clearMilestoneStorage(spaceId, userId).catch(() => undefined);
  if (userId) await clearV0LocalData(userId, spaceId).catch(() => undefined);
  await cancelV0Notifications().catch(() => undefined);
  await clearWidgets('none').catch(() => undefined);
}
