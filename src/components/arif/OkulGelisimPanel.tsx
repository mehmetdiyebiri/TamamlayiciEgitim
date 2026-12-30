import React, { useEffect, useMemo, useState } from 'react';
import {
  Bot,
  Building2,
  CalendarRange,
  Compass,
  FileText,
  Layers,
  LineChart,
  Lock,
  Users,
} from 'lucide-react';
import {
  AnnualReportSectionId,
  AnnualSchoolReportDoc,
  OkulGelisimMetaDoc,
  ReportValidationIssue,
  TeacherAnnualReport,
  WorkProgramTask,
} from '../../types/okulGelisim';
import {
  MultiYearIndicatorKey,
  MultiYearIndicatorsDoc,
  StrategicActionPlanItem,
  YearlyIndicatorMetric,
} from '../../types/okulGelisimPhase2';
import {
  analyzeWorkProgramBalance,
  computeAnnualReportCompletion,
  createDefaultAnnualSchoolReport,
  fetchAnnualSchoolReportOnce,
  getPreviousAcademicYear,
  mergePreviousYearIntoReport,
  saveAnnualSchoolReport,
  saveAnnualWorkProgram,
  saveTeacherAnnualReport,
  subscribeAnnualSchoolReport,
  subscribeAnnualWorkProgram,
  subscribeOkulGelisimMeta,
  subscribeTeacherAnnualReports,
  validateAnnualSchoolReport,
} from '../../utils/okulGelisimService';
import {
  buildChronologicalYearWindow,
  buildSanitizedInstitutionalContext,
  computeMultiYearAnalysis,
  computeZumreNeedsAnalysis,
  fetchMultiYearAnnualReports,
  saveMultiYearIndicators,
  saveStrategicPlan,
  subscribeMultiYearIndicators,
  subscribeStrategicPlan,
} from '../../utils/okulGelisimPhase2Service';
import {
  downloadAnnualReportExcel,
  downloadAnnualReportPdf,
  downloadAnnualReportWord,
  downloadStrategicPlanExcel,
  downloadTeacherReportExcel,
  downloadTeacherReportPdf,
  downloadTeacherReportWord,
  downloadWorkProgramExcel,
} from '../../utils/okulGelisimExports';
import { isAdminRole } from '../../utils/accessControl';
import { AnnualReportTab } from './okulGelisim/AnnualReportTab';
import { WorkProgramTab } from './okulGelisim/WorkProgramTab';
import { TeacherReportsTab } from './okulGelisim/TeacherReportsTab';
import { MultiYearDashboardTab } from './okulGelisim/MultiYearDashboardTab';
import { ZumreNeedsTab } from './okulGelisim/ZumreNeedsTab';
import {
  StrategicPlanningTab,
  StrategyDraftPreset,
} from './okulGelisim/StrategicPlanningTab';
import { ArifDevelopmentAssistantTab } from './okulGelisim/ArifDevelopmentAssistantTab';
import {
  FillingGuideModal,
  ValidationAuditModal,
  VersionHistoryModal,
} from './okulGelisim/OkulGelisimModals';

type WorkspaceTab =
  | 'annual_report'
  | 'work_program'
  | 'teacher_reports'
  | 'multi_year_dashboard'
  | 'zumre_needs'
  | 'strategic_planning'
  | 'arif_assistant';

interface OkulGelisimPanelProps {
  state: any;
  actions: any;
}

export const OkulGelisimPanel: React.FC<OkulGelisimPanelProps> = ({ state, actions }) => {
  const activeSchoolId: string = state?.activeSchoolId || 'default';
  const currentUser = state?.currentUser;
  const currentSchool = state?.currentSchool;
  const schoolName: string = currentSchool?.name || 'Okul';
  const defaultSchoolType: string = currentSchool?.type || 'İmam Hatip Ortaokulu';
  const activeAcademicYear: string = state?.activeAcademicYear || '2025-2026';
  const pastAcademicYears: string[] = Array.isArray(state?.pastAcademicYears)
    ? state.pastAcademicYears
    : [];
  const staffUsers: any[] = Array.isArray(state?.users) ? state.users : [];
  const isAdmin = isAdminRole(currentUser?.role);
  const actorName = String(currentUser?.name || currentUser?.username || 'Kullanıcı');

  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('annual_report');
  const [selectedYear, setSelectedYear] = useState<string>(
    state?.viewingAcademicYear || activeAcademicYear
  );
  const [meta, setMeta] = useState<OkulGelisimMetaDoc>({
    savedReportYears: [],
    savedWorkPlanYears: [],
    savedTeacherReportYears: [],
    updatedAt: '',
  });

  const [report, setReport] = useState<AnnualSchoolReportDoc>(() =>
    createDefaultAnnualSchoolReport({
      academicYear: selectedYear,
      schoolId: activeSchoolId,
      schoolName,
      schoolType: defaultSchoolType,
      updatedBy: actorName,
    })
  );
  const [isDirty, setIsDirty] = useState(false);
  const [isSavingReport, setIsSavingReport] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isFetchingPrevYear, setIsFetchingPrevYear] = useState(false);

  const [workTasks, setWorkTasks] = useState<WorkProgramTask[]>([]);
  const [isSavingWork, setIsSavingWork] = useState(false);

  const [teacherReportsMap, setTeacherReportsMap] = useState<
    Record<string, TeacherAnnualReport>
  >({});
  const [isSavingTeacherReport, setIsSavingTeacherReport] = useState(false);

  // Phase 2 State
  const [indicatorsDoc, setIndicatorsDoc] = useState<MultiYearIndicatorsDoc>({
    schoolId: activeSchoolId,
    years: {},
    updatedAt: '',
    updatedBy: '',
  });
  const [isSavingIndicators, setIsSavingIndicators] = useState(false);
  const [multiYearReports, setMultiYearReports] = useState<
    Record<string, AnnualSchoolReportDoc | null>
  >({});
  const [strategicItems, setStrategicItems] = useState<StrategicActionPlanItem[]>([]);
  const [isSavingStrategy, setIsSavingStrategy] = useState(false);
  const [pendingStrategyPreset, setPendingStrategyPreset] = useState<StrategyDraftPreset | null>(
    null
  );

  // Modals
  const [guideOpen, setGuideOpen] = useState(false);
  const [validationOpen, setValidationOpen] = useState(false);
  const [validationIssues, setValidationIssues] = useState<ReportValidationIssue[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [sectionJumpTarget, setSectionJumpTarget] = useState<AnnualReportSectionId | null>(null);

  const notify = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    if (actions?.setAppToast) {
      actions.setAppToast({ message, type });
    }
  };

  // Available academic years (active + past + any saved years in meta + previous year for continuity)
  const yearOptions = useMemo(() => {
    const set = new Set<string>([activeAcademicYear]);
    const prev = getPreviousAcademicYear(activeAcademicYear);
    if (prev) set.add(prev);
    pastAcademicYears.forEach((y) => y && set.add(y));
    meta.savedReportYears.forEach((y) => y && set.add(y));
    meta.savedWorkPlanYears.forEach((y) => y && set.add(y));
    return Array.from(set).sort().reverse();
  }, [activeAcademicYear, pastAcademicYears, meta]);

  const isPastYearArchive = selectedYear !== activeAcademicYear && selectedYear < activeAcademicYear;
  const previousYearForSelected = useMemo(
    () => getPreviousAcademicYear(selectedYear),
    [selectedYear]
  );

  // Live school counts from ARİF state (strictly real state, zero mock numbers)
  const schoolLiveStats = useMemo(() => {
    const classesObj: Record<string, string[]> = state?.classes || {};
    const activeClasses = Object.entries(classesObj).filter(
      ([cls]) => !cls.toLocaleLowerCase('tr-TR').includes('nakil')
    );
    const studentCount = activeClasses.reduce(
      (sum, [, list]) => sum + (Array.isArray(list) ? list.length : 0),
      0
    );
    const teacherCount = staffUsers.filter((u) => {
      const r = String(u?.role || '').toLocaleLowerCase('tr-TR');
      return r === 'teacher' || r === 'öğretmen' || r === 'ogretmen';
    }).length;
    const clubCount = Array.isArray(state?.socialClubs) ? state.socialClubs.length : 0;
    return {
      classCount: activeClasses.length,
      studentCount,
      teacherCount,
      clubCount,
    };
  }, [state?.classes, state?.socialClubs, staffUsers]);

  // Firestore Subscriptions (system_{schoolId})
  useEffect(() => {
    if (!activeSchoolId) return;
    const unsubMeta = subscribeOkulGelisimMeta(activeSchoolId, setMeta);
    const unsubIndicators = subscribeMultiYearIndicators(activeSchoolId, setIndicatorsDoc);
    return () => {
      unsubMeta();
      unsubIndicators();
    };
  }, [activeSchoolId]);

  useEffect(() => {
    if (!activeSchoolId || !selectedYear) return;
    setIsDirty(false);
    const unsubReport = subscribeAnnualSchoolReport(
      activeSchoolId,
      selectedYear,
      { schoolName, schoolType: defaultSchoolType },
      (incoming) => {
        setReport(incoming);
        setIsDirty(false);
      }
    );
    const unsubWork = subscribeAnnualWorkProgram(activeSchoolId, selectedYear, (docData) => {
      setWorkTasks(docData.tasks || []);
    });
    const unsubTeacherReports = subscribeTeacherAnnualReports(
      activeSchoolId,
      selectedYear,
      (docData) => {
        setTeacherReportsMap(docData.reports || {});
      }
    );
    const unsubStrategy = subscribeStrategicPlan(activeSchoolId, selectedYear, (planDoc) => {
      setStrategicItems(planDoc.items || []);
    });
    return () => {
      unsubReport();
      unsubWork();
      unsubTeacherReports();
      unsubStrategy();
    };
  }, [activeSchoolId, selectedYear, schoolName, defaultSchoolType]);

  // Multi-year window (last 3-5 chronological academic years)
  const chronologicalYears = useMemo(
    () =>
      buildChronologicalYearWindow(
        selectedYear,
        [...pastAcademicYears, ...meta.savedReportYears, ...Object.keys(indicatorsDoc.years || {})],
        5
      ),
    [selectedYear, pastAcademicYears, meta.savedReportYears, indicatorsDoc.years]
  );

  // Fetch multi-year annual reports for historical trend & recurring problem synthesis
  useEffect(() => {
    if (!activeSchoolId || chronologicalYears.length === 0) return;
    let cancelled = false;
    fetchMultiYearAnnualReports(activeSchoolId, chronologicalYears, {
      schoolName,
      schoolType: defaultSchoolType,
    }).then((res) => {
      if (!cancelled) setMultiYearReports(res);
    });
    return () => {
      cancelled = true;
    };
  }, [activeSchoolId, chronologicalYears, schoolName, defaultSchoolType]);

  const reportCompletion = useMemo(() => computeAnnualReportCompletion(report), [report]);
  const workBalance = useMemo(
    () => analyzeWorkProgramBalance({ tasks: workTasks, staffUsers, annualReport: report }),
    [workTasks, staffUsers, report]
  );
  const teacherReportsList = useMemo(
    () => Object.values(teacherReportsMap),
    [teacherReportsMap]
  );

  // Phase 2 Computed Analyses
  const mergedReportsByYear = useMemo(
    () => ({
      ...multiYearReports,
      [selectedYear]: report,
    }),
    [multiYearReports, selectedYear, report]
  );

  const multiYearAnalysis = useMemo(
    () =>
      computeMultiYearAnalysis({
        yearsOrder: chronologicalYears,
        indicatorsDoc,
        reportsByYear: mergedReportsByYear,
        currentWorkProgramTasks: workTasks,
        activeAcademicYear: selectedYear,
      }),
    [chronologicalYears, indicatorsDoc, mergedReportsByYear, workTasks, selectedYear]
  );

  const zumreAnalysis = useMemo(
    () => computeZumreNeedsAnalysis(teacherReportsList),
    [teacherReportsList]
  );

  // Collect all known student names for strict client-side PII masking before AI requests
  const knownStudentNames = useMemo(() => {
    const names = new Set<string>();
    const classesObj: Record<string, string[]> = state?.classes || {};
    Object.values(classesObj).forEach((list) => {
      if (Array.isArray(list)) {
        list.forEach((n) => {
          if (typeof n === 'string' && n.trim()) names.add(n.trim());
        });
      }
    });
    staffUsers.forEach((u) => {
      const role = String(u?.role || '').toLocaleLowerCase('tr-TR');
      if (role === 'student' || role === 'öğrenci' || role === 'ogrenci') {
        if (typeof u?.name === 'string' && u.name.trim()) names.add(u.name.trim());
      }
    });
    return Array.from(names);
  }, [state?.classes, staffUsers]);

  const institutionalContext = useMemo(
    () =>
      buildSanitizedInstitutionalContext({
        schoolName,
        schoolType: report.schoolType || defaultSchoolType,
        academicYear: selectedYear,
        schoolLiveStats,
        annualReport: report,
        multiYearAnalysis,
        zumreAnalysis,
        workProgramTasks: workTasks,
        staffUsers,
        strategicItems,
        knownStudentNames,
      }),
    [
      schoolName,
      report,
      defaultSchoolType,
      selectedYear,
      schoolLiveStats,
      multiYearAnalysis,
      zumreAnalysis,
      workTasks,
      staffUsers,
      strategicItems,
      knownStudentNames,
    ]
  );

  const aiEnabled = state?.aiEnabled !== false;

  // Handlers — Annual School Report
  const handleChangeReport = (
    updater: (prev: AnnualSchoolReportDoc) => AnnualSchoolReportDoc
  ) => {
    setReport((prev) => updater(prev));
    setIsDirty(true);
  };

  const handleSaveDraft = async () => {
    if (isPastYearArchive) {
      notify('Geçmiş dönem raporları sürüm korumalıdır ve değiştirilemez.', 'error');
      return;
    }
    setIsSavingReport(true);
    try {
      const saved = await saveAnnualSchoolReport(
        activeSchoolId,
        { ...report, status: report.status === 'approved' ? 'approved' : 'draft' },
        {
          actorName,
          summaryNote: 'Taslak kaydedildi',
          createSnapshot: true,
          incrementVersion: false,
        }
      );
      setReport(saved);
      setIsDirty(false);
      notify('Yıllık Okul Raporu taslağı Firestore\'a kaydedildi.', 'success');
    } catch (err) {
      console.error(err);
      notify('Taslak kaydedilirken bir hata oluştu.', 'error');
    } finally {
      setIsSavingReport(false);
    }
  };

  const handleSubmitForApproval = async () => {
    if (isPastYearArchive) return;
    const issues = validateAnnualSchoolReport(report);
    const blockingErrors = issues.filter((i) => i.severity === 'error');
    if (blockingErrors.length > 0) {
      setValidationIssues(issues);
      setValidationOpen(true);
      notify(
        `Onaya göndermeden önce ${blockingErrors.length} kritik hatayı (eksik alan veya geçersiz 0 girişi) düzeltiniz.`,
        'error'
      );
      return;
    }

    setIsSavingReport(true);
    try {
      const now = new Date().toISOString();
      const saved = await saveAnnualSchoolReport(
        activeSchoolId,
        {
          ...report,
          status: 'pending_approval',
          submittedAt: now,
          submittedBy: actorName,
        },
        {
          actorName,
          summaryNote: 'Yönetici onayına gönderildi',
          createSnapshot: true,
          incrementVersion: false,
        }
      );
      setReport(saved);
      setIsDirty(false);
      notify('Yıllık Okul Raporu yönetici onayına gönderildi.', 'success');
    } catch (err) {
      console.error(err);
      notify('Rapor onaya gönderilirken hata oluştu.', 'error');
    } finally {
      setIsSavingReport(false);
    }
  };

  const handleApproveReport = async () => {
    if (!isAdmin || isPastYearArchive) return;
    const issues = validateAnnualSchoolReport(report);
    const blockingErrors = issues.filter((i) => i.severity === 'error');
    if (blockingErrors.length > 0) {
      setValidationIssues(issues);
      setValidationOpen(true);
      notify(
        `Onaylamadan önce ${blockingErrors.length} kritik hatayı gideriniz.`,
        'error'
      );
      return;
    }

    setIsSavingReport(true);
    try {
      const now = new Date().toISOString();
      const saved = await saveAnnualSchoolReport(
        activeSchoolId,
        {
          ...report,
          status: 'approved',
          approvedAt: now,
          approvedBy: actorName,
          approvalNote: '',
        },
        {
          actorName,
          summaryNote: `Resmi olarak onaylandı ve sürüm koruma altına alındı (v${report.version})`,
          createSnapshot: true,
          incrementVersion: false,
        }
      );
      setReport(saved);
      setIsDirty(false);
      notify('Yıllık Okul Raporu onaylandı ve sürüm koruması etkinleştirildi.', 'success');
    } catch (err) {
      console.error(err);
      notify('Rapor onaylanırken hata oluştu.', 'error');
    } finally {
      setIsSavingReport(false);
    }
  };

  const handleRequestRevision = async () => {
    if (!isAdmin || isPastYearArchive) return;
    setIsSavingReport(true);
    try {
      const saved = await saveAnnualSchoolReport(
        activeSchoolId,
        {
          ...report,
          status: 'revision_requested',
          approvalNote: 'İdare tarafından revizyon istendi; ilgili başlıkları gözden geçiriniz.',
        },
        {
          actorName,
          summaryNote: 'Revizyon istendi',
          createSnapshot: true,
          incrementVersion: false,
        }
      );
      setReport(saved);
      setIsDirty(false);
      notify('Rapor revizyon durumuna alındı.', 'info');
    } catch (err) {
      console.error(err);
      notify('Revizyon kaydı sırasında hata oluştu.', 'error');
    } finally {
      setIsSavingReport(false);
    }
  };

  const handleOpenNewRevision = async () => {
    if (!isAdmin || isPastYearArchive) return;
    setIsSavingReport(true);
    try {
      const saved = await saveAnnualSchoolReport(
        activeSchoolId,
        {
          ...report,
          status: 'draft',
          lockedForArchive: false,
        },
        {
          actorName,
          summaryNote: `Onaylı v${report.version} korunarak v${report.version + 1} revizyonu açıldı`,
          createSnapshot: true,
          incrementVersion: true,
        }
      );
      setReport(saved);
      setIsDirty(false);
      notify(
        `Önceki onaylı sürüm korundu; yeni v${saved.version} taslak revizyonu açıldı.`,
        'success'
      );
    } catch (err) {
      console.error(err);
      notify('Yeni revizyon açılırken hata oluştu.', 'error');
    } finally {
      setIsSavingReport(false);
    }
  };

  const handleFetchPreviousYear = async () => {
    if (!previousYearForSelected || isPastYearArchive) return;
    setIsFetchingPrevYear(true);
    try {
      const prevReport = await fetchAnnualSchoolReportOnce(
        activeSchoolId,
        previousYearForSelected,
        { schoolName, schoolType: defaultSchoolType }
      );
      if (!prevReport) {
        notify(
          `${previousYearForSelected} eğitim-öğretim yılına ait kayıtlı Yıllık Okul Raporu bulunamadı.`,
          'info'
        );
        return;
      }
      const { updatedReport, importedCount } = mergePreviousYearIntoReport(report, prevReport);
      if (importedCount === 0) {
        notify(
          `${previousYearForSelected} yılı verileri zaten mevcut rapora aktarılmış veya boş.`,
          'info'
        );
        return;
      }
      setReport(updatedReport);
      setIsDirty(true);
      notify(
        `${previousYearForSelected} yılı raporundan ${importedCount} karşılaştırma verisi getirildi (eski yıl arşivi korundu).`,
        'success'
      );
    } catch (err) {
      console.error(err);
      notify('Önceki yıl verileri getirilirken hata oluştu.', 'error');
    } finally {
      setIsFetchingPrevYear(false);
    }
  };

  const handleRunValidationAudit = () => {
    const issues = validateAnnualSchoolReport(report);
    setValidationIssues(issues);
    setValidationOpen(true);
  };

  const handleDownloadAnnualPdf = async () => {
    setIsExportingPdf(true);
    try {
      await downloadAnnualReportPdf(report);
      notify('Yıllık Okul Raporu PDF dosyası indirildi.', 'success');
    } catch (err) {
      console.error(err);
      notify('PDF oluşturulurken bir hata oluştu.', 'error');
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Handlers — Work Program
  const handleSaveWorkTasks = async (nextTasks: WorkProgramTask[]) => {
    if (isPastYearArchive) {
      notify('Geçmiş dönem çalışma programı salt-okunurdur.', 'error');
      return;
    }
    setIsSavingWork(true);
    try {
      await saveAnnualWorkProgram(activeSchoolId, selectedYear, nextTasks, actorName);
      setWorkTasks(nextTasks);
      notify('Yıllık Çalışma Programı güncellendi.', 'success');
    } catch (err) {
      console.error(err);
      notify('Çalışma programı kaydedilirken hata oluştu.', 'error');
    } finally {
      setIsSavingWork(false);
    }
  };

  // Handlers — Teacher / Zümre Reports
  const handleSaveTeacherReport = async (nextReport: TeacherAnnualReport) => {
    if (isPastYearArchive) {
      notify('Geçmiş dönem raporları salt-okunurdur.', 'error');
      return;
    }
    setIsSavingTeacherReport(true);
    try {
      await saveTeacherAnnualReport(activeSchoolId, selectedYear, nextReport, actorName);
      notify(
        nextReport.status === 'submitted'
          ? 'Öğretmen/Zümre raporunuz yönetime gönderildi.'
          : 'Rapor taslağınız kaydedildi.',
        'success'
      );
    } catch (err) {
      console.error(err);
      notify('Öğretmen raporu kaydedilirken hata oluştu.', 'error');
    } finally {
      setIsSavingTeacherReport(false);
    }
  };

  const handleReviewTeacherReport = async (
    target: TeacherAnnualReport,
    decision: 'approved' | 'revision_requested',
    note: string
  ) => {
    if (!isAdmin || isPastYearArchive) return;
    setIsSavingTeacherReport(true);
    try {
      const now = new Date().toISOString();
      await saveTeacherAnnualReport(
        activeSchoolId,
        selectedYear,
        {
          ...target,
          status: decision,
          adminReviewNote: note.trim(),
          reviewedAt: now,
          reviewedBy: actorName,
        },
        actorName
      );
      notify(
        decision === 'approved'
          ? `${target.teacherName} raporu onaylandı.`
          : `${target.teacherName} için revizyon talebi kaydedildi.`,
        'success'
      );
    } catch (err) {
      console.error(err);
      notify('İnceleme sonucu kaydedilirken hata oluştu.', 'error');
    } finally {
      setIsSavingTeacherReport(false);
    }
  };

  // Handlers — Phase 2 Multi-Year Indicators & Strategic Planning
  const handleSaveIndicators = async (
    nextYears: Record<string, Record<MultiYearIndicatorKey, YearlyIndicatorMetric>>
  ) => {
    if (!isAdmin) return;
    setIsSavingIndicators(true);
    try {
      await saveMultiYearIndicators(activeSchoolId, nextYears, actorName);
      notify('Çok yıllık 7 ana gösterge verileri Firestore\'a kaydedildi.', 'success');
    } catch (err) {
      console.error(err);
      notify('Gösterge verileri kaydedilirken hata oluştu.', 'error');
    } finally {
      setIsSavingIndicators(false);
    }
  };

  const handleSaveStrategicItems = async (nextItems: StrategicActionPlanItem[]) => {
    if (!isAdmin || isPastYearArchive) {
      notify('Geçmiş dönem stratejik planı salt-okunurdur.', 'error');
      return;
    }
    setIsSavingStrategy(true);
    try {
      await saveStrategicPlan(activeSchoolId, selectedYear, nextItems, actorName);
      setStrategicItems(nextItems);
      notify('Stratejik eylem planı güncellendi.', 'success');
    } catch (err) {
      console.error(err);
      notify('Stratejik eylem planı kaydedilirken hata oluştu.', 'error');
    } finally {
      setIsSavingStrategy(false);
    }
  };

  const handleRouteToStrategyWithPreset = (preset: StrategyDraftPreset) => {
    setPendingStrategyPreset(preset);
    setWorkspaceTab('strategic_planning');
  };

  return (
    <div className="space-y-6 pb-12 max-w-[1440px] mx-auto">
      {/* Executive Header Strip */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 md:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
              <Building2 size={15} />
              <span>ARİF · Okul Gelişim Yönetimi — Kurumsal Hafıza, Analiz ve Strateji Merkezi</span>
            </div>
            <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
              {schoolName} — Kurumsal Hafıza ve Okul Gelişim Yönetimi
            </h1>
            <p className="text-xs text-slate-500 max-w-3xl">
              Yıllık Okul Raporu, Çalışma Programı ve Öğretmen/Zümre raporlarını çok yıllık 7 ana
              gösterge analizi, zümre ihtiyaç haritası, stratejik eylem planları ve anonimleştirilmiş
              ARİF Gelişim Asistanı ile tek merkezden yönetin.
            </p>
          </div>

          {/* Academic Year Selector */}
          <div className="flex items-center gap-2">
            <label
              htmlFor="okul-gelisim-year"
              className="text-xs font-semibold text-slate-600 whitespace-nowrap"
            >
              Eğitim-Öğretim Yılı:
            </label>
            <div className="relative">
              <select
                id="okul-gelisim-year"
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:bg-white focus:border-blue-500 tabular-nums cursor-pointer"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y} {y === activeAcademicYear ? '(Aktif)' : '(Arşiv)'}
                  </option>
                ))}
              </select>
            </div>
            {isPastYearArchive && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 whitespace-nowrap">
                <Lock size={13} /> Sürüm Korumalı
              </span>
            )}
          </div>
        </div>

        {/* Flat Single-Elevation KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-slate-100">
          <div className="rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3">
            <div className="text-[11px] font-medium text-slate-500">Yıllık Rapor Hazırlık</div>
            <div className="text-xl font-bold text-slate-900 mt-0.5 tabular-nums">
              %{reportCompletion.percent}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
              {reportCompletion.resolvedFields}/{reportCompletion.totalFields} alan · v{report.version}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3">
            <div className="text-[11px] font-medium text-slate-500">Yerel Gelişim Hedefleri</div>
            <div className="text-xl font-bold text-slate-900 mt-0.5 tabular-nums">
              {report.localGoals.length} / 5
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Önerilen odak: 3–5 hedef
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3">
            <div className="text-[11px] font-medium text-slate-500">Çalışma Programı Görevleri</div>
            <div className="text-xl font-bold text-slate-900 mt-0.5 tabular-nums">
              {workBalance.completedTasks} / {workBalance.totalTasks}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
              Ort. {workBalance.meanTasksPerTeacher} görev / öğretmen
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3">
            <div className="text-[11px] font-medium text-slate-500">Öğretmen / Zümre Raporları</div>
            <div className="text-xl font-bold text-slate-900 mt-0.5 tabular-nums">
              {teacherReportsList.filter((r) => r.status === 'submitted' || r.status === 'approved').length}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
              {teacherReportsList.filter((r) => r.status === 'approved').length} onaylı ·{' '}
              {teacherReportsList.length} toplam kayıt
            </div>
          </div>
        </div>

        {/* Workspace Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => setWorkspaceTab('annual_report')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              workspaceTab === 'annual_report'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText size={14} />
            1. Yıllık Rapor
          </button>

          <button
            type="button"
            onClick={() => setWorkspaceTab('work_program')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              workspaceTab === 'work_program'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CalendarRange size={14} />
            2. Çalışma Programı
          </button>

          <button
            type="button"
            onClick={() => setWorkspaceTab('teacher_reports')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              workspaceTab === 'teacher_reports'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users size={14} />
            3. Öğretmen / Zümre
          </button>

          <button
            type="button"
            onClick={() => setWorkspaceTab('multi_year_dashboard')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              workspaceTab === 'multi_year_dashboard'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <LineChart size={14} />
            4. Okul Gelişim Panosu
          </button>

          <button
            type="button"
            onClick={() => setWorkspaceTab('zumre_needs')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              workspaceTab === 'zumre_needs'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers size={14} />
            5. Zümre &amp; İhtiyaç Analizi
          </button>

          <button
            type="button"
            onClick={() => setWorkspaceTab('strategic_planning')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              workspaceTab === 'strategic_planning'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Compass size={14} />
            6. Stratejik Planlama ({strategicItems.length})
          </button>

          <button
            type="button"
            onClick={() => setWorkspaceTab('arif_assistant')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              workspaceTab === 'arif_assistant'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Bot size={14} />
            7. ARİF Gelişim Asistanı
          </button>
        </div>
      </div>

      {/* Active Workspace Tab */}
      {workspaceTab === 'annual_report' && (
        <AnnualReportTab
          report={report}
          isDirty={isDirty}
          isSaving={isSavingReport}
          isExportingPdf={isExportingPdf}
          isFetchingPrevYear={isFetchingPrevYear}
          isPastYearArchive={isPastYearArchive}
          isAdmin={isAdmin}
          previousAcademicYear={previousYearForSelected}
          schoolLiveStats={schoolLiveStats}
          teacherReports={teacherReportsList}
          onChangeReport={handleChangeReport}
          onSaveDraft={handleSaveDraft}
          onSubmitForApproval={handleSubmitForApproval}
          onApproveReport={handleApproveReport}
          onRequestRevision={handleRequestRevision}
          onOpenNewRevision={handleOpenNewRevision}
          onFetchPreviousYear={handleFetchPreviousYear}
          onOpenGuide={() => setGuideOpen(true)}
          onRunValidationAudit={handleRunValidationAudit}
          onOpenVersionHistory={() => setHistoryOpen(true)}
          onDownloadWord={(blank) => downloadAnnualReportWord(report, { blankTemplate: blank })}
          onDownloadExcel={(blank) => downloadAnnualReportExcel(report, { blankTemplate: blank })}
          onDownloadPdf={handleDownloadAnnualPdf}
          onToast={notify}
          activeSectionJump={sectionJumpTarget}
          onConsumedSectionJump={() => setSectionJumpTarget(null)}
        />
      )}

      {workspaceTab === 'work_program' && (
        <WorkProgramTab
          academicYear={selectedYear}
          schoolName={schoolName}
          tasks={workTasks}
          staffUsers={staffUsers}
          currentUser={currentUser}
          isAdmin={isAdmin}
          isPastYearArchive={isPastYearArchive}
          isSaving={isSavingWork}
          annualReport={report}
          onSaveTasks={handleSaveWorkTasks}
          onDownloadExcel={() => downloadWorkProgramExcel(selectedYear, schoolName, workTasks)}
          onToast={notify}
        />
      )}

      {workspaceTab === 'teacher_reports' && (
        <TeacherReportsTab
          academicYear={selectedYear}
          schoolName={schoolName}
          currentUser={currentUser}
          isAdmin={isAdmin}
          isPastYearArchive={isPastYearArchive}
          isSaving={isSavingTeacherReport}
          reportsMap={teacherReportsMap}
          onSaveReport={handleSaveTeacherReport}
          onReviewReport={handleReviewTeacherReport}
          onDownloadWord={(rep, blank) =>
            downloadTeacherReportWord(rep, schoolName, { blankTemplate: blank })
          }
          onDownloadExcel={(rep, blank) =>
            downloadTeacherReportExcel(rep, schoolName, { blankTemplate: blank })
          }
          onDownloadPdf={async (rep) => {
            try {
              await downloadTeacherReportPdf(rep, schoolName);
              notify('Öğretmen/Zümre raporu PDF olarak indirildi.', 'success');
            } catch (err) {
              console.error(err);
              notify('PDF oluşturulurken hata oluştu.', 'error');
            }
          }}
          onToast={notify}
        />
      )}

      {workspaceTab === 'multi_year_dashboard' && (
        <MultiYearDashboardTab
          analysis={multiYearAnalysis}
          indicatorsDoc={indicatorsDoc}
          isAdmin={isAdmin}
          isSaving={isSavingIndicators}
          onSaveIndicators={handleSaveIndicators}
          onCreateStrategyFromProblem={(preset) =>
            handleRouteToStrategyWithPreset({
              ...preset,
              source: 'from_report',
            })
          }
        />
      )}

      {workspaceTab === 'zumre_needs' && (
        <ZumreNeedsTab
          academicYear={selectedYear}
          analysis={zumreAnalysis}
          isAdmin={isAdmin}
          onCreateStrategyFromNeed={(preset) =>
            handleRouteToStrategyWithPreset({
              ...preset,
              relatedSectionId: 'sec_3_ogretmen_zumre',
              source: 'from_report',
            })
          }
        />
      )}

      {workspaceTab === 'strategic_planning' && (
        <StrategicPlanningTab
          academicYear={selectedYear}
          schoolName={schoolName}
          items={strategicItems}
          annualReport={report}
          multiYearAnalysis={multiYearAnalysis}
          actorName={actorName}
          isAdmin={isAdmin}
          isPastYearArchive={isPastYearArchive}
          isSaving={isSavingStrategy}
          onSaveItems={handleSaveStrategicItems}
          onDownloadExcel={() =>
            downloadStrategicPlanExcel(selectedYear, schoolName, strategicItems)
          }
          onToast={notify}
          pendingPreset={pendingStrategyPreset}
          onConsumedPreset={() => setPendingStrategyPreset(null)}
        />
      )}

      {workspaceTab === 'arif_assistant' && (
        <ArifDevelopmentAssistantTab
          schoolName={schoolName}
          schoolType={report.schoolType || defaultSchoolType}
          academicYear={selectedYear}
          aiEnabled={aiEnabled}
          institutionalContext={institutionalContext}
          knownStudentNames={knownStudentNames}
          recurringProblems={multiYearAnalysis.recurringProblems}
          isAdmin={isAdmin}
          onConvertDecisionToStrategy={handleRouteToStrategyWithPreset}
          onToast={notify}
        />
      )}

      {/* Modals */}
      <FillingGuideModal isOpen={guideOpen} onClose={() => setGuideOpen(false)} />
      <ValidationAuditModal
        isOpen={validationOpen}
        onClose={() => setValidationOpen(false)}
        issues={validationIssues}
        onJumpToSection={(secId) => {
          setWorkspaceTab('annual_report');
          setSectionJumpTarget(secId);
        }}
      />
      <VersionHistoryModal
        isOpen={historyOpen}
        onClose={() => setHistoryOpen(false)}
        academicYear={selectedYear}
        currentVersion={report.version}
        history={report.versionHistory}
      />
    </div>
  );
};
