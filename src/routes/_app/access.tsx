import { useQuery } from '@tanstack/react-query';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { AccessDenied, PermissionsUnavailable } from '@/components/shared';
import { AccessPage } from '@/components/access';
import { SystemCapabilities } from '@/constants';
import { useCapabilities } from '@/hooks';
import { localUsersQueryOptions } from '@/server';
import type { AccessTab } from '@/types';

interface AccessSearch {
  tab?: string;
}

function isValidTab(value?: string): value is AccessTab {
  return value === 'groups' || value === 'roles' || value === 'users';
}

export const Route = createFileRoute('/_app/access')({
  validateSearch: (search: Record<string, unknown>): AccessSearch => ({
    tab: typeof search.tab === 'string' ? search.tab : undefined,
  }),
  component: AccessRoute,
});

function AccessRoute() {
  const { tab } = Route.useSearch();
  const { hasCapability, isLoading, isError } = useCapabilities();
  const { data: localUsers, isLoading: usersFlagLoading } = useQuery(localUsersQueryOptions);
  const navigate = useNavigate({ from: '/access' });

  if (isLoading || usersFlagLoading) return null;
  if (isError) return <PermissionsUnavailable />;

  const canReadRoles = hasCapability(SystemCapabilities.READ_ROLES);
  const canReadGroups = hasCapability(SystemCapabilities.READ_GROUPS);
  const showUsers = localUsers?.enabled === true && hasCapability(SystemCapabilities.READ_USERS);

  const available: AccessTab[] = [];
  if (canReadRoles) available.push('roles');
  if (canReadGroups) available.push('groups');
  if (showUsers) available.push('users');

  if (available.length === 0) {
    return <AccessDenied />;
  }

  const defaultTab = available[0];
  const requestedTab: AccessTab = isValidTab(tab) ? tab : defaultTab;
  const activeTab = available.includes(requestedTab) ? requestedTab : defaultTab;

  const handleTabChange = (value: string) => {
    if (isValidTab(value) && available.includes(value)) {
      navigate({ search: { tab: value } });
    }
  };

  return (
    <AccessPage
      activeTab={activeTab}
      onTabChange={handleTabChange}
      canReadRoles={canReadRoles}
      canReadGroups={canReadGroups}
      showUsers={showUsers}
    />
  );
}
