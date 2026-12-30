import React from 'react';
import { canStaffAccessTab, getFirstAllowedStaffTab, UserAccessContext } from '../../utils/accessControl';
import { lazyWithRetry } from '../../utils/lazyWithRetry';

const EvaluationPanel = lazyWithRetry(() =>
  import('../EvaluationPanel').then((m) => ({ default: m.EvaluationPanel }))
);
const DevCardPanel = lazyWithRetry(() =>
  import('../DevCardPanel').then((m) => ({ default: m.DevCardPanel }))
);
const BehaviorEvalPanel = lazyWithRetry(() =>
  import('../BehaviorEvalPanel').then((m) => ({ default: m.BehaviorEvalPanel }))
);
const AdminGuidancePanel = lazyWithRetry(() =>
  import('../AdminGuidancePanel').then((m) => ({ default: m.AdminGuidancePanel }))
);
const SocialClubsPanel = lazyWithRetry(() =>
  import('../SocialClubsPanel').then((m) => ({ default: m.SocialClubsPanel }))
);
const StudentHomePanel = lazyWithRetry(() =>
  import('../StudentHomePanel').then((m) => ({ default: m.StudentHomePanel }))
);
const ProfilePanel = lazyWithRetry(() =>
  import('../ProfilePanel').then((m) => ({ default: m.ProfilePanel }))
);
const AdminPanel = lazyWithRetry(() =>
  import('../AdminPanel').then((m) => ({ default: m.AdminPanel }))
);
const PortfolioPanel = lazyWithRetry(() =>
  import('../PortfolioPanel').then((m) => ({ default: m.PortfolioPanel }))
);
const StudentIdeaPanel = lazyWithRetry(() =>
  import('../StudentIdeaPanel').then((m) => ({ default: m.StudentIdeaPanel }))
);
const StudentDigitalNotebook = lazyWithRetry(() =>
  import('../StudentDigitalNotebook').then((m) => ({ default: m.StudentDigitalNotebook }))
);
const StudentSinavDonutPanel = lazyWithRetry(() =>
  import('../StudentSinavDonutPanel').then((m) => ({ default: m.StudentSinavDonutPanel }))
);
const StudentGenelKulturPanel = lazyWithRetry(() =>
  import('../StudentGenelKulturPanel').then((m) => ({ default: m.StudentGenelKulturPanel }))
);
const PusulaSinavAnalizi = lazyWithRetry(() =>
  import('../pusula/PusulaSinavAnalizi').then((m) => ({ default: m.PusulaSinavAnalizi }))
);
const TalebeProfiliTeacherPanel = lazyWithRetry(() =>
  import('../arif/TalebeProfiliTeacherPanel').then((m) => ({ default: m.TalebeProfiliTeacherPanel }))
);
const TalebeProfiliStudentPanel = lazyWithRetry(() =>
  import('../arif/TalebeProfiliStudentPanel').then((m) => ({ default: m.TalebeProfiliStudentPanel }))
);
const YasamBecerileriTeacherPanel = lazyWithRetry(() =>
  import('../arif/YasamBecerileriTeacherPanel').then((m) => ({ default: m.YasamBecerileriTeacherPanel }))
);
const YasamBecerileriStudentPanel = lazyWithRetry(() =>
  import('../arif/YasamBecerileriStudentPanel').then((m) => ({ default: m.YasamBecerileriStudentPanel }))
);
const VeriGirisPanel = lazyWithRetry(() =>
  import('../arif/VeriGirisPanel').then((m) => ({ default: m.VeriGirisPanel }))
);
const OkulGelisimPanel = lazyWithRetry(() =>
  import('../arif/OkulGelisimPanel').then((m) => ({ default: m.OkulGelisimPanel }))
);
const SupportTickets = lazyWithRetry(() =>
  import('../SupportTickets').then((m) => ({ default: m.SupportTickets }))
);

interface ArifRouterProps {
  state: any;
  actions: any;
  currentUser: any;
  activeTab: string;
  isStudent: boolean;
  userAccess: UserAccessContext;
  setActiveTab: (tab: string) => void;
  viewingAcademicYear: string | null;
  activeAcademicYear: string;
  academicArchives: Record<string, any>;
  classes: Record<string, string[]>;
  activeSchoolId: string;
  selectedClass: string | null;
}

export const ArifRouter: React.FC<ArifRouterProps> = ({
  state,
  actions,
  currentUser,
  activeTab,
  isStudent,
  userAccess,
  setActiveTab,
  viewingAcademicYear,
  activeAcademicYear,
  academicArchives,
  classes,
  activeSchoolId,
  selectedClass,
}) => {
  if (isStudent) {
    switch (activeTab) {
      case 'genelkultur':
        return <StudentGenelKulturPanel state={state} actions={actions} />;
      case 'talebe_profili':
        return <TalebeProfiliStudentPanel state={state} actions={actions} />;
      case 'yasam_becerileri':
        return <YasamBecerileriStudentPanel state={state} actions={actions} />;
      case 'guidance':
        return <StudentHomePanel state={state} actions={actions} section="guidance" />;
      case 'socialclubs':
        return <SocialClubsPanel state={state} actions={actions} />;
      case 'sinav_donutleri':
        return <StudentSinavDonutPanel state={state} actions={actions} />;
      case 'idea':
        return <StudentIdeaPanel state={state} actions={actions} />;
      case 'dijitaldefter':
        return <StudentDigitalNotebook state={state} actions={actions} />;
      case 'profile':
        return <ProfilePanel state={state} actions={actions} />;
      default:
        return <StudentGenelKulturPanel state={state} actions={actions} />;
    }
  }

  const safeArifTab = canStaffAccessTab('arif', activeTab, userAccess)
    ? activeTab
    : getFirstAllowedStaffTab('arif', userAccess);
  const portfolioAdvisorClasses =
    !userAccess.isAdmin && userAccess.isClassAdvisor ? userAccess.advisorClasses : null;
  const guidanceAdvisorClasses =
    !userAccess.isAdmin && !userAccess.isGuidanceCounselor && userAccess.isClassAdvisor
      ? userAccess.advisorClasses
      : null;

  switch (safeArifTab) {
    case 'home':
      return <div className="p-8">Hoş Geldiniz</div>;
    case 'portfolio':
      return (
        <PortfolioPanel
          state={state}
          actions={actions}
          restrictedAdvisorClasses={portfolioAdvisorClasses}
        />
      );
    case 'eval':
      return <EvaluationPanel state={state} actions={actions} />;
    case 'veri_giris':
      return <VeriGirisPanel state={state} actions={actions} />;
    case 'okul_gelisim':
      return <OkulGelisimPanel state={state} actions={actions} />;
    case 'talebe_profili':
      return <TalebeProfiliTeacherPanel state={state} actions={actions} />;
    case 'yasam_becerileri':
      return <YasamBecerileriTeacherPanel state={state} actions={actions} />;
    case 'devcard':
      return <DevCardPanel state={state} actions={actions} />;
    case 'behavior':
      return <BehaviorEvalPanel state={state} actions={actions} />;
    case 'guidance':
      return (
        <AdminGuidancePanel
          state={state}
          actions={actions}
          restrictedAdvisorClasses={guidanceAdvisorClasses}
        />
      );
    case 'socialclubs':
      return <SocialClubsPanel state={state} actions={actions} />;
    case 'sinav_analizi': {
      const arifDisplayClasses =
        viewingAcademicYear &&
        viewingAcademicYear !== activeAcademicYear &&
        academicArchives[viewingAcademicYear]?.classes
          ? academicArchives[viewingAcademicYear].classes
          : classes;
      const isReadOnlyArchive = Boolean(
        viewingAcademicYear && viewingAcademicYear !== activeAcademicYear
      );
      return (
        <PusulaSinavAnalizi
          state={state}
          actions={actions}
          activeSchoolId={activeSchoolId}
          selectedClass={selectedClass && arifDisplayClasses[selectedClass] ? selectedClass : null}
          classes={arifDisplayClasses}
          readOnly={isReadOnlyArchive}
        />
      );
    }
    case 'admin':
      return currentUser.role === 'admin' || currentUser.role === 'yönetici' ? (
        <AdminPanel state={state} actions={{ ...actions, setActiveTab }} />
      ) : (
        <EvaluationPanel state={state} actions={actions} />
      );
    case 'profile':
      return <ProfilePanel state={state} actions={actions} />;
    case 'support':
      return <SupportTickets state={state} actions={actions} isSuperAdmin={false} />;
    case 'dijitaldefter':
      return <StudentDigitalNotebook state={state} actions={actions} />;
    default:
      return <EvaluationPanel state={state} actions={actions} />;
  }
};
