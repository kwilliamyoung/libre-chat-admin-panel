import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type * as t from '@/types';
import { LOCAL_USERS_DISABLED } from '@/constants';
import { notifySuccess, notifyError, errorText } from '@/utils';
import { FormDialog } from '@/components/shared';
import { createUserFn } from '@/server';
import { useLocalize } from '@/hooks';

const USERNAME_PATTERN = /^[A-Za-z0-9._-]{2,80}$/;

function usernameFromEmail(email: string): string {
  const local = email.split('@')[0]?.toLowerCase().replace(/[^a-z0-9._-]/g, '') ?? '';
  return local.slice(0, 80);
}

export function CreateUserDialog({ open, onClose }: t.CreateUserDialogProps) {
  const localize = useLocalize();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');

  const mutation = useMutation({
    mutationFn: async (submitted: { name: string; username: string; email: string; password: string }) => {
      await createUserFn({ data: submitted });
      return submitted;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      notifySuccess(localize('com_toast_user_created', { name: data.name }));
      resetAndClose();
    },
    onError: (err: Error) =>
      notifyError(
        err.message === LOCAL_USERS_DISABLED
          ? localize('com_users_disabled')
          : errorText(err, localize('com_users_create_failed'), localize),
      ),
  });

  const resetAndClose = () => {
    setName('');
    setUsername('');
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setError('');
    onClose();
  };

  const doSubmit = () => {
    setError('');
    if (!name.trim()) {
      setError(localize('com_access_name_required'));
      return;
    }
    if (!USERNAME_PATTERN.test(username.trim())) {
      setError(localize('com_users_username_invalid'));
      return;
    }
    if (!email.trim()) {
      setError(localize('com_users_email_required'));
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError(localize('com_auth_email_invalid'));
      return;
    }
    if (!password) {
      setError(localize('com_users_password_required'));
      return;
    }
    if (password !== confirmPassword) {
      setError(localize('com_users_password_mismatch'));
      return;
    }
    mutation.mutate({
      name: name.trim(),
      username: username.trim(),
      email: email.trim(),
      password,
    });
  };

  return (
    <FormDialog
      open={open}
      title={localize('com_users_add')}
      submitLabel={localize('com_users_add')}
      submitDisabled={
        !name.trim() || !username.trim() || !email.trim() || !password || !confirmPassword
      }
      saving={mutation.isPending}
      error={error}
      onSubmit={doSubmit}
      onClose={resetAndClose}
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="user-name" className="text-sm font-medium text-(--cui-color-text-default)">
          {localize('com_access_col_name')}
        </label>
        <input
          id="user-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={localize('com_users_name_placeholder')}
          autoFocus
          className="rounded-lg border border-(--cui-color-stroke-default) bg-(--cui-color-background-default) px-3 py-2 text-sm text-(--cui-color-text-default) placeholder:text-(--cui-color-text-disabled)"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="user-email" className="text-sm font-medium text-(--cui-color-text-default)">
          {localize('com_auth_email_label')}
        </label>
        <input
          id="user-email"
          type="email"
          value={email}
          onChange={(e) => {
            const next = e.target.value;
            setEmail(next);
            setUsername((current) =>
              current === '' || current === usernameFromEmail(email) ? usernameFromEmail(next) : current,
            );
          }}
          placeholder={localize('com_users_email_placeholder')}
          className="rounded-lg border border-(--cui-color-stroke-default) bg-(--cui-color-background-default) px-3 py-2 text-sm text-(--cui-color-text-default) placeholder:text-(--cui-color-text-disabled)"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="user-username"
          className="text-sm font-medium text-(--cui-color-text-default)"
        >
          {localize('com_users_username_label')}
        </label>
        <input
          id="user-username"
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder={localize('com_users_username_placeholder')}
          autoComplete="off"
          className="rounded-lg border border-(--cui-color-stroke-default) bg-(--cui-color-background-default) px-3 py-2 text-sm text-(--cui-color-text-default) placeholder:text-(--cui-color-text-disabled)"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="user-password"
          className="text-sm font-medium text-(--cui-color-text-default)"
        >
          {localize('com_users_password_label')}
        </label>
        <input
          id="user-password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          className="rounded-lg border border-(--cui-color-stroke-default) bg-(--cui-color-background-default) px-3 py-2 text-sm text-(--cui-color-text-default)"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="user-password-confirm"
          className="text-sm font-medium text-(--cui-color-text-default)"
        >
          {localize('com_users_password_confirm')}
        </label>
        <input
          id="user-password-confirm"
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          autoComplete="new-password"
          className="rounded-lg border border-(--cui-color-stroke-default) bg-(--cui-color-background-default) px-3 py-2 text-sm text-(--cui-color-text-default)"
        />
      </div>
    </FormDialog>
  );
}
