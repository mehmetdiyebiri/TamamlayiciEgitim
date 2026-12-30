import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  HeartHandshake,
  History,
  Lock,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserCheck
} from 'lucide-react';
import {
  CompetencyObservationRecord,
  MAX_ACTIVE_YASAM_GOALS,
  OBSERVATION_STATUS_META,
  ObservationStatusId,
  STUDENT_DAILY_STATUS_META,
  YASAM_CATEGORIES,
  YASAM_COMPETENCIES,
  YasamActiveGoal,
  YasamCategoryId,
  YasamCompetencyDef,
  YasamStudentRecord,
  addDaysIsoDate,
  canRoleEvaluateYasamCategory,
  formatShortTrDate,
  generateMicroGoalFromObservation,
  getLast7DaysList,
  getTodayIsoDate,
  getYasamCategoryEvaluatorRole,
  getYasamEvaluatorRoleLabel,
  getYasamGoalSourceLabel,
  getYasamGoalSourceRole,
  isCompetencyPekistirildi,
  isReviewReminderDue
} from '../../data/yasamBecerileriData';
import {
  createEmptyYasamStudentRecord,
  findYasamStudentRecord,
  getYasamStudentDocId,
  loadLocalYasamMap,
  saveParentGuidanceYasamData,
  subscribeSchoolYasamRecords
} from '../../utils/yasamBecerileriService';
import { findStudentRecord, resolveStudentUserFromList } from '../../utils/studentIdentity';
import { isClassInAdvisorScope } from '../../utils/accessControl';
import {
  resolveActiveYasamCategories,
  resolveActiveYasamCompetencies,
  resolveAllYasamCompetenciesWithOverrides
} from '../../utils/arifModuleSettingsService';

interface YasamBecerileriTeacherPanelProps {
  state: any;
  actions: any;
}

type TeacherWorkspaceTab = 'yol_haritasi' | 'gozlem';

interface CardDraft {
  status: ObservationStatusId;
  date: string;
  parentNote: string;
  studentView: string;
}

export const YasamBecerileriTeacherPanel: React.FC<YasamBecerileriTeacherPanelProps> = ({
  state,
  actions
}) => {
  const activeSchoolId: string = state?.activeSchoolId || 'default';
  const currentUser = state?.currentUser || {};
  const recorderName: string = currentUser.name || currentUser.username || 'Rehberlik / Veli';

  // School-customized Yaşam Becerileri settings (safe fallback to built-in defaults)
  const ybSettings = state?.arifModuleSettings?.yasamBecerileri;
  const activeCategories = useMemo(() => resolveActiveYasamCategories(ybSettings), [ybSettings]);
  const activeCompetencies = useMemo(() => resolveActiveYasamCompetencies(ybSettings), [ybSettings]);
  const allCompetencies = useMemo(
    () => resolveAllYasamCompetenciesWithOverrides(ybSettings),
    [ybSettings]
  );
  const maxActiveGoals = ybSettings?.maxActiveGoals ?? MAX_ACTIVE_YASAM_GOALS;
  const reviewReminderDays = ybSettings?.reviewReminderDays ?? 7;

  const classesMap: Record<string, string[]> = useMemo(() => {
    if (
      state?.viewingAcademicYear &&
      state?.viewingAcademicYear !== state?.activeAcademicYear &&
      state?.academicArchives?.[state.viewingAcademicYear]?.classes
    ) {
      return state.academicArchives[state.viewingAcademicYear].classes || {};
    }
    return state?.classes || {};
  }, [state?.classes, state?.viewingAcademicYear, state?.activeAcademicYear, state?.academicArchives]);

  const orderedClassNames = useMemo(() => {
    const keys = Object.keys(classesMap).filter((k) => Array.isArray(classesMap[k]));
    const order: string[] = Array.isArray(state?.classOrder) ? state.classOrder : [];
    return [...keys].sort((a, b) => {
      const ia = order.indexOf(a);
      const ib = order.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b, 'tr-TR');
    });
  }, [classesMap, state?.classOrder]);

  const [selectedClass, setSelectedClass] = useState<string>(() => {
    if (state?.selectedClass && classesMap[state.selectedClass]) return state.selectedClass;
    return orderedClassNames[0] || '';
  });

  const studentsInClass = useMemo(() => {
    if (!selectedClass) return [];
    return [...(classesMap[selectedClass] || [])].sort((a, b) => a.localeCompare(b, 'tr-TR'));
  }, [classesMap, selectedClass]);

  const [selectedStudent, setSelectedStudent] = useState<string>(() => {
    if (state?.selectedStudent && studentsInClass.includes(state.selectedStudent)) {
      return state.selectedStudent;
    }
    return studentsInClass[0] || '';
  });

  useEffect(() => {
    if (!selectedClass && orderedClassNames.length > 0) {
      setSelectedClass(orderedClassNames[0]);
    }
  }, [orderedClassNames, selectedClass]);

  useEffect(() => {
    if (selectedStudent && studentsInClass.includes(selectedStudent)) return;
    setSelectedStudent(studentsInClass[0] || '');
  }, [studentsInClass, selectedStudent]);

  const [workspaceTab, setWorkspaceTab] = useState<TeacherWorkspaceTab>('yol_haritasi');
  const [activeCategoryId, setActiveCategoryId] = useState<YasamCategoryId>('iletisim_sosyal');
  const [recordsMap, setRecordsMap] = useState<Record<string, YasamStudentRecord>>(() =>
    loadLocalYasamMap(activeSchoolId)
  );
  const [cardDrafts, setCardDrafts] = useState<Record<string, CardDraft>>({});
  const [approvalNotes, setApprovalNotes] = useState<Record<string, string>>({});
  const [reviewingGoalId, setReviewingGoalId] = useState<string | null>(null);
  const [reviewStatusDraft, setReviewStatusDraft] = useState<ObservationStatusId>('bagimsiz');
  const [reviewNoteDraft, setReviewNoteDraft] = useState<string>('');
  const [openHistoryId, setOpenHistoryId] = useState<string | null>(null);

  // Determine whether current staff user is the assigned Class Advisor (Şube Rehber Öğretmeni) for `selectedClass`
  const selectedClassAdvisorName = useMemo(() => {
    if (!selectedClass || !state?.classAdvisors) return '';
    const direct = state.classAdvisors[selectedClass];
    if (direct) return String(direct).trim();
    const normSel = selectedClass.replace(/[\s_-]/g, '').toLocaleLowerCase('tr-TR');
    for (const [k, v] of Object.entries(state.classAdvisors)) {
      if (k.replace(/[\s_-]/g, '').toLocaleLowerCase('tr-TR') === normSel && v) {
        return String(v).trim();
      }
    }
    return '';
  }, [selectedClass, state?.classAdvisors]);

  const isSelectedClassAdvisor = useMemo(() => {
    if (!selectedClass) return false;
    const advisorClasses: string[] = Array.isArray(state?.userAccess?.advisorClasses)
      ? state.userAccess.advisorClasses
      : [];
    if (advisorClasses.length > 0 && isClassInAdvisorScope(selectedClass, advisorClasses)) {
      return true;
    }
    if (selectedClassAdvisorName) {
      const advLow = selectedClassAdvisorName.toLocaleLowerCase('tr-TR');
      const candidates = [currentUser?.name, currentUser?.username, currentUser?.id]
        .map((v) => String(v || '').trim().toLocaleLowerCase('tr-TR'))
        .filter(Boolean);
      if (candidates.includes(advLow)) return true;
    }
    return false;
  }, [selectedClass, state?.userAccess?.advisorClasses, selectedClassAdvisorName, currentUser]);

  const isSchoolAdmin = useMemo(() => {
    if (state?.userAccess?.isAdmin) return true;
    const role = String(currentUser?.role || '').toLocaleLowerCase('tr-TR');
    return role === 'admin' || role === 'yönetici' || role === 'superadmin';
  }, [state?.userAccess?.isAdmin, currentUser?.role]);

  // Only the assigned Şube Rehber Öğretmeni (or school admin) can edit the 3 advisor categories.
  // The 2 parent categories (aile_hayatim, kisisel_bakim) are ALWAYS read-only on staff screens.
  const canEditAdvisorCategories = isSelectedClassAdvisor || isSchoolAdmin;

  useEffect(() => {
    if (activeCategories.length > 0 && !activeCategories.some((c) => c.id === activeCategoryId)) {
      const firstAdvisor = activeCategories.find((c) => getYasamCategoryEvaluatorRole(c.id) === 'advisor');
      setActiveCategoryId(firstAdvisor ? firstAdvisor.id : activeCategories[0].id);
    }
  }, [activeCategories, activeCategoryId]);

  useEffect(() => {
    setRecordsMap(loadLocalYasamMap(activeSchoolId));
    const unsub = subscribeSchoolYasamRecords(activeSchoolId, (remote) => {
      setRecordsMap(remote);
    });
    return () => unsub();
  }, [activeSchoolId]);

  // Reset local drafts when switching student
  useEffect(() => {
    setCardDrafts({});
    setApprovalNotes({});
    setReviewingGoalId(null);
    setOpenHistoryId(null);
  }, [selectedStudent]);

  const activeStudentIdentity = useMemo(() => {
    if (!selectedStudent) return { studentId: '', existingDocKey: undefined as string | undefined };
    const usersList = Array.isArray(state?.users) ? state.users : [];
    const { studentId } = resolveStudentUserFromList(usersList, {
      studentName: selectedStudent,
      className: selectedClass
    });
    const hit = findStudentRecord(recordsMap, {
      studentId,
      studentName: selectedStudent,
      className: selectedClass
    });
    return {
      studentId: studentId || hit?.record?.studentId || '',
      existingDocKey: hit?.key
    };
  }, [selectedStudent, selectedClass, state?.users, recordsMap]);

  const activeRecord: YasamStudentRecord = useMemo(() => {
    if (!selectedStudent) return createEmptyYasamStudentRecord('Öğrenci', selectedClass);
    const found = findYasamStudentRecord(
      recordsMap,
      selectedStudent,
      activeStudentIdentity.studentId || undefined,
      selectedClass
    );
    return found || createEmptyYasamStudentRecord(selectedStudent, selectedClass, activeStudentIdentity.studentId || undefined);
  }, [recordsMap, selectedStudent, selectedClass, activeStudentIdentity.studentId]);

  const todayIso = getTodayIsoDate();
  const last7Days = useMemo(() => getLast7DaysList(), []);

  const pekistirildiIds = useMemo(() => {
    const ids = new Set<string>();
    Object.values(activeRecord.observations || {}).forEach((obs) => {
      if (isCompetencyPekistirildi(obs)) ids.add(obs.competencyId);
    });
    return ids;
  }, [activeRecord.observations]);

  const dueReminderCount = useMemo(
    () => activeRecord.activeGoals.filter((g) => isReviewReminderDue(g.reviewReminderDate, todayIso)).length,
    [activeRecord.activeGoals, todayIso]
  );

  const observedCount = useMemo(
    () => Object.keys(activeRecord.observations || {}).length,
    [activeRecord.observations]
  );

  const commitStudentData = async (
    nextObservations: Record<string, CompetencyObservationRecord>,
    nextActiveGoals: YasamActiveGoal[],
    nextCompletedGoals: YasamActiveGoal[]
  ): Promise<boolean> => {
    if (!selectedStudent) return false;
    const resolvedId = activeStudentIdentity.studentId || undefined;
    const docId =
      activeStudentIdentity.existingDocKey ||
      getYasamStudentDocId(selectedStudent, resolvedId, selectedClass);

    setRecordsMap((prev) => ({
      ...prev,
      [docId]: {
        ...(prev[docId] || createEmptyYasamStudentRecord(selectedStudent, selectedClass, resolvedId)),
        studentId: resolvedId || prev[docId]?.studentId || '',
        studentName: selectedStudent,
        className: selectedClass,
        observations: nextObservations,
        activeGoals: nextActiveGoals,
        completedGoals: nextCompletedGoals,
        updatedAt: new Date().toISOString()
      }
    }));

    const ok = await saveParentGuidanceYasamData(activeSchoolId, {
      studentName: selectedStudent,
      className: selectedClass,
      studentId: resolvedId,
      existingDocKey: activeStudentIdentity.existingDocKey,
      observations: nextObservations,
      activeGoals: nextActiveGoals,
      completedGoals: nextCompletedGoals,
      maxActiveGoals,
      editorRole: 'advisor',
      customCompetencies: ybSettings?.customCompetencies
    });
    if (!ok) {
      actions?.showToast?.('Firestore kaydı sırasında bağlantı sorunu oluştu.', 'error');
    }
    return ok;
  };

  const getDraftForCompetency = (compId: string): CardDraft => {
    if (cardDrafts[compId]) return cardDrafts[compId];
    const existing = activeRecord.observations?.[compId];
    return {
      status: existing?.currentStatus || 'gozlemlemedim',
      date: existing?.observationDate || todayIso,
      parentNote: existing?.parentNote || '',
      studentView: existing?.studentView || ''
    };
  };

  const updateDraft = (compId: string, patch: Partial<CardDraft>) => {
    setCardDrafts((prev) => ({
      ...prev,
      [compId]: {
        ...getDraftForCompetency(compId),
        ...patch
      }
    }));
  };

  const handleSaveObservation = async (comp: YasamCompetencyDef, silentToast?: boolean) => {
    if (!canRoleEvaluateYasamCategory('advisor', comp.categoryId)) {
      actions?.showToast?.('Bu kategori veli tarafından değerlendirilir (salt-okunur).', 'info');
      return activeRecord.observations || {};
    }
    if (!canEditAdvisorCategories) {
      actions?.showToast?.(
        'Bu kategoriler yalnızca bu şubenin Şube Rehber Öğretmeni tarafından değerlendirilebilir.',
        'warning'
      );
      return activeRecord.observations || {};
    }
    const draft = getDraftForCompetency(comp.id);
    const prevObs = activeRecord.observations?.[comp.id];
    const nowIso = new Date().toISOString();

    const newEntry = {
      id: `obs_${Date.now()}`,
      date: draft.date || todayIso,
      status: draft.status,
      parentNote: draft.parentNote.trim(),
      studentView: draft.studentView.trim(),
      recordedBy: recorderName,
      recordedByRole: 'advisor' as const,
      recordedAt: nowIso
    };

    const nextHistory = [...(prevObs?.history || []), newEntry].slice(-20);
    const nextObs: CompetencyObservationRecord = {
      competencyId: comp.id,
      currentStatus: draft.status,
      observationDate: draft.date || todayIso,
      parentNote: draft.parentNote.trim(),
      studentView: draft.studentView.trim(),
      history: nextHistory,
      updatedAt: nowIso
    };

    const nextObservations = {
      ...(activeRecord.observations || {}),
      [comp.id]: nextObs
    };

    const ok = await commitStudentData(
      nextObservations,
      activeRecord.activeGoals,
      activeRecord.completedGoals
    );
    if (ok && !silentToast) {
      const earnedBadge = isCompetencyPekistirildi(nextObs);
      actions?.showToast?.(
        earnedBadge
          ? `"${comp.title}" gözlemi kaydedildi — son 2 gözlemde bağımsız uygulama ile Pekiştirildi!`
          : `"${comp.title}" gözlemi kaydedildi.`,
        'success'
      );
    }
    return nextObservations;
  };

  const handleConvertToGoal = async (comp: YasamCompetencyDef) => {
    if (!canRoleEvaluateYasamCategory('advisor', comp.categoryId)) {
      actions?.showToast?.('Bu kategori yalnızca veli tarafından göreve dönüştürülebilir.', 'info');
      return;
    }
    if (!canEditAdvisorCategories) {
      actions?.showToast?.(
        'Yalnızca bu şubenin Şube Rehber Öğretmeni görev oluşturabilir.',
        'warning'
      );
      return;
    }
    const alreadyActive = activeRecord.activeGoals.some((g) => g.competencyId === comp.id);
    if (alreadyActive) {
      actions?.showToast?.('Bu yeterlilik zaten aktif hedefler listesinde yer alıyor.', 'info');
      setWorkspaceTab('yol_haritasi');
      return;
    }

    if (activeRecord.activeGoals.length >= maxActiveGoals) {
      actions?.showToast?.(
        `Aynı anda en fazla ${maxActiveGoals} aktif hedef seçilebilir. Yeni görev eklemek için mevcut aktif hedeflerden birini tamamlayın veya kaldırın.`,
        'warning'
      );
      return;
    }

    const draft = getDraftForCompetency(comp.id);
    const nextObservations = await handleSaveObservation(comp, true);
    const newGoal = generateMicroGoalFromObservation(
      comp,
      draft.status,
      draft.date || todayIso,
      draft.parentNote,
      reviewReminderDays
    );

    const nextActive = [...activeRecord.activeGoals, newGoal];
    const ok = await commitStudentData(nextObservations, nextActive, activeRecord.completedGoals);
    if (ok) {
      actions?.showToast?.(
        `"${comp.title}" için ${newGoal.recommendationLabel} oluşturuldu (${reviewReminderDays} gün sonra yeniden gözlem hatırlatmalı).`,
        'success'
      );
      setWorkspaceTab('yol_haritasi');
    }
  };

  const handleApproveGoal = async (goal: YasamActiveGoal) => {
    if (getYasamGoalSourceRole(goal) !== 'advisor' || !canEditAdvisorCategories) {
      actions?.showToast?.('Bu görev yalnızca veli tarafından onaylanabilir.', 'info');
      return;
    }
    const note = (approvalNotes[goal.id] ?? goal.parentApprovalNote ?? '').trim();
    const nextActive = activeRecord.activeGoals.map((g) =>
      g.id === goal.id
        ? {
            ...g,
            parentApprovedAt: new Date().toISOString(),
            parentApprovalNote: note || 'Bu haftaki çaban ve düzenli uygulaman için teşekkürler.'
          }
        : g
    );
    const ok = await commitStudentData(activeRecord.observations, nextActive, activeRecord.completedGoals);
    if (ok) {
      actions?.showToast?.('Şube Rehber Öğretmeni onayı öğrencinin ekranına yansıtıldı.', 'success');
    }
  };

  const handleSubmitWeeklyReEvaluation = async (goal: YasamActiveGoal, markCompleted: boolean) => {
    if (getYasamGoalSourceRole(goal) !== 'advisor' || !canEditAdvisorCategories) {
      actions?.showToast?.('Veli kategorisindeki hedefler yalnızca veli tarafından güncellenebilir.', 'info');
      return;
    }
    const comp = allCompetencies.find((c) => c.id === goal.competencyId);
    const nowIso = new Date().toISOString();
    const prevObs = activeRecord.observations?.[goal.competencyId];

    const newHistoryEntry = {
      id: `re_obs_${Date.now()}`,
      date: todayIso,
      status: reviewStatusDraft,
      parentNote: reviewNoteDraft.trim(),
      recordedBy: recorderName,
      recordedByRole: 'advisor' as const,
      recordedAt: nowIso
    };

    const nextObs: CompetencyObservationRecord = {
      competencyId: goal.competencyId,
      currentStatus: reviewStatusDraft,
      observationDate: todayIso,
      parentNote: reviewNoteDraft.trim() || prevObs?.parentNote || '',
      studentView: prevObs?.studentView || '',
      history: [...(prevObs?.history || []), newHistoryEntry].slice(-20),
      updatedAt: nowIso
    };

    const nextObservations = {
      ...(activeRecord.observations || {}),
      [goal.competencyId]: nextObs
    };

    let nextActive = activeRecord.activeGoals;
    let nextCompleted = activeRecord.completedGoals;

    if (markCompleted) {
      nextActive = activeRecord.activeGoals.filter((g) => g.id !== goal.id);
      nextCompleted = [
        { ...goal, status: 'completed' as const, completedAt: nowIso, parentApprovalNote: reviewNoteDraft.trim() || goal.parentApprovalNote },
        ...activeRecord.completedGoals
      ].slice(0, 40);
    } else if (comp) {
      // Refresh goal with updated status & next 7-day re-observation date
      const refreshed = generateMicroGoalFromObservation(
        comp,
        reviewStatusDraft,
        todayIso,
        reviewNoteDraft,
        reviewReminderDays
      );
      nextActive = activeRecord.activeGoals.map((g) =>
        g.id === goal.id
          ? {
              ...g,
              sourceStatus: reviewStatusDraft,
              recommendationType: refreshed.recommendationType,
              recommendationLabel: refreshed.recommendationLabel,
              taskTitle: refreshed.taskTitle,
              steps: refreshed.steps,
              reviewReminderDate: addDaysIsoDate(todayIso, reviewReminderDays),
              parentApprovedAt: nowIso,
              parentApprovalNote: reviewNoteDraft.trim() || g.parentApprovalNote
            }
          : g
      );
    }

    const ok = await commitStudentData(nextObservations, nextActive, nextCompleted);
    if (ok) {
      setReviewingGoalId(null);
      setReviewNoteDraft('');
      const earned = isCompetencyPekistirildi(nextObs);
      actions?.showToast?.(
        earned
          ? `Haftalık yeniden değerlendirme kaydedildi — "${goal.competencyTitle}" Pekiştirildi!`
          : markCompleted
          ? `"${goal.competencyTitle}" hedefi tamamlananlara taşındı.`
          : `Haftalık yeniden değerlendirme kaydedildi ve sonraki ${reviewReminderDays} günlük takip yenilendi.`,
        'success'
      );
    }
  };

  const handleRemoveActiveGoal = async (goal: YasamActiveGoal) => {
    if (getYasamGoalSourceRole(goal) !== 'advisor' || !canEditAdvisorCategories) {
      actions?.showToast?.('Veli tarafından atanan hedefler öğretmen ekranından kaldırılamaz.', 'info');
      return;
    }
    const nextActive = activeRecord.activeGoals.filter((g) => g.id !== goal.id);
    const ok = await commitStudentData(activeRecord.observations, nextActive, activeRecord.completedGoals);
    if (ok) {
      actions?.showToast?.('Aktif hedef listeden kaldırıldı.', 'info');
    }
  };

  const visibleCompetencies = useMemo(
    () => activeCompetencies.filter((c) => c.categoryId === activeCategoryId),
    [activeCompetencies, activeCategoryId]
  );

  const activeCategoryMeta = useMemo(
    () => activeCategories.find((c) => c.id === activeCategoryId) || activeCategories[0] || YASAM_CATEGORIES[0],
    [activeCategories, activeCategoryId]
  );

  return (
    <div className="max-w-[1500px] mx-auto px-4 sm:px-6 py-5 space-y-6 animate-in fade-in duration-300">
      {/* Main Header Card */}
      <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-2xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-blue-700">
              <HeartHandshake size={16} />
              <span>ARİF · MEB Ortaokul Yaşam Becerileri (5–8. Sınıf) Aile Destek Modülü</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-gray-900">
              Yaşam Becerileri Gözlem &amp; Yol Haritası
            </h1>
            <p className="text-sm text-gray-500 max-w-3xl">
              5 kategori ve 28 yeterlilik üzerinden öğrencinin günlük yaşam becerilerini yargılamadan gözlemleyin, en fazla 3 aktif 5–15 dakikalık mikro görev oluşturup haftalık gelişimini destekleyin.
            </p>
          </div>

          <div className="inline-flex items-center p-1 bg-slate-100 rounded-xl shrink-0 self-start lg:self-center">
            <button
              type="button"
              onClick={() => setWorkspaceTab('yol_haritasi')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                workspaceTab === 'yol_haritasi'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <ClipboardList size={14} />
              <span>Aktif Yol Haritası ({activeRecord.activeGoals.length}/3)</span>
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceTab('gozlem')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                workspaceTab === 'gozlem'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Sparkles size={14} />
              <span>28 Yeterlilik Gözlemi</span>
            </button>
          </div>
        </div>

        {/* Class & Student Selector + Non-Scoring Qualitative Status Strip */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pt-4 border-t border-gray-100">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label className="text-xs font-bold text-gray-500">Şube:</label>
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-xs font-bold text-gray-900 outline-none focus:border-blue-500 cursor-pointer"
              >
                {orderedClassNames.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls.replace('_', '')}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-xs font-bold text-gray-500">Öğrenci:</label>
              <select
                value={selectedStudent}
                onChange={(e) => setSelectedStudent(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-xs font-bold text-gray-900 outline-none focus:border-blue-500 cursor-pointer min-w-[200px]"
              >
                {studentsInClass.length === 0 ? (
                  <option value="">Bu şubede öğrenci yok</option>
                ) : (
                  studentsInClass.map((stu) => (
                    <option key={stu} value={stu}>
                      {stu}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          {/* Strictly Qualitative Metadata — No Percentages, No Rankings, No Diagnoses */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-gray-600 tabular-nums">
            <span>
              Aktif Hedef:{' '}
              <strong className="text-blue-700">
                {activeRecord.activeGoals.length} / {maxActiveGoals}
              </strong>
            </span>
            <span aria-hidden="true" className="text-gray-300">·</span>
            <span>
              Pekiştirildi:{' '}
              <strong className="text-emerald-700">{pekistirildiIds.size} beceri</strong>
            </span>
            <span aria-hidden="true" className="text-gray-300">·</span>
            <span>
              Gözlem Kaydı: <strong className="text-gray-900">{observedCount} / {activeCompetencies.length}</strong>
            </span>
            {dueReminderCount > 0 && (
              <>
                <span aria-hidden="true" className="text-gray-300">·</span>
                <span className="text-amber-700 font-bold">
                  {dueReminderCount} yeniden gözlem zamanı geldi
                </span>
              </>
            )}
          </div>
        </div>

        {/* Pedagogical Role-Split & Non-Scoring Principle Reminder */}
        <div className="rounded-2xl bg-slate-50 border border-gray-200/80 px-4 py-3 text-xs text-gray-600 flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong className="text-gray-900">Değerlendirme Yetki Ayrımı:</strong>{' '}
            <strong>İletişim ve Sosyal Beceriler</strong>, <strong>Yaratıcılık ve Girişimcilik</strong> ve{' '}
            <strong>Sürdürülebilir Yaşam</strong> kategorileri yalnızca{' '}
            <strong className="text-indigo-700">Şube Rehber Öğretmeni</strong> tarafından değerlendirilir.{' '}
            <strong>Aile Hayatım</strong> ve <strong>Kişisel Bakım ve Hijyen</strong> kategorileri ise{' '}
            <strong className="text-teal-700">Veli Değerlendirmesi</strong> olarak salt-okunur görüntülenir.
          </span>
          {!canEditAdvisorCategories ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 font-bold">
              <Lock size={12} />
              Salt Okunur {selectedClassAdvisorName ? `(Şube Rehber Öğrt.: ${selectedClassAdvisorName})` : '(Şube Rehber Öğretmeni Yetkisi Gerekli)'}
            </span>
          ) : isSchoolAdmin && !isSelectedClassAdvisor && selectedClassAdvisorName ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 font-bold">
              Şube Rehber Öğrt.: {selectedClassAdvisorName}
            </span>
          ) : null}
        </div>
      </div>

      {/* TAB 1: ACTIVE ROADMAP + LIVE STUDENT DAILY CHECK-INS + APPROVAL & WEEKLY RE-EVALUATION */}
      {workspaceTab === 'yol_haritasi' && (
        <div className="space-y-6">
          {activeRecord.activeGoals.length === 0 ? (
            <div className="bg-white rounded-3xl border border-gray-200 p-10 text-center space-y-4 shadow-2xs">
              <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 border border-blue-200 flex items-center justify-center mx-auto">
                <ClipboardList size={26} />
              </div>
              <div className="space-y-1.5 max-w-lg mx-auto">
                <h2 className="text-lg font-extrabold text-gray-900">
                  {selectedStudent || 'Öğrenci'} için henüz aktif hedef seçilmedi
                </h2>
                <p className="text-sm text-gray-500">
                  Yeterlilik Gözlemi sekmesine geçip gözlem durumunu işaretleyin ve en fazla {maxActiveGoals} beceriyi “Göreve Dönüştür” ile öğrencinin günlük mikro görev listesine ekleyin.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWorkspaceTab('gozlem')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer transition-colors"
              >
                <Plus size={15} />
                <span>{activeCompetencies.length} Yeterlilik Gözlemine Geç</span>
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {activeRecord.activeGoals.map((goal, idx) => {
                const catMeta = YASAM_CATEGORIES.find((c) => c.id === goal.categoryId);
                const statusMeta = OBSERVATION_STATUS_META[goal.sourceStatus];
                const isDue = isReviewReminderDue(goal.reviewReminderDate, todayIso);
                const goalCheckIns = activeRecord.studentCheckIns?.[goal.id] || {};
                const recentFeedbackEntries = Object.values(goalCheckIns)
                  .filter((c) => c.feedback && c.feedback.trim().length > 0)
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .slice(0, 3);
                const isPekistirildi = pekistirildiIds.has(goal.competencyId);
                const isReviewing = reviewingGoalId === goal.id;
                const goalSourceRole = getYasamGoalSourceRole(goal);
                const goalSourceLabel = getYasamGoalSourceLabel(goal);
                const canManageGoal = goalSourceRole === 'advisor' && canEditAdvisorCategories;

                return (
                  <div
                    key={goal.id}
                    className="bg-white rounded-3xl border border-gray-200 p-6 shadow-2xs space-y-5"
                  >
                    {/* Goal Header */}
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-4 border-b border-gray-100">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-gray-500">
                          <span className="text-blue-700">Aktif Hedef {idx + 1}/{maxActiveGoals}</span>
                          <span>·</span>
                          <span>{catMeta?.title}</span>
                          <span>·</span>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-extrabold ${
                              goalSourceRole === 'parent'
                                ? 'bg-teal-50 text-teal-800 border-teal-200'
                                : 'bg-indigo-50 text-indigo-800 border-indigo-200'
                            }`}
                          >
                            {goalSourceLabel}
                          </span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock size={12} />
                            {goal.durationMinutes}
                          </span>
                          {isPekistirildi && (
                            <>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-extrabold">
                                <CheckCircle2 size={12} />
                                Pekiştirildi
                              </span>
                            </>
                          )}
                        </div>
                        <h3 className="text-lg font-black text-gray-900">{goal.taskTitle}</h3>
                        <div className="text-xs text-gray-600">
                          Gözlem Kaynağı: <strong className="text-gray-800">{statusMeta.label}</strong> →{' '}
                          <span className="font-bold text-blue-700">{goal.recommendationLabel}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold tabular-nums ${
                            isDue
                              ? 'bg-amber-50 text-amber-900 border-amber-300'
                              : 'bg-slate-50 text-gray-700 border-gray-200'
                          }`}
                        >
                          <Calendar size={13} />
                          <span>
                            {isDue ? 'Yeniden Gözlem Zamanı!' : `Yeniden Gözlem: ${formatShortTrDate(goal.reviewReminderDate)}`}
                          </span>
                        </span>

                        {canManageGoal && (
                          <button
                            type="button"
                            onClick={() => handleRemoveActiveGoal(goal)}
                            title="Aktif hedeften kaldır"
                            className="p-2 rounded-xl bg-gray-100 hover:bg-rose-50 hover:text-rose-700 text-gray-500 transition-colors cursor-pointer"
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Mandatory Safety & Adult Supervision Notice */}
                    {goal.safetyNote && (
                      <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 flex items-start gap-3">
                        <ShieldAlert size={18} className="text-amber-700 shrink-0 mt-0.5" />
                        <p className="text-xs font-semibold text-amber-950 leading-relaxed">
                          {goal.safetyNote}
                        </p>
                      </div>
                    )}

                    {/* Micro Steps & Live Student 7-Day Check-In Grid */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                      {/* Left: Micro Steps */}
                      <div className="lg:col-span-5 rounded-2xl bg-slate-50 border border-gray-200/80 p-4 space-y-2.5">
                        <div className="text-xs font-extrabold text-gray-900">
                          Günlük Mikro Görev Adımları ({goal.durationMinutes})
                        </div>
                        <ul className="space-y-2 text-xs text-gray-700">
                          {goal.steps.map((step, sIdx) => (
                            <li key={sIdx} className="flex items-start gap-2 leading-relaxed">
                              <span className="w-5 h-5 rounded-md bg-white border border-gray-200 text-blue-700 font-extrabold text-[11px] flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                                {sIdx + 1}
                              </span>
                              <span>{step}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* Right: Live Student Daily Check-Ins */}
                      <div className="lg:col-span-7 rounded-2xl border border-gray-200 p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-xs font-extrabold text-gray-900 flex items-center gap-1.5">
                            <UserCheck size={14} className="text-blue-600" />
                            <span>Öğrencinin Son 7 Günlük İşaretlemeleri (Canlı)</span>
                          </div>
                          <span className="text-[11px] font-semibold text-gray-500">
                            Otomatik Senkron
                          </span>
                        </div>

                        <div className="grid grid-cols-7 gap-2">
                          {last7Days.map((day) => {
                            const entry = goalCheckIns[day.dateStr];
                            const meta = entry ? STUDENT_DAILY_STATUS_META[entry.status] : null;
                            return (
                              <div
                                key={day.dateStr}
                                title={entry?.feedback ? `${day.dateStr}: ${entry.feedback}` : day.dateStr}
                                className={`rounded-xl border p-2 text-center space-y-1 ${
                                  meta ? meta.badgeClass : 'bg-gray-50/70 border-gray-200 text-gray-400'
                                }`}
                              >
                                <div className="text-[10px] font-bold">
                                  {day.dayShort} {day.dayNum}
                                </div>
                                <div className="text-[10px] font-extrabold truncate">
                                  {meta ? meta.shortLabel : '—'}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {recentFeedbackEntries.length > 0 ? (
                          <div className="space-y-1.5 pt-2 border-t border-gray-100">
                            <div className="text-[11px] font-bold text-gray-500">
                              Öğrencinin Geri Bildirimleri:
                            </div>
                            {recentFeedbackEntries.map((fb) => (
                              <div
                                key={fb.date}
                                className="text-xs text-gray-700 bg-slate-50 rounded-xl px-3 py-2 flex items-start justify-between gap-2"
                              >
                                <span>“{fb.feedback}”</span>
                                <span className="text-[10px] font-semibold text-gray-400 shrink-0 tabular-nums">
                                  {formatShortTrDate(fb.date)}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="text-xs text-gray-500 pt-1">
                            Öğrenci henüz bu hedef için yazılı geri bildirim eklemedi.
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Veli / Şube Rehber Öğretmeni Approval + Weekly Re-Evaluation Footer */}
                    <div className="pt-4 border-t border-gray-100 space-y-4">
                      {canManageGoal ? (
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                          <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                            <input
                              type="text"
                              value={approvalNotes[goal.id] ?? goal.parentApprovalNote ?? ''}
                              onChange={(e) =>
                                setApprovalNotes((prev) => ({ ...prev, [goal.id]: e.target.value }))
                              }
                              placeholder="Destekleyici Şube Rehber Öğretmeni onay notu yazın..."
                              className="flex-1 px-3.5 py-2 rounded-xl border border-gray-200 text-xs font-medium text-gray-800 outline-none focus:border-blue-500"
                            />
                            <button
                              type="button"
                              onClick={() => handleApproveGoal(goal)}
                              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <CheckCircle2 size={14} />
                              <span>{goal.parentApprovedAt ? 'Onayı Güncelle' : 'Rehber Öğretmen Onayı Ver'}</span>
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              if (isReviewing) {
                                setReviewingGoalId(null);
                              } else {
                                setReviewingGoalId(goal.id);
                                setReviewStatusDraft(
                                  activeRecord.observations?.[goal.competencyId]?.currentStatus || 'bagimsiz'
                                );
                                setReviewNoteDraft('');
                              }
                            }}
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-800 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <RefreshCw size={14} />
                            <span>Haftalık Yeniden Değerlendir</span>
                          </button>
                        </div>
                      ) : (
                        <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1.5 font-bold">
                            <Lock size={13} className="text-slate-400" />
                            {goalSourceRole === 'parent'
                              ? 'Veli tarafından atanan görev (salt-okunur takip)'
                              : 'Yalnızca şubenin Şube Rehber Öğretmeni düzenleyebilir'}
                          </span>
                          {goal.parentApprovalNote && (
                            <span className="font-medium text-emerald-800">
                              Onay Notu: “{goal.parentApprovalNote}”
                            </span>
                          )}
                        </div>
                      )}

                      {isReviewing && (
                        <div className="rounded-2xl bg-blue-50/60 border border-blue-200 p-4 space-y-3">
                          <div className="text-xs font-extrabold text-blue-950">
                            7 Günlük Yeniden Gözlem Kaydı — {goal.competencyTitle}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {(Object.keys(OBSERVATION_STATUS_META) as ObservationStatusId[]).map((stId) => {
                              const stMeta = OBSERVATION_STATUS_META[stId];
                              const isPicked = reviewStatusDraft === stId;
                              return (
                                <button
                                  key={stId}
                                  type="button"
                                  onClick={() => setReviewStatusDraft(stId)}
                                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                                    isPicked
                                      ? stMeta.activeBtnClass
                                      : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                                  }`}
                                >
                                  {stMeta.label}
                                </button>
                              );
                            })}
                          </div>
                          <input
                            type="text"
                            value={reviewNoteDraft}
                            onChange={(e) => setReviewNoteDraft(e.target.value)}
                            placeholder="Yeniden gözlem notu (isteğe bağlı)..."
                            className="w-full px-3.5 py-2 rounded-xl border border-blue-200 bg-white text-xs font-medium text-gray-800 outline-none focus:border-blue-500"
                          />
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setReviewingGoalId(null)}
                              className="px-3.5 py-2 rounded-xl bg-white border border-gray-200 text-xs font-bold text-gray-600 cursor-pointer"
                            >
                              Vazgeç
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSubmitWeeklyReEvaluation(goal, false)}
                              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                            >
                              Kaydet ve 7 Gün Uzat
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSubmitWeeklyReEvaluation(goal, true)}
                              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                            >
                              Kaydet ve Hedefi Tamamla
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Pekiştirildi & Completed Milestones */}
          {(pekistirildiIds.size > 0 || activeRecord.completedGoals.length > 0) && (
            <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-2xs space-y-4">
              <h3 className="text-base font-extrabold text-gray-900">
                Pekiştirilen Beceriler &amp; Tamamlanan Hedefler
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl bg-emerald-50/60 border border-emerald-200 p-4 space-y-2.5">
                  <div className="text-xs font-extrabold text-emerald-900">
                    Pekiştirildi (Son 2 Gözlemde Bağımsız)
                  </div>
                  {pekistirildiIds.size === 0 ? (
                    <p className="text-xs text-emerald-800/80">
                      Henüz son 2 gözlemde üst üste “Bağımsız yapıyor” kaydı oluşmadı.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {Array.from(pekistirildiIds).map((cid) => {
                        const c = allCompetencies.find((x) => x.id === cid);
                        return (
                          <span
                            key={cid}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white border border-emerald-300 text-xs font-bold text-emerald-900"
                          >
                            <CheckCircle2 size={13} className="text-emerald-600" />
                            {c?.title || cid}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl bg-slate-50 border border-gray-200 p-4 space-y-2.5">
                  <div className="text-xs font-extrabold text-gray-900">
                    Tamamlanan Yol Haritası Hedefleri ({activeRecord.completedGoals.length})
                  </div>
                  {activeRecord.completedGoals.length === 0 ? (
                    <p className="text-xs text-gray-500">Henüz tamamlanan hedef kaydı bulunmuyor.</p>
                  ) : (
                    <div className="space-y-1.5 max-h-36 overflow-y-auto">
                      {activeRecord.completedGoals.slice(0, 8).map((cg) => (
                        <div key={cg.id} className="text-xs text-gray-700 flex items-center justify-between gap-2">
                          <span className="font-bold truncate">{cg.competencyTitle}</span>
                          <span className="text-[11px] text-gray-400 shrink-0 tabular-nums">
                            {cg.completedAt ? formatShortTrDate(cg.completedAt.split('T')[0]) : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CATEGORIES & COMPETENCIES OBSERVATION CARDS */}
      {workspaceTab === 'gozlem' && (
        <div className="space-y-5">
          {/* Active Category Tabs */}
          <div className="bg-white rounded-2xl border border-gray-200 p-3 shadow-2xs flex items-center gap-1.5 overflow-x-auto">
            {activeCategories.map((cat) => {
              const isActive = cat.id === activeCategoryId;
              const catRole = getYasamCategoryEvaluatorRole(cat.id);
              const isParentCategory = catRole === 'parent';
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategoryId(cat.id)}
                  className={`px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-2 ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-gray-50 text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${isActive ? 'bg-white' : cat.dotClass}`} />
                  <span>{cat.shortTitle}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold inline-flex items-center gap-1 ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : isParentCategory
                        ? 'bg-teal-50 text-teal-800 border border-teal-200'
                        : 'bg-indigo-50 text-indigo-800 border border-indigo-200'
                    }`}
                  >
                    {isParentCategory && <Lock size={9} />}
                    {isParentCategory ? 'Veli' : 'Rehber Öğrt.'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active Category Summary Banner */}
          {(() => {
            const activeRole = getYasamCategoryEvaluatorRole(activeCategoryMeta.id);
            const isParentCategory = activeRole === 'parent';
            const isEditableNow = !isParentCategory && canEditAdvisorCategories;
            return (
              <div className={`rounded-2xl border px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${activeCategoryMeta.accentBg} ${activeCategoryMeta.accentBorder}`}>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className={`text-base font-black ${activeCategoryMeta.accentText}`}>
                      {activeCategoryMeta.title}
                    </h2>
                    <span
                      className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-extrabold inline-flex items-center gap-1 ${
                        isParentCategory
                          ? 'bg-white/80 text-teal-800 border-teal-200'
                          : 'bg-white/80 text-indigo-800 border-indigo-200'
                      }`}
                    >
                      {!isEditableNow && <Lock size={11} />}
                      {getYasamEvaluatorRoleLabel(activeRole)}
                      {isParentCategory ? ' (Salt Okunur)' : !canEditAdvisorCategories ? ' (Salt Okunur)' : ''}
                    </span>
                  </div>
                  <p className="text-xs text-gray-700">
                    {isParentCategory
                      ? 'Bu kategori veli ekranından değerlendirilir; burada öğrencinin ev gözlemi sonuçlarını salt-okunur inceleyebilirsiniz.'
                      : !canEditAdvisorCategories
                      ? `Bu kategori yalnızca şubenin Şube Rehber Öğretmeni${selectedClassAdvisorName ? ` (${selectedClassAdvisorName})` : ''} tarafından değerlendirilebilir.`
                      : activeCategoryMeta.description}
                  </p>
                </div>
                <div className="text-xs font-bold text-gray-700 shrink-0 tabular-nums">
                  Aktif Hedef Kontenjanı: <strong>{activeRecord.activeGoals.length} / {maxActiveGoals}</strong>
                </div>
              </div>
            );
          })()}

          {/* Competency Cards Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {visibleCompetencies.map((comp) => {
              const draft = getDraftForCompetency(comp.id);
              const savedObs = activeRecord.observations?.[comp.id];
              const isPekistirildi = pekistirildiIds.has(comp.id);
              const isAlreadyActiveGoal = activeRecord.activeGoals.some((g) => g.competencyId === comp.id);
              const statusMeta = OBSERVATION_STATUS_META[draft.status];
              const savedStatusMeta = savedObs?.currentStatus
                ? OBSERVATION_STATUS_META[savedObs.currentStatus]
                : null;
              const historyCount = savedObs?.history?.length || 0;
              const isHistoryOpen = openHistoryId === comp.id;
              const compRole = getYasamCategoryEvaluatorRole(comp.categoryId);
              const isParentCategory = compRole === 'parent';
              const isEditableCard = !isParentCategory && canEditAdvisorCategories;

              return (
                <div
                  key={comp.id}
                  className={`rounded-3xl border border-gray-200 p-6 shadow-2xs space-y-4 flex flex-col justify-between ${
                    isEditableCard ? 'bg-white' : 'bg-slate-50/70'
                  }`}
                >
                  <div className="space-y-4">
                    {/* Card Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-gray-500 tabular-nums">
                          <span>Yeterlilik #{comp.orderNo}</span>
                          <span>·</span>
                          <span>{comp.durationMinutes}</span>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border font-extrabold ${
                              isParentCategory
                                ? 'bg-teal-50 text-teal-800 border-teal-200'
                                : 'bg-indigo-50 text-indigo-800 border-indigo-200'
                            }`}
                          >
                            {!isEditableCard && <Lock size={10} />}
                            {isParentCategory ? 'Veli Değerlendirmesi' : 'Şube Rehber Öğretmeni'}
                          </span>
                          {isPekistirildi && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-extrabold">
                              <CheckCircle2 size={11} />
                              Pekiştirildi
                            </span>
                          )}
                          {isAlreadyActiveGoal && (
                            <span className="px-2 py-0.5 rounded-lg bg-blue-50 text-blue-800 border border-blue-200 font-extrabold">
                              Aktif Hedefte
                            </span>
                          )}
                        </div>
                        <h3 className="text-base font-extrabold text-gray-900">{comp.title}</h3>
                        <p className="text-xs text-gray-600 leading-relaxed">{comp.summary}</p>
                      </div>

                      {historyCount > 0 && (
                        <button
                          type="button"
                          onClick={() => setOpenHistoryId(isHistoryOpen ? null : comp.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-gray-100 border border-gray-200 text-[11px] font-bold text-gray-600 cursor-pointer shrink-0 tabular-nums"
                        >
                          <History size={12} />
                          <span>{historyCount}</span>
                        </button>
                      )}
                    </div>

                    {/* Mandatory Safety Note when applicable */}
                    {comp.safetyNote && (
                      <div className="rounded-2xl bg-amber-50/90 border border-amber-300 px-3.5 py-2.5 flex items-start gap-2.5">
                        <AlertTriangle size={15} className="text-amber-700 shrink-0 mt-0.5" />
                        <p className="text-[11px] font-semibold text-amber-950 leading-relaxed">
                          {comp.safetyNote}
                        </p>
                      </div>
                    )}

                    {isEditableCard ? (
                      <>
                        {/* 5 Observation Status Options */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-[11px] font-bold text-gray-600">
                            <span>Gözlem Durumu</span>
                            <span className="text-gray-400 font-medium">“Gözlemlemedim” eksiklik sayılmaz</span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {(Object.keys(OBSERVATION_STATUS_META) as ObservationStatusId[]).map((stId) => {
                              const meta = OBSERVATION_STATUS_META[stId];
                              const isPicked = draft.status === stId;
                              return (
                                <button
                                  key={stId}
                                  type="button"
                                  onClick={() => updateDraft(comp.id, { status: stId })}
                                  className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold transition-all cursor-pointer ${
                                    isPicked
                                      ? meta.activeBtnClass
                                      : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                                  }`}
                                >
                                  {meta.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Automatic Task Recommendation Preview */}
                        <div className="rounded-2xl bg-slate-50 border border-gray-200/80 px-3.5 py-2.5 text-xs text-gray-700">
                          <strong className="text-gray-900">Otomatik Öneri ({statusMeta.recommendationLabel}):</strong>{' '}
                          {statusMeta.recommendationSummary}
                        </div>

                        {/* Observation Date + Optional Note & Student View */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div>
                            <label className="text-[11px] font-bold text-gray-600 block mb-1">
                              Gözlem Tarihi
                            </label>
                            <input
                              type="date"
                              value={draft.date}
                              onChange={(e) => updateDraft(comp.id, { date: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-800 outline-none focus:border-blue-500 tabular-nums"
                            />
                          </div>

                          <div>
                            <label className="text-[11px] font-bold text-gray-600 block mb-1">
                              Şube Rehber Öğrt. Notu
                            </label>
                            <input
                              type="text"
                              value={draft.parentNote}
                              onChange={(e) => updateDraft(comp.id, { parentNote: e.target.value })}
                              placeholder="İsteğe bağlı gözlem notu"
                              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs font-medium text-gray-800 outline-none focus:border-blue-500"
                            />
                          </div>

                          <div>
                            <label className="text-[11px] font-bold text-gray-600 block mb-1">
                              Öğrenci Görüşü
                            </label>
                            <input
                              type="text"
                              value={draft.studentView}
                              onChange={(e) => updateDraft(comp.id, { studentView: e.target.value })}
                              placeholder="Öğrenci ne düşünüyor?"
                              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs font-medium text-gray-800 outline-none focus:border-blue-500"
                            />
                          </div>
                        </div>
                      </>
                    ) : (
                      /* Read-Only View for Parent Categories or Non-Advisor Teachers */
                      <div className="rounded-2xl bg-white border border-gray-200/90 p-4 space-y-2.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-gray-600">
                            {isParentCategory ? 'Velinin Ev Gözlemi:' : 'Şube Rehber Öğretmeni Gözlemi:'}
                          </span>
                          {savedStatusMeta ? (
                            <span className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-extrabold ${savedStatusMeta.badgeClass}`}>
                              {savedStatusMeta.label}
                            </span>
                          ) : (
                            <span className="text-gray-400 font-semibold italic">
                              {isParentCategory
                                ? 'Henüz veli tarafından değerlendirilmedi'
                                : 'Henüz Şube Rehber Öğretmeni tarafından değerlendirilmedi'}
                            </span>
                          )}
                        </div>
                        {savedObs?.observationDate && (
                          <div className="text-[11px] font-semibold text-gray-500 tabular-nums">
                            Gözlem Tarihi: <strong className="text-gray-700">{formatShortTrDate(savedObs.observationDate)}</strong>
                          </div>
                        )}
                        {savedObs?.parentNote && (
                          <div className="text-xs text-gray-700 bg-slate-50 rounded-xl px-3 py-2">
                            <strong className="text-gray-800">Not:</strong> {savedObs.parentNote}
                          </div>
                        )}
                        {savedObs?.studentView && (
                          <div className="text-xs text-gray-700 bg-slate-50 rounded-xl px-3 py-2">
                            <strong className="text-gray-800">Öğrenci Görüşü:</strong> {savedObs.studentView}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Collapsible Observation History */}
                    {isHistoryOpen && savedObs && savedObs.history.length > 0 && (
                      <div className="rounded-2xl bg-slate-50 border border-gray-200 p-3 space-y-1.5">
                        <div className="text-[11px] font-extrabold text-gray-700">
                          Gözlem Geçmişi (Son {savedObs.history.length} kayıt)
                        </div>
                        {savedObs.history.slice(-5).reverse().map((h) => (
                          <div key={h.id} className="flex items-center justify-between gap-2 text-[11px] text-gray-600">
                            <span className="font-bold text-gray-800">
                              {OBSERVATION_STATUS_META[h.status]?.label}
                            </span>
                            <span className="truncate flex-1 text-gray-500">
                              {h.parentNote ? `— ${h.parentNote}` : ''}
                            </span>
                            <span className="tabular-nums text-gray-400 shrink-0">
                              {formatShortTrDate(h.date)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Card Footer Buttons (Editable only for Class Advisor on advisor categories) */}
                  {isEditableCard && (
                    <div className="pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleSaveObservation(comp)}
                        className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold transition-colors cursor-pointer"
                      >
                        Gözlemi Kaydet
                      </button>

                      <button
                        type="button"
                        onClick={() => handleConvertToGoal(comp)}
                        disabled={isAlreadyActiveGoal || activeRecord.activeGoals.length >= maxActiveGoals}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        <Plus size={14} />
                        <span>
                          {isAlreadyActiveGoal
                            ? 'Aktif Hedefte'
                            : activeRecord.activeGoals.length >= maxActiveGoals
                            ? `${maxActiveGoals} Hedef Dolu`
                            : 'Göreve Dönüştür'}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
