import React from 'react';
import type { MotivationThemeClasses } from '../../utils/rahleMotivation';
import { canStaffAccessTab, getFirstAllowedStaffTab, UserAccessContext } from '../../utils/accessControl';
import { lazyWithRetry } from '../../utils/lazyWithRetry';

const AdminPanel = lazyWithRetry(() =>
  import('../AdminPanel').then((m) => ({ default: m.AdminPanel }))
);
const ProfilePanel = lazyWithRetry(() =>
  import('../ProfilePanel').then((m) => ({ default: m.ProfilePanel }))
);
const SupportTickets = lazyWithRetry(() =>
  import('../SupportTickets').then((m) => ({ default: m.SupportTickets }))
);
const StudentHomePanel = lazyWithRetry(() =>
  import('../StudentHomePanel').then((m) => ({ default: m.StudentHomePanel }))
);
const RahlePanel = lazyWithRetry(() =>
  import('../rahle/RahlePanel').then((m) => ({ default: m.RahlePanel }))
);

interface RahleRouterProps {
  state: any;
  actions: any;
  currentUser: any;
  activeTab: string;
  canCurrentStudentSeeRahle: boolean;
  setActiveTab: (tab: string) => void;
  viewingAcademicYear: string | null;
  activeAcademicYear: string;
  academicArchives: Record<string, any>;
  classes: Record<string, string[]>;
  activeSchoolId: string;
  selectedClass: string | null;
  selectedStudent: string | null;
  setSelectedClass: (cls: string | null) => void;
  setSelectedStudent: (stu: string | null) => void;
  getCurrentUserHafizlikGenderFilter: () => 'K' | 'E' | null;
  getRahleFilteredClasses: (raw: Record<string, string[]>) => Record<string, string[]>;
  isStudentHafizlik: (name: string) => boolean;
  getStudentGender: (name: string) => 'K' | 'E' | null;
  onStudentThemeChange: (theme: MotivationThemeClasses | null) => void;
  userAccess?: UserAccessContext;
}

export const RahleRouter: React.FC<RahleRouterProps> = ({
  state,
  actions,
  currentUser,
  activeTab,
  canCurrentStudentSeeRahle,
  setActiveTab,
  viewingAcademicYear,
  activeAcademicYear,
  academicArchives,
  classes,
  activeSchoolId,
  selectedClass,
  selectedStudent,
  setSelectedClass,
  setSelectedStudent,
  getCurrentUserHafizlikGenderFilter,
  getRahleFilteredClasses,
  isStudentHafizlik,
  getStudentGender,
  onStudentThemeChange,
  userAccess,
}) => {
  const isStudentRole = currentUser.role === 'student' || currentUser.role === 'öğrenci';
  if (isStudentRole && !canCurrentStudentSeeRahle) {
    return <StudentHomePanel state={state} actions={actions} section="homework" />;
  }
  const isAdminRole = currentUser.role === 'admin' || currentUser.role === 'yönetici';
  if (activeTab === 'admin' && isAdminRole) {
    return <AdminPanel state={state} actions={{ ...actions, setActiveTab }} />;
  }
  if (activeTab === 'profile') return <ProfilePanel state={state} actions={actions} />;
  if (activeTab === 'support') {
    return <SupportTickets state={state} actions={actions} isSuperAdmin={false} />;
  }

  const rawDisplayClasses =
    viewingAcademicYear &&
    viewingAcademicYear !== activeAcademicYear &&
    academicArchives[viewingAcademicYear]?.classes
      ? academicArchives[viewingAcademicYear].classes
      : classes;
  const rahleDisplayClasses = getRahleFilteredClasses(rawDisplayClasses);

  const activeGenderFilter = getCurrentUserHafizlikGenderFilter();
  const validSelectedStudent =
    !isStudentRole &&
    selectedStudent &&
    isStudentHafizlik(selectedStudent) &&
    (!activeGenderFilter || getStudentGender(selectedStudent) === activeGenderFilter)
      ? selectedStudent
      : null;
  const activeStudentName = isStudentRole
    ? currentUser.name || currentUser.username
    : validSelectedStudent;
  const matchedClassKey = isStudentRole
    ? Object.keys(rahleDisplayClasses).find(
        (cls) =>
          (rahleDisplayClasses[cls] || []).includes(activeStudentName) ||
          cls === currentUser.classLevel ||
          cls.replace('_', '') === String(currentUser.classLevel || '').replace('_', '')
      ) ||
      currentUser.classLevel ||
      Object.keys(rahleDisplayClasses)[0] ||
      'Genel'
    : selectedClass && rahleDisplayClasses[selectedClass]
      ? selectedClass
      : null;

  const safeRahleTab =
    !isStudentRole && userAccess && !canStaffAccessTab('rahle', activeTab, userAccess)
      ? getFirstAllowedStaffTab('rahle', userAccess)
      : activeTab;

  return (
    <RahlePanel
      state={state}
      actions={actions}
      isStudent={isStudentRole}
      selectedClass={matchedClassKey}
      selectedStudent={activeStudentName}
      onSelectClass={(cls) => {
        if (!isStudentRole) {
          setSelectedClass(cls);
          setSelectedStudent(null);
        }
      }}
      onSelectStudent={(stu) => {
        if (!isStudentRole) setSelectedStudent(stu);
      }}
      classes={rahleDisplayClasses}
      activeSchoolId={activeSchoolId}
      activeTab={safeRahleTab}
      onSelectTab={(tab) => setActiveTab(tab)}
      onStudentThemeChange={onStudentThemeChange}
    />
  );
};
