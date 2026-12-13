import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { AccessPage } from '../AccessPage';
import '@/locales/i18n';

vi.mock('@/components/users', () => ({
  UsersPage: () => <div>users-page</div>,
}));

vi.mock('../RolesTab', () => ({
  RolesTab: () => <div>roles-tab</div>,
}));

vi.mock('../GroupsTab', () => ({
  GroupsTab: () => <div>groups-tab</div>,
}));

vi.mock('../CreateGroupDialog', () => ({
  CreateGroupDialog: () => null,
}));

vi.mock('../CreateRoleDialog', () => ({
  CreateRoleDialog: () => null,
}));

describe('AccessPage tabs', () => {
  it('shows Users after Roles and Groups, and selects it', () => {
    const onTabChange = vi.fn();
    render(
      <AccessPage
        activeTab="roles"
        onTabChange={onTabChange}
        canReadRoles
        canReadGroups
        showUsers
      />,
    );

    const tabs = screen.getAllByRole('tab').map((tab) => tab.textContent);
    expect(tabs).toEqual(['Roles', 'Groups', 'Users']);
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Users' }));
    expect(onTabChange).toHaveBeenCalledWith('users');
  });

  it('omits the Users tab while the switch is off', () => {
    render(
      <AccessPage
        activeTab="roles"
        onTabChange={vi.fn()}
        canReadRoles
        canReadGroups
        showUsers={false}
      />,
    );
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Roles', 'Groups']);
    expect(screen.queryByRole('tab', { name: 'Users' })).toBeNull();
  });

  it('renders the user list with no tab bar when Users is the only section', () => {
    render(
      <AccessPage
        activeTab="users"
        onTabChange={vi.fn()}
        canReadRoles={false}
        canReadGroups={false}
        showUsers
      />,
    );
    expect(screen.queryByRole('tab')).toBeNull();
    expect(screen.getByText('users-page')).toBeInTheDocument();
  });
});
