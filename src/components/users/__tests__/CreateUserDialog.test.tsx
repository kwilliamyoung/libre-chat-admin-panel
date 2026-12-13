import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LOCAL_USERS_DISABLED } from '@/constants';
import { createUserFn } from '@/server';
import { CreateUserDialog } from '../CreateUserDialog';
import '@/locales/i18n';

vi.mock('@/server', () => ({
  createUserFn: vi.fn(),
}));

vi.mock('@/utils', async () => {
  const actual = await vi.importActual<typeof import('@/utils')>('@/utils');
  return { ...actual, notifySuccess: vi.fn(), notifyError: vi.fn() };
});

function renderDialog() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <CreateUserDialog open onClose={vi.fn()} />
    </QueryClientProvider>,
  );
}

function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function submit() {
  const form = screen.getByLabelText('Name').closest('form');
  if (!form) throw new Error('create user form was not rendered');
  fireEvent.submit(form);
}

describe('CreateUserDialog', () => {
  it('fills the username from the email and registers the account', async () => {
    vi.mocked(createUserFn).mockResolvedValue({ email: 'ada@familyai.local' });
    renderDialog();
    type('Name', 'Ada Lovelace');
    type('Email', 'Ada@familyai.local');
    expect(screen.getByLabelText('Username')).toHaveValue('ada');
    type('Password', 'secret');
    type('Confirm password', 'secret');
    submit();
    await waitFor(() =>
      expect(vi.mocked(createUserFn)).toHaveBeenCalledWith({
        data: {
          name: 'Ada Lovelace',
          username: 'ada',
          email: 'Ada@familyai.local',
          password: 'secret',
        },
      }),
    );
  });

  it('keeps a username the admin typed when the email changes', () => {
    renderDialog();
    type('Username', 'ada.lovelace');
    type('Email', 'other@familyai.local');
    expect(screen.getByLabelText('Username')).toHaveValue('ada.lovelace');
  });

  it('rejects a password confirmation that does not match', () => {
    renderDialog();
    type('Name', 'Ada Lovelace');
    type('Email', 'ada@familyai.local');
    type('Password', 'secret');
    type('Confirm password', 'other');
    submit();
    expect(screen.getByRole('alert')).toHaveTextContent('Passwords do not match');
    expect(vi.mocked(createUserFn)).not.toHaveBeenCalled();
  });

  it('rejects an email that is not an address', () => {
    renderDialog();
    type('Name', 'Ada Lovelace');
    type('Email', 'not-an-email');
    type('Username', 'ada');
    type('Password', 'secret');
    type('Confirm password', 'secret');
    submit();
    expect(screen.getByRole('alert')).toHaveTextContent('Valid email address is required');
    expect(vi.mocked(createUserFn)).not.toHaveBeenCalled();
  });

  it('reports that local user management is turned off', async () => {
    const { notifyError } = await import('@/utils');
    vi.mocked(createUserFn).mockRejectedValue(new Error(LOCAL_USERS_DISABLED));
    renderDialog();
    type('Name', 'Ada Lovelace');
    type('Email', 'ada@familyai.local');
    type('Password', 'secret');
    type('Confirm password', 'secret');
    submit();
    await screen.findByRole('button', { name: 'Add user' });
    expect(notifyError).toHaveBeenCalledWith(
      'Local user management is turned off. Set ADMIN_LOCAL_USERS=true in the admin panel .env and restart the panel.',
    );
  });
});
