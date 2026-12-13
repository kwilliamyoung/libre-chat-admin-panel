import { afterEach, describe, expect, it, vi } from 'vitest';

const fetchMock = vi.fn();

vi.mock('@tanstack/react-start', () => ({
  createServerOnlyFn: (fn: (...args: unknown[]) => unknown) => fn,
  createServerFn: () => ({
    handler: (fn: (...args: unknown[]) => unknown) => fn,
    validator: () => ({
      handler:
        (fn: (...args: unknown[]) => unknown) =>
        (options = {}) =>
          fn(options),
    }),
  }),
}));

vi.mock('@tanstack/react-start/server', () => ({
  getRequestHeader: () => undefined,
}));

vi.mock('./session', () => ({
  getSessionConfig: () => ({ revalidationInterval: 60_000, idleTimeout: 30 * 60 * 1000 }),
  useAppSession: vi.fn(async () => ({ data: {}, update: vi.fn() })),
}));

vi.mock('./utils/url', () => ({
  getApiBaseUrl: () => 'http://admin.test',
  getServerApiUrl: () => 'http://librechat.test',
}));

import { adminLoginFn, familyProfilesFn } from './auth';

describe('familyProfilesFn', () => {
  const previous = process.env.FAMILY_PROFILE_LOGIN;
  const previousList = process.env.FAMILY_PROFILES;

  afterEach(() => {
    if (previous === undefined) delete process.env.FAMILY_PROFILE_LOGIN;
    else process.env.FAMILY_PROFILE_LOGIN = previous;
    if (previousList === undefined) delete process.env.FAMILY_PROFILES;
    else process.env.FAMILY_PROFILES = previousList;
    fetchMock.mockReset();
  });

  it('uses the panel env when the flag is set', async () => {
    process.env.FAMILY_PROFILE_LOGIN = 'true';
    process.env.FAMILY_PROFILES = JSON.stringify([
      { name: 'Child', email: 'child@example.com' },
    ]);
    await expect(familyProfilesFn()).resolves.toEqual({
      familyProfileLogin: true,
      familyProfiles: [{ name: 'Child', email: 'child@example.com', passwordRequired: false }],
    });
  });

  it('reads LibreChat when the panel flag is unset', async () => {
    delete process.env.FAMILY_PROFILE_LOGIN;
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          familyProfileLogin: true,
          familyProfiles: [{ name: 'Parent', email: 'parent@example.com', passwordRequired: true }],
        }),
        { status: 200 },
      ),
    );
    await expect(familyProfilesFn()).resolves.toEqual({
      familyProfileLogin: true,
      familyProfiles: [{ name: 'Parent', email: 'parent@example.com', passwordRequired: true }],
    });
    expect(fetchMock).toHaveBeenCalledWith('http://librechat.test/api/config', {
      headers: {},
    });
  });
});

describe('adminLoginFn family password', () => {
  it('forwards a blank password for a profile that does not require one', async () => {
    const fetchLogin = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          token: 'jwt-token',
          user: { id: 'child', email: 'child@example.com', role: 'USER' },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    vi.stubGlobal('fetch', fetchLogin);
    const result = await adminLoginFn({ data: { email: 'child@example.com', password: '' } });
    expect(result).toEqual({
      error: false,
      user: { id: 'child', email: 'child@example.com', role: 'USER' },
    });
    expect(fetchLogin).toHaveBeenCalledWith(
      'http://librechat.test/api/admin/login/local',
      expect.objectContaining({
        body: JSON.stringify({ email: 'child@example.com', password: '' }),
      }),
    );
  });
});
