import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpDown,
  Award,
  BookMarked,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  Compass,
  FileText,
  GraduationCap,
  HeartHandshake,
  Loader2,
  Lock,
  LogOut,
  Megaphone,
  Minus,
  Pin,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  UserCheck,
  XCircle
} from 'lucide-react';
import { collection, doc, getDoc, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { formatClassLabel, isSameStudent, normStudentIdentityStr } from '../lib/utils';
import { ParentReportCardModal } from './ui/ParentReportCardModal';
import {
  CompetencyObservationRecord,
  MAX_ACTIVE_YASAM_GOALS,
  OBSERVATION_STATUS_META,
  ObservationStatusId,
  STUDENT_DAILY_STATUS_META,
  YASAM_CATEGORIES,
  YASAM_COMPETENCIES,
  YasamCategoryId,
  YasamStudentRecord,
  canRoleEvaluateYasamCategory,
  formatShortTrDate,
  generateMicroGoalFromObservation,
  getLast7DaysList,
  getTodayIsoDate,
  getYasamCategoryEvaluatorRole,
  getYasamEvaluatorRoleLabel,
  getYasamGoalSourceLabel,
  getYasamGoalSourceRole,
  isCompetencyPekistirildi
} from '../data/yasamBecerileriData';
import {
  createEmptyYasamStudentRecord,
  saveParentGuidanceYasamData,
  subscribeStudentYasamRecord
} from '../utils/yasamBecerileriService';
import {
  TALEBE_SCALE_META,
  TalebeScaleScore,
  TalebeStudentRecord,
  calculateTalebeMetrics,
  formatTrScore,
  resolveTalebeDimensions
} from '../data/talebeProfiliData';
import {
  createEmptyTalebeRecord,
  saveParentTalebeObservation,
  subscribeStudentTalebeRecord
} from '../utils/talebeProfiliService';
import {
  resolveActiveYasamCategories,
  resolveActiveYasamCompetencies
} from '../utils/arifModuleSettingsService';
import {
  RahleCourseConfig,
  createDefaultRahleCourseConfig,
  subscribeRahleCourseConfig
} from '../utils/rahleCourseConfigService';
import { calculateHafizlikStats } from '../utils/rahleData';
import type { RahleStudentProfile } from '../types/rahle';
import {
  buildParentHomeworkData,
  type ParentHomeworkStudentRef
} from '../utils/parentHomeworkView';
import {
  fetchSingleStudentPusulaData,
  isStudentEnrolledInRahle,
  type ParentPusulaReportData
} from '../utils/parentPusulaLoader';

type ParentTabId = 'karne' | 'pusula' | 'yasam' | 'talebe' | 'duyuru';
type HomeworkFilterId = 'all' | 'completed' | 'in_progress' | 'not_done' | 'kelime' | 'pdf' | 'gk';

interface ParentPortalPanelProps {
  state: any;
  actions: any;
}

const OBSERVATION_ORDER: ObservationStatusId[] = [
  'bagimsiz',
  'hatirlatmayla',
  'birlikte',
  'henuz_yapamiyor',
  'gozlemlemedim'
];

const getRahleStudentDocId = (studentName: string): string => {
  const norm = normStudentIdentityStr(studentName);
  if (norm) return norm;
  return (
    String(studentName || 'ogrenci')
      .trim()
      .toLocaleLowerCase('tr-TR')
      .replace(/[^a-z0-9ğüşıöç]+/gi, '_')
      .replace(/^_+|_+$/g, '') || 'ogrenci'
  );
};

const stripStudentNo = (raw: string): string => {
  const s = String(raw || '').trim();
  const m = s.match(/^(\d+)\s*[-–.]\s*(.+)$/);
  return m ? m[2].trim() : s;
};

const normalizeClassToken = (cls: unknown): string =>
  String(cls || '')
    .replace(/[\s_-]/g, '')
    .toUpperCase();

export const ParentPortalPanel: React.FC<ParentPortalPanelProps> = ({ state, actions }) => {
  const currentUser = state?.currentUser || {};
  const activeSchoolId: string = state?.activeSchoolId || currentUser?.schoolId || 'default';
  const currentSchool = useMemo(
    () =>
      state?.currentSchool ||
      (Array.isArray(state?.schools)
        ? state.schools.find((s: any) => s.id === activeSchoolId)
        : null),
    [state?.currentSchool, state?.schools, activeSchoolId]
  );

  // Strictly locked child identity derived exclusively from the authenticated parent user record
  const linkedStudentId: string = String(currentUser?.linkedStudentId || '').trim();
  const linkedStudentName: string = String(currentUser?.linkedStudentName || '').trim();
  const linkedClass: string = String(currentUser?.linkedClass || '').trim();
  const parentDisplayName: string = String(currentUser?.name || 'Öğrenci Velisi').trim();

  const [activeTab, setActiveTab] = useState<ParentTabId>('karne');
  const [hwSortOrder, setHwSortOrder] = useState<'desc' | 'asc'>('desc');
  const [hwFilter, setHwFilter] = useState<HomeworkFilterId>('all');

  // --- Pusula & Child Portfolio state ---
  const [pusulaData, setPusulaData] = useState<ParentPusulaReportData | null>(null);
  const [pusulaLoading, setPusulaLoading] = useState(false);
  const [pusulaSortOrder, setPusulaSortOrder] = useState<'desc' | 'asc'>('desc');
  const [expandedExamId, setExpandedExamId] = useState<string | null>(null);
  const [childPortfolioData, setChildPortfolioData] = useState<any | null>(null);

  const activeProjects: string[] = useMemo(() => {
    if (Array.isArray(currentSchool?.activeProjects) && currentSchool.activeProjects.length > 0) {
      return currentSchool.activeProjects;
    }
    return ['arif', 'alim', 'pusula', 'rahle'];
  }, [currentSchool]);
  const hasPusula = activeProjects.includes('pusula');
  const hasRahle = activeProjects.includes('rahle');

  const matchedStudentUser = useMemo(() => {
    const rawUsers: any[] = Array.isArray(state?.users) ? state.users : [];
    return (
      rawUsers.find((u) => {
        if (!u) return false;
        const r = String(u.role || '').toLocaleLowerCase('tr-TR');
        if (r && r !== 'student' && r !== 'öğrenci') return false;
        if (linkedStudentId && String(u.id || '') === linkedStudentId) return true;
        return Boolean(linkedStudentName && isSameStudent(u.name || '', linkedStudentName));
      }) || null
    );
  }, [state?.users, linkedStudentId, linkedStudentName]);

  const isStudentInRahle = useMemo(
    () =>
      isStudentEnrolledInRahle({
        studentName: linkedStudentName,
        studentUser: matchedStudentUser,
        hafizlikStudents: state?.hafizlikStudents,
        rahleOnlyStudents: state?.rahleOnlyStudents,
        rahleClasses: state?.rahleClasses,
        activeProjects,
      }),
    [
      linkedStudentName,
      matchedStudentUser,
      state?.hafizlikStudents,
      state?.rahleOnlyStudents,
      state?.rahleClasses,
      activeProjects,
    ]
  );

  // School-customized ARİF module settings (fallback cleanly to defaults)
  const ybSettings = state?.arifModuleSettings?.yasamBecerileri;
  const tpSettings = state?.arifModuleSettings?.talebeProfili;
  const activeYasamCategories = useMemo(() => resolveActiveYasamCategories(ybSettings), [ybSettings]);
  const activeYasamCompetencies = useMemo(() => resolveActiveYasamCompetencies(ybSettings), [ybSettings]);
  const maxActiveYasamGoals = ybSettings?.maxActiveGoals ?? MAX_ACTIVE_YASAM_GOALS;
  const reviewReminderDays = ybSettings?.reviewReminderDays ?? 7;
  const activeTalebeDimensions = useMemo(
    () => resolveTalebeDimensions(tpSettings?.dimensionWeights),
    [tpSettings?.dimensionWeights]
  );
  const talebeCalcOptions = useMemo(
    () =>
      tpSettings
        ? {
            dimensionWeights: tpSettings.dimensionWeights,
            stakeholderWeights: tpSettings.stakeholderWeights,
            thresholds: tpSettings.thresholds
          }
        : undefined,
    [tpSettings]
  );

  // --- Life Skills (Yaşam Becerileri) single-child live state ---
  const [yasamRecord, setYasamRecord] = useState<YasamStudentRecord>(() =>
    createEmptyYasamStudentRecord(linkedStudentName || 'Öğrenci', linkedClass, linkedStudentId)
  );
  const [yasamCategoryFilter, setYasamCategoryFilter] = useState<YasamCategoryId | 'all'>('all');
  const [yasamSavingId, setYasamSavingId] = useState<string | null>(null);
  const [yasamNoteDrafts, setYasamNoteDrafts] = useState<Record<string, string>>({});
  const [approvalNoteDrafts, setApprovalNoteDrafts] = useState<Record<string, string>>({});

  // --- Talebe Profili (%30 Veli Puanı) single-child live state ---
  const [talebeRecord, setTalebeRecord] = useState<TalebeStudentRecord>(() =>
    createEmptyTalebeRecord(linkedStudentName || 'Öğrenci', linkedClass, linkedStudentId)
  );
  const [talebeScoreInput, setTalebeScoreInput] = useState<string>('');
  const [talebeNoteInput, setTalebeNoteInput] = useState<string>('');
  const [isSavingTalebe, setIsSavingTalebe] = useState(false);

  // --- Rahle Course Announcements & Single-Child Rahle Summary ---
  const [rahleConfig, setRahleConfig] = useState<RahleCourseConfig>(() =>
    createDefaultRahleCourseConfig(activeSchoolId, currentSchool?.name)
  );
  const [rahleProfile, setRahleProfile] = useState<RahleStudentProfile | null>(null);
  const [rahleSummaryExtra, setRahleSummaryExtra] = useState<{
    sureDuaDone: number;
    sureDuaTotal: number;
    yuzundenStage: string;
    loading: boolean;
  }>({ sureDuaDone: 0, sureDuaTotal: 0, yuzundenStage: '', loading: false });

  const hasValidChildLink = Boolean(linkedStudentName);

  // Subscribe strictly to the single linked child's Life Skills document
  useEffect(() => {
    if (!hasValidChildLink) return;
    const unsub = subscribeStudentYasamRecord(
      activeSchoolId,
      linkedStudentName,
      linkedClass,
      linkedStudentId || undefined,
      (rec) => {
        setYasamRecord(rec);
      }
    );
    return () => unsub();
  }, [activeSchoolId, linkedStudentName, linkedClass, linkedStudentId, hasValidChildLink]);

  // Subscribe strictly to the single linked child's Talebe Profili document
  useEffect(() => {
    if (!hasValidChildLink) return;
    const unsub = subscribeStudentTalebeRecord(
      activeSchoolId,
      linkedStudentName,
      linkedClass,
      linkedStudentId || undefined,
      (rec) => {
        setTalebeRecord(rec);
        setTalebeScoreInput(
          typeof rec.parentScore === 'number' ? String(rec.parentScore) : ''
        );
        setTalebeNoteInput(rec.parentNote || '');
      }
    );
    return () => unsub();
  }, [activeSchoolId, linkedStudentName, linkedClass, linkedStudentId, hasValidChildLink]);

  // Subscribe to school/course announcements (RahleCourseConfig)
  useEffect(() => {
    if (!activeSchoolId) return;
    const unsub = subscribeRahleCourseConfig(
      activeSchoolId,
      currentSchool?.name,
      (cfg) => setRahleConfig(cfg)
    );
    return () => unsub();
  }, [activeSchoolId, currentSchool?.name]);

  // Load ONLY the linked child's Portfolio document (for rich report card details)
  useEffect(() => {
    if (!hasValidChildLink || !activeSchoolId) return;
    let cancelled = false;
    (async () => {
      try {
        const portCol = activeSchoolId === 'default' ? 'portfolios' : `portfolios_${activeSchoolId}`;
        let found: any = null;
        const directSnap = await getDoc(doc(db, portCol, linkedStudentName));
        if (directSnap.exists()) {
          found = { id: directSnap.id, ...directSnap.data() };
        } else {
          const allSnap = await getDocs(collection(db, portCol));
          allSnap.forEach((d) => {
            if (found) return;
            const data = d.data() as any;
            if (
              (linkedStudentId && data?.studentId && String(data.studentId) === linkedStudentId) ||
              isSameStudent(data?.fullName || data?.studentName || d.id, linkedStudentName)
            ) {
              found = { id: d.id, ...data };
            }
          });
        }
        if (!cancelled) setChildPortfolioData(found);
      } catch {
        if (!cancelled) setChildPortfolioData(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeSchoolId, linkedStudentName, linkedStudentId, hasValidChildLink]);

  // Load ONLY the linked child's Pusula exam & coaching data
  useEffect(() => {
    if (!hasValidChildLink || !activeSchoolId || !hasPusula) {
      setPusulaData(null);
      setPusulaLoading(false);
      return;
    }
    let cancelled = false;
    setPusulaLoading(true);
    fetchSingleStudentPusulaData(activeSchoolId, linkedStudentName, linkedStudentId || undefined, {
      className: linkedClass || undefined,
      studentNo: matchedStudentUser?.studentNo ? String(matchedStudentUser.studentNo) : undefined,
    })
      .then((res) => {
        if (!cancelled) {
          setPusulaData(res);
          setExpandedExamId((prev) => prev || res?.exams?.[0]?.id || null);
        }
      })
      .catch(() => {
        if (!cancelled) setPusulaData(null);
      })
      .finally(() => {
        if (!cancelled) setPusulaLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeSchoolId, linkedStudentName, linkedStudentId, linkedClass, matchedStudentUser?.studentNo, hasValidChildLink, hasPusula]);

  // Load ONLY the linked child's Rahle profile + Sure/Dua & Yüzünden summary (ONLY if enrolled in Rahle/hafızlık)
  useEffect(() => {
    if (!hasValidChildLink || !activeSchoolId || !isStudentInRahle) {
      setRahleProfile(null);
      setRahleSummaryExtra({ sureDuaDone: 0, sureDuaTotal: 0, yuzundenStage: '', loading: false });
      return;
    }
    let cancelled = false;
    setRahleSummaryExtra((prev) => ({ ...prev, loading: true }));

    (async () => {
      try {
        const perStudentCol =
          activeSchoolId === 'default' ? 'rahle_profiles' : `rahle_profiles_${activeSchoolId}`;
        const docId = getRahleStudentDocId(linkedStudentName);
        let foundProfile: RahleStudentProfile | null = null;

        const directSnap = await getDoc(doc(db, perStudentCol, docId));
        if (directSnap.exists()) {
          foundProfile = directSnap.data() as RahleStudentProfile;
        } else {
          // Fallback to single-student match inside legacy rahle_hafizlik/{schoolId}
          const legacySnap = await getDoc(doc(db, 'rahle_hafizlik', activeSchoolId));
          if (legacySnap.exists()) {
            const profilesMap = (legacySnap.data()?.profiles || {}) as Record<
              string,
              RahleStudentProfile
            >;
            const matched = Object.values(profilesMap).find(
              (p) => p?.studentName && isSameStudent(p.studentName, linkedStudentName)
            );
            if (matched) foundProfile = matched;
          }
        }

        // Sure/Dua single-student lookup (rahle_sure_dua/{schoolId} stores { students: [...] })
        let sureDuaDone = 0;
        let sureDuaTotal = 0;
        try {
          const sdSnap = await getDoc(doc(db, 'rahle_sure_dua', activeSchoolId));
          if (sdSnap.exists() && Array.isArray(sdSnap.data()?.students)) {
            const sdList = sdSnap.data().students as any[];
            const matchedRec = sdList.find(
              (r: any) => r?.studentName && isSameStudent(r.studentName, linkedStudentName)
            );
            if (matchedRec?.items && typeof matchedRec.items === 'object') {
              sureDuaDone = Object.values(matchedRec.items).filter(
                (it: any) => it?.completed === true || it?.status === 'ezberledi'
              ).length;
              const extraOpt = Array.isArray(matchedRec.assignedOptionalIds)
                ? matchedRec.assignedOptionalIds.length
                : 0;
              sureDuaTotal = 46 + extraOpt;
            }
          }
        } catch {
          // optional
        }

        // Yüzünden hazırlık status lives inside the student's Rahle profile
        let yuzundenStage = '';
        if (foundProfile) {
          const yzRecords = Array.isArray(foundProfile.yuzundenRecords)
            ? [...foundProfile.yuzundenRecords].sort((a, b) =>
                String(b.date || '').localeCompare(String(a.date || ''))
              )
            : [];
          if (yzRecords.length > 0) {
            const latestYz = yzRecords[0];
            if (latestYz.readinessStatus === 'hazir') yuzundenStage = 'Hafızlığa Hazır';
            else if (latestYz.readinessStatus === 'yakinda') yuzundenStage = 'Yakında Hazır';
            else if (latestYz.readinessStatus === 'gelismekte') yuzundenStage = 'Gelişmekte';
            else yuzundenStage = 'Hazırlık Sürüyor';
          } else if (
            Array.isArray(foundProfile.yuzundenDailyReadings) &&
            foundProfile.yuzundenDailyReadings.length > 0
          ) {
            yuzundenStage = 'Okuma Takibinde';
          }
        }

        if (!cancelled) {
          setRahleProfile(foundProfile);
          setRahleSummaryExtra({
            sureDuaDone,
            sureDuaTotal,
            yuzundenStage,
            loading: false
          });
        }
      } catch {
        if (!cancelled) {
          setRahleSummaryExtra((prev) => ({ ...prev, loading: false }));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeSchoolId, linkedStudentName, hasValidChildLink, isStudentInRahle]);

  // Build strictly child-isolated state object for ParentReportCardModal
  const scopedReportState = useMemo(() => {
    const rawUsers: any[] = Array.isArray(state?.users) ? state.users : [];
    const safeUsers = rawUsers.filter((u) => {
      if (!u) return false;
      const r = String(u.role || '').toLocaleLowerCase('tr-TR');
      // Keep only non-student staff (for advisor/principal display) OR the exact linked student
      if (r === 'student' || r === 'öğrenci') {
        if (linkedStudentId && u.id === linkedStudentId) return true;
        return Boolean(linkedStudentName && isSameStudent(u.name || '', linkedStudentName));
      }
      if (r === 'parent' || r === 'veli') return false;
      return true;
    });

    const scopedClasses: Record<string, string[]> = linkedClass
      ? { [linkedClass]: linkedStudentName ? [linkedStudentName] : [] }
      : {};

    const childSchoolPortfolio = Array.isArray(state?.schoolPortfolios)
      ? state.schoolPortfolios.find((p: any) => p && isSameStudent(p.fullName || p.id || '', linkedStudentName))
      : null;

    const scopedBehaviorLogRaw = [
      ...(Array.isArray(state?.behaviorLog) ? state.behaviorLog : []),
      ...(Array.isArray(childPortfolioData?.behaviorLog) ? childPortfolioData.behaviorLog : []),
      ...(Array.isArray(childSchoolPortfolio?.behaviorLog) ? childSchoolPortfolio.behaviorLog : []),
    ];
    const seenBehKeys = new Set<string>();
    const scopedBehaviorLog = scopedBehaviorLogRaw.filter((b: any) => {
      if (!b || !linkedStudentName) return false;
      const bStu = b.studentName || b.student || linkedStudentName;
      if (!isSameStudent(bStu, linkedStudentName)) return false;
      const key = String(b.id || `${b.date || ''}_${b.text || b.note || ''}`);
      if (seenBehKeys.has(key)) return false;
      seenBehKeys.add(key);
      return true;
    });

    const childActivities =
      Array.isArray(childPortfolioData?.activities) && childPortfolioData.activities.length > 0
        ? childPortfolioData.activities
        : Array.isArray(childSchoolPortfolio?.activities)
          ? childSchoolPortfolio.activities
          : [];

    return {
      ...state,
      currentSchool,
      users: safeUsers,
      classes: scopedClasses,
      behaviorLog: scopedBehaviorLog,
      devCardData: { activities: childActivities },
    };
  }, [state, currentSchool, linkedStudentId, linkedStudentName, linkedClass, childPortfolioData]);

  // Resolve strictly matched student identity + aliases (never touches other students)
  const linkedStudentRef = useMemo<ParentHomeworkStudentRef>(() => {
    const rawUsers: any[] = Array.isArray(state?.users) ? state.users : [];
    const matchedStudentUsers = rawUsers.filter((u) => {
      if (!u) return false;
      const r = String(u.role || '').toLocaleLowerCase('tr-TR');
      if (r && r !== 'student' && r !== 'öğrenci') return false;
      if (linkedStudentId && String(u.id || '') === linkedStudentId) return true;
      return Boolean(linkedStudentName && isSameStudent(u.name || '', linkedStudentName));
    });

    const resolvedClass =
      linkedClass ||
      String(matchedStudentUsers.find((u) => u?.classLevel)?.classLevel || '').trim();
    const aliases = Array.from(
      new Set(
        [
          linkedStudentId,
          linkedStudentName,
          ...matchedStudentUsers.flatMap((u) => [u?.id, u?.username, u?.name])
        ]
          .map((v) => String(v || '').trim())
          .filter(Boolean)
      )
    );
    const primaryUser =
      matchedStudentUsers.find(
        (u) => linkedStudentId && String(u.id || '') === linkedStudentId
      ) || matchedStudentUsers[0];

    return {
      id: linkedStudentId || primaryUser?.id,
      name: linkedStudentName || primaryUser?.name || '',
      username: primaryUser?.username || '',
      classLevel: resolvedClass,
      aliases,
      createdAt: primaryUser?.createdAt,
    };
  }, [state?.users, linkedStudentId, linkedStudentName, linkedClass]);

  // Strictly isolated, chronologically sorted homework & progress data for this student only
  const parentHomework = useMemo(
    () =>
      buildParentHomeworkData({
        assignments: Array.isArray(state?.assignments) ? state.assignments : [],
        hwProgress: state?.hwProgress || {},
        gkAssignments: Array.isArray(state?.gkAssignments) ? state.gkAssignments : [],
        gkProgress: state?.gkProgress || {},
        student: linkedStudentRef,
        sortOrder: hwSortOrder,
      }),
    [state?.assignments, state?.hwProgress, state?.gkAssignments, state?.gkProgress, linkedStudentRef, hwSortOrder]
  );

  const filteredHomeworkRows = useMemo(() => {
    const rows = parentHomework.rows;
    if (hwFilter === 'all') return rows;
    if (hwFilter === 'completed') return rows.filter((r) => r.status === 'completed');
    if (hwFilter === 'in_progress') return rows.filter((r) => r.status === 'in_progress');
    if (hwFilter === 'not_done') return rows.filter((r) => r.status === 'overdue' || r.status === 'pending');
    return rows.filter((r) => r.kind === hwFilter);
  }, [parentHomework.rows, hwFilter]);

  const hwKindCounts = useMemo(() => {
    const counts = { kelime: 0, pdf: 0, gk: 0 };
    parentHomework.rows.forEach((r) => {
      if (r.kind === 'kelime') counts.kelime += 1;
      else if (r.kind === 'pdf') counts.pdf += 1;
      else if (r.kind === 'gk') counts.gk += 1;
    });
    return counts;
  }, [parentHomework.rows]);

  // Visible school/course announcements (never show teacher-only announcements)
  const visibleAnnouncements = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      message: string;
      source: string;
      pinned?: boolean;
      date?: string;
      tone: 'blue' | 'amber' | 'teal' | 'emerald' | 'rose';
    }> = [];

    const platformText = state?.platformAnnouncement?.isActive
      ? String(state.platformAnnouncement?.text || '').trim()
      : '';
    if (platformText) {
      items.push({
        id: 'platform_announcement',
        title: 'Genel Okul / Platform Duyurusu',
        message: platformText,
        source: currentSchool?.name || 'Okul Yönetimi',
        pinned: true,
        tone: 'blue'
      });
    }

    const rahleList = (rahleConfig.announcements || [])
      .filter((a) => a && a.audience !== 'teachers')
      .sort((a, b) => {
        if (a.pinned && !b.pinned) return -1;
        if (!a.pinned && b.pinned) return 1;
        return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
      });

    rahleList.forEach((a) => {
      items.push({
        id: a.id,
        title: a.title,
        message: a.message,
        source: rahleConfig.courseName || 'Kurs Duyurusu',
        pinned: a.pinned,
        date: a.createdAt,
        tone: a.tone || 'amber'
      });
    });

    return items;
  }, [state?.platformAnnouncement, rahleConfig, currentSchool?.name]);

  // --- Life Skills Handlers ---
  const handleSelectYasamStatus = async (
    competencyId: string,
    status: ObservationStatusId
  ) => {
    if (!hasValidChildLink) return;
    const comp = activeYasamCompetencies.find((c) => c.id === competencyId);
    if (!comp || !canRoleEvaluateYasamCategory('parent', comp.categoryId)) {
      actions?.showToast?.(
        'Bu kategori yalnızca Şube Rehber Öğretmeni tarafından değerlendirilebilir.',
        'info'
      );
      return;
    }
    setYasamSavingId(competencyId);
    try {
      const todayIso = getTodayIsoDate();
      const nowIso = new Date().toISOString();
      const prevObs = yasamRecord.observations?.[competencyId];
      const noteText = String(
        yasamNoteDrafts[competencyId] ?? prevObs?.parentNote ?? ''
      )
        .trim()
        .slice(0, 400);

      const nextHistory = [
        ...(prevObs?.history || []),
        {
          id: `obs_${Date.now()}`,
          date: todayIso,
          status,
          parentNote: noteText,
          recordedBy: parentDisplayName,
          recordedByRole: 'parent' as const,
          recordedAt: nowIso
        }
      ].slice(-20);

      const nextObsRecord: CompetencyObservationRecord = {
        competencyId,
        currentStatus: status,
        observationDate: todayIso,
        parentNote: noteText,
        studentView: prevObs?.studentView || '',
        history: nextHistory,
        updatedAt: nowIso
      };

      const nextObservations = {
        ...(yasamRecord.observations || {}),
        [competencyId]: nextObsRecord
      };

      const ok = await saveParentGuidanceYasamData(activeSchoolId, {
        studentName: linkedStudentName,
        className: linkedClass,
        studentId: linkedStudentId || undefined,
        observations: nextObservations,
        activeGoals: yasamRecord.activeGoals || [],
        completedGoals: yasamRecord.completedGoals || [],
        maxActiveGoals: maxActiveYasamGoals,
        editorRole: 'parent',
        customCompetencies: ybSettings?.customCompetencies
      });

      if (ok) {
        actions?.showToast?.('Ev gözlemi kaydedildi.', 'success');
      } else {
        actions?.showToast?.('Gözlem kaydedilirken hata oluştu.', 'error');
      }
    } finally {
      setYasamSavingId(null);
    }
  };

  const handleAddYasamMicroGoal = async (competencyId: string) => {
    const comp = activeYasamCompetencies.find((c) => c.id === competencyId);
    if (!comp) return;
    if (!canRoleEvaluateYasamCategory('parent', comp.categoryId)) {
      actions?.showToast?.(
        'Bu kategori Şube Rehber Öğretmeni tarafından değerlendirilir ve göreve dönüştürülür.',
        'info'
      );
      return;
    }
    const currentActive = yasamRecord.activeGoals || [];
    if (currentActive.some((g) => g.competencyId === competencyId)) {
      actions?.showToast?.('Bu yeterlilik zaten aktif görevler arasında.', 'info');
      return;
    }
    if (currentActive.length >= maxActiveYasamGoals) {
      actions?.showToast?.(
        `Aynı anda en fazla ${maxActiveYasamGoals} aktif yaşam becerisi görevi seçilebilir.`,
        'warning'
      );
      return;
    }

    const status = yasamRecord.observations?.[competencyId]?.currentStatus || 'birlikte';
    const note = yasamNoteDrafts[competencyId] ?? yasamRecord.observations?.[competencyId]?.parentNote ?? '';
    const newGoal = generateMicroGoalFromObservation(
      comp,
      status,
      getTodayIsoDate(),
      note,
      reviewReminderDays
    );
    setYasamSavingId(competencyId);
    try {
      const ok = await saveParentGuidanceYasamData(activeSchoolId, {
        studentName: linkedStudentName,
        className: linkedClass,
        studentId: linkedStudentId || undefined,
        observations: yasamRecord.observations || {},
        activeGoals: [...currentActive, newGoal],
        completedGoals: yasamRecord.completedGoals || [],
        maxActiveGoals: maxActiveYasamGoals,
        editorRole: 'parent',
        customCompetencies: ybSettings?.customCompetencies
      });
      if (ok) {
        actions?.showToast?.(`"${comp.title}" günlük görev olarak eklendi.`, 'success');
      }
    } finally {
      setYasamSavingId(null);
    }
  };

  const handleApproveDailyGoal = async (goalId: string) => {
    const note = String(approvalNoteDrafts[goalId] || '').trim().slice(0, 300);
    const nowIso = new Date().toISOString();
    const nextActive = (yasamRecord.activeGoals || []).map((g) =>
      g.id === goalId
        ? {
            ...g,
            parentApprovedAt: nowIso,
            parentApprovalNote: note || g.parentApprovalNote || 'Evde gözlemlendi ve onaylandı.'
          }
        : g
    );

    setYasamSavingId(goalId);
    try {
      const ok = await saveParentGuidanceYasamData(activeSchoolId, {
        studentName: linkedStudentName,
        className: linkedClass,
        studentId: linkedStudentId || undefined,
        observations: yasamRecord.observations || {},
        activeGoals: nextActive,
        completedGoals: yasamRecord.completedGoals || [],
        maxActiveGoals: maxActiveYasamGoals,
        editorRole: 'parent',
        customCompetencies: ybSettings?.customCompetencies
      });
      if (ok) {
        actions?.showToast?.('Günlük görev veli tarafından onaylandı.', 'success');
      }
    } finally {
      setYasamSavingId(null);
    }
  };

  // --- Talebe Profili (%30 Veli Puanı) Handler ---
  const handleSaveTalebeParentScore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasValidChildLink) return;
    const normalizedStr = talebeScoreInput.replace(',', '.').trim();
    const parsed = normalizedStr ? Number(normalizedStr) : null;
    if (parsed !== null && (!Number.isFinite(parsed) || parsed < 1 || parsed > 3)) {
      actions?.showToast?.('Veli puanı 1,00 ile 3,00 arasında olmalıdır.', 'warning');
      return;
    }

    setIsSavingTalebe(true);
    try {
      const ok = await saveParentTalebeObservation(activeSchoolId, {
        studentName: linkedStudentName,
        className: linkedClass,
        studentId: linkedStudentId || undefined,
        parentScore: parsed,
        parentNote: talebeNoteInput,
        parentUpdatedBy: parentDisplayName
      });
      if (ok) {
        actions?.showToast?.(
          'Veli gözlem puanınız ve notunuz kaydedildi; öğretmenin 360° Talebe Profili tablosuna yansıdı.',
          'success'
        );
      } else {
        actions?.showToast?.('Veli puanı kaydedilirken hata oluştu.', 'error');
      }
    } finally {
      setIsSavingTalebe(false);
    }
  };

  const talebeMetrics = useMemo(
    () => calculateTalebeMetrics(talebeRecord, talebeCalcOptions),
    [talebeRecord, talebeCalcOptions]
  );
  const last7Days = useMemo(() => getLast7DaysList(), []);

  const filteredCompetencies = useMemo(
    () =>
      yasamCategoryFilter === 'all'
        ? activeYasamCompetencies
        : activeYasamCompetencies.filter((c) => c.categoryId === yasamCategoryFilter),
    [yasamCategoryFilter, activeYasamCompetencies]
  );

  const observedCount = useMemo(
    () =>
      activeYasamCompetencies.filter((c) => Boolean(yasamRecord.observations?.[c.id]?.currentStatus))
        .length,
    [yasamRecord.observations, activeYasamCompetencies]
  );

  const rahleStats = useMemo(
    () => (rahleProfile ? calculateHafizlikStats(rahleProfile) : null),
    [rahleProfile]
  );

  const recentRahleEntries = useMemo(() => {
    if (!rahleProfile?.dailyEntries) return [];
    return Object.values(rahleProfile.dailyEntries)
      .filter((e) => e && e.date)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))
      .slice(0, 6);
  }, [rahleProfile]);

  const schoolLogoUrl = currentSchool?.logo || state?.platformLogo || '';
  const schoolName = currentSchool?.name || 'MaarifMerkezi Okulu';
  const cleanChildName = stripStudentNo(linkedStudentName || 'Öğrenci');
  const childClassDisplay = linkedClass ? formatClassLabel(linkedClass) : 'Sınıf Belirtilmemiş';

  const sortedPusulaExams = useMemo(() => {
    const list = pusulaData?.exams || [];
    if (pusulaSortOrder === 'asc') {
      return [...list].sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
    }
    return list;
  }, [pusulaData?.exams, pusulaSortOrder]);

  // Precompute net delta vs chronologically previous exam for every exam id
  const examNetDeltaMap = useMemo(() => {
    const asc = [...(pusulaData?.exams || [])].sort((a, b) =>
      String(a.date || '').localeCompare(String(b.date || ''))
    );
    const map: Record<string, number | null> = {};
    asc.forEach((ex, idx) => {
      if (idx === 0) {
        map[ex.id] = null;
      } else {
        const cur = Number(ex.totalNet);
        const prev = Number(asc[idx - 1].totalNet);
        map[ex.id] = Number.isFinite(cur) && Number.isFinite(prev) ? Number((cur - prev).toFixed(2)) : null;
      }
    });
    return map;
  }, [pusulaData?.exams]);

  const tabs: Array<{ id: ParentTabId; label: string; shortLabel: string; icon: any }> = [
    { id: 'karne', label: 'Genel Karne & Özet', shortLabel: 'Genel Karne', icon: FileText },
    ...(hasPusula
      ? [{ id: 'pusula' as ParentTabId, label: 'Pusula & Deneme Sınavları', shortLabel: 'Sınavlar', icon: Compass }]
      : []),
    { id: 'yasam', label: 'Yaşam Becerileri Gözlemi', shortLabel: 'Yaşam Becerileri', icon: HeartHandshake },
    { id: 'talebe', label: 'Talebe Profili (%30 Veli)', shortLabel: 'Talebe Profili', icon: Award },
    { id: 'duyuru', label: 'Ödevler, Duyurular & İlerleme', shortLabel: 'Ödev & Duyuru', icon: Megaphone }
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-800 font-inter flex flex-col">
      {/* Top Bar — Clean, Isolated Parent Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200/80 print:hidden">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {schoolLogoUrl ? (
              <img
                src={schoolLogoUrl}
                alt={schoolName}
                className="w-10 h-10 rounded-xl object-contain bg-slate-50 border border-slate-200 p-1 shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                <GraduationCap size={20} />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-sm sm:text-base font-black text-slate-900 truncate">
                  {schoolName}
                </h1>
                <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-black uppercase tracking-wider shrink-0">
                  Veli Paneli
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium truncate">
                {parentDisplayName} · Salt-Okunur Öğrenci Takip &amp; Ev Gözlemi
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {hasValidChildLink && (
              <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <UserCheck size={15} className="text-blue-600 shrink-0" />
                <div className="text-xs leading-tight">
                  <span className="font-extrabold text-slate-900">{cleanChildName}</span>
                  <span className="text-slate-400 mx-1.5">·</span>
                  <span className="font-bold text-blue-700">{childClassDisplay}</span>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => actions?.logout?.()}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-700 border border-slate-200/80 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <LogOut size={15} />
              <span>Çıkış Yap</span>
            </button>
          </div>
        </div>

        {/* 4 Clean Tabs Strip */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pb-3">
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all inline-flex items-center gap-2 whitespace-nowrap cursor-pointer border ${
                    isActive
                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                      : 'bg-white text-slate-600 border-slate-200/80 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <Icon size={15} />
                  <span className="hidden sm:inline">{tab.label}</span>
                  <span className="sm:hidden">{tab.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6">
        {!hasValidChildLink ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-3 max-w-lg mx-auto mt-8">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
              <ShieldAlert size={24} />
            </div>
            <h2 className="text-base font-black text-slate-900">
              Öğrenci Eşleştirmesi Bulunamadı
            </h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              Bu veli hesabına henüz bir öğrenci kaydı bağlanmamış. Lütfen okul yönetimiyle iletişime geçerek yeni Veli Giriş Kodu talep edin.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Child Identity Strip */}
            <div className="sm:hidden mb-4 flex items-center justify-between px-4 py-3 rounded-2xl bg-white border border-slate-200/80 print:hidden">
              <div className="flex items-center gap-2">
                <UserCheck size={16} className="text-blue-600" />
                <span className="text-xs font-extrabold text-slate-900">{cleanChildName}</span>
              </div>
              <span className="px-2.5 py-0.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-100 text-[11px] font-bold">
                {childClassDisplay}
              </span>
            </div>

            {/* =============================================================== */}
            {/* TAB 1: GENEL KARNE & ÖZET (ParentReportCardModal embedded)      */}
            {/* =============================================================== */}
            {activeTab === 'karne' && (
              <div className="space-y-4 animate-in fade-in duration-300">
                <ParentReportCardModal
                  isOpen={true}
                  embedded={true}
                  readOnlyNote={true}
                  studentName={linkedStudentName}
                  className={linkedClass}
                  state={scopedReportState}
                  portfolioData={childPortfolioData}
                  pusulaDataOverride={pusulaData}
                  yasamRecord={yasamRecord}
                  talebeRecord={talebeRecord}
                  showToast={actions?.showToast}
                />
              </div>
            )}

            {/* =============================================================== */}
            {/* TAB: PUSULA & DENEME SINAVLARI                                  */}
            {/* =============================================================== */}
            {activeTab === 'pusula' && hasPusula && (
              <div className="space-y-6 animate-in fade-in duration-300">
                {/* Header & Summary */}
                <div className="bg-white rounded-3xl border border-purple-200/80 p-5 sm:p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-purple-50 border border-purple-200 text-purple-700 flex items-center justify-center shrink-0">
                        <Compass size={22} />
                      </div>
                      <div>
                        <h2 className="text-base sm:text-lg font-black text-slate-900">
                          Pusula · Deneme &amp; Yazılı Sınav Sonuçları
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {cleanChildName} ({childClassDisplay}) öğrencisinin girdiği tüm deneme sınavları, ders bazlı net dağılımları, yazılı sonuçları ve çalışma planı özeti.
                        </p>
                      </div>
                    </div>
                    {sortedPusulaExams.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setPusulaSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer shrink-0"
                      >
                        <ArrowUpDown size={14} className="text-purple-600" />
                        {pusulaSortOrder === 'desc' ? 'En Yeni → En Eski' : 'En Eski → En Yeni'}
                      </button>
                    )}
                  </div>

                  {pusulaLoading ? (
                    <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
                      <Loader2 size={24} className="animate-spin text-purple-600" />
                      Sınav sonuçları yükleniyor...
                    </div>
                  ) : !pusulaData ? (
                    <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-8 text-center text-xs text-slate-500">
                      {cleanChildName} için henüz kayıtlı bir deneme sınavı, yazılı sınav analizi veya çalışma planı bulunmuyor.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
                      <div className="rounded-2xl border border-purple-200/80 bg-purple-50/50 p-3.5">
                        <div className="text-[10px] font-bold uppercase tracking-wide text-purple-700">
                          Girilen Deneme
                        </div>
                        <div className="text-xl font-black text-purple-950 mt-0.5">
                          {pusulaData.exams.length}
                        </div>
                        <div className="text-[11px] font-semibold text-purple-700">
                          {pusulaData.currentCategory || 'Sınav Takibi'}
                        </div>
                      </div>

                      <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                        <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                          Son Deneme Sonucu
                        </div>
                        {pusulaData.latestExam ? (
                          <>
                            <div className="text-xl font-black text-slate-900 mt-0.5">
                              {Number(pusulaData.latestExam.totalNet).toFixed(2)} Net
                            </div>
                            <div className="text-[11px] font-semibold text-slate-500 truncate">
                              {Number(pusulaData.latestExam.score) > 0
                                ? `${Number(pusulaData.latestExam.score).toFixed(2)} Puan`
                                : pusulaData.latestExam.name}
                            </div>
                          </>
                        ) : (
                          <div className="text-lg font-black text-slate-400 mt-0.5">—</div>
                        )}
                      </div>

                      <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-3.5">
                        <div className="text-[10px] font-bold uppercase tracking-wide text-emerald-700">
                          Deneme Ortalaması
                        </div>
                        <div className="text-xl font-black text-emerald-900 mt-0.5">
                          {pusulaData.averageNet !== null ? `${pusulaData.averageNet.toFixed(2)} Net` : '—'}
                        </div>
                        <div className="text-[11px] font-semibold text-emerald-700">
                          {pusulaData.averageScore !== null
                            ? `Ort. ${pusulaData.averageScore.toFixed(1)} Puan`
                            : pusulaData.writtenAverage !== null
                              ? `Yazılı Ort: ${pusulaData.writtenAverage}`
                              : 'Ortalama takip'}
                        </div>
                      </div>

                      <div className="rounded-2xl border border-blue-200/80 bg-blue-50/50 p-3.5">
                        <div className="text-[10px] font-bold uppercase tracking-wide text-blue-700">
                          Hedef &amp; Haftalık Plan
                        </div>
                        <div className="text-sm font-black text-blue-950 mt-1 truncate">
                          {pusulaData.targetSchool || (pusulaData.planTotal > 0
                            ? `${pusulaData.planCompleted}/${pusulaData.planTotal} Görev`
                            : `${pusulaData.weeklyQuestionGoal || 0} Soru/Hafta`)}
                        </div>
                        <div className="text-[11px] font-semibold text-blue-700 mt-0.5 truncate">
                          {pusulaData.planTotal > 0
                            ? `Plan %${Math.round((pusulaData.planCompleted / pusulaData.planTotal) * 100)} (${pusulaData.planCompleted}/${pusulaData.planTotal})`
                            : pusulaData.targetScoreOrNet || 'Haftalık takip'}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Chronological Deneme Exams List */}
                {!pusulaLoading && pusulaData && pusulaData.exams.length > 0 && (
                  <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-4">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <h3 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-2">
                        <Target size={17} className="text-purple-600" />
                        Deneme Sınavları ({sortedPusulaExams.length})
                      </h3>
                      <span className="text-[11px] font-semibold text-slate-400">
                        Ders netlerini görmek için sınav satırına tıklayın
                      </span>
                    </div>

                    <div className="space-y-3">
                      {sortedPusulaExams.map((exam) => {
                        const isExpanded = expandedExamId === exam.id;
                        const delta = examNetDeltaMap[exam.id];
                        const subjectKeys = Object.keys({
                          ...(exam.scores || {}),
                          ...(exam.detailedScores || {}),
                        });
                        const ranks = [
                          exam.rankInClass ? { label: 'Sınıf', value: exam.rankInClass } : null,
                          exam.rankInSchool ? { label: 'Kurum', value: exam.rankInSchool } : null,
                          exam.rankInDistrict ? { label: 'İlçe', value: exam.rankInDistrict } : null,
                          exam.rankInProvince ? { label: 'İl', value: exam.rankInProvince } : null,
                          exam.rankGeneral ? { label: 'Genel', value: exam.rankGeneral } : null,
                        ].filter(Boolean) as Array<{ label: string; value: string }>;

                        return (
                          <div
                            key={exam.id}
                            className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden transition-colors hover:border-purple-200"
                          >
                            <button
                              type="button"
                              onClick={() => setExpandedExamId(isExpanded ? null : exam.id)}
                              className="w-full p-4 text-left flex flex-col md:flex-row md:items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/60 transition-colors"
                            >
                              <div className="space-y-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200 text-[10px] font-black">
                                    {exam.type}{exam.branchType ? ` · ${exam.branchType}` : ''}
                                  </span>
                                  {exam.date && (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 tabular-nums">
                                      <Calendar size={12} className="text-slate-400" />
                                      {formatShortTrDate(exam.date)}
                                    </span>
                                  )}
                                </div>
                                <div className="text-sm sm:text-[15px] font-black text-slate-900 truncate">
                                  {exam.name}
                                </div>
                                {ranks.length > 0 && (
                                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-semibold text-slate-500 tabular-nums">
                                    {ranks.map((rk) => (
                                      <span key={rk.label}>
                                        {rk.label}: <strong className="text-slate-700">{rk.value}</strong>
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>

                              <div className="flex items-center gap-3 shrink-0 tabular-nums">
                                <div className="text-left md:text-right">
                                  <div className="text-base sm:text-lg font-black text-purple-700 leading-tight">
                                    {Number(exam.totalNet).toFixed(2)} Net
                                  </div>
                                  <div className="flex items-center md:justify-end gap-2 mt-0.5">
                                    {Number(exam.score) > 0 && (
                                      <span className="text-xs font-bold text-slate-600">
                                        {Number(exam.score).toFixed(2)} Puan
                                      </span>
                                    )}
                                    {delta !== null && (
                                      <span
                                        className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-extrabold border ${
                                          delta > 0
                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                            : delta < 0
                                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                                              : 'bg-slate-50 text-slate-600 border-slate-200'
                                        }`}
                                      >
                                        {delta > 0 ? <TrendingUp size={11} /> : delta < 0 ? <TrendingDown size={11} /> : <Minus size={11} />}
                                        {delta > 0 ? `+${delta}` : delta}
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <div className="w-7 h-7 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center">
                                  {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                                </div>
                              </div>
                            </button>

                            {isExpanded && (
                              <div className="px-4 pb-4 pt-3 border-t border-slate-100 bg-slate-50/40 space-y-3">
                                {subjectKeys.length > 0 && (
                                  <div className="overflow-x-auto rounded-xl border border-slate-200/80 bg-white">
                                    <table className="w-full text-xs text-left tabular-nums">
                                      <thead className="bg-slate-50 text-slate-500 text-[10px] font-black uppercase tracking-wider border-b border-slate-200/80">
                                        <tr>
                                          <th className="px-3.5 py-2.5">Ders</th>
                                          <th className="px-3 py-2.5 text-center">Doğru</th>
                                          <th className="px-3 py-2.5 text-center">Yanlış</th>
                                          <th className="px-3 py-2.5 text-center">Boş</th>
                                          <th className="px-3.5 py-2.5 text-right">Net</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-slate-100">
                                        {subjectKeys.map((subj) => {
                                          const det = exam.detailedScores?.[subj];
                                          const netVal = det ? Number(det.net) : Number(exam.scores?.[subj] ?? 0);
                                          return (
                                            <tr key={subj} className="hover:bg-slate-50/50">
                                              <td className="px-3.5 py-2 font-bold text-slate-800">{subj}</td>
                                              <td className="px-3 py-2 text-center font-bold text-emerald-700">
                                                {det ? det.d : '—'}
                                              </td>
                                              <td className="px-3 py-2 text-center font-bold text-rose-600">
                                                {det ? det.y : '—'}
                                              </td>
                                              <td className="px-3 py-2 text-center font-semibold text-slate-500">
                                                {det && det.b !== undefined ? det.b : '—'}
                                              </td>
                                              <td className="px-3.5 py-2 text-right font-black text-purple-700">
                                                {Number.isFinite(netVal) ? netVal.toFixed(2) : '—'}
                                              </td>
                                            </tr>
                                          );
                                        })}
                                      </tbody>
                                    </table>
                                  </div>
                                )}

                                {Array.isArray(exam.weakAreas) && exam.weakAreas.length > 0 && (
                                  <div className="space-y-1">
                                    <div className="text-[11px] font-extrabold text-amber-800">
                                      Tekrar Edilmesi Önerilen Konular
                                    </div>
                                    <div className="flex flex-wrap gap-1.5">
                                      {exam.weakAreas.slice(0, 12).map((w, i) => (
                                        <span
                                          key={`${exam.id}_w_${i}`}
                                          className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-900"
                                        >
                                          {w}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {exam.feedbackText && (
                                  <div className="rounded-xl bg-white border border-purple-100 p-3 text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                                    <strong className="font-extrabold text-purple-900">Değerlendirme Notu: </strong>
                                    {exam.feedbackText}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Written Exams (Yazılı Sınav Analizleri) */}
                {!pusulaLoading && pusulaData && pusulaData.writtenExams.length > 0 && (
                  <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-4">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <h3 className="text-sm sm:text-base font-black text-slate-900">
                        Yazılı Sınav Sonuçları ({pusulaData.writtenExams.length})
                      </h3>
                      {pusulaData.writtenAverage !== null && (
                        <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 text-xs font-extrabold tabular-nums">
                          Ortalama: {pusulaData.writtenAverage} Puan
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 tabular-nums">
                      {pusulaData.writtenExams.map((w) => (
                        <div
                          key={w.id}
                          className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-3.5 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-black text-slate-900 truncate">
                              {w.subject}{w.examNumber ? ` (${w.examNumber}. Sınav)` : ''}
                            </div>
                            <div className="text-[11px] font-medium text-slate-500 truncate">
                              {w.term ? `${w.term}. Dönem · ` : ''}
                              {w.date ? formatShortTrDate(w.date) : ''}
                            </div>
                          </div>
                          <span
                            className={`px-2.5 py-1 rounded-xl text-sm font-black border shrink-0 ${
                              w.score >= 85
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : w.score >= 60
                                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {w.score}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Recent Coaching Notes */}
                {!pusulaLoading && pusulaData && pusulaData.coachingNotes.length > 0 && (
                  <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-4">
                    <h3 className="text-sm sm:text-base font-black text-slate-900">
                      Son Koçluk Görüşme Özetleri
                    </h3>
                    <div className="space-y-3">
                      {pusulaData.coachingNotes.slice(0, 5).map((note) => (
                        <div
                          key={note.id}
                          className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200 text-[10px] font-bold">
                                {note.sessionType}
                              </span>
                              <span className="text-xs font-black text-slate-900">{note.title}</span>
                            </div>
                            {note.date && (
                              <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                                {formatShortTrDate(note.date)}
                              </span>
                            )}
                          </div>
                          {note.summary && (
                            <p className="text-xs text-slate-600 leading-relaxed">{note.summary}</p>
                          )}
                          {Array.isArray(note.actionItems) && note.actionItems.length > 0 && (
                            <ul className="list-disc pl-4 text-[11px] text-slate-700 space-y-0.5 pt-1">
                              {note.actionItems.map((it, idx) => (
                                <li key={`${note.id}_a_${idx}`}>{it}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* =============================================================== */}
            {/* TAB 2: YAŞAM BECERİLERİ GÖZLEMİ (5 Kategori / 28 Yeterlilik)    */}
            {/* =============================================================== */}
            {activeTab === 'yasam' && (
              <div className="space-y-6 animate-in fade-in duration-300">
                {/* Summary Banner */}
                <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                      <HeartHandshake size={22} />
                    </div>
                    <div>
                      <h2 className="text-base sm:text-lg font-black text-slate-900">
                        Yaşam Becerileri Ev Gözlemi &amp; Görev Onayı
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                        <strong>Aile Hayatım</strong> ve <strong>Kişisel Bakım ve Hijyen</strong> kategorilerini siz değerlendirebilirsiniz. Diğer 3 kategori Şube Rehber Öğretmeni tarafından değerlendirilir ve burada salt-okunur görüntülenir. Puanlama veya sıralama yapılmaz.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 tabular-nums">
                    <div className="px-3.5 py-2 rounded-2xl bg-slate-50 border border-slate-200/80 text-center">
                      <div className="text-[10px] font-bold uppercase text-slate-400">Gözlemlenen</div>
                      <div className="text-base font-black text-slate-900">
                        {observedCount} / {activeYasamCompetencies.length}
                      </div>
                    </div>
                    <div className="px-3.5 py-2 rounded-2xl bg-emerald-50 border border-emerald-200 text-center">
                      <div className="text-[10px] font-bold uppercase text-emerald-700">Aktif Görev</div>
                      <div className="text-base font-black text-emerald-800">
                        {(yasamRecord.activeGoals || []).length} / {maxActiveYasamGoals}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Section A: Child's Active Daily Tasks & Parent Approval */}
                <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                        <ClipboardCheck size={17} className="text-blue-600" />
                        Çocuğun Günlük Görevleri &amp; Veli Onayı
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Hem veli hem Şube Rehber Öğretmeni tarafından atanan aktif görevlerin son 7 günlük işaretlemelerini inceleyebilir ve destekleyici onay notu ekleyebilirsiniz.
                      </p>
                    </div>
                  </div>

                  {(yasamRecord.activeGoals || []).length === 0 ? (
                    <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-6 text-center text-xs text-slate-500">
                      Henüz aktif yaşam becerisi görevi tanımlanmamış. Aşağıdaki{' '}
                      <strong className="text-slate-700">Aile Hayatım</strong> veya{' '}
                      <strong className="text-slate-700">Kişisel Bakım ve Hijyen</strong> yeterliliklerinden gözlem işaretleyip{' '}
                      <strong className="text-slate-700">+ Göreve Ekle</strong> diyerek günlük görev başlatabilirsiniz.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                      {yasamRecord.activeGoals.map((goal) => {
                        const checkIns = yasamRecord.studentCheckIns?.[goal.id] || {};
                        const isApproved = Boolean(goal.parentApprovedAt);
                        const sourceRole = getYasamGoalSourceRole(goal);
                        const sourceLabel = getYasamGoalSourceLabel(goal);
                        return (
                          <div
                            key={goal.id}
                            className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 flex flex-col justify-between gap-3.5"
                          >
                            <div className="space-y-2.5">
                              <div className="flex items-start justify-between gap-2">
                                <div className="space-y-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span
                                      className={`inline-block px-2 py-0.5 rounded-md border text-[10px] font-extrabold ${
                                        sourceRole === 'parent'
                                          ? 'bg-teal-50 text-teal-800 border-teal-200'
                                          : 'bg-indigo-50 text-indigo-800 border-indigo-200'
                                      }`}
                                    >
                                      {sourceLabel}
                                    </span>
                                    <span className="inline-block px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold">
                                      {goal.recommendationLabel} · {goal.durationMinutes}
                                    </span>
                                  </div>
                                  <h4 className="text-xs font-black text-slate-900 mt-1 leading-snug">
                                    {goal.taskTitle}
                                  </h4>
                                </div>
                                {isApproved && (
                                  <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-black shrink-0">
                                    Onaylandı
                                  </span>
                                )}
                              </div>

                              {/* 7-day student check-in strip */}
                              <div className="grid grid-cols-7 gap-1 pt-1">
                                {last7Days.map((day) => {
                                  const entry = checkIns[day.dateStr];
                                  const statusMeta = entry
                                    ? STUDENT_DAILY_STATUS_META[entry.status]
                                    : null;
                                  return (
                                    <div
                                      key={day.dateStr}
                                      title={
                                        entry
                                          ? `${day.dateStr}: ${statusMeta?.label}${entry.feedback ? ` — ${entry.feedback}` : ''}`
                                          : `${day.dateStr}: İşaretlenmedi`
                                      }
                                      className={`rounded-lg border px-1 py-1.5 text-center tabular-nums ${
                                        entry
                                          ? statusMeta?.badgeClass
                                          : day.isToday
                                            ? 'bg-white border-blue-300 text-blue-700'
                                            : 'bg-white border-slate-200 text-slate-400'
                                      }`}
                                    >
                                      <div className="text-[9px] font-bold">{day.dayShort}</div>
                                      <div className="text-[10px] font-black">{day.dayNum}</div>
                                    </div>
                                  );
                                })}
                              </div>

                              {goal.safetyNote && (
                                <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 text-[11px] text-amber-900 leading-relaxed">
                                  {goal.safetyNote}
                                </div>
                              )}
                            </div>

                            {/* Parent Approval Box */}
                            <div className="pt-2.5 border-t border-slate-200/80 space-y-2">
                              <input
                                type="text"
                                value={
                                  approvalNoteDrafts[goal.id] ??
                                  goal.parentApprovalNote ??
                                  ''
                                }
                                onChange={(e) =>
                                  setApprovalNoteDrafts((prev) => ({
                                    ...prev,
                                    [goal.id]: e.target.value.slice(0, 300)
                                  }))
                                }
                                placeholder="Kısa veli onay / teşvik notu..."
                                className="w-full px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-700 outline-none focus:border-blue-500"
                              />
                              <button
                                type="button"
                                disabled={yasamSavingId === goal.id}
                                onClick={() => handleApproveDailyGoal(goal.id)}
                                className={`w-full py-2 rounded-xl text-xs font-bold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 ${
                                  isApproved
                                    ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
                                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                }`}
                              >
                                {yasamSavingId === goal.id ? (
                                  <Loader2 size={14} className="animate-spin" />
                                ) : (
                                  <CheckCircle2 size={14} />
                                )}
                                {isApproved ? 'Veli Onayını Güncelle' : 'Görevi Onayla'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Section B: 5 Categories / 28 Competencies Observation Matrix */}
                <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-black text-slate-900">
                        5 Kategori · 28 Yaşam Becerisi Gözlem Listesi
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        <strong>Aile Hayatım</strong> ve <strong>Kişisel Bakım ve Hijyen</strong> kategorilerini değerlendirebilirsiniz. Diğer 3 kategori Şube Rehber Öğretmeni değerlendirmesi olarak salt-okunur görünür.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] font-bold shrink-0">
                      <span className="px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 border border-teal-200">
                        Veli: 2 Kategori
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-800 border border-indigo-200">
                        Şube Rehber Öğrt.: 3 Kategori
                      </span>
                    </div>
                  </div>

                  {/* Category Filter Pills */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setYasamCategoryFilter('all')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                        yasamCategoryFilter === 'all'
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      Tümü ({activeYasamCompetencies.length})
                    </button>
                    {activeYasamCategories.map((cat) => {
                      const active = yasamCategoryFilter === cat.id;
                      const isParentCat = getYasamCategoryEvaluatorRole(cat.id) === 'parent';
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setYasamCategoryFilter(cat.id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                            active
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {!isParentCat && <Lock size={11} className={active ? 'text-blue-100' : 'text-indigo-500'} />}
                          <span>{cat.shortTitle}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Competency Rows */}
                  <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-2xl overflow-hidden">
                    {filteredCompetencies.map((comp) => {
                      const obs = yasamRecord.observations?.[comp.id];
                      const currentStatus = obs?.currentStatus;
                      const pekistirildi = isCompetencyPekistirildi(obs);
                      const isActiveGoal = (yasamRecord.activeGoals || []).some(
                        (g) => g.competencyId === comp.id
                      );
                      const catDef = YASAM_CATEGORIES.find((c) => c.id === comp.categoryId);
                      const evaluatorRole = getYasamCategoryEvaluatorRole(comp.categoryId);
                      const isParentEditable = evaluatorRole === 'parent';
                      const recordedStatusMeta = currentStatus ? OBSERVATION_STATUS_META[currentStatus] : null;

                      return (
                        <div
                          key={comp.id}
                          className={`p-4 space-y-3 ${
                            isParentEditable ? 'bg-white hover:bg-slate-50/40' : 'bg-slate-50/55'
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                            <div className="space-y-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[11px] font-black text-slate-400 tabular-nums">
                                  #{comp.orderNo}
                                </span>
                                <span className="text-sm font-black text-slate-900">
                                  {comp.title}
                                </span>
                                {catDef && (
                                  <span
                                    className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${catDef.accentBg} ${catDef.accentText} ${catDef.accentBorder}`}
                                  >
                                    {catDef.title}
                                  </span>
                                )}
                                <span
                                  className={`px-2 py-0.5 rounded-md border text-[10px] font-extrabold inline-flex items-center gap-1 ${
                                    isParentEditable
                                      ? 'bg-teal-50 text-teal-800 border-teal-200'
                                      : 'bg-indigo-50 text-indigo-800 border-indigo-200'
                                  }`}
                                >
                                  {!isParentEditable && <Lock size={10} />}
                                  {getYasamEvaluatorRoleLabel(evaluatorRole)}
                                </span>
                                {pekistirildi && (
                                  <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-black inline-flex items-center gap-1">
                                    <Sparkles size={11} /> Pekiştirildi
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-500">{comp.summary}</p>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {obs?.observationDate && (
                                <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                                  Son: {formatShortTrDate(obs.observationDate)}
                                </span>
                              )}
                              {isParentEditable && !isActiveGoal && (
                                <button
                                  type="button"
                                  disabled={
                                    yasamSavingId === comp.id ||
                                    (yasamRecord.activeGoals || []).length >= maxActiveYasamGoals
                                  }
                                  onClick={() => handleAddYasamMicroGoal(comp.id)}
                                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-600 text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-40"
                                >
                                  + Göreve Ekle
                                </button>
                              )}
                            </div>
                          </div>

                          {isParentEditable ? (
                            <>
                              {/* 5 Observation Status Buttons (Parent Editable) */}
                              <div className="flex flex-wrap items-center gap-1.5">
                                {OBSERVATION_ORDER.map((statusId) => {
                                  const meta = OBSERVATION_STATUS_META[statusId];
                                  const selected = currentStatus === statusId;
                                  return (
                                    <button
                                      key={statusId}
                                      type="button"
                                      disabled={yasamSavingId === comp.id}
                                      onClick={() => handleSelectYasamStatus(comp.id, statusId)}
                                      className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer disabled:opacity-60 ${
                                        selected
                                          ? meta.activeBtnClass
                                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                      }`}
                                    >
                                      {meta.label}
                                    </button>
                                  );
                                })}
                              </div>

                              {/* Optional Parent Note */}
                              <div className="flex items-center gap-2">
                                <input
                                  type="text"
                                  value={yasamNoteDrafts[comp.id] ?? obs?.parentNote ?? ''}
                                  onChange={(e) =>
                                    setYasamNoteDrafts((prev) => ({
                                      ...prev,
                                      [comp.id]: e.target.value.slice(0, 400)
                                    }))
                                  }
                                  onBlur={() => {
                                    if (
                                      currentStatus &&
                                      yasamNoteDrafts[comp.id] !== undefined &&
                                      yasamNoteDrafts[comp.id].trim() !== (obs?.parentNote || '').trim()
                                    ) {
                                      handleSelectYasamStatus(comp.id, currentStatus);
                                    }
                                  }}
                                  placeholder="Ev içi gözlem notu ekleyin (isteğe bağlı)..."
                                  className="flex-1 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-700 outline-none focus:bg-white focus:border-blue-500"
                                />
                                {yasamSavingId === comp.id && (
                                  <Loader2 size={15} className="animate-spin text-blue-600 shrink-0" />
                                )}
                              </div>
                            </>
                          ) : (
                            /* Read-only Class Advisor Evaluation Display */
                            <div className="rounded-xl bg-white border border-indigo-100 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[11px] font-bold text-slate-500">
                                  Şube Rehber Öğretmeni Gözlemi:
                                </span>
                                {recordedStatusMeta ? (
                                  <span className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-extrabold ${recordedStatusMeta.badgeClass}`}>
                                    {recordedStatusMeta.label}
                                  </span>
                                ) : (
                                  <span className="text-slate-400 font-semibold italic">
                                    Henüz Şube Rehber Öğretmeni tarafından değerlendirilmedi
                                  </span>
                                )}
                              </div>
                              {obs?.parentNote && (
                                <span className="text-[11px] text-slate-600 font-medium">
                                  Not: “{obs.parentNote}”
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* =============================================================== */}
            {/* TAB 3: TALEBE PROFİLİ (%30 VELİ PUANI)                          */}
            {/* =============================================================== */}
            {activeTab === 'talebe' && (
              <div className="space-y-6 animate-in fade-in duration-300">
                {/* 360° Overview Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
                  <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-1">
                    <div className="text-[11px] font-bold text-slate-400 uppercase">
                      Öğretmen Ortalaması (%50)
                    </div>
                    <div className="text-2xl font-black text-slate-900">
                      {formatTrScore(talebeMetrics.teacherAvg)}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {talebeMetrics.teacherRatedCount} / 15 görev değerlendirildi
                    </div>
                  </div>

                  <div className="bg-blue-50/70 rounded-2xl border border-blue-200 p-4 space-y-1">
                    <div className="text-[11px] font-bold text-blue-700 uppercase">
                      Veli Gözlem Puanı (%30)
                    </div>
                    <div className="text-2xl font-black text-blue-900">
                      {formatTrScore(talebeMetrics.parentScoreRaw)}
                    </div>
                    <div className="text-[11px] text-blue-700 font-medium">
                      {talebeMetrics.parentScoreRaw !== null
                        ? '360° hesaplamaya dahil'
                        : 'Henüz girilmedi (öğretmen ort. baz alınır)'}
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-1">
                    <div className="text-[11px] font-bold text-slate-400 uppercase">
                      Öğrenci Öz Değ. (%20)
                    </div>
                    <div className="text-2xl font-black text-slate-900">
                      {formatTrScore(talebeMetrics.studentScoreRaw)}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {talebeMetrics.studentRatedCount} / 15 öz değerlendirme
                    </div>
                  </div>

                  <div className={`rounded-2xl border p-4 space-y-1 ${talebeMetrics.level.surfaceClass}`}>
                    <div className="text-[11px] font-bold uppercase text-slate-600">
                      360° Ağırlıklı Puan
                    </div>
                    <div className={`text-2xl font-black ${talebeMetrics.level.textClass}`}>
                      {formatTrScore(talebeMetrics.weightedScore)}
                    </div>
                    <div className={`text-xs font-extrabold ${talebeMetrics.level.textClass}`}>
                      {talebeMetrics.level.label}
                    </div>
                  </div>
                </div>

                {/* Parent Score & Note Entry Card */}
                <form
                  onSubmit={handleSaveTalebeParentScore}
                  className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-5"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-2xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0">
                      <Award size={22} />
                    </div>
                    <div>
                      <h2 className="text-base sm:text-lg font-black text-slate-900">
                        Veli Değerlendirme Puanı (%30) ve Ev Gözlem Notu
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                        Çocuğunuzun çalışma disiplini, soru sorma cesareti, kitap okuma alışkanlığı ve sorumluluk bilincini 1–3 ölçeğinde değerlendirin. Kaydettiğiniz puan öğretmenin 360° Talebe Profili tablosuna otomatik yansır.
                      </p>
                    </div>
                  </div>

                  {/* Quick 1-2-3 Scale Buttons */}
                  <div className="space-y-2">
                    <label className="text-xs font-black text-slate-700 block">
                      Hızlı Düzey Seçimi (1 – 3 Ölçeği)
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {([1, 2, 3] as TalebeScaleScore[]).map((sc) => {
                        const meta = TALEBE_SCALE_META[sc];
                        const numericVal = Number(talebeScoreInput.replace(',', '.'));
                        const isPicked = Number.isFinite(numericVal) && numericVal === sc;
                        return (
                          <button
                            key={sc}
                            type="button"
                            onClick={() => setTalebeScoreInput(String(sc))}
                            className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                              isPicked
                                ? meta.activeBtnClass
                                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            <div className="text-sm font-black tabular-nums">
                              {sc} · {meta.label}
                            </div>
                            <div
                              className={`text-[11px] mt-0.5 ${
                                isPicked ? 'text-white/90' : 'text-slate-500'
                              }`}
                            >
                              {sc === 1
                                ? 'Destek ve yakın takip gerekiyor'
                                : sc === 2
                                  ? 'Gelişme gösteriyor, teşvikle ilerliyor'
                                  : 'İstikrarlı ve sorumluluk bilinci yüksek'}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-700 block">
                        Hassas Veli Puanı (1,00 – 3,00)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={3}
                        step={0.1}
                        value={talebeScoreInput}
                        onChange={(e) => setTalebeScoreInput(e.target.value)}
                        placeholder="Örn: 2.5"
                        className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-black text-slate-900 outline-none focus:bg-white focus:border-blue-500 tabular-nums"
                      />
                      <p className="text-[11px] text-slate-500">
                        İsterseniz ara değer (ör. 2,5) girebilirsiniz.
                      </p>
                    </div>

                    <div className="md:col-span-2 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-slate-700">
                          Kısa Veli Gözlem Notu
                        </label>
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          {talebeNoteInput.length} / 600
                        </span>
                      </div>
                      <textarea
                        rows={3}
                        value={talebeNoteInput}
                        onChange={(e) => setTalebeNoteInput(e.target.value.slice(0, 600))}
                        placeholder="Evdeki çalışma alışkanlıkları, güçlü yönleri veya öğretmenin dikkatine sunmak istediğiniz kısa gözleminizi yazın..."
                        className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 outline-none focus:bg-white focus:border-blue-500 resize-none"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                    <div className="text-xs text-slate-500">
                      {talebeRecord.parentUpdatedAt ? (
                        <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
                          <CheckCircle2 size={14} />
                          Son güncelleme:{' '}
                          {new Date(talebeRecord.parentUpdatedAt).toLocaleString('tr-TR', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </span>
                      ) : (
                        'Kaydettiğiniz puan anında öğretmenin 360° tablosuna yansır.'
                      )}
                    </div>
                    <button
                      type="submit"
                      disabled={isSavingTalebe}
                      className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {isSavingTalebe ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <Save size={15} />
                      )}
                      Veli Puanını Kaydet
                    </button>
                  </div>
                </form>

                {/* Read-only 6 Dimensions & Teacher/Student Notes */}
                <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-4">
                  <h3 className="text-sm font-black text-slate-900">
                    6 Boyut Özeti (Okul Gözlemi)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 tabular-nums">
                    {activeTalebeDimensions.map((dim) => {
                      const val = talebeMetrics.dimensions[dim.id];
                      return (
                        <div
                          key={dim.id}
                          className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-3.5 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-blue-700">
                              {dim.id} · %{dim.weightPercent}
                            </div>
                            <div className="text-xs font-extrabold text-slate-900 truncate">
                              {dim.title}
                            </div>
                          </div>
                          <span className="px-2.5 py-1 rounded-xl bg-white border border-slate-200 text-sm font-black text-slate-900 shrink-0">
                            {formatTrScore(val)}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {talebeRecord.teacherNote && (
                    <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-700 leading-relaxed">
                      <strong className="font-extrabold text-slate-900">Öğretmen Gözlem Notu: </strong>
                      {talebeRecord.teacherNote}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* =============================================================== */}
            {/* TAB 4: DUYURULAR & İLERLEME (Duyurular, Ödevler, Rahle Özeti)   */}
            {/* =============================================================== */}
            {activeTab === 'duyuru' && (
              <div className="space-y-6 animate-in fade-in duration-300">
                {/* Student-Specific Chronological Homework & Accuracy Tracker */}
                <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <h2 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                        <BookOpen size={19} className="text-indigo-600" />
                        Ödev &amp; Görev Takibi ({cleanChildName})
                      </h2>
                      <p className="text-xs text-slate-500">
                        {childClassDisplay} · Sadece bu öğrenciye atanan ödevler kronolojik olarak ve doğru/yanlış oranlarıyla listelenir.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setHwSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer shrink-0"
                    >
                      <ArrowUpDown size={14} className="text-indigo-600" />
                      {hwSortOrder === 'desc' ? 'En Yeni → En Eski' : 'En Eski → En Yeni'}
                    </button>
                  </div>

                  {/* Per-Student Homework KPI Summary */}
                  {parentHomework.summary.total > 0 && (
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
                      <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                        <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                          Toplam Ödev
                        </div>
                        <div className="text-xl font-black text-slate-900 mt-0.5">
                          {parentHomework.summary.total}
                        </div>
                        <div className="text-[11px] font-semibold text-slate-500">
                          {parentHomework.summary.completionRate !== null
                            ? `%${parentHomework.summary.completionRate} tamamlandı`
                            : 'Kayıt yok'}
                        </div>
                      </div>

                      <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-3.5">
                        <div className="text-[10px] font-bold uppercase tracking-wide text-emerald-700">
                          Yapılan
                        </div>
                        <div className="text-xl font-black text-emerald-900 mt-0.5">
                          {parentHomework.summary.completed}
                        </div>
                        <div className="text-[11px] font-semibold text-emerald-700">
                          {parentHomework.summary.inProgress > 0
                            ? `${parentHomework.summary.inProgress} devam ediyor`
                            : 'Tamamlanan görev'}
                        </div>
                      </div>

                      <div className="rounded-2xl border border-rose-200/80 bg-rose-50/50 p-3.5">
                        <div className="text-[10px] font-bold uppercase tracking-wide text-rose-700">
                          Yapılmayan
                        </div>
                        <div className="text-xl font-black text-rose-900 mt-0.5">
                          {parentHomework.summary.overdue + parentHomework.summary.pending}
                        </div>
                        <div className="text-[11px] font-semibold text-rose-700">
                          {parentHomework.summary.overdue} süresi geçti · {parentHomework.summary.pending} bekliyor
                        </div>
                      </div>

                      <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/50 p-3.5">
                        <div className="text-[10px] font-bold uppercase tracking-wide text-indigo-700">
                          Doğru / Yanlış Oranı
                        </div>
                        {parentHomework.summary.overallCorrectPercent !== null ? (
                          <>
                            <div className="flex items-baseline gap-2 mt-0.5">
                              <span className="text-lg font-black text-emerald-700">
                                %{parentHomework.summary.overallCorrectPercent} D
                              </span>
                              <span className="text-sm font-black text-rose-600">
                                %{parentHomework.summary.overallIncorrectPercent ?? 0} Y
                              </span>
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-rose-200 overflow-hidden flex mt-1.5">
                              <div
                                className="h-full bg-emerald-500 transition-all"
                                style={{ width: `${parentHomework.summary.overallCorrectPercent}%` }}
                              />
                            </div>
                            {parentHomework.summary.totalAttempts > 0 && (
                              <div className="text-[10px] font-semibold text-slate-500 mt-1">
                                {parentHomework.summary.totalCorrect} doğru · {parentHomework.summary.totalIncorrect} yanlış
                              </div>
                            )}
                          </>
                        ) : (
                          <>
                            <div className="text-lg font-black text-slate-400 mt-0.5">—</div>
                            <div className="text-[11px] text-slate-500">Henüz çözülen soru yok</div>
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Filter Strip */}
                  {parentHomework.rows.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          { id: 'all', label: `Tümü (${parentHomework.rows.length})` },
                          { id: 'completed', label: `Yapıldı (${parentHomework.summary.completed})` },
                          ...(parentHomework.summary.inProgress > 0
                            ? [{ id: 'in_progress', label: `Devam Ediyor (${parentHomework.summary.inProgress})` }]
                            : []),
                          {
                            id: 'not_done',
                            label: `Yapılmadı / Bekliyor (${parentHomework.summary.overdue + parentHomework.summary.pending})`,
                          },
                          ...(hwKindCounts.kelime > 0
                            ? [{ id: 'kelime', label: `Kelimelik (${hwKindCounts.kelime})` }]
                            : []),
                          ...(hwKindCounts.pdf > 0
                            ? [{ id: 'pdf', label: `PDF (${hwKindCounts.pdf})` }]
                            : []),
                          ...(hwKindCounts.gk > 0
                            ? [{ id: 'gk', label: `Genel Kültür (${hwKindCounts.gk})` }]
                            : []),
                        ] as Array<{ id: HomeworkFilterId; label: string }>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setHwFilter(opt.id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                            hwFilter === opt.id
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {parentHomework.rows.length === 0 ? (
                    <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-6 text-center text-xs text-slate-500">
                      {cleanChildName} adlı öğrenciye tanımlı herhangi bir ödev kaydı bulunmuyor.
                    </div>
                  ) : filteredHomeworkRows.length === 0 ? (
                    <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-6 text-center text-xs text-slate-500">
                      Seçili filtreye uygun ödev bulunamadı.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-2xl overflow-hidden">
                      {filteredHomeworkRows.map((row) => {
                        const statusStyle =
                          row.status === 'completed'
                            ? {
                                badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                                icon: <CheckCircle2 size={13} className="shrink-0" />,
                              }
                            : row.status === 'in_progress'
                              ? {
                                  badge: 'bg-blue-50 text-blue-700 border-blue-200',
                                  icon: <Clock size={13} className="shrink-0" />,
                                }
                              : row.status === 'overdue'
                                ? {
                                    badge: 'bg-rose-50 text-rose-700 border-rose-200',
                                    icon: <XCircle size={13} className="shrink-0" />,
                                  }
                                : {
                                    badge: 'bg-amber-50 text-amber-800 border-amber-200',
                                    icon: <AlertCircle size={13} className="shrink-0" />,
                                  };

                        const kindBadgeClass =
                          row.kind === 'kelime'
                            ? 'bg-purple-50 text-purple-700 border-purple-200'
                            : row.kind === 'pdf'
                              ? 'bg-orange-50 text-orange-700 border-orange-200'
                              : row.kind === 'gk'
                                ? 'bg-teal-50 text-teal-700 border-teal-200'
                                : 'bg-slate-100 text-slate-700 border-slate-200';

                        const formatDateTr = (iso?: string) => {
                          if (!iso) return '';
                          const raw = String(iso).trim();
                          const d = /^\d{4}-\d{2}-\d{2}$/.test(raw)
                            ? new Date(`${raw}T12:00:00`)
                            : new Date(raw);
                          if (Number.isNaN(d.getTime())) return raw;
                          return d.toLocaleDateString('tr-TR', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                          });
                        };

                        const hasScores = row.correctPercent !== null;

                        return (
                          <div key={row.id} className="p-4 sm:p-5 bg-white hover:bg-slate-50/40 transition-colors space-y-3">
                            <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                              <div className="space-y-1.5 min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold ${kindBadgeClass}`}>
                                    {row.kindLabel}
                                  </span>
                                  {row.subject && row.subject !== row.title && row.subject !== row.kindLabel && (
                                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold">
                                      {row.subject}
                                    </span>
                                  )}
                                  {row.createdAt && (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 tabular-nums">
                                      <Calendar size={11} />
                                      Veriliş: {formatDateTr(row.createdAt)}
                                    </span>
                                  )}
                                  {row.dueDate && (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 tabular-nums">
                                      · Son: {formatDateTr(row.dueDate)}
                                    </span>
                                  )}
                                </div>

                                <div className="text-sm sm:text-[15px] font-black text-slate-900 leading-snug">
                                  {row.title}
                                </div>

                                {row.description && (
                                  <p className="text-xs text-slate-500 line-clamp-2">{row.description}</p>
                                )}
                              </div>

                              <div className="flex flex-wrap md:flex-col items-start md:items-end gap-1.5 shrink-0">
                                <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-extrabold border whitespace-nowrap ${statusStyle.badge}`}>
                                  {statusStyle.icon}
                                  {row.statusLabel}
                                </span>
                                {row.completedAt && (
                                  <span className="text-[11px] font-medium text-slate-400 tabular-nums">
                                    {row.isDone ? 'Teslim' : 'Son çalışma'}: {formatDateTr(row.completedAt)}
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Completion & Accuracy Breakdown */}
                            <div className="flex flex-col lg:flex-row lg:items-center gap-3 pt-2.5 border-t border-slate-100 tabular-nums">
                              {/* Progress / Completion */}
                              <div className="flex items-center gap-2.5 lg:w-52 shrink-0">
                                <div className="flex-1">
                                  <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                                    <span className="text-slate-500">Tamamlanma</span>
                                    <span className="text-slate-800">%{row.completionPercent}</span>
                                  </div>
                                  <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                    <div
                                      className={`h-full rounded-full transition-all ${
                                        row.isDone ? 'bg-emerald-500' : row.completionPercent > 0 ? 'bg-blue-500' : 'bg-slate-200'
                                      }`}
                                      style={{ width: `${row.completionPercent}%` }}
                                    />
                                  </div>
                                </div>
                              </div>

                              {/* Accuracy (Correct / Incorrect / Unanswered) */}
                              <div className="flex-1 min-w-0">
                                {hasScores ? (
                                  <div className="space-y-1.5">
                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold">
                                      <span className="text-emerald-700">
                                        Doğru: %{row.correctPercent}
                                        {row.attemptsCount > 0 || row.correctCount > 0 ? ` (${row.correctCount})` : ''}
                                      </span>
                                      <span className="text-rose-600">
                                        Yanlış: %{row.incorrectPercent ?? 0}
                                        {row.attemptsCount > 0 || row.incorrectCount > 0 ? ` (${row.incorrectCount})` : ''}
                                      </span>
                                      {row.unansweredCount > 0 && (row.unansweredPercent ?? 0) > 0 && (
                                        <span className="text-slate-500">
                                          Boş: %{row.unansweredPercent} ({row.unansweredCount})
                                        </span>
                                      )}
                                      {row.totalQuestions > 0 && (
                                        <span className="text-[11px] font-semibold text-slate-400">
                                          Toplam {row.totalQuestions} soru
                                        </span>
                                      )}
                                    </div>
                                    <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden flex">
                                      <div
                                        className="h-full bg-emerald-500 transition-all"
                                        style={{ width: `${row.correctPercent ?? 0}%` }}
                                        title={`Doğru: %${row.correctPercent ?? 0}`}
                                      />
                                      <div
                                        className="h-full bg-rose-500 transition-all"
                                        style={{ width: `${row.incorrectPercent ?? 0}%` }}
                                        title={`Yanlış: %${row.incorrectPercent ?? 0}`}
                                      />
                                      {(row.unansweredPercent ?? 0) > 0 && (
                                        <div
                                          className="h-full bg-slate-300 transition-all"
                                          style={{ width: `${row.unansweredPercent}%` }}
                                          title={`Boş: %${row.unansweredPercent}`}
                                        />
                                      )}
                                    </div>
                                  </div>
                                ) : row.kind === 'pdf' && !row.hasInteractiveKey ? (
                                  <span className="text-xs font-semibold text-slate-500">
                                    {row.isDone
                                      ? 'PDF ödevi incelendi ve tamamlandı (otomatik cevap anahtarı yok).'
                                      : row.status === 'in_progress'
                                        ? 'PDF üzerinde çalışılıyor (öğretmen incelemeli).'
                                        : 'Henüz başlanmadı.'}
                                  </span>
                                ) : (
                                  <div className="text-xs font-medium text-slate-400">
                                    {row.totalQuestions > 0
                                      ? `Henüz cevaplanmadı · ${row.totalQuestions} soru`
                                      : 'Henüz cevaplanmadı'}
                                  </div>
                                )}
                              </div>
                            </div>

                            {row.studentNote && (
                              <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2 text-[11px] text-slate-600">
                                <span className="font-bold text-slate-700">Öğrenci Notu: </span>
                                {row.studentNote}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* School / Course Announcements */}
                <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                      <Megaphone size={18} className="text-blue-600" />
                      Okul &amp; Kurs Duyuruları
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs font-bold tabular-nums">
                      {visibleAnnouncements.length} Duyuru
                    </span>
                  </div>

                  {visibleAnnouncements.length === 0 ? (
                    <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-6 text-center text-xs text-slate-500">
                      Şu anda yayınlanmış aktif bir okul veya kurs duyurusu bulunmuyor.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {visibleAnnouncements.map((ann) => (
                        <div
                          key={ann.id}
                          className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2">
                              {ann.pinned && <Pin size={13} className="text-blue-600 shrink-0" />}
                              <h3 className="text-sm font-black text-slate-900">{ann.title}</h3>
                            </div>
                            <span className="text-[11px] font-semibold text-slate-400">
                              {ann.source}
                              {ann.date
                                ? ` · ${new Date(ann.date).toLocaleDateString('tr-TR')}`
                                : ''}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-wrap">
                            {ann.message}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>


                {/* Rahle Hafızlık & Yüzünden Summary (STRICTLY hidden unless student is enrolled in Rahle/hafızlık) */}
                {isStudentInRahle && (
                  <div className="bg-white rounded-3xl border border-amber-200/80 p-5 sm:p-6 space-y-4">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                        <BookMarked size={18} className="text-amber-600" />
                        Rahle Hafızlık &amp; Yüzünden Özeti
                      </h2>
                      {rahleProfile?.status && (
                        <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold">
                          {rahleProfile.status === 'mezun'
                            ? 'Mezun'
                            : rahleProfile.status === 'ayrildi'
                            ? 'Ayrıldı'
                            : rahleProfile.status === 'onay_bekliyor'
                            ? 'Onay Bekliyor'
                            : 'Devam Ediyor'}
                        </span>
                      )}
                    </div>

                    {rahleSummaryExtra.loading ? (
                      <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-400">
                        <Loader2 size={16} className="animate-spin text-amber-600" />
                        Rahle kayıtları yükleniyor...
                      </div>
                    ) : !rahleProfile && !rahleSummaryExtra.yuzundenStage && rahleSummaryExtra.sureDuaTotal === 0 ? (
                      <div className="rounded-2xl bg-amber-50/40 border border-amber-100 p-5 text-xs text-slate-600">
                        Bu öğrenci için henüz kayıtlı bir Rahle hafızlık veya yüzünden takip verisi bulunmuyor.
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
                          <div className="rounded-2xl bg-amber-50/60 border border-amber-200/80 p-3.5">
                            <div className="text-[10px] font-bold uppercase text-amber-800">
                              Aktif Dönüş
                            </div>
                            <div className="text-xl font-black text-amber-950 mt-0.5">
                              {rahleProfile?.kacinciDonuste || 1}. Dönüş
                            </div>
                            <div className="text-[11px] text-amber-800">
                              Günlük {rahleProfile?.kacSayfaylaGidiyor || 1} sayfa
                            </div>
                          </div>

                          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5">
                            <div className="text-[10px] font-bold uppercase text-slate-500">
                              Tamamlanan Sayfa
                            </div>
                            <div className="text-xl font-black text-slate-900 mt-0.5">
                              {rahleStats?.totalMemorizedPages ?? 0}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {rahleStats?.completedTurns ?? 0} dönüş · %{rahleStats?.percentage ?? 0}
                            </div>
                          </div>

                          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5">
                            <div className="text-[10px] font-bold uppercase text-slate-500">
                              Sure / Dua Ezberi
                            </div>
                            <div className="text-xl font-black text-slate-900 mt-0.5">
                              {rahleSummaryExtra.sureDuaDone} / {rahleSummaryExtra.sureDuaTotal}
                            </div>
                            <div className="text-[11px] text-slate-500">Tamamlanan ezber</div>
                          </div>

                          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5">
                            <div className="text-[10px] font-bold uppercase text-slate-500">
                              Yüzünden Hazırlık
                            </div>
                            <div className="text-sm font-black text-slate-900 mt-1">
                              {rahleSummaryExtra.yuzundenStage || 'Kayıt Yok'}
                            </div>
                          </div>
                        </div>

                        {recentRahleEntries.length > 0 && (
                          <div className="space-y-2">
                            <div className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
                              <Clock size={14} className="text-amber-600" />
                              Son Günlük Ders Kayıtları
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                              {recentRahleEntries.map((entry) => {
                                const statusLabels: Record<string, string> = {
                                  okudu: 'Ders Verdi',
                                  yuzune_okudu: 'Yüzüne Okudu',
                                  kaldi: 'Kaldı',
                                  tatil: 'Tatil',
                                  izinli: 'İzinli',
                                  hasta: 'Hasta',
                                  gelmedi: 'Gelmedi',
                                  pazar: 'Pazar',
                                  kayitsiz_sure: 'Kayıtsız'
                                };
                                return (
                                  <div
                                    key={entry.date}
                                    className="rounded-xl border border-slate-200/80 bg-slate-50/50 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                                  >
                                    <div>
                                      <div className="font-bold text-slate-900 tabular-nums">
                                        {formatShortTrDate(entry.date)}
                                      </div>
                                      <div className="text-[11px] text-slate-500">
                                        {entry.cuzNo ? `${entry.cuzNo}. Cüz` : ''}
                                        {entry.pageNo ? ` · S.${entry.pageNo}` : ''}
                                        {entry.status
                                          ? ` · ${statusLabels[entry.status] || entry.status}`
                                          : ''}
                                      </div>
                                    </div>
                                    {entry.teacherNote && (
                                      <span
                                        title={entry.teacherNote}
                                        className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-semibold text-slate-600 max-w-[120px] truncate"
                                      >
                                        {entry.teacherNote}
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Security Assurance Footer */}
                <div className="flex items-center justify-center gap-2 text-[11px] text-slate-400 pt-2">
                  <ShieldCheck size={14} className="text-emerald-600" />
                  <span>
                    Bu panel yalnızca eşleştirilmiş öğrenciniz ({cleanChildName}) için yetkilendirilmiştir.
                  </span>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
};
