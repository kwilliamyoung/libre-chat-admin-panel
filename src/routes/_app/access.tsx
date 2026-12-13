import { useQuery } from '@tanstack/react-query';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { AccessDenied, PermissionsUnavailable } from '@/components/shared';
import { AccessPage, activeAccessTab, visibleAccessTabs } from '@/components/access';
import { SystemCapabilities } from '@/constants';
import { useCapabilities } from '@/hooks';
import { localUsersQueryOptions } from '@/server';
import type { AccessTab } from '@/types';

interface AccessSearch {
  tab?: string;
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
  const canReadUsers = hasCapability(SystemCapabilities.READ_USERS);
  const available = visibleAccessTabs({
    canReadRoles,
    canReadGroups,
    canReadUsers,
    localUsersEnabled: localUsers?.enabled === true,
  });
  const showUsers = available.includes('users');

  if (available.length === 0) {
    return <AccessDenied />;
  }

  const activeTab = activeAccessTab(available, tab) ?? available[0];

  const handleTabChange = (value: string) => {
    if (available.includes(value as AccessTab)) {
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
