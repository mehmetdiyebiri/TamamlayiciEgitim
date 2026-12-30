import React from 'react';
import { canStaffAccessTab, getFirstAllowedStaffTab, UserAccessContext } from '../../utils/accessControl';
import { lazyWithRetry } from '../../utils/lazyWithRetry';

const YasamBecerileriTeacherPanel = lazyWithRetry(() =>
  import('../arif/YasamBecerileriTeacherPanel').then((m) => ({
    default: m.YasamBecerileriTeacherPanel,
  }))
);
const YasamBecerileriStudentPanel = lazyWithRetry(() =>
  import('../arif/YasamBecerileriStudentPanel').then((m) => ({
    default: m.YasamBecerileriStudentPanel,
  }))
);
const ProfilePanel = lazyWithRetry(() =>
  import('../ProfilePanel').then((m) => ({ default: m.ProfilePanel }))
);
const AdminPanel = lazyWithRetry(() =>
  import('../AdminPanel').then((m) => ({ default: m.AdminPanel }))
);
const SupportTickets = lazyWithRetry(() =>
  import('../SupportTickets').then((m) => ({ default: m.SupportTickets }))
);

interface VeliRouterProps {
  state: any;
  actions: any;
  currentUser: any;
  activeTab: string;
  isStudent: boolean;
  userAccess: UserAccessContext;
  setActiveTab: (tab: string) => void;
}

export const VeliRouter: React.FC<VeliRouterProps> = ({
  state,
  actions,
  currentUser,
  activeTab,
  isStudent,
  userAccess,
  setActiveTab,
}) => {
  if (isStudent) {
    switch (activeTab) {
      case 'profile':
        return <ProfilePanel state={state} actions={actions} />;
      case 'yasam_becerileri':
      default:
        return <YasamBecerileriStudentPanel state={state} actions={actions} />;
    }
  }

  const safeVeliTab = canStaffAccessTab('veli', activeTab, userAccess)
    ? activeTab
    : getFirstAllowedStaffTab('veli', userAccess);

  switch (safeVeliTab) {
    case 'admin':
      return currentUser.role === 'admin' || currentUser.role === 'yönetici' ? (
        <AdminPanel state={state} actions={{ ...actions, setActiveTab }} />
      ) : (
        <YasamBecerileriTeacherPanel state={state} actions={actions} />
      );
    case 'profile':
      return <ProfilePanel state={state} actions={actions} />;
    case 'support':
      return <SupportTickets state={state} actions={actions} isSuperAdmin={false} />;
    case 'yasam_becerileri':
    default:
      return <YasamBecerileriTeacherPanel state={state} actions={actions} />;
  }
};
