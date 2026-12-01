import type { ReactElement } from 'react';
import { fireEvent } from '@testing-library/react-native';
import { snapshotFixture } from '../../../test/fixtures';
import { LOCALES, cappedTexts, renderSweep, unlabeledTouchables } from '../../../test/a11y';
import { computeAnniversaries } from '../../entities/anniversary/model/anniversaries';
import type { MilestoneCelebration } from '../../shared/api/client';
import { CelebrationCard } from '../../pages/home/ui/CelebrationCard';
import { V0HomeScreen } from '../../pages/home/ui/V0HomeScreen';
import { V0Error } from '../../shared/ui/V0Error';
import { ListRow, Toast } from '../../shared/ui/components';
import { AnniversaryList } from '../../pages/anniversaries/ui/AnniversaryList';
import { AnniversaryDetail } from '../../pages/anniversaries/ui/AnniversaryDetail';
import { AnniversaryEdit } from '../../pages/anniversaries/ui/AnniversaryEdit';
import { V0SettingsScreen } from '../../pages/settings/ui/V0SettingsScreen';
import { SpaceChoiceScreen } from '../../pages/onboarding/ui/SpaceChoiceScreen';
import { ProfileScreen } from '../../features/profile-edit/ui/ProfileScreen';
import { V0DateScreen } from '../../pages/onboarding/ui/V0DateScreen';
import { CreateSpaceScreen } from '../../pages/onboarding/ui/CreateSpaceScreen';
import { JoinScreen } from '../../pages/onboarding/ui/JoinScreen';
import { InviteScreen } from '../../pages/onboarding/ui/InviteScreen';
import { EndSpaceScreen } from '../../pages/settings/ui/EndSpaceScreen';
import { DeleteAccountScreen } from '../../pages/settings/ui/DeleteAccountScreen';
import { TimeZoneSheet } from '../../pages/settings/ui/TimeZoneSheet';
import { NotificationTimeSheet } from '../../entities/notification/ui/NotificationTimeSheet';
import type { Locale } from '../../shared/i18n';

const noop = jest.fn();
const view = computeAnniversaries({ startDate: '2025-01-01', timeZone: 'Asia/Seoul', me: { birthday: null }, partner: null, customs: [{ id: 'x', title: 'Our day', date: '2026-11-11', repeat: 'yearly' }] }, '2026-11-11T12:00:00Z');
const state = (snapshot = snapshotFixture()) => ({ status: 'ready' as const, snapshot, offline: false, lastSyncedAt: null });
const celebration = { id: 'c', key: 'd500', kind: 'days', date: '2026-11-02', n: 500, daysAgo: 0, seenByMe: false, presetAvailable: false, presetId: 'milestone-day' } as unknown as MilestoneCelebration;
const home = (extra: Record<string, unknown> = {}, snapshot = snapshotFixture()) => <V0HomeScreen state={state(snapshot)} now="2026-11-02T03:00:00Z" onAnniversaries={noop} onRefresh={noop} onOpenInvite={noop} celebration={null} onSeen={noop} {...extra} />;
const editBase = { customs: [], today: '2026-11-02', partner: 'Haru', offline: false, initialNotify: 'default' as const, notifyDefault: '기본 설정', remove: noop, reload: noop, onClose: noop, onGone: noop, onSaved: noop, save: noop };
const custom = { id: 'x', title: 'Trip', date: '2025-05-30', memo: 'Together', repeat: 'once' as const, createdBy: 'me', updatedBy: 'me', createdAt: '2025-01-01T00:00:00Z', updatedAt: '2025-01-01T00:00:00Z', version: 1 };

/** Screens whose required text must wrap, not truncate, at 200% (V0-NF-01). */
const SCREENS: Record<string, () => ReactElement> = {
  'home hero': () => home(),
  'home celebration card': () => home({ celebration, onSeen: noop }),
  'home pending invite': () => home({}, snapshotFixture({ memberCount: 1 })),
  'home error': () => <V0Error retry={noop} />,
  'home error in tab': () => <V0Error retry={noop} title="Aroom" />,
  'home offline empty': () => <V0Error offline retry={noop} />,
  'anniversary list': () => <AnniversaryList view={view} filter="all" pastOpen offline={false} birthdayState="mine" partner="Haru" onFilter={noop} onPast={noop} onAdd={noop} onItem={noop} onBirthday={noop} />,
  'anniversary list custom empty': () => <AnniversaryList view={view} filter="custom" pastOpen={false} offline={false} birthdayState="none" partner="Haru" onFilter={noop} onPast={noop} onAdd={noop} onItem={noop} onBirthday={noop} />,
  'anniversary detail automatic': () => <AnniversaryDetail item={{ key: 'd150', kind: 'days', date: '2025-05-30', n: 150 }} today="2025-05-01" startDate="2025-01-01" timeZone="Asia/Seoul" partner="Haru" userId="me" notify="default" notifyDefault="기본 설정" offline={false} onBack={noop} onEdit={noop} onDelete={noop} onSettings={noop} onMe={noop} />,
  'anniversary detail custom': () => <AnniversaryDetail item={{ key: 'custom:x', kind: 'custom', date: '2025-05-30', title: 'Trip', customId: 'x' }} custom={custom} today="2025-05-01" startDate="2025-01-01" timeZone="Asia/Seoul" partner="Haru" userId="me" notify="off" notifyDefault="기본 설정" offline={false} onBack={noop} onEdit={noop} onDelete={noop} onSettings={noop} onMe={noop} />,
  'anniversary edit': () => <AnniversaryEdit {...editBase} />,
  'anniversary edit existing': () => <AnniversaryEdit {...editBase} initial={{ ...custom, repeat: 'yearly' }} />,
  settings: () => <V0SettingsScreen snapshot={snapshotFixture()} offline={false} version="1.0.0 (12)" onLogout={noop} onZone={noop} navigate={noop} />,
  'onboarding choice': () => <SpaceChoiceScreen onCreate={noop} onJoin={noop} />,
  'onboarding profile': () => <ProfileScreen onSave={noop} onBack={noop} />,
  'onboarding start date': () => <V0DateScreen initial={null} now="2026-11-02T03:00:00Z" timeZone="Asia/Seoul" onNext={noop} onBack={noop} />,
  'onboarding create space': () => <CreateSpaceScreen createSpace={noop} now="2026-11-02T03:00:00Z" timeZone="Asia/Seoul" onCreated={noop} onOpenSpace={noop} onBack={noop} />,
  'onboarding join': () => <JoinScreen previewInvitation={noop} acceptInvitation={noop} onJoined={noop} onOpenSpace={noop} onBack={noop} />,
  'onboarding invite': () => <InviteScreen createInvitation={noop} onBack={noop} onLater={noop} onJoined={noop} />,
  'end space': () => <EndSpaceScreen onEnd={noop} onCancel={noop} />,
  'delete account': () => <DeleteAccountScreen reauth={{ apple: noop, kakao: noop, sendEmailCode: noop, verifyEmailCode: noop } as never} onSubmit={noop} onFinished={noop} onCancel={noop} provider="apple" options={{ apple: 'native', kakao: false, devEmail: false }} v0 />,
  'time zone sheet': () => <TimeZoneSheet visible timeZone="Asia/Seoul" onClose={noop} onSelect={noop} />,
  'notification time sheet': () => <NotificationTimeSheet visible time="09:00" onClose={noop} onSelect={noop} />,
  'toast': () => <Toast text="Saved" onHide={noop} />,
  'settings offline': () => <V0SettingsScreen snapshot={snapshotFixture()} offline version="1.0.0 (12)" onLogout={noop} onZone={noop} navigate={noop} />,
};

describe.each(Object.entries(SCREENS))('%s', (_name, build) => {
  it.each(LOCALES)('V0-NF-02 has every key in %s and V0-NF-01 names every touchable', async (locale: Locale) => {
    const { screen, missing, restore } = await renderSweep(build(), locale);
    expect(missing).toEqual([]);
    expect(unlabeledTouchables(screen.toJSON())).toEqual([]);
    restore();
  });
  it.each(LOCALES)('V0-NF-01 keeps required text uncapped at 200%% in %s', async (locale: Locale) => {
    const { screen, restore } = await renderSweep(build(), locale, 2);
    expect(cappedTexts(screen.toJSON())).toEqual([]);
    restore();
  });
});

it('V0-NF-01 names the date wheels once the edit date field is open', async () => {
  for (const locale of LOCALES) {
    const { screen, missing, restore, t } = await renderSweep(<AnniversaryEdit {...editBase} />, locale);
    await fireEvent.press(screen.getByLabelText(t('edit.field.date')));
    expect(missing).toEqual([]);
    expect(unlabeledTouchables(screen.toJSON())).toEqual([]);
    restore();
  }
});

describe('V0-NF-01 large text wraps instead of shrinking or clipping', () => {
  it.each([['ko-KR', 'D+\n492'], ['en-US', 'Day\n492'], ['ja-JP', '492日目']] as const)('puts the big day count on two lines at 200%% in %s', async (locale, expected) => {
    const { screen, restore } = await renderSweep(home(), locale, 2);
    expect(screen.getByText(expected)).toBeTruthy();
    restore();
    const normal = await renderSweep(home(), locale, 1);
    expect(normal.screen.getByText(expected.replace('\n', ' ').replace('D+ ', 'D+'))).toBeTruthy();
    normal.restore();
  });
  it('keeps the board single-line row title at normal size and lets it wrap at 200%', async () => {
    const normal = await renderSweep(SCREENS['anniversary list']!(), 'ko-KR', 1);
    expect(cappedTexts(normal.screen.toJSON()).length).toBeGreaterThan(0);
    normal.restore();
    const large = await renderSweep(SCREENS['anniversary list']!(), 'ko-KR', 2);
    expect(cappedTexts(large.screen.toJSON())).toEqual([]);
    large.restore();
  });
});

describe('V0-NF-01 layouts that were clipped or squeezed on a 200% simulator', () => {
  const json = (screen: { toJSON: () => unknown }) => JSON.stringify(screen.toJSON());
  it('stacks a list row label above its value so the label keeps its width', async () => {
    const { screen, restore } = await renderSweep(<ListRow label="Partner" value="Haru · Connected" onPress={noop} />, 'en-US', 2);
    expect(json(screen)).not.toContain('"textAlign":"right"');
    restore();
    const normal = await renderSweep(<ListRow label="Partner" value="Haru · Connected" onPress={noop} />, 'en-US', 1);
    expect(json(normal.screen)).toContain('"textAlign":"right"');
    normal.restore();
  });
  it.each(LOCALES)('moves the edit title under the Cancel/Save row at 200%% in %s', async (locale: Locale) => {
    const large = await renderSweep(<AnniversaryEdit {...editBase} />, locale, 2);
    const header = (JSON.parse(json(large.screen)) as { children: { children: { children: { type: string; children: unknown[] }[] }[] }[] }).children[0]!.children[0]!;
    expect(header.children).toHaveLength(2);
    large.restore();
    const normal = await renderSweep(<AnniversaryEdit {...editBase} />, locale, 1);
    const flat = (JSON.parse(json(normal.screen)) as { children: { children: { children: unknown[] }[] }[] }).children[0]!.children[0]!;
    expect(flat.children).toHaveLength(1);
    normal.restore();
  });
  it('puts the celebration card text on its own full-width line at 200% and keeps one row otherwise', async () => {
    const card = { id: 'c', key: 'k', kind: 'day', days: 500, milestoneDate: '2026-11-10', daysAgo: 0, seenByMe: false, presetAvailable: false, presetId: 'milestone-day' } as unknown as MilestoneCelebration;
    const large = await renderSweep(<CelebrationCard celebration={card} startDate="2025-06-29" disabled={false} onSeen={noop} />, 'ko-KR', 2);
    expect(json(large.screen)).not.toContain('"flexDirection":"row","alignItems":"center"},"children":[{"type":"Image"');
    expect(large.screen.getByLabelText(large.t('home.today.close'))).toBeTruthy();
    large.restore();
    const normal = await renderSweep(<CelebrationCard celebration={card} startDate="2025-06-29" disabled={false} onSeen={noop} />, 'ko-KR', 1);
    expect(JSON.stringify(normal.screen.toJSON())).toContain('{"type":"Image"');
    normal.restore();
  });
});
