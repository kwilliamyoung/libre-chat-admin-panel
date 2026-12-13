import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { TUser } from 'librechat-data-provider';
import { UsersPage } from '../UsersPage';
import '@/locales/i18n';

const fixtures = vi.hoisted(() => {
  const localUser: TUser = {
    id: 'u-ada',
    name: 'Ada Lovelace',
    username: 'ada',
    email: 'ada@familyai.local',
    avatar: '',
    role: 'USER',
    provider: 'local',
    createdAt: '2026-10-01T12:00:00.000Z',
    updatedAt: '2026-10-01T12:00:00.000Z',
  };
  const directoryUser: TUser = {
    ...localUser,
    id: 'u-grace',
    name: 'Grace Hopper',
    username: 'grace',
    email: 'grace@familyai.local',
    provider: 'openid',
  };
  const list = (key: string) => ({ queryKey: [key], queryFn: async () => [] });
  return { localUser, directoryUser, list };
});

vi.mock('@/server', () => ({
  usersQueryOptions: {
    queryKey: ['users'],
    queryFn: async () => [fixtures.localUser, fixtures.directoryUser],
  },
  roleAssignmentsQueryOptions: { queryKey: ['roleAssignments'], queryFn: async () => ({}) },
  groupAssignmentsQueryOptions: { queryKey: ['groupAssignments'], queryFn: async () => ({}) },
  availableScopesOptions: fixtures.list('availableScopes'),
  allRolesQueryOptions: fixtures.list('allRoles'),
  allGroupsQueryOptions: fixtures.list('allGroups'),
  deleteUserFn: vi.fn(),
  setUserPasswordFn: vi.fn(),
  addGroupMemberFn: vi.fn(),
  addRoleMemberFn: vi.fn(),
  removeGroupMemberFn: vi.fn(),
  removeRoleMemberFn: vi.fn(),
  createScopeFn: vi.fn(),
  deleteScopeFn: vi.fn(),
}));

vi.mock('@/hooks', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks')>();
  return {
    ...actual,
    useLocalize: () => (key: string) => key,
    useAnnouncement: () => ({ message: '', announce: vi.fn() }),
    useCapabilities: () => ({ hasCapability: () => true }),
    useRefreshScopes: () => vi.fn(),
  };
});

describe('UsersPage', () => {
  it('offers delete for a local account and not for a directory account', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <UsersPage embedded />
      </QueryClientProvider>,
    );

    expect(await screen.findByText('Ada Lovelace')).toBeInTheDocument();
    function openActions(name: string) {
      fireEvent.keyDown(screen.getByRole('button', { name }), { key: 'ArrowDown' });
    }

    openActions('com_ui_actions Grace Hopper');
    const graceItems = screen.getAllByRole('menuitem').map((item) => item.textContent);
    expect(graceItems.join(' ')).not.toContain('com_ui_delete');
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });

    openActions('com_ui_actions Ada Lovelace');
    const adaItems = screen.getAllByRole('menuitem').map((item) => item.textContent);
    expect(adaItems.join(' ')).toContain('com_ui_delete');
  });
});
