import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LOCAL_USERS_DISABLED, USER_DELETE_UNAVAILABLE, USER_PASSWORD_UNAVAILABLE } from '@/constants';

const apiFetchMock = vi.fn();

vi.mock('./utils/api', () => ({
  apiFetch: (path: string, init?: RequestInit) => apiFetchMock(path, init),
  extractApiError: async (response: Response, fallback: string) => {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? `${fallback}: ${response.status}`);
  },
}));

vi.mock('./utils/url', () => ({
  getServerApiUrl: () => 'http://librechat.test',
}));

vi.mock('@tanstack/react-start', () => ({
  createServerFn: () => ({
    handler: (fn: (...args: never[]) => unknown) => fn,
    validator: () => ({ handler: (fn: (...args: never[]) => unknown) => fn }),
  }),
}));

import { createUserFn, deleteUserFn, localUsersEnabled, setUserPasswordFn } from './users';

function reply(status: number, body: object): Response {
  return new Response(JSON.stringify(body), { status });
}

const remove = () => deleteUserFn({ data: { id: 'u 1' } });
const fetchMock = vi.fn();

beforeEach(() => {
  apiFetchMock.mockReset();
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  process.env.ADMIN_LOCAL_USERS = 'true';
});

afterEach(() => {
  delete process.env.ADMIN_LOCAL_USERS;
});

describe('localUsersEnabled', () => {
  it('is on only when ADMIN_LOCAL_USERS is true', () => {
    expect(localUsersEnabled()).toBe(true);
    process.env.ADMIN_LOCAL_USERS = 'false';
    expect(localUsersEnabled()).toBe(false);
    delete process.env.ADMIN_LOCAL_USERS;
    expect(localUsersEnabled()).toBe(false);
  });
});

describe('deleteUserFn', () => {
  it('deletes the user through the admin users API', async () => {
    apiFetchMock.mockResolvedValue(reply(200, { message: 'User deleted' }));
    await expect(remove()).resolves.toBeUndefined();
    expect(apiFetchMock).toHaveBeenCalledWith('/api/admin/users/u%201', { method: 'DELETE' });
  });

  it("treats LibreChat's own user-not-found reply as already deleted", async () => {
    apiFetchMock.mockResolvedValue(reply(404, { error: 'User not found' }));
    await expect(remove()).resolves.toBeUndefined();
  });

  it('fails when the server has no delete route, instead of reporting a deletion', async () => {
    apiFetchMock.mockResolvedValue(reply(404, { message: 'Endpoint not found' }));
    await expect(remove()).rejects.toThrow(USER_DELETE_UNAVAILABLE);
  });

  it("fails with the admin API's message on any other refusal", async () => {
    apiFetchMock.mockResolvedValue(reply(403, { error: 'Forbidden' }));
    await expect(remove()).rejects.toThrow('Forbidden');
  });

  it('refuses while the .env switch is off', async () => {
    delete process.env.ADMIN_LOCAL_USERS;
    await expect(remove()).rejects.toThrow(LOCAL_USERS_DISABLED);
    expect(apiFetchMock).not.toHaveBeenCalled();
  });
});

describe('createUserFn', () => {
  const create = () =>
    createUserFn({
      data: {
        name: 'Ada Lovelace',
        username: 'ada',
        email: 'ada@familyai.local',
        password: 'secret',
      },
    });

  it('registers a local account after confirming the admin session', async () => {
    apiFetchMock.mockResolvedValue(reply(200, { users: [] }));
    fetchMock.mockResolvedValue(reply(200, { message: 'User created' }));
    await expect(create()).resolves.toEqual({ email: 'ada@familyai.local' });
    expect(apiFetchMock).toHaveBeenCalledWith('/api/admin/users?limit=1', undefined);
    expect(fetchMock).toHaveBeenCalledWith(
      'http://librechat.test/api/auth/register',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          name: 'Ada Lovelace',
          username: 'ada',
          email: 'ada@familyai.local',
          password: 'secret',
          confirm_password: 'secret',
        }),
      }),
    );
  });

  it('refuses while the .env switch is off', async () => {
    delete process.env.ADMIN_LOCAL_USERS;
    await expect(create()).rejects.toThrow(LOCAL_USERS_DISABLED);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(apiFetchMock).not.toHaveBeenCalled();
  });

  it('does not register when the admin session cannot be confirmed', async () => {
    apiFetchMock.mockResolvedValue(reply(401, { error: 'Unauthorized' }));
    await expect(create()).rejects.toThrow('Unauthorized');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports the registration error', async () => {
    apiFetchMock.mockResolvedValue(reply(200, { users: [] }));
    fetchMock.mockResolvedValue(reply(400, { message: 'Email already in use' }));
    await expect(create()).rejects.toThrow('Failed to create user: 400');
  });
});

describe('setUserPasswordFn', () => {
  const change = () => setUserPasswordFn({ data: { id: 'u 1', password: 'next-secret' } });

  it('sends the new password to the admin users API', async () => {
    apiFetchMock.mockResolvedValue(reply(200, { message: 'Password updated' }));
    await expect(change()).resolves.toBeUndefined();
    expect(apiFetchMock).toHaveBeenCalledWith('/api/admin/users/u%201/password', {
      method: 'POST',
      body: JSON.stringify({ password: 'next-secret' }),
    });
  });

  it('fails when the server has no password route', async () => {
    apiFetchMock.mockResolvedValue(reply(404, { message: 'Endpoint not found' }));
    await expect(change()).rejects.toThrow(USER_PASSWORD_UNAVAILABLE);
  });

  it('reports a missing user instead of a missing route', async () => {
    apiFetchMock.mockResolvedValue(reply(404, { error: 'User not found' }));
    await expect(change()).rejects.toThrow('User not found');
  });

  it('refuses while the .env switch is off', async () => {
    delete process.env.ADMIN_LOCAL_USERS;
    await expect(change()).rejects.toThrow(LOCAL_USERS_DISABLED);
    expect(apiFetchMock).not.toHaveBeenCalled();
  });
});
