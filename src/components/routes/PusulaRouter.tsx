import React from 'react';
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
const PusulaPanel = lazyWithRetry(() =>
  import('../pusula/PusulaPanel').then((m) => ({ default: m.PusulaPanel }))
);

interface PusulaRouterProps {
  state: any;
  actions: any;
  currentUser: any;
  activeTab: string;
  userAccess: UserAccessContext;
  isKuranKursuAdmin: boolean;
  setActiveTab: (tab: string) => void;
  navigateTab: (tab: string) => void;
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
}

export const PusulaRouter: React.FC<PusulaRouterProps> = ({
  state,
  actions,
  currentUser,
  activeTab,
  userAccess,
  isKuranKursuAdmin,
  setActiveTab,
  navigateTab,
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
}) => {
  const isAdminRole = currentUser.role === 'admin' || currentUser.role === 'yönetici';
  if (activeTab === 'admin' && isAdminRole && !isKuranKursuAdmin) {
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
  const activeGenderFilter = getCurrentUserHafizlikGenderFilter();
  const shouldFilterToRahleStudents = Boolean(isKuranKursuAdmin || activeGenderFilter);
  const displayClasses = shouldFilterToRahleStudents
    ? getRahleFilteredClasses(rawDisplayClasses)
    : rawDisplayClasses;
  const isStudentRole = currentUser.role === 'student' || currentUser.role === 'öğrenci';
  const validSelectedStudent =
    !isStudentRole &&
    selectedStudent &&
    (!shouldFilterToRahleStudents ||
      (isStudentHafizlik(selectedStudent) &&
        (!activeGenderFilter || getStudentGender(selectedStudent) === activeGenderFilter)))
      ? selectedStudent
      : null;
  const activeStudentName = isStudentRole
    ? currentUser.name || currentUser.username
    : validSelectedStudent;
  const activeClassName = isStudentRole
    ? currentUser.classLevel || Object.keys(displayClasses)[0] || 'Genel'
    : selectedClass && displayClasses[selectedClass]
      ? selectedClass
      : null;

  const canPusulaPlan = isStudentRole || canStaffAccessTab('pusula', 'plan', userAccess);
  const canPusulaNotes = isStudentRole || canStaffAccessTab('pusula', 'notes', userAccess);
  const safePusulaTab =
    !isStudentRole && !canStaffAccessTab('pusula', activeTab, userAccess, { isKuranKursuAdmin })
      ? getFirstAllowedStaffTab('pusula', userAccess)
      : activeTab;

  return (
    <PusulaPanel
      state={state}
      actions={actions}
      isStudent={isStudentRole}
      readOnly={isKuranKursuAdmin}
      strictClassesOnly={shouldFilterToRahleStudents}
      selectedClass={activeClassName}
      selectedStudent={activeStudentName}
      onSelectClass={(cls) => setSelectedClass(cls)}
      onSelectStudent={(stu) => setSelectedStudent(stu)}
      classes={displayClasses}
      activeSchoolId={activeSchoolId}
      activeTab={safePusulaTab}
      onSelectTab={(tab) => navigateTab(tab)}
      canAccessPlan={canPusulaPlan}
      canAccessNotes={canPusulaNotes}
    />
  );
};
