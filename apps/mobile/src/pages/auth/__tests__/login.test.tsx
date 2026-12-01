import { act, fireEvent } from '@testing-library/react-native';
import { renderWithI18n } from '../../../../test/render';
import { LoginScreen } from '../ui/LoginScreen';
import { EmailCodeScreen } from '../ui/EmailCodeScreen';
import type { AuthPort } from '../../../shared/auth/authPort';
import type { AuthOptions } from '../../../shared/config/auth';
function port(overrides: Partial<AuthPort> = {}): AuthPort {
  return { apple: jest.fn().mockResolvedValue('ok'), oauth: jest.fn().mockResolvedValue('ok'), sendCode: jest.fn().mockResolvedValue('ok'), verifyCode: jest.fn().mockResolvedValue('ok'), signOut: jest.fn().mockResolvedValue(undefined), ...overrides };
}
const product: AuthOptions = { apple: 'native', kakao: false, devEmail: false };
const devBuild: AuthOptions = { ...product, devEmail: true };

it('V0-F01-AC-01 offers Sign in with Apple first and, in development builds only, email second, with the intro and terms note: no code login, Kakao hidden behind its flag', async () => {
  const screen = await renderWithI18n(<LoginScreen auth={port()} lastUsed="apple" options={devBuild} onDone={jest.fn()} onEmail={jest.fn()} onEmailLogin={jest.fn()} />);
  expect(screen.getByText(screen.t('start.intro.title'))).toBeTruthy();
  expect(screen.getByText(screen.t('start.intro.terms'))).toBeTruthy();
  expect(screen.getByText(screen.t('onb.age'))).toBeTruthy();
  expect(screen.queryByTestId('screen-back')).toBeNull();
  expect(screen.getByRole('button', { name: screen.t('login.apple') })).toBeTruthy();
  expect(screen.getByText(screen.t('onb.lastUsed'))).toBeTruthy();
  expect(screen.queryByRole('button', { name: screen.t('login.kakao') })).toBeNull();
  const buttons = screen.getAllByRole('button').map((button) => button.props.accessibilityLabel);
  expect(buttons.indexOf(screen.t('login.apple'))).toBeLessThan(buttons.indexOf(screen.t('auth.email.entry')));
  expect(screen.queryByText(screen.t('login.brandNote'))).toBeNull();
});

it('product builds show no email entry point on the login screen', async () => {
  const screen = await renderWithI18n(<LoginScreen auth={port()} options={product} onDone={jest.fn()} onEmail={jest.fn()} onEmailLogin={jest.fn()} />);
  expect(screen.getByRole('button', { name: screen.t('login.apple') })).toBeTruthy();
  expect(screen.queryByRole('button', { name: screen.t('auth.email.entry') })).toBeNull();
  expect(screen.queryByRole('button', { name: screen.t('login.email') })).toBeNull();
});

it('V0-F01-AC-02 opens the Apple sheet over the intro with no page of its own, shows progress there once the sheet answers, then cancelled with retry and error', async () => {
  let resolve: (value: 'cancelled') => void = () => {};
  let sheetAnswered = () => {};
  const apple = jest.fn().mockImplementationOnce((onAuthorized: () => void) => { sheetAnswered = onAuthorized; return new Promise((r) => { resolve = r; }); }).mockResolvedValueOnce('error');
  const auth = port({ apple });
  const screen = await renderWithI18n(<LoginScreen auth={auth} options={devBuild} onDone={jest.fn()} onEmail={jest.fn()} onEmailLogin={jest.fn()} />);
  await fireEvent.press(screen.getByRole('button', { name: screen.t('login.apple') }));
  // V0-start-intro-apple: the system sheet covers the intro, which stays as it is underneath.
  expect(screen.getByText(screen.t('start.intro.title'))).toBeTruthy();
  expect(screen.queryByRole('progressbar')).toBeNull();
  expect(auth.oauth).not.toHaveBeenCalled();
  // V0-start-intro-busy: the same screen shows progress and locks its buttons while the session is made.
  await act(async () => { sheetAnswered(); });
  expect(screen.getByRole('progressbar')).toBeTruthy();
  expect(screen.getByText(screen.t('start.intro.title'))).toBeTruthy();
  expect(screen.getByRole('button', { name: screen.t('auth.email.entry') }).props.accessibilityState.disabled).toBe(true);
  await act(async () => { resolve('cancelled'); });
  expect(screen.queryByRole('progressbar')).toBeNull();
  expect(screen.getByText(screen.t('login.cancelled.title'))).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: screen.t('common.retry') }));
  expect(await screen.findByText(screen.t('login.error.title'))).toBeTruthy();
  expect(screen.queryByRole('progressbar')).toBeNull();
  expect(auth.apple).toHaveBeenCalledTimes(2);
});

it('completes Apple sign-in', async () => {
  const onDone = jest.fn();
  const screen = await renderWithI18n(<LoginScreen auth={port()} options={product} onDone={onDone} onEmail={jest.fn()} />);
  await fireEvent.press(screen.getByRole('button', { name: screen.t('login.apple') }));
  expect(onDone).toHaveBeenCalled();
});

it('keeps Kakao behind its flag with the browser redirect states', async () => {
  const auth = port({ oauth: jest.fn().mockResolvedValue('cancelled') });
  const screen = await renderWithI18n(<LoginScreen auth={auth} options={{ ...product, kakao: true }} onDone={jest.fn()} onEmail={jest.fn()} />);
  await fireEvent.press(screen.getByRole('button', { name: screen.t('login.kakao') }));
  expect(auth.oauth).toHaveBeenCalledWith('kakao');
  expect(await screen.findByText(screen.t('login.cancelled.title'))).toBeTruthy();
});

it('shows no Apple button where the native sheet is unavailable (Android) unless web OAuth is enabled', async () => {
  const none = await renderWithI18n(<LoginScreen auth={port()} options={{ ...product, apple: null }} onDone={jest.fn()} onEmail={jest.fn()} />);
  expect(none.queryByRole('button', { name: none.t('login.apple') })).toBeNull();
  const auth = port();
  const web = await renderWithI18n(<LoginScreen auth={auth} options={{ ...product, apple: 'web' }} onDone={jest.fn()} onEmail={jest.fn()} />);
  await fireEvent.press(web.getByRole('button', { name: web.t('login.apple') }));
  expect(auth.oauth).toHaveBeenCalledWith('apple');
});

it('development builds add the email test login and validate the address before sending a code', async () => {
  const onEmail = jest.fn();
  const auth = port();
  const screen = await renderWithI18n(<LoginScreen auth={auth} options={devBuild} onDone={jest.fn()} onEmail={onEmail} />);
  await fireEvent.press(screen.getByRole('button', { name: screen.t('login.email') }));
  await fireEvent.changeText(screen.getByLabelText(screen.t('login.email.label')), 'not-an-email');
  await fireEvent.press(screen.getByRole('button', { name: screen.t('login.email.send') }));
  expect(screen.getByText(screen.t('login.email.invalid'))).toBeTruthy();
  expect(auth.sendCode).not.toHaveBeenCalled();
  await fireEvent.changeText(screen.getByLabelText(screen.t('login.email.label')), 'a@example.invalid');
  await fireEvent.press(screen.getByRole('button', { name: screen.t('login.email.send') }));
  expect(auth.sendCode).toHaveBeenCalledWith('a@example.invalid');
  expect(onEmail).toHaveBeenCalledWith('a@example.invalid');
});

it('handles wrong, expired and rate-limited codes and the resend countdown (development login)', async () => {
  jest.useFakeTimers();
  const verifyCode = jest.fn().mockResolvedValueOnce('wrong').mockResolvedValueOnce('expired').mockResolvedValueOnce({ rateLimitedMinutes: 5 }).mockResolvedValueOnce('ok');
  const auth = port({ verifyCode });
  const onDone = jest.fn();
  const screen = await renderWithI18n(<EmailCodeScreen auth={auth} email="a@example.invalid" onDone={onDone} />);
  expect(screen.getByText(screen.t('login.code.resendIn', { s: 60 }))).toBeTruthy();
  const input = screen.getByLabelText(screen.t('login.code.label'));
  await fireEvent.changeText(input, '12a3456');
  expect(input.props.value).toBe('123456');
  const confirm = () => fireEvent.press(screen.getByRole('button', { name: screen.t('login.code.confirm') }));
  await confirm();
  expect(screen.getByText(screen.t('login.code.wrong'))).toBeTruthy();
  await confirm();
  expect(screen.getByText(screen.t('login.code.expired'))).toBeTruthy();
  await confirm();
  expect(screen.getByText(screen.t('login.code.rate', { m: 5 }))).toBeTruthy();
  expect(screen.getByRole('button', { name: screen.t('login.code.confirm') }).props.accessibilityState.disabled).toBe(true);
  for (let i = 0; i < 60; i++) await act(() => { jest.advanceTimersByTime(1000); });
  await fireEvent.press(screen.getByRole('button', { name: screen.t('login.code.resend') }));
  expect(auth.sendCode).toHaveBeenCalledWith('a@example.invalid');
  await fireEvent.changeText(screen.getByLabelText(screen.t('login.code.label')), '654321');
  await confirm();
  expect(onDone).toHaveBeenCalled();
  jest.useRealTimers();
});
