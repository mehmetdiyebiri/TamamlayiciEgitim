import React from 'react';
import { canStaffAccessTab, getFirstAllowedStaffTab, UserAccessContext } from '../../utils/accessControl';
import { lazyWithRetry } from '../../utils/lazyWithRetry';

const StudentHomePanel = lazyWithRetry(() =>
  import('../StudentHomePanel').then((m) => ({ default: m.StudentHomePanel }))
);
const StudentMitPanel = lazyWithRetry(() =>
  import('../mit/StudentMitPanel').then((m) => ({ default: m.StudentMitPanel }))
);
const StudentMakalePanel = lazyWithRetry(() =>
  import('../makale/StudentMakalePanel').then((m) => ({ default: m.StudentMakalePanel }))
);
const StudentHizliOkumaPanel = lazyWithRetry(() =>
  import('../StudentHizliOkumaPanel').then((m) => ({ default: m.StudentHizliOkumaPanel }))
);
const ProfilePanel = lazyWithRetry(() =>
  import('../ProfilePanel').then((m) => ({ default: m.ProfilePanel }))
);
const AdminKelimelikPanel = lazyWithRetry(() =>
  import('../AdminKelimelikPanel').then((m) => ({ default: m.AdminKelimelikPanel }))
);
const AdminMitPanel = lazyWithRetry(() =>
  import('../mit/AdminMitPanel').then((m) => ({ default: m.AdminMitPanel }))
);
const AdminGenelKulturPanel = lazyWithRetry(() =>
  import('../AdminGenelKulturPanel').then((m) => ({ default: m.AdminGenelKulturPanel }))
);
const AdminHomeworkPanel = lazyWithRetry(() =>
  import('../AdminHomeworkPanel').then((m) => ({ default: m.AdminHomeworkPanel }))
);
const AdminMakalePanel = lazyWithRetry(() =>
  import('../makale/AdminMakalePanel').then((m) => ({ default: m.AdminMakalePanel }))
);
const AdminHizliOkumaPanel = lazyWithRetry(() =>
  import('../AdminHizliOkumaPanel').then((m) => ({ default: m.AdminHizliOkumaPanel }))
);
const BepPanel = lazyWithRetry(() =>
  import('../BepPanel').then((m) => ({ default: m.BepPanel }))
);
const TeacherPerfPanel = lazyWithRetry(() =>
  import('../TeacherPerfPanel').then((m) => ({ default: m.TeacherPerfPanel }))
);
const SupportTickets = lazyWithRetry(() =>
  import('../SupportTickets').then((m) => ({ default: m.SupportTickets }))
);
const AdminPanel = lazyWithRetry(() =>
  import('../AdminPanel').then((m) => ({ default: m.AdminPanel }))
);
const StudentDigitalNotebook = lazyWithRetry(() =>
  import('../StudentDigitalNotebook').then((m) => ({ default: m.StudentDigitalNotebook }))
);

interface AlimRouterProps {
  state: any;
  actions: any;
  currentUser: any;
  activeTab: string;
  isStudent: boolean;
  isAdminUserGlobal: boolean;
  userAccess: UserAccessContext;
  setActiveTab: (tab: string) => void;
}

export const AlimRouter: React.FC<AlimRouterProps> = ({
  state,
  actions,
  currentUser,
  activeTab,
  isStudent,
  isAdminUserGlobal,
  userAccess,
  setActiveTab,
}) => {
  if (isStudent) {
    switch (activeTab) {
      case 'kelimelik':
        return <StudentHomePanel state={state} actions={actions} section="kelimelik" />;
      case 'mit':
        return <StudentMitPanel state={state} actions={actions} />;
      case 'homework':
        return <StudentHomePanel state={state} actions={actions} section="homework" />;
      case 'makale':
        return <StudentMakalePanel state={state} actions={actions} initialSection="makale_okulu" />;
      case 'edebiyat':
        return <StudentMakalePanel state={state} actions={actions} initialSection="edebiyat_kosesi" />;
      case 'hizliokuma':
        return <StudentHizliOkumaPanel state={state} actions={actions} />;
      case 'profile':
        return <ProfilePanel state={state} actions={actions} />;
      default:
        return <StudentHomePanel state={state} actions={actions} section="kelimelik" />;
    }
  }

  const safeAlimTab = canStaffAccessTab('alim', activeTab, userAccess)
    ? activeTab
    : getFirstAllowedStaffTab('alim', userAccess);

  switch (safeAlimTab) {
    case 'kelimelik':
      return <AdminKelimelikPanel state={state} actions={actions} />;
    case 'mit':
      return <AdminMitPanel state={state} actions={actions} />;
    case 'genelkultur':
      return <AdminGenelKulturPanel state={state} actions={actions} />;
    case 'homework':
      return <AdminHomeworkPanel state={state} actions={actions} />;
    case 'makale':
      return <AdminMakalePanel state={state} actions={actions} />;
    case 'hizliokuma':
      return <AdminHizliOkumaPanel state={state} actions={actions} />;
    case 'bep':
      return <BepPanel state={state} actions={actions} />;
    case 'teacherperf':
      return isAdminUserGlobal ? (
        <TeacherPerfPanel state={state} actions={actions} />
      ) : (
        <AdminGenelKulturPanel state={state} actions={actions} />
      );
    case 'profile':
      return <ProfilePanel state={state} actions={actions} />;
    case 'support':
      return <SupportTickets state={state} actions={actions} isSuperAdmin={false} />;
    case 'admin':
      return currentUser.role === 'admin' || currentUser.role === 'yönetici' ? (
        <AdminPanel state={state} actions={{ ...actions, setActiveTab }} />
      ) : (
        <AdminGenelKulturPanel state={state} actions={actions} />
      );
    case 'dijitaldefter':
      return <StudentDigitalNotebook state={state} actions={actions} />;
    default:
      return <AdminGenelKulturPanel state={state} actions={actions} />;
  }
};
