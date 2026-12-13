import { ClickUIProvider } from '@clickhouse/click-ui';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import '@/locales/i18n';
import type * as t from '@/types';
import { adminLoginFn } from '@/server';
import { FamilyLogin } from '../FamilyLogin';

const navigate = vi.fn();
const invalidate = vi.fn(async () => undefined);

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-router')>()),
  useRouter: () => ({ navigate, invalidate }),
}));

vi.mock('@/server', () => ({
  adminLoginFn: vi.fn(),
  adminVerify2FAFn: vi.fn(),
}));

const loginFn = vi.mocked(adminLoginFn);

const PROFILES: t.FamilyProfile[] = [
  { name: 'Parent', email: 'parent@example.com', passwordRequired: true },
  { name: 'Child', email: 'child@example.com', passwordRequired: false },
];

describe('FamilyLogin', () => {
  beforeEach(() => {
    loginFn.mockReset();
    navigate.mockReset();
    invalidate.mockClear();
  });

  it('signs in a profile that does not require a password', async () => {
    loginFn.mockResolvedValue({
      error: false,
      user: { id: 'child', email: 'child@example.com', role: 'USER' },
    });
    render(
      <ClickUIProvider theme="light">
        <FamilyLogin profiles={PROFILES} redirectTo="/access" />
      </ClickUIProvider>,
    );

    expect(screen.getByRole('heading', { name: "Who's here?" })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Sign in as Child' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    await vi.waitFor(() => {
      expect(loginFn).toHaveBeenCalledWith({
        data: { email: 'child@example.com', password: '' },
      });
      expect(navigate).toHaveBeenCalledWith({ href: '/access' });
    });
  });

  it('asks for a password when the profile requires one', () => {
    render(
      <ClickUIProvider theme="light">
        <FamilyLogin profiles={PROFILES} />
      </ClickUIProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Sign in as Parent' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByText('Password is required')).toBeTruthy();
    expect(loginFn).not.toHaveBeenCalled();
  });
});
