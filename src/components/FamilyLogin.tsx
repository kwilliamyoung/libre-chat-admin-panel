import { REGEXP_ONLY_DIGITS } from 'input-otp';
import { useRouter } from '@tanstack/react-router';
import { useState } from 'react';
import { Alert, Button } from '@clickhouse/click-ui';
import type * as t from '@/types';
import { AUTH_ERROR_KEYS, TWO_FACTOR_RESTART_CODES } from '@/constants';
import { adminLoginFn, adminVerify2FAFn } from '@/server';
import { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot } from './InputOTP';
import { PasswordInput } from './PasswordInput';
import { toSafeRedirect } from '@/utils';
import { useLocalize } from '@/hooks';

const PROFILE_COLORS = [
  'from-rose-500 to-orange-400',
  'from-sky-500 to-indigo-500',
  'from-emerald-400 to-teal-600',
  'from-amber-300 to-rose-500',
  'from-violet-500 to-fuchsia-500',
  'from-cyan-400 to-blue-600',
];

function initials(name: string): string {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '');
  return letters.join('') || '?';
}

export function FamilyLogin({
  profiles,
  redirectTo = '/',
}: {
  profiles: readonly t.FamilyProfile[];
  redirectTo?: string;
}) {
  const router = useRouter();
  const localize = useLocalize();
  const [selected, setSelected] = useState<t.FamilyProfile | null>(null);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [tempToken, setTempToken] = useState('');
  const [totpCode, setTotpCode] = useState('');

  const enter = async (profile: t.FamilyProfile, nextPassword: string) => {
    if (submitting) {
      return;
    }
    if (profile.passwordRequired && !nextPassword) {
      setError(localize('com_auth_password_required'));
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const result = await adminLoginFn({ data: { email: profile.email, password: nextPassword } });
      if (result.error) {
        setError(localize(AUTH_ERROR_KEYS[result.code]));
        return;
      }
      if ('requires2FA' in result) {
        if (!result.tempToken) {
          setError(localize('com_auth_login_failed'));
          return;
        }
        setTempToken(result.tempToken);
        setTotpCode('');
        return;
      }
      setPassword('');
      await router.invalidate();
      router.navigate({ href: toSafeRedirect(redirectTo) });
    } catch (caught) {
      console.error('Family login error:', caught);
      setError(localize('com_auth_unable_connect'));
    } finally {
      setSubmitting(false);
    }
  };

  const verify = async (code: string) => {
    if (submitting || !/^\d{6}$/.test(code)) {
      if (!/^\d{6}$/.test(code)) {
        setError(localize('com_auth_2fa_invalid_code'));
      }
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const result = await adminVerify2FAFn({ data: { tempToken, totpCode: code } });
      if (result.error) {
        setError(localize(AUTH_ERROR_KEYS[result.code]));
        setTotpCode('');
        if (TWO_FACTOR_RESTART_CODES.has(result.code)) {
          setTempToken('');
        }
        return;
      }
      await router.invalidate();
      router.navigate({ href: toSafeRedirect(redirectTo) });
    } catch (caught) {
      console.error('Family login 2FA error:', caught);
      setError(localize('com_auth_unable_connect'));
    } finally {
      setSubmitting(false);
    }
  };

  const colorOf = (profile: t.FamilyProfile) => {
    const index = profiles.findIndex((item) => item.email === profile.email);
    return PROFILE_COLORS[(index < 0 ? 0 : index) % PROFILE_COLORS.length];
  };

  const twoFactor = (
          <div className="flex w-full max-w-sm flex-col items-center gap-6">
            <h1 className="text-3xl font-medium">{localize('com_auth_2fa_title')}</h1>
            <p className="text-center text-sm text-neutral-400">{localize('com_auth_2fa_prompt')}</p>
            {error && <Alert type="banner" state="danger" text={error} />}
            <InputOTP
              maxLength={6}
              value={totpCode}
              onChange={setTotpCode}
              onComplete={(code) => void verify(code)}
              pattern={REGEXP_ONLY_DIGITS}
              disabled={submitting}
              aria-label={localize('com_auth_2fa_code_label')}
              autoFocus
            >
              <InputOTPGroup>
                <InputOTPSlot index={0} />
                <InputOTPSlot index={1} />
                <InputOTPSlot index={2} />
              </InputOTPGroup>
              <InputOTPSeparator />
              <InputOTPGroup>
                <InputOTPSlot index={3} />
                <InputOTPSlot index={4} />
                <InputOTPSlot index={5} />
              </InputOTPGroup>
            </InputOTP>
            <button
              type="button"
              className="text-sm text-neutral-400 hover:text-white"
              onClick={() => {
                setTempToken('');
                setTotpCode('');
                setError('');
              }}
            >
              {localize('com_auth_2fa_back')}
            </button>
          </div>
  );

  const roster = (
          <>
            <h1 className="mb-10 text-center text-4xl font-medium tracking-wide sm:text-5xl">
              {localize('com_auth_family_title')}
            </h1>
            <ul className="flex max-w-5xl flex-wrap items-start justify-center gap-8">
              {profiles.map((profile) => (
                <li key={profile.email}>
                  <button
                    type="button"
                    className="group flex w-32 flex-col items-center gap-3"
                    aria-label={localize('com_auth_family_sign_in_as', { name: profile.name })}
                    onClick={() => {
                      setSelected(profile);
                      setPassword('');
                      setError('');
                    }}
                  >
                    <span
                      className={`flex h-28 w-28 items-center justify-center rounded-md bg-linear-to-br text-4xl font-semibold shadow-lg transition duration-200 group-hover:scale-105 ${colorOf(profile)}`}
                    >
                      {initials(profile.name)}
                    </span>
                    <span className="text-lg text-neutral-400 group-hover:text-white">
                      {profile.name}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
  );

  const passwordForm = selected != null && (
          <form
            className="flex w-full max-w-sm flex-col items-center gap-6"
            onSubmit={(event) => {
              event.preventDefault();
              void enter(selected, password);
            }}
          >
            <span
              className={`flex h-28 w-28 items-center justify-center rounded-md bg-linear-to-br text-4xl font-semibold ${colorOf(selected)}`}
            >
              {initials(selected.name)}
            </span>
            <h1 className="text-3xl font-medium">{selected.name}</h1>
            <div className="w-full text-white">
              <PasswordInput
                label={
                  selected.passwordRequired
                    ? localize('com_auth_password_label')
                    : localize('com_auth_family_password_optional')
                }
                autoComplete="current-password"
                value={password}
                onChange={setPassword}
              />
            </div>
            {error && <Alert type="banner" state="danger" text={error} />}
            <Button
              htmlType="submit"
              label={submitting ? localize('com_auth_signing_in') : localize('com_auth_family_continue')}
              type="primary"
              disabled={submitting}
              fillWidth
            />
            <button
              type="button"
              className="text-sm text-neutral-400 hover:text-white"
              onClick={() => {
                setSelected(null);
                setPassword('');
                setError('');
              }}
            >
              {localize('com_auth_family_back')}
            </button>
          </form>
  );

  let screen = roster;
  if (tempToken) {
    screen = twoFactor;
  } else if (passwordForm) {
    screen = passwordForm;
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-neutral-950 text-white">
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-12">{screen}</div>
    </div>
  );
}
