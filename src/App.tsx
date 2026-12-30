import React, { useState, useEffect, useRef, useCallback, useMemo, Suspense } from 'react';
import { lazyWithRetry } from './utils/lazyWithRetry';
import { Login } from './components/Login';
import { INITIAL_SURVEY_FORMS_CONFIG } from './lib/surveyForms';
import { DBPatches } from './components/DBPatches';
import { Toast, ConfirmModal, PromptModal } from './components/ui/Modals';
import { SkeletonLoader } from './components/ui/SkeletonLoader';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { ConnectionStatusBanner } from './components/ui/ConnectionStatusBanner';
import { StudentQuickNavBar } from './components/ui/StudentQuickNavBar';
import { StaffNotificationsPopover } from './components/ui/StaffNotificationsPopover';
import { StudentTodayStrip } from './components/student/StudentTodayStrip';
import { TeacherTodayStrip } from './components/ui/TeacherTodayStrip';
import { GroupedProjectNav } from './components/ui/GroupedProjectNav';
import { 
    INITIAL_CLASS_DATA, INITIAL_CATEGORIES, INITIAL_USERS, INITIAL_DEV_CARD_CONFIG, 
    INITIAL_FORM_CONFIGS, INITIAL_BEHAVIOR_CONFIG, INITIAL_TEACHER_TASK_TYPES, 
    INITIAL_TEACHER_RUBRICS, INITIAL_TEACHER_YEARLY_TASKS, INITIAL_CATEGORY_TASKS, INITIAL_SUCCESS_DESCRIPTIONS, 
    INITIAL_REMEDIAL_TASKS, INITIAL_REMEDIAL_PROBLEMS, INITIAL_ASSIGNMENT_GROUPS, INITIAL_UNCOMPLETED_REASONS
} from './lib/constants';
import { 
    LogOut, School, Shield, Users, BookOpen, Activity, FileText, 
    BarChart2, Settings, Share2, Menu, X, ChevronLeft, ChevronRight, Home, User, Lightbulb, Target, Globe, Zap,
    Archive, Calendar, Compass, LayoutDashboard, Award, BookmarkCheck, Grid, BookCheck, CalendarDays,
    FileSpreadsheet, Timer, Sparkles, Search, ClipboardCheck, Clock, Feather, ScrollText, Trophy, Languages, GraduationCap, Crown, HeartHandshake, TableProperties, RefreshCw, MessageSquare
} from 'lucide-react';
import { calculateDefaultAcademicYear } from './lib/academicYearService';
import { inferStudentGender, parseStudentGenderToken, parseStudentInputEntry, doesExamFeedbackMatchStudent, doesGuidanceAssignmentApplyToStudent, doesAssignmentApplyToStudent, isSameStudent } from './lib/utils';
import {
    buildTaskEvaluationMutation,
    deepMergeStudentEvaluation,
    getEvaluationDocId,
    getStudentEvaluationRecord,
} from './utils/evaluationHelpers';
import { RahleIcon } from './components/rahle/RahleIcon';
import type { MotivationThemeClasses } from './utils/rahleMotivation';
import { getRecentStudents, recordRecentStudent, resolveStudentClassFromMap, RECENT_STUDENTS_EVENT } from './utils/recentStudents';
import { buildUserAccessContext, canStaffAccessTab, getFirstAllowedStaffTab, filterClassesMapToAdvisorScope } from './utils/accessControl';
import { addDoc, arrayRemove, arrayUnion, collection, deleteDoc, deleteField, doc, getDoc, getDocs, increment, onSnapshot, query, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';
import { app, db } from './lib/firebase';
import { getCachedDoc, getCachedCollection, invalidateFirestoreCache } from './utils/firestoreCache';
import { estimateOpsForAuditAction, trackFirestoreDelete, trackFirestoreRead, trackFirestoreWrite } from './utils/firebaseUsageTracker';
import {
  computeRegionalAggregateStats,
  computeSingleSchoolStats,
  doesRosterEntryMatchStudent,
  extractSchoolClassesMap,
  normalizeClassNameKey,
  removeStudentFromClassesMap,
} from './utils/schoolStatsHelper';
import { isParentRole } from './utils/parentAccountService';
import { canSchoolUseDemoData } from './utils/studentIdentity';
import { resolveStudentVisibility, SchoolStudentVisibilitySettings } from './utils/studentVisibility';
import { ArifModuleSettings as ArifModuleSettingsConfig, createDefaultArifModuleSettings, fetchArifModuleSettings } from './utils/arifModuleSettingsService';
import { AlimModuleSettings as AlimModuleSettingsConfig, createDefaultAlimModuleSettings, fetchAlimModuleSettings } from './utils/alimModuleSettingsService';
import { PusulaModuleSettings as PusulaModuleSettingsConfig, createDefaultPusulaModuleSettings, fetchPusulaModuleSettings } from './utils/pusulaModuleSettingsService';
import { RahleContentSettings as RahleContentSettingsConfig, createDefaultRahleContentSettings, fetchRahleContentSettings } from './utils/rahleContentSettingsService';
import { BranchPermissionsConfig, createEmptyBranchPermissionsConfig, subscribeBranchPermissions } from './utils/branchPermissionsService';
import { ArifRouter } from './components/routes/ArifRouter';
import { AlimRouter } from './components/routes/AlimRouter';
import { PusulaRouter } from './components/routes/PusulaRouter';
import { RahleRouter } from './components/routes/RahleRouter';
import { VeliRouter } from './components/routes/VeliRouter';

// Lazy-loaded top-level shell modules (project sub-panels are routed inside ./components/routes/*)
const SuperAdminPanel = lazyWithRetry(() => import('./components/SuperAdminPanel').then(m => ({ default: m.SuperAdminPanel })));
const RegionalDashboard = lazyWithRetry(() => import('./components/RegionalDashboard').then(m => ({ default: m.RegionalDashboard })));
const SupportTickets = lazyWithRetry(() => import('./components/SupportTickets').then(m => ({ default: m.SupportTickets })));
const EvaluationPanel = lazyWithRetry(() => import('./components/EvaluationPanel').then(m => ({ default: m.EvaluationPanel })));
const ParentPortalPanel = lazyWithRetry(() => import('./components/ParentPortalPanel').then(m => ({ default: m.ParentPortalPanel })));

type ProjectKey = 'arif' | 'alim' | 'pusula' | 'rahle' | 'veli';
const VALID_HASH_PROJECTS: ProjectKey[] = ['arif', 'alim', 'pusula', 'rahle', 'veli'];

const isTransferArchiveClassName = (className: string): boolean => {
    const normalized = String(className || '')
        .replace(/^_+/, '')
        .trim()
        .toLocaleLowerCase('tr-TR');
    return normalized.includes('nakil');
};

const parseAppHash = (rawHash: string): { project: ProjectKey | null; tab: string | null } => {
  const cleaned = (rawHash || '').replace(/^#\/?/, '').trim();
  if (!cleaned) return { project: null, tab: null };
  const parts = cleaned.split('/').filter(Boolean);
  const candidateProject = (parts[0] || '').toLowerCase() as ProjectKey;
  if (!VALID_HASH_PROJECTS.includes(candidateProject)) {
    return { project: null, tab: null };
  }
  const rawTab = parts[1] || '';
  const tab = rawTab && /^[a-zA-Z0-9_-]+$/.test(rawTab) ? rawTab : null;
  return { project: candidateProject, tab };
};

export default function App() {
  // Global State
  const [currentUser, setCurrentUser] = useState<any>(() => {
    try {
      const saved = sessionStorage.getItem('currentUser');
      return saved ? JSON.parse(saved) : null;
    } catch { return null; }
  });
  const [activeProject, setActiveProject] = useState<ProjectKey | null>(() => {
    try {
      if (sessionStorage.getItem('currentUser') && typeof window !== 'undefined') {
        const fromHash = parseAppHash(window.location.hash);
        if (fromHash.project) return fromHash.project;
      }
    } catch {}
    return (sessionStorage.getItem('activeProject') as ProjectKey | null) || null;
  });
  const [activeSchoolId, setActiveSchoolId] = useState<string>(() => {
    return sessionStorage.getItem('activeSchoolId') || "";
  });
  const [appTheme, setAppTheme] = useState('blue');
  const [studentRahleTheme, setStudentRahleTheme] = useState<MotivationThemeClasses | null>(null);
  const [appToast, setAppToast] = useState<any>({ message: null, type: 'info' });
  const [confirmModal, setConfirmModal] = useState<any>({ isOpen: false, message: '', confirmText: undefined, onConfirm: null });
  const [promptModal, setPromptModal] = useState<any>({ isOpen: false, message: '', defaultValue: '', onConfirm: null });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState(() => {
    const saved = sessionStorage.getItem('activeTab');
    try {
      const savedUserStr = sessionStorage.getItem('currentUser');
      if (savedUserStr && typeof window !== 'undefined') {
        const fromHash = parseAppHash(window.location.hash);
        if (fromHash.project && fromHash.tab) return fromHash.tab;
      }
      const user = savedUserStr ? JSON.parse(savedUserStr) : null;
      return saved || (user?.role === 'student' || user?.role === 'öğrenci' ? 'homework' : 'eval');
    } catch { return saved || 'eval'; }
  });
  const isSyncingFromHashRef = useRef(false);
  const hashSyncInitializedRef = useRef(false);
  useEffect(() => {
    if (currentUser) sessionStorage.setItem('currentUser', JSON.stringify(currentUser));
    else sessionStorage.removeItem('currentUser');
  }, [currentUser]);

  useEffect(() => {
    if (activeProject) sessionStorage.setItem('activeProject', activeProject);
    else sessionStorage.removeItem('activeProject');
  }, [activeProject]);

  useEffect(() => {
    if (activeSchoolId) sessionStorage.setItem('activeSchoolId', activeSchoolId);
    else sessionStorage.removeItem('activeSchoolId');
  }, [activeSchoolId]);

  useEffect(() => {
    if (activeTab) sessionStorage.setItem('activeTab', activeTab);
    else sessionStorage.removeItem('activeTab');
  }, [activeTab]);


  // Login State
  const [loginSchoolId, setLoginSchoolId] = useState("");
  const [loginCategory, setLoginCategory] = useState("okul");
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");

  // Data State
  const [platformLogo, setPlatformLogo] = useState(() => localStorage.getItem('maarif_platform_logo') || '');
  const [platformAnnouncement, setPlatformAnnouncement] = useState<{ text: string; isActive: boolean; updatedAt?: string; updatedBy?: string }>(() => {
    try {
      const saved = localStorage.getItem('maarif_platform_announcement');
      return saved ? JSON.parse(saved) : { text: '', isActive: true, updatedAt: '' };
    } catch {
      return { text: '', isActive: true, updatedAt: '' };
    }
  });
  const [maintenanceMode, setMaintenanceMode] = useState<{ isActive: boolean; message: string; updatedAt?: string; updatedBy?: string }>(() => {
    try {
      const saved = localStorage.getItem('maarif_maintenance_mode');
      return saved ? JSON.parse(saved) : { isActive: false, message: 'Şu anda bakım ve güncelleme çalışması yapılmaktadır.', updatedAt: '' };
    } catch {
      return { isActive: false, message: 'Şu anda bakım ve güncelleme çalışması yapılmaktadır.', updatedAt: '' };
    }
  });
  const [schools, setSchools] = useState<any[]>([]);
  const [schoolStats, setSchoolStats] = useState<any>({});
  const [isRefreshingSchoolStats, setIsRefreshingSchoolStats] = useState(false);
  const schoolsRef = useRef<any[]>([]);
  const lastStatsRefreshAtRef = useRef<number>(0);

  const refreshSchoolStats = useCallback(async (targetSchools?: any[], options?: { silent?: boolean }) => {
    const list = Array.isArray(targetSchools) && targetSchools.length > 0
      ? targetSchools
      : schoolsRef.current;
    if (!list || list.length === 0) return;

    if (!options?.silent) {
      setIsRefreshingSchoolStats(true);
    }

    try {
      const baseStats: Record<string, { studentCount: number; teacherCount: number; classCount: number; schoolCount?: number }> = {};
      list.forEach((s: any) => {
        if (s?.id) baseStats[s.id] = { studentCount: 0, teacherCount: 0, classCount: 0 };
      });

      const schoolEntities = list.filter((s: any) => s?.id && (!s.type || s.type === 'okul'));
      const BATCH_SIZE = 5;
      for (let i = 0; i < schoolEntities.length; i += BATCH_SIZE) {
        const chunk = schoolEntities.slice(i, i + BATCH_SIZE);
        await Promise.all(
          chunk.map(async (school: any) => {
            const sId = school.id;
            const sysCol = sId === 'default' ? 'system' : `system_${sId}`;
            const userCol = sId === 'default' ? 'users' : `users_${sId}`;
            try {
              const [sdSnap, tcSnap, uSnap] = await Promise.all([
                getDoc(doc(db, sysCol, 'schoolData')),
                getDoc(doc(db, sysCol, 'teacherConfig')),
                getDocs(collection(db, userCol)),
              ]);
              const userDocs: Array<Record<string, any>> = [];
              uSnap.forEach((d) => userDocs.push({ id: d.id, ...(d.data() as Record<string, any>) }));
              baseStats[sId] = computeSingleSchoolStats({
                schoolData: sdSnap.exists() ? (sdSnap.data() as Record<string, any>) : null,
                teacherConfig: tcSnap.exists() ? (tcSnap.data() as Record<string, any>) : null,
                users: userDocs,
              });
              trackFirestoreRead(2 + Math.max(1, userDocs.length));
            } catch {
              // ignore individual school fetch errors
            }
          })
        );
      }

      const aggregated = computeRegionalAggregateStats(list, baseStats);
      lastStatsRefreshAtRef.current = Date.now();
      setSchoolStats(aggregated);
    } finally {
      if (!options?.silent) {
        setIsRefreshingSchoolStats(false);
      }
    }
  }, []);

  const [users, setUsers] = useState<any[]>(INITIAL_USERS);
  const [classes, setClasses] = useState<any>(INITIAL_CLASS_DATA);
  const [classOrder, setClassOrder] = useState<string[]>([]);
  const [hafizlikStudents, setHafizlikStudents] = useState<string[]>([]);
  const [rahleClasses, setRahleClasses] = useState<Record<string, string[]>>({});
  const [rahleClassOrder, setRahleClassOrder] = useState<string[]>([]);
  const [rahleClassGenders, setRahleClassGenders] = useState<Record<string, 'K' | 'E'>>({});
  const [rahleOnlyStudents, setRahleOnlyStudents] = useState<string[]>([]);
  const [studentGenders, setStudentGenders] = useState<Record<string, 'K' | 'E'>>({});
  const [studentAttendanceStatuses, setStudentAttendanceStatuses] = useState<Record<string, 'Devam Eden' | 'Sürekli Devamsız' | 'Kayıt Dondurdu' | 'Başka Okula Nakil'>>(() => {
    try {
      const stored = localStorage.getItem('maarif_student_attendance_default');
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  });
  const [classAdvisors, setClassAdvisors] = useState<Record<string, string>>(() => {
    try {
      const stored = localStorage.getItem('maarif_class_advisors_default');
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  });
  const [schoolPrincipal, setSchoolPrincipal] = useState<string>(() => {
    try {
      return localStorage.getItem('maarif_school_principal_default') || '';
    } catch {
      return '';
    }
  });
  const [vicePrincipals, setVicePrincipals] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem('maarif_vice_principals_default');
      const parsed = stored ? JSON.parse(stored) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [activeAcademicYear, setActiveAcademicYear] = useState<string>(() => {
    const stored = localStorage.getItem('maarif_active_academic_year');
    if (!stored || stored === '2025-2026') return '2026-2027';
    return stored;
  });
  const [pastAcademicYears, setPastAcademicYears] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem('maarif_past_academic_years');
      const parsed = stored ? JSON.parse(stored) : ['2023-2024', '2024-2025'];
      if (!parsed.includes('2025-2026')) {
        parsed.push('2025-2026');
      }
      return parsed;
    } catch {
      return ['2023-2024', '2024-2025', '2025-2026'];
    }
  });
  const [viewingAcademicYear, setViewingAcademicYear] = useState<string>(() => {
    const stored = localStorage.getItem('maarif_active_academic_year');
    const currentActive = (!stored || stored === '2025-2026') ? '2026-2027' : stored;
    return currentActive;
  });
  const [academicArchives, setAcademicArchives] = useState<Record<string, any>>({});
  const [staticCacheRefreshTick, setStaticCacheRefreshTick] = useState(0);
  const [isRefreshingStaticCache, setIsRefreshingStaticCache] = useState(false);
  const [classPerformances, setClassPerformances] = useState<any[]>([]);
  const [schoolPortfolios, setSchoolPortfolios] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>(INITIAL_CATEGORIES);
  const [tasks, setTasks] = useState<any>(INITIAL_CATEGORY_TASKS);
  const [evaluations, setEvaluations] = useState<any>({});
  const evaluationsRef = useRef<any>({});
  const evalWriteQueueRef = useRef<Record<string, Promise<void>>>({});
  const [successDescriptions, setSuccessDescriptions] = useState<any>(INITIAL_SUCCESS_DESCRIPTIONS);
  const [remedialTasks, setRemedialTasks] = useState<any>(INITIAL_REMEDIAL_TASKS);
  const [remedialProblems, setRemedialProblems] = useState<any>(INITIAL_REMEDIAL_PROBLEMS);
  const [uncompletedReasons, setUncompletedReasons] = useState<any>(INITIAL_UNCOMPLETED_REASONS);

  // Public Survey States
  const [publicSurveySuffix, setPublicSurveySuffix] = useState<string | null>(() => {
    const path = window.location.pathname;
    const searchParams = new URLSearchParams(window.location.search);
    let suffix = searchParams.get('anket');
    if (!suffix && path.includes('/anketler/')) {
      const parts = path.split('/anketler/');
      if (parts.length > 1 && parts[1].trim()) suffix = parts[1].trim();
    }
    const hash = window.location.hash;
    if (!suffix && hash.includes('/anketler/')) {
      const parts = hash.split('/anketler/');
      if (parts.length > 1 && parts[1].trim()) suffix = parts[1].trim();
    }
    return suffix;
  });
  const [publicSurveyData, setPublicSurveyData] = useState<any | null>(null);
  const [publicSurveyLoading, setPublicSurveyLoading] = useState(false);
  const [publicSurveyError, setPublicSurveyError] = useState<string | null>(null);
  const [publicAnswers, setPublicAnswers] = useState<any>({});
  const [publicSubmitting, setPublicSubmitting] = useState(false);
  const [publicSubmitted, setPublicSubmitted] = useState(false);

  useEffect(() => {
    const checkPublicSurvey = async () => {
      const path = window.location.pathname;
      const searchParams = new URLSearchParams(window.location.search);
      let suffix = searchParams.get('anket');
      
      if (!suffix && path.includes('/anketler/')) {
        const parts = path.split('/anketler/');
        if (parts.length > 1 && parts[1].trim()) {
          suffix = parts[1].trim();
        }
      }
      
      const hash = window.location.hash;
      if (!suffix && hash.includes('/anketler/')) {
        const parts = hash.split('/anketler/');
        if (parts.length > 1 && parts[1].trim()) {
          suffix = parts[1].trim();
        }
      }
      
      if (suffix) {
        setPublicSurveySuffix(suffix);
        setPublicSurveyLoading(true);
        setPublicSurveyError(null);
        try {
          
          const pDoc = await getDoc(doc(db, 'public_surveys', suffix));
          if (!pDoc.exists()) {
            setPublicSurveyError("Aradığınız anket süresi geçmiş, silinmiş veya bulunamadı.");
            return;
          }
          
          const data = pDoc.data();
          if (data.expiryDate) {
            const todayStr = new Date().toISOString().split('T')[0];
            if (todayStr > data.expiryDate) {
              setPublicSurveyError("Bu anketin katılım süresi dolmuştur (Son Katılım Tarihi: " + new Date(data.expiryDate).toLocaleDateString('tr-TR') + ").");
              return;
            }
          }
          
          const schema = INITIAL_SURVEY_FORMS_CONFIG.find(c => c.id === data.formId);
          if (!schema) {
            setPublicSurveyError("Sistemde anket şablonu bulunamadı.");
            return;
          }
          
          setPublicSurveyData({ 
            ...data, 
            schema,
            suffix 
          });

          // Perform anonymous login if not authenticated to try and bypass firestore rules
          const { getAuth, signInAnonymously } = await import('firebase/auth');
          const auth = getAuth(app);
          if (!auth.currentUser) {
            try {
              await signInAnonymously(auth);
            } catch (e) {
              console.warn("Anonymous auth failed (maybe not enabled in Firebase)", e);
            }
          }

        } catch (err) {
          console.error(err);
          setPublicSurveyError("Bağlantı esnasında sunucu hatası oluştu.");
        } finally {
          setPublicSurveyLoading(false);
        }
      }
    };
    checkPublicSurvey();
  }, []);

  const handlePublicSurveySubmit = async () => {
    const schema = publicSurveyData?.schema;
    if (!schema) return;

    let missingIndex = -1;
    for (let i = 0; i < schema.questions.length; i++) {
      if (!publicAnswers[`q_${i}`]) {
        missingIndex = i;
        break;
      }
    }
    
    if (missingIndex !== -1) {
      showToast(`Lütfen ${missingIndex + 1}. soruyu ("${schema.questions[missingIndex].text.substring(0, 25)}...") cevaplayınız.`, "error");
      return;
    }

    setPublicSubmitting(true);
    try {
      
      const targetSchoolId = publicSurveyData.schoolId || 'default';
      const colName = targetSchoolId === 'default' ? 'guidance_responses' : `guidance_responses_${targetSchoolId}`;
      
      await addDoc(collection(db, colName), {
        formType: publicSurveyData.formId,
        studentId: 'public_user_' + Date.now(),
        studentName: 'Anonim',
        role: 'other',
        answers: publicAnswers,
        createdAt: new Date().toISOString()
      });
      
      setPublicSubmitted(true);
      showToast("Anket yanıtınız başarıyla gönderildi, katılımınız için teşekkür ederiz!", "success");
    } catch (err) {
      console.error(err);
      showToast("Anket gönderilirken hata oluştu.", "error");
    } finally {
      setPublicSubmitting(false);
    }
  };

  // Fetch schools, superAdmins, and tickets from Firebase
  useEffect(() => {
    let unsubscribeSchools: () => void;
    let unsubscribeSAs: () => void;
    let unsubscribeTickets: () => void;
    let unsubscribeBranding: () => void;
    let unsubscribeAnnouncement: () => void;
    let unsubscribeMaintenance: () => void;

    const setupListeners = async () => {

      // 0. Cached Platform Settings (Branding, Announcement, Maintenance) — one-time getDoc reads
      try {
        getCachedDoc('platform_settings/branding', doc(db, 'platform_settings', 'branding')).then(({ exists, data }) => {
          if (exists && data?.logoUrl) {
            localStorage.setItem('maarif_platform_logo', data.logoUrl);
            setPlatformLogo(data.logoUrl);
          } else if (exists && data?.logoUrl === '') {
            localStorage.removeItem('maarif_platform_logo');
            setPlatformLogo('');
          }
        }).catch((err) => console.warn("Branding fetch warning:", err));
      } catch (err) {
        console.warn("Branding init error:", err);
      }

      try {
        getCachedDoc('platform_settings/announcement', doc(db, 'platform_settings', 'announcement')).then(({ exists, data }) => {
          if (exists && data) {
            const nextVal = {
              text: typeof data?.text === 'string' ? data.text : '',
              isActive: data?.isActive !== false,
              updatedAt: data?.updatedAt || '',
              updatedBy: data?.updatedBy || ''
            };
            setPlatformAnnouncement(nextVal);
            localStorage.setItem('maarif_platform_announcement', JSON.stringify(nextVal));
          } else {
            const emptyVal = { text: '', isActive: true, updatedAt: '' };
            setPlatformAnnouncement(emptyVal);
            localStorage.removeItem('maarif_platform_announcement');
          }
        }).catch((err) => console.warn("Announcement fetch warning:", err));
      } catch (err) {
        console.warn("Announcement init error:", err);
      }

      try {
        getCachedDoc('platform_settings/maintenance', doc(db, 'platform_settings', 'maintenance')).then(({ exists, data }) => {
          if (exists && data) {
            const nextVal = {
              isActive: Boolean(data?.isActive),
              message: data?.message || 'Şu anda bakım ve güncelleme çalışması yapılmaktadır.',
              updatedAt: data?.updatedAt || '',
              updatedBy: data?.updatedBy || ''
            };
            setMaintenanceMode(nextVal);
            localStorage.setItem('maarif_maintenance_mode', JSON.stringify(nextVal));
          } else {
            const defaultVal = { isActive: false, message: 'Şu anda bakım ve güncelleme çalışması yapılmaktadır.', updatedAt: '' };
            setMaintenanceMode(defaultVal);
            localStorage.removeItem('maarif_maintenance_mode');
          }
        }).catch((err) => console.warn("Maintenance fetch warning:", err));
      } catch (err) {
        console.warn("Maintenance init error:", err);
      }

      // 1. Real-time Schools Listener
      unsubscribeSchools = onSnapshot(collection(db, 'schools'), async (snapshot) => {
        const schoolList: any[] = [];
        snapshot.forEach(doc => {
          schoolList.push({ id: doc.id, ...doc.data() });
        });

        if (schoolList.length === 0) {
          const defaultSchools = [
            { id: 'mudurnu_cpal', name: 'Mudurnu ÇPAL', isActive: true, type: 'okul' },
            { id: 'kibriscik', name: 'Kıbrıscık YİBO', isActive: true, type: 'okul' },
            { id: 'deneme_ilkokulu', name: 'Deneme İlkokulu', isActive: true, type: 'okul' }
          ];
          setSchools(defaultSchools);
          return;
        }

        schoolsRef.current = schoolList;
        setSchools(schoolList);
        void refreshSchoolStats(schoolList, { silent: true });
      });

      // 2. Real-time SuperAdmins Listener
      unsubscribeSAs = onSnapshot(collection(db, 'superadmins'), (snapshot) => {
        const admins: any[] = [];
        snapshot.forEach(doc => admins.push({ id: doc.id, ...doc.data() }));
        if (admins.length === 0) {
          admins.push({ id: 'default_admin', name: 'Sistem Yöneticisi', username: 'Admin', password: 'Admin', role: 'superadmin' });
        }
        setSuperAdmins(admins);
      });

      // 3. Real-time Tickets Listener
      unsubscribeTickets = onSnapshot(collection(db, 'support_tickets'), (snapshot) => {
        const ticketList: any[] = [];
        snapshot.forEach(doc => ticketList.push({ id: doc.id, ...doc.data() }));
        ticketList.sort((a, b) => {
          const da = new Date(a.updatedAt || a.createdAt || 0).getTime();
          const dbTime = new Date(b.updatedAt || b.createdAt || 0).getTime();
          return dbTime - da;
        });
        setTickets(ticketList);
      });
    };

    setupListeners();

    return () => {
      if (unsubscribeBranding) unsubscribeBranding();
      if (unsubscribeAnnouncement) unsubscribeAnnouncement();
      if (unsubscribeMaintenance) unsubscribeMaintenance();
      if (unsubscribeSchools) unsubscribeSchools();
      if (unsubscribeSAs) unsubscribeSAs();
      if (unsubscribeTickets) unsubscribeTickets();
    };
  }, []);

  // Global 23:50 Automatic Cloud Backup & 30-Day Retention Watcher
  useEffect(() => {
    if (!schools || schools.length === 0) return;
    import('./components/SuperAdminBackupPanel').then(({ checkAndRunScheduledGlobalBackup }) => {
      checkAndRunScheduledGlobalBackup(schools);
    }).catch(() => {});

    const intervalId = setInterval(() => {
      import('./components/SuperAdminBackupPanel').then(({ checkAndRunScheduledGlobalBackup }) => {
        checkAndRunScheduledGlobalBackup(schools);
      }).catch(() => {});
    }, 30000);

    return () => clearInterval(intervalId);
  }, [schools]);
  
  // SuperAdmin State
  const [superAdmins, setSuperAdmins] = useState<any[]>([]);
  const [superAdminTab, setSuperAdminTab] = useState('schools');
  const [newSchoolName, setNewSchoolName] = useState('');
  const [newSa, setNewSa] = useState({name: '', username: '', password: ''});
  const [saPasswordForm, setSaPasswordForm] = useState({current: '', new: '', confirm: ''});

  // Dynamically refresh SuperAdmin school stats whenever returning to SuperAdminPanel or opening Kurumlar tab
  useEffect(() => {
    const isViewingSuperAdminSchools =
      currentUser?.role === 'superadmin' &&
      (!activeSchoolId || activeSchoolId === 'superadmin') &&
      superAdminTab === 'schools';
    if (!isViewingSuperAdminSchools || schools.length === 0) return;

    void refreshSchoolStats(schools, { silent: true });

    const handleWindowFocus = () => {
      if (Date.now() - lastStatsRefreshAtRef.current > 15_000) {
        void refreshSchoolStats(schoolsRef.current, { silent: true });
      }
    };
    window.addEventListener('focus', handleWindowFocus);
    return () => {
      window.removeEventListener('focus', handleWindowFocus);
    };
  }, [currentUser?.role, activeSchoolId, superAdminTab, schools, refreshSchoolStats]);

  // Keep currently active school's summary stats live-synced in memory (0 extra Firestore reads)
  useEffect(() => {
    if (!activeSchoolId || activeSchoolId === 'superadmin' || schools.length === 0) return;
    const currentOrg = schools.find((s: any) => s.id === activeSchoolId);
    if (!currentOrg || (currentOrg.type && currentOrg.type !== 'okul')) return;

    const liveSchoolData: Record<string, any> = {
      ...(classes || {}),
      rahleClasses: rahleClasses || {},
      rahleOnlyStudents: rahleOnlyStudents || [],
    };
    const nextSingle = computeSingleSchoolStats({
      schoolData: liveSchoolData,
      users: Array.isArray(users) ? users : [],
    });

    setSchoolStats((prev: any) => {
      const prevCur = prev?.[activeSchoolId];
      if (
        prevCur &&
        prevCur.classCount === nextSingle.classCount &&
        prevCur.studentCount === nextSingle.studentCount &&
        prevCur.teacherCount === nextSingle.teacherCount
      ) {
        return prev;
      }
      const nextBase = { ...(prev || {}), [activeSchoolId]: nextSingle };
      return computeRegionalAggregateStats(schools, nextBase);
    });
  }, [activeSchoolId, schools, classes, users, rahleClasses, rahleOnlyStudents]);
  
  // Support State
  const [tickets, setTickets] = useState<any[]>([]);
  const [supportView, setSupportView] = useState('list');
  const [selectedTicket, setSelectedTicket] = useState<string | null>(null);
  const [ticketForm, setTicketForm] = useState({subject: '', message: ''});
  const [ticketReply, setTicketReply] = useState('');

  // DevCard State
  const [devCardConfig, setDevCardConfig] = useState<any>(INITIAL_DEV_CARD_CONFIG);
  const [devCardData, setDevCardData] = useState<any>({activities: []});
  const [newActivity, setNewActivity] = useState({description: '', levelId: '', rubricId: ''});

  // Teacher Perf State
  const [selectedTeacherForPerf, setSelectedTeacherForPerf] = useState("");
  const [newTeacherActivity, setNewTeacherActivity] = useState({description: '', taskTypeId: '', rubricId: ''});
  const [teacherPerfConfig, setTeacherPerfConfig] = useState<any>({taskTypes: INITIAL_TEACHER_TASK_TYPES, rubrics: INITIAL_TEACHER_RUBRICS, yearlyTasks: INITIAL_TEACHER_YEARLY_TASKS, assignmentGroups: INITIAL_ASSIGNMENT_GROUPS});
  const [teacherPerfData, setTeacherPerfData] = useState<any>({});

  // Behavior State
  const [behaviorConfig, setBehaviorConfig] = useState<any>(INITIAL_BEHAVIOR_CONFIG);
  const [arifModuleSettings, setArifModuleSettings] = useState<ArifModuleSettingsConfig>(() => createDefaultArifModuleSettings());
  const [alimModuleSettings, setAlimModuleSettings] = useState<AlimModuleSettingsConfig>(() => createDefaultAlimModuleSettings());
  const [pusulaModuleSettings, setPusulaModuleSettings] = useState<PusulaModuleSettingsConfig>(() => createDefaultPusulaModuleSettings());
  const [rahleContentSettings, setRahleContentSettings] = useState<RahleContentSettingsConfig>(() => createDefaultRahleContentSettings());
  const [branchPermissions, setBranchPermissions] = useState<BranchPermissionsConfig>(() => createEmptyBranchPermissionsConfig());
  const [activeBehaviorCard, setActiveBehaviorCard] = useState('white');
  const [behaviorLog, setBehaviorLog] = useState<any[]>([]);
  const [getBehaviorScore, setGetBehaviorScore] = useState(0);

  // Homework State
  const [assignments, setAssignments] = useState<any[]>([]);
  const [selectedReportAssignment, setSelectedReportAssignment] = useState("");
  const [reportFilterClass, setReportFilterClass] = useState("");
  const [homeworkTab, setHomeworkTab] = useState('new');
  const [assignmentType, setAssignmentType] = useState('dogruYanlis');
  const [adminHomeworkForm, setAdminHomeworkForm] = useState({title: '', classes: [], dueDate: '', fileName: '', questions: []});
  const [editAssignmentData, setEditAssignmentData] = useState<any>(null);
  const [hwProgress, setHwProgress] = useState<any>({});
  const [badges, setBadges] = useState<any[]>([]);
  const [userBadges, setUserBadges] = useState<any[]>([]);

  // GK State
  const [gkAssignments, setGkAssignments] = useState<any[]>([]);
  const [gkProgress, setGkProgress] = useState<any>({});
  const [gkTab, setGkTab] = useState('new');
  const [selectedGkReportAssignment, setSelectedGkReportAssignment] = useState("");
  const [gkFilterClass, setGkFilterClass] = useState("");

  // Social Clubs State
  const [socialClubs, setSocialClubs] = useState<any[]>([]);

  // Ideas State
  const [ideas, setIdeas] = useState<any[]>([]);

  // Written Exam Outcome Feedbacks State
  const [sinavDonutleri, setSinavDonutleri] = useState<any[]>([]);
  const [activeSinavAnaliziIds, setActiveSinavAnaliziIds] = useState<string[] | null>(null);

  // Guidance State
  const [guidanceTab, setGuidanceTab] = useState('assign');
  const [guidanceAssignments, setGuidanceAssignments] = useState<any[]>([]);
  const [guidanceFormConfigs, setGuidanceFormConfigs] = useState<any[]>([]);
  const [guidanceForms, setGuidanceForms] = useState<any[]>([]);
  const [guidanceFilterForm, setGuidanceFilterForm] = useState("");
  const [guidanceFilterClass, setGuidanceFilterClass] = useState("");
  const [guidanceFilterStatus, setGuidanceFilterStatus] = useState("all");
  const [guidanceSearchQuery, setGuidanceSearchQuery] = useState("");
  const [studentGuidanceForm, setStudentGuidanceForm] = useState<string | null>(null);
  const [studentGuidanceAnswers, setStudentGuidanceAnswers] = useState<any>({});
  const [studentHomework, setStudentHomework] = useState<any>(null);
  const [homeworkAnswers, setHomeworkAnswers] = useState<any>({});

  // Profile State
  const [profileForm, setProfileForm] = useState({name: '', username: '', password: ''});

  // Admin State
  const [adminTab, setAdminTab] = useState('list');
  const [newUser, setNewUser] = useState<{name: string, username?: string, password?: string, role: string, studentNo?: string, classLevel?: string, branch?: string, schoolLevel?: string, adminSubRole?: string, gender?: string}>({name: '', username: '', password: '', role: 'teacher', branch: '', schoolLevel: '', adminSubRole: 'Yönetici', gender: ''});
  const [editUser, setEditUser] = useState<any>(null);
  const [excelFile, setExcelFile] = useState<any>(null);
  const [excelPreview, setExcelPreview] = useState<any[]>([]);

  // Shared State
  const [selectedStudent, setSelectedStudent] = useState<string | null>(null);
  const [selectedClass, setSelectedClass] = useState<string | null>(null);
  const [headerStudentSearch, setHeaderStudentSearch] = useState('');
  const [isHeaderStudentSearchOpen, setIsHeaderStudentSearchOpen] = useState(false);
  const [headerSearchActiveIndex, setHeaderSearchActiveIndex] = useState(0);
  const [recentStudentsVersion, setRecentStudentsVersion] = useState(0);
  const headerSearchInputRef = useRef<HTMLInputElement>(null);
  const headerSearchListRef = useRef<HTMLDivElement>(null);
  const navScrollRef = useRef<HTMLElement>(null);
  const [navScrollState, setNavScrollState] = useState({ canLeft: false, canRight: false });
  const hasUnsavedChangesRef = useRef(false);
  const evalSaveSeqRef = useRef(0);
  const [evaluationSaveStatus, setEvaluationSaveStatus] = useState<'saved' | 'saving' | 'unsaved' | 'error'>('saved');

  useEffect(() => {
      setEvaluationSaveStatus('saved');
  }, [selectedStudent]);

  useEffect(() => {
      const handleBeforeUnload = (e: BeforeUnloadEvent) => {
          if (!hasUnsavedChangesRef.current) return;
          e.preventDefault();
          e.returnValue = '';
      };
      window.addEventListener('beforeunload', handleBeforeUnload);
      return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  // Track last 5 worked-on students in localStorage for teachers/admins
  useEffect(() => {
      if (!selectedStudent || !currentUser) return;
      const roleStr = String(currentUser.role || '').toLowerCase();
      if (roleStr === 'student' || roleStr === 'öğrenci') return;
      const resolvedCls = resolveStudentClassFromMap(selectedStudent, classes, selectedClass) || selectedClass || '';
      recordRecentStudent(activeSchoolId, resolvedCls, selectedStudent);
  }, [selectedStudent, selectedClass, activeSchoolId, currentUser, classes]);

  // Keep header recent-student suggestions synced when updated from empty-state pickers
  useEffect(() => {
      const handleRecentUpdated = () => setRecentStudentsVersion((v) => v + 1);
      window.addEventListener(RECENT_STUDENTS_EVENT, handleRecentUpdated);
      return () => window.removeEventListener(RECENT_STUDENTS_EVENT, handleRecentUpdated);
  }, []);

  // Desktop keyboard shortcuts (Ctrl+K / Cmd+K or '/') to focus header student search
  useEffect(() => {
      const handleGlobalSearchShortcut = (e: KeyboardEvent) => {
          if (!headerSearchInputRef.current) return;
          const isCtrlK = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k';
          const target = e.target as HTMLElement | null;
          const isEditable = Boolean(
              target &&
              (target.tagName === 'INPUT' ||
               target.tagName === 'TEXTAREA' ||
               target.tagName === 'SELECT' ||
               target.isContentEditable)
          );
          const isSlash = e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !isEditable;

          if (isCtrlK || isSlash) {
              e.preventDefault();
              headerSearchInputRef.current.focus();
              headerSearchInputRef.current.select();
              setIsHeaderStudentSearchOpen(true);
              setHeaderSearchActiveIndex(0);
          }
      };

      window.addEventListener('keydown', handleGlobalSearchShortcut);
      return () => window.removeEventListener('keydown', handleGlobalSearchShortcut);
  }, []);

  // Reset highlighted search option when query changes
  useEffect(() => {
      setHeaderSearchActiveIndex(0);
  }, [headerStudentSearch]);

  // Keep keyboard-highlighted search item visible inside dropdown
  useEffect(() => {
      if (!isHeaderStudentSearchOpen || !headerSearchListRef.current) return;
      const activeOption = headerSearchListRef.current.querySelector<HTMLElement>(
          `[data-search-index="${headerSearchActiveIndex}"]`
      );
      activeOption?.scrollIntoView({ block: 'nearest' });
  }, [headerSearchActiveIndex, isHeaderStudentSearchOpen]);

  // Horizontal tab nav scroll indicators + auto-center active tab smoothly
  useEffect(() => {
      const el = navScrollRef.current;
      if (!el) return;

      const updateNavScroll = () => {
          const maxScroll = el.scrollWidth - el.clientWidth;
          const canLeft = el.scrollLeft > 4;
          const canRight = maxScroll - el.scrollLeft > 4;
          setNavScrollState((prev) =>
              prev.canLeft === canLeft && prev.canRight === canRight ? prev : { canLeft, canRight }
          );
      };

      updateNavScroll();
      el.addEventListener('scroll', updateNavScroll, { passive: true });
      window.addEventListener('resize', updateNavScroll);

      let ro: ResizeObserver | null = null;
      if (typeof ResizeObserver !== 'undefined') {
          ro = new ResizeObserver(updateNavScroll);
          ro.observe(el);
          if (el.firstElementChild) ro.observe(el.firstElementChild);
      }

      const rafId = requestAnimationFrame(() => {
          const activeBtn = el.querySelector<HTMLElement>(
              'button.border-amber-600, button.border-purple-600, button.border-emerald-600, button.border-blue-600, button.border-rose-600, button.text-red-600'
          );
          if (activeBtn && el.scrollWidth > el.clientWidth + 4) {
              const btnRect = activeBtn.getBoundingClientRect();
              const navRect = el.getBoundingClientRect();
              const targetLeft =
                  el.scrollLeft + (btnRect.left - navRect.left) - (navRect.width - btnRect.width) / 2;
              el.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
          }
          updateNavScroll();
      });

      return () => {
          cancelAnimationFrame(rafId);
          el.removeEventListener('scroll', updateNavScroll);
          window.removeEventListener('resize', updateNavScroll);
          ro?.disconnect();
      };
  }, [activeTab, activeProject, currentUser?.id, currentUser?.role]);

  // Fetch school-specific data when activeSchoolId changes (with full listener cleanup)
  useEffect(() => {
      if (!activeSchoolId || activeSchoolId === 'superadmin') return;

      let cancelled = false;
      const unsubs: Array<() => void> = [];

      // Reset school-scoped state immediately so switching schools never flashes stale classes/students
      setClasses({});
      setClassOrder([]);
      setUsers([]);
      setSelectedClass(null);
      setSelectedStudent(null);
      setHafizlikStudents([]);
      setRahleOnlyStudents([]);
      setRahleClasses({});
      setRahleClassOrder([]);
      setRahleClassGenders({});
      setStudentGenders({});
      setClassAdvisors({});

      const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
      const userColName = activeSchoolId === 'default' ? 'users' : `users_${activeSchoolId}`;

      // Listen to homework_badges
      const badgesCol = activeSchoolId === 'default' ? 'homework_badges' : `homework_badges_${activeSchoolId}`;
      unsubs.push(onSnapshot(collection(db, badgesCol), (snap) => {
          if (cancelled) return;
          const bList: any[] = [];
          snap.forEach(d => bList.push(d.data()));
          setBadges(bList);
      }));

      // Evaluations listener is managed in its own cleanup-safe, deep-merging useEffect below.

      // Listen to homework assignments
      const assignmentsCol = activeSchoolId === 'default' ? 'assignments' : `assignments_${activeSchoolId}`;
      unsubs.push(onSnapshot(collection(db, assignmentsCol), (snap) => {
          if (cancelled) return;
          const list: any[] = [];
          snap.forEach(d => list.push({ id: d.id, ...d.data() }));
          setAssignments(list);
      }));

      // Listen to homework progress
      const progressCol = activeSchoolId === 'default' ? 'homework_progress' : `homework_progress_${activeSchoolId}`;
      unsubs.push(onSnapshot(collection(db, progressCol), (snap) => {
          if (cancelled) return;
          const progressMap: any = {};
          snap.forEach(d => {
              progressMap[d.id] = d.data();
          });
          setHwProgress(progressMap);
      }));

      // Listen to gk assignments
      const gkAssignmentsCol = activeSchoolId === 'default' ? 'gk_assignments' : `gk_assignments_${activeSchoolId}`;
      unsubs.push(onSnapshot(collection(db, gkAssignmentsCol), (snap) => {
          if (cancelled) return;
          const list: any[] = [];
          snap.forEach(d => list.push({ id: d.id, ...d.data() }));
          setGkAssignments(list);
      }));

      // Listen to gk progress
      const gkProgressCol = activeSchoolId === 'default' ? 'gk_progress' : `gk_progress_${activeSchoolId}`;
      unsubs.push(onSnapshot(collection(db, gkProgressCol), (snap) => {
          if (cancelled) return;
          const progressMap: any = {};
          snap.forEach(d => {
              progressMap[d.id] = d.data();
          });
          setGkProgress(progressMap);
      }));

      // Listen to all users in this school (single consolidated listener)
      unsubs.push(onSnapshot(collection(db, userColName), (snap) => {
          if (cancelled) return;
          const uList: any[] = [];
          const byId = new Map<string, any>();
          snap.forEach(d => {
              const userData = { id: d.id, ...d.data() };
              uList.push(userData);
              byId.set(d.id, userData);
          });
          setUsers(uList);
          setCurrentUser((prev: any) => {
              if (!prev || !prev.id) return prev;
              const latest = byId.get(prev.id);
              if (!latest) return prev;
              let changed = false;
              for (const [k, v] of Object.entries(latest)) {
                  if (JSON.stringify(prev[k]) !== JSON.stringify(v)) {
                      changed = true;
                      break;
                  }
              }
              return changed ? { ...prev, ...latest } : prev;
          });
      }));

      // Listen to schoolData (classes & school metadata)
      unsubs.push(onSnapshot(doc(db, sysColName, 'schoolData'), async (snap) => {
          if (cancelled) return;
          if (snap.exists()) {
              const data = snap.data() as Record<string, any>;
              const { classesMap: filtered, legacyUnderscoreKeys } = extractSchoolClassesMap(data);

              if (legacyUnderscoreKeys.length > 0) {
                  const migrationData: Record<string, any> = {};
                  legacyUnderscoreKeys.forEach(({ rawKey, cleanKey }) => {
                      migrationData[cleanKey] = filtered[cleanKey] || [];
                      migrationData[rawKey] = deleteField();
                  });
                  await updateDoc(doc(db, sysColName, 'schoolData'), migrationData).catch(() => {});
              }

              if (cancelled) return;

              const savedOrder: string[] = Array.isArray(data.classOrder) ? data.classOrder : [];
              const savedHafizlik: string[] = Array.isArray(data.hafizlikStudents) ? data.hafizlikStudents : [];
              const savedRahleOnly: string[] = Array.isArray(data.rahleOnlyStudents) ? data.rahleOnlyStudents : [];
              const rawRahleClasses = (data.rahleClasses && typeof data.rahleClasses === 'object' && !Array.isArray(data.rahleClasses))
                  ? data.rahleClasses
                  : {};
              const savedRahleOrder: string[] = Array.isArray(data.rahleClassOrder) ? data.rahleClassOrder : [];
              const rawRahleClassGenders = (data.rahleClassGenders && typeof data.rahleClassGenders === 'object' && !Array.isArray(data.rahleClassGenders))
                  ? data.rahleClassGenders
                  : {};
              const rawStudentGenders = (data.studentGenders && typeof data.studentGenders === 'object' && !Array.isArray(data.studentGenders))
                  ? data.studentGenders
                  : {};
              const rawStudentAttendanceStatuses = (data.studentAttendanceStatuses && typeof data.studentAttendanceStatuses === 'object' && !Array.isArray(data.studentAttendanceStatuses))
                  ? data.studentAttendanceStatuses
                  : {};
              const rawClassAdvisors = (data.classAdvisors && typeof data.classAdvisors === 'object' && !Array.isArray(data.classAdvisors))
                  ? data.classAdvisors
                  : {};
              const rawSchoolPrincipal = typeof data.schoolPrincipal === 'string' ? data.schoolPrincipal.trim() : '';
              const rawVicePrincipals: string[] = Array.isArray(data.vicePrincipals)
                  ? data.vicePrincipals.filter((v: any) => typeof v === 'string' && v.trim()).map((v: string) => v.trim())
                  : [];

              setHafizlikStudents(savedHafizlik);
              setRahleOnlyStudents(savedRahleOnly);
              setRahleClassGenders(rawRahleClassGenders);
              setStudentGenders(rawStudentGenders);
              setStudentAttendanceStatuses(rawStudentAttendanceStatuses);
              setClassAdvisors(rawClassAdvisors);
              setSchoolPrincipal(rawSchoolPrincipal);
              setVicePrincipals(rawVicePrincipals);
              try {
                  localStorage.setItem(`maarif_student_attendance_${activeSchoolId || 'default'}`, JSON.stringify(rawStudentAttendanceStatuses));
                  localStorage.setItem(`maarif_class_advisors_${activeSchoolId || 'default'}`, JSON.stringify(rawClassAdvisors));
                  localStorage.setItem(`maarif_school_principal_${activeSchoolId || 'default'}`, rawSchoolPrincipal);
                  localStorage.setItem(`maarif_vice_principals_${activeSchoolId || 'default'}`, JSON.stringify(rawVicePrincipals));
              } catch {}

              const rawRahleKeys = Object.keys(rawRahleClasses).filter(k => Array.isArray(rawRahleClasses[k]));
              const orderedRahleKeys = [
                  ...savedRahleOrder.filter(k => rawRahleKeys.includes(k)),
                  ...rawRahleKeys.filter(k => !savedRahleOrder.includes(k)).sort((a, b) => a.localeCompare(b, 'tr', { numeric: true }))
              ];
              const orderedRahleClassesObj: Record<string, string[]> = {};
              orderedRahleKeys.forEach(k => {
                  orderedRahleClassesObj[k] = rawRahleClasses[k] || [];
              });
              setRahleClassOrder(orderedRahleKeys);
              setRahleClasses(orderedRahleClassesObj);

              const rawKeys = Object.keys(filtered);
              const orderedKeys = [
                  ...savedOrder.filter(k => rawKeys.includes(k)),
                  ...rawKeys.filter(k => !savedOrder.includes(k)).sort((a, b) => a.localeCompare(b, 'tr', { numeric: true }))
              ];
              const orderedClasses: Record<string, any> = {};
              orderedKeys.forEach(k => {
                  orderedClasses[k] = filtered[k];
              });

              setClassOrder(orderedKeys);
              setClasses(orderedClasses);
          } else {
              setClassOrder([]);
              setHafizlikStudents([]);
              setRahleOnlyStudents([]);
              setRahleClassGenders({});
              setStudentGenders({});
              setStudentAttendanceStatuses({});
              setRahleClassOrder([]);
              setRahleClasses({});
              setClasses({});
              setClassAdvisors({});
              setSchoolPrincipal('');
              setVicePrincipals([]);
          }
      }));

      // Cached one-time read: Academic Year Configuration
      getCachedDoc(`${sysColName}/academicYear`, doc(db, sysColName, 'academicYear')).then(({ exists, data }) => {
        if (cancelled) return;
        if (exists && data) {
          if (data.activeYear) {
            setActiveAcademicYear(data.activeYear);
            localStorage.setItem('maarif_active_academic_year', data.activeYear);
          }
          if (data.pastYears && Array.isArray(data.pastYears)) {
            setPastAcademicYears(data.pastYears);
            localStorage.setItem('maarif_past_academic_years', JSON.stringify(data.pastYears));
          }
        }
      }).catch((err) => console.warn("Academic year fetch notice:", err));

      // Cached one-time read: Academic Archives (past years rarely change)
      getCachedCollection(`academic_archives_${activeSchoolId}`, collection(db, `academic_archives_${activeSchoolId}`)).then(({ items }) => {
        if (cancelled) return;
        const archMap: Record<string, any> = {};
        items.forEach((item) => {
          archMap[item.id] = item;
        });
        setAcademicArchives(archMap);
      }).catch((err) => console.warn("Archives fetch notice:", err));

      // Cached one-time read: curriculum (categories and tasks)
      getCachedDoc(`${sysColName}/curriculum`, doc(db, sysColName, 'curriculum')).then(({ exists, data }) => {
          if (cancelled) return;
          if (exists && data) {
              if (data.categories) setCategories(data.categories);
              if (data.successDescriptions) setSuccessDescriptions(data.successDescriptions);
              if (data.remedialTasks) setRemedialTasks(data.remedialTasks);
              if (data.remedialProblems) setRemedialProblems(data.remedialProblems);
              if (data.uncompletedReasons) setUncompletedReasons(data.uncompletedReasons);
              if (data.tasks) {
                  if (Array.isArray(data.tasks)) {
                      const taskObj: any = {};
                      data.tasks.forEach((t: any) => {
                          const cat = t.category || 'DİĞER';
                          if (!taskObj[cat]) taskObj[cat] = [];
                          taskObj[cat].push(t);
                      });
                      setTasks(taskObj);
                  } else {
                      setTasks(data.tasks);
                  }
              }
          } else {
              setTasks(INITIAL_CATEGORY_TASKS);
              setCategories(INITIAL_CATEGORIES);
              setSuccessDescriptions(INITIAL_SUCCESS_DESCRIPTIONS);
              setRemedialTasks(INITIAL_REMEDIAL_TASKS);
              setRemedialProblems(INITIAL_REMEDIAL_PROBLEMS);
              setUncompletedReasons(INITIAL_UNCOMPLETED_REASONS);
          }
      }).catch((err) => console.warn("Curriculum fetch notice:", err));

      // Cached one-time read: devCardConfig
      getCachedDoc(`${sysColName}/devCardConfig`, doc(db, sysColName, 'devCardConfig')).then(({ exists, data }) => {
          if (cancelled) return;
          if (exists && data) {
              setDevCardConfig({ 
                  ...INITIAL_DEV_CARD_CONFIG, 
                  ...data,
                  manualBadges: (data.manualBadges && data.manualBadges.length > 0) ? data.manualBadges : INITIAL_DEV_CARD_CONFIG.manualBadges
              });
          }
      }).catch((err) => console.warn("devCardConfig fetch notice:", err));

      // Listen to classPerformances
      unsubs.push(onSnapshot(doc(db, sysColName, 'classPerformances'), (snap) => {
          if (cancelled) return;
          if (snap.exists()) {
              setClassPerformances(snap.data().records || []);
          } else {
              setClassPerformances([]);
          }
      }));

      // Listen to guidance assignments
      const guidanceAssignmentsCol = activeSchoolId === 'default' ? 'form_assignments' : `form_assignments_${activeSchoolId}`;
      unsubs.push(onSnapshot(collection(db, guidanceAssignmentsCol), (snap) => {
          if (cancelled) return;
          const list: any[] = [];
          snap.forEach(d => list.push({ id: d.id, ...d.data() }));
          setGuidanceAssignments(list);
      }));

      // Cached one-time read: guidance form configs (custom forms)
      const guidanceConfigsCol = activeSchoolId === 'default' ? 'guidance_configs' : `guidance_configs_${activeSchoolId}`;
      getCachedCollection(guidanceConfigsCol, collection(db, guidanceConfigsCol)).then(({ items }) => {
          if (cancelled) return;
          setGuidanceFormConfigs(items);
      }).catch((err) => console.warn("guidance_configs fetch notice:", err));

      // Listen to guidance responses
      const guidanceResponsesCol = activeSchoolId === 'default' ? 'guidance_responses' : `guidance_responses_${activeSchoolId}`;
      unsubs.push(onSnapshot(collection(db, guidanceResponsesCol), (snap) => {
          if (cancelled) return;
          const list: any[] = [];
          snap.forEach(d => list.push({ id: d.id, ...d.data() }));
          setGuidanceForms(list);
      }));

      // Listen to social clubs
      const socialClubsCol = activeSchoolId === 'default' ? 'social_clubs' : `social_clubs_${activeSchoolId}`;
      unsubs.push(onSnapshot(collection(db, socialClubsCol), (snap) => {
          if (cancelled) return;
          const list: any[] = [];
          snap.forEach(d => list.push({ id: d.id, ...d.data() }));
          setSocialClubs(list);
      }));

      // Listen to ideas
      const ideasCol = activeSchoolId === 'default' ? 'ideas' : `ideas_${activeSchoolId}`;
      unsubs.push(onSnapshot(collection(db, ideasCol), (snap) => {
          if (cancelled) return;
          const list: any[] = [];
          snap.forEach(d => list.push({ id: d.id, ...d.data() }));
          setIdeas(list);
      }));

      // Listen to written exam student outcome feedbacks
      const sinavDonutsCol = activeSchoolId === 'default' ? 'sinav_donuts' : `sinav_donuts_${activeSchoolId}`;
      unsubs.push(onSnapshot(collection(db, sinavDonutsCol), (snap) => {
          if (cancelled) return;
          const list: any[] = [];
          snap.forEach(d => list.push({ id: d.id, ...d.data() }));
          setSinavDonutleri(list);
      }));

      // Listen to active saved written exam analyses to exclude orphaned student feedbacks
      const sinavAnalizCol = activeSchoolId === 'default' ? 'sinav_analizleri' : `sinav_analizleri_${activeSchoolId}`;
      unsubs.push(onSnapshot(collection(db, sinavAnalizCol), (snap) => {
          if (cancelled) return;
          const ids: string[] = [];
          snap.forEach(d => { if (d.id) ids.push(d.id); });
          setActiveSinavAnaliziIds(ids);
      }));

      // Cached one-time read: behaviorConfig
      getCachedDoc(`${sysColName}/behaviorConfig`, doc(db, sysColName, 'behaviorConfig')).then(({ exists, data }) => {
          if (cancelled) return;
          if (exists && data) {
              setBehaviorConfig(data);
          }
      }).catch((err) => console.warn("behaviorConfig fetch notice:", err));

      // Cached one-time read: arif_module_settings
      setArifModuleSettings(createDefaultArifModuleSettings());
      fetchArifModuleSettings(activeSchoolId).then((loaded) => {
          if (cancelled) return;
          setArifModuleSettings(loaded);
      }).catch((err) => console.warn("arif_module_settings fetch notice:", err));

      // Cached one-time read: alim_module_settings
      setAlimModuleSettings(createDefaultAlimModuleSettings());
      fetchAlimModuleSettings(activeSchoolId).then((loaded) => {
          if (cancelled) return;
          setAlimModuleSettings(loaded);
      }).catch((err) => console.warn("alim_module_settings fetch notice:", err));

      // Cached one-time read: pusula_module_settings
      setPusulaModuleSettings(createDefaultPusulaModuleSettings());
      fetchPusulaModuleSettings(activeSchoolId).then((loaded) => {
          if (cancelled) return;
          setPusulaModuleSettings(loaded);
      }).catch((err) => console.warn("pusula_module_settings fetch notice:", err));

      // Cached one-time read: rahle_content_settings
      setRahleContentSettings(createDefaultRahleContentSettings());
      fetchRahleContentSettings(activeSchoolId).then((loaded) => {
          if (cancelled) return;
          setRahleContentSettings(loaded);
      }).catch((err) => console.warn("rahle_content_settings fetch notice:", err));

      // Cached one-time read: teacherPerfConfig
      getCachedDoc(`${sysColName}/teacherPerfConfig`, doc(db, sysColName, 'teacherPerfConfig')).then(({ exists, data }) => {
          if (cancelled) return;
          if (exists && data) {
              let tasksValue = (data && data.yearlyTasks) ? data.yearlyTasks : INITIAL_TEACHER_YEARLY_TASKS;
              if (tasksValue.length < 150) tasksValue = INITIAL_TEACHER_YEARLY_TASKS;
              setTeacherPerfConfig({
                  taskTypes: data.taskTypes || INITIAL_TEACHER_TASK_TYPES, 
                  rubrics: data.rubrics || INITIAL_TEACHER_RUBRICS, 
                  yearlyTasks: tasksValue,
                  assignmentGroups: data.assignmentGroups || INITIAL_ASSIGNMENT_GROUPS
              });
          } else {
              setTeacherPerfConfig({
                  taskTypes: INITIAL_TEACHER_TASK_TYPES, 
                  rubrics: INITIAL_TEACHER_RUBRICS, 
                  yearlyTasks: INITIAL_TEACHER_YEARLY_TASKS,
                  assignmentGroups: INITIAL_ASSIGNMENT_GROUPS
              });
          }
      }).catch((err) => console.warn("teacherPerfConfig fetch notice:", err));

      // Listen to teacher performances
      const perfColName = activeSchoolId === 'default' ? 'teacher_performances' : `teacher_performances_${activeSchoolId}`;
      unsubs.push(onSnapshot(collection(db, perfColName), (snap) => {
          if (cancelled) return;
          const perfData: any = {};
          snap.forEach(d => {
              perfData[d.id] = d.data();
          });
          setTeacherPerfData(perfData);
      }));

      return () => {
          cancelled = true;
          unsubs.forEach((unsub) => {
              try { unsub(); } catch {}
          });
      };
  }, [activeSchoolId, staticCacheRefreshTick]);

  // Dedicated cleanup-safe, deep-merging Firestore listeners for ARİF Değerlendirme (evaluations)
  useEffect(() => {
      if (!activeSchoolId || activeSchoolId === 'superadmin') {
          evaluationsRef.current = {};
          setEvaluations({});
          return;
      }

      const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
      const primaryColName = `evaluations_${activeSchoolId}`;
      let legacySysMap: Record<string, any> = {};
      let legacyDefaultMap: Record<string, any> = {};
      let primarySchoolMap: Record<string, any> = {};
      let disposed = false;

      const recomputeMergedEvaluations = () => {
          if (disposed) return;
          const allStudentIds = new Set<string>([
              ...Object.keys(legacySysMap),
              ...Object.keys(legacyDefaultMap),
              ...Object.keys(primarySchoolMap),
          ]);
          const merged: Record<string, any> = {};
          allStudentIds.forEach((stuId) => {
              let rec: Record<string, any> = {};
              if (legacySysMap[stuId]) {
                  rec = deepMergeStudentEvaluation(rec, legacySysMap[stuId], { preferIncoming: false });
              }
              if (legacyDefaultMap[stuId]) {
                  rec = deepMergeStudentEvaluation(rec, legacyDefaultMap[stuId], { preferIncoming: false });
              }
              if (primarySchoolMap[stuId]) {
                  rec = deepMergeStudentEvaluation(rec, primarySchoolMap[stuId], { preferIncoming: true });
              }
              merged[stuId] = rec;
          });
          evaluationsRef.current = merged;
          setEvaluations(merged);
      };

      evaluationsRef.current = {};
      setEvaluations({});
      const unsubs: Array<() => void> = [];

      // 1. Legacy fallback: system_{schoolId}/evaluations (lowest precedence, never overrides primary)
      unsubs.push(
          onSnapshot(
              doc(db, sysColName, 'evaluations'),
              (snap) => {
                  legacySysMap = snap.exists() ? (snap.data() as Record<string, any>) : {};
                  recomputeMergedEvaluations();
              },
              (err) => console.log(`Note: Could not fetch ${sysColName}/evaluations:`, err.message)
          )
      );

      // 2. Only when activeSchoolId === 'default', also merge legacy root 'evaluations' collection
      if (activeSchoolId === 'default') {
          unsubs.push(
              onSnapshot(
                  collection(db, 'evaluations'),
                  (snap) => {
                      const nextMap: Record<string, any> = {};
                      snap.forEach((docSnap) => {
                          nextMap[docSnap.id] = docSnap.data();
                      });
                      legacyDefaultMap = nextMap;
                      recomputeMergedEvaluations();
                  },
                  (err) => console.log('Note: Could not fetch legacy evaluations:', err.message)
              )
          );
      }

      // 3. Primary school-scoped evaluations collection (highest precedence)
      unsubs.push(
          onSnapshot(
              collection(db, primaryColName),
              (snap) => {
                  const nextMap: Record<string, any> = {};
                  snap.forEach((docSnap) => {
                      nextMap[docSnap.id] = docSnap.data();
                  });
                  primarySchoolMap = nextMap;
                  recomputeMergedEvaluations();
              },
              (err) => console.error(`Error listening to ${primaryColName}:`, err)
          )
      );

      return () => {
          disposed = true;
          unsubs.forEach((u) => {
              try {
                  u();
              } catch {}
          });
      };
  }, [activeSchoolId]);

  // Real-time listener: school-scoped customizable branch & module permissions
  useEffect(() => {
      if (!activeSchoolId || activeSchoolId === 'superadmin') {
          setBranchPermissions(createEmptyBranchPermissionsConfig());
          return;
      }
      const unsub = subscribeBranchPermissions(activeSchoolId, (loaded) => {
          setBranchPermissions(loaded);
      });
      return () => unsub();
  }, [activeSchoolId]);

  // Listen to all school portfolios & activities for real-time rankings and behavior warnings
  useEffect(() => {
      if (!activeSchoolId || activeSchoolId === 'superadmin') {
          setSchoolPortfolios([]);
          return;
      }

      let isActive = true;
      const unsubscribes: (() => void)[] = [];
      setSchoolPortfolios([]);

      (() => {
          if (!isActive) return;
          (() => {
              if (!isActive) return;

              let schoolPortData: { id: string; data: any }[] = [];
              let legacyPortData: { id: string; data: any }[] = [];
              let legacyActData: { id: string; data: any }[] = [];

              const updateRankings = () => {
                  if (!isActive) return;
                  const pMap: Record<string, { activities: any[]; behaviorLog: any[] }> = {};

                  const processData = (dataList: { id: string; data: any }[]) => {
                      dataList.forEach(({ id, data }) => {
                          if (!data || typeof data !== 'object') return;
                          const studentName = String(data.fullName || id || '').trim();
                          if (!studentName) return;
                          if (!pMap[studentName]) {
                              pMap[studentName] = { activities: [], behaviorLog: [] };
                          }

                          const acts = data.activities || data.developmentCard?.activities || [];
                          if (Array.isArray(acts) && acts.length > 0) {
                              const existingActKeys = new Set(
                                  pMap[studentName].activities.map((a: any) =>
                                      a?.id ? String(a.id) : `${a?.date || ''}_${a?.description || ''}_${a?.score || ''}`
                                  )
                              );
                              acts.forEach((a: any) => {
                                  if (!a || typeof a !== 'object') return;
                                  const aKey = a.id ? String(a.id) : `${a.date || ''}_${a.description || ''}_${a.score || ''}`;
                                  if (!existingActKeys.has(aKey)) {
                                      pMap[studentName].activities.push(a);
                                      existingActKeys.add(aKey);
                                  }
                              });
                          }

                          const logs = data.behaviorLog || [];
                          if (Array.isArray(logs) && logs.length > 0) {
                              const existingLogMap = new Map<string, number>();
                              pMap[studentName].behaviorLog.forEach((l: any, idx: number) => {
                                  const lKey = l?.id ? String(l.id) : `${l?.date || ''}_${l?.description || ''}_${l?.score || ''}`;
                                  existingLogMap.set(lKey, idx);
                              });
                              logs.forEach((l: any) => {
                                  if (!l || typeof l !== 'object') return;
                                  const lKey = l.id ? String(l.id) : `${l.date || ''}_${l.description || ''}_${l.score || ''}`;
                                  if (!existingLogMap.has(lKey)) {
                                      existingLogMap.set(lKey, pMap[studentName].behaviorLog.length);
                                      pMap[studentName].behaviorLog.push(l);
                                  } else if (l.isDeleted) {
                                      const idx = existingLogMap.get(lKey)!;
                                      if (!pMap[studentName].behaviorLog[idx]?.isDeleted) {
                                          pMap[studentName].behaviorLog[idx] = { ...pMap[studentName].behaviorLog[idx], isDeleted: true };
                                      }
                                  }
                              });
                          }
                      });
                  };

                  // Authoritative school collection first, then legacy sources
                  processData(schoolPortData);
                  if (activeSchoolId === 'default') {
                      processData(legacyPortData);
                  }
                  processData(legacyActData);

                  const pList = Object.keys(pMap).map(k => ({
                      id: k,
                      fullName: k,
                      activities: pMap[k].activities,
                      behaviorLog: pMap[k].behaviorLog
                  }));
                  setSchoolPortfolios(pList);
              };

              const schoolPortCol = `portfolios_${activeSchoolId}`;
              unsubscribes.push(
                  onSnapshot(
                      collection(db, schoolPortCol),
                      (snap) => {
                          schoolPortData = snap.docs.map(d => ({ id: d.id, data: d.data() }));
                          updateRankings();
                      },
                      (err) => console.log(`Note: Could not fetch from ${schoolPortCol}:`, err.message)
                  )
              );

              if (activeSchoolId === 'default') {
                  unsubscribes.push(
                      onSnapshot(
                          collection(db, 'portfolios'),
                          (snap) => {
                              legacyPortData = snap.docs.map(d => ({ id: d.id, data: d.data() }));
                              updateRankings();
                          },
                          (err) => console.log('Note: Could not fetch from portfolios:', err.message)
                      )
                  );
              }

              unsubscribes.push(
                  onSnapshot(
                      collection(db, `activities_${activeSchoolId}`),
                      (snap) => {
                          legacyActData = snap.docs.map(d => ({ id: d.id, data: d.data() }));
                          updateRankings();
                      },
                      (err) => console.log(`Note: Could not fetch from activities_${activeSchoolId}:`, err.message)
                  )
              );
          })();
      })();

      return () => {
          isActive = false;
          unsubscribes.forEach(unsub => unsub());
      };
  }, [activeSchoolId]);

  // Fetch student-specific data (DevCard & Behavior)
  useEffect(() => {
      if (!activeSchoolId || !selectedStudent || activeSchoolId === 'superadmin') {
          setDevCardData({ activities: [] });
          setBehaviorLog([]);
          return;
      }

      let isActive = true;
      const unsubscribes: (() => void)[] = [];
      setDevCardData({ activities: [] });
      setBehaviorLog([]);
      const devSourceData = new Map<string, any[]>();
      const badgesSourceData = new Map<string, any[]>();
      const behaviorSourceData = new Map<string, any[]>();

      const updateDevState = () => {
          if (!isActive) return;
          const allActivities: any[] = [];
          const seenIds = new Set<string>();
          Array.from(devSourceData.values()).forEach(activities => {
              if (Array.isArray(activities)) {
                  activities.forEach(act => {
                      if (!act || typeof act !== 'object') return;
                      const key = act.id ? String(act.id) : `${act.date || ''}_${act.description || ''}_${act.score || ''}_${act.levelId || ''}_${act.rubricId || ''}`;
                      if (!seenIds.has(key)) {
                          allActivities.push(act);
                          seenIds.add(key);
                      }
                  });
              }
          });
          let allBadges: any[] = [];
          Array.from(badgesSourceData.values()).forEach(badges => {
              if (Array.isArray(badges)) {
                  allBadges = [...allBadges, ...badges];
              }
          });
          const uniqueBadges = Array.from(new Set(allBadges.map(b => typeof b === 'string' ? b : b.id || b)));
          
          setDevCardData({ 
              activities: allActivities.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
              manualBadges: uniqueBadges
          });
      };

      const updateBehaviorState = () => {
          if (!isActive) return;
          const allLogs: any[] = [];
          const seenIds = new Set<string>();
          Array.from(behaviorSourceData.values()).forEach(logs => {
              if (Array.isArray(logs)) {
                  logs.forEach(log => {
                      if (!log || typeof log !== 'object') return;
                      const key = log.id ? String(log.id) : `${log.date || ''}_${log.description || ''}_${log.score || ''}_${log.card || ''}_${log.type || ''}`;
                      if (!seenIds.has(key)) {
                          allLogs.push(log);
                          seenIds.add(key);
                      }
                  });
              }
          });
          setBehaviorLog(allLogs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
      };

      (() => {
          if (!isActive) return;
          (() => {
              if (!isActive) return;
              const schoolPortCol = `portfolios_${activeSchoolId}`;
              const schoolActCol = `activities_${activeSchoolId}`;
              const sysColName = `system_${activeSchoolId}`;

              const listenToDoc = (col: string, id: string, sourceId: string) => {
                  if (!id) return;
                  const unsub = onSnapshot(doc(db, col, id), (snap) => {
                      if (snap.exists()) {
                          const data = snap.data();
                          const devActs = data.activities || data.developmentCard?.activities || [];
                          devSourceData.set(sourceId, devActs);
                          badgesSourceData.set(sourceId, data.manualBadges || []);
                          updateDevState();
                          const bLogs = data.behaviorLog || [];
                          behaviorSourceData.set(sourceId, bLogs);
                          updateBehaviorState();
                      } else {
                          devSourceData.set(sourceId, []);
                          badgesSourceData.set(sourceId, []);
                          behaviorSourceData.set(sourceId, []);
                          updateDevState();
                          updateBehaviorState();
                      }
                  }, (err) => console.log(`Note: Doc listener error for ${col}/${id}:`, err.message));
                  unsubscribes.push(unsub);
              };

              const listenToQuery = (col: string, sourceId: string) => {
                  const q = query(collection(db, col), where("fullName", "==", selectedStudent));
                  const unsub = onSnapshot(q, (snap) => {
                      let devActs: any[] = [];
                      let bLogs: any[] = [];
                      let mBadges: any[] = [];
                      snap.forEach(d => {
                          const data = d.data();
                          devActs = [...devActs, ...(data.activities || data.developmentCard?.activities || [])];
                          bLogs = [...bLogs, ...(data.behaviorLog || [])];
                          if (data.manualBadges) mBadges = [...mBadges, ...data.manualBadges];
                      });
                      devSourceData.set(sourceId, devActs);
                      badgesSourceData.set(sourceId, mBadges);
                      behaviorSourceData.set(sourceId, bLogs);
                      updateDevState();
                      updateBehaviorState();
                  }, (err) => console.log(`Note: Query listener error for ${col}:`, err.message));
                  unsubscribes.push(unsub);
              };

              listenToDoc(schoolPortCol, selectedStudent, 'schoolPortDoc');
              listenToQuery(schoolPortCol, 'schoolPortQuery');

              if (activeSchoolId === 'default') {
                  listenToDoc('portfolios', selectedStudent, 'globalPortDoc');
                  listenToQuery('portfolios', 'globalPortQuery');
              }
              
              listenToDoc(schoolActCol, selectedStudent, 'legacyActDoc');
              listenToDoc(sysColName, 'activities', 'sysActDoc');
          })();
      })();

      return () => {
          isActive = false;
          unsubscribes.forEach(unsub => unsub());
      };
  }, [activeSchoolId, selectedStudent]);

  // Calculate behavior score
  useEffect(() => {
      let score = behaviorLog.filter(l => !l.isDeleted).reduce((acc, curr) => acc + Number(curr.score || 0), 0);
      setGetBehaviorScore(score);
  }, [behaviorLog]);

  const themeColors: any = {
      blue: { 50: '#eff6ff', 100: '#dbeafe', 500: '#3b82f6', 600: '#2563eb', 700: '#1d4ed8', 800: '#1e40af', 900: '#1e3a8a' },
      indigo: { 50: '#eef2ff', 100: '#e0e7ff', 500: '#6366f1', 600: '#4f46e5', 700: '#4338ca', 800: '#3730a3', 900: '#312e81' },
      emerald: { 50: '#ecfdf5', 100: '#d1fae5', 500: '#10b981', 600: '#059669', 700: '#047857', 800: '#065f46', 900: '#064e3b' },
      rose: { 50: '#fff1f2', 100: '#ffe4e6', 500: '#f43f5e', 600: '#e11d48', 700: '#be123c', 800: '#9f1239', 900: '#881337' },
      slate: { 50: '#f8fafc', 100: '#f1f5f9', 500: '#64748b', 600: '#475569', 700: '#334155', 800: '#1e293b', 900: '#0f172a' }
  };

  const isStudentRoleValue = (role?: string) => role === 'student' || role === 'öğrenci';
  const isAdminRoleValue = (role?: string) => role === 'admin' || role === 'yönetici';

  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
      return () => {
          if (toastTimeoutRef.current) {
              clearTimeout(toastTimeoutRef.current);
          }
      };
  }, []);

  const showToast = (
      message: string,
      type = 'info',
      options?: { actionLabel?: string; onAction?: () => Promise<void> | void; durationMs?: number }
  ) => {
      if (toastTimeoutRef.current) {
          clearTimeout(toastTimeoutRef.current);
      }
      const wrappedOnAction = options?.onAction
          ? async () => {
                if (toastTimeoutRef.current) {
                    clearTimeout(toastTimeoutRef.current);
                    toastTimeoutRef.current = null;
                }
                await options.onAction?.();
            }
          : undefined;
      setAppToast({
          message,
          type,
          actionLabel: options?.actionLabel,
          onAction: wrappedOnAction
      });
      const duration = options?.durationMs ?? (options?.onAction ? 8000 : 4000);
      toastTimeoutRef.current = setTimeout(() => {
          setAppToast({ message: null, type: 'info' });
          toastTimeoutRef.current = null;
      }, duration);
  };

  const requestConfirm = (message: string, onConfirm: () => void, confirmText?: string) => {
      setConfirmModal({ isOpen: true, message, confirmText, onConfirm });
  };

  const setHasUnsavedChanges = useCallback((dirty: boolean) => {
      hasUnsavedChangesRef.current = dirty;
  }, []);

  const guardUnsavedNavigation = (proceed: () => void) => {
      if (!hasUnsavedChangesRef.current) {
          proceed();
          return;
      }
      requestConfirm(
          "Kaydedilmemiş değişiklikleriniz var, devam etmek istiyor musunuz?",
          () => {
              hasUnsavedChangesRef.current = false;
              proceed();
          },
          "Evet, Devam Et"
      );
  };

  const userAccess = useMemo(() => {
      const matchedSchool = (schools || []).find((s: any) => s.id === activeSchoolId);
      const isSpecEd = Boolean(matchedSchool?.isSpecialEducation);
      const liveMatchedUser =
          currentUser && !isStudentRoleValue(currentUser.role)
              ? (users || []).find(
                    (u: any) =>
                        (currentUser.id && u.id === currentUser.id) ||
                        (currentUser.username && u.username === currentUser.username)
                )
              : null;
      const effectiveUser = liveMatchedUser
          ? {
                ...currentUser,
                branch: liveMatchedUser.branch ?? currentUser.branch,
                role: liveMatchedUser.role ?? currentUser.role,
                name: liveMatchedUser.name ?? currentUser.name,
            }
          : currentUser;
      return buildUserAccessContext(effectiveUser, classAdvisors, classes, isSpecEd, branchPermissions);
  }, [currentUser, users, classAdvisors, classes, schools, activeSchoolId, branchPermissions]);

  const navigateTab = (nextTab: string) => {
      let resolvedNextTab = nextTab;
      if (!userAccess.isStudent && activeProject && !canStaffAccessTab(activeProject, nextTab, userAccess)) {
          resolvedNextTab = getFirstAllowedStaffTab(activeProject, userAccess);
      }
      if (resolvedNextTab === activeTab) return;
      guardUnsavedNavigation(() => setActiveTab(resolvedNextTab));
  };

  const requestPrompt = (message: string, defaultValue: string, onConfirm: (val: string) => void) => {
      setPromptModal({ isOpen: true, message, defaultValue, onConfirm });
  };

  // Dummy Actions to allow compilation
  const logout = () => {
      if (currentUser && activeSchoolId) {
          actions.addAuditLog('LOGOUT', 'user', currentUser.id, currentUser.name, null, null, 'low', 'Sistemden çıkış yaptı.');
      }
      setCurrentUser(null);
      sessionStorage.removeItem('currentUser');
      sessionStorage.removeItem('activeProject');
      sessionStorage.removeItem('activeSchoolId');
      sessionStorage.removeItem('activeTab');
      setActiveProject(null);
      setActiveSchoolId("");
      setActiveTab("eval");
      setLoginUsername("");
      setLoginPassword("");
      setLoginCategory("okul");
      setLoginSchoolId("");
      setLoginError("");
      setStudentGuidanceForm(null);
      setStudentGuidanceAnswers({});
      setStudentHomework(null);
      hashSyncInitializedRef.current = false;
      if (typeof window !== 'undefined' && parseAppHash(window.location.hash).project) {
          window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
      }
  };

  // Session Inactivity Timeout Logic (60 minutes)
  useEffect(() => {
        if (!currentUser) return;

        let timeoutId: any;

        const resetTimeout = () => {
            if (timeoutId) clearTimeout(timeoutId);
            timeoutId = setTimeout(() => {
                showToast("Oturum süreniz doldu. Lütfen tekrar giriş yapın.", "warning");
                logout();
            }, 60 * 60 * 1000); // 60 minutes
        };

        const handleActivity = () => {
            resetTimeout();
        };

        const events = ['mousemove', 'mousedown', 'keydown', 'scroll', 'click', 'touchstart', 'wheel'];
        events.forEach(evt => window.addEventListener(evt, handleActivity, { passive: true }));

        resetTimeout();

        return () => {
            if (timeoutId) clearTimeout(timeoutId);
            events.forEach(evt => window.removeEventListener(evt, handleActivity));
        };
  }, [currentUser]);

  // Force-logout all non-superadmin logged-in users when site enters maintenance mode
  useEffect(() => {
      if (maintenanceMode?.isActive && currentUser && currentUser.role !== 'superadmin') {
          showToast("Şu anda bakım ve güncelleme çalışması yapılmaktadır. Oturumunuz sonlandırıldı.", "warning");
          logout();
      }
  }, [maintenanceMode?.isActive, currentUser]);

  useEffect(() => {
      if (!activeSchoolId || activeSchoolId === 'superadmin' || !classes || Object.keys(classes).length === 0) return;
      (async () => {
          try {
              const { ensureArabicSpeechDataSeeded } = await import('./data/arabicSpeechSeedData');
              await ensureArabicSpeechDataSeeded(db, activeSchoolId, classes, schoolPortfolios);
          } catch (e) {
              console.error("Arabic speech seed error:", e);
          }
      })();
  }, [activeSchoolId, classes]);

  const actions = {
      showToast,
      refreshSchoolStats,
      addAuditLog: async (
          action: string, 
          resourceType: string, 
          resourceId: string, 
          resourceName: string, 
          oldValue: any, 
          newValue: any, 
          severity: 'low' | 'medium' | 'high' | 'critical' = 'low',
          reason: string = '',
          explicitActor?: any,
          explicitSchoolId?: string
      ) => {
          const actorUser = explicitActor || currentUser;
          const sId = explicitSchoolId || activeSchoolId;
          
          if (!actorUser || !sId || sId === 'superadmin') return;
          
          try {
              let ipAddress = 'unknown';
              try {
                  const ipRes = await fetch('https://api.ipify.org?format=json');
                  const ipData = await ipRes.json();
                  ipAddress = ipData.ip;
              } catch(e) {}
              
              
              const { formatAuditReasonTR, clampTo15WordsTR } = await import('./components/AuditLogsPanel');
              const nowIso = new Date().toISOString();
              const draftEntry = {
                  logId: `${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
                  timestamp: nowIso,
                  actor: {
                      userId: actorUser.id || 'unknown',
                      name: actorUser.name || actorUser.fullName || 'unknown',
                      role: actorUser.role || 'unknown',
                      ipAddress
                  },
                  action,
                  target: {
                      resourceType,
                      resourceId,
                      resourceName
                  },
                  changes: {
                      oldValue,
                      newValue,
                      reason: reason ? clampTo15WordsTR(reason) : ''
                  },
                  severity
              };
              const finalReason = formatAuditReasonTR(draftEntry);
              const logEntry = {
                  ...draftEntry,
                  changes: {
                      ...draftEntry.changes,
                      reason: finalReason
                  }
              };
              
              const colName = `audit_logs_${sId}`;
              const upperAction = String(action || '').toUpperCase().trim();
              const singleEntryActions = ['SUBMIT_HOMEWORK', 'HOMEWORK_DONE', 'UPDATE_PORTFOLIO', 'SAVE_PORTFOLIO', 'SUBMIT_GUIDANCE', 'SAVE_EXAM_ANALYSIS'];
              if (singleEntryActions.includes(upperAction)) {
                  const datePart = nowIso.split('T')[0];
                  const actorPart = String(actorUser.id || actorUser.name || 'user').replace(/[^a-zA-Z0-9_-]/g, '_');
                  const resPart = String(resourceId || resourceName || 'target').replace(/[^a-zA-Z0-9_-]/g, '_');
                  const deterministicDocId = `${upperAction}_${actorPart}_${resPart}_${datePart}`;
                  await setDoc(doc(db, colName, deterministicDocId), { ...logEntry, logId: deterministicDocId }, { merge: true });
              } else {
                  await addDoc(collection(db, colName), logEntry);
              }
              const est = estimateOpsForAuditAction(upperAction, actorUser.role);
              trackFirestoreRead(est.reads);
              trackFirestoreWrite(est.writes);
              if (est.deletes > 0) trackFirestoreDelete(est.deletes);
          } catch (error) {
              console.error("Audit log error:", error);
          }
      },
      setLoginSchoolId, setLoginCategory, setLoginUsername, setLoginPassword, setAppTheme, setAppToast,
      logout,
      handleLogin: async (e: any) => { 
          if (e && e.preventDefault) e.preventDefault(); 
          setAppToast({ message: null, type: 'info' }); 
          
          if (loginCategory === 'superadmin') {
              // Check superadmins collection
              const saUser = superAdmins.find(u => u.username === loginUsername && u.password === loginPassword);
              if (saUser) {
                  setCurrentUser(saUser);
                  setActiveSchoolId('superadmin');
                  setActiveTab('home');
                  setLoginError("");
                  // Clear login and other states
                  setLoginUsername("");
                  setLoginPassword("");
                  setStudentGuidanceForm(null);
                  return;
              }
              
              // Fallback for first-time setup or if DB is empty
              if (loginUsername === 'Admin' && loginPassword === 'Admin') {
                  setCurrentUser({name: 'Sistem Yöneticisi', role: 'superadmin', id: 'default_admin'});
                  setActiveSchoolId('superadmin');
                  setActiveTab('home');
                  setLoginError("");
                  // Clear login fields
                  setLoginUsername("");
                  setLoginPassword("");
                  setStudentGuidanceForm(null);
                  return;
              }
              setLoginError("Geçersiz yönetici bilgileri.");
              return;
          }

          if (maintenanceMode?.isActive && loginCategory !== 'superadmin') {
              setLoginError("Şu anda bakım ve güncelleme çalışması yapılmaktadır. Yalnızca Sistem Yöneticisi giriş yapabilir.");
              return;
          }

          if (!loginSchoolId) {
              setLoginError("Lütfen seçim yapınız.");
              return;
          }

          // Check school/il/ilce users
          try {
              
              const selectedOrg = schools.find(s => s.id === loginSchoolId);
              if (!selectedOrg) {
                  setLoginError("Kurum bulunamadı.");
                  return;
              }

              const userColName = loginSchoolId === 'default' ? 'users' : `users_${loginSchoolId}`;
              const q = query(collection(db, userColName), where('username', '==', loginUsername), where('password', '==', loginPassword));
              const snap = await getDocs(q);
              
              if (!snap.empty) {
                  const user: any = { id: snap.docs[0].id, ...snap.docs[0].data() };
                  setCurrentUser(user);
                  setActiveSchoolId(loginSchoolId);
                  setActiveProject(null);
                  actions.addAuditLog('LOGIN', 'user', user.id, user.name || user.fullName, null, null, 'low', 'Sisteme giriş yaptı.', user, loginSchoolId);
                  
                  // Reset login fields
                  setLoginUsername("");
                  setLoginPassword("");
                  setStudentGuidanceForm(null);
                  setStudentGuidanceAnswers({});

                  if (user.role === 'student' || user.role === 'öğrenci') {
                    setActiveTab('homework');
                  } else if (isParentRole(user.role)) {
                    setActiveTab('parent_portal');
                  } else {
                    const currentSchool = schools.find((s: any) => s.id === loginSchoolId);
                    if (currentSchool?.isSpecialEducation) {
                      setActiveTab('bep');
                    } else {
                      setActiveTab('eval');
                    }
                  }
                  setLoginError("");
              } else {
                  setLoginError("Kullanıcı adı veya şifre hatalı!");
              }
          } catch (err) {
              console.error("Login error:", err);
              setLoginError("Giriş yapılırken bir hata oluştu.");
          }
      },
      setCurrentUser, setSuperAdminTab, setSupportView, setNewSchoolName, 
      handleCreateSchool: async (orgData: any) => {
          if (!orgData.name) {
              showToast("Lütfen isim girin.", "error");
              return;
          }
          try {
              const { generateCredentials } = await import('./lib/utils');
              
              // Create school/il/ilce doc
              const orgType = orgData.type || 'okul';
              const schoolRef = await addDoc(collection(db, 'schools'), {
                  name: orgData.name,
                  type: orgType,
                  parentId: orgData.parentId || null,
                  districtId: orgData.districtId || null,
                  isActive: true,
                  activeProjects: orgData.activeProjects || ['arif', 'alim'],
                  isSpecialEducation: orgData.isSpecialEducation || false,
                  createdAt: new Date().toISOString()
              });
              
              const schoolId = schoolRef.id;
              
              // Create initial admin user
              let adminName = 'Yönetici';
              let username = 'okul';
              let password = 'okul';
              let role = 'admin';

              if (orgType === 'il') {
                  adminName = 'İl Milli Eğitim';
                  username = 'ilrapor';
                  password = 'ilrapor';
                  role = 'provincial_admin';
              } else if (orgType === 'ilce') {
                  adminName = 'İlçe Milli Eğitim';
                  username = 'ilcerapor';
                  password = 'ilcerapor';
                  role = 'district_admin';
              } else {
                  // For schools, we use 'okul'/'okul' as requested
                  adminName = `${orgData.name} Yöneticisi`;
                  username = 'okul';
                  password = 'okul';
              }

              const userColName = `users_${schoolId}`;
              await addDoc(collection(db, userColName), {
                  name: adminName,
                  role: role,
                  username,
                  password,
                  createdAt: new Date().toISOString()
              });
              
              if (orgType === 'okul') {
                  // Add default student as requested
                  await addDoc(collection(db, userColName), {
                      name: 'Deneme Öğrenci',
                      username: '114',
                      password: '114',
                      role: 'student',
                      classLevel: 'Deneme',
                      schoolId: schoolId,
                      createdAt: new Date().toISOString()
                  });

                  // Initialize system config for the school
                  const sysColName = `system_${schoolId}`;
                  
                  // 1. Initialize curriculum (categories, tasks, etc.)
                  invalidateFirestoreCache(`${sysColName}/curriculum`);
                  await setDoc(doc(db, sysColName, 'curriculum'), {
                      categories: [],
                      tasks: [],
                      successDescriptions: {}, // Use empty object or predefined levels
                      remedialTasks: {},
                      remedialProblems: {},
                      uncompletedReasons: {}
                  });

                  // 2. Initialize schoolData (ONLY classes/students)
                  await setDoc(doc(db, sysColName, 'schoolData'), {
                      'Deneme': ['Deneme Öğrenci']
                  });
              }
              
              setNewSchoolName('');
              showToast(`${orgType === 'okul' ? 'Okul' : orgType === 'ilce' ? 'İlçe' : 'İl'} başarıyla oluşturuldu.`, "success");
          } catch (error) {
              console.error("Error creating organization:", error);
              showToast("Hata oluştu.", "error");
          }
      },
      handleEditSchoolName: async (schoolId: string, newName: string) => {
          try {
              await updateDoc(doc(db, 'schools', schoolId), {
                  name: newName
              });
              showToast("Okul adı güncellendi.", "success");
          } catch (error) {
              console.error("Error updating school name:", error);
              showToast("Okul adı güncellenirken bir hata oluştu.", "error");
          }
      },
      handleUpdateSchoolLinks: async (schoolId: string, links: { parentId?: string | null, districtId?: string | null }) => {
          try {
              await updateDoc(doc(db, 'schools', schoolId), links);
              showToast("Kurum bağlantıları güncellendi.", "success");
          } catch (error) {
              console.error("Error updating school links:", error);
              showToast("Bağlantılar güncellenirken bir hata oluştu.", "error");
          }
      },
      handleImpersonate: (school: any) => {
          const prefix = currentUser.role === 'superadmin' ? 'Süper Yönetici' : 
                         currentUser.role === 'provincial_admin' ? 'İl Müd.' : 'İlçe Müd.';
          
          let role = 'admin';
          if (school.type === 'il') role = 'provincial_admin';
          else if (school.type === 'ilce') role = 'district_admin';

          setCurrentUser({
              ...currentUser,
              originalRole: currentUser.originalRole || currentUser.role,
              originalSchoolId: currentUser.originalSchoolId !== undefined ? currentUser.originalSchoolId : activeSchoolId,
              originalName: currentUser.originalName || currentUser.name,
              role: role,
              name: `${prefix} (${school.name})`
          });
          setActiveSchoolId(school.id);
          setActiveProject(null);
          if (role === 'admin') {
              setActiveTab('eval');
          }
      }, 
      handleToggleSchoolStatus: async (schoolId: string, currentStatus: boolean) => {
          try {
              await updateDoc(doc(db, 'schools', schoolId), {
                  isActive: !currentStatus
              });
              showToast(`Okul ${!currentStatus ? 'aktifleştirildi' : 'pasife alındı'}.`, "success");
          } catch (error) {
              console.error("Error toggling school status:", error);
              showToast("İşlem sırasında bir hata oluştu.", "error");
          }
      },
      handleToggleSchoolAi: async (schoolId: string, currentEnabled: boolean = true) => {
          try {
              const nextEnabled = !currentEnabled;
              await updateDoc(doc(db, 'schools', schoolId), {
                  aiEnabled: nextEnabled
              });
              showToast(
                  `Yapay zekâ özellikleri bu kurum için ${nextEnabled ? 'açıldı' : 'kapatıldı'}.`,
                  'success'
              );
          } catch (error) {
              console.error('Error toggling school AI:', error);
              showToast('Yapay zekâ ayarı güncellenirken bir hata oluştu.', 'error');
          }
      },
      handleToggleSchoolDemoData: async (schoolId: string, currentAllowed: boolean = false) => {
          try {
              const nextAllowed = !currentAllowed;
              await updateDoc(doc(db, 'schools', schoolId), {
                  allowDemoData: nextAllowed
              });
              showToast(
                  `Örnek/demo veri üretme izni bu kurum için ${nextAllowed ? 'açıldı' : 'kapatıldı'}.`,
                  'success'
              );
          } catch (error) {
              console.error('Error toggling school demo data:', error);
              showToast('Demo veri izni güncellenirken bir hata oluştu.', 'error');
          }
      },
      handleUpdateStudentVisibility: async (
          schoolId: string,
          nextSettings: Partial<SchoolStudentVisibilitySettings>
      ) => {
          try {
              const currentSchoolDoc = schools.find((s: any) => s.id === schoolId);
              const merged = resolveStudentVisibility({
                  ...resolveStudentVisibility(currentSchoolDoc),
                  ...nextSettings
              });
              await updateDoc(doc(db, 'schools', schoolId), {
                  studentVisibility: merged
              });
              showToast('Öğrenci görünürlük ayarları kaydedildi.', 'success');
          } catch (error) {
              console.error('Error updating student visibility settings:', error);
              showToast('Görünürlük ayarları güncellenirken bir hata oluştu.', 'error');
          }
      },
      refreshStaticCache: async () => {
          setIsRefreshingStaticCache(true);
          try {
              invalidateFirestoreCache();
              setStaticCacheRefreshTick((prev) => prev + 1);
              showToast('Okul ayarları, müfredat ve arşiv verileri yenilendi.', 'success');
          } finally {
              setTimeout(() => setIsRefreshingStaticCache(false), 500);
          }
      },
      requestPrompt, 
      handleDeleteSchool: async (schoolId: string) => {
          try {
              const userColName = schoolId === 'default' ? 'users' : `users_${schoolId}`;
              const sysColName = schoolId === 'default' ? 'system' : `system_${schoolId}`;

              const [usersSnap, sdSnap, tcSnap] = await Promise.all([
                  getDocs(collection(db, userColName)),
                  getDoc(doc(db, sysColName, 'schoolData')),
                  getDoc(doc(db, sysColName, 'teacherConfig')),
              ]);

              const allUsers = usersSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, any>) }));
              const schoolData = sdSnap.exists() ? (sdSnap.data() as Record<string, any>) : null;
              const teacherConfig = tcSnap.exists() ? (tcSnap.data() as Record<string, any>) : null;

              const stats = computeSingleSchoolStats({
                  schoolData,
                  teacherConfig,
                  users: allUsers,
              });

              if (stats.studentCount > 0 || stats.teacherCount > 0 || stats.classCount > 0) {
                  showToast(
                      `İçinde veri olan okullar silinemez! (${stats.studentCount} öğrenci, ${stats.teacherCount} öğretmen, ${stats.classCount} sınıf)`,
                      "error"
                  );
                  return;
              }

              const orphanStudentDocs = allUsers.filter((u: any) => {
                  const role = String(u?.role || '').trim().toLowerCase();
                  return role === 'student' || role === 'öğrenci';
              });

              const confirmMessage = orphanStudentDocs.length > 0
                  ? `Bu okulu silmek istediğinize emin misiniz? (Aktif sınıfı bulunmayan ${orphanStudentDocs.length} artık öğrenci kaydı da temizlenecektir.)`
                  : "Bu okulu silmek istediğinize emin misiniz?";

              requestConfirm(confirmMessage, async () => {
                  try {
                      // Clean up orphan student user docs that belong to no active class
                      for (let i = 0; i < orphanStudentDocs.length; i += 450) {
                          const batch = writeBatch(db);
                          orphanStudentDocs.slice(i, i + 450).forEach((u: any) => {
                              batch.delete(doc(db, userColName, u.id));
                          });
                          await batch.commit();
                      }

                      await deleteDoc(doc(db, 'schools', schoolId));
                      trackFirestoreDelete(1 + orphanStudentDocs.length);
                      setSchoolStats((prev: any) => {
                          if (!prev || !prev[schoolId]) return prev;
                          const next = { ...prev };
                          delete next[schoolId];
                          return next;
                      });
                      showToast("Okul başarıyla silindi.", "success");
                  } catch (error) {
                      console.error("Error deleting school:", error);
                      showToast("Okul silinirken bir hata oluştu.", "error");
                  }
              });
          } catch (error) {
              console.error("Error checking school data:", error);
              showToast("Okul verileri kontrol edilirken bir hata oluştu.", "error");
          }
      },
      setNewSa, 
      handleAddSuperAdmin: async () => {
          if (!newSa.name || !newSa.username || !newSa.password) {
              showToast("Lütfen tüm alanları doldurun.", "error");
              return;
          }
          try {
              await addDoc(collection(db, 'superadmins'), {
                  name: newSa.name,
                  username: newSa.username,
                  password: newSa.password, // In a real app, this should be hashed or handled via Firebase Auth
                  role: 'superadmin',
                  createdAt: new Date().toISOString()
              });
              trackFirestoreWrite(1);
              setNewSa({name: '', username: '', password: ''});
              showToast("Süper yönetici başarıyla eklendi.", "success");
          } catch (error) {
              console.error("Error adding super admin:", error);
              showToast("Yönetici eklenirken bir hata oluştu.", "error");
          }
      }, 
      handleDeleteSuperAdmin: async (id: string) => {
          requestConfirm("Bu yöneticiyi silmek istediğinize emin misiniz?", async () => {
              try {
                  await deleteDoc(doc(db, 'superadmins', id));
                  trackFirestoreDelete(1);
                  showToast("Yönetici başarıyla silindi.", "success");
              } catch (error) {
                  console.error("Error deleting super admin:", error);
                  showToast("Yönetici silinirken bir hata oluştu.", "error");
              }
          });
      }, 
      setSaPasswordForm, handleSaPasswordChange: () => {},
      renderSupportContent: (isSuperAdmin: boolean) => (
          <Suspense fallback={<SkeletonLoader variant="list" />}>
              <SupportTickets state={state} actions={actions} isSuperAdmin={isSuperAdmin} />
          </Suspense>
      ),
      setSelectedTicket, setTicketForm, 
      handleCreateTicket: async () => {
          if (!ticketForm.subject || !ticketForm.message) {
              showToast("Lütfen konu ve mesaj alanlarını doldurun.", "error");
              return;
          }
          try {
              const school = schools.find(s => s.id === activeSchoolId);
              const now = new Date().toISOString();
              await addDoc(collection(db, 'support_tickets'), {
                  schoolId: activeSchoolId,
                  schoolName: school?.name || 'Bilinmeyen Okul',
                  senderName: currentUser.name || currentUser.username || 'Öğretmen',
                  senderEmail: currentUser.email || '',
                  senderRole: currentUser.role,
                  subject: ticketForm.subject,
                  status: 'open',
                  createdAt: now,
                  updatedAt: now,
                  messages: [{
                      id: Date.now().toString(),
                      senderName: currentUser.name || currentUser.username || 'Öğretmen',
                      senderRole: currentUser.role,
                      content: ticketForm.message,
                      date: now
                  }]
              });
              setTicketForm({subject: '', message: ''});
              setSupportView('list');
              showToast("Destek talebiniz başarıyla oluşturuldu.", "success");
          } catch (error) {
              console.error("Error creating ticket:", error);
              showToast("Talep oluşturulurken bir hata oluştu.", "error");
          }
      }, 
      setTicketReply, 
      handleReplyTicket: async (ticketId: string) => {
          if (!ticketReply) return;
          try {
              const now = new Date().toISOString();
              await updateDoc(doc(db, 'support_tickets', ticketId), {
                  status: currentUser.role === 'superadmin' ? 'answered' : 'open',
                  updatedAt: now,
                  messages: arrayUnion({
                      id: Date.now().toString(),
                      senderName: currentUser.name || currentUser.username || 'Öğretmen',
                      senderRole: currentUser.role,
                      content: ticketReply,
                      date: now
                  })
              });
              setTicketReply('');
              showToast("Yanıtınız gönderildi.", "success");
          } catch (error) {
              console.error("Error replying to ticket:", error);
              showToast("Yanıt gönderilirken bir hata oluştu.", "error");
          }
      }, 
      handleCloseTicket: async (ticketId: string) => {
          try {
              await updateDoc(doc(db, 'support_tickets', ticketId), {
                  status: 'closed',
                  updatedAt: new Date().toISOString()
              });
              showToast("Talep kapatıldı.", "success");
          } catch (error) {
              console.error("Error closing ticket:", error);
              showToast("Talep kapatılırken bir hata oluştu.", "error");
          }
      },
      handleDeleteTicket: async (ticketId: string) => {
          requestConfirm("Bu destek talebini kalıcı olarak silmek istediğinize emin misiniz?", async () => {
              try {
                  await deleteDoc(doc(db, 'support_tickets', ticketId));
                  trackFirestoreDelete(1);
                  if (selectedTicket === ticketId) {
                      setSelectedTicket(null);
                      setSupportView('list');
                  }
                  showToast("Destek talebi kalıcı olarak silindi.", "success");
              } catch (error) {
                  console.error("Error deleting ticket:", error);
                  showToast("Destek talebi silinirken bir hata oluştu.", "error");
              }
          });
      },
      handleSaveAnnouncement: async (payload: { text: string; isActive: boolean }) => {
          try {
              const nextData = {
                  text: payload.text.trim(),
                  isActive: payload.isActive && Boolean(payload.text.trim()),
                  updatedAt: new Date().toISOString(),
                  updatedBy: currentUser?.name || 'Sistem Yöneticisi'
              };
              await setDoc(doc(db, 'platform_settings', 'announcement'), nextData, { merge: true });
              setPlatformAnnouncement(nextData);
              localStorage.setItem('maarif_platform_announcement', JSON.stringify(nextData));
              showToast(nextData.text ? "Giriş ekranı duyurusu güncellendi." : "Duyuru kaldırıldı.", "success");
          } catch (error) {
              console.error("Error saving announcement:", error);
              showToast("Duyuru kaydedilirken hata oluştu.", "error");
          }
      },
      handleToggleMaintenance: async (nextActive: boolean, customMessage?: string) => {
          const executeToggle = async () => {
              try {
                  const nextData = {
                      isActive: nextActive,
                      message: (customMessage || '').trim() || 'Şu anda bakım ve güncelleme çalışması yapılmaktadır.',
                      updatedAt: new Date().toISOString(),
                      updatedBy: currentUser?.name || 'Sistem Yöneticisi'
                  };
                  await setDoc(doc(db, 'platform_settings', 'maintenance'), nextData, { merge: true });
                  setMaintenanceMode(nextData);
                  localStorage.setItem('maarif_maintenance_mode', JSON.stringify(nextData));
                  showToast(
                      nextActive
                          ? "Site bakım ve güncelleme moduna alındı. Tüm kullanıcı oturumları sonlandırıldı."
                          : "Bakım modu kapatıldı. Site tüm kullanıcılara tekrar açıldı.",
                      nextActive ? "warning" : "success"
                  );
              } catch (error) {
                  console.error("Error updating maintenance mode:", error);
                  showToast("Bakım modu güncellenirken bir hata oluştu.", "error");
              }
          };

          if (nextActive) {
              requestConfirm(
                  "Site bakım ve güncelleme moduna alınacak ve şu an sisteme giriş yapmış olan tüm kullanıcılar (yöneticiler hariç) otomatik olarak çıkarılacaktır. Devam etmek istiyor musunuz?",
                  executeToggle,
                  "Evet"
              );
          } else {
              await executeToggle();
          }
      }, 
      handleUpdateTeacherPerfConfig: async (newConfig: any) => {
          try {
              const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
              invalidateFirestoreCache(`${sysColName}/teacherPerfConfig`);
              await setDoc(doc(db, sysColName, 'teacherPerfConfig'), newConfig);
              showToast("Öğretmen performans ayarları güncellendi.", "success");
          } catch (error) {
              console.error("Error updating teacher perf config:", error);
              showToast("Ayarlar güncellenirken bir hata oluştu.", "error");
          }
      },
      requestConfirm,
      handleDownloadPDF: () => {
          setTimeout(() => {
              window.print();
          }, 100);
      },
      handleTaskChange: async (cat: string, tIdx: number, field: string, value: any) => {
          if (!selectedStudent || !activeSchoolId) return;

          const targetStudent = selectedStudent;
          const docId = getEvaluationDocId(targetStudent);
          if (!docId) return;

          const saveSeq = ++evalSaveSeqRef.current;
          setEvaluationSaveStatus('saving');
          hasUnsavedChangesRef.current = true;

          // Compute next student evaluation record & minimal Firestore patch synchronously
          // (avoids React 18 deferred state updater skipping setDoc!)
          const prevStudentRecord = getStudentEvaluationRecord(evaluationsRef.current, targetStudent);
          const evaluatorName = currentUser?.name || currentUser?.username || 'Öğretmen';
          const { nextStudentRecord, firestorePatch } = buildTaskEvaluationMutation({
              prevStudentRecord,
              category: cat,
              taskIdx: tIdx,
              field,
              value,
              evaluatorName,
              successDescriptions,
              remedialProblems,
              remedialTasks,
              uncompletedReasons,
          });

          const nextEvaluations = {
              ...evaluationsRef.current,
              [docId]: nextStudentRecord,
              ...(targetStudent !== docId ? { [targetStudent]: nextStudentRecord } : {}),
          };
          evaluationsRef.current = nextEvaluations;
          setEvaluations(nextEvaluations);

          const colName = `evaluations_${activeSchoolId}`;
          const prevChain = evalWriteQueueRef.current[docId] || Promise.resolve();
          const writePromise = prevChain
              .catch(() => {})
              .then(async () => {
                  await setDoc(doc(db, colName, docId), firestorePatch, { merge: true });
              });
          evalWriteQueueRef.current[docId] = writePromise;

          try {
              await writePromise;
              if (evalSaveSeqRef.current === saveSeq) {
                  setEvaluationSaveStatus('saved');
                  hasUnsavedChangesRef.current = false;
              }
          } catch (error) {
              console.error("Error saving evaluation:", error);
              if (evalSaveSeqRef.current === saveSeq) {
                  setEvaluationSaveStatus('error');
                  hasUnsavedChangesRef.current = true;
              }
              showToast("Değerlendirme kaydedilemedi. Lütfen bağlantınızı kontrol edip tekrar deneyin.", "error");
          }
      },
      handleSloganChange: () => {
          if (!isAdminRoleValue(currentUser?.role)) return;
          const currentSlogan = schools.find(s => s.id === activeSchoolId)?.slogan || '';
          requestPrompt("Okul Sloganını Güncelle", currentSlogan, async (newSlogan) => {
              if (newSlogan === null) return;
              try {
                  await updateDoc(doc(db, 'schools', activeSchoolId), { slogan: newSlogan });
                  showToast("Slogan güncellendi.", "success");
                  // Update local state
                  setSchools(prev => prev.map(s => s.id === activeSchoolId ? { ...s, slogan: newSlogan } : s));
              } catch (error) {
                  console.error("Error updating slogan:", error);
                  showToast("Slogan güncellenirken bir hata oluştu.", "error");
              }
          });
      },
      setNewActivity,
      handleAddActivity: async () => {
          if (!selectedStudent || !activeSchoolId || !newActivity.description || !newActivity.levelId || !newActivity.rubricId) {
              showToast("Lütfen tüm alanları doldurun.", "error");
              return;
          }

          const level = devCardConfig.levels.find((l: any) => l.id.toString() === newActivity.levelId);
          const rubric = devCardConfig.rubrics.find((r: any) => r.id.toString() === newActivity.rubricId);
          const score = (level?.score || 0) * (rubric?.multiplier || 0);

          const activity = {
              id: Date.now().toString(),
              date: new Date().toISOString().split('T')[0],
              description: newActivity.description,
              levelId: newActivity.levelId,
              rubricId: newActivity.rubricId,
              score: score
          };

          const updatedActivities = [activity, ...devCardData.activities];
          setDevCardData((prev: any) => ({ ...prev, activities: updatedActivities }));
          setSchoolPortfolios((prev: any) => {
              const newList = [...prev];
              const idx = newList.findIndex((s: any) => s.fullName === selectedStudent || s.id === selectedStudent);
              if (idx !== -1) {
                  newList[idx] = { ...newList[idx], activities: updatedActivities };
              } else {
                  newList.push({ id: selectedStudent, fullName: selectedStudent, activities: updatedActivities, behaviorLog: [] });
              }
              return newList;
          });
          
          try {
              
              // Save to the portfolios collection as requested
              const colName = `portfolios_${activeSchoolId}`;
              const docRef = doc(db, colName, selectedStudent);
              const docSnap = await getDoc(docRef);
              
              if (docSnap.exists()) {
                  await updateDoc(docRef, {
                      fullName: selectedStudent,
                      'developmentCard.activities': updatedActivities
                  });
              } else {
                  await setDoc(docRef, {
                      fullName: selectedStudent,
                      developmentCard: {
                          activities: updatedActivities
                      }
                  });
              }
              
              setNewActivity({ description: '', levelId: '', rubricId: '' });
              actions.addAuditLog(
                  'SCORE_DEVCARD',
                  'portfolio',
                  selectedStudent,
                  selectedStudent,
                  null,
                  activity,
                  'low',
                  `Gelişim kartı puanladı: ${activity.description} (+${activity.score} puan).`
              );
              showToast("Aktivite eklendi.", "success");
          } catch (error) {
              console.error("Error adding activity:", error);
              showToast("Aktivite eklenirken bir hata oluştu.", "error");
          }
      },
            handleToggleBadge: async (badgeId: string | number) => {
          if (!selectedStudent || !activeSchoolId) return;
          try {
              const currentBadges = devCardData.manualBadges || [];
              let updatedBadges = [...currentBadges];
              if (updatedBadges.includes(badgeId)) {
                  updatedBadges = updatedBadges.filter(id => id !== badgeId);
              } else {
                  updatedBadges.push(badgeId);
              }
              const colName = `portfolios_${activeSchoolId}`;
              const docRef = doc(db, colName, selectedStudent);
              const docSnap = await getDoc(docRef);
              if (docSnap.exists()) {
                  await updateDoc(docRef, { manualBadges: updatedBadges });
              } else {
                  await setDoc(docRef, { manualBadges: updatedBadges });
              }
              showToast("Rozet güncellendi.", "success");
          } catch (error) {
              console.error("Error toggling badge:", error);
              showToast("Rozet güncellenirken bir hata oluştu.", "error");
          }
      },
      handleDeleteActivity: async (activityId: string) => {
          if (!selectedStudent || !activeSchoolId) return;

          requestConfirm("Bu aktiviteyi silmek istediğinize emin misiniz?", async () => {
              const updatedActivities = devCardData.activities.filter((a: any) => a.id !== activityId);
              setDevCardData((prev: any) => ({ ...prev, activities: updatedActivities }));
              setSchoolPortfolios((prev: any) => {
                  const newList = [...prev];
                  const idx = newList.findIndex((s: any) => s.fullName === selectedStudent || s.id === selectedStudent);
                  if (idx !== -1) {
                      newList[idx] = { ...newList[idx], activities: updatedActivities };
                  }
                  return newList;
              });
              try {
                  const colName = `portfolios_${activeSchoolId}`;
                  await updateDoc(doc(db, colName, selectedStudent), {
                      fullName: selectedStudent,
                      'developmentCard.activities': updatedActivities
                  });
                  actions.addAuditLog(
                      'DELETE_DEVCARD',
                      'portfolio',
                      selectedStudent,
                      selectedStudent,
                      null,
                      null,
                      'medium',
                      'Gelişim kartından bir performans kaydını sildi.'
                  );
                  showToast("Aktivite silindi.", "success");
              } catch (error) {
                  console.error("Error deleting activity:", error);
                  showToast("Aktivite silinirken bir hata oluştu.", "error");
              }
          });
      },
      handleDownloadDevCardPDF: () => {
          setTimeout(() => {
              window.print();
          }, 100);
      },
      setSelectedTeacherForPerf, 
      setNewTeacherActivity, 
      handleAddTeacherActivity: async () => {
          if (!selectedTeacherForPerf || !newTeacherActivity.description || !newTeacherActivity.taskTypeId || !newTeacherActivity.rubricId) {
              showToast("Lütfen tüm alanları doldurun.", "error");
              return;
          }
          try {
              const colName = activeSchoolId === 'default' ? 'teacher_performances' : `teacher_performances_${activeSchoolId}`;
              
              const activity = {
                  id: Date.now().toString(),
                  date: new Date().toISOString(),
                  description: newTeacherActivity.description,
                  taskTypeId: newTeacherActivity.taskTypeId,
                  rubricId: newTeacherActivity.rubricId,
                  addedBy: currentUser.name
              };

              const docRef = doc(db, colName, selectedTeacherForPerf);
              const docSnap = await getDoc(docRef);

              if (docSnap.exists()) {
                  await updateDoc(docRef, {
                      activities: arrayUnion(activity)
                  });
              } else {
                  await setDoc(docRef, {
                      activities: [activity]
                  });
              }

              setNewTeacherActivity({ description: '', taskTypeId: '', rubricId: '' });
              showToast("Faaliyet başarıyla eklendi.", "success");
          } catch (error) {
              console.error("Error adding teacher activity:", error);
              showToast("Faaliyet eklenirken bir hata oluştu.", "error");
          }
      }, 
      handleDeleteTeacherActivity: async (activityId: string) => {
          requestConfirm("Bu faaliyeti silmek istediğinize emin misiniz?", async () => {
              try {
                  const colName = activeSchoolId === 'default' ? 'teacher_performances' : `teacher_performances_${activeSchoolId}`;
                  
                  const docRef = doc(db, colName, selectedTeacherForPerf);
                  const docSnap = await getDoc(docRef);
                  
                  if (docSnap.exists()) {
                      const data = docSnap.data();
                      const updatedActivities = (data.activities || []).filter((a: any) => a.id !== activityId);
                      await updateDoc(docRef, {
                          activities: updatedActivities
                      });
                      showToast("Faaliyet silindi.", "success");
                  }
              } catch (error) {
                  console.error("Error deleting teacher activity:", error);
                  showToast("Faaliyet silinirken bir hata oluştu.", "error");
              }
          });
      },
      setActiveBehaviorCard, 
      handleAddBehavior: async (behavior: any, card: any) => {
          if (!selectedStudent || !activeSchoolId) return;

          const checkAutoAwards = (currentLog: any[]) => {
              let newLog = [...currentLog];
              const now = new Date();
              const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
              const oneMonthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

              let weeklyPositivePoints = 0;
              let monthlyPositivePoints = 0;
              let hasWeeklyAwardThisWeek = false;
              let hasMonthlyAwardThisMonth = false;

              newLog.forEach(log => {
                  if (log.isDeleted) return;
                  const logDate = new Date(log.date);
                  
                  const isWeekly = log.description?.includes("Haftalık +20 Puan Başarısı") || log.isAutoWeekly;
                  const isMonthly = log.description?.includes("Aylık +50 Puan Başarısı") || log.isAutoMonthly;

                  if (isWeekly && logDate >= oneWeekAgo) {
                      hasWeeklyAwardThisWeek = true;
                  }
                  if (isMonthly && logDate >= oneMonthAgo) {
                      hasMonthlyAwardThisMonth = true;
                  }
                  
                  if (log.score > 0 && log.type === 'behavior' && !isWeekly && !isMonthly) {
                      if (logDate >= oneWeekAgo) weeklyPositivePoints += Number(log.score);
                      if (logDate >= oneMonthAgo) monthlyPositivePoints += Number(log.score);
                  }
              });

              let addedAuto = false;
              if (weeklyPositivePoints >= 20 && !hasWeeklyAwardThisWeek) {
                  newLog.push({
                      id: (Date.now() + 1).toString(),
                      date: new Date().toISOString(),
                      description: "Haftalık +20 Puan Başarısı",
                      score: 10,
                      card: 'white',
                      type: 'behavior',
                      addedBy: 'SİSTEM',
                      isDeleted: false,
                      isAutoWeekly: true
                  });
                  addedAuto = true;
              }

              if (monthlyPositivePoints >= 50 && !hasMonthlyAwardThisMonth) {
                  newLog.push({
                      id: (Date.now() + (addedAuto ? 2 : 1)).toString(),
                      date: new Date().toISOString(),
                      description: "Aylık +50 Puan Başarısı",
                      score: 10,
                      card: 'white',
                      type: 'behavior',
                      addedBy: 'SİSTEM',
                      isDeleted: false,
                      isAutoMonthly: true
                  });
              }
              return newLog;
          };
          
          const logEntry: any = {
              id: Date.now().toString(),
              date: new Date().toISOString(),
              description: behavior.text,
              score: typeof behavior.points === 'number' && !Number.isNaN(behavior.points) ? behavior.points : (card?.score || 0),
              card: behavior.cardId || card?.id || 'struggle_pos',
              type: 'behavior',
              addedBy: currentUser?.username || currentUser?.name || 'Yönetici',
              isDeleted: false,
              ...(behavior.isManual ? { isManual: true } : {}),
              ...(behavior.customLabel ? { customLabel: behavior.customLabel } : {})
          };

          let updatedLog = [...behaviorLog, logEntry];
          updatedLog = checkAutoAwards(updatedLog);
          
          setBehaviorLog(updatedLog);
          setSchoolPortfolios((prev: any) => {
              const newList = [...prev];
              const idx = newList.findIndex((s: any) => s.fullName === selectedStudent);
              if (idx !== -1) {
                  newList[idx] = { ...newList[idx], behaviorLog: updatedLog };
              } else {
                  newList.push({ id: selectedStudent, fullName: selectedStudent, activities: [], behaviorLog: updatedLog });
              }
              return newList;
          });
          
          try {
              const colName = `portfolios_${activeSchoolId}`;
              const docRef = doc(db, colName, selectedStudent);
              const docSnap = await getDoc(docRef);
              
              if (docSnap.exists()) {
                  await updateDoc(docRef, { fullName: selectedStudent, behaviorLog: updatedLog });
              } else {
                  await setDoc(docRef, { fullName: selectedStudent, behaviorLog: updatedLog });
              }
              actions.addAuditLog('ADD_BEHAVIOR', 'portfolio', selectedStudent, selectedStudent, null, logEntry, 'medium', `Davranış notu girdi: ${behavior.text}`);
              showToast("Davranış notu eklendi.", "success");
          } catch (error) {
              console.error("Error adding behavior:", error);
              showToast("Hata oluştu.", "error");
          }
      },
      handleAddCompensation: async (card: any) => {
          if (!selectedStudent || !activeSchoolId) return;
          
          const logEntry = {
              id: Date.now().toString(),
              date: new Date().toISOString(),
              description: `Telafi Görevi: ${card.name}`,
              score: card.compensation || 0,
              card: card.id,
              type: 'compensation',
              addedBy: currentUser.username,
              isDeleted: false
          };

          const updatedLog = [...behaviorLog, logEntry];
          
          setBehaviorLog(updatedLog);
          setSchoolPortfolios((prev: any) => {
              const newList = [...prev];
              const idx = newList.findIndex((s: any) => s.fullName === selectedStudent);
              if (idx !== -1) {
                  newList[idx] = { ...newList[idx], behaviorLog: updatedLog };
              } else {
                  newList.push({ id: selectedStudent, fullName: selectedStudent, activities: [], behaviorLog: updatedLog });
              }
              return newList;
          });
          
          try {
              const colName = `portfolios_${activeSchoolId}`;
              const docRef = doc(db, colName, selectedStudent);
              const docSnap = await getDoc(docRef);
              
              if (docSnap.exists()) {
                  await updateDoc(docRef, { fullName: selectedStudent, behaviorLog: updatedLog });
              } else {
                  await setDoc(docRef, { fullName: selectedStudent, behaviorLog: updatedLog });
              }
              showToast("Telafi görevi eklendi.", "success");
          } catch (error) {
              console.error("Error adding compensation:", error);
              showToast("Hata oluştu.", "error");
          }
      },
      handleSoftDeleteBehavior: async (logId: string) => {
          if (!selectedStudent || !activeSchoolId) return;

          requestConfirm("Bu kaydı silmek istediğinize emin misiniz?", async () => {
              const updatedLog = behaviorLog.map((l: any) => l.id === logId ? { ...l, isDeleted: true } : l);
              
              setBehaviorLog(updatedLog);
              setSchoolPortfolios((prev: any) => {
                  const newList = [...prev];
                  const idx = newList.findIndex((s: any) => s.fullName === selectedStudent);
                  if (idx !== -1) {
                      newList[idx] = { ...newList[idx], behaviorLog: updatedLog };
                  }
                  return newList;
              });
              try {
                  const colName = `portfolios_${activeSchoolId}`;
                  await updateDoc(doc(db, colName, selectedStudent), { behaviorLog: updatedLog });
                  const deletedLog = behaviorLog.find((l: any) => l.id === logId);
                  actions.addAuditLog('DELETE_BEHAVIOR', 'portfolio', selectedStudent, selectedStudent, deletedLog, { ...deletedLog, isDeleted: true }, 'high', `Davranış kaydını sildi: ${deletedLog?.description || ''}`);
                  showToast("Kayıt silindi.", "success");
              } catch (error) {
                  console.error("Error deleting behavior log:", error);
                  showToast("Hata oluştu.", "error");
              }
          });
      },
      setHomeworkTab, setAssignmentType, setAdminHomeworkForm, 
      setGkTab, setSelectedGkReportAssignment, setGkFilterClass,
      handleHomeworkClassToggle: (cls: string) => {
          setAdminHomeworkForm(prev => ({
              ...prev,
              classes: prev.classes.includes(cls as never) 
                  ? prev.classes.filter(c => c !== cls) 
                  : [...prev.classes, cls as never]
          }));
      }, 
      handleHomeworkExcelUpload: (e: any) => {
          const file = e.target.files[0];
          if (!file) return;
          setAdminHomeworkForm(prev => ({ ...prev, fileName: file.name }));
          
          import('xlsx').then(XLSX => {
              const reader = new FileReader();
              reader.onload = (evt: any) => {
                  const bstr = evt.target.result;
                  const wb = XLSX.read(bstr, { type: 'binary' });
                  const wsname = wb.SheetNames[0];
                  const ws = wb.Sheets[wsname];
                  const data = XLSX.utils.sheet_to_json(ws, { header: 1 });
                  
                  // Check if first row is a header
                  let rowsToProcess = data as any[][];
                  const firstRowStr = String(rowsToProcess[0]?.[0] || '').toLowerCase();
                  if (firstRowStr === 'soru' || firstRowStr === 'question' || firstRowStr === 'kelime') {
                      rowsToProcess = rowsToProcess.slice(1);
                  }

                  const questions = rowsToProcess.map((row: any) => {
                      if (!row || row.length === 0) return null;
                      const clean = (val: any) => val ? String(val).trim() : '';

                      if (assignmentType === 'kelime') return { word: clean(row[0]), meaning: clean(row[1]) };
                      if (assignmentType === 'dogruYanlis') return { sentence: clean(row[0]), answer: clean(row[1]) };
                      if (assignmentType === 'bosluk') return { sentence: clean(row[0]), answer: clean(row[1]) };
                      if (assignmentType === 'coktanSecmeli') {
                          return { 
                              question: clean(row[0]), 
                              a: clean(row[1]), 
                              b: clean(row[2]), 
                              c: clean(row[3]), 
                              d: clean(row[4]), 
                              answer: clean(row[5]) 
                          };
                      }
                      return null;
                  }).filter(q => q !== null);
                  
                  setAdminHomeworkForm(prev => ({ ...prev, questions }));
                  showToast(`${questions.length} soru yüklendi.`, "success");
              };
              reader.readAsBinaryString(file);
          });
      },
      handleCreateAssignment: async () => {
          if (!adminHomeworkForm.title || adminHomeworkForm.classes.length === 0 || adminHomeworkForm.questions.length === 0) {
              showToast("Lütfen tüm alanları doldurun ve Excel yükleyin.", "error");
              return;
          }
          if ((adminHomeworkForm as any).targetType === 'student' && !(adminHomeworkForm as any).targetStudent) {
              showToast("Lütfen hedef öğrenciyi seçiniz.", "error");
              return;
          }

          try {
              const colName = activeSchoolId === 'default' ? 'assignments' : `assignments_${activeSchoolId}`;
              
              await addDoc(collection(db, colName), {
                  ...adminHomeworkForm,
                  type: assignmentType,
                  createdAt: new Date().toISOString(),
                  createdBy: currentUser.username
              });

              setAdminHomeworkForm({ title: '', classes: [], dueDate: '', fileName: '', questions: [] });
              showToast("Ödev başarıyla atandı.", "success");
          } catch (error) {
              console.error("Error creating assignment:", error);
              showToast("Ödev oluşturulurken hata oluştu.", "error");
          }
      }, 
      setEditAssignmentData, 
      handleDeleteAssignment: async (id: string) => {
          requestConfirm("Bu ödevi silmek istediğinize emin misiniz? Kayıt Çöp Kutusu'na taşınacaktır.", async () => {
              try {
                  const { moveToTrashBin, restoreFromTrashBin } = await import('./utils/trashBinService');
                  const colName = activeSchoolId === 'default' ? 'assignments' : `assignments_${activeSchoolId}`;
                  const snap = await getDoc(doc(db, colName, id));
                  const targetAsgn = snap.exists()
                      ? { id, ...snap.data() }
                      : (assignments || []).find((a: any) => a.id === id);

                  let trashItem: any = null;
                  if (targetAsgn) {
                      const titleParts = [
                          targetAsgn.title || targetAsgn.subject || 'Ödev',
                          targetAsgn.className || targetAsgn.targetClass || ''
                      ].filter(Boolean);
                      trashItem = await moveToTrashBin({
                          schoolId: activeSchoolId || 'default',
                          originalCollection: colName,
                          originalDocId: id,
                          moduleName: 'Ödevler',
                          title: titleParts.join(' - '),
                          subtitle: targetAsgn.dueDate ? `Son Tarih: ${targetAsgn.dueDate}` : undefined,
                          deletedBy: currentUser?.name || currentUser?.username || 'Kullanıcı',
                          restoreStrategy: 'doc_set',
                          payload: targetAsgn
                      });
                  }

                  await deleteDoc(doc(db, colName, id));
                  trackFirestoreDelete(1);

                  if (trashItem) {
                      showToast("Ödev silindi (Çöp Kutusu'na taşındı).", "info", {
                          actionLabel: "Geri Al",
                          onAction: async () => {
                              try {
                                  await restoreFromTrashBin(trashItem);
                                  showToast("Ödev başarıyla geri yüklendi.", "success");
                              } catch {
                                  showToast("Ödev geri yüklenirken hata oluştu.", "error");
                              }
                          }
                      });
                  } else {
                      showToast("Ödev silindi.", "success");
                  }
              } catch (error) {
                  console.error("Error deleting assignment:", error);
                  showToast("Hata oluştu.", "error");
              }
          });
      }, 
      handleUpdateAssignment: async () => {
          if (!editAssignmentData) return;
          try {
              const colName = activeSchoolId === 'default' ? 'assignments' : `assignments_${activeSchoolId}`;
              const { id, ...data } = editAssignmentData;
              await updateDoc(doc(db, colName, id), data);
              setEditAssignmentData(null);
              showToast("Ödev güncellendi.", "success");
          } catch (error) {
              console.error("Error updating assignment:", error);
              showToast("Hata oluştu.", "error");
          }
      },
      setSelectedReportAssignment, setReportFilterClass,
      setGuidanceFilterForm, setGuidanceFilterClass, setGuidanceFilterStatus, setGuidanceSearchQuery, setGuidanceTab,
      handleSaveGuidanceConfig: async (config: any) => {
          if (!activeSchoolId || !config.title) return;
          try {
              const colName = `guidance_configs_${activeSchoolId}`;
              
              // Firebase throws error if ANY nested key is undefined. Let's reliably strip all undefined properties.
              const validData = JSON.parse(JSON.stringify(config));
              delete validData.id;

              if (config.id) {
                  await setDoc(doc(db, colName, config.id), validData);
                  setGuidanceFormConfigs((prev: any[]) =>
                    prev.map((item) => (item.id === config.id ? { ...item, ...validData, id: config.id } : item))
                  );
              } else {
                  const createdAt = new Date().toISOString();
                  const createdBy = currentUser?.username || currentUser?.name || 'admin';
                  const newDoc = { ...validData, createdAt, createdBy };
                  const ref = await addDoc(collection(db, colName), newDoc);
                  setGuidanceFormConfigs((prev: any[]) => [...prev, { id: ref.id, ...newDoc }]);
              }
              invalidateFirestoreCache(colName);
              showToast("Form başarıyla kaydedildi.", "success");
          } catch (error) {
              console.error("Error saving guidance config:", error);
              showToast("Kaydetme sırasında hata oluştu.", "error");
          }
      },
      handleDeleteGuidanceConfig: async (id: string) => {
          requestConfirm("Bu formu silmek istediğinize emin misiniz?", async () => {
              try {
                  const colName = `guidance_configs_${activeSchoolId}`;
                  await deleteDoc(doc(db, colName, id));
                  trackFirestoreDelete(1);
                  invalidateFirestoreCache(colName);
                  setGuidanceFormConfigs((prev: any[]) => prev.filter((item) => item.id !== id));
                  showToast("Form silindi.", "success");
              } catch (error) {
                  console.error("Error deleting guidance config:", error);
                  showToast("Hata oluştu.", "error");
              }
          });
      },
      handleAssignGuidanceForm: async (formId: string, targetType: string, targetClass: string, targetStudent: string | null = null) => {
          if (!formId || !activeSchoolId) return;
          try {
              const colName = activeSchoolId === 'default' ? 'form_assignments' : `form_assignments_${activeSchoolId}`;
              const normCls = (c: any) => String(c || '').replace(/[\s_\\/-]/g, '').toLowerCase();

              let targetStudents: string[] | undefined = undefined;
              let targetStudentIds: string[] | undefined = undefined;
              if (targetType === 'class' && targetClass) {
                  const matchedClsEntry = Object.entries(classes || {}).find(
                      ([clsName]) => normCls(clsName) === normCls(targetClass)
                  );
                  const classRoster = matchedClsEntry && Array.isArray(matchedClsEntry[1]) ? matchedClsEntry[1] : [];
                  targetStudents = classRoster.map((s) => String(s || '').trim()).filter(Boolean);
                  targetStudentIds = users
                      .filter(
                          (u: any) =>
                              (u.role === 'student' || u.role === 'öğrenci') &&
                              (normCls(u.classLevel) === normCls(targetClass) ||
                                  targetStudents!.some((cs) => isSameStudent(u.name || '', cs)))
                      )
                      .map((u: any) => u.id)
                      .filter(Boolean);
              }

              await addDoc(collection(db, colName), {
                  formId,
                  targetType,
                  targetClass,
                  targetStudent,
                  ...(targetStudents !== undefined ? { targetStudents } : {}),
                  ...(targetStudentIds !== undefined ? { targetStudentIds } : {}),
                  createdAt: new Date().toISOString(),
                  createdBy: currentUser.username
              });
              showToast("Form başarıyla atandı.", "success");
          } catch (error) {
              console.error("Error assigning guidance form:", error);
              showToast("Atama sırasında hata oluştu.", "error");
          }
      },
      handleDeleteGuidanceAssignment: async (id: string) => {
          requestConfirm("Bu atamayı silmek istediğinize emin misiniz?", async () => {
              try {
                  const colName = activeSchoolId === 'default' ? 'form_assignments' : `form_assignments_${activeSchoolId}`;
                  await deleteDoc(doc(db, colName, id));
                  trackFirestoreDelete(1);
                  showToast("Atama silindi.", "success");
              } catch (error) {
                  console.error("Error deleting guidance assignment:", error);
                  showToast("Hata oluştu.", "error");
              }
          });
      },
      handleDownloadGuidancePDF: () => {
          setTimeout(() => {
              window.print();
          }, 100);
      },
      handleDeleteGuidanceResponse: async (id: string) => {
          if (!id || !activeSchoolId) return;
          requestConfirm("Bu öğrenci form yanıtını silmek istediğinize emin misiniz?", async () => {
              try {
                  const colName = activeSchoolId === 'default' ? 'guidance_responses' : `guidance_responses_${activeSchoolId}`;
                  await deleteDoc(doc(db, colName, id));
                  trackFirestoreDelete(1);
                  showToast("Öğrenci yanıtı silindi.", "success");
              } catch (error) {
                  console.error("Error deleting guidance response:", error);
                  showToast("Yanıt silinirken hata oluştu.", "error");
              }
          });
      },
      handleDeleteAllStudentGuidanceResponses: async () => {
          if (!activeSchoolId) return;
          const studentRespIds = guidanceForms
              .filter((f: any) => f && f.id && f.role !== 'other' && !String(f.studentId || '').startsWith('public_user_'))
              .map((f: any) => f.id);
          if (studentRespIds.length === 0) {
              showToast("Silinecek öğrenci yanıtı bulunmuyor.", "info");
              return;
          }
          requestConfirm(`Öğrencilerden gelmiş tüm rehberlik formu yanıtlarını (${studentRespIds.length} kayıt) silmek istediğinize emin misiniz?`, async () => {
              try {
                  const colName = activeSchoolId === 'default' ? 'guidance_responses' : `guidance_responses_${activeSchoolId}`;
                  for (let i = 0; i < studentRespIds.length; i += 450) {
                      const batch = writeBatch(db);
                      studentRespIds.slice(i, i + 450).forEach((docId: string) => {
                          batch.delete(doc(db, colName, docId));
                      });
                      await batch.commit();
                  }
                  trackFirestoreDelete(studentRespIds.length);
                  showToast(`${studentRespIds.length} öğrenci yanıtı silindi.`, "success");
              } catch (error) {
                  console.error("Error deleting all student guidance responses:", error);
                  showToast("Yanıtlar silinirken hata oluştu.", "error");
              }
          });
      },
      startHomework: (a: any) => {
          setStudentHomework(a);
          setHomeworkAnswers({});
      },
      submitHomework: async (homeworkId: string, results: any) => {
          const uid = String(currentUser?.id || currentUser?.username || '').trim();
          if (!activeSchoolId || !uid) {
              const err = new Error('Oturum veya okul bilgisi eksik.');
              if (results?.throwOnError) throw err;
              return;
          }
          try {
              const colName = activeSchoolId === 'default' ? 'homework_progress' : `homework_progress_${activeSchoolId}`;
              const progId = `${uid}_${homeworkId}`;
              const payload = JSON.parse(JSON.stringify({
                  userId: uid,
                  userName: currentUser.name || currentUser.username || uid,
                  homeworkId,
                  completed: Boolean(results?.completed),
                  remainingIndices: Array.isArray(results?.remainingIndices) ? results.remainingIndices : [],
                  correctCount: Number(results?.correctCount || 0),
                  incorrectCount: results?.incorrectCount !== undefined ? Number(results.incorrectCount || 0) : 0,
                  ...(results?.pdfAnswers !== undefined ? { pdfAnswers: results.pdfAnswers } : {}),
                  ...(results?.pdfScoreSummary !== undefined ? { pdfScoreSummary: results.pdfScoreSummary } : {}),
                  ...(results?.studentNote !== undefined ? { studentNote: results.studentNote } : {}),
                  ...(results?.totalItems !== undefined ? { totalItems: results.totalItems } : {}),
                  ...(results?.answeredCount !== undefined ? { answeredCount: results.answeredCount } : {}),
                  updatedAt: new Date().toISOString()
              }));
              
              await setDoc(doc(db, colName, progId), payload, { merge: true });
              trackFirestoreWrite(1);
              setHwProgress((prev: any) => ({
                  ...prev,
                  [progId]: { ...(prev?.[progId] || {}), ...payload }
              }));

              // Update global user total correct if needed
              const userColName = activeSchoolId === 'default' ? 'users' : `users_${activeSchoolId}`;
              if (results?.deltaCorrect > 0 && currentUser?.id) {
                  await updateDoc(doc(db, userColName, currentUser.id), {
                      totalCorrect: increment(results.deltaCorrect)
                  });
                  trackFirestoreWrite(1);
              }

              const matchedHw = (assignments || []).find((a: any) => a.id === homeworkId);
              const hwTitle = matchedHw?.title || matchedHw?.subject || 'Ödev';
              if (results?.completed) {
                  actions.addAuditLog(
                      'SUBMIT_HOMEWORK',
                      'homework',
                      homeworkId,
                      hwTitle,
                      null,
                      { completed: true, correctCount: results.correctCount, title: hwTitle },
                      'low',
                      `${hwTitle} ödevini yaptı ve tamamladı (${results.correctCount || 0} doğru).`
                  );
                  if (!results.keepOpen) {
                      setStudentHomework(null);
                  }
                  showToast("Tebrikler! Ödevi tamamen bitirdin.", "success");
              } else if (results?.sessionFinished && (results.sessionSolvedCount || 0) > 0) {
                  actions.addAuditLog(
                      'SUBMIT_HOMEWORK',
                      'homework',
                      homeworkId,
                      hwTitle,
                      null,
                      { completed: false, correctCount: results.correctCount, title: hwTitle },
                      'low',
                      `${hwTitle} ödevinde çalışma yaptı (${results.correctCount || 0} doğru).`
                  );
              }
          } catch (error) {
              console.error("Error submitting homework:", error);
              showToast("Ödev kaydedilirken bir bağlantı hatası oluştu. Lütfen tekrar deneyin.", "error");
              if (results?.throwOnError) {
                  throw error;
              }
          }
      },
      handleUpdateBadges: async (newBadges: any[]) => {
          if (!activeSchoolId) return;
          try {
              const colName = activeSchoolId === 'default' ? 'homework_badges' : `homework_badges_${activeSchoolId}`;
              
              const batch = writeBatch(db);
              const snapshot = await getDocs(collection(db, colName));
              snapshot.forEach(d => batch.delete(d.ref));
              
              newBadges.forEach(b => {
                 const newRef = doc(collection(db, colName), String(b.id));
                 batch.set(newRef, b);
              });
              await batch.commit();
              if (snapshot.size > 0) trackFirestoreDelete(snapshot.size);
              if (newBadges.length > 0) trackFirestoreWrite(newBadges.length);

              showToast("Rozetler güncellendi.", "success");
          } catch (error) {
              console.error("Error updating badges:", error);
          }
      },
      setStudentHomework,
      setHomeworkAnswers,
      submitGuidanceForm: async () => {
          if (!studentGuidanceForm || !currentUser.id || !activeSchoolId) return;
          try {
              const colName = activeSchoolId === 'default' ? 'guidance_responses' : `guidance_responses_${activeSchoolId}`;
              const safeFormKey = String(studentGuidanceForm).replace(/[^a-zA-Z0-9_-]/g, '_');
              const docId = `${currentUser.id}_${safeFormKey}`;
              
              await setDoc(doc(db, colName, docId), {
                  formType: studentGuidanceForm,
                  studentId: currentUser.id,
                  studentName: currentUser.name,
                  fullName: currentUser.name,
                  classLevel: currentUser.classLevel || '',
                  role: 'student',
                  answers: studentGuidanceAnswers,
                  createdAt: new Date().toISOString()
              });

              actions.addAuditLog(
                  'SUBMIT_GUIDANCE',
                  'guidance',
                  currentUser.id,
                  currentUser.name,
                  null,
                  { formType: studentGuidanceForm },
                  'low',
                  `Rehberlik formu doldurdu (${studentGuidanceForm}).`
              );

              const userColName = activeSchoolId === 'default' ? 'users' : `users_${activeSchoolId}`;
              await updateDoc(doc(db, userColName, currentUser.id), {
                  [`guidanceDrafts.${studentGuidanceForm}`]: deleteField()
              }).catch(e => console.error("Draft clean error:", e));

              setStudentGuidanceForm(null);
              setStudentGuidanceAnswers({});
              showToast("Form başarıyla gönderildi.", "success");
          } catch (error) {
              console.error("Error submitting guidance form:", error);
              showToast("Hata oluştu.", "error");
          }
      },
      saveGuidanceDraft: async (formType: string, answers: any) => {
          if (!currentUser?.id || !activeSchoolId) return;
          try {
              const userColName = activeSchoolId === 'default' ? 'users' : `users_${activeSchoolId}`;
              await updateDoc(doc(db, userColName, currentUser.id), {
                  [`guidanceDrafts.${formType}`]: answers
              });
          } catch (error) {
              console.error("Error saving guidance draft:", error);
          }
      },
      setStudentGuidanceForm, setStudentGuidanceAnswers, 
      setProfileForm, handleProfileUpdate: async () => {
          if (!currentUser.id || !activeSchoolId) return;
          const trimmedName = String(profileForm.name || '').trim();
          const trimmedUsername = String(profileForm.username || '').trim();
          if (!trimmedName || !trimmedUsername) {
              showToast("Ad Soyad ve Kullanıcı Adı boş bırakılamaz.", "error");
              return;
          }
          try {
              const userColName = activeSchoolId === 'default' ? 'users' : `users_${activeSchoolId}`;
              await updateDoc(doc(db, userColName, currentUser.id), {
                  name: trimmedName,
                  username: trimmedUsername,
                  password: profileForm.password || currentUser.password
              });
              setCurrentUser({
                  ...currentUser,
                  name: trimmedName,
                  username: trimmedUsername,
                  password: profileForm.password || currentUser.password
              });
              setProfileForm({
                  ...profileForm,
                  name: trimmedName,
                  username: trimmedUsername,
                  password: ''
              });
              showToast("Profil bilgileriniz güncellendi.", "success");
          } catch (error) {
              console.error("Error updating profile:", error);
              showToast("Hata oluştu.", "error");
          }
      },
      setAdminTab, setNewUser, 
      handleAddUser: async () => {
          if (!newUser.name || !activeSchoolId) return;
          try {
              const { generateCredentials } = await import('./lib/utils');
              const userColName = activeSchoolId === 'default' ? 'users' : `users_${activeSchoolId}`;
              const kkAdminType = getKuranKursuAdminType();
              
              let finalName = newUser.name.trim();
              let resolvedStudentGender: 'K' | 'E' | undefined = undefined;
              if (isStudentRoleValue(newUser.role) && !kkAdminType) {
                  const parsedEntry = parseStudentInputEntry(finalName, newUser.studentNo);
                  finalName = parsedEntry.formattedName;
                  resolvedStudentGender = parseStudentGenderToken(newUser.gender) || parsedEntry.gender;
              }

              const creds = generateCredentials(finalName);
              const customUsername = newUser.username?.trim();
              const customPassword = newUser.password?.trim();

              const userToAdd: any = {
                  ...newUser,
                  name: finalName,
                  username: customUsername || creds.username,
                  password: customPassword || creds.password,
                  schoolId: activeSchoolId,
                  createdAt: new Date().toISOString()
              };
              delete userToAdd.studentNo;

              if (kkAdminType === 'E' || kkAdminType === 'K') {
                  const forcedBranch = kkAdminType === 'E' ? "Erkek Kur'an Kursu Öğreticisi" : "Kız Kur'an Kursu Öğreticisi";
                  userToAdd.role = 'teacher';
                  userToAdd.schoolLevel = 'diger';
                  userToAdd.branch = forcedBranch;
                  delete userToAdd.adminSubRole;
                  delete userToAdd.gender;
              } else if (userToAdd.role === 'teacher' || userToAdd.role === 'öğretmen') {
                  userToAdd.branch = (newUser.branch || '').trim();
                  userToAdd.schoolLevel = (newUser.schoolLevel || '').trim();
                  delete userToAdd.adminSubRole;
                  delete userToAdd.gender;
              } else if (userToAdd.role === 'admin' || userToAdd.role === 'yönetici') {
                  const subRole = (newUser.adminSubRole || newUser.branch || 'Yönetici').trim();
                  userToAdd.adminSubRole = subRole;
                  userToAdd.branch = subRole;
                  delete userToAdd.schoolLevel;
                  delete userToAdd.gender;
              } else {
                  delete userToAdd.branch;
                  delete userToAdd.schoolLevel;
                  delete userToAdd.adminSubRole;
                  if (resolvedStudentGender) {
                      userToAdd.gender = resolvedStudentGender;
                  }
              }

              const isRahleStudentAdd = activeProject === 'rahle' && (userToAdd.role === 'student' || userToAdd.role === 'öğrenci');
              if (userToAdd.role === 'student' || userToAdd.role === 'öğrenci') {
                  userToAdd.createdFrom = activeProject === 'rahle' ? 'rahle' : (activeProject || 'arif');
                  userToAdd.isRahleOnly = activeProject === 'rahle';
                  if (activeProject === 'rahle') {
                      userToAdd.isHafizlik = true;
                      userToAdd.allowedProjects = ['rahle'];
                      userToAdd.rahleClassLevel = newUser.classLevel && newUser.classLevel !== 'Hafızlık Havuzu' ? newUser.classLevel : '';
                  }
              }

              await addDoc(collection(db, userColName), userToAdd);

              // If student, also add to schoolData
              if (userToAdd.role === 'student' || userToAdd.role === 'öğrenci') {
                  const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
                  const schoolDataRef = doc(db, sysColName, 'schoolData');
                  const nextGenders = {
                      ...studentGenders,
                      ...(resolvedStudentGender ? { [finalName]: resolvedStudentGender } : {})
                  };
                  if (resolvedStudentGender) {
                      setStudentGenders(nextGenders);
                  }
                  if (isRahleStudentAdd) {
                      const targetRahleCls = newUser.classLevel && newUser.classLevel !== 'Hafızlık Havuzu' ? newUser.classLevel : '';
                      const nextRahleOnly = Array.from(new Set([...rahleOnlyStudents, finalName]));
                      const nextHafizlik = Array.from(new Set([...hafizlikStudents, finalName]));
                      const nextRahleClasses = { ...rahleClasses };
                      if (targetRahleCls) {
                          const existingList = nextRahleClasses[targetRahleCls] || [];
                          if (!existingList.some(s => String(s || '').trim().toLowerCase() === finalName.toLowerCase())) {
                              nextRahleClasses[targetRahleCls] = [...existingList, finalName];
                          }
                      }
                      setRahleOnlyStudents(nextRahleOnly);
                      setHafizlikStudents(nextHafizlik);
                      setRahleClasses(nextRahleClasses);
                      await setDoc(schoolDataRef, {
                          rahleOnlyStudents: nextRahleOnly,
                          hafizlikStudents: nextHafizlik,
                          rahleClasses: nextRahleClasses,
                          ...(resolvedStudentGender ? { studentGenders: nextGenders } : {})
                      }, { merge: true });
                  } else if (newUser.classLevel) {
                      await updateDoc(schoolDataRef, {
                          [newUser.classLevel]: arrayUnion(finalName),
                          ...(resolvedStudentGender ? { studentGenders: nextGenders } : {})
                      }).catch(async () => {
                          await setDoc(schoolDataRef, {
                              [newUser.classLevel as string]: [finalName],
                              ...(resolvedStudentGender ? { studentGenders: nextGenders } : {})
                          }, { merge: true });
                      });
                  }
              }

              const resetBranch = kkAdminType === 'E'
                  ? "Erkek Kur'an Kursu Öğreticisi"
                  : kkAdminType === 'K'
                  ? "Kız Kur'an Kursu Öğreticisi"
                  : '';
              const resetSchoolLevel = kkAdminType ? 'diger' : (newUser.schoolLevel || '');
              setNewUser({name: '', username: '', password: '', role: 'teacher', branch: resetBranch, schoolLevel: resetSchoolLevel, adminSubRole: 'Yönetici', gender: ''});
              setAdminTab('users');
              showToast("Kullanıcı başarıyla eklendi.", "success");
          } catch (error) {
              console.error("Error adding user:", error);
              showToast("Kullanıcı eklenirken hata oluştu.", "error");
          }
      },
      handleUpdateTeacherBranch: async (targetUser: any, newBranch: string, newSchoolLevel?: string) => {
          if (!targetUser || !activeSchoolId) return;
          try {
              const userColName = activeSchoolId === 'default' ? 'users' : `users_${activeSchoolId}`;
              const isAdminTarget = targetUser.role === 'admin' || targetUser.role === 'yönetici';
              const payload: any = isAdminTarget
                  ? { adminSubRole: newBranch || 'Yönetici', branch: newBranch || 'Yönetici' }
                  : { branch: newBranch };
              if (!isAdminTarget && newSchoolLevel) {
                  payload.schoolLevel = newSchoolLevel;
              }
              if (targetUser.id) {
                  await updateDoc(doc(db, userColName, targetUser.id), payload);
              } else {
                  await addDoc(collection(db, userColName), {
                      ...targetUser,
                      ...payload,
                      schoolId: activeSchoolId,
                      createdAt: new Date().toISOString()
                  });
              }
              showToast(
                  isAdminTarget
                      ? `${targetUser.name} için yönetici görevi "${newBranch || 'Yönetici'}" olarak güncellendi.`
                      : `${targetUser.name} için branş "${newBranch || 'Belirtilmedi'}" olarak güncellendi.`,
                  "success"
              );
          } catch (error) {
              console.error("Error updating teacher/admin branch:", error);
              showToast("Bilgi güncellenirken hata oluştu.", "error");
          }
      },
      setEditUser, 
      handleUpdateUser: async () => {
          if (!editUser || !activeSchoolId) return;
          try {
              const norm = (s: any) => String(s || '').trim().toLowerCase();

              // Find old user for comparison
              const oldUser = users.find((u: any) => (editUser.id && u.id === editUser.id) || (editUser.originalName && norm(u.name) === norm(editUser.originalName)));
              const oldName = editUser.originalName || oldUser?.name || editUser.name;
              const nameChanged = oldName && oldName !== editUser.name;
              const oldClassLevel = editUser.originalClassLevel || oldUser?.classLevel || '';
              const classChanged = oldClassLevel !== editUser.classLevel;

              // Guard in Rahle module: only allow editing students that ONLY use Rahle module
              if (activeProject === 'rahle' && (editUser.role === 'student' || editUser.role === 'öğrenci')) {
                  if (!isStudentRahleOnly(oldName, oldUser || editUser)) {
                      showToast("Bu öğrenci Rahle harici diğer modülleri de kullanmaktadır. Öğrenci bilgileri Rahle modülünden güncellenemez.", "error");
                      setEditUser(null);
                      return;
                  }
              }

              const userColName = activeSchoolId === 'default' ? 'users' : `users_${activeSchoolId}`;
              const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
              const schoolDataRef = doc(db, sysColName, 'schoolData');

              const { id, originalName, originalClassLevel, ...updateData } = editUser;
              const kkAdminType = getKuranKursuAdminType();
              if (kkAdminType === 'E' || kkAdminType === 'K') {
                  if (updateData.role !== 'student' && updateData.role !== 'öğrenci') {
                      const wasAdmin = oldUser?.role === 'admin' || oldUser?.role === 'yönetici';
                      if (wasAdmin) {
                          const fixedAdminRole = kkAdminType === 'E' ? "Erkek Kur'an Kursu Yöneticisi" : "Kız Kur'an Kursu Yöneticisi";
                          updateData.role = 'admin';
                          updateData.adminSubRole = fixedAdminRole;
                          updateData.branch = fixedAdminRole;
                      } else {
                          const fixedTeacherBranch = kkAdminType === 'E' ? "Erkek Kur'an Kursu Öğreticisi" : "Kız Kur'an Kursu Öğreticisi";
                          updateData.role = 'teacher';
                          updateData.schoolLevel = 'diger';
                          updateData.branch = fixedTeacherBranch;
                          delete updateData.adminSubRole;
                      }
                  }
              } else if (updateData.role === 'admin' || updateData.role === 'yönetici') {
                  const subRole = updateData.adminSubRole || updateData.branch || 'Yönetici';
                  updateData.adminSubRole = subRole;
                  updateData.branch = subRole;
              }
              if (updateData.role === 'student' || updateData.role === 'öğrenci') {
                  const lockedGenderFilter = getKuranKursuAdminType() || getCurrentUserHafizlikGenderFilter();
                  updateData.gender = lockedGenderFilter
                      ? getStudentGender(oldName, oldUser || editUser)
                      : (parseStudentGenderToken(updateData.gender) || getStudentGender(updateData.name, oldUser || editUser));
                  if (activeProject === 'rahle' || editUser.isRahleOnly || isStudentRahleOnly(oldName, oldUser || editUser)) {
                      updateData.isRahleOnly = true;
                      updateData.isHafizlik = true;
                      updateData.createdFrom = 'rahle';
                      updateData.allowedProjects = ['rahle'];
                      updateData.rahleClassLevel = updateData.classLevel && updateData.classLevel !== 'Hafızlık Havuzu' ? updateData.classLevel : '';
                  }
              }
              const targetUpdateUserId = id || oldUser?.id;
              if (targetUpdateUserId) {
                  await updateDoc(doc(db, userColName, targetUpdateUserId), updateData);
              } else {
                  await addDoc(collection(db, userColName), {
                      ...updateData,
                      schoolId: activeSchoolId,
                      createdAt: new Date().toISOString()
                  });
              }

              // Sync with schoolData if student
              if (editUser.role === 'student' || editUser.role === 'öğrenci') {
                  const lockedGenderFilter = getKuranKursuAdminType() || getCurrentUserHafizlikGenderFilter();
                  const resolvedGender: 'K' | 'E' = lockedGenderFilter
                      ? getStudentGender(oldName, oldUser || editUser)
                      : (parseStudentGenderToken(editUser.gender) || getStudentGender(editUser.name, oldUser || editUser));
                  const nextStudentGenders: Record<string, 'K' | 'E'> = { ...studentGenders };
                  if (nameChanged && oldName) {
                      Object.keys(nextStudentGenders).forEach(k => {
                          if (norm(k) === norm(oldName)) delete nextStudentGenders[k];
                      });
                  }
                  nextStudentGenders[editUser.name] = resolvedGender;
                  setStudentGenders(nextStudentGenders);

                  if (activeProject === 'rahle' || editUser.isRahleOnly || isStudentRahleOnly(oldName, oldUser || editUser)) {
                      // Rahle-only student: update rahleClasses, rahleOnlyStudents, hafizlikStudents (never regular school classes)
                      const nextRahleClasses: Record<string, string[]> = {};
                      Object.entries(rahleClasses).forEach(([rCls, stus]) => {
                          let list = (stus || []).map(s => (norm(s) === norm(oldName) ? editUser.name : s));
                          if (classChanged && rCls === oldClassLevel && editUser.classLevel !== rCls) {
                              list = list.filter(s => norm(s) !== norm(editUser.name));
                          }
                          nextRahleClasses[rCls] = list;
                      });
                      if (editUser.classLevel && editUser.classLevel !== 'Hafızlık Havuzu' && nextRahleClasses[editUser.classLevel]) {
                          if (!nextRahleClasses[editUser.classLevel].some(s => norm(s) === norm(editUser.name))) {
                              nextRahleClasses[editUser.classLevel] = [...nextRahleClasses[editUser.classLevel], editUser.name];
                          }
                      }
                      const nextRahleOnly = Array.from(new Set([
                          ...rahleOnlyStudents.filter(s => norm(s) !== norm(oldName)),
                          editUser.name
                      ]));
                      const nextHafizlik = Array.from(new Set([
                          ...hafizlikStudents.filter(s => norm(s) !== norm(oldName)),
                          editUser.name
                      ]));
                      setRahleClasses(nextRahleClasses);
                      setRahleOnlyStudents(nextRahleOnly);
                      setHafizlikStudents(nextHafizlik);
                      await setDoc(schoolDataRef, {
                          rahleClasses: nextRahleClasses,
                          rahleOnlyStudents: nextRahleOnly,
                          hafizlikStudents: nextHafizlik,
                          studentGenders: nextStudentGenders
                      }, { merge: true });
                  } else {
                      // Regular school student edited in Arif/Alim/Pusula
                      await setDoc(schoolDataRef, { studentGenders: nextStudentGenders }, { merge: true }).catch(() => {});
                      if (nameChanged || classChanged) {
                          if (oldClassLevel && oldName) {
                              await updateDoc(schoolDataRef, {
                                  [oldClassLevel]: arrayRemove(oldName)
                              }).catch(() => {});
                          }
                          if (editUser.classLevel && editUser.name) {
                              await updateDoc(schoolDataRef, {
                                  [editUser.classLevel]: arrayUnion(editUser.name)
                              }).catch(() => {});
                          }
                          if (nameChanged) {
                              // Also keep name synced inside rahleClasses if they were assigned to one
                              const nextRahleClasses: Record<string, string[]> = {};
                              let rahleTouched = false;
                              Object.entries(rahleClasses).forEach(([rCls, stus]) => {
                                  const updatedList = (stus || []).map(s => {
                                      if (norm(s) === norm(oldName)) {
                                          rahleTouched = true;
                                          return editUser.name;
                                      }
                                      return s;
                                  });
                                  nextRahleClasses[rCls] = updatedList;
                              });
                              if (rahleTouched) {
                                  setRahleClasses(nextRahleClasses);
                                  await setDoc(schoolDataRef, { rahleClasses: nextRahleClasses }, { merge: true }).catch(() => {});
                              }
                          }
                      }

                      if (typeof editUser.isHafizlik === 'boolean') {
                          if (nameChanged && oldName) {
                              await updateDoc(schoolDataRef, {
                                  hafizlikStudents: arrayRemove(oldName)
                              }).catch(() => {});
                          }
                          await updateDoc(schoolDataRef, {
                              hafizlikStudents: editUser.isHafizlik ? arrayUnion(editUser.name) : arrayRemove(editUser.name)
                          }).catch(() => {});
                      }
                  }
              }

              setEditUser(null);
              showToast("Kullanıcı güncellendi.", "success");
          } catch (error) {
              console.error("Error updating user:", error);
              showToast("Güncelleme sırasında hata oluştu.", "error");
          }
      },
      submitIdea: async (text: string) => {
          if (!currentUser || !currentUser.id || !activeSchoolId) return;
          try {
              const ideasCol = activeSchoolId === 'default' ? 'ideas' : `ideas_${activeSchoolId}`;
              await addDoc(collection(db, ideasCol), {
                  studentId: currentUser.id,
                  studentName: currentUser.name,
                  studentClass: currentUser.classLevel || '',
                  text,
                  createdAt: new Date().toISOString(),
                  status: 'new'
              });
              showToast("Fikriniz başarıyla iletildi! Teşekkür ederiz.", "success");
          } catch (error) {
              console.error("Error submitting idea:", error);
              showToast("Fikriniz iletilirken hata oluştu.", "error");
          }
      },
      deleteIdea: async (id: string) => {
          if (!id || !activeSchoolId) return;
          requestConfirm("Bu fikri silmek istediğinize emin misiniz?", async () => {
              try {
                  const ideasCol = activeSchoolId === 'default' ? 'ideas' : `ideas_${activeSchoolId}`;
                  await deleteDoc(doc(db, ideasCol, id));
                  trackFirestoreDelete(1);
                  showToast("Fikir başarıyla silindi.", "success");
              } catch (error) {
                  console.error("Error deleting idea:", error);
                  showToast("Fikir silinirken hata oluştu.", "error");
              }
          });
      },
      markIdeaRead: async (id: string) => {
          if (!id || !activeSchoolId) return;
          try {
              const ideasCol = activeSchoolId === 'default' ? 'ideas' : `ideas_${activeSchoolId}`;
              await updateDoc(doc(db, ideasCol, id), { status: 'read' });
          } catch (error) {
              console.error("Error marking idea as read:", error);
          }
      },
      handleDeleteUser: async (id: string, explicitStudentName?: string, explicitClassName?: string) => {
          if ((!id && !explicitStudentName) || !activeSchoolId) return;
          const explicitClsNorm = normalizeClassNameKey(explicitClassName);
          const targetUser = id
              ? users.find((u: any) => u.id === id)
              : (explicitStudentName
                  ? (users.find((u: any) =>
                        (u.role === 'student' || u.role === 'öğrenci') &&
                        doesRosterEntryMatchStudent(u.name, [explicitStudentName]) &&
                        (!explicitClsNorm || normalizeClassNameKey(u.classLevel) === explicitClsNorm)
                    ) ||
                    users.find((u: any) =>
                        (u.role === 'student' || u.role === 'öğrenci') &&
                        doesRosterEntryMatchStudent(u.name, [explicitStudentName])
                    ))
                  : undefined);
          const targetName = explicitStudentName || targetUser?.name || '';

          const isStudentTarget = Boolean(
              targetUser?.role === 'student' ||
              targetUser?.role === 'öğrenci' ||
              explicitStudentName ||
              explicitClassName ||
              (targetName && (getStudentRahleClass(targetName) !== null || isStudentHafizlik(targetName)))
          );

          if (activeProject === 'rahle' && isStudentTarget) {
              if (!isStudentRahleOnly(targetName, targetUser)) {
                  showToast("Bu öğrenci Rahle projesinden eklenmediği için Rahle modülünden silinemez.", "error");
                  return;
              }
          }

          const confirmMessage = isStudentTarget && targetName
              ? `"${targetName}" öğrencisini sınıftan ve sistemden tamamen silmek istediğinize emin misiniz?`
              : "Bu kullanıcıyı silmek istediğinize emin misiniz?";

          requestConfirm(confirmMessage, async () => {
              try {
                  const userColName = activeSchoolId === 'default' ? 'users' : `users_${activeSchoolId}`;
                  const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
                  const schoolDataRef = doc(db, sysColName, 'schoolData');

                  const resolvedUserId = id || targetUser?.id || '';
                  let userDataFromDb: Record<string, any> | null = null;
                  let userRefExists = false;

                  if (resolvedUserId) {
                      const userRef = doc(db, userColName, resolvedUserId);
                      const userSnap = await getDoc(userRef);
                      if (userSnap.exists()) {
                          userRefExists = true;
                          userDataFromDb = userSnap.data() as Record<string, any>;
                      }
                  }

                  const candidateNames = Array.from(
                      new Set(
                          [explicitStudentName, targetUser?.name, userDataFromDb?.name]
                              .map((s) => String(s || '').trim())
                              .filter(Boolean)
                      )
                  );
                  const targetClassHint =
                      explicitClassName || userDataFromDb?.classLevel || targetUser?.classLevel || '';
                  const targetClassHintNorm = normalizeClassNameKey(targetClassHint);

                  // 1. Update schoolData roster FIRST so a failed roster write can never leave
                  // a half-deleted ghost row (username cleared while student stays in class).
                  if (isStudentTarget && candidateNames.length > 0) {
                      let freshSchoolData: Record<string, any> | null = null;
                      const sdSnap = await getDoc(schoolDataRef);
                      if (sdSnap.exists()) {
                          freshSchoolData = sdSnap.data() as Record<string, any>;
                      }

                      const currentClassesMap = freshSchoolData
                          ? extractSchoolClassesMap(freshSchoolData).classesMap
                          : (classes || {});

                      const { nextClasses, changedClassKeys } = removeStudentFromClassesMap({
                          classesMap: currentClassesMap,
                          candidateNames,
                          explicitClassName: targetClassHint || undefined,
                      });

                      const schoolDataUpdates: Record<string, any> = {};
                      changedClassKeys.forEach((clsKey) => {
                          schoolDataUpdates[clsKey] = nextClasses[clsKey];
                          if (freshSchoolData) {
                              // Delete any legacy underscore or whitespace-padded raw key that maps to the same class
                              Object.keys(freshSchoolData).forEach((rawKey) => {
                                  if (rawKey === clsKey) return;
                                  const cleanedRawKey = rawKey.replace(/^_+/, '').trim();
                                  if (cleanedRawKey === clsKey && Array.isArray(freshSchoolData![rawKey])) {
                                      schoolDataUpdates[rawKey] = deleteField();
                                  }
                              });
                          }
                      });

                      const sourceRahleClasses =
                          freshSchoolData?.rahleClasses &&
                          typeof freshSchoolData.rahleClasses === 'object' &&
                          !Array.isArray(freshSchoolData.rahleClasses)
                              ? (freshSchoolData.rahleClasses as Record<string, string[]>)
                              : rahleClasses;
                      const nextRahleClasses: Record<string, string[]> = {};
                      let rahleClassesChanged = false;
                      Object.entries(sourceRahleClasses || {}).forEach(([rCls, stus]) => {
                          const arr = Array.isArray(stus) ? stus : [];
                          const filtered = arr.filter((s) => !doesRosterEntryMatchStudent(s, candidateNames));
                          if (filtered.length !== arr.length) rahleClassesChanged = true;
                          nextRahleClasses[rCls] = filtered;
                      });
                      if (rahleClassesChanged) {
                          schoolDataUpdates.rahleClasses = nextRahleClasses;
                      }

                      const sourceRahleOnly = Array.isArray(freshSchoolData?.rahleOnlyStudents)
                          ? freshSchoolData.rahleOnlyStudents
                          : rahleOnlyStudents;
                      const nextRahleOnly = (sourceRahleOnly || []).filter(
                          (s: any) => !doesRosterEntryMatchStudent(s, candidateNames)
                      );
                      const rahleOnlyChanged = nextRahleOnly.length !== (sourceRahleOnly || []).length;
                      if (rahleOnlyChanged) {
                          schoolDataUpdates.rahleOnlyStudents = nextRahleOnly;
                      }

                      const sourceHafizlik = Array.isArray(freshSchoolData?.hafizlikStudents)
                          ? freshSchoolData.hafizlikStudents
                          : hafizlikStudents;
                      const nextHafizlik = (sourceHafizlik || []).filter(
                          (s: any) => !doesRosterEntryMatchStudent(s, candidateNames)
                      );
                      const hafizlikChanged = nextHafizlik.length !== (sourceHafizlik || []).length;
                      if (hafizlikChanged) {
                          schoolDataUpdates.hafizlikStudents = nextHafizlik;
                      }

                      const sourceGenders =
                          freshSchoolData?.studentGenders && typeof freshSchoolData.studentGenders === 'object'
                              ? freshSchoolData.studentGenders
                              : studentGenders;
                      const nextStudentGenders = { ...(sourceGenders || {}) };
                      let gendersChanged = false;
                      Object.keys(nextStudentGenders).forEach((k) => {
                          if (doesRosterEntryMatchStudent(k, candidateNames)) {
                              delete nextStudentGenders[k];
                              gendersChanged = true;
                          }
                      });
                      if (gendersChanged) {
                          schoolDataUpdates.studentGenders = nextStudentGenders;
                      }

                      const sourceAttendance =
                          freshSchoolData?.studentAttendanceStatuses &&
                          typeof freshSchoolData.studentAttendanceStatuses === 'object'
                              ? freshSchoolData.studentAttendanceStatuses
                              : studentAttendanceStatuses;
                      const nextStudentAttendance = { ...(sourceAttendance || {}) };
                      let attendanceChanged = false;
                      Object.keys(nextStudentAttendance).forEach((k) => {
                          if (doesRosterEntryMatchStudent(k, candidateNames)) {
                              delete nextStudentAttendance[k];
                              attendanceChanged = true;
                          }
                      });
                      if (attendanceChanged) {
                          schoolDataUpdates.studentAttendanceStatuses = nextStudentAttendance;
                      }

                      if (Object.keys(schoolDataUpdates).length > 0) {
                          // setDoc with merge: true treats class keys containing dots (e.g. "6.A") literally
                          // and also supports deleteField() sentinels for legacy underscore/padded keys.
                          await setDoc(schoolDataRef, schoolDataUpdates, { merge: true });
                          trackFirestoreWrite(1);
                      }

                      if (changedClassKeys.length > 0) {
                          setClasses(nextClasses);
                      }
                      if (rahleClassesChanged) setRahleClasses(nextRahleClasses);
                      if (rahleOnlyChanged) setRahleOnlyStudents(nextRahleOnly);
                      if (hafizlikChanged) setHafizlikStudents(nextHafizlik);
                      if (gendersChanged) setStudentGenders(nextStudentGenders);
                      if (attendanceChanged) setStudentAttendanceStatuses(nextStudentAttendance);
                      if (selectedStudent && doesRosterEntryMatchStudent(selectedStudent, candidateNames)) {
                          setSelectedStudent(null);
                      }
                  }

                  // 2. Delete the primary user document and any matching duplicate student docs
                  let deletedDocCount = 0;
                  if (resolvedUserId && userRefExists) {
                      await deleteDoc(doc(db, userColName, resolvedUserId));
                      deletedDocCount += 1;
                  }

                  if (isStudentTarget && candidateNames.length > 0) {
                      const duplicateStudentDocs = users.filter((u: any) => {
                          if (!u?.id || u.id === resolvedUserId) return false;
                          if (u.role !== 'student' && u.role !== 'öğrenci') return false;
                          if (!doesRosterEntryMatchStudent(u.name, candidateNames)) return false;
                          if (targetClassHintNorm && u.classLevel) {
                              return normalizeClassNameKey(u.classLevel) === targetClassHintNorm;
                          }
                          return true;
                      });
                      for (const dup of duplicateStudentDocs) {
                          try {
                              await deleteDoc(doc(db, userColName, dup.id));
                              deletedDocCount += 1;
                          } catch {
                              // ignore already-deleted duplicate
                          }
                      }
                  }

                  if (deletedDocCount > 0) {
                      trackFirestoreDelete(deletedDocCount);
                  }

                  showToast(
                      isStudentTarget ? "Öğrenci sınıftan ve sistemden silindi." : "Kullanıcı silindi.",
                      "success"
                  );
              } catch (error) {
                  console.error("Error deleting user:", error);
                  showToast("Silme işlemi başarısız. Lütfen tekrar deneyin.", "error");
              }
          });
      },
      handleResetPassword: async (user: any) => {
          if (!user || !activeSchoolId) return;
          requestConfirm(`${user.name} kullanıcısının şifresini sıfırlamak istiyor musunuz?`, async () => {
              try {
                  const userColName = activeSchoolId === 'default' ? 'users' : `users_${activeSchoolId}`;
                  const newPassword = Math.floor(1000 + Math.random() * 9000).toString();
                  
                  await updateDoc(doc(db, userColName, user.id), { password: newPassword });
                  showToast(`Şifre sıfırlandı: ${newPassword}`, "success");
              } catch (error) {
                  console.error("Error resetting password:", error);
                  showToast("Şifre sıfırlanamadı.", "error");
              }
          });
      }, 
      handleExcelUpload: async (e: any, targetClass: string | null = null) => {
          const file = e.target.files[0];
          if (!file) return;
          setExcelFile(file);
          
          try {
              const { read, utils } = await import('xlsx');
              const reader = new FileReader();
              reader.onload = (evt) => {
                  const bstr = evt.target?.result;
                  const wb = read(bstr, { type: 'binary' });
                  const wsname = wb.SheetNames[0];
                  const ws = wb.Sheets[wsname];
                  const data = utils.sheet_to_json(ws, { header: 1 });
                  
                  // Find headers to detect columns intelligently
                  let headerRowIndex = -1;
                  let colIndices = { no: -1, ad: -1, soyad: -1, fullName: -1, cinsiyet: -1 };

                  for (let i = 0; i < Math.min(data.length, 20); i++) {
                      const row = data[i] as any[];
                      if (!row) continue;
                      
                      row.forEach((cell, idx) => {
                          if (!cell) return;
                          const str = cell.toString().trim().toLowerCase();
                          // No column
                          if (str.includes('no') || str.includes('numara')) colIndices.no = idx;
                          
                          // Ad Soyad column (MUST contain both and NOT just be 'soyadı')
                          if (str.includes('ad') && str.includes('soyad') && !['soyadı', 'soyadi', 'soyad'].includes(str)) {
                              colIndices.fullName = idx;
                          }
                          
                          // Ad column (Specific match)
                          if (['ad', 'adı', 'adı', 'adi', 'adiniz', 'adınız'].includes(str)) {
                              colIndices.ad = idx;
                          }
                          
                          // Soyad column (Specific match)
                          if (['soyad', 'soyadı', 'soyadi', 'soyadınız', 'soyadiniz'].includes(str)) {
                              colIndices.soyad = idx;
                          }

                          // Cinsiyet column
                          if (str.includes('cinsiyet') || str === 'k/e' || str === 'cins') {
                              colIndices.cinsiyet = idx;
                          }
                      });

                      // Prioritize Ad + Soyad over FullName if both are available
                      if (colIndices.no !== -1 && colIndices.ad !== -1 && colIndices.soyad !== -1) {
                          headerRowIndex = i;
                          colIndices.fullName = -1; // Specific columns found, unset generic one
                          break;
                      }

                      if (colIndices.no !== -1 && colIndices.fullName !== -1) {
                          headerRowIndex = i;
                          break;
                      }
                  }

                  let preview: any[] = [];

                  if (targetClass) {
                      // We are uploading students to a specific class from the 'Classes' tab
                      if (headerRowIndex !== -1) {
                          preview = data.slice(headerRowIndex + 1).map((row: any) => {
                              let name = '';
                              if (colIndices.ad !== -1 && colIndices.soyad !== -1) {
                                  name = `${row[colIndices.ad] || ''} ${row[colIndices.soyad] || ''}`.trim();
                              } else if (colIndices.fullName !== -1) {
                                  name = row[colIndices.fullName]?.toString() || '';
                              }
                              
                              const no = row[colIndices.no];
                              const rawCombined = no ? `${no} - ${name}` : name;
                              const parsedEntry = parseStudentInputEntry(rawCombined);
                              // 3rd column (row[2]) K or E check first as requested, then colIndices.cinsiyet, then suffix/inferred
                              const col3Gender = parseStudentGenderToken(row?.[2]);
                              const headerColGender = colIndices.cinsiyet !== -1 ? parseStudentGenderToken(row?.[colIndices.cinsiyet]) : null;
                              const resolvedGender: 'K' | 'E' = col3Gender || headerColGender || parsedEntry.explicitGender || inferStudentGender(parsedEntry.formattedName);

                              return {
                                  name: parsedEntry.formattedName,
                                  gender: resolvedGender,
                                  classLevel: targetClass,
                                  role: 'student'
                              };
                          }).filter(r => r.name && r.name.length > 3);
                      } else {
                          preview = data.slice(1).map((row: any) => {
                              if (!row || row.length === 0) return null;
                              const cell0 = row[0] !== undefined && row[0] !== null ? String(row[0]).trim() : '';
                              const cell1 = row[1] !== undefined && row[1] !== null ? String(row[1]).trim() : '';
                              const cell2 = row[2] !== undefined && row[2] !== null ? String(row[2]).trim() : '';

                              // Support both [No, Ad Soyad, K/E] and [Ad Soyad, ..., K/E]
                              let rawNameStr = cell0;
                              if (/^\d+$/.test(cell0) && cell1 && !parseStudentGenderToken(cell1)) {
                                  rawNameStr = `${cell0} - ${cell1}`;
                              }
                              if (!rawNameStr) return null;

                              const parsedEntry = parseStudentInputEntry(rawNameStr);
                              const col3Gender = parseStudentGenderToken(cell2);
                              const col2Gender = (!/^\d+$/.test(cell0)) ? parseStudentGenderToken(cell1) : null;
                              const resolvedGender: 'K' | 'E' = col3Gender || col2Gender || parsedEntry.explicitGender || inferStudentGender(parsedEntry.formattedName);

                              return {
                                  name: parsedEntry.formattedName,
                                  gender: resolvedGender,
                                  classLevel: targetClass,
                                  role: 'student'
                              };
                          }).filter((r: any) => r && r.name);
                      }
                  } else {
                      // We are uploading users from the 'Users' tab
                      preview = data.slice(1).map((row: any) => {
                          const rawRole = (row[3] || '').toString().toLowerCase().trim();
                          return {
                              name: row[0],
                              username: row[1] ? row[1].toString().trim() : '',
                              password: row[2] ? row[2].toString().trim() : '',
                              role: rawRole === 'yonetici' ? 'admin' : 'teacher' // Only allow teacher/admin
                          };
                      }).filter((r: any) => r.name);
                  }
                  
                  if (preview.length > 0) {
                      setExcelPreview(preview);
                      showToast(`${preview.length} kayıt tespit edildi. İçe aktarmayı onaylayın.`, "info");
                  } else {
                      showToast("Dosyada geçerli veri bulunamadı.", "error");
                  }
              };
              reader.readAsBinaryString(file);
          } catch (error) {
              console.error("Excel read error:", error);
              showToast("Excel dosyası okunamadı.", "error");
          }
      },
      handleImportExcel: async () => {
          if (excelPreview.length === 0 || !activeSchoolId) return;
          try {
              const { generateCredentials } = await import('./lib/utils');
              const userColName = activeSchoolId === 'default' ? 'users' : `users_${activeSchoolId}`;
              const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
              const schoolDataRef = doc(db, sysColName, 'schoolData');
              const isRahleImport = activeProject === 'rahle';

              if (isRahleImport && excelPreview.some((u: any) => isStudentRoleValue(u.role))) {
                  const studentUsers = excelPreview.filter((u: any) => isStudentRoleValue(u.role) && u.name);
                  const targetRahleCls = studentUsers[0]?.classLevel || null;
                  await (actions as any).handleAddRahleOnlyStudents(
                      targetRahleCls,
                      studentUsers.map((u: any) => u.gender ? `${u.name} - ${u.gender}` : u.name)
                  );
                  setAdminTab('classes');
                  setExcelFile(null);
                  setExcelPreview([]);
                  return;
              }

              const nextStudentGenders: Record<string, 'K' | 'E'> = { ...studentGenders };
              let gendersChanged = false;

              for (const user of excelPreview) {
                  const creds = generateCredentials(user.name);
                  const studentGender: 'K' | 'E' | undefined = isStudentRoleValue(user.role)
                      ? (parseStudentGenderToken(user.gender) || inferStudentGender(user.name))
                      : undefined;
                  if (isStudentRoleValue(user.role) && studentGender) {
                      nextStudentGenders[user.name] = studentGender;
                      gendersChanged = true;
                  }
                  await addDoc(collection(db, userColName), {
                      ...user,
                      ...(studentGender ? { gender: studentGender } : {}),
                      ...(isStudentRoleValue(user.role) ? { isRahleOnly: false, createdFrom: activeProject || 'arif' } : {}),
                      ...creds,
                      schoolId: activeSchoolId,
                      createdAt: new Date().toISOString()
                  });

                  if (isStudentRoleValue(user.role) && user.classLevel) {
                      const snap = await getDoc(schoolDataRef);
                      if (snap.exists()) {
                          await updateDoc(schoolDataRef, {
                              [user.classLevel]: arrayUnion(user.name)
                          });
                      } else {
                          await setDoc(schoolDataRef, {
                              [user.classLevel]: [user.name]
                          });
                      }
                  }
              }

              if (gendersChanged) {
                  setStudentGenders(nextStudentGenders);
                  await setDoc(schoolDataRef, { studentGenders: nextStudentGenders }, { merge: true }).catch(() => {});
              }

              if (excelPreview.length > 0) {
                  const firstUser = excelPreview[0];
                  if (isStudentRoleValue(firstUser.role) && firstUser.classLevel) {
                      setAdminTab('classes');
                  } else {
                      setAdminTab('list');
                  }
              }

              setExcelFile(null);
              setExcelPreview([]);
              showToast(`${excelPreview.length} kullanıcı içe aktarıldı.`, "success");
          } catch (error) {
              console.error("Import error:", error);
              showToast("İçe aktarma başarısız.", "error");
          }
      }, 
      setExcelFile, setExcelPreview,
      setSelectedStudent,
      setSelectedClass,
      setHasUnsavedChanges,
      handleAddClass: async (className: string) => {
          if (!className || !activeSchoolId) return;
          const formattedName = className.trim().toUpperCase().replace(/^_+/, '');
          if (!formattedName) return;
          try {
              const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
              const docRef = doc(db, sysColName, 'schoolData');
              const snap = await getDoc(docRef);
              const nextOrder = Array.from(new Set([...Object.keys(classes), formattedName]));
              if (snap.exists()) {
                  await updateDoc(docRef, { [formattedName]: [], classOrder: nextOrder });
              } else {
                  await setDoc(docRef, { [formattedName]: [], classOrder: nextOrder });
              }
              showToast("Sınıf eklendi.", "success");
          } catch (error) {
              console.error("Error adding class:", error);
              showToast("Hata oluştu.", "error");
          }
      },
      handleReorderClasses: async (newOrder: string[]) => {
          if (!activeSchoolId || !Array.isArray(newOrder)) return;
          // Optimistically reorder local state
          setClassOrder(newOrder);
          setClasses((prev: any) => {
              const reordered: Record<string, any> = {};
              newOrder.forEach(k => {
                  if (prev[k] !== undefined) reordered[k] = prev[k];
              });
              Object.keys(prev).forEach(k => {
                  if (reordered[k] === undefined) reordered[k] = prev[k];
              });
              return reordered;
          });
          try {
              const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
              await setDoc(doc(db, sysColName, 'schoolData'), { classOrder: newOrder }, { merge: true });
              showToast("Sınıf sıralaması güncellendi.", "success");
          } catch (error) {
              console.error("Error reordering classes:", error);
              showToast("Sınıf sıralaması kaydedilirken hata oluştu.", "error");
          }
      },
      handleRenameClass: async (oldClassName: string, rawNewClassName: string): Promise<string | null> => {
          if (!oldClassName || !rawNewClassName || !activeSchoolId) return null;
          const newClassName = String(rawNewClassName).trim().toUpperCase().replace(/^_+/, '');
          if (!newClassName || newClassName === oldClassName) return null;
          if (classes[newClassName] !== undefined) {
              showToast("Bu isimde bir sınıf zaten mevcut!", "error");
              return null;
          }
          try {
              const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
              const userColName = activeSchoolId === 'default' ? 'users' : `users_${activeSchoolId}`;
              const schoolDataRef = doc(db, sysColName, 'schoolData');

              const currentKeys = Object.keys(classes);
              const updatedOrder = currentKeys.map(k => (k === oldClassName ? newClassName : k));
              const studentList = classes[oldClassName] || [];

              // Optimistically update local state
              setClassOrder(updatedOrder);
              setClasses((prev: any) => {
                  const next: Record<string, any> = {};
                  updatedOrder.forEach(k => {
                      if (k === newClassName) next[newClassName] = studentList;
                      else if (prev[k] !== undefined) next[k] = prev[k];
                  });
                  return next;
              });
              if (selectedClass === oldClassName) {
                  setSelectedClass(newClassName);
              }

              // 1. Update schoolData
              const nextAdvisors: Record<string, string> = { ...classAdvisors };
              const cleanOldCls = String(oldClassName).replace(/^_+/, '');
              const cleanNewCls = String(newClassName).replace(/^_+/, '');
              if (nextAdvisors[oldClassName] || nextAdvisors[cleanOldCls]) {
                  const adv = nextAdvisors[oldClassName] || nextAdvisors[cleanOldCls];
                  delete nextAdvisors[oldClassName];
                  delete nextAdvisors[cleanOldCls];
                  nextAdvisors[newClassName] = adv;
                  nextAdvisors[cleanNewCls] = adv;
                  setClassAdvisors(nextAdvisors);
                  try {
                      localStorage.setItem(`maarif_class_advisors_${activeSchoolId || 'default'}`, JSON.stringify(nextAdvisors));
                  } catch {}
              }
              await updateDoc(schoolDataRef, {
                  [newClassName]: studentList,
                  [oldClassName]: deleteField(),
                  classOrder: updatedOrder,
                  classAdvisors: nextAdvisors
              });

              // 2. Update student users in Firestore
              const norm = (s: any) => String(s || '').replace(/[\s_\\/-]/g, '').toLowerCase();
              const uSnap = await getDocs(collection(db, userColName));
              const batch = writeBatch(db);
              let batchCount = 0;
              uSnap.forEach(uDoc => {
                  const uData = uDoc.data();
                  if ((uData.role === 'student' || uData.role === 'öğrenci') && (uData.classLevel === oldClassName || norm(uData.classLevel) === norm(oldClassName))) {
                      batch.update(doc(db, userColName, uDoc.id), { classLevel: newClassName });
                      batchCount++;
                  }
              });
              if (batchCount > 0) {
                  await batch.commit();
              }

              // 3. Update Rahle profiles if any belong to oldClassName
              try {
                  const rahleRef = doc(db, 'rahle_hafizlik', activeSchoolId || 'default');
                  const rahleSnap = await getDoc(rahleRef);
                  if (rahleSnap.exists() && rahleSnap.data()?.profiles) {
                      const oldProfiles = rahleSnap.data().profiles;
                      const nextProfiles: Record<string, any> = {};
                      let changedRahle = false;
                      Object.entries(oldProfiles).forEach(([k, prof]: [string, any]) => {
                          if (k.startsWith(`${oldClassName}_`) || prof?.className === oldClassName) {
                              changedRahle = true;
                              const stuName = prof?.studentName || k.substring(oldClassName.length + 1);
                              const newKey = `${newClassName}_${stuName}`;
                              nextProfiles[newKey] = { ...prof, className: newClassName };
                          } else {
                              nextProfiles[k] = prof;
                          }
                      });
                      if (changedRahle) {
                          await setDoc(rahleRef, { profiles: nextProfiles, updatedAt: new Date().toISOString() }, { merge: true });
                      }
                  }
              } catch (e) {
                  console.warn("Rahle class rename sync warning:", e);
              }

              showToast(`Sınıf adı "${newClassName.replace('_', '')}" olarak güncellendi.`, "success");
              return newClassName;
          } catch (error) {
              console.error("Error renaming class:", error);
              showToast("Sınıf adı değiştirilirken hata oluştu.", "error");
              return null;
          }
      },
      handleToggleStudentHafizlik: async (studentName: string, className: string, isHafizlik: boolean) => {
          if (!studentName || !activeSchoolId) return;
          const norm = (s: any) => String(s || '').trim().toLowerCase();
          const targetNorm = norm(studentName);

          // Optimistically update local states
          setHafizlikStudents(prev => {
              const filtered = prev.filter(s => norm(s) !== targetNorm);
              return isHafizlik ? [...filtered, studentName] : filtered;
          });
          setUsers(prev => prev.map(u => {
              if ((u.role === 'student' || u.role === 'öğrenci') && norm(u.name) === targetNorm) {
                  return { ...u, isHafizlik };
              }
              return u;
          }));

          try {
              const { generateCredentials } = await import('./lib/utils');
              const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
              const userColName = activeSchoolId === 'default' ? 'users' : `users_${activeSchoolId}`;

              // 1. Update schoolData.hafizlikStudents (and remove from rahleClasses if unchecked)
              const schoolDataRef = doc(db, sysColName, 'schoolData');
              const nextRahleClasses: Record<string, string[]> = {};
              let rahleClassesChanged = false;
              if (!isHafizlik) {
                  Object.entries(rahleClasses).forEach(([rCls, stus]) => {
                      const filteredList = (stus || []).filter(s => norm(s) !== targetNorm);
                      if (filteredList.length !== (stus || []).length) {
                          rahleClassesChanged = true;
                      }
                      nextRahleClasses[rCls] = filteredList;
                  });
                  if (rahleClassesChanged) {
                      setRahleClasses(nextRahleClasses);
                  }
              }
              await setDoc(schoolDataRef, {
                  hafizlikStudents: isHafizlik ? arrayUnion(studentName) : arrayRemove(studentName),
                  ...(rahleClassesChanged ? { rahleClasses: nextRahleClasses } : {})
              }, { merge: true });

              // 2. Update or create student user document in users collection
              const matchedUsers = users.filter((u: any) => (u.role === 'student' || u.role === 'öğrenci') && norm(u.name) === targetNorm);
              if (matchedUsers.length > 0) {
                  for (const u of matchedUsers) {
                      if (u.id) {
                          await updateDoc(doc(db, userColName, u.id), { isHafizlik });
                      }
                  }
              } else {
                  const creds = generateCredentials(studentName);
                  await addDoc(collection(db, userColName), {
                      name: studentName,
                      ...creds,
                      role: 'student',
                      classLevel: className,
                      isHafizlik,
                      isRahleOnly: false,
                      createdFrom: 'school',
                      schoolId: activeSchoolId,
                      createdAt: new Date().toISOString()
                  });
              }

              showToast(
                  isHafizlik
                      ? `${studentName} hafızlık öğrencisi olarak tanımlandı ve Hafızlık Havuzuna eklendi.`
                      : `${studentName} hafızlık öğrencisi listesinden çıkarıldı.`,
                  "success"
              );
          } catch (error) {
              console.error("Error toggling student hafizlik:", error);
              showToast("Hafızlık durumu güncellenirken hata oluştu.", "error");
          }
      },
      // --- RAHLE-SPECIFIC CLASS & POOL MANAGEMENT ACTIONS ---
      handleAddRahleClass: async (className: string, explicitGender?: 'K' | 'E' | string): Promise<boolean> => {
          if (!className || !activeSchoolId) return false;
          const formattedName = String(className).trim().toUpperCase().replace(/^_+/, '');
          if (!formattedName || formattedName === 'HAFIZLIK HAVUZU') return false;
          if (rahleClasses[formattedName] !== undefined) {
              showToast("Bu isimde bir Rahle sınıfı zaten mevcut!", "error");
              return false;
          }

          const activeUserGender = getCurrentUserHafizlikGenderFilter();
          const parsedExplicit = parseStudentGenderToken(explicitGender);
          const lowerCls = formattedName.toLocaleLowerCase('tr-TR');
          const nameInferredGender: 'K' | 'E' | null =
              (lowerCls.includes('kız') || lowerCls.includes('kiz')) && !lowerCls.includes('erkek')
                  ? 'K'
                  : lowerCls.includes('erkek') && !lowerCls.includes('kız') && !lowerCls.includes('kiz')
                  ? 'E'
                  : null;

          // If explicitly selected or inferred as Kız/Erkek, use it; otherwise if Kur'an Kursu admin/teacher, use their gender
          const finalClassGender: 'K' | 'E' | null = parsedExplicit || nameInferredGender || activeUserGender;
          if (!finalClassGender) {
              showToast("Lütfen açılacak Rahle sınıfının Kız (K) veya Erkek (E) sınıfı olduğunu seçin.", "error");
              return false;
          }

          const nextClasses = { ...rahleClasses, [formattedName]: [] };
          const nextOrder = Array.from(new Set([...Object.keys(rahleClasses), formattedName]));
          const nextClassGenders: Record<string, 'K' | 'E'> = {
              ...rahleClassGenders,
              [formattedName]: finalClassGender
          };
          setRahleClasses(nextClasses);
          setRahleClassOrder(nextOrder);
          setRahleClassGenders(nextClassGenders);
          try {
              const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
              await setDoc(doc(db, sysColName, 'schoolData'), {
                  rahleClasses: nextClasses,
                  rahleClassOrder: nextOrder,
                  rahleClassGenders: nextClassGenders
              }, { merge: true });
              const genderLabel = finalClassGender === 'K' ? 'Kız Sınıfı' : 'Erkek Sınıfı';
              showToast(`"${formattedName}" (${genderLabel}) Rahle sınıfı oluşturuldu.`, "success");
              return true;
          } catch (error) {
              console.error("Error adding Rahle class:", error);
              showToast("Rahle sınıfı eklenirken hata oluştu.", "error");
              return false;
          }
      },
      handleUpdateRahleClassGender: async (className: string, gender: 'K' | 'E') => {
          if (!className || !activeSchoolId) return;
          const parsed = parseStudentGenderToken(gender);
          if (!parsed) return;
          const nextClassGenders: Record<string, 'K' | 'E'> = {
              ...rahleClassGenders,
              [className]: parsed
          };
          setRahleClassGenders(nextClassGenders);
          try {
              const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
              await setDoc(doc(db, sysColName, 'schoolData'), {
                  rahleClassGenders: nextClassGenders
              }, { merge: true });
              showToast(`"${className}" sınıfı ${parsed === 'K' ? 'Kız (K)' : 'Erkek (E)'} sınıfı olarak güncellendi.`, "success");
          } catch (error) {
              console.error("Error updating Rahle class gender:", error);
              showToast("Sınıf cinsiyeti güncellenirken hata oluştu.", "error");
          }
      },
      handleReorderRahleClasses: async (newOrder: string[]) => {
          if (!activeSchoolId || !Array.isArray(newOrder)) return;
          setRahleClassOrder(newOrder);
          const reordered: Record<string, string[]> = {};
          newOrder.forEach(k => {
              if (rahleClasses[k] !== undefined) reordered[k] = rahleClasses[k];
          });
          Object.keys(rahleClasses).forEach(k => {
              if (reordered[k] === undefined) reordered[k] = rahleClasses[k];
          });
          setRahleClasses(reordered);
          try {
              const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
              await setDoc(doc(db, sysColName, 'schoolData'), {
                  rahleClassOrder: newOrder,
                  rahleClasses: reordered
              }, { merge: true });
              showToast("Rahle sınıf sıralaması güncellendi.", "success");
          } catch (error) {
              console.error("Error reordering Rahle classes:", error);
              showToast("Sıralama kaydedilirken hata oluştu.", "error");
          }
      },
      handleRenameRahleClass: async (oldClassName: string, rawNewClassName: string): Promise<string | null> => {
          if (!oldClassName || !rawNewClassName || !activeSchoolId) return null;
          const newClassName = String(rawNewClassName).trim().toUpperCase().replace(/^_+/, '');
          if (!newClassName || newClassName === oldClassName || newClassName === 'HAFIZLIK HAVUZU') return null;
          if (rahleClasses[newClassName] !== undefined) {
              showToast("Bu isimde bir Rahle sınıfı zaten mevcut!", "error");
              return null;
          }
          try {
              const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
              const userColName = activeSchoolId === 'default' ? 'users' : `users_${activeSchoolId}`;

              const currentKeys = Object.keys(rahleClasses);
              const updatedOrder = currentKeys.map(k => (k === oldClassName ? newClassName : k));
              const studentList = rahleClasses[oldClassName] || [];
              const nextRahleClasses: Record<string, string[]> = {};
              updatedOrder.forEach(k => {
                  if (k === newClassName) nextRahleClasses[newClassName] = studentList;
                  else if (rahleClasses[k] !== undefined) nextRahleClasses[k] = rahleClasses[k];
              });

              const nextClassGenders: Record<string, 'K' | 'E'> = {};
              Object.entries(rahleClassGenders).forEach(([k, v]) => {
                  if (k === oldClassName) nextClassGenders[newClassName] = v;
                  else nextClassGenders[k] = v;
              });

              setRahleClassOrder(updatedOrder);
              setRahleClasses(nextRahleClasses);
              setRahleClassGenders(nextClassGenders);
              if (selectedClass === oldClassName) setSelectedClass(newClassName);

              const schoolDataRef = doc(db, sysColName, 'schoolData');
              await updateDoc(schoolDataRef, {
                  rahleClasses: nextRahleClasses,
                  rahleClassOrder: updatedOrder,
                  rahleClassGenders: nextClassGenders
              }).catch(async (err: any) => {
                  if (err?.code === 'not-found') {
                      await setDoc(schoolDataRef, {
                          rahleClasses: nextRahleClasses,
                          rahleClassOrder: updatedOrder,
                          rahleClassGenders: nextClassGenders
                      }, { merge: true });
                  } else {
                      throw err;
                  }
              });

              // Only update classLevel on Rahle-only students (never touch multi-module students!)
              const norm = (s: any) => String(s || '').trim().toLowerCase();
              const uSnap = await getDocs(collection(db, userColName));
              const batch = writeBatch(db);
              let batchCount = 0;
              uSnap.forEach(uDoc => {
                  const uData = uDoc.data();
                  if ((uData.role === 'student' || uData.role === 'öğrenci') && uData.isRahleOnly && norm(uData.classLevel) === norm(oldClassName)) {
                      batch.update(doc(db, userColName, uDoc.id), { classLevel: newClassName, rahleClassLevel: newClassName });
                      batchCount++;
                  }
              });
              if (batchCount > 0) await batch.commit();

              showToast(`Rahle sınıf adı "${newClassName}" olarak güncellendi.`, "success");
              return newClassName;
          } catch (error) {
              console.error("Error renaming Rahle class:", error);
              showToast("Rahle sınıf adı değiştirilirken hata oluştu.", "error");
              return null;
          }
      },
      handleDeleteRahleClass: async (className: string, onAfterDelete?: () => void) => {
          if (!className || typeof className !== 'string' || !activeSchoolId) return;
          requestConfirm(`${String(className).replace('_', '')} Rahle sınıfını silmek istediğinize emin misiniz? (Öğrencilerin verileri silinmez, Hafızlık Havuzunda kalmaya devam eder.)`, async () => {
              try {
                  const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
                  const userColName = activeSchoolId === 'default' ? 'users' : `users_${activeSchoolId}`;
                  const nextRahleClasses: Record<string, string[]> = {};
                  Object.entries(rahleClasses).forEach(([k, v]) => {
                      if (k !== className) nextRahleClasses[k] = v;
                  });
                  const nextClassGenders: Record<string, 'K' | 'E'> = {};
                  Object.entries(rahleClassGenders).forEach(([k, v]) => {
                      if (k !== className) nextClassGenders[k] = v;
                  });
                  const nextOrder = rahleClassOrder.filter(k => k !== className && nextRahleClasses[k] !== undefined);
                  Object.keys(nextRahleClasses).forEach(k => {
                      if (!nextOrder.includes(k)) nextOrder.push(k);
                  });
                  setRahleClasses(nextRahleClasses);
                  setRahleClassOrder(nextOrder);
                  setRahleClassGenders(nextClassGenders);

                  const schoolDataRef = doc(db, sysColName, 'schoolData');
                  await updateDoc(schoolDataRef, {
                      rahleClasses: nextRahleClasses,
                      rahleClassOrder: nextOrder,
                      rahleClassGenders: nextClassGenders
                  }).catch(async (err: any) => {
                      if (err?.code === 'not-found') {
                          await setDoc(schoolDataRef, {
                              rahleClasses: nextRahleClasses,
                              rahleClassOrder: nextOrder,
                              rahleClassGenders: nextClassGenders
                          }, { merge: true });
                      } else {
                          throw err;
                      }
                  });

                  // Return any Rahle-only student assigned to this deleted class back to Hafızlık Havuzu
                  const norm = (s: any) => String(s || '').trim().toLowerCase();
                  const uSnap = await getDocs(collection(db, userColName));
                  const batch = writeBatch(db);
                  let batchCount = 0;
                  uSnap.forEach(uDoc => {
                      const uData = uDoc.data();
                      if ((uData.role === 'student' || uData.role === 'öğrenci') && uData.isRahleOnly && (norm(uData.classLevel) === norm(className) || norm(uData.rahleClassLevel) === norm(className))) {
                          batch.update(doc(db, userColName, uDoc.id), { classLevel: 'Hafızlık Havuzu', rahleClassLevel: '' });
                          batchCount++;
                      }
                  });
                  if (batchCount > 0) await batch.commit();

                  if (selectedClass === className) setSelectedClass(null);
                  if (onAfterDelete) onAfterDelete();
                  showToast("Rahle sınıfı silindi. Öğrenciler Hafızlık Havuzunda korunmaktadır.", "success");
              } catch (error) {
                  console.error("Error deleting Rahle class:", error);
                  showToast("Hata oluştu.", "error");
              }
          });
      },
      handleAssignStudentsToRahleClass: async (targetRahleClass: string, studentNames: string[]) => {
          if (!activeSchoolId || !Array.isArray(studentNames) || studentNames.length === 0) return;
          const isUnassign = !targetRahleClass || targetRahleClass === '__UNASSIGNED__' || targetRahleClass === 'Hafızlık Havuzu';
          const targetClassGender = !isUnassign ? getRahleClassGender(targetRahleClass) : null;
          const validStudentNames = targetClassGender
              ? studentNames.filter(s => getStudentGender(s) === targetClassGender)
              : studentNames;

          if (!isUnassign && targetClassGender && validStudentNames.length === 0) {
              showToast(`Seçilen öğrencilerin cinsiyeti "${targetRahleClass}" (${targetClassGender === 'K' ? 'Kız' : 'Erkek'} Sınıfı) ile uyuşmuyor!`, "error");
              return;
          }

          const norm = (s: any) => String(s || '').trim().toLowerCase();
          const targetNormSet = new Set(validStudentNames.map(s => norm(s)));

          const nextRahleClasses: Record<string, string[]> = {};
          Object.entries(rahleClasses).forEach(([cls, stus]) => {
              // Remove from other Rahle classes so each student has a clean single Rahle class assignment
              const filtered = (stus || []).filter(s => !targetNormSet.has(norm(s)));
              if (cls === targetRahleClass) {
                  nextRahleClasses[cls] = [...filtered, ...validStudentNames];
              } else {
                  nextRahleClasses[cls] = filtered;
              }
          });
          if (!isUnassign && !nextRahleClasses[targetRahleClass]) {
              nextRahleClasses[targetRahleClass] = [...validStudentNames];
          }

          // If target class had no explicit gender stored yet, lock it to the assigned student's gender
          let nextClassGenders = rahleClassGenders;
          let classGendersChanged = false;
          if (!isUnassign && !rahleClassGenders[targetRahleClass] && validStudentNames.length > 0) {
              const inferredClsGender = getStudentGender(validStudentNames[0]);
              nextClassGenders = {
                  ...rahleClassGenders,
                  [targetRahleClass]: inferredClsGender
              };
              classGendersChanged = true;
              setRahleClassGenders(nextClassGenders);
          }

          setRahleClasses(nextRahleClasses);
          try {
              const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
              await setDoc(doc(db, sysColName, 'schoolData'), {
                  rahleClasses: nextRahleClasses,
                  ...(classGendersChanged ? { rahleClassGenders: nextClassGenders } : {})
              }, { merge: true });
              if (isUnassign) {
                  showToast(`${validStudentNames.length} öğrenci Rahle sınıfından çıkarılarak Hafızlık Havuzuna alındı.`, "success");
              } else {
                  showToast(`${validStudentNames.length} öğrenci "${targetRahleClass}" Rahle sınıfına eklendi (Öğrenci verileri korundu).`, "success");
              }
          } catch (error) {
              console.error("Error assigning students to Rahle class:", error);
              showToast("Öğrenciler Rahle sınıfına atanırken hata oluştu.", "error");
          }
      },
      handleRemoveStudentFromRahleClass: async (rahleClassName: string, studentName: string) => {
          if (!activeSchoolId || !rahleClassName || !studentName) return;
          const norm = (s: any) => String(s || '').trim().toLowerCase();
          const nextRahleClasses: Record<string, string[]> = {
              ...rahleClasses,
              [rahleClassName]: (rahleClasses[rahleClassName] || []).filter(s => norm(s) !== norm(studentName))
          };
          setRahleClasses(nextRahleClasses);
          try {
              const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
              await setDoc(doc(db, sysColName, 'schoolData'), {
                  rahleClasses: nextRahleClasses
              }, { merge: true });
              showToast(`${studentName} "${rahleClassName}" sınıfından çıkarıldı (Hafızlık Havuzunda mevcut).`, "success");
          } catch (error) {
              console.error("Error removing student from Rahle class:", error);
              showToast("İşlem sırasında hata oluştu.", "error");
          }
      },
      handleAddRahleOnlyStudents: async (
          targetRahleClass: string | null,
          rawInputOrNames: string | string[],
          customSingleCreds?: { username?: string; password?: string; studentNo?: string; gender?: string }
      ) => {
          if (!activeSchoolId) return;
          const rawNames = Array.isArray(rawInputOrNames)
              ? rawInputOrNames.map(n => String(n || '').trim()).filter(Boolean)
              : String(rawInputOrNames || '').split(/[\n,]/).map(n => n.trim()).filter(Boolean);
          if (rawNames.length === 0) return;

          try {
              const { generateCredentials } = await import('./lib/utils');
              const userColName = activeSchoolId === 'default' ? 'users' : `users_${activeSchoolId}`;
              const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
              const norm = (s: any) => String(s || '').trim().toLowerCase();

              const effectiveRahleClass = (targetRahleClass && targetRahleClass !== 'Hafızlık Havuzu' && targetRahleClass !== '__POOL__')
                  ? targetRahleClass
                  : '';
              const targetClassGender = effectiveRahleClass ? getRahleClassGender(effectiveRahleClass) : null;
              const activeUserGender = getCurrentUserHafizlikGenderFilter();
              const enforcedGender: 'K' | 'E' | null = targetClassGender || activeUserGender || null;

              const parsedEntries = rawNames.map((rawLine, index) => {
                  const explicitNo = (index === 0 && customSingleCreds?.studentNo?.trim()) ? customSingleCreds.studentNo.trim() : undefined;
                  const entry = parseStudentInputEntry(rawLine, explicitNo);
                  const singleExplicitGender = index === 0 ? parseStudentGenderToken(customSingleCreds?.gender) : null;
                  const finalGender: 'K' | 'E' = enforcedGender || singleExplicitGender || entry.explicitGender || entry.gender;
                  return {
                      formattedName: entry.formattedName,
                      gender: finalGender
                  };
              });

              const formattedNames = parsedEntries.map(e => e.formattedName);
              const nextStudentGenders: Record<string, 'K' | 'E'> = { ...studentGenders };
              parsedEntries.forEach(e => {
                  nextStudentGenders[e.formattedName] = e.gender;
              });

              for (let i = 0; i < parsedEntries.length; i++) {
                  const { formattedName: name, gender } = parsedEntries[i];
                  const creds = generateCredentials(name);
                  const username = (i === 0 && customSingleCreds?.username?.trim()) ? customSingleCreds.username.trim() : creds.username;
                  const password = (i === 0 && customSingleCreds?.password?.trim()) ? customSingleCreds.password.trim() : creds.password;
                  await addDoc(collection(db, userColName), {
                      name,
                      username,
                      password,
                      gender,
                      role: 'student',
                      classLevel: effectiveRahleClass || 'Hafızlık Havuzu',
                      rahleClassLevel: effectiveRahleClass || '',
                      isHafizlik: true,
                      isRahleOnly: true,
                      createdFrom: 'rahle',
                      allowedProjects: ['rahle'],
                      schoolId: activeSchoolId,
                      createdAt: new Date().toISOString()
                  });
              }

              const nextRahleOnly = Array.from(new Set([...rahleOnlyStudents, ...formattedNames]));
              const nextHafizlik = Array.from(new Set([...hafizlikStudents, ...formattedNames]));
              const nextRahleClasses = { ...rahleClasses };
              if (effectiveRahleClass) {
                  const existingList = nextRahleClasses[effectiveRahleClass] || [];
                  const additions = formattedNames.filter(n => !existingList.some(e => norm(e) === norm(n)));
                  nextRahleClasses[effectiveRahleClass] = [...existingList, ...additions];
              }

              setRahleOnlyStudents(nextRahleOnly);
              setHafizlikStudents(nextHafizlik);
              setRahleClasses(nextRahleClasses);
              setStudentGenders(nextStudentGenders);

              await setDoc(doc(db, sysColName, 'schoolData'), {
                  rahleOnlyStudents: nextRahleOnly,
                  hafizlikStudents: nextHafizlik,
                  rahleClasses: nextRahleClasses,
                  studentGenders: nextStudentGenders
              }, { merge: true });

              showToast(
                  effectiveRahleClass
                      ? `${formattedNames.length} yeni Rahle öğrencisi "${effectiveRahleClass}" sınıfına ve Hafızlık Havuzuna eklendi.`
                      : `${formattedNames.length} yeni Rahle öğrencisi Hafızlık Havuzuna eklendi.`,
                  "success"
              );
          } catch (error) {
              console.error("Error adding Rahle-only students:", error);
              showToast("Yeni Rahle öğrencisi eklenirken hata oluştu.", "error");
          }
      },
      handleDeleteClass: async (className: string, onAfterDelete?: () => void) => {
          if (!className || typeof className !== 'string' || !activeSchoolId) return;
          requestConfirm(`${String(className).replace('_', '')} sınıfını ve tüm öğrenci listesini silmek istediğinize emin misiniz?`, async () => {
              try {
                  const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
                  const userColName = activeSchoolId === 'default' ? 'users' : `users_${activeSchoolId}`;
                  const docRef = doc(db, sysColName, 'schoolData');
                  const targetClassNorm = normalizeClassNameKey(className);
                  const removedClassStudents = Array.isArray(classes[className]) ? classes[className] : [];

                  const nextClassesObj: Record<string, string[]> = {};
                  Object.entries(classes || {}).forEach(([k, v]) => {
                      if (k !== className && normalizeClassNameKey(k) !== targetClassNorm) {
                          nextClassesObj[k] = Array.isArray(v) ? v : [];
                      }
                  });
                  const nextOrder = Object.keys(nextClassesObj);
                  const nextAdvisors: Record<string, string> = { ...classAdvisors };
                  delete nextAdvisors[className];
                  delete nextAdvisors[String(className).replace(/^_+/, '')];

                  setClasses(nextClassesObj);
                  setClassOrder(nextOrder);
                  setClassAdvisors(nextAdvisors);

                  const deletePayload: Record<string, any> = {
                      [className]: deleteField(),
                      [`_${String(className).replace(/^_+/, '')}`]: deleteField(),
                      classOrder: nextOrder,
                      classAdvisors: nextAdvisors,
                  };
                  await updateDoc(docRef, deletePayload);
                  trackFirestoreWrite(1);

                  // Clean up orphaned student user accounts whose class was deleted
                  // (skip students still present in another active class or Rahle classes)
                  const remainingRosterNames: string[] = [];
                  Object.values(nextClassesObj).forEach((arr) => {
                      if (Array.isArray(arr)) remainingRosterNames.push(...arr);
                  });
                  Object.values(rahleClasses || {}).forEach((arr) => {
                      if (Array.isArray(arr)) remainingRosterNames.push(...arr);
                  });
                  if (Array.isArray(rahleOnlyStudents)) {
                      remainingRosterNames.push(...rahleOnlyStudents);
                  }

                  const orphanUsersToDelete = users.filter((u: any) => {
                      if (!u?.id) return false;
                      if (u.role !== 'student' && u.role !== 'öğrenci') return false;
                      if (u.isRahleOnly || u.createdFrom === 'rahle') return false;
                      const inDeletedClass =
                          normalizeClassNameKey(u.classLevel) === targetClassNorm ||
                          removedClassStudents.some((stu) => doesRosterEntryMatchStudent(u.name, [stu]));
                      if (!inDeletedClass) return false;
                      const stillElsewhere = remainingRosterNames.some((rem) =>
                          doesRosterEntryMatchStudent(rem, [u.name])
                      );
                      return !stillElsewhere;
                  });

                  for (let i = 0; i < orphanUsersToDelete.length; i += 450) {
                      const batch = writeBatch(db);
                      orphanUsersToDelete.slice(i, i + 450).forEach((u: any) => {
                          batch.delete(doc(db, userColName, u.id));
                      });
                      await batch.commit();
                  }
                  if (orphanUsersToDelete.length > 0) {
                      trackFirestoreDelete(orphanUsersToDelete.length);
                  }

                  if (selectedClass === className) {
                      setSelectedClass(null);
                      setSelectedStudent(null);
                  }
                  if (onAfterDelete) onAfterDelete();
                  showToast("Sınıf ve sınıfa ait öğrenci kayıtları silindi.", "success");
              } catch (error) {
                  console.error("Error deleting class:", error);
                  showToast("Hata oluştu.", "error");
              }
          });
      },
      handleUpdateClassAdvisor: async (className: string, teacherName: string) => {
          if (!className || !activeSchoolId) return;
          const cleanCls = String(className).replace(/^_+/, '').trim();
          const cleanTeacher = String(teacherName || '').trim();

          const nextAdvisors: Record<string, string> = { ...classAdvisors };
          if (cleanTeacher) {
              nextAdvisors[className] = cleanTeacher;
              nextAdvisors[cleanCls] = cleanTeacher;
          } else {
              delete nextAdvisors[className];
              delete nextAdvisors[cleanCls];
          }

          setClassAdvisors(nextAdvisors);
          try {
              localStorage.setItem(`maarif_class_advisors_${activeSchoolId || 'default'}`, JSON.stringify(nextAdvisors));
          } catch {}

          try {
              const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
              const schoolDataRef = doc(db, sysColName, 'schoolData');
              await updateDoc(schoolDataRef, {
                  classAdvisors: nextAdvisors
              }).catch(async (err: any) => {
                  if (err?.code === 'not-found') {
                      await setDoc(schoolDataRef, { classAdvisors: nextAdvisors }, { merge: true });
                  } else {
                      throw err;
                  }
              });
              showToast(
                  cleanTeacher
                      ? `${cleanCls} sınıf rehber öğretmeni "${cleanTeacher}" olarak atandı.`
                      : `${cleanCls} sınıf rehber öğretmeni ataması kaldırıldı.`,
                  "success"
              );
          } catch (error) {
              console.error("Error updating class advisor:", error);
              showToast("Sınıf rehber öğretmeni güncellenirken hata oluştu.", "error");
          }
      },
      handleUpdateSchoolAdministration: async (principalName: string, nextVicePrincipals: string[], options?: { silent?: boolean }) => {
          if (!activeSchoolId) return;
          const cleanPrincipal = String(principalName || '').trim();
          const cleanVices = Array.from(
              new Set(
                  (nextVicePrincipals || [])
                      .map((v) => String(v || '').trim())
                      .filter(Boolean)
              )
          ).filter((v) => v !== cleanPrincipal);

          setSchoolPrincipal(cleanPrincipal);
          setVicePrincipals(cleanVices);
          try {
              localStorage.setItem(`maarif_school_principal_${activeSchoolId || 'default'}`, cleanPrincipal);
              localStorage.setItem(`maarif_vice_principals_${activeSchoolId || 'default'}`, JSON.stringify(cleanVices));
          } catch {}

          try {
              const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
              const schoolDataRef = doc(db, sysColName, 'schoolData');
              await updateDoc(schoolDataRef, {
                  schoolPrincipal: cleanPrincipal,
                  vicePrincipals: cleanVices
              }).catch(async (err: any) => {
                  if (err?.code === 'not-found') {
                      await setDoc(schoolDataRef, { schoolPrincipal: cleanPrincipal, vicePrincipals: cleanVices }, { merge: true });
                  } else {
                      throw err;
                  }
              });
              if (!options?.silent) {
                  showToast('Okul müdürü ve müdür yardımcıları bilgisi kaydedildi.', 'success');
              }
          } catch (error) {
              console.error('Error updating school administration:', error);
              showToast('Okul yönetimi bilgileri güncellenirken hata oluştu.', 'error');
          }
      },
      handleAddCategory: async (category: string) => {
          if (!category || !activeSchoolId) return;
          try {
              const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
              const docRef = doc(db, sysColName, 'curriculum');
              const snap = await getDoc(docRef);
              if (snap.exists()) {
                  await updateDoc(docRef, { categories: arrayUnion(category) });
              } else {
                  await setDoc(docRef, { categories: [category], tasks: [] });
              }
              showToast("Kategori eklendi.", "success");
          } catch (error) {
              console.error("Error adding category:", error);
          }
      },
      handleDeleteCategory: async (category: string) => {
          if (!category || !activeSchoolId) return;
          requestConfirm(`${category} kategorisini silmek istediğinize emin misiniz?`, async () => {
              try {
                  const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
                  invalidateFirestoreCache(`${sysColName}/curriculum`);
                  await updateDoc(doc(db, sysColName, 'curriculum'), { categories: arrayRemove(category) });
                  showToast("Kategori silindi.", "success");
              } catch (error) {
                  console.error("Error deleting category:", error);
              }
          });
      },
      handleAddTask: async (task: any) => {
          if (!task.title || !activeSchoolId) return;
          try {
              const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
              invalidateFirestoreCache(`${sysColName}/curriculum`);
                  await updateDoc(doc(db, sysColName, 'curriculum'), { tasks: arrayUnion(task) });
              showToast("Görev eklendi.", "success");
          } catch (error) {
              console.error("Error adding task:", error);
          }
      },
      handleDeleteTask: async (task: any) => {
          if (!task || !activeSchoolId) return;
          requestConfirm(`${task.title} görevini silmek istediğinize emin misiniz?`, async () => {
              try {
                  const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
                  invalidateFirestoreCache(`${sysColName}/curriculum`);
                  await updateDoc(doc(db, sysColName, 'curriculum'), { tasks: arrayRemove(task) });
                  showToast("Görev silindi.", "success");
              } catch (error) {
                  console.error("Error deleting task:", error);
              }
          });
      },
      handleUpdateTask: async (oldTask: any, newTitle: string) => {
          if (!oldTask || !newTitle || !activeSchoolId) return;
          try {
              const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
              const docRef = doc(db, sysColName, 'curriculum');
              const snap = await getDoc(docRef);
              if (snap.exists()) {
                  const data = snap.data();
                  const newTasks = (data.tasks || []).map((t: any) => {
                      const tTitle = typeof t === 'string' ? t : t.title;
                      const tCat = typeof t === 'string' ? '' : t.category;
                      const oldTitle = typeof oldTask === 'string' ? oldTask : oldTask.title;
                      const oldCat = typeof oldTask === 'string' ? '' : oldTask.category;
                      
                      if (tTitle === oldTitle && tCat === oldCat) {
                          return typeof t === 'string' ? newTitle : { ...t, title: newTitle };
                      }
                      return t;
                  });
                  await updateDoc(docRef, { tasks: newTasks });
                  showToast("Görev güncellendi.", "success");
              }
          } catch (error) {
              console.error("Error updating task:", error);
          }
      },
      handleUpdateCategory: async (oldName: string, newName: string) => {
          if (!oldName || !newName || !activeSchoolId) return;
          try {
              const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
              const docRef = doc(db, sysColName, 'curriculum');
              const snap = await getDoc(docRef);
              if (snap.exists()) {
                  const data = snap.data();
                  const newCategories = (data.categories || []).map((c: string) => c === oldName ? newName : c);
                  const newTasks = (data.tasks || []).map((t: any) => t.category === oldName ? { ...t, category: newName } : t);
                  await updateDoc(docRef, { categories: newCategories, tasks: newTasks });
                  showToast("Kategori güncellendi.", "success");
              }
          } catch (error) {
              console.error("Error updating category:", error);
          }
      },
      handleUpdateSuccessDescription: async (level: number, text: string) => {
          if (!activeSchoolId) return;
          try {
              const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
              invalidateFirestoreCache(`${sysColName}/curriculum`);
                  await updateDoc(doc(db, sysColName, 'curriculum'), { [`successDescriptions.${level}`]: text });
              showToast("Açıklama güncellendi.", "success");
          } catch (error) {
              console.error("Error updating success description:", error);
          }
      },
      handleUpdateRemedialTask: async (level: number, text: string) => {
          if (!activeSchoolId) return;
          try {
              const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
              invalidateFirestoreCache(`${sysColName}/curriculum`);
                  await updateDoc(doc(db, sysColName, 'curriculum'), { [`remedialTasks.${level}`]: text });
              showToast("Telafi ödevi güncellendi.", "success");
          } catch (error) {
              console.error("Error updating remedial task:", error);
          }
      },
      handleUpdateRemedialProblem: async (level: number, text: string) => {
          if (!activeSchoolId) return;
          try {
              const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
              invalidateFirestoreCache(`${sysColName}/curriculum`);
                  await updateDoc(doc(db, sysColName, 'curriculum'), { [`remedialProblems.${level}`]: text });
              showToast("Sorun açıklaması güncellendi.", "success");
          } catch (error) {
              console.error("Error updating remedial problem:", error);
          }
      },
      handleUpdateUncompletedReason: async (level: number, text: string) => {
          if (!activeSchoolId) return;
          try {
              const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
              invalidateFirestoreCache(`${sysColName}/curriculum`);
                  await updateDoc(doc(db, sysColName, 'curriculum'), { [`uncompletedReasons.${level}`]: text });
              showToast("Yapmadi sebebi güncellendi.", "success");
          } catch (error) {
              console.error("Error updating uncompleted reason:", error);
          }
      },
      handleUpdateDevCardConfig: async (config: any) => {
          if (!activeSchoolId) return;
          try {
              const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
              invalidateFirestoreCache(`${sysColName}/devCardConfig`);
              await setDoc(doc(db, sysColName, 'devCardConfig'), config);
              showToast("Gelişim kartı ayarları güncellendi.", "success");
          } catch (error) {
              console.error("Error updating devCardConfig:", error);
          }
      },
      handleUpdateClassPerformances: async (records: any[]) => {
          if (!activeSchoolId) return;
          try {
              const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
              await setDoc(doc(db, sysColName, 'classPerformances'), { records });
              showToast("Sınıf performans kayıtları güncellendi.", "success");
          } catch (error) {
              console.error("Error updating classPerformances:", error);
          }
      },
      handleUpdateBehaviorConfig: async (config: any) => {
          if (!activeSchoolId) return;
          try {
              const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
              invalidateFirestoreCache(`${sysColName}/behaviorConfig`);
              await setDoc(doc(db, sysColName, 'behaviorConfig'), config);
              showToast("Davranış kartı ayarları güncellendi.", "success");
          } catch (error) {
              console.error("Error updating behaviorConfig:", error);
          }
      },
      setArifModuleSettings,
      setAlimModuleSettings,
      setPusulaModuleSettings,
      setRahleContentSettings,
      setBranchPermissions,
      handleUpdateStudentGender: async (studentName: string, className: string, newGender: 'K' | 'E') => {
          if (!studentName || !activeSchoolId) return;
          if (getKuranKursuAdminType() || getCurrentUserHafizlikGenderFilter()) {
              showToast("Kur'an Kursu yöneticisi veya öğreticisi öğrencilerin cinsiyetini değiştiremez.", "error");
              return;
          }
          const validGender: 'K' | 'E' = newGender === 'K' ? 'K' : 'E';
          const norm = (s: any) => String(s || '').trim().toLowerCase();
          const targetNorm = norm(studentName);

          // Optimistically update local states
          setStudentGenders(prev => ({
              ...prev,
              [studentName]: validGender
          }));
          setUsers(prev => prev.map(u => {
              if ((u.role === 'student' || u.role === 'öğrenci') && norm(u.name) === targetNorm) {
                  return { ...u, gender: validGender };
              }
              return u;
          }));

          try {
              const { generateCredentials } = await import('./lib/utils');
              const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
              const userColName = activeSchoolId === 'default' ? 'users' : `users_${activeSchoolId}`;

              const nextGenders: Record<string, 'K' | 'E'> = { ...studentGenders };
              Object.keys(nextGenders).forEach(k => {
                  if (norm(k) === targetNorm && k !== studentName) {
                      delete nextGenders[k];
                  }
              });
              nextGenders[studentName] = validGender;

              await setDoc(doc(db, sysColName, 'schoolData'), {
                  studentGenders: nextGenders
              }, { merge: true });

              const matchedUsers = users.filter((u: any) => (u.role === 'student' || u.role === 'öğrenci') && norm(u.name) === targetNorm);
              if (matchedUsers.length > 0) {
                  for (const u of matchedUsers) {
                      if (u.id) {
                          await updateDoc(doc(db, userColName, u.id), { gender: validGender });
                      }
                  }
              } else if (className) {
                  const creds = generateCredentials(studentName);
                  const isRahleGenderCreate =
                      getStudentSchoolClass(studentName) === null &&
                      (activeProject === 'rahle' || className === 'Hafızlık Havuzu' || Boolean(rahleClasses[className]));
                  await addDoc(collection(db, userColName), {
                      name: studentName,
                      ...creds,
                      role: 'student',
                      classLevel: className,
                      gender: validGender,
                      isRahleOnly: isRahleGenderCreate,
                      ...(isRahleGenderCreate ? { isHafizlik: true, createdFrom: 'rahle', allowedProjects: ['rahle'] } : { createdFrom: activeProject || 'school' }),
                      schoolId: activeSchoolId,
                      createdAt: new Date().toISOString()
                  });
              }

              showToast(`${studentName} öğrencisinin cinsiyeti "${validGender === 'K' ? 'Kız (K)' : 'Erkek (E)'}" olarak güncellendi.`, "success");
          } catch (error) {
              console.error("Error updating student gender:", error);
              showToast("Cinsiyet güncellenirken hata oluştu.", "error");
          }
      },
      handleUpdateStudentAttendanceStatus: async (studentName: string, className: string, newStatus: 'Devam Eden' | 'Sürekli Devamsız' | 'Kayıt Dondurdu' | 'Başka Okula Nakil', targetRestoreClass?: string) => {
          if (!studentName || !activeSchoolId) return;
          const validStatus: 'Devam Eden' | 'Sürekli Devamsız' | 'Kayıt Dondurdu' | 'Başka Okula Nakil' =
              newStatus === 'Sürekli Devamsız'
                  ? 'Sürekli Devamsız'
                  : newStatus === 'Kayıt Dondurdu'
                  ? 'Kayıt Dondurdu'
                  : newStatus === 'Başka Okula Nakil'
                  ? 'Başka Okula Nakil'
                  : 'Devam Eden';
          const norm = (s: any) => String(s || '').trim().toLowerCase();
          const targetNorm = norm(studentName);

          let updatedClasses = { ...classes };
          if (!updatedClasses["Nakil Gidenler"]) {
              updatedClasses["Nakil Gidenler"] = [];
          }

          let matchedUserObj = users.find((u: any) => (u.role === 'student' || u.role === 'öğrenci') && norm(u.name) === targetNorm);
          let prevCls = matchedUserObj?.previousClass || className;

          if (validStatus === 'Başka Okula Nakil') {
              let foundCls = className;
              if (!foundCls || foundCls === 'Nakil Gidenler' || !updatedClasses[foundCls]?.some((s: string) => norm(s) === targetNorm)) {
                  for (const [cls, stus] of Object.entries(updatedClasses)) {
                      if (cls !== 'Nakil Gidenler' && Array.isArray(stus) && stus.some((s: string) => norm(s) === targetNorm)) {
                          foundCls = cls;
                          break;
                      }
                  }
              }
              if (foundCls && foundCls !== 'Nakil Gidenler') {
                  prevCls = foundCls;
              }
              if (foundCls && updatedClasses[foundCls]) {
                  updatedClasses[foundCls] = updatedClasses[foundCls].filter((s: string) => norm(s) !== targetNorm);
              }
              if (!updatedClasses["Nakil Gidenler"].some((s: string) => norm(s) === targetNorm)) {
                  updatedClasses["Nakil Gidenler"] = [...updatedClasses["Nakil Gidenler"], studentName];
              }
          } else {
              updatedClasses["Nakil Gidenler"] = (updatedClasses["Nakil Gidenler"] || []).filter((s: string) => norm(s) !== targetNorm);
              const activeKeys = Object.keys(updatedClasses).filter(c => c !== 'Nakil Gidenler');
              const targetCls = targetRestoreClass || prevCls || activeKeys[0] || '5A';
              if (!updatedClasses[targetCls]) {
                  updatedClasses[targetCls] = [];
              }
              if (!updatedClasses[targetCls].some((s: string) => norm(s) === targetNorm)) {
                  updatedClasses[targetCls] = [...updatedClasses[targetCls], studentName];
              }
              prevCls = targetCls;
          }

          setClasses(updatedClasses);

          // Optimistically update local states
          setStudentAttendanceStatuses(prev => {
              const next: Record<string, any> = { ...prev };
              Object.keys(next).forEach(k => {
                  if (norm(k) === targetNorm && k !== studentName) {
                      delete next[k];
                  }
              });
              next[studentName] = validStatus;
              try {
                  localStorage.setItem(`maarif_student_attendance_${activeSchoolId || 'default'}`, JSON.stringify(next));
              } catch {}
              return next;
          });
          setUsers(prev => prev.map(u => {
              if ((u.role === 'student' || u.role === 'öğrenci') && norm(u.name) === targetNorm) {
                  return {
                      ...u,
                      attendanceStatus: validStatus,
                      previousClass: validStatus === 'Başka Okula Nakil' ? prevCls : u.previousClass,
                      classLevel: validStatus === 'Başka Okula Nakil' ? 'Nakil Gidenler' : (prevCls || u.classLevel)
                  };
              }
              return u;
          }));

          try {
              const { generateCredentials } = await import('./lib/utils');
              const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
              const userColName = activeSchoolId === 'default' ? 'users' : `users_${activeSchoolId}`;

              const nextStatuses: Record<string, any> = { ...studentAttendanceStatuses };
              Object.keys(nextStatuses).forEach(k => {
                  if (norm(k) === targetNorm && k !== studentName) {
                      delete nextStatuses[k];
                  }
              });
              nextStatuses[studentName] = validStatus;

              await setDoc(doc(db, sysColName, 'schoolData'), {
                  studentAttendanceStatuses: nextStatuses,
                  ...updatedClasses
              }, { merge: true });

              const matchedUsers = users.filter((u: any) => (u.role === 'student' || u.role === 'öğrenci') && norm(u.name) === targetNorm);
              if (matchedUsers.length > 0) {
                  for (const u of matchedUsers) {
                      if (u.id) {
                          await updateDoc(doc(db, userColName, u.id), {
                              attendanceStatus: validStatus,
                              previousClass: validStatus === 'Başka Okula Nakil' ? prevCls : u.previousClass,
                              classLevel: validStatus === 'Başka Okula Nakil' ? 'Nakil Gidenler' : (prevCls || u.classLevel)
                          });
                      }
                  }
              } else if (className) {
                  const creds = generateCredentials(studentName);
                  await addDoc(collection(db, userColName), {
                      name: studentName,
                      ...creds,
                      role: 'student',
                      classLevel: validStatus === 'Başka Okula Nakil' ? 'Nakil Gidenler' : (prevCls || className),
                      previousClass: prevCls,
                      gender: getStudentGender(studentName),
                      attendanceStatus: validStatus,
                      isRahleOnly: false,
                      createdFrom: 'school',
                      schoolId: activeSchoolId,
                      createdAt: new Date().toISOString()
                  });
              }

              showToast(`${studentName} öğrencisinin devam durumu "${validStatus}" olarak güncellendi.`, "success");
          } catch (error) {
              console.error("Error updating student attendance status:", error);
              showToast("Devam durumu güncellenirken hata oluştu.", "error");
          }
      },
      handleBulkAddStudents: async (classId: string, input: string) => {
          if (!classId || !input || !activeSchoolId) return;
          const names = input.split(/[\n,]/).map(n => n.trim()).filter(n => n.length > 0);
          if (names.length === 0) return;

          try {
              const { generateCredentials } = await import('./lib/utils');
              const userColName = activeSchoolId === 'default' ? 'users' : `users_${activeSchoolId}`;
              const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;

              const parsedEntries = names.map(rawLine => parseStudentInputEntry(rawLine));
              const formattedNames = parsedEntries.map(e => e.formattedName);
              const nextStudentGenders: Record<string, 'K' | 'E'> = { ...studentGenders };
              parsedEntries.forEach(e => {
                  nextStudentGenders[e.formattedName] = e.gender;
              });
              setStudentGenders(nextStudentGenders);

              for (const entry of parsedEntries) {
                  const creds = generateCredentials(entry.formattedName);
                  await addDoc(collection(db, userColName), {
                      name: entry.formattedName,
                      ...creds,
                      gender: entry.gender,
                      role: 'student',
                      classLevel: classId,
                      isRahleOnly: false,
                      createdFrom: activeProject !== 'rahle' ? (activeProject || 'arif') : 'arif',
                      schoolId: activeSchoolId,
                      createdAt: new Date().toISOString()
                  });
              }

              const schoolDataRef = doc(db, sysColName, 'schoolData');
              await updateDoc(schoolDataRef, {
                  [classId]: arrayUnion(...formattedNames),
                  studentGenders: nextStudentGenders
              }).catch(async () => {
                  await setDoc(schoolDataRef, {
                      [classId]: formattedNames,
                      studentGenders: nextStudentGenders
                  }, { merge: true });
              });

              showToast(`${formattedNames.length} öğrenci başarıyla eklendi.`, "success");
          } catch (error) {
              console.error("Error bulk adding students:", error);
              showToast("Öğrenciler eklenirken hata oluştu.", "error");
          }
      },
      handleSetViewingAcademicYear: (year: string) => {
          setViewingAcademicYear(year);
          setSelectedClass(null);
          setSelectedStudent(null);
          if (year !== activeAcademicYear) {
              showToast(`${year} eğitim-öğretim yılı arşiv kayıtları yükleniyor (Salt Okunur).`, "info");
          } else {
              showToast(`Aktif döneme (${activeAcademicYear}) dönüldü.`, "success");
          }
      },
      handleUpdateAcademicYearConfig: async (newActiveYear: string, newPastYears: string[]) => {
          try {
              const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
              invalidateFirestoreCache(`${sysColName}/academicYear`);
              await setDoc(doc(db, sysColName, 'academicYear'), {
                  activeYear: newActiveYear,
                  pastYears: newPastYears,
                  updatedAt: new Date().toISOString()
              }, { merge: true });
              setActiveAcademicYear(newActiveYear);
              setPastAcademicYears(newPastYears);
              localStorage.setItem('maarif_active_academic_year', newActiveYear);
              localStorage.setItem('maarif_past_academic_years', JSON.stringify(newPastYears));
              showToast("Eğitim yılı ayarları başarıyla güncellendi.", "success");
          } catch (e: any) {
              console.error(e);
              showToast("Ayar güncellenirken hata oluştu.", "error");
          }
      },
      handleExecuteYearCloseAndAdvancement: async ({ closedYear, nextYear, newClasses, plans }: any) => {
          try {
              const sysColName = activeSchoolId === 'default' ? 'system' : `system_${activeSchoolId}`;
              const userColName = activeSchoolId === 'default' ? 'users' : `users_${activeSchoolId}`;

              // 1. Snapshot current students for archive
              const studentUsersSnap = users.filter((u: any) => isStudentRoleValue(u.role));
              const archiveData = {
                  year: closedYear,
                  closedAt: new Date().toISOString(),
                  closedBy: currentUser?.name || 'Sistem Yöneticisi',
                  classes: { ...classes },
                  students: studentUsersSnap.map((u: any) => ({
                      id: u.id,
                      name: u.name,
                      classLevel: u.classLevel,
                      username: u.username
                  })),
                  totalStudents: studentUsersSnap.length,
                  totalClasses: Object.keys(classes).length
              };

              // 2. Save archive document in Firestore
              invalidateFirestoreCache(`academic_archives_${activeSchoolId}`);
              await setDoc(doc(db, `academic_archives_${activeSchoolId}`, closedYear), archiveData);

              // 3. Update students classLevel in users collection in batches
              const plansMap = new Map<string, string>(); // oldClassName -> newClassName
              const graduatingClassesSet = new Set<string>();
              plans.forEach((p: any) => {
                  plansMap.set(p.oldClassName, p.newClassName);
                  if (p.isGraduating) graduatingClassesSet.add(p.newClassName);
              });

              const userDocsSnap = await getDocs(collection(db, userColName));
              const batch = writeBatch(db);
              let batchCount = 0;

              userDocsSnap.forEach((uDoc) => {
                  const uData = uDoc.data();
                  if (isStudentRoleValue(uData.role) && uData.classLevel) {
                      const newTargetClass = plansMap.get(uData.classLevel);
                      if (newTargetClass) {
                          const isGrad = graduatingClassesSet.has(newTargetClass);
                          batch.update(doc(db, userColName, uDoc.id), {
                              classLevel: newTargetClass,
                              isGraduated: isGrad,
                              graduatedYear: isGrad ? parseInt(closedYear.split('-')[1] || closedYear, 10) : null,
                              updatedAt: new Date().toISOString()
                          });
                          batchCount++;
                      }
                  }
              });

              if (batchCount > 0) {
                  await batch.commit();
              }

              // 4. Overwrite schoolData with newClasses
              await setDoc(doc(db, sysColName, 'schoolData'), newClasses);

              // 5. Update academicYear config in Firestore
              const updatedPastYears = Array.from(new Set([...pastAcademicYears, closedYear]));
              invalidateFirestoreCache(`${sysColName}/academicYear`);
              await setDoc(doc(db, sysColName, 'academicYear'), {
                  activeYear: nextYear,
                  pastYears: updatedPastYears,
                  closedYears: {
                      [closedYear]: {
                          closedAt: new Date().toISOString(),
                          closedBy: currentUser?.name || 'Sistem Yöneticisi',
                          studentCount: studentUsersSnap.length,
                          classCount: Object.keys(classes).length
                      }
                  },
                  updatedAt: new Date().toISOString()
              }, { merge: true });

              // 6. Update local states
              setActiveAcademicYear(nextYear);
              setViewingAcademicYear(nextYear);
              setPastAcademicYears(updatedPastYears);
              setClasses(newClasses);
              localStorage.setItem('maarif_active_academic_year', nextYear);
              localStorage.setItem('maarif_past_academic_years', JSON.stringify(updatedPastYears));

              showToast(`${closedYear} dönemi kapatıldı ve ${nextYear} yılına sene atlatıldı!`, "success");
          } catch (err: any) {
              console.error("Year close execution error:", err);
              showToast("Sene atlatma sırasında hata oluştu: " + err.message, "error");
              throw err;
          }
      }
  };

  const isStudentHafizlik = (studentName: string, studentUserObj?: any): boolean => {
      if (!studentName && !studentUserObj) return false;
      const norm = (s: any) => String(s || '').trim().toLowerCase();
      const targetName = norm(studentName || studentUserObj?.name || '');

      if (targetName && rahleOnlyStudents.some(r => norm(r) === targetName)) {
          return true;
      }
      if (targetName && Object.values(rahleClasses).some(stus => (stus || []).some(s => norm(s) === targetName))) {
          return true;
      }

      const matchedUser = users.find((u: any) =>
          (u.role === 'student' || u.role === 'öğrenci') &&
          (
              (targetName && norm(u.name) === targetName) ||
              (studentUserObj?.id && u.id === studentUserObj.id) ||
              (studentUserObj?.username && norm(u.username) === norm(studentUserObj.username))
          )
      );
      if (matchedUser?.isRahleOnly || studentUserObj?.isRahleOnly) {
          return true;
      }
      if (matchedUser && typeof matchedUser.isHafizlik === 'boolean') {
          return matchedUser.isHafizlik;
      }
      if (studentUserObj && typeof studentUserObj.isHafizlik === 'boolean') {
          return studentUserObj.isHafizlik;
      }
      return targetName ? hafizlikStudents.some(h => norm(h) === targetName) : false;
  };

  // Returns the regular school class (e.g. "5A", "6-A") if the student belongs to one (Arif/Alim/Pusula), or null
  const getStudentSchoolClass = (studentName: string): string | null => {
      if (!studentName) return null;
      const norm = (s: any) => String(s || '').trim().toLowerCase();
      const targetNorm = norm(studentName);
      for (const [cls, stus] of Object.entries(classes || {})) {
          if (Array.isArray(stus) && stus.some(s => norm(s) === targetNorm)) {
              return cls;
          }
      }
      return null;
  };

  // Returns true ONLY if the student was added from the Rahle module and does NOT belong to any other module (Arif/Alim/Pusula)
  const isStudentRahleOnly = (studentName: string, studentUserObj?: any): boolean => {
      if (!studentName && !studentUserObj) return false;
      const norm = (s: any) => String(s || '').trim().toLowerCase();
      const rawName = studentName || studentUserObj?.name || '';
      const targetName = norm(rawName);

      // If the student is in any regular school class (used by Arif, Alim, Pusula, Nakil Gidenler), they belong to other modules -> NOT Rahle-only!
      if (getStudentSchoolClass(rawName) !== null) {
          return false;
      }

      const matchedUser = users.find((u: any) =>
          (u.role === 'student' || u.role === 'öğrenci') &&
          (
              (targetName && norm(u.name) === targetName) ||
              (studentUserObj?.id && u.id === studentUserObj.id) ||
              (studentUserObj?.username && norm(u.username) === norm(studentUserObj.username))
          )
      );

      // Inspect authoritative user record from Firestore first, falling back to passed object
      const checkSources = [matchedUser, studentUserObj].filter(Boolean);
      for (const src of checkSources) {
          if (Array.isArray(src.allowedProjects) && src.allowedProjects.some((p: string) => p !== 'rahle')) {
              return false;
          }
      }

      if (matchedUser?.createdFrom) {
          return matchedUser.createdFrom === 'rahle';
      }
      if (matchedUser && typeof matchedUser.isRahleOnly === 'boolean') {
          return matchedUser.isRahleOnly;
      }

      if (targetName && rahleOnlyStudents.some(r => norm(r) === targetName)) {
          return true;
      }

      if (studentUserObj?.createdFrom) {
          return studentUserObj.createdFrom === 'rahle';
      }
      if (studentUserObj && typeof studentUserObj.isRahleOnly === 'boolean') {
          return studentUserObj.isRahleOnly;
      }

      // Legacy Rahle-added / orphaned students (no regular school class in `classes`, no explicit non-Rahle flag):
      // They are not active in any other module, so if they exist in Rahle records allow Rahle management/deletion.
      const effectiveUser = matchedUser || studentUserObj;
      const rahleClsKeysNorm = new Set(Object.keys(rahleClasses || {}).map(k => norm(k)));
      const userClsNorm = norm(effectiveUser?.classLevel);

      return Boolean(
          (targetName && Object.values(rahleClasses || {}).some(stus => Array.isArray(stus) && stus.some(s => norm(s) === targetName))) ||
          (targetName && (hafizlikStudents || []).some(h => norm(h) === targetName)) ||
          effectiveUser?.isHafizlik ||
          effectiveUser?.rahleClassLevel ||
          userClsNorm === 'hafızlık havuzu' ||
          (userClsNorm && rahleClsKeysNorm.has(userClsNorm))
      );
  };

  // Returns the assigned Rahle class for a student, or null if only in the pool
  const getStudentRahleClass = (studentName: string): string | null => {
      if (!studentName) return null;
      const norm = (s: any) => String(s || '').trim().toLowerCase();
      const targetNorm = norm(studentName);
      for (const [rCls, stus] of Object.entries(rahleClasses || {})) {
          if (Array.isArray(stus) && stus.some(s => norm(s) === targetNorm)) {
              return rCls;
          }
      }
      return null;
  };

  // Returns 'K' or 'E' for any student (explicitly stored or automatically inferred from Turkish first name)
  const getStudentGender = (studentName: string, studentUserObj?: any): 'K' | 'E' => {
      const explicitFromObj = parseStudentGenderToken(studentUserObj?.gender);
      if (explicitFromObj) return explicitFromObj;

      const rawName = String(studentName || studentUserObj?.name || '').trim();
      if (rawName) {
          const directMap = parseStudentGenderToken(studentGenders?.[rawName]);
          if (directMap) return directMap;

          const norm = (s: any) => String(s || '').trim().toLowerCase();
          const targetNorm = norm(rawName);
          for (const [k, v] of Object.entries(studentGenders || {})) {
              if (norm(k) === targetNorm) {
                  const parsed = parseStudentGenderToken(v);
                  if (parsed) return parsed;
              }
          }

          const matchedUser = users.find((u: any) =>
              (u.role === 'student' || u.role === 'öğrenci') &&
              (
                  norm(u.name) === targetNorm ||
                  (studentUserObj?.id && u.id === studentUserObj.id) ||
                  (studentUserObj?.username && norm(u.username) === norm(studentUserObj.username))
              )
          );
          const explicitFromUser = parseStudentGenderToken(matchedUser?.gender);
          if (explicitFromUser) return explicitFromUser;
      }

      return inferStudentGender(rawName);
  };

  // Returns 'Devam Eden', 'Sürekli Devamsız', or 'Kayıt Dondurdu' for any student (defaults to 'Devam Eden')
  const getStudentAttendanceStatus = (studentName: string, studentUserObj?: any): 'Devam Eden' | 'Sürekli Devamsız' | 'Kayıt Dondurdu' | 'Başka Okula Nakil' => {
      if (
          studentUserObj?.attendanceStatus === 'Sürekli Devamsız' ||
          studentUserObj?.attendanceStatus === 'Kayıt Dondurdu' ||
          studentUserObj?.attendanceStatus === 'Başka Okula Nakil' ||
          studentUserObj?.attendanceStatus === 'Devam Eden'
      ) {
          return studentUserObj.attendanceStatus;
      }

      const rawName = String(studentName || studentUserObj?.name || '').trim();
      if (rawName) {
          const directVal = studentAttendanceStatuses?.[rawName];
          if (directVal === 'Sürekli Devamsız' || directVal === 'Kayıt Dondurdu' || directVal === 'Başka Okula Nakil' || directVal === 'Devam Eden') {
              return directVal;
          }

          const norm = (s: any) => String(s || '')
              .replace(/İ/g, 'i')
              .replace(/I/g, 'i')
              .replace(/ı/g, 'i')
              .replace(/Ğ/g, 'g')
              .replace(/ğ/g, 'g')
              .replace(/Ü/g, 'u')
              .replace(/ü/g, 'u')
              .replace(/Ş/g, 's')
              .replace(/ş/g, 's')
              .replace(/Ö/g, 'o')
              .replace(/ö/g, 'o')
              .replace(/Ç/g, 'c')
              .replace(/ç/g, 'c')
              .toLowerCase()
              .trim();
          const stripNumberPrefix = (s: string) => {
              const m = s.match(/^(\d+)\s*[-–.]+\s*(.+)$/);
              return m ? m[2].trim() : s;
          };
          const targetNorm = norm(rawName);
          const targetPureNorm = norm(stripNumberPrefix(rawName));

          for (const [k, v] of Object.entries(studentAttendanceStatuses || {})) {
              const kNorm = norm(k);
              const kPureNorm = norm(stripNumberPrefix(k));
              if (kNorm === targetNorm || (targetPureNorm && kPureNorm === targetPureNorm)) {
                  if (v === 'Sürekli Devamsız' || v === 'Kayıt Dondurdu' || v === 'Başka Okula Nakil' || v === 'Devam Eden') {
                      return v;
                  }
              }
          }

          const matchedUser = users.find((u: any) =>
              (u.role === 'student' || u.role === 'öğrenci') &&
              (
                  norm(u.name) === targetNorm ||
                  (targetPureNorm && norm(stripNumberPrefix(String(u.name || ''))) === targetPureNorm) ||
                  (studentUserObj?.id && u.id === studentUserObj.id) ||
                  (studentUserObj?.username && norm(u.username) === norm(studentUserObj.username))
              )
          );
          if (
              matchedUser?.attendanceStatus === 'Sürekli Devamsız' ||
              matchedUser?.attendanceStatus === 'Kayıt Dondurdu' ||
              matchedUser?.attendanceStatus === 'Başka Okula Nakil' ||
              matchedUser?.attendanceStatus === 'Devam Eden'
          ) {
              return matchedUser.attendanceStatus;
          }
      }

      return 'Devam Eden';
  };

  // Returns 'K' if logged-in user is Kız Kur'an Kursu Öğreticisi / Yöneticisi (or female student), 'E' if Erkek Kur'an Kursu Öğreticisi / Yöneticisi (or male student), or null otherwise
  const getCurrentUserHafizlikGenderFilter = (userObj: any = currentUser): 'K' | 'E' | null => {
      if (!userObj) return null;
      const norm = (s: any) => String(s || '').trim().toLowerCase();
      const liveUser = users.find((u: any) =>
          (userObj.id && u.id === userObj.id) ||
          (userObj.username && norm(u.username) === norm(userObj.username))
      );
      const effectiveRole = String(liveUser?.role ?? userObj.role ?? '').trim().toLowerCase();
      if (effectiveRole === 'student' || effectiveRole === 'öğrenci') {
          return getStudentGender(liveUser?.name || userObj.name, liveUser || userObj);
      }

      const effectiveBranch = String(liveUser?.branch ?? userObj.branch ?? '').trim();
      const effectiveAdminSubRole = String(liveUser?.adminSubRole ?? userObj.adminSubRole ?? '').trim();
      const combined = `${effectiveBranch} ${effectiveAdminSubRole}`.toLocaleLowerCase('tr-TR');

      if (
          effectiveBranch === "Kız Kur'an Kursu Öğreticisi" ||
          effectiveAdminSubRole === "Kız Kur'an Kursu Yöneticisi" ||
          effectiveBranch === "Kız Kur'an Kursu Yöneticisi" ||
          combined.includes("kız kur'an kursu")
      ) {
          return 'K';
      }
      if (
          effectiveBranch === "Erkek Kur'an Kursu Öğreticisi" ||
          effectiveAdminSubRole === "Erkek Kur'an Kursu Yöneticisi" ||
          effectiveBranch === "Erkek Kur'an Kursu Yöneticisi" ||
          combined.includes("erkek kur'an kursu")
      ) {
          return 'E';
      }
      return null;
  };

  // Resolves the gender ('K' | 'E' | null) of a Rahle class from explicit metadata, class name, or assigned students
  const getRahleClassGender = (
      className: string,
      sourceRahleClasses: Record<string, string[]> = rahleClasses,
      sourceClassGenders: Record<string, 'K' | 'E'> = rahleClassGenders
  ): 'K' | 'E' | null => {
      if (!className || className === 'Hafızlık Havuzu') return null;

      const direct = parseStudentGenderToken(sourceClassGenders?.[className]);
      if (direct) return direct;

      const norm = (s: any) => String(s || '').trim().toLocaleLowerCase('tr-TR');
      const targetNorm = norm(className);
      for (const [k, v] of Object.entries(sourceClassGenders || {})) {
          if (norm(k) === targetNorm) {
              const parsed = parseStudentGenderToken(v);
              if (parsed) return parsed;
          }
      }

      if ((targetNorm.includes('kız') || targetNorm.includes('kiz')) && !targetNorm.includes('erkek')) {
          return 'K';
      }
      if (targetNorm.includes('erkek') && !targetNorm.includes('kız') && !targetNorm.includes('kiz')) {
          return 'E';
      }

      const stus = sourceRahleClasses?.[className];
      if (Array.isArray(stus) && stus.length > 0) {
          let kCount = 0;
          let eCount = 0;
          stus.forEach((stu) => {
              const g = getStudentGender(stu);
              if (g === 'K') kCount++;
              else if (g === 'E') eCount++;
          });
          if (kCount > eCount) return 'K';
          if (eCount > kCount) return 'E';
      }

      return null;
  };

  // Returns 'E' if logged-in user is Erkek Kur'an Kursu Yöneticisi, 'K' if Kız Kur'an Kursu Yöneticisi, or null otherwise
  const getKuranKursuAdminType = (userObj: any = currentUser): 'E' | 'K' | null => {
      if (!userObj) return null;
      const norm = (s: any) => String(s || '').trim().toLowerCase();
      const liveUser = users.find((u: any) =>
          (userObj.id && u.id === userObj.id) ||
          (userObj.username && norm(u.username) === norm(userObj.username))
      );
      const effectiveRole = String(liveUser?.role ?? userObj.role ?? '').trim().toLowerCase();
      const effectiveBranch = String(liveUser?.branch ?? userObj.branch ?? '').trim();
      const effectiveAdminSubRole = String(liveUser?.adminSubRole ?? userObj.adminSubRole ?? '').trim();
      const combined = `${effectiveBranch} ${effectiveAdminSubRole}`.toLocaleLowerCase('tr-TR');

      if (
          effectiveAdminSubRole === "Erkek Kur'an Kursu Yöneticisi" ||
          effectiveBranch === "Erkek Kur'an Kursu Yöneticisi" ||
          ((effectiveRole === 'admin' || effectiveRole === 'yönetici') && combined.includes("erkek kur'an kursu yöneticisi"))
      ) {
          return 'E';
      }
      if (
          effectiveAdminSubRole === "Kız Kur'an Kursu Yöneticisi" ||
          effectiveBranch === "Kız Kur'an Kursu Yöneticisi" ||
          ((effectiveRole === 'admin' || effectiveRole === 'yönetici') && combined.includes("kız kur'an kursu yöneticisi"))
      ) {
          return 'K';
      }
      return null;
  };

  // Returns the complete deduplicated pool of ALL Hafızlık students (filtered by gender if currentUser is a Kız/Erkek Kur'an Kursu Öğreticisi, Yöneticisi, or Student)
  const getAllHafizlikPoolStudents = (sourceSchoolClasses?: Record<string, string[]>): string[] => {
      const norm = (s: any) => String(s || '').trim().toLowerCase();
      const seen = new Set<string>();
      const pool: string[] = [];
      const genderFilter = getCurrentUserHafizlikGenderFilter();

      const addIfValid = (name: string) => {
          const trimmed = String(name || '').trim();
          if (!trimmed) return;
          const n = norm(trimmed);
          if (seen.has(n)) return;
          if (!isStudentHafizlik(trimmed)) return;
          if (genderFilter && getStudentGender(trimmed) !== genderFilter) return;
          seen.add(n);
          pool.push(trimmed);
      };

      // 1. From school classes (students marked as Hafızlık)
      Object.values(sourceSchoolClasses || classes || {}).forEach((stus: any) => {
          if (Array.isArray(stus)) {
              stus.forEach(s => addIfValid(s));
          }
      });

      // 2. From hafizlikStudents & rahleOnlyStudents arrays
      (hafizlikStudents || []).forEach(s => addIfValid(s));
      (rahleOnlyStudents || []).forEach(s => addIfValid(s));

      // 3. From rahleClasses
      Object.values(rahleClasses || {}).forEach((stus: any) => {
          if (Array.isArray(stus)) {
              stus.forEach(s => addIfValid(s));
          }
      });

      // 4. From users collection
      (users || []).forEach((u: any) => {
          if ((u.role === 'student' || u.role === 'öğrenci') && (u.isHafizlik || u.isRahleOnly) && u.name) {
              addIfValid(u.name);
          }
      });

      return pool;
  };

  // Returns Rahle-specific class structure: 'Hafızlık Havuzu' (all Hafızlık students) + Rahle-specific classes (filtered by gender)
  const getRahleFilteredClasses = (sourceClasses?: Record<string, string[]>) => {
      const pool = getAllHafizlikPoolStudents(sourceClasses);
      const norm = (s: any) => String(s || '').trim().toLowerCase();
      const poolSet = new Set(pool.map(s => norm(s)));
      const genderFilter = getCurrentUserHafizlikGenderFilter();

      const result: Record<string, string[]> = {
          'Hafızlık Havuzu': pool
      };

      Object.entries(rahleClasses || {}).forEach(([rCls, stus]) => {
          const clsGender = getRahleClassGender(rCls);
          if (genderFilter && clsGender && clsGender !== genderFilter) {
              return;
          }
          const targetGender = genderFilter || clsGender;
          const validList = (stus || []).filter((stuName: string) => {
              if (targetGender && getStudentGender(stuName) !== targetGender) return false;
              return poolSet.has(norm(stuName)) || isStudentHafizlik(stuName);
          });
          result[rCls] = validList;
      });

      return result;
  };

  (actions as any).isStudentHafizlik = isStudentHafizlik;
  (actions as any).isStudentRahleOnly = isStudentRahleOnly;
  (actions as any).getStudentSchoolClass = getStudentSchoolClass;
  (actions as any).getStudentRahleClass = getStudentRahleClass;
  (actions as any).getStudentGender = getStudentGender;
  (actions as any).getStudentAttendanceStatus = getStudentAttendanceStatus;
  (actions as any).getCurrentUserHafizlikGenderFilter = getCurrentUserHafizlikGenderFilter;
  (actions as any).getRahleClassGender = getRahleClassGender;
  (actions as any).getKuranKursuAdminType = getKuranKursuAdminType;
  (actions as any).getAllHafizlikPoolStudents = getAllHafizlikPoolStudents;
  (actions as any).getRahleFilteredClasses = getRahleFilteredClasses;

  useEffect(() => {
      if (!currentUser) return;
      const isStu = currentUser.role === 'student' || currentUser.role === 'öğrenci';
      if (isStu) {
          if (isStudentRahleOnly(currentUser.name, currentUser) && activeProject !== 'rahle') {
              setActiveProject('rahle');
              setActiveTab('dashboard');
          } else if (activeProject === 'rahle' && !isStudentHafizlik(currentUser.name, currentUser)) {
              setActiveProject('arif');
              setActiveTab('genelkultur');
          }
          return;
      }
      const isSchoolStaff =
          currentUser.role !== 'superadmin' &&
          currentUser.role !== 'provincial_admin' &&
          currentUser.role !== 'district_admin';
      const kkAdmin = getKuranKursuAdminType(currentUser);
      if (kkAdmin) {
          if (activeProject === 'arif' || activeProject === 'alim' || activeProject === 'veli') {
              setActiveProject('rahle');
              setActiveTab('dashboard');
              return;
          } else if (activeProject === 'pusula' && activeTab === 'admin') {
              setActiveTab('dashboard');
              return;
          }
      }
      if (isSchoolStaff && activeProject) {
          if (!canStaffAccessTab(activeProject, activeTab, userAccess, { isKuranKursuAdmin: Boolean(kkAdmin) })) {
              const fallbackTab = getFirstAllowedStaffTab(activeProject, userAccess);
              if (fallbackTab !== activeTab) {
                  setActiveTab(fallbackTab);
              }
              return;
          }
      }
      if (activeProject === 'pusula' && activeTab === 'sinav_analizi') {
          setActiveTab('dashboard');
          return;
      }
  }, [currentUser, users, hafizlikStudents, rahleOnlyStudents, activeProject, activeTab, userAccess]);

  const kuranKursuAdminType = getKuranKursuAdminType();
  const isKuranKursuAdmin = Boolean(kuranKursuAdminType);

  // Sync activeProject & activeTab to URL hash (#project/tab)
  useEffect(() => {
      if (typeof window === 'undefined' || publicSurveySuffix) return;
      const baseUrl = `${window.location.pathname}${window.location.search}`;
      const isSchoolMember =
          Boolean(currentUser) &&
          currentUser.role !== 'superadmin' &&
          currentUser.role !== 'provincial_admin' &&
          currentUser.role !== 'district_admin';

      if (!isSchoolMember) {
          hashSyncInitializedRef.current = false;
          if (parseAppHash(window.location.hash).project) {
              window.history.replaceState(null, '', baseUrl);
          }
          return;
      }

      const desiredHash = activeProject ? `#${activeProject}${activeTab ? `/${activeTab}` : ''}` : '';

      if (isSyncingFromHashRef.current) {
          isSyncingFromHashRef.current = false;
          if (window.location.hash !== desiredHash) {
              window.history.replaceState(null, '', `${baseUrl}${desiredHash}`);
          }
          hashSyncInitializedRef.current = true;
          return;
      }

      if (window.location.hash !== desiredHash) {
          if (!hashSyncInitializedRef.current) {
              window.history.replaceState(null, '', `${baseUrl}${desiredHash}`);
          } else {
              window.history.pushState(null, '', `${baseUrl}${desiredHash}`);
          }
      }
      hashSyncInitializedRef.current = true;
  }, [currentUser, activeProject, activeTab, publicSurveySuffix]);

  // Listen to browser Back/Forward (popstate) and manual hash edits (hashchange)
  useEffect(() => {
      if (typeof window === 'undefined' || publicSurveySuffix) return;
      const isSchoolMember =
          Boolean(currentUser) &&
          currentUser.role !== 'superadmin' &&
          currentUser.role !== 'provincial_admin' &&
          currentUser.role !== 'district_admin';
      if (!isSchoolMember) return;

      const handleHistoryNavigation = () => {
          const parsed = parseAppHash(window.location.hash);

          if (!parsed.project) {
              if (activeProject !== null) {
                  isSyncingFromHashRef.current = true;
                  setActiveProject(null);
              }
              return;
          }

          const matchedSchool = schools.find((s: any) => s.id === activeSchoolId);
          const isSpecEd = matchedSchool?.isSpecialEducation || false;
          const isStu = isStudentRoleValue(currentUser.role);
          const isRahleOnlyStu = isStu && isStudentRahleOnly(currentUser.name, currentUser);
          const baseProjs: string[] = isRahleOnlyStu
              ? ['rahle']
              : isSpecEd
              ? ['alim']
              : (matchedSchool?.activeProjects || ['arif', 'alim', 'pusula', 'rahle']);
          const allowedProjs = isKuranKursuAdmin ? ['pusula', 'rahle'] : baseProjs;
          const canSeeRahle = !isStu || isStudentHafizlik(currentUser.name, currentUser);

          const isProjectAllowed =
              allowedProjs.includes(parsed.project) &&
              (parsed.project !== 'rahle' || canSeeRahle);

          if (!isProjectAllowed) {
              const fallbackHash = activeProject ? `#${activeProject}${activeTab ? `/${activeTab}` : ''}` : '';
              window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${fallbackHash}`);
              return;
          }

          const defaultTabForProject = isStu
              ? parsed.project === 'alim'
                  ? 'hizliokuma'
                  : parsed.project === 'pusula' || parsed.project === 'rahle'
                  ? 'dashboard'
                  : 'homework'
              : getFirstAllowedStaffTab(parsed.project, userAccess);

          let targetTab = parsed.tab || (parsed.project === activeProject ? activeTab : defaultTabForProject);
          if (!isStu && !canStaffAccessTab(parsed.project, targetTab, userAccess, { isKuranKursuAdmin })) {
              targetTab = getFirstAllowedStaffTab(parsed.project, userAccess);
              window.history.replaceState(
                  null,
                  '',
                  `${window.location.pathname}${window.location.search}#${parsed.project}/${targetTab}`
              );
          }

          if (parsed.project !== activeProject || targetTab !== activeTab) {
              isSyncingFromHashRef.current = true;
              if (parsed.project !== activeProject) {
                  setActiveProject(parsed.project);
              }
              if (targetTab !== activeTab) {
                  setActiveTab(targetTab);
              }
          }
      };

      window.addEventListener('popstate', handleHistoryNavigation);
      window.addEventListener('hashchange', handleHistoryNavigation);
      return () => {
          window.removeEventListener('popstate', handleHistoryNavigation);
          window.removeEventListener('hashchange', handleHistoryNavigation);
      };
  }, [currentUser, activeSchoolId, schools, activeProject, activeTab, isKuranKursuAdmin, hafizlikStudents, rahleOnlyStudents, publicSurveySuffix, userAccess]);

  const state = {
      loginSchoolId, loginCategory, schools, loginUsername, loginPassword, loginError, appTheme, themeColors, appToast,
      platformLogo, platformAnnouncement, maintenanceMode,
      currentUser, schoolStats, superAdmins, superAdminTab, newSchoolName, newSa, saPasswordForm, tickets,
      activeSchoolId, supportView, selectedTicket, ticketForm, ticketReply,
      selectedStudent, selectedClass, categories, tasks, evaluations, evaluationSaveStatus, successDescriptions, remedialTasks, remedialProblems, uncompletedReasons,
      devCardConfig, devCardData, newActivity, schoolPortfolios, classPerformances,
      users, selectedTeacherForPerf, newTeacherActivity, teacherPerfConfig, teacherPerfData,
      behaviorConfig, arifModuleSettings, alimModuleSettings, pusulaModuleSettings, rahleContentSettings, branchPermissions, activeBehaviorCard, behaviorLog, getBehaviorScore,
      assignments, selectedReportAssignment, reportFilterClass, classes, classOrder, classAdvisors, schoolPrincipal, vicePrincipals, hafizlikStudents, rahleClasses, rahleClassOrder, rahleClassGenders, rahleOnlyStudents, studentGenders, studentAttendanceStatuses, homeworkTab, assignmentType, adminHomeworkForm, editAssignmentData, hwProgress,
      gkAssignments, gkProgress, gkTab, selectedGkReportAssignment, gkFilterClass,
      guidanceForms, guidanceFilterForm, guidanceFilterClass, guidanceFilterStatus, guidanceSearchQuery, guidanceTab, guidanceAssignments, guidanceFormConfigs,
      socialClubs, ideas, sinavDonutleri, activeSinavAnaliziIds,
      studentGuidanceForm, studentGuidanceAnswers,
      studentHomework, homeworkAnswers,
      badges, userBadges,
      profileForm,
      adminTab, newUser, editUser, excelFile, excelPreview,
      activeAcademicYear, pastAcademicYears, viewingAcademicYear, academicArchives,
      activeProject,
      kuranKursuAdminType,
      isKuranKursuAdmin,
      currentSchool: schools.find((s: any) => s.id === activeSchoolId),
      aiEnabled: (schools.find((s: any) => s.id === activeSchoolId)?.aiEnabled) !== false,
      allowDemoData: canSchoolUseDemoData(schools.find((s: any) => s.id === activeSchoolId)),
      studentVisibility: resolveStudentVisibility(schools.find((s: any) => s.id === activeSchoolId)),
      userAccess,
      isRefreshingStaticCache,
      isRefreshingSchoolStats
  };

  if (publicSurveySuffix) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 md:p-8 font-sans">
        <ConnectionStatusBanner />
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-blue-600 to-indigo-600"></div>
        {publicSurveyLoading ? (
          <div className="bg-white p-12 rounded-[32px] border border-gray-100 shadow-xl max-w-md w-full text-center space-y-4">
            <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto animate-duration-500"></div>
            <h3 className="text-lg font-black text-gray-800">Anket Yükleniyor</h3>
            <p className="text-xs text-gray-400 font-bold uppercase tracking-wider">MaarifMerkezi.Com - Maarif Asistanınız</p>
          </div>
        ) : publicSurveyError ? (
          <div className="bg-white p-10 rounded-[32px] border border-gray-100 shadow-xl max-w-md w-full text-center space-y-6 animate-in zoom-in-95 duration-200">
            <div className="w-14 h-14 bg-rose-50 text-rose-600 rounded-3xl flex items-center justify-center mx-auto text-2xl font-black">!</div>
            <div className="space-y-2">
              <h3 className="text-lg font-black text-gray-800 leading-tight">Anket Yüklenemedi</h3>
              <p className="text-xs font-semibold text-rose-600 bg-rose-50/50 p-4 rounded-2xl border border-rose-100/50 leading-relaxed">{publicSurveyError}</p>
            </div>
            <button 
              type="button" 
              onClick={() => { window.location.href = window.location.origin; }}
              className="w-full bg-slate-900 text-white font-bold py-3 px-6 rounded-xl hover:bg-slate-800 transition-all text-xs uppercase tracking-wider cursor-pointer"
            >
              Ana Sayfaya Dön
            </button>
          </div>
        ) : publicSubmitted ? (
          <div className="bg-white p-12 rounded-[32px] border border-gray-100 shadow-xl max-w-lg w-full text-center space-y-6 animate-in zoom-in-95 duration-200">
            <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-3xl flex items-center justify-center mx-auto text-3xl font-black">✓</div>
            <div className="space-y-2">
              <h3 className="text-xl font-black text-gray-800 leading-tight">Teşekkür Ederiz!</h3>
              <p className="text-xs font-semibold text-gray-500 leading-relaxed">
                Anket yanıtınız başarıyla kaydedilmiştir. Katılımınız ve değerli görüşleriniz bizim için çok kıymetlidir.
              </p>
            </div>
            <div className="border-t border-gray-100 pt-6">
              <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest">MaarifMerkezi.Com - Maarif Asistanınız</p>
            </div>
          </div>
        ) : publicSurveyData ? (
          <div className="bg-white p-8 md:p-12 rounded-[40px] border border-gray-100 shadow-2xl max-w-3xl w-full space-y-8 my-8 relative overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Branding Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-gray-100 pb-6 gap-4">
              <div>
                <span className="bg-indigo-50 text-indigo-700 font-black text-[10px] uppercase tracking-widest px-3 py-1.5 rounded-lg inline-block">KAMU BAĞLANTISI</span>
                <h1 className="text-xl font-black text-gray-900 mt-2.5 leading-tight">{publicSurveyData.schema.title}</h1>
                <p className="text-xs font-medium text-gray-400 leading-relaxed mt-2">{publicSurveyData.schema.desc}</p>
              </div>
              <div className="shrink-0 font-extrabold text-right hidden sm:block">
                <div className="text-slate-800 text-lg tracking-wider font-sans font-black">MAARİFMERKEZİ.COM</div>
                <div className="text-[9px] text-indigo-500 uppercase tracking-widest leading-none">Maarif Asistanı</div>
              </div>
            </div>

            {/* Questions list */}
            <div className="space-y-6">
              <h4 className="text-xs font-black text-slate-800 uppercase tracking-widest border-l-4 border-indigo-600 pl-3">DEĞERLENDİRME DEĞERLERİ</h4>
              
              <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2">
                {publicSurveyData.schema.questions.map((q: any, idx: number) => {
                  const key = `q_${idx}`;
                  const selectedVal = publicAnswers[key];
                  return (
                    <div key={idx} className="bg-slate-50/50 border border-slate-100 p-5 rounded-2xl space-y-3.5 shadow-sm hover:border-slate-200 transition-all">
                      <div className="space-y-1">
                        <span className="text-[9px] font-extrabold bg-indigo-50 text-indigo-700 uppercase tracking-widest px-2 py-0.5 rounded-sm inline-block">{q.category}</span>
                        <p className="text-xs font-semibold text-slate-800 leading-relaxed pr-2">
                          <span className="text-indigo-600 font-extrabold mr-1">{idx + 1}.</span> {q.text}
                        </p>
                      </div>

                      {/* Columns Choices */}
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
                        {publicSurveyData.schema.columns.map((col: string, colIdx: number) => {
                          const optionValue = col;
                          const isSelected = selectedVal === optionValue;
                          return (
                            <label 
                              key={colIdx}
                              className={`py-2 px-2.5 border rounded-xl text-[10px] font-bold text-center cursor-pointer transition-all select-none flex items-center justify-center min-h-[38px] leading-tight ${isSelected ? 'border-indigo-600 bg-indigo-600 text-white shadow-md shadow-indigo-100' : 'border-gray-200/80 bg-white text-gray-600 hover:border-indigo-350'}`}
                            >
                              <input 
                                type="radio"
                                name={key}
                                checked={isSelected}
                                onChange={() => setPublicAnswers(prev => ({ ...prev, [key]: optionValue }))}
                                className="hidden"
                              />
                              {col}
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

                {/* Open questions if exist */}
                {publicSurveyData.schema.openQuestions?.map((oq: string, oqIdx: number) => {
                  const key = `open_${oqIdx}`;
                  return (
                    <div key={oqIdx} className="bg-slate-50/50 border border-slate-100 p-5 rounded-2xl space-y-2.5 shadow-sm hover:border-slate-200 transition-all">
                      <span className="text-[9px] font-black text-rose-500 uppercase tracking-wider block">Giriş / Açık Uçlu Görüş</span>
                      <p className="text-xs font-bold text-slate-800 leading-relaxed">{oq}</p>
                      <textarea
                        rows={3}
                        placeholder="Lütfen görüşlerinizi buraya yazınız..."
                        value={publicAnswers[key] || ''}
                        onChange={e => setPublicAnswers(prev => ({ ...prev, [key]: e.target.value }))}
                        className="w-full bg-white border border-gray-200 py-3 px-4 rounded-xl text-xs font-semibold text-gray-700 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all shadow-sm"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Submission Button */}
            <div className="border-t border-gray-100 pt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                <span className="text-rose-500 font-extrabold mr-1">*</span> Tüm değerlendirmelerin girilmesi önem arz etmektedir.
              </span>
              <button 
                type="button"
                disabled={publicSubmitting}
                onClick={handlePublicSurveySubmit}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-8 rounded-xl shadow-lg shadow-indigo-200 transition-all select-none cursor-pointer text-xs uppercase"
              >
                {publicSubmitting ? 'Kaydediliyor...' : 'Anketi Gönder'}
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-white p-12 rounded-[32px] border border-gray-100 shadow-xl max-w-md w-full text-center space-y-4">
            <h3 className="text-lg font-black text-gray-800">Bağlantı Kuruluyor</h3>
          </div>
        )}
        {appToast.message && <Toast message={appToast.message} type={appToast.type} actionLabel={appToast.actionLabel} onAction={appToast.onAction} onClose={() => setAppToast({ message: null, type: 'info' })} />}
      </div>
    );
  }

  if (!currentUser) {
      return (
          <>
              <ConnectionStatusBanner />
              <Login state={state} actions={actions} />
              {appToast.message && <Toast message={appToast.message} type={appToast.type} actionLabel={appToast.actionLabel} onAction={appToast.onAction} onClose={() => setAppToast({ message: null, type: 'info' })} />}
          </>
      );
  }

  if (currentUser.role === 'superadmin') {
      return (
          <>
              <ConnectionStatusBanner />
              <ErrorBoundary resetKey="superadmin" moduleLabel="Süper Yönetici Paneli" schoolId="superadmin" userRole={currentUser?.role} onGoHome={logout}>
                  <Suspense fallback={<div className="min-h-screen bg-[#F8FAFC] p-4 md:p-8"><SkeletonLoader variant="panel" label="Yönetim paneli yükleniyor" /></div>}>
                      <SuperAdminPanel state={state} actions={actions} />
                  </Suspense>
              </ErrorBoundary>
              {appToast.message && <Toast message={appToast.message} type={appToast.type} actionLabel={appToast.actionLabel} onAction={appToast.onAction} onClose={() => setAppToast({ message: null, type: 'info' })} />}
              <ConfirmModal isOpen={confirmModal.isOpen} message={confirmModal.message} confirmText={confirmModal.confirmText} onConfirm={() => { if(confirmModal.onConfirm) confirmModal.onConfirm(); setConfirmModal({ isOpen: false, message: '', confirmText: undefined, onConfirm: null }); }} onCancel={() => setConfirmModal({ isOpen: false, message: '', confirmText: undefined, onConfirm: null })} />
              <PromptModal isOpen={promptModal.isOpen} message={promptModal.message} defaultValue={promptModal.defaultValue} onConfirm={(val: string) => { if(promptModal.onConfirm) promptModal.onConfirm(val); setPromptModal({ isOpen: false, message: '', defaultValue: '', onConfirm: null }); }} onCancel={() => setPromptModal({ isOpen: false, message: '', defaultValue: '', onConfirm: null })} />
          </>
      );
  }

  if (currentUser.role === 'provincial_admin' || currentUser.role === 'district_admin') {
      return (
          <>
              <ConnectionStatusBanner />
              <ErrorBoundary resetKey="regional" moduleLabel="İl / İlçe Rapor Paneli" schoolId={activeSchoolId} userRole={currentUser?.role} onGoHome={logout}>
                  <Suspense fallback={<div className="min-h-screen bg-[#F8FAFC] p-4 md:p-8"><SkeletonLoader variant="panel" label="Bölge paneli yükleniyor" /></div>}>
                      <RegionalDashboard state={state} actions={actions} />
                  </Suspense>
              </ErrorBoundary>
              {appToast.message && <Toast message={appToast.message} type={appToast.type} actionLabel={appToast.actionLabel} onAction={appToast.onAction} onClose={() => setAppToast({ message: null, type: 'info' })} />}
              <ConfirmModal isOpen={confirmModal.isOpen} message={confirmModal.message} confirmText={confirmModal.confirmText} onConfirm={() => confirmModal.onConfirm?.()} onCancel={() => setConfirmModal({ isOpen: false, message: '', confirmText: undefined, onConfirm: null })} />
              <PromptModal isOpen={promptModal.isOpen} message={promptModal.message} defaultValue={promptModal.defaultValue} onConfirm={(val: string) => promptModal.onConfirm?.(val)} onCancel={() => setPromptModal({ isOpen: false, message: '', defaultValue: '', onConfirm: null })} />
          </>
      );
  }

  if (isParentRole(currentUser.role)) {
      return (
          <>
              <ConnectionStatusBanner />
              <ErrorBoundary resetKey="parent_portal" moduleLabel="Veli Bilgi Paneli" schoolId={activeSchoolId} userRole={currentUser?.role} onGoHome={logout}>
                  <Suspense fallback={<div className="min-h-screen bg-[#F8FAFC] p-4 md:p-8"><SkeletonLoader variant="panel" label="Veli paneli yükleniyor" /></div>}>
                      <ParentPortalPanel state={state} actions={actions} />
                  </Suspense>
              </ErrorBoundary>
              {appToast.message && <Toast message={appToast.message} type={appToast.type} actionLabel={appToast.actionLabel} onAction={appToast.onAction} onClose={() => setAppToast({ message: null, type: 'info' })} />}
              <ConfirmModal isOpen={confirmModal.isOpen} message={confirmModal.message} confirmText={confirmModal.confirmText} onConfirm={() => confirmModal.onConfirm?.()} onCancel={() => setConfirmModal({ isOpen: false, message: '', confirmText: undefined, onConfirm: null })} />
              <PromptModal isOpen={promptModal.isOpen} message={promptModal.message} defaultValue={promptModal.defaultValue} onConfirm={(val: string) => promptModal.onConfirm?.(val)} onCancel={() => setPromptModal({ isOpen: false, message: '', defaultValue: '', onConfirm: null })} />
          </>
      );
  }

  const currentSchool = schools.find((s: any) => s.id === activeSchoolId);
  const isSpecialEducation = currentSchool?.isSpecialEducation || false;
  const isStudentUserGlobal = isStudentRoleValue(currentUser.role);
  const isAdminUserGlobal = isAdminRoleValue(currentUser.role);
  const isCurrentStudentRahleOnly = isStudentUserGlobal && isStudentRahleOnly(currentUser.name, currentUser);
  const baseSchoolProjects: string[] = isCurrentStudentRahleOnly
      ? ['rahle']
      : (isSpecialEducation ? ['alim'] : (currentSchool?.activeProjects || ['arif', 'alim', 'pusula', 'rahle']));
  const schoolProjects = isKuranKursuAdmin
      ? ['pusula', 'rahle']
      : baseSchoolProjects;
  const canCurrentStudentSeeRahle = !isStudentUserGlobal || isStudentHafizlik(currentUser.name, currentUser);

  if (!activeProject && currentUser.role !== 'superadmin' && currentUser.role !== 'provincial_admin' && currentUser.role !== 'district_admin') {
      const isArifActive = schoolProjects.includes('arif') && !isKuranKursuAdmin;
      const isAlimActive = schoolProjects.includes('alim') && !isKuranKursuAdmin;
      const isPusulaActive = schoolProjects.includes('pusula');
      const isRahleActive = schoolProjects.includes('rahle') && canCurrentStudentSeeRahle;
      const isVeliActive = (schoolProjects.includes('veli') || schoolProjects.includes('arif')) && !isKuranKursuAdmin && !isSpecialEducation;
      const isStudentUser = isStudentUserGlobal;

      return (
          <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
              <ConnectionStatusBanner />
              <div className="max-w-6xl w-full space-y-12 animate-in fade-in zoom-in-95 duration-500">
                  <div className="text-center space-y-2">
                      {currentUser.originalRole && (
                          <div className="flex justify-center mb-3">
                              <button
                                  type="button"
                                  onClick={() => {
                                      setCurrentUser({
                                          ...currentUser,
                                          role: currentUser.originalRole,
                                          name: currentUser.originalName || currentUser.name,
                                          originalRole: undefined,
                                          originalSchoolId: undefined,
                                          originalName: undefined,
                                      });
                                      setActiveSchoolId(currentUser.originalSchoolId ?? null);
                                      setActiveProject(null);
                                  }}
                                  className="px-4 py-2 bg-slate-900 text-white rounded-xl font-semibold text-xs hover:bg-slate-800 transition-colors cursor-pointer"
                              >
                                  {currentUser.originalRole === 'superadmin' ? '← Süper Yöneticiye Dön' : '← İl / İlçe Rapor Paneline Dön'}
                              </button>
                          </div>
                      )}
                      <h1 className="text-3xl font-black text-gray-900">Proje Seçimi</h1>
                      <p className="text-gray-500 font-semibold">
                          {currentSchool?.name ? `${currentSchool.name} · ` : ''}Lütfen işlem yapmak istediğiniz projeyi seçin.
                      </p>
                  </div>
                  {isStudentUser && (
                      <StudentTodayStrip
                          currentUser={currentUser}
                          assignments={assignments}
                          hwProgress={hwProgress}
                          classes={classes}
                          guidanceAssignments={guidanceAssignments}
                          guidanceForms={guidanceForms}
                          schoolProjects={schoolProjects}
                          isSpecialEducation={isSpecialEducation}
                          onNavigate={(proj, tab) => {
                              setActiveProject(proj as any);
                              setActiveTab(tab);
                          }}
                      />
                  )}
                  <div className={`grid grid-cols-1 sm:grid-cols-2 ${isKuranKursuAdmin ? 'lg:grid-cols-2 max-w-3xl mx-auto' : canCurrentStudentSeeRahle ? 'lg:grid-cols-5' : 'lg:grid-cols-4'} gap-6`}>
                      {/* Arif */}
                      {!isKuranKursuAdmin && (
                          <div
                              onClick={isArifActive ? () => { setActiveProject('arif'); setActiveTab(isStudentUser ? 'genelkultur' : getFirstAllowedStaffTab('arif', userAccess)); } : undefined}
                              aria-disabled={!isArifActive}
                              className={`bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-xl shadow-blue-900/5 transition-all duration-300 flex flex-col items-center justify-center gap-6 text-center ${
                                  isArifActive
                                      ? 'hover:shadow-2xl hover:border-blue-500 cursor-pointer group'
                                      : 'opacity-35 cursor-not-allowed select-none'
                              }`}
                          >
                              <div className={`w-28 h-28 bg-blue-600 text-white rounded-[2rem] flex items-center justify-center transition-all duration-300 shadow-lg shadow-blue-600/30 ${isArifActive ? 'group-hover:scale-110 group-hover:-translate-y-2' : ''}`}>
                                  <BookOpen size={48} />
                              </div>
                              <div>
                                  <div className="text-4xl font-black text-blue-900 mb-2">Arif</div>
                                  <div className="text-xs font-bold text-gray-400 uppercase tracking-widest">MAARİFMERKEZİ.COM</div>
                                  <div className="text-[11px] font-bold text-blue-600 mt-1">Değerler Eğitimi Sistemi</div>
                              </div>
                          </div>
                      )}

                      {/* Alim */}
                      {!isKuranKursuAdmin && (
                          <div
                              onClick={isAlimActive ? () => { setActiveProject('alim'); setActiveTab(isStudentUser ? 'kelimelik' : getFirstAllowedStaffTab('alim', userAccess)); } : undefined}
                              aria-disabled={!isAlimActive}
                              className={`bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-xl shadow-emerald-900/5 transition-all duration-300 flex flex-col items-center justify-center gap-6 text-center ${
                                  isAlimActive
                                      ? 'hover:shadow-2xl hover:border-emerald-500 cursor-pointer group'
                                      : 'opacity-35 cursor-not-allowed select-none'
                              }`}
                          >
                              <div className={`w-28 h-28 bg-emerald-600 text-white rounded-[2rem] flex items-center justify-center transition-all duration-300 shadow-lg shadow-emerald-600/30 ${isAlimActive ? 'group-hover:scale-110 group-hover:-translate-y-2' : ''}`}>
                                  <School size={48} />
                              </div>
                              <div>
                                  <div className="text-4xl font-black text-emerald-900 mb-2">Alim</div>
                                  <div className="text-xs font-bold text-gray-400 uppercase tracking-widest">MAARİFMERKEZİ.COM</div>
                                  <div className="text-[11px] font-bold text-emerald-600 mt-1">Eğitim &amp; Gelişim Sistemi</div>
                              </div>
                          </div>
                      )}

                      {/* Pusula */}
                      <div
                          onClick={isPusulaActive ? () => { setActiveProject('pusula'); setActiveTab(isStudentUser ? 'dashboard' : getFirstAllowedStaffTab('pusula', userAccess)); } : undefined}
                          aria-disabled={!isPusulaActive}
                          className={`bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-xl shadow-purple-900/5 transition-all duration-300 flex flex-col items-center justify-center gap-6 text-center ${
                              isPusulaActive
                                  ? 'hover:shadow-2xl hover:border-purple-500 cursor-pointer group'
                                  : 'opacity-35 cursor-not-allowed select-none'
                          }`}
                      >
                          <div className={`w-28 h-28 bg-purple-600 text-white rounded-[2rem] flex items-center justify-center transition-all duration-300 shadow-lg shadow-purple-600/30 ${isPusulaActive ? 'group-hover:scale-110 group-hover:-translate-y-2' : ''}`}>
                              <Compass size={48} />
                          </div>
                          <div>
                              <div className="text-4xl font-black text-purple-900 mb-2">Pusula</div>
                              <div className="text-xs font-bold text-gray-400 uppercase tracking-widest">MAARİFMERKEZİ.COM</div>
                              <div className="text-[11px] font-bold text-purple-600 mt-1">Öğrenci Koçluk Sistemi</div>
                          </div>
                      </div>

                      {/* Rahle - Only shown to Hafızlık students (and teachers/admins) */}
                      {canCurrentStudentSeeRahle && (
                          <div
                              onClick={isRahleActive ? () => { setActiveProject('rahle'); setActiveTab('dashboard'); } : undefined}
                              aria-disabled={!isRahleActive}
                              className={`bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-xl shadow-amber-900/5 transition-all duration-300 flex flex-col items-center justify-center gap-6 text-center ${
                                  isRahleActive
                                      ? 'hover:shadow-2xl hover:border-amber-500 cursor-pointer group'
                                      : 'opacity-35 cursor-not-allowed select-none'
                              }`}
                          >
                              <div className={`w-28 h-28 bg-amber-600 text-white rounded-[2rem] flex items-center justify-center transition-all duration-300 shadow-lg shadow-amber-600/30 ${isRahleActive ? 'group-hover:scale-110 group-hover:-translate-y-2' : ''}`}>
                                  <RahleIcon size={48} className="text-white" />
                              </div>
                              <div>
                                  <div className="text-4xl font-black text-amber-900 mb-2">Rahle</div>
                                  <div className="text-xs font-bold text-gray-400 uppercase tracking-widest">MAARİFMERKEZİ.COM</div>
                                  <div className="text-[11px] font-bold text-amber-600 mt-1">Hafızlık Takip Sistemi</div>
                              </div>
                          </div>
                      )}

                      {/* Veli - Yaşam Becerileri & Veli İş Birliği */}
                      {!isKuranKursuAdmin && !isSpecialEducation && (
                          <div
                              onClick={isVeliActive ? () => { setActiveProject('veli'); setActiveTab('yasam_becerileri'); } : undefined}
                              aria-disabled={!isVeliActive}
                              className={`bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-xl shadow-rose-900/5 transition-all duration-300 flex flex-col items-center justify-center gap-6 text-center ${
                                  isVeliActive
                                      ? 'hover:shadow-2xl hover:border-rose-500 cursor-pointer group'
                                      : 'opacity-35 cursor-not-allowed select-none'
                              }`}
                          >
                              <div className={`w-28 h-28 bg-rose-600 text-white rounded-[2rem] flex items-center justify-center transition-all duration-300 shadow-lg shadow-rose-600/30 ${isVeliActive ? 'group-hover:scale-110 group-hover:-translate-y-2' : ''}`}>
                                  <HeartHandshake size={48} />
                              </div>
                              <div>
                                  <div className="text-4xl font-black text-rose-900 mb-2">Veli</div>
                                  <div className="text-xs font-bold text-gray-400 uppercase tracking-widest">MAARİFMERKEZİ.COM</div>
                                  <div className="text-[11px] font-bold text-rose-600 mt-1">Yaşam Becerileri &amp; Veli İş Birliği</div>
                              </div>
                          </div>
                      )}
                  </div>
              </div>
          </div>
      );
  }

  const renderContent = () => {
      if (activeProject === 'veli') {
          const isStudent = currentUser.role === 'student' || currentUser.role === 'öğrenci';
          return (
              <VeliRouter
                  state={state}
                  actions={actions}
                  currentUser={currentUser}
                  activeTab={activeTab}
                  isStudent={isStudent}
                  userAccess={userAccess}
                  setActiveTab={setActiveTab}
              />
          );
      }

      if (activeProject === 'rahle') {
          return (
              <RahleRouter
                  state={state}
                  actions={actions}
                  currentUser={currentUser}
                  activeTab={activeTab}
                  canCurrentStudentSeeRahle={canCurrentStudentSeeRahle}
                  setActiveTab={setActiveTab}
                  viewingAcademicYear={viewingAcademicYear}
                  activeAcademicYear={activeAcademicYear}
                  academicArchives={academicArchives}
                  classes={classes}
                  activeSchoolId={activeSchoolId}
                  selectedClass={selectedClass}
                  selectedStudent={selectedStudent}
                  setSelectedClass={setSelectedClass}
                  setSelectedStudent={setSelectedStudent}
                  getCurrentUserHafizlikGenderFilter={getCurrentUserHafizlikGenderFilter}
                  getRahleFilteredClasses={getRahleFilteredClasses}
                  isStudentHafizlik={isStudentHafizlik}
                  getStudentGender={getStudentGender}
                  onStudentThemeChange={setStudentRahleTheme}
                  userAccess={userAccess}
              />
          );
      }

      if (activeProject === 'pusula') {
          return (
              <PusulaRouter
                  state={state}
                  actions={actions}
                  currentUser={currentUser}
                  activeTab={activeTab}
                  userAccess={userAccess}
                  isKuranKursuAdmin={isKuranKursuAdmin}
                  setActiveTab={setActiveTab}
                  navigateTab={navigateTab}
                  viewingAcademicYear={viewingAcademicYear}
                  activeAcademicYear={activeAcademicYear}
                  academicArchives={academicArchives}
                  classes={classes}
                  activeSchoolId={activeSchoolId}
                  selectedClass={selectedClass}
                  selectedStudent={selectedStudent}
                  setSelectedClass={setSelectedClass}
                  setSelectedStudent={setSelectedStudent}
                  getCurrentUserHafizlikGenderFilter={getCurrentUserHafizlikGenderFilter}
                  getRahleFilteredClasses={getRahleFilteredClasses}
                  isStudentHafizlik={isStudentHafizlik}
                  getStudentGender={getStudentGender}
              />
          );
      }

      const isStudent = currentUser.role === 'student' || currentUser.role === 'öğrenci';

      if (activeProject === 'alim') {
          return (
              <AlimRouter
                  state={state}
                  actions={actions}
                  currentUser={currentUser}
                  activeTab={activeTab}
                  isStudent={isStudent}
                  isAdminUserGlobal={isAdminUserGlobal}
                  userAccess={userAccess}
                  setActiveTab={setActiveTab}
              />
          );
      }

      return (
          <ArifRouter
              state={state}
              actions={actions}
              currentUser={currentUser}
              activeTab={activeTab}
              isStudent={isStudent}
              userAccess={userAccess}
              setActiveTab={setActiveTab}
              viewingAcademicYear={viewingAcademicYear}
              activeAcademicYear={activeAcademicYear}
              academicArchives={academicArchives}
              classes={classes}
              activeSchoolId={activeSchoolId}
              selectedClass={selectedClass}
          />
      );
  };

  const projectSelectionClasses =
      activeProject === 'alim'
          ? 'selection:bg-emerald-100 selection:text-emerald-900'
          : activeProject === 'pusula'
          ? 'selection:bg-purple-100 selection:text-purple-900'
          : activeProject === 'rahle'
          ? 'selection:bg-amber-100 selection:text-amber-900'
          : activeProject === 'veli'
          ? 'selection:bg-rose-100 selection:text-rose-900'
          : 'selection:bg-blue-100 selection:text-blue-900';

  const activeProjectMeta =
      activeProject === 'alim'
          ? {
                name: 'ALİM',
                stripe: 'bg-emerald-500',
                badge: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
                dot: 'text-emerald-400',
            }
          : activeProject === 'pusula'
          ? {
                name: 'PUSULA',
                stripe: 'bg-purple-500',
                badge: 'bg-purple-50 text-purple-700 border-purple-200/80',
                dot: 'text-purple-400',
            }
          : activeProject === 'rahle'
          ? {
                name: 'RAHLE',
                stripe: 'bg-amber-500',
                badge: 'bg-amber-50 text-amber-800 border-amber-200/80',
                dot: 'text-amber-400',
            }
          : activeProject === 'veli'
          ? {
                name: 'VELİ',
                stripe: 'bg-rose-500',
                badge: 'bg-rose-50 text-rose-700 border-rose-200/80',
                dot: 'text-rose-400',
            }
          : {
                name: 'ARİF',
                stripe: 'bg-blue-500',
                badge: 'bg-blue-50 text-blue-700 border-blue-200/80',
                dot: 'text-blue-400',
            };

  const activeTabLabelMap: Record<string, string> = {
      eval: 'Değerlendirme',
      okul_gelisim: 'Okul Gelişim',
      veri_giris: 'Veri Giriş Bölümü',
      talebe_profili: 'Talebe Profili',
      yasam_becerileri: 'Yaşam Becerileri',
      devcard: 'Gelişim Kartı',
      behavior: 'Davranış Notu',
      guidance: 'Rehberlik',
      socialclubs: 'Kulüpler/Gruplar',
      sinav_analizi: 'Sınav Analizi',
      sinav_donutleri: 'Yazılı Sınav Dönütleri',
      portfolio: 'Portfolyo',
      dijitaldefter: 'Dijital Defter',
      kelimelik: 'Kelimelik',
      mit: 'MİT',
      genelkultur: 'Genel Kültür',
      homework: isStudentUserGlobal ? 'Ödevlerim' : 'Ödev',
      makale: 'Makale Okulu',
      edebiyat: 'Edebiyat Köşesi',
      hizliokuma: 'Hızlı Okuma',
      bep: 'BEP Modülü',
      teacherperf: 'Öğretmen Performans',
      dashboard: activeProject === 'rahle' ? 'Genel Durum & Karne' : 'Genel Durum & Özet',
      resources: 'Konu & Kaynak Takibi',
      exams: 'Deneme Analizi & Netler',
      plan: 'Haftalık Çalışma Planı',
      notes: 'Koçluk Seansları & Notlar',
      monthly: 'Ders Takip',
      daily: 'Günlük Ders Girişi',
      matrix: 'HETS Çizelgesi',
      prep: 'Yüzünden Okuma & Hazırlık',
      suredua: 'Sure / Dua Takibi',
      deneme: 'Yüzünden Okuma & Hazırlık • Deneme Cüzü',
      history: 'Ders Takip • Dönüş & Hatim Geçmişi',
      hadis: 'Hadis Köşesi',
      diniquiz: 'Dini Genel Kültür Yarışması',
      arapca: 'Arapça Kelime & Cümleler',
      hafiztakip: 'Hafız Takip Modülü',
      ligler: 'Aylık Ligler',
      rahle_admin: 'Rahle Yönetici Bölümü',
      kuranplatform: "Kur'an Öğrenme Platformu",
      idea: 'Fikirlerim',
      support: 'Destek Talepleri',
      profile: 'Profilim',
      admin: 'Yönetim Paneli',
  };
  const currentTabBreadcrumb = activeTabLabelMap[activeTab] || 'Genel Bakış';
  const activeStudentRahleTheme = isStudentUserGlobal && activeProject === 'rahle' ? studentRahleTheme : null;

  return (
      <div className={`min-h-screen bg-[#F8FAFC] font-inter text-gray-800 flex flex-col ${projectSelectionClasses}`} style={{ '--theme-color': activeStudentRahleTheme ? activeStudentRahleTheme.themeColorHex : activeProject === 'pusula' ? '#9333ea' : activeProject === 'rahle' ? '#d97706' : activeProject === 'alim' ? '#059669' : activeProject === 'veli' ? '#e11d48' : themeColors[appTheme]?.[600] || '#2563eb', '--theme-bg': activeStudentRahleTheme ? activeStudentRahleTheme.themeBgHex : activeProject === 'pusula' ? '#faf5ff' : activeProject === 'rahle' ? '#fffbeb' : activeProject === 'alim' ? '#ecfdf5' : activeProject === 'veli' ? '#fff1f2' : themeColors[appTheme]?.[50] || '#eff6ff' } as React.CSSProperties}>
          <ConnectionStatusBanner />
          {/* Header */}
          <header className="bg-white border-b border-gray-200 sticky top-0 z-50 shadow-sm print:hidden">
              {activeProject && (
                  <div className={`h-[3px] w-full ${activeStudentRahleTheme ? activeStudentRahleTheme.stripeClass : activeProjectMeta.stripe}`} aria-hidden="true" />
              )}
              <div className="px-6 py-4">
              <DBPatches activeSchoolId={activeSchoolId} />
              <div className="max-w-[1600px] mx-auto flex items-center justify-between gap-4">
                  {/* Left: School Info */}
                  <div className="flex items-center gap-4 min-w-0">
                      {(() => {
                          const currentLogo = platformLogo || localStorage.getItem('maarif_platform_logo') || schools.find(s => s.id === activeSchoolId)?.logoUrl || '/logo.png';
                          return (
                              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-sm shrink-0 overflow-hidden ${currentLogo ? 'bg-white p-1.5 border border-gray-100' : ''}`} style={!currentLogo ? { backgroundColor: 'var(--theme-color)' } : {}}>
                                  {currentLogo ? (
                                      <img src={currentLogo} alt="Logo" className="w-full h-full object-contain" />
                                  ) : (
                                      <School className="text-white" size={24} />
                                  )}
                              </div>
                          );
                      })()}
                      <div className="flex flex-col min-w-0">
                          <div className="flex items-center gap-2.5 flex-wrap">
                              <h1 className={`font-black text-xl leading-none tracking-tight ${activeProject === 'alim' ? 'text-emerald-900' : activeProject === 'pusula' ? 'text-purple-900' : activeProject === 'rahle' ? 'text-amber-900' : activeProject === 'veli' ? 'text-rose-900' : 'text-blue-900'}`}>
                                  {schools.find(s => s.id === activeSchoolId)?.name || 'Kurum Adı'}
                              </h1>
                              {activeProject && (
                                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border text-[11px] font-bold whitespace-nowrap ${activeProjectMeta.badge}`}>
                                      <span className="font-extrabold tracking-wide">{activeProjectMeta.name}</span>
                                      <span className={activeProjectMeta.dot} aria-hidden="true">·</span>
                                      <span className="font-semibold truncate max-w-[180px] sm:max-w-[240px]">{currentTabBreadcrumb}</span>
                                  </span>
                              )}
                          </div>
                          {!isStudentUserGlobal && (
                            <>
                              <div className="flex items-center gap-2 mt-1">
                                  <span 
                                      onClick={isAdminUserGlobal ? () => actions.handleSloganChange() : undefined}
                                      className={`text-[13px] font-bold text-orange-600 ${isAdminUserGlobal ? 'cursor-pointer hover:underline' : ''}`}
                                      title={isAdminUserGlobal ? 'Sloganı güncellemek için tıklayın' : undefined}
                                  >
                                      {schools.find(s => s.id === activeSchoolId)?.slogan || (activeProject === 'alim' ? 'Gönül İlim Hikmet Ocağı' : activeProject === 'pusula' ? 'Öğrenci Koçluk ve Takip Sistemi' : activeProject === 'rahle' ? 'Hafızlık Takip ve Ezber Yönetim Sistemi' : activeProject === 'veli' ? 'Yaşam Becerileri & Veli İş Birliği Sistemi' : 'Değerler Eğitimi Sistemi')}
                                  </span>
                              </div>
                              <p className={`text-[10px] font-bold uppercase tracking-widest mt-0.5 ${activeProject === 'alim' ? 'text-emerald-600' : activeProject === 'pusula' ? 'text-purple-600' : activeProject === 'rahle' ? 'text-amber-700' : activeProject === 'veli' ? 'text-rose-600' : 'text-gray-400'}`}>
                                  {activeProject === 'alim' ? 'ALİM - MAARİFMERKEZİ.COM' : activeProject === 'pusula' ? 'PUSULA - MAARİFMERKEZİ.COM' : activeProject === 'rahle' ? 'RAHLE - MAARİFMERKEZİ.COM' : activeProject === 'veli' ? 'VELİ - MAARİFMERKEZİ.COM' : 'ARİF - MAARİFMERKEZİ.COM'}
                              </p>
                            </>
                          )}
                      </div>
                  </div>

                  {/* Middle: Selectors */}
                  {!isStudentUserGlobal && (() => {
                      const rawDisplayClasses = viewingAcademicYear && viewingAcademicYear !== activeAcademicYear && academicArchives[viewingAcademicYear]?.classes
                          ? academicArchives[viewingAcademicYear].classes
                          : classes;
                      const activeOnlyClasses: Record<string, any> = {};
                      Object.entries(rawDisplayClasses || {}).forEach(([clsKey, stuList]) => {
                          if (!isTransferArchiveClassName(clsKey)) {
                              activeOnlyClasses[clsKey] = stuList;
                          }
                      });
                      const baseDisplayClasses = (activeProject === 'rahle' || (activeProject === 'pusula' && (isKuranKursuAdmin || getCurrentUserHafizlikGenderFilter())))
                          ? getRahleFilteredClasses(activeOnlyClasses)
                          : activeOnlyClasses;
                      const shouldScopeHeaderToAdvisorClasses =
                          activeProject === 'arif' &&
                          userAccess.isClassAdvisor &&
                          !userAccess.isAdmin &&
                          (activeTab === 'portfolio' || (activeTab === 'guidance' && !userAccess.isGuidanceCounselor));
                      const displayClasses = shouldScopeHeaderToAdvisorClasses
                          ? filterClassesMapToAdvisorScope(baseDisplayClasses, userAccess.advisorClasses)
                          : baseDisplayClasses;
                      const effectiveSelectedClass = selectedClass && displayClasses[selectedClass] ? selectedClass : '';
                      const effectiveSelectedStudent = selectedStudent && effectiveSelectedClass && (displayClasses[effectiveSelectedClass] || []).includes(selectedStudent)
                          ? selectedStudent
                          : '';

                      const normalizeSearchStr = (s: string) =>
                          (s || '')
                              .toLocaleLowerCase('tr-TR')
                              .replace(/ğ/g, 'g')
                              .replace(/ü/g, 'u')
                              .replace(/ş/g, 's')
                              .replace(/ı/g, 'i')
                              .replace(/i̇/g, 'i')
                              .replace(/ö/g, 'o')
                              .replace(/ç/g, 'c')
                              .trim();

                      const allDisplayStudents: Array<{ student: string; className: string }> = [];
                      Object.entries(displayClasses || {}).forEach(([clsKey, studentArr]: [string, any]) => {
                          if (Array.isArray(studentArr)) {
                              studentArr.forEach((stu: string) => {
                                  allDisplayStudents.push({ student: stu, className: clsKey });
                              });
                          }
                      });

                      const searchQ = headerStudentSearch.trim();
                      const normQ = normalizeSearchStr(searchQ);
                      const lowerQ = searchQ.toLocaleLowerCase('tr-TR');
                      const headerSearchResults = searchQ
                          ? allDisplayStudents.filter((item) => {
                                const matchName =
                                    item.student.toLocaleLowerCase('tr-TR').includes(lowerQ) ||
                                    normalizeSearchStr(item.student).includes(normQ);
                                const cleanCls = item.className.replace('_', '');
                                const matchCls =
                                    cleanCls.toLocaleLowerCase('tr-TR').includes(lowerQ) ||
                                    normalizeSearchStr(cleanCls).includes(normQ);
                                return matchName || matchCls;
                            })
                          : [];

                      const accentIconColor =
                          activeProject === 'alim'
                              ? 'text-emerald-500'
                              : activeProject === 'pusula'
                              ? 'text-purple-500'
                              : activeProject === 'rahle'
                              ? 'text-amber-500'
                              : activeProject === 'veli'
                              ? 'text-rose-500'
                              : 'text-blue-500';

                      const accentFocusBorder =
                          activeProject === 'alim'
                              ? 'focus:border-emerald-400 focus:ring-emerald-500/10'
                              : activeProject === 'pusula'
                              ? 'focus:border-purple-400 focus:ring-purple-500/10'
                              : activeProject === 'rahle'
                              ? 'focus:border-amber-400 focus:ring-amber-500/10'
                              : activeProject === 'veli'
                              ? 'focus:border-rose-400 focus:ring-rose-500/10'
                              : 'focus:border-blue-400 focus:ring-blue-500/10';

                      const accentBadgeClass =
                          activeProject === 'alim'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : activeProject === 'pusula'
                              ? 'bg-purple-50 text-purple-700 border-purple-200'
                              : activeProject === 'rahle'
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : activeProject === 'veli'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-blue-50 text-blue-700 border-blue-200';

                      return (
                      <div className="flex items-start gap-3 flex-wrap">
                          {/* Academic Year Selector */}
                          <div className="relative">
                              <select 
                                  value={viewingAcademicYear || activeAcademicYear} 
                                  onChange={(e) => actions.handleSetViewingAcademicYear(e.target.value)} 
                                  className={`appearance-none py-2.5 pl-3.5 pr-8 rounded-xl text-xs font-black outline-none transition-all shadow-sm cursor-pointer ${
                                      viewingAcademicYear !== activeAcademicYear 
                                          ? 'bg-amber-500 text-white border-transparent' 
                                          : 'bg-blue-50/80 border border-blue-200/80 text-blue-900 focus:bg-white focus:border-blue-500'
                                  }`}
                                  title="Eğitim-Öğretim Yılı / Arşiv Seçici"
                                  aria-label="Eğitim-Öğretim Yılı veya arşiv seçimi"
                              >
                                  <option value={activeAcademicYear}>🎓 {activeAcademicYear} (Aktif)</option>
                                  {pastAcademicYears.map(yr => (
                                      <option key={yr} value={yr}>📁 {yr} (Arşiv)</option>
                                  ))}
                              </select>
                              <ChevronRight className={`absolute right-2.5 top-3 pointer-events-none rotate-90 ${viewingAcademicYear !== activeAcademicYear ? 'text-white' : 'text-blue-500'}`} size={14} aria-hidden="true"/>
                          </div>
                          <button
                              type="button"
                              onClick={() => actions.refreshStaticCache?.()}
                              disabled={isRefreshingStaticCache}
                              title="Okul ayarları, müfredat ve arşiv önbelleğini yenile"
                              aria-label="Okul ayarları, müfredat ve arşiv önbelleğini yenile"
                              className="p-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-500 hover:text-blue-600 transition-colors shadow-sm cursor-pointer disabled:opacity-50"
                          >
                              <RefreshCw size={14} className={isRefreshingStaticCache ? 'animate-spin' : ''} aria-hidden="true" />
                          </button>

                          <div className="relative">
                              <select 
                                  value={effectiveSelectedClass} 
                                  onChange={(e) => {
                                      const newCls = e.target.value;
                                      guardUnsavedNavigation(() => {
                                          setSelectedClass(newCls || null);
                                          if (newCls && displayClasses[newCls]?.length > 0) {
                                              setSelectedStudent(displayClasses[newCls][0]);
                                          } else {
                                              setSelectedStudent(null);
                                          }
                                      });
                                  }}
                                  aria-label="Sınıf seçimi"
                                  className="appearance-none bg-gray-50 border border-gray-200 py-2.5 pl-4 pr-10 rounded-xl text-sm font-bold text-gray-700 outline-none focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10 cursor-pointer transition-all shadow-sm min-w-[120px]"
                              >
                                  <option value="">Sınıf Seç</option>
                                  {Object.keys(displayClasses).map(k => (
                                      <option key={k} value={k}>{k.replace('_', '')}</option>
                                  ))}
                              </select>
                              <ChevronRight className="absolute right-3 top-3 text-gray-400 pointer-events-none rotate-90" size={16} aria-hidden="true"/>
                          </div>

                          {/* Student Selector + Student Search Input Underneath */}
                          <div className="flex flex-col gap-2 min-w-[250px] sm:min-w-[280px]">
                              <div className="relative w-full">
                                  <select 
                                      value={effectiveSelectedStudent} 
                                      onChange={(e) => {
                                          const nextStudent = e.target.value || null;
                                          if (nextStudent === selectedStudent) return;
                                          guardUnsavedNavigation(() => setSelectedStudent(nextStudent));
                                      }} 
                                      disabled={!effectiveSelectedClass}
                                      aria-label="Öğrenci seçimi"
                                      className="w-full appearance-none bg-gray-50 border border-gray-200 py-2.5 pl-4 pr-10 rounded-xl text-sm font-bold text-gray-700 outline-none focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10 cursor-pointer transition-all shadow-sm disabled:opacity-50"
                                  >
                                      <option value="">Öğrenci Seç</option>
                                      {effectiveSelectedClass && displayClasses[effectiveSelectedClass]?.map((student: string) => (
                                          <option key={student} value={student}>{student}</option>
                                      ))}
                                  </select>
                                  <ChevronRight className="absolute right-3 top-3 text-gray-400 pointer-events-none rotate-90" size={16} aria-hidden="true"/>
                              </div>

                              {/* Hızlı Öğrenci Arama Kutusu */}
                              {(() => {
                                  void recentStudentsVersion;
                                  const recentDisplayStudents = getRecentStudents(activeSchoolId, displayClasses);
                                  const visibleSearchItems = searchQ.length > 0
                                      ? headerSearchResults.slice(0, 20)
                                      : recentDisplayStudents.map((r) => ({ student: r.student, className: r.className }));
                                  const safeActiveIndex = visibleSearchItems.length > 0
                                      ? Math.min(headerSearchActiveIndex, visibleSearchItems.length - 1)
                                      : 0;
                                  const showDropdown = isHeaderStudentSearchOpen && (searchQ.length > 0 || visibleSearchItems.length > 0);

                                  const accentActiveRowClass =
                                      activeProject === 'alim'
                                          ? 'bg-emerald-50/90 text-emerald-950'
                                          : activeProject === 'pusula'
                                          ? 'bg-purple-50/90 text-purple-950'
                                          : activeProject === 'rahle'
                                          ? 'bg-amber-50/90 text-amber-950'
                                          : activeProject === 'veli'
                                          ? 'bg-rose-50/90 text-rose-950'
                                          : 'bg-blue-50/90 text-blue-950';

                                  const selectSearchStudent = (item: { student: string; className: string }) => {
                                      const applySelection = () => {
                                          setSelectedClass(item.className);
                                          setSelectedStudent(item.student);
                                          setHeaderStudentSearch('');
                                          setIsHeaderStudentSearchOpen(false);
                                          setHeaderSearchActiveIndex(0);
                                          headerSearchInputRef.current?.blur();
                                      };
                                      if (item.student === selectedStudent && item.className === selectedClass) {
                                          applySelection();
                                          return;
                                      }
                                      guardUnsavedNavigation(applySelection);
                                  };

                                  return (
                                  <div className="relative w-full">
                                      <Search size={16} className={`absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${accentIconColor}`} />
                                      <input
                                          ref={headerSearchInputRef}
                                          type="text"
                                          value={headerStudentSearch}
                                          onFocus={() => {
                                              setIsHeaderStudentSearchOpen(true);
                                              setHeaderSearchActiveIndex(0);
                                          }}
                                          onBlur={() => setTimeout(() => setIsHeaderStudentSearchOpen(false), 180)}
                                          onChange={(e) => {
                                              setHeaderStudentSearch(e.target.value);
                                              setIsHeaderStudentSearchOpen(true);
                                              setHeaderSearchActiveIndex(0);
                                          }}
                                          onKeyDown={(e) => {
                                              if (e.key === 'Escape') {
                                                  e.preventDefault();
                                                  setIsHeaderStudentSearchOpen(false);
                                                  headerSearchInputRef.current?.blur();
                                                  return;
                                              }
                                              if (e.key === 'ArrowDown') {
                                                  e.preventDefault();
                                                  if (!isHeaderStudentSearchOpen) {
                                                      setIsHeaderStudentSearchOpen(true);
                                                      setHeaderSearchActiveIndex(0);
                                                  } else if (visibleSearchItems.length > 0) {
                                                      setHeaderSearchActiveIndex((prev) => (prev + 1) % visibleSearchItems.length);
                                                  }
                                                  return;
                                              }
                                              if (e.key === 'ArrowUp') {
                                                  e.preventDefault();
                                                  if (!isHeaderStudentSearchOpen) {
                                                      setIsHeaderStudentSearchOpen(true);
                                                      setHeaderSearchActiveIndex(Math.max(0, visibleSearchItems.length - 1));
                                                  } else if (visibleSearchItems.length > 0) {
                                                      setHeaderSearchActiveIndex((prev) => (prev - 1 + visibleSearchItems.length) % visibleSearchItems.length);
                                                  }
                                                  return;
                                              }
                                              if (e.key === 'Enter' && visibleSearchItems.length > 0) {
                                                  e.preventDefault();
                                                  const chosen = visibleSearchItems[safeActiveIndex] || visibleSearchItems[0];
                                                  if (chosen) selectSearchStudent(chosen);
                                              }
                                          }}
                                          placeholder="Öğrenci adı veya numarası ara..."
                                          aria-label="Hızlı öğrenci arama (Ctrl+K veya /)"
                                          className={`w-full bg-gray-50 hover:bg-white focus:bg-white border border-gray-200 py-2.5 pl-10 pr-16 rounded-xl text-sm font-bold text-gray-700 placeholder:text-gray-400 placeholder:font-semibold outline-none focus:ring-4 transition-all shadow-sm ${accentFocusBorder}`}
                                      />
                                      {headerStudentSearch ? (
                                          <button
                                              type="button"
                                              onClick={() => {
                                                  setHeaderStudentSearch('');
                                                  setHeaderSearchActiveIndex(0);
                                                  headerSearchInputRef.current?.focus();
                                              }}
                                              aria-label="Aramayı temizle"
                                              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs font-black cursor-pointer"
                                          >
                                              ✕
                                          </button>
                                      ) : (
                                          <kbd className="hidden lg:inline-flex items-center gap-0.5 absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded-md bg-white border border-gray-200 text-[10px] font-bold text-gray-400 pointer-events-none select-none shadow-2xs">
                                              Ctrl+K
                                          </kbd>
                                      )}

                                      {showDropdown && (
                                          <div
                                              ref={headerSearchListRef}
                                              role="listbox"
                                              className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-gray-200 rounded-2xl shadow-xl z-50 max-h-72 overflow-y-auto divide-y divide-gray-50"
                                          >
                                              {searchQ.length === 0 && (
                                                  <div className="px-3.5 py-2 bg-gray-50/80 flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-gray-400">
                                                      <span className="inline-flex items-center gap-1.5">
                                                          <Clock size={11} /> Son Çalıştığım Öğrenciler
                                                      </span>
                                                      <span>↑↓ Seç • Enter</span>
                                                  </div>
                                              )}
                                              {searchQ.length > 0 && visibleSearchItems.length === 0 ? (
                                                  <div className="p-3 text-center text-xs font-semibold text-gray-400">
                                                      "{headerStudentSearch}" ile eşleşen öğrenci bulunamadı.
                                                  </div>
                                              ) : (
                                                  visibleSearchItems.map((item, idx) => {
                                                      const isCurrent =
                                                          item.student === effectiveSelectedStudent &&
                                                          item.className === effectiveSelectedClass;
                                                      const isHighlighted = idx === safeActiveIndex;
                                                      return (
                                                          <button
                                                              key={`${item.className}_${item.student}`}
                                                              type="button"
                                                              role="option"
                                                              aria-selected={isHighlighted}
                                                              data-search-index={idx}
                                                              onMouseEnter={() => setHeaderSearchActiveIndex(idx)}
                                                              onMouseDown={(e) => {
                                                                  e.preventDefault();
                                                                  selectSearchStudent(item);
                                                              }}
                                                              className={`w-full text-left px-3.5 py-2 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                                                  isHighlighted
                                                                      ? `${accentActiveRowClass} font-black`
                                                                      : isCurrent
                                                                      ? 'bg-gray-50 font-black text-gray-900'
                                                                      : 'text-gray-700 font-bold hover:bg-gray-50'
                                                              }`}
                                                          >
                                                              <span className="truncate text-xs">{item.student}</span>
                                                              <span className="flex items-center gap-1.5 shrink-0">
                                                                  {isHighlighted && (
                                                                      <span className="hidden sm:inline text-[10px] font-bold text-gray-400">↵</span>
                                                                  )}
                                                                  <span className={`text-[10px] font-black px-2 py-0.5 rounded-md border ${accentBadgeClass}`}>
                                                                      {item.className.replace('_', '')}
                                                                  </span>
                                                              </span>
                                                          </button>
                                                      );
                                                  })
                                              )}
                                          </div>
                                      )}
                                  </div>
                                  );
                              })()}
                          </div>
                      </div>
                      );
                  })()}

                  {/* Right: User Info */}
                  <div className="flex items-center gap-4 pl-4 border-l border-gray-100">
                      <div className="flex items-center gap-1 bg-gray-100/80 p-1 rounded-xl">
                          {!isKuranKursuAdmin && (
                              <>
                                  <button
                                      type="button"
                                      disabled={!schoolProjects.includes('arif')}
                                      onClick={schoolProjects.includes('arif') ? () => {
                                          guardUnsavedNavigation(() => {
                                              setActiveProject('arif');
                                              setActiveTab(isStudentUserGlobal ? 'genelkultur' : getFirstAllowedStaffTab('arif', userAccess));
                                          });
                                      } : undefined}
                                      className={`px-3 py-1.5 rounded-lg font-black text-xs transition-all ${
                                          !schoolProjects.includes('arif')
                                              ? 'opacity-35 cursor-not-allowed text-gray-400 select-none'
                                              : activeProject === 'arif'
                                                  ? 'bg-blue-600 text-white shadow-xs cursor-pointer'
                                                  : 'text-gray-600 hover:text-gray-900 cursor-pointer'
                                      }`}
                                  >
                                      ARİF
                                  </button>
                                  <button
                                      type="button"
                                      disabled={!schoolProjects.includes('alim')}
                                      onClick={schoolProjects.includes('alim') ? () => {
                                          guardUnsavedNavigation(() => {
                                              setActiveProject('alim');
                                              setActiveTab(isStudentUserGlobal ? 'kelimelik' : getFirstAllowedStaffTab('alim', userAccess));
                                          });
                                      } : undefined}
                                      className={`px-3 py-1.5 rounded-lg font-black text-xs transition-all ${
                                          !schoolProjects.includes('alim')
                                              ? 'opacity-35 cursor-not-allowed text-gray-400 select-none'
                                              : activeProject === 'alim'
                                                  ? 'bg-emerald-600 text-white shadow-xs cursor-pointer'
                                                  : 'text-gray-600 hover:text-gray-900 cursor-pointer'
                                      }`}
                                  >
                                      ALİM
                                  </button>
                              </>
                          )}
                          <button
                              type="button"
                              disabled={!schoolProjects.includes('pusula')}
                              onClick={schoolProjects.includes('pusula') ? () => {
                                  guardUnsavedNavigation(() => {
                                      setActiveProject('pusula');
                                      setActiveTab(isStudentUserGlobal ? 'dashboard' : getFirstAllowedStaffTab('pusula', userAccess));
                                  });
                              } : undefined}
                              className={`px-3 py-1.5 rounded-lg font-black text-xs transition-all ${
                                  !schoolProjects.includes('pusula')
                                      ? 'opacity-35 cursor-not-allowed text-gray-400 select-none'
                                      : activeProject === 'pusula'
                                          ? 'bg-purple-600 text-white shadow-xs cursor-pointer'
                                          : 'text-gray-600 hover:text-gray-900 cursor-pointer'
                              }`}
                          >
                              PUSULA
                          </button>
                          {canCurrentStudentSeeRahle && (
                              <button
                                  type="button"
                                  disabled={!schoolProjects.includes('rahle')}
                                  onClick={schoolProjects.includes('rahle') ? () => {
                                      guardUnsavedNavigation(() => {
                                          setActiveProject('rahle');
                                          setActiveTab('dashboard');
                                          if (!isStudentUserGlobal && selectedStudent && !isStudentHafizlik(selectedStudent)) {
                                              setSelectedStudent(null);
                                          }
                                      });
                                  } : undefined}
                                  className={`px-3 py-1.5 rounded-lg font-black text-xs transition-all ${
                                      !schoolProjects.includes('rahle')
                                          ? 'opacity-35 cursor-not-allowed text-gray-400 select-none'
                                          : activeProject === 'rahle'
                                              ? 'bg-amber-600 text-white shadow-xs cursor-pointer'
                                              : 'text-gray-600 hover:text-gray-900 cursor-pointer'
                                  }`}
                              >
                                  RAHLE
                              </button>
                          )}
                          {!isKuranKursuAdmin && !isSpecialEducation && (() => {
                              const veliEnabled = schoolProjects.includes('veli') || schoolProjects.includes('arif');
                              return (
                                  <button
                                      type="button"
                                      disabled={!veliEnabled}
                                      onClick={veliEnabled ? () => {
                                          guardUnsavedNavigation(() => {
                                              setActiveProject('veli');
                                              setActiveTab(isStudentUserGlobal ? 'yasam_becerileri' : getFirstAllowedStaffTab('veli', userAccess));
                                          });
                                      } : undefined}
                                      className={`px-3 py-1.5 rounded-lg font-black text-xs transition-all ${
                                          !veliEnabled
                                              ? 'opacity-35 cursor-not-allowed text-gray-400 select-none'
                                              : activeProject === 'veli'
                                                  ? 'bg-rose-600 text-white shadow-xs cursor-pointer'
                                                  : 'text-gray-600 hover:text-gray-900 cursor-pointer'
                                      }`}
                                  >
                                      VELİ
                                  </button>
                              );
                          })()}
                      </div>
                      {currentUser.originalRole && (
                          <button onClick={() => {
                              setCurrentUser({
                                  ...currentUser,
                                  role: currentUser.originalRole,
                                  name: currentUser.originalName || currentUser.name,
                                  originalRole: undefined,
                                  originalSchoolId: undefined,
                                  originalName: undefined,
                              });
                              setActiveSchoolId(currentUser.originalSchoolId ?? null);
                              setActiveProject(null);
                          }} className="px-4 py-2 bg-purple-100 text-purple-700 rounded-xl font-bold text-xs hover:bg-purple-200 transition-colors cursor-pointer">
                              {currentUser.originalRole === 'superadmin' ? 'Süper Yöneticiye Dön' : 'Rapor Paneline Dön'}
                          </button>
                      )}
                      <div className="text-right hidden sm:block">
                          <div className="font-black text-sm text-gray-900 leading-tight">{currentUser.name || currentUser.username}</div>
                          <div className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                              {isAdminUserGlobal
                                  ? 'YÖNETİCİ'
                                  : (currentUser.role === 'teacher' || currentUser.role === 'öğretmen')
                                  ? userAccess.isClassAdvisor
                                      ? `ÖĞRETMEN · ŞUBE REHBERİ (${userAccess.advisorClassLabels.join(', ')})`
                                      : 'ÖĞRETMEN'
                                  : 'ÖĞRENCİ'}
                          </div>
                      </div>
                      {!isStudentUserGlobal && (
                          <StaffNotificationsPopover
                              activeSchoolId={activeSchoolId}
                              tickets={tickets}
                              assignments={assignments}
                              hwProgress={hwProgress}
                              guidanceForms={guidanceForms}
                              schoolProjects={schoolProjects}
                              isKuranKursuAdmin={isKuranKursuAdmin}
                              onNavigateSupport={() => {
                                  guardUnsavedNavigation(() => {
                                      setActiveTab('support');
                                  });
                              }}
                              onNavigateHomework={() => {
                                  guardUnsavedNavigation(() => {
                                      if (activeProject !== 'alim') setActiveProject('alim');
                                      setActiveTab('homework');
                                      const hasCompleted = Object.values(hwProgress || {}).some((p: any) => Boolean(p?.completed));
                                      setHomeworkTab(hasCompleted ? 'reports' : 'new');
                                  });
                              }}
                              onNavigateGuidance={() => {
                                  if (!canStaffAccessTab('arif', 'guidance', userAccess)) {
                                      showToast('Rehberlik modülüne yalnızca Şube Rehber Öğretmenleri, Rehber Öğretmenler ve Yöneticiler erişebilir.', 'info');
                                      return;
                                  }
                                  guardUnsavedNavigation(() => {
                                      if (activeProject !== 'arif') setActiveProject('arif');
                                      setActiveTab('guidance');
                                      setGuidanceTab('responses');
                                  });
                              }}
                          />
                      )}
                      <button type="button" onClick={actions.logout} aria-label="Çıkış Yap" className="w-10 h-10 flex items-center justify-center rounded-full bg-gray-50 text-gray-400 hover:text-red-600 hover:bg-red-50 border border-gray-200 transition-all cursor-pointer" title="Çıkış Yap">
                          <LogOut size={18} aria-hidden="true" />
                      </button>
                  </div>
              </div>
              </div>
          </header>

          {/* Archive Mode Warning Banner */}
          {viewingAcademicYear && viewingAcademicYear !== activeAcademicYear && (
              <div className="bg-gradient-to-r from-amber-500 to-orange-500 text-white px-6 py-2.5 flex items-center justify-between text-xs font-bold shadow-md print:hidden animate-in slide-in-from-top-2">
                  <div className="flex items-center gap-2.5">
                      <Archive size={16} className="shrink-0" />
                      <span>
                          <strong>ARŞİV GÖRÜNTÜLEME MODU (SALT OKUNUR):</strong> {viewingAcademicYear} eğitim-öğretim yılı arşiv kayıtları incelenmektedir.
                      </span>
                  </div>
                  <button 
                      type="button" 
                      onClick={() => actions.handleSetViewingAcademicYear(activeAcademicYear)}
                      className="bg-white text-amber-900 px-3.5 py-1.5 rounded-xl text-xs font-black hover:bg-amber-50 transition-all cursor-pointer shadow-sm shrink-0"
                  >
                      Güncel Döneme Dön ({activeAcademicYear})
                  </button>
              </div>
          )}

          {/* Navigation Tabs */}
          <div className="relative bg-white border-b border-gray-200 shrink-0 print:hidden">
              {navScrollState.canLeft && (
                  <div className="absolute left-0 top-0 bottom-0 z-20 flex items-center pl-1.5 pr-6 bg-gradient-to-r from-white via-white/95 to-transparent pointer-events-none">
                      <button
                          type="button"
                          onClick={() => navScrollRef.current?.scrollBy({ left: -240, behavior: 'smooth' })}
                          aria-label="Sekmeleri sola kaydır"
                          className="pointer-events-auto w-7 h-7 rounded-full bg-white border border-gray-200 shadow-sm flex items-center justify-center text-gray-500 hover:text-gray-900 hover:border-gray-300 transition-all cursor-pointer"
                      >
                          <ChevronLeft size={16} />
                      </button>
                  </div>
              )}
              <nav ref={navScrollRef} className="px-6 overflow-x-auto scrollbar-hide">
                  <div className={`max-w-[1600px] mx-auto flex items-center gap-8 w-full ${isStudentUserGlobal ? 'justify-center' : ''}`}>
                  {!isStudentUserGlobal ? (
                    <>
                      {activeProject === 'veli' ? (
                          <GroupedProjectNav
                              storageKey={`maarif_pinned_tabs_${currentUser?.id || currentUser?.username || 'anon'}_veli_staff`}
                              activeTab={activeTab}
                              onSelectTab={navigateTab}
                              accent="rose"
                              maxPrimaryTabs={8}
                              tabs={[
                                  ...(canStaffAccessTab('veli', 'yasam_becerileri', userAccess) ? [{ id: 'yasam_becerileri', label: 'Yaşam Becerileri', icon: <HeartHandshake size={18} /> }] : []),
                                  {
                                      id: 'support',
                                      label: 'Destek Talepleri',
                                      icon: <MessageSquare size={18} />,
                                      badgeCount: (tickets || []).filter((t: any) => t.schoolId === activeSchoolId && t.status === 'answered').length,
                                  },
                                  { id: 'profile', label: 'Profilim', icon: <User size={18} /> },
                              ]}
                              trailingSlot={
                                  (currentUser.role === 'admin' || currentUser.role === 'yönetici') ? (
                                      <button
                                          type="button"
                                          onClick={() => navigateTab('admin')}
                                          className={`flex items-center gap-2.5 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 border-red-500 cursor-pointer shrink-0 ${
                                              activeTab === 'admin'
                                                  ? 'text-red-600'
                                                  : 'text-gray-400 hover:text-gray-800'
                                          }`}
                                      >
                                          <Settings size={18} className={activeTab === 'admin' ? 'text-red-600' : 'text-gray-400'} aria-hidden="true" /> Yönetim Paneli
                                      </button>
                                  ) : undefined
                              }
                          />
                      ) : activeProject === 'rahle' ? (
                          <GroupedProjectNav
                              storageKey={`maarif_pinned_tabs_${currentUser?.id || currentUser?.username || 'anon'}_rahle_staff`}
                              activeTab={activeTab}
                              onSelectTab={navigateTab}
                              accent="amber"
                              maxPrimaryTabs={8}
                              tabs={[
                                  ...(canStaffAccessTab('rahle', 'dashboard', userAccess) ? [{ id: 'dashboard', label: 'Genel Durum & Karne', icon: <LayoutDashboard size={18} /> }] : []),
                                  ...(canStaffAccessTab('rahle', 'monthly', userAccess) ? [{ id: 'monthly', label: 'Ders Takip', icon: <CalendarDays size={18} />, isActive: activeTab === 'monthly' || activeTab === 'daily' || activeTab === 'matrix' || activeTab === 'history' }] : []),
                                  ...(canStaffAccessTab('rahle', 'prep', userAccess) ? [{ id: 'prep', label: 'Yüzünden Okuma & Hazırlık', icon: <Timer size={18} />, isActive: activeTab === 'prep' || activeTab === 'deneme' }] : []),
                                  ...(canStaffAccessTab('rahle', 'hafiztakip', userAccess) ? [{ id: 'hafiztakip', label: 'Hafız Takip', icon: <GraduationCap size={18} /> }] : []),
                                  ...(canStaffAccessTab('rahle', 'ligler', userAccess) ? [{ id: 'ligler', label: 'Aylık Ligler', icon: <Crown size={18} /> }] : []),
                                  ...(canStaffAccessTab('rahle', 'suredua', userAccess) ? [{ id: 'suredua', label: 'Sure / Dua', icon: <BookOpen size={18} />, secondary: true }] : []),
                                  ...(canStaffAccessTab('rahle', 'hadis', userAccess) ? [{ id: 'hadis', label: 'Hadis Köşesi', icon: <ScrollText size={18} />, secondary: true }] : []),
                                  ...(canStaffAccessTab('rahle', 'diniquiz', userAccess) ? [{ id: 'diniquiz', label: 'Dini Genel Kültür', icon: <Trophy size={18} />, secondary: true }] : []),
                                  ...(canStaffAccessTab('rahle', 'arapca', userAccess) ? [{ id: 'arapca', label: 'Arapça Kelime & Cümleler', icon: <Languages size={18} />, secondary: true }] : []),
                                  ...(canStaffAccessTab('rahle', 'rahle_admin', userAccess) ? [{ id: 'rahle_admin', label: 'Rahle Yönetici', icon: <Settings size={18} />, activeBorderClass: 'border-teal-600 text-teal-700', activeIconClass: 'text-teal-600', secondary: true }] : []),
                                  { id: 'profile', label: 'Profilim', icon: <User size={18} />, secondary: true },
                              ]}
                              trailingSlot={
                                  (currentUser.role === 'admin' || currentUser.role === 'yönetici') ? (
                                      <button
                                          type="button"
                                          onClick={() => navigateTab('admin')}
                                          className={`flex items-center gap-2.5 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 border-red-500 cursor-pointer shrink-0 ${
                                              activeTab === 'admin'
                                                  ? 'text-red-600'
                                                  : 'text-gray-400 hover:text-gray-800'
                                          }`}
                                      >
                                          <Settings size={18} className={activeTab === 'admin' ? 'text-red-600' : 'text-gray-400'} aria-hidden="true" /> Yönetim Paneli
                                      </button>
                                  ) : undefined
                              }
                          />
                      ) : activeProject === 'pusula' ? (
                          <div className="flex items-center justify-between w-full gap-8">
                              <div className="flex items-center gap-8">
                                  {canStaffAccessTab('pusula', 'dashboard', userAccess) && (
                                      <button onClick={() => navigateTab('dashboard')} className={`flex items-center gap-2.5 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 cursor-pointer ${activeTab === 'dashboard' ? 'border-purple-600 text-purple-700' : 'border-transparent text-gray-400 hover:text-gray-800 hover:border-gray-300'}`}>
                                          <LayoutDashboard size={18} className={activeTab === 'dashboard' ? 'text-purple-600' : 'text-gray-400'}/> Genel Durum &amp; Özet
                                      </button>
                                  )}
                                  {canStaffAccessTab('pusula', 'resources', userAccess) && (
                                      <button onClick={() => navigateTab('resources')} className={`flex items-center gap-2.5 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 cursor-pointer ${activeTab === 'resources' ? 'border-purple-600 text-purple-700' : 'border-transparent text-gray-400 hover:text-gray-800 hover:border-gray-300'}`}>
                                          <BookOpen size={18} className={activeTab === 'resources' ? 'text-purple-600' : 'text-gray-400'}/> Konu &amp; Kaynak Takibi
                                      </button>
                                  )}
                                  {canStaffAccessTab('pusula', 'exams', userAccess) && (
                                      <button onClick={() => navigateTab('exams')} className={`flex items-center gap-2.5 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 cursor-pointer ${activeTab === 'exams' ? 'border-purple-600 text-purple-700' : 'border-transparent text-gray-400 hover:text-gray-800 hover:border-gray-300'}`}>
                                          <Award size={18} className={activeTab === 'exams' ? 'text-purple-600' : 'text-gray-400'}/> Deneme Analizi &amp; Netler
                                      </button>
                                  )}
                                  {canStaffAccessTab('pusula', 'plan', userAccess) && (
                                      <button onClick={() => navigateTab('plan')} className={`flex items-center gap-2.5 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 cursor-pointer ${activeTab === 'plan' ? 'border-purple-600 text-purple-700' : 'border-transparent text-gray-400 hover:text-gray-800 hover:border-gray-300'}`}>
                                          <Calendar size={18} className={activeTab === 'plan' ? 'text-purple-600' : 'text-gray-400'}/> Haftalık Çalışma Planı
                                      </button>
                                  )}
                                  {canStaffAccessTab('pusula', 'notes', userAccess) && (
                                      <button onClick={() => navigateTab('notes')} className={`flex items-center gap-2.5 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 cursor-pointer ${activeTab === 'notes' ? 'border-purple-600 text-purple-700' : 'border-transparent text-gray-400 hover:text-gray-800 hover:border-gray-300'}`}>
                                          <FileText size={18} className={activeTab === 'notes' ? 'text-purple-600' : 'text-gray-400'}/> Koçluk Seansları &amp; Notlar
                                      </button>
                                  )}
                                  <button onClick={() => navigateTab('profile')} className={`flex items-center gap-2.5 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 cursor-pointer ${activeTab === 'profile' ? 'border-purple-600 text-purple-700' : 'border-transparent text-gray-400 hover:text-gray-800 hover:border-gray-300'}`}>
                                      <User size={18} className={activeTab === 'profile' ? 'text-purple-600' : 'text-gray-400'}/> Profilim
                                  </button>
                              </div>
                              {isAdminUserGlobal && !isKuranKursuAdmin && (
                                  <button
                                      onClick={() => navigateTab('admin')}
                                      className={`ml-auto flex items-center gap-2.5 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 border-red-500 cursor-pointer shrink-0 ${
                                          activeTab === 'admin'
                                              ? 'text-red-600'
                                              : 'text-gray-400 hover:text-gray-800'
                                      }`}
                                  >
                                      <Settings size={18} className={activeTab === 'admin' ? 'text-red-600' : 'text-gray-400'} /> Yönetim Paneli
                                  </button>
                              )}
                          </div>
                      ) : activeProject === 'alim' ? (
                          isSpecialEducation ? (
                              <div className="flex items-center justify-between w-full gap-8">
                                  <div className="flex items-center gap-8">
                                      {canStaffAccessTab('alim', 'bep', userAccess) && (
                                          <button onClick={() => navigateTab('bep')} className={`flex items-center gap-2.5 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 cursor-pointer ${activeTab === 'bep' ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-gray-400 hover:text-gray-800 hover:border-gray-300'}`}>
                                              <Activity size={18} className={activeTab === 'bep' ? 'text-emerald-600' : 'text-gray-400'}/> Bep Modülü
                                          </button>
                                      )}
                                      {isAdminUserGlobal && (
                                          <button onClick={() => navigateTab('teacherperf')} className={`flex items-center gap-2.5 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 cursor-pointer ${activeTab === 'teacherperf' ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-gray-400 hover:text-gray-800 hover:border-gray-300'}`}>
                                              <Activity size={18} className={activeTab === 'teacherperf' ? 'text-emerald-600' : 'text-gray-400'}/> Öğretmen Performans
                                          </button>
                                      )}
                                      <button onClick={() => navigateTab('profile')} className={`flex items-center gap-2.5 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 cursor-pointer ${activeTab === 'profile' ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-gray-400 hover:text-gray-800 hover:border-gray-300'}`}>
                                          <User size={18} className={activeTab === 'profile' ? 'text-emerald-600' : 'text-gray-400'}/> Profilim
                                      </button>
                                  </div>
                                  {(currentUser.role === 'admin' || currentUser.role === 'yönetici') && (
                                      <button onClick={() => navigateTab('admin')} className={`ml-auto flex items-center gap-2.5 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 border-red-500 cursor-pointer shrink-0 ${activeTab === 'admin' ? 'text-red-600' : 'text-gray-400 hover:text-gray-800'}`}>
                                          <Settings size={18} className={activeTab === 'admin' ? 'text-red-600' : 'text-gray-400'}/> Yönetim Paneli
                                      </button>
                                  )}
                              </div>
                          ) : (
                          <GroupedProjectNav
                              storageKey={`maarif_pinned_tabs_${currentUser?.id || currentUser?.username || 'anon'}_alim_staff`}
                              activeTab={activeTab}
                              onSelectTab={navigateTab}
                              accent="emerald"
                              maxPrimaryTabs={8}
                              tabs={[
                                  ...(canStaffAccessTab('alim', 'kelimelik', userAccess)
                                      ? [{
                                            id: 'kelimelik',
                                            label: 'Kelimelik',
                                            icon: <BookOpen size={18} />,
                                            badgeCount: assignments.filter((a: any) => {
                                                if (!a || a.type !== 'kelime') return false;
                                                const prog = hwProgress[`${currentUser?.id}_${a.id}`] || (currentUser?.username ? hwProgress[`${currentUser.username}_${a.id}`] : undefined);
                                                if (prog?.completed) return false;
                                                return doesAssignmentApplyToStudent(a, currentUser, prog, classes);
                                            }).length,
                                        }]
                                      : []),
                                  ...(canStaffAccessTab('alim', 'mit', userAccess)
                                      ? [{ id: 'mit', label: 'MİT', icon: <Target size={18} /> }]
                                      : []),
                                  ...(canStaffAccessTab('alim', 'genelkultur', userAccess)
                                      ? [{ id: 'genelkultur', label: 'Genel Kültür', icon: <Globe size={18} /> }]
                                      : []),
                                  ...(canStaffAccessTab('alim', 'homework', userAccess)
                                      ? [{ id: 'homework', label: 'Ödev', icon: <BookOpen size={18} /> }]
                                      : []),
                                  ...(canStaffAccessTab('alim', 'makale', userAccess)
                                      ? [{ id: 'makale', label: 'Makale Okulu', icon: <FileText size={18} /> }]
                                      : []),
                                  ...(canStaffAccessTab('alim', 'hizliokuma', userAccess)
                                      ? [{ id: 'hizliokuma', label: 'Hızlı Okuma', icon: <Zap size={18} /> }]
                                      : []),
                                  ...(canStaffAccessTab('alim', 'bep', userAccess)
                                      ? [{ id: 'bep', label: 'Bep Modülü', icon: <Activity size={18} />, secondary: true }]
                                      : []),
                                  ...(canStaffAccessTab('alim', 'teacherperf', userAccess)
                                      ? [{ id: 'teacherperf', label: 'Öğretmen Performans', icon: <Activity size={18} />, secondary: true }]
                                      : []),
                                  { id: 'profile', label: 'Profilim', icon: <User size={18} />, secondary: true },
                              ]}
                              trailingSlot={
                                  (currentUser.role === 'admin' || currentUser.role === 'yönetici') ? (
                                      <button
                                          type="button"
                                          onClick={() => navigateTab('admin')}
                                          className={`flex items-center gap-2.5 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 border-red-500 cursor-pointer shrink-0 ${activeTab === 'admin' ? 'text-red-600' : 'text-gray-400 hover:text-gray-800'}`}
                                      >
                                          <Settings size={18} className={activeTab === 'admin' ? 'text-red-600' : 'text-gray-400'} aria-hidden="true" /> Yönetim Paneli
                                      </button>
                                  ) : undefined
                              }
                          />
                          )
                      ) : (
                          <GroupedProjectNav
                              storageKey={`maarif_pinned_tabs_${currentUser?.id || currentUser?.username || 'anon'}_arif_staff_v2`}
                              activeTab={activeTab}
                              onSelectTab={navigateTab}
                              accent="blue"
                              maxPrimaryTabs={8}
                              tabs={[
                                  ...(canStaffAccessTab('arif', 'eval', userAccess) ? [{ id: 'eval', label: 'Değerlendirme', icon: <Activity size={18} /> }] : []),
                                  ...(canStaffAccessTab('arif', 'devcard', userAccess) ? [{ id: 'devcard', label: 'Gelişim Kartı', icon: <Shield size={18} /> }] : []),
                                  ...(canStaffAccessTab('arif', 'behavior', userAccess) ? [{ id: 'behavior', label: 'Davranış Notu', icon: <BarChart2 size={18} /> }] : []),
                                  ...(canStaffAccessTab('arif', 'guidance', userAccess)
                                      ? [{ id: 'guidance', label: 'Rehberlik', icon: <FileText size={18} /> }]
                                      : []),
                                  ...(canStaffAccessTab('arif', 'sinav_analizi', userAccess) ? [{ id: 'sinav_analizi', label: 'Sınav Analizi', icon: <FileSpreadsheet size={18} /> }] : []),
                                  ...(canStaffAccessTab('arif', 'portfolio', userAccess)
                                      ? [{ id: 'portfolio', label: 'Portfolyo', icon: <Users size={18} /> }]
                                      : []),
                                  ...(canStaffAccessTab('arif', 'support', userAccess)
                                      ? [{
                                            id: 'support',
                                            label: 'Destek Talepleri',
                                            icon: <MessageSquare size={18} />,
                                            badgeCount: (tickets || []).filter((t: any) => t.schoolId === activeSchoolId && t.status === 'answered').length,
                                        }]
                                      : []),
                                  ...(canStaffAccessTab('arif', 'okul_gelisim', userAccess)
                                      ? [{ id: 'okul_gelisim', label: 'Okul Gelişim', icon: <ClipboardCheck size={18} />, secondary: true, forceOverflow: true }]
                                      : []),
                                  ...(canStaffAccessTab('arif', 'veri_giris', userAccess) ? [{ id: 'veri_giris', label: 'Veri Giriş Bölümü', icon: <TableProperties size={18} />, secondary: true, forceOverflow: true }] : []),
                                  ...(canStaffAccessTab('arif', 'talebe_profili', userAccess) ? [{ id: 'talebe_profili', label: 'Talebe Profili', icon: <Award size={18} />, secondary: true, forceOverflow: true }] : []),
                                  ...(canStaffAccessTab('arif', 'socialclubs', userAccess) ? [{ id: 'socialclubs', label: 'Kulüpler/Gruplar', icon: <Users size={18} />, secondary: true, forceOverflow: true }] : []),
                                  ...(canStaffAccessTab('arif', 'dijitaldefter', userAccess) ? [{ id: 'dijitaldefter', label: 'Dijital Defter', icon: <BookOpen size={18} />, secondary: true, forceOverflow: true }] : []),
                                  { id: 'profile', label: 'Profilim', icon: <User size={18} />, secondary: true, forceOverflow: true },
                              ]}
                              trailingSlot={
                                  (currentUser.role === 'admin' || currentUser.role === 'yönetici') ? (
                                      <button
                                          type="button"
                                          onClick={() => navigateTab('admin')}
                                          className={`flex items-center gap-2.5 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 border-red-500 cursor-pointer shrink-0 ${activeTab === 'admin' ? 'text-red-600' : 'text-gray-400 hover:text-gray-800'}`}
                                      >
                                          <Settings size={18} className={activeTab === 'admin' ? 'text-red-600' : 'text-gray-400'} aria-hidden="true" /> Yönetim Paneli
                                      </button>
                                  ) : undefined
                              }
                          />
                      )}
                    </>
                  ) : (
                    <>
                      {activeProject === 'veli' ? (
                          <GroupedProjectNav
                              storageKey={`maarif_pinned_tabs_${currentUser?.id || currentUser?.username || 'anon'}_veli_student`}
                              activeTab={activeTab}
                              onSelectTab={navigateTab}
                              accent="rose"
                              maxPrimaryTabs={8}
                              centered
                              tabs={[
                                  { id: 'yasam_becerileri', label: 'Yaşam Becerileri', icon: <HeartHandshake size={18} /> },
                                  { id: 'profile', label: 'Profil Bilgileri', icon: <User size={18} /> },
                              ]}
                          />
                      ) : activeProject === 'rahle' ? (() => {
                          const sActiveTab = activeStudentRahleTheme?.navActiveBorderClass || 'border-amber-600 text-amber-700';
                          const sActiveIcon = activeStudentRahleTheme?.navActiveIconClass || 'text-amber-600';
                          const isDashTab = activeTab === 'dashboard' || !['prep', 'suredua', 'deneme', 'monthly', 'daily', 'matrix', 'history', 'hadis', 'diniquiz', 'arapca', 'kuranplatform', 'profile'].includes(activeTab);
                          const isMonthlyTab = activeTab === 'monthly' || activeTab === 'daily' || activeTab === 'matrix' || activeTab === 'history';
                          const isPrepTab = activeTab === 'prep' || activeTab === 'deneme';
                          return (
                              <GroupedProjectNav
                                  storageKey={`maarif_pinned_tabs_${currentUser?.id || currentUser?.username || 'anon'}_rahle_student`}
                                  activeTab={activeTab}
                                  onSelectTab={navigateTab}
                                  accent="amber"
                                  maxPrimaryTabs={8}
                                  centered
                                  tabs={[
                                      { id: 'dashboard', label: 'Hafızlık Karnem & Genel Durum', icon: <LayoutDashboard size={18} />, isActive: isDashTab, activeBorderClass: sActiveTab, activeIconClass: sActiveIcon },
                                      { id: 'kuranplatform', label: "Kur'an Platformu", icon: <BookOpen size={18} />, activeBorderClass: sActiveTab, activeIconClass: sActiveIcon },
                                      { id: 'prep', label: 'Yüzünden Okuma & Hazırlık', icon: <Timer size={18} />, isActive: isPrepTab, activeBorderClass: sActiveTab, activeIconClass: sActiveIcon },
                                      { id: 'monthly', label: 'Ders Takip', icon: <CalendarDays size={18} />, isActive: isMonthlyTab, activeBorderClass: sActiveTab, activeIconClass: sActiveIcon },
                                      { id: 'suredua', label: 'Sure / Dua', icon: <BookOpen size={18} />, activeBorderClass: sActiveTab, activeIconClass: sActiveIcon },
                                      { id: 'hadis', label: 'Hadis Köşesi', icon: <ScrollText size={18} />, activeBorderClass: sActiveTab, activeIconClass: sActiveIcon, secondary: true },
                                      { id: 'diniquiz', label: 'Dini Genel Kültür', icon: <Trophy size={18} />, activeBorderClass: sActiveTab, activeIconClass: sActiveIcon, secondary: true },
                                      { id: 'arapca', label: 'Arapça Kelime & Cümleler', icon: <Languages size={18} />, activeBorderClass: sActiveTab, activeIconClass: sActiveIcon, secondary: true },
                                      { id: 'profile', label: 'Profil Bilgileri', icon: <User size={18} />, activeBorderClass: sActiveTab, activeIconClass: sActiveIcon, secondary: true },
                                  ]}
                              />
                          );
                      })() : activeProject === 'pusula' ? (
                          <div className="flex items-center justify-center gap-8">
                              <button onClick={() => navigateTab('dashboard')} className={`flex items-center gap-2.5 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 cursor-pointer ${activeTab === 'dashboard' ? 'border-purple-600 text-purple-700' : 'border-transparent text-gray-400 hover:text-gray-800 hover:border-gray-300'}`}>
                                  <LayoutDashboard size={18} className={activeTab === 'dashboard' ? 'text-purple-600' : 'text-gray-400'}/> Genel Durum &amp; Özet
                              </button>
                              <button onClick={() => navigateTab('plan')} className={`flex items-center gap-2.5 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 cursor-pointer ${activeTab === 'plan' ? 'border-purple-600 text-purple-700' : 'border-transparent text-gray-400 hover:text-gray-800 hover:border-gray-300'}`}>
                                  <Calendar size={18} className={activeTab === 'plan' ? 'text-purple-600' : 'text-gray-400'}/> Haftalık Çalışma Programım
                              </button>
                              <button onClick={() => navigateTab('exams')} className={`flex items-center gap-2.5 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 cursor-pointer ${activeTab === 'exams' ? 'border-purple-600 text-purple-700' : 'border-transparent text-gray-400 hover:text-gray-800 hover:border-gray-300'}`}>
                                  <Award size={18} className={activeTab === 'exams' ? 'text-purple-600' : 'text-gray-400'}/> Deneme Sonuçlarım &amp; Netler
                              </button>
                              <button onClick={() => navigateTab('resources')} className={`flex items-center gap-2.5 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 cursor-pointer ${activeTab === 'resources' ? 'border-purple-600 text-purple-700' : 'border-transparent text-gray-400 hover:text-gray-800 hover:border-gray-300'}`}>
                                  <BookOpen size={18} className={activeTab === 'resources' ? 'text-purple-600' : 'text-gray-400'}/> Konu &amp; Kaynak Takibim
                              </button>
                              <button onClick={() => navigateTab('notes')} className={`flex items-center gap-2.5 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 cursor-pointer ${activeTab === 'notes' ? 'border-purple-600 text-purple-700' : 'border-transparent text-gray-400 hover:text-gray-800 hover:border-gray-300'}`}>
                                  <FileText size={18} className={activeTab === 'notes' ? 'text-purple-600' : 'text-gray-400'}/> Koçluk Görüşmelerim &amp; Notlar
                              </button>
                              <button onClick={() => navigateTab('profile')} className={`flex items-center gap-2.5 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 cursor-pointer ${activeTab === 'profile' ? 'border-purple-600 text-purple-700' : 'border-transparent text-gray-400 hover:text-gray-800 hover:border-gray-300'}`}>
                                  <User size={18} className={activeTab === 'profile' ? 'text-purple-600' : 'text-gray-400'}/> Profilim
                              </button>
                          </div>
                      ) : activeProject === 'alim' ? (
                          isSpecialEducation ? (
                              <>
                                  <button onClick={() => navigateTab('bep')} className={`flex items-center gap-2.5 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 ${activeTab === 'bep' ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-gray-400 hover:text-gray-800 hover:border-gray-300'}`}>
                                      <Activity size={18} className={activeTab === 'bep' ? 'text-emerald-600' : 'text-gray-400'}/> Bep Modülü
                                  </button>
                                  <button onClick={() => navigateTab('profile')} className={`flex items-center gap-2.5 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 ${activeTab === 'profile' ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-gray-400 hover:text-gray-800 hover:border-gray-300'}`}>
                                      <User size={18} className={activeTab === 'profile' ? 'text-emerald-600' : 'text-gray-400'}/> Profilim
                                  </button>
                              </>
                          ) : (
                          <>
                              <button onClick={() => navigateTab('kelimelik')} className={`flex items-center gap-2.5 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 ${activeTab === 'kelimelik' ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-gray-400 hover:text-gray-800 hover:border-gray-300'}`}>
                                  <BookOpen size={18} className={activeTab === 'kelimelik' ? 'text-emerald-600' : 'text-gray-400'}/> Kelimelik 
                                  {(() => {
                                      const pendingKelimeCount = assignments.filter((a: any) => {
                                          if (!a || a.type !== 'kelime') return false;
                                          const prog = hwProgress[`${currentUser?.id}_${a.id}`] || (currentUser?.username ? hwProgress[`${currentUser.username}_${a.id}`] : undefined);
                                          if (prog?.completed) return false;
                                          return doesAssignmentApplyToStudent(a, currentUser, prog, classes);
                                      }).length;
                                      return pendingKelimeCount > 0 ? (
                                          <span className="bg-red-500 text-white text-[10px] w-5 h-5 rounded-full flex items-center justify-center font-black ml-1">
                                              {pendingKelimeCount}
                                          </span>
                                      ) : null;
                                  })()}
                              </button>
                              <button onClick={() => navigateTab('mit')} className={`flex items-center gap-2.5 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 ${activeTab === 'mit' ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-gray-400 hover:text-gray-800 hover:border-gray-300'}`}>
                                  <Target size={18} className={activeTab === 'mit' ? 'text-emerald-600' : 'text-gray-400'}/> MİT
                              </button>
                              <button onClick={() => navigateTab('homework')} className={`flex items-center gap-2.5 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 ${activeTab === 'homework' ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-gray-400 hover:text-gray-800 hover:border-gray-300'}`}>
                                  <BookOpen size={18} className={activeTab === 'homework' ? 'text-emerald-600' : 'text-gray-400'}/> Ödevlerim
                              </button>
                              <button onClick={() => navigateTab('makale')} className={`flex items-center gap-2.5 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 cursor-pointer ${activeTab === 'makale' ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-gray-400 hover:text-gray-800 hover:border-gray-300'}`}>
                                  <FileText size={18} className={activeTab === 'makale' ? 'text-emerald-600' : 'text-gray-400'}/> Makale Okulu
                              </button>
                              <button onClick={() => navigateTab('edebiyat')} className={`flex items-center gap-2.5 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 cursor-pointer ${activeTab === 'edebiyat' ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-gray-400 hover:text-gray-800 hover:border-gray-300'}`}>
                                  <Feather size={18} className={activeTab === 'edebiyat' ? 'text-emerald-600' : 'text-gray-400'}/> Edebiyat Köşesi
                              </button>
                              <button onClick={() => navigateTab('hizliokuma')} className={`flex items-center gap-2.5 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 cursor-pointer ${activeTab === 'hizliokuma' ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-gray-400 hover:text-gray-800 hover:border-gray-300'}`}>
                                  <Zap size={18} className={activeTab === 'hizliokuma' ? 'text-emerald-600' : 'text-gray-400'}/> Hızlı Okuma
                              </button>
                              <button onClick={() => navigateTab('profile')} className={`flex items-center gap-2.5 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 ${activeTab === 'profile' ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-gray-400 hover:text-gray-800 hover:border-gray-300'}`}>
                                  <User size={18} className={activeTab === 'profile' ? 'text-emerald-600' : 'text-gray-400'}/> Profil Bilgileri
                              </button>
                          </>
                          )
                      ) : (() => {
                          const pendingFormIdsCount = new Set(
                              guidanceAssignments
                                  .filter((asgn: any) => doesGuidanceAssignmentApplyToStudent(asgn, currentUser))
                                  .map((asgn: any) => asgn.formId)
                                  .filter((formId: string) => formId && !guidanceForms.some((f: any) => f.studentId === currentUser.id && f.formType === formId))
                          ).size;
                          const pendingClubTasksCount = (socialClubs || []).reduce((acc: number, c: any) => {
                              const myPending = (c.tasks || []).filter((t: any) => t.studentId === currentUser?.id && !t.completed).length;
                              return acc + myPending;
                          }, 0);
                          const activeExamSet = activeSinavAnaliziIds !== null ? new Set(activeSinavAnaliziIds) : null;
                          const pendingExamOutcomesCount = activeExamSet === null
                              ? 0
                              : sinavDonutleri
                                  .filter((d: any) => {
                                      if (!d?.examId || !activeExamSet.has(d.examId)) return false;
                                      return doesExamFeedbackMatchStudent(d, currentUser);
                                  })
                                  .reduce((acc: number, d: any) => acc + ((d.items || []).filter((it: any) => !it.studied).length), 0);

                          return (
                              <GroupedProjectNav
                                  storageKey={`maarif_pinned_tabs_${currentUser?.id || currentUser?.username || 'anon'}_arif_student_v2`}
                                  activeTab={activeTab}
                                  onSelectTab={navigateTab}
                                  accent="blue"
                                  maxPrimaryTabs={8}
                                  centered
                                  tabs={[
                                      { id: 'genelkultur', label: 'Genel Kültür', icon: <Globe size={18} /> },
                                      { id: 'guidance', label: 'Rehberlik', icon: <FileText size={18} />, badgeCount: pendingFormIdsCount },
                                      { id: 'socialclubs', label: 'Kulüpler/Gruplar', icon: <Users size={18} />, badgeCount: pendingClubTasksCount },
                                      { id: 'sinav_donutleri', label: 'Yazılı Sınav Analiz Dönütleri', icon: <ClipboardCheck size={18} />, badgeCount: pendingExamOutcomesCount },
                                      { id: 'dijitaldefter', label: 'Dijital Defter', icon: <BookOpen size={18} /> },
                                      { id: 'idea', label: 'Bir Fikrim Var', icon: <Lightbulb size={18} />, activeBorderClass: 'border-rose-600 text-rose-700', activeIconClass: 'text-rose-600' },
                                      { id: 'talebe_profili', label: 'Talebe Profili', icon: <Award size={18} />, secondary: true, forceOverflow: true },
                                      { id: 'yasam_becerileri', label: 'Yaşam Becerileri', icon: <HeartHandshake size={18} />, secondary: true, forceOverflow: true },
                                      { id: 'profile', label: 'Profil Bilgileri', icon: <User size={18} />, secondary: true, forceOverflow: true },
                                  ]}
                              />
                          );
                      })()}
                    </>
                  )}
                  </div>
              </nav>
              {navScrollState.canRight && (
                  <div className="absolute right-0 top-0 bottom-0 z-20 flex items-center pr-1.5 pl-6 bg-gradient-to-l from-white via-white/95 to-transparent pointer-events-none">
                      <button
                          type="button"
                          onClick={() => navScrollRef.current?.scrollBy({ left: 240, behavior: 'smooth' })}
                          aria-label="Sekmeleri sağa kaydır"
                          className="pointer-events-auto w-7 h-7 rounded-full bg-white border border-gray-200 shadow-sm flex items-center justify-center text-gray-500 hover:text-gray-900 hover:border-gray-300 transition-all cursor-pointer"
                      >
                          <ChevronRight size={16} />
                      </button>
                  </div>
              )}
          </div>
          
          {/* Main Content */}
          <main className="flex-1 overflow-y-auto print:overflow-visible print:h-auto p-4 md:p-8 print:p-0">
              <div className="max-w-[1600px] mx-auto">
                  {!isStudentUserGlobal && !['admin', 'support', 'profile'].includes(activeTab) && (
                      <TeacherTodayStrip
                          currentUser={currentUser}
                          userAccess={userAccess}
                          activeSchoolId={activeSchoolId}
                          activeProject={activeProject}
                          schoolProjects={schoolProjects}
                          isSpecialEducation={isSpecialEducation}
                          isKuranKursuAdmin={isKuranKursuAdmin}
                          assignments={assignments}
                          hwProgress={hwProgress}
                          guidanceAssignments={guidanceAssignments}
                          guidanceForms={guidanceForms}
                          users={users}
                          classes={classes}
                          rahleClasses={rahleClasses}
                          rahleFilteredClasses={getRahleFilteredClasses(classes)}
                          onNavigateHomework={(subTab) => {
                              guardUnsavedNavigation(() => {
                                  if (activeProject !== 'alim') setActiveProject('alim');
                                  setActiveTab('homework');
                                  setHomeworkTab(subTab);
                              });
                          }}
                          onNavigateVeriGiris={() => {
                              guardUnsavedNavigation(() => {
                                  if (activeProject !== 'arif') setActiveProject('arif');
                                  setActiveTab('veri_giris');
                              });
                          }}
                          onNavigateGuidance={() => {
                              if (!canStaffAccessTab('arif', 'guidance', userAccess)) {
                                  showToast('Rehberlik modülüne yalnızca Şube Rehber Öğretmenleri, Rehber Öğretmenler ve Yöneticiler erişebilir.', 'info');
                                  return;
                              }
                              guardUnsavedNavigation(() => {
                                  if (activeProject !== 'arif') setActiveProject('arif');
                                  setActiveTab('guidance');
                                  setGuidanceTab('responses');
                              });
                          }}
                          onNavigateRahleRisk={() => {
                              guardUnsavedNavigation(() => {
                                  if (activeProject !== 'rahle') setActiveProject('rahle');
                                  setActiveTab('dashboard');
                                  setSelectedStudent(null);
                              });
                          }}
                          className="mb-6 print:hidden"
                      />
                  )}
                  {isStudentUserGlobal && !studentHomework && !studentGuidanceForm && (
                      <StudentTodayStrip
                          currentUser={currentUser}
                          assignments={assignments}
                          hwProgress={hwProgress}
                          classes={classes}
                          guidanceAssignments={guidanceAssignments}
                          guidanceForms={guidanceForms}
                          schoolProjects={schoolProjects}
                          isSpecialEducation={isSpecialEducation}
                          activeProject={activeProject}
                          onNavigate={(proj, tab) => {
                              if (proj !== activeProject) setActiveProject(proj as any);
                              setActiveTab(tab);
                          }}
                          className="mb-6 print:hidden"
                      />
                  )}
                  {!isStudentUserGlobal && selectedStudent && ['eval', 'devcard', 'portfolio', 'bep', 'behavior'].includes(activeTab) && (() => {
                      const rawNavClasses = viewingAcademicYear && viewingAcademicYear !== activeAcademicYear && academicArchives[viewingAcademicYear]?.classes
                          ? academicArchives[viewingAcademicYear].classes
                          : classes;
                      const activeNavClasses: Record<string, any> = {};
                      Object.entries(rawNavClasses || {}).forEach(([clsKey, stuList]) => {
                          if (!isTransferArchiveClassName(clsKey)) {
                              activeNavClasses[clsKey] = stuList;
                          }
                      });
                      const navClasses = (activeProject === 'rahle' || (activeProject === 'pusula' && (isKuranKursuAdmin || getCurrentUserHafizlikGenderFilter())))
                          ? getRahleFilteredClasses(activeNavClasses)
                          : activeNavClasses;
                      const navClassKey = selectedClass && navClasses[selectedClass]
                          ? selectedClass
                          : Object.keys(navClasses).find((cls) => Array.isArray(navClasses[cls]) && navClasses[cls].includes(selectedStudent)) || '';
                      const navStudents: string[] = navClassKey && Array.isArray(navClasses[navClassKey]) ? navClasses[navClassKey] : [];
                      if (!navClassKey || !navStudents.includes(selectedStudent)) return null;

                      return (
                          <StudentQuickNavBar
                              classNameLabel={navClassKey}
                              students={navStudents}
                              currentStudent={selectedStudent}
                              activeProject={activeProject}
                              onSelectStudent={(nextStu) => {
                                  if (nextStu === selectedStudent) return;
                                  guardUnsavedNavigation(() => setSelectedStudent(nextStu));
                              }}
                          />
                      );
                  })()}
                  <ErrorBoundary
                      resetKey={`${activeProject || 'hub'}:${activeTab}`}
                      schoolId={activeSchoolId}
                      userRole={currentUser?.role}
                      componentName={`${activeProject || 'hub'}:${activeTab}`}
                      moduleLabel={
                          activeProject === 'arif'
                              ? 'ARİF'
                              : activeProject === 'alim'
                              ? 'ALİM'
                              : activeProject === 'pusula'
                              ? 'PUSULA'
                              : activeProject === 'rahle'
                              ? 'RAHLE'
                              : activeProject === 'veli'
                              ? 'VELİ'
                              : undefined
                      }
                      onGoHome={() => {
                          setActiveProject(null);
                          setActiveTab(isStudentUserGlobal ? 'homework' : 'eval');
                      }}
                  >
                      <Suspense fallback={<SkeletonLoader variant="panel" />}>
                          {renderContent()}
                      </Suspense>
                  </ErrorBoundary>
              </div>
          </main>

          {/* Modals */}
          {appToast.message && <Toast message={appToast.message} type={appToast.type} actionLabel={appToast.actionLabel} onAction={appToast.onAction} onClose={() => setAppToast({ message: null, type: 'info' })} />}
          <ConfirmModal isOpen={confirmModal.isOpen} message={confirmModal.message} confirmText={confirmModal.confirmText} onConfirm={() => confirmModal.onConfirm?.()} onCancel={() => setConfirmModal({ isOpen: false, message: '', confirmText: undefined, onConfirm: null })} />
          <PromptModal isOpen={promptModal.isOpen} message={promptModal.message} defaultValue={promptModal.defaultValue} onConfirm={(val: string) => promptModal.onConfirm?.(val)} onCancel={() => setPromptModal({ isOpen: false, message: '', defaultValue: '', onConfirm: null })} />
      </div>
  );
}
