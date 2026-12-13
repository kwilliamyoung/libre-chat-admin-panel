import { describe, expect, it } from 'vitest';
import { activeAccessTab, visibleAccessTabs } from '../tabs';

const open = {
  canReadRoles: true,
  canReadGroups: true,
  canReadUsers: true,
  localUsersEnabled: true,
};

describe('visibleAccessTabs', () => {
  it('puts Users after Roles and Groups when the .env switch is on and the admin can read users', () => {
    expect(visibleAccessTabs(open)).toEqual(['roles', 'groups', 'users']);
  });

  it('hides Users while ADMIN_LOCAL_USERS is off', () => {
    expect(visibleAccessTabs({ ...open, localUsersEnabled: false })).toEqual(['roles', 'groups']);
  });

  it('hides Users from an admin who cannot read users', () => {
    expect(visibleAccessTabs({ ...open, canReadUsers: false })).toEqual(['roles', 'groups']);
  });

  it('offers only Users when that is the only visible section', () => {
    expect(
      visibleAccessTabs({
        canReadRoles: false,
        canReadGroups: false,
        canReadUsers: true,
        localUsersEnabled: true,
      }),
    ).toEqual(['users']);
  });
});

describe('activeAccessTab', () => {
  it('keeps a requested Users tab', () => {
    expect(activeAccessTab(['roles', 'groups', 'users'], 'users')).toBe('users');
  });

  it('falls back to the first visible tab when Users was requested but the switch is off', () => {
    expect(activeAccessTab(['roles', 'groups'], 'users')).toBe('roles');
  });

  it('returns nothing when the admin can see no section', () => {
    expect(activeAccessTab([], 'roles')).toBeNull();
  });
});
