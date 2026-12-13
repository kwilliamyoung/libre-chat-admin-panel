/**
 * Server functions for user management.
 *
 * The Users tab is off until `ADMIN_LOCAL_USERS=true` in the panel's `.env`.
 * Create calls LibreChat's local registration. Delete calls
 * `DELETE /api/admin/users/:id`. Password still uses an admin route LibreChat
 * ships disabled, and the page says so instead of claiming the change happened.
 */

import { z } from 'zod';
import { queryOptions } from '@tanstack/react-query';
import { createServerFn } from '@tanstack/react-start';
import type { AdminUserSearchResult } from '@librechat/data-schemas';
import type { TUser } from 'librechat-data-provider';
import { apiFetch, extractApiError } from './utils/api';
import { getServerApiUrl } from './utils/url';
import { LOCAL_USERS_DISABLED, USER_DELETE_UNAVAILABLE, USER_PASSWORD_UNAVAILABLE } from '@/constants';

/** The Users tab and its writes are on only when the panel `.env` says so. */
export function localUsersEnabled(): boolean {
  return process.env.ADMIN_LOCAL_USERS === 'true';
}

function assertLocalUsersEnabled(): void {
  if (!localUsersEnabled()) {
    throw new Error(LOCAL_USERS_DISABLED);
  }
}

export const localUsersEnabledFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<{ enabled: boolean }> => ({ enabled: localUsersEnabled() }),
);

export const localUsersQueryOptions = queryOptions({
  queryKey: ['localUsersEnabled'],
  queryFn: () => localUsersEnabledFn(),
  staleTime: Infinity,
});

// ── Server functions ─────────────────────────────────────────────────

export const getUsersFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<{ users: TUser[] }> => {
    const response = await apiFetch('/api/admin/users');
    if (!response.ok) {
      throw new Error(`Failed to fetch users: ${response.status}`);
    }
    const json = (await response.json()) as { users: TUser[] };
    return { users: json.users ?? [] };
  },
);

export const usersQueryOptions = queryOptions({
  queryKey: ['users'],
  queryFn: () => getUsersFn().then((r) => r.users),
  staleTime: 30_000,
});

export const createUserFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      name: z.string().trim().min(1).max(80),
      username: z
        .string()
        .trim()
        .regex(/^[A-Za-z0-9._-]{2,80}$/),
      email: z.string().trim().email(),
      password: z.string().min(1).max(128),
    }),
  )
  .handler(async ({ data }): Promise<{ email: string }> => {
    assertLocalUsersEnabled();
    const probe = await apiFetch('/api/admin/users?limit=1');
    if (!probe.ok) {
      await extractApiError(probe, 'Failed to create user');
    }
    const response = await fetch(`${getServerApiUrl()}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: data.name,
        username: data.username,
        email: data.email,
        password: data.password,
        confirm_password: data.password,
      }),
    });
    if (!response.ok) {
      await extractApiError(response, 'Failed to create user');
    }
    return { email: data.email };
  });

/** The admin users API's reply when the user to delete no longer exists. */
const USER_NOT_FOUND_ERROR = 'User not found';

/**
 * Sets a local account's password. A 404 with no user-not-found body means
 * LibreChat still ships this route disabled, reported as
 * `USER_PASSWORD_UNAVAILABLE`. A user-not-found 404 is that missing user.
 */
export const setUserPasswordFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: z.string().min(1),
      password: z.string().min(1).max(128),
    }),
  )
  .handler(async ({ data }): Promise<void> => {
    assertLocalUsersEnabled();
    const response = await apiFetch(
      `/api/admin/users/${encodeURIComponent(data.id)}/password`,
      {
        method: 'POST',
        body: JSON.stringify({ password: data.password }),
      },
    );
    if (response.ok) return;
    if (response.status === 404) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (body.error === USER_NOT_FOUND_ERROR) {
        throw new Error(USER_NOT_FOUND_ERROR);
      }
      throw new Error(USER_PASSWORD_UNAVAILABLE);
    }
    await extractApiError(response, 'Failed to change password');
  });

/**
 * Deletes a user. LibreChat's own "user not found" 404 means the user is
 * already gone, which is success; any other 404 is a server without the
 * delete route (LibreChat ships it disabled), reported as
 * `USER_DELETE_UNAVAILABLE` so the page explains it instead of claiming the
 * user was deleted.
 */
export const deleteUserFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data }): Promise<void> => {
    assertLocalUsersEnabled();
    const response = await apiFetch(`/api/admin/users/${encodeURIComponent(data.id)}`, {
      method: 'DELETE',
    });
    if (response.ok) return;
    if (response.status === 404) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (body.error === USER_NOT_FOUND_ERROR) return;
      throw new Error(USER_DELETE_UNAVAILABLE);
    }
    await extractApiError(response, 'Failed to delete user');
  });

export const searchUsersFn = createServerFn({ method: 'GET' })
  .validator(z.object({ query: z.string() }))
  .handler(async ({ data }): Promise<{ users: AdminUserSearchResult[] }> => {
    const response = await apiFetch(`/api/admin/users/search?q=${encodeURIComponent(data.query)}`);
    if (!response.ok) {
      await extractApiError(response, 'Failed to search users');
    }
    const json = (await response.json()) as { users: AdminUserSearchResult[] };
    return { users: json.users ?? [] };
  });
