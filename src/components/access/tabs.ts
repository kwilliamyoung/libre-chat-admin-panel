import type { AccessTab } from '@/types';

export interface AccessTabInput {
  canReadRoles: boolean;
  canReadGroups: boolean;
  canReadUsers: boolean;
  /** `ADMIN_LOCAL_USERS=true` in the panel `.env`. */
  localUsersEnabled: boolean;
}

/** Roles, then Groups, then Users. Users is present only when the `.env` switch and READ_USERS both allow it. */
export function visibleAccessTabs(input: AccessTabInput): AccessTab[] {
  const tabs: AccessTab[] = [];
  if (input.canReadRoles) tabs.push('roles');
  if (input.canReadGroups) tabs.push('groups');
  if (input.localUsersEnabled && input.canReadUsers) tabs.push('users');
  return tabs;
}

/** The requested tab when it is visible, otherwise the first visible tab. */
export function activeAccessTab(tabs: readonly AccessTab[], requested?: string): AccessTab | null {
  if (tabs.length === 0) return null;
  if (requested != null && (tabs as readonly string[]).includes(requested)) {
    return requested as AccessTab;
  }
  return tabs[0];
}
