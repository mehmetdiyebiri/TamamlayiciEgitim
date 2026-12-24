import { doc, getDoc, getDocs, collection } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { doesAssignmentApplyToStudent, isSameStudent } from '../lib/utils';
import { fetchMakaleSubmissionsFromFirestore } from '../data/makaleSubmissionsService';
import { loadLocalEdebiyatStore } from '../data/edebiyat/edebiyatService';
import {
  fetchSchoolRealHizliOkumaMap,
  resolvePortfolioSpeedReadingMetrics,
  normalizeStudentIdentity,
} from '../data/hizliOkumaService';
import {
  getDiagnosticReports,
  getMentalMathResults,
  getStudySessions,
  getSchoolMitAnalyticsConfig,
} from '../services/mitAnalyticsService';
import { computePusulaWeeklyPlanScore } from './pusulaPlanScore';
import { fetchArifModuleSettings } from './arifModuleSettingsService';
import type { PusulaStudentProfile } from '../types/pusula';
import type { EdebiyatSchoolStore, EdebiyatStudentRecord } from '../types/edebiyat';

export type HolisticAccent =
  | 'blue'
  | 'indigo'
  | 'emerald'
  | 'teal'
  | 'amber'
  | 'orange'
  | 'purple'
  | 'violet'
  | 'rose'
  | 'sky'
  | 'cyan'
  | 'slate';

export interface HolisticSubMetric {
  label: string;
  score: number;
  maxScore: number;
  detail: string;
}

export interface HolisticMetricItem {
  id:
    | 'degerler'
    | 'gelisim_karti'
    | 'davranis'
    | 'dijital_defter'
    | 'kelimelik'
    | 'odevler'
    | 'mit'
    | 'genel_kultur'
    | 'makale_okulu'
    | 'hizli_okuma'
    | 'pusula_plan'
    | 'sosyal_kulup';
  order: number;
  label: string;
  projectTag: 'ARİF' | 'ALİM' | 'PUSULA';
  score: number;
  maxScore: number;
  percent: number;
  detail: string;
  accent: HolisticAccent;
  subMetrics?: HolisticSubMetric[];
}

export interface HolisticPerformanceResult {
  studentName: string;
  className: string;
  totalScore: number;
  maxScore: 100;
  completionPercent: number;
  items: HolisticMetricItem[];
  computedAt: string;
}

export interface HolisticPerformanceInput {
  state: any;
  studentName: string;
  className?: string;
  /** Optional explicit user record if already resolved */
  studentUser?: any;
  /** Optional pre-fetched devCardData & behaviorLog (used in PortfolioPanel when already loaded for selectedStudent) */
  overrideDevCardData?: any;
  overrideBehaviorLog?: any[];
}

const round2 = (n: number): number => Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
const clamp = (val: number, min: number, max: number): number => Math.min(max, Math.max(min, val));

const normalizeClassToken = (cls: string): string =>
  String(cls || '')
    .trim()
    .toLocaleUpperCase('tr-TR')
    .replace(/[\s/_-]+/g, '');

const normalizeSozelKey = (raw: string): string =>
  String(raw || '')
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

function resolveStudentIdentity(state: any, studentName: string, className?: string, explicitUser?: any) {
  const users: any[] = Array.isArray(state?.users) ? state.users : [];
  const classes: Record<string, string[]> = state?.classes || {};

  let matchedUser = explicitUser || null;
  if (!matchedUser && state?.currentUser) {
    const cu = state.currentUser;
    const isCuStudent = cu.role === 'student' || cu.role === 'öğrenci';
    if (isCuStudent && (isSameStudent(cu.name || '', studentName) || isSameStudent(cu.username || '', studentName))) {
      matchedUser = cu;
    }
  }
  if (!matchedUser) {
    matchedUser =
      users.find(
        (u) =>
          (u?.role === 'student' || u?.role === 'öğrenci') &&
          (isSameStudent(u.name || '', studentName) || isSameStudent(u.username || '', studentName))
      ) || null;
  }

  let resolvedClass = className || matchedUser?.classLevel || '';
  let canonicalRosterName = studentName;

  if (!resolvedClass || !classes[resolvedClass]) {
    for (const [cls, list] of Object.entries(classes)) {
      if (!Array.isArray(list)) continue;
      const found = list.find((s) => isSameStudent(String(s), studentName));
      if (found) {
        resolvedClass = cls;
        canonicalRosterName = found;
        break;
      }
    }
  } else {
    const found = (classes[resolvedClass] || []).find((s) => isSameStudent(String(s), studentName));
    if (found) canonicalRosterName = found;
  }

  return {
    matchedUser,
    resolvedClass,
    canonicalRosterName,
    studentUserId: matchedUser?.id || matchedUser?.username || '',
    studentUsername: matchedUser?.username || '',
  };
}

/**
 * Fetches student's Pusula coaching profile from Firestore `pusula_coaching/{schoolId}`
 * (including overflow `_part_N` documents), matching by canonical or normalized student name.
 */
async function fetchStudentPusulaProfile(
  schoolId: string,
  studentName: string,
  className: string
): Promise<PusulaStudentProfile | null> {
  const safeSchool = schoolId || 'default';
  const merged: Record<string, PusulaStudentProfile> = {};

  try {
    const mainSnap = await getDoc(doc(db, 'pusula_coaching', safeSchool));
    if (mainSnap.exists()) {
      const data = mainSnap.data() as any;
      if (data?.profiles && typeof data.profiles === 'object') {
        Object.assign(merged, data.profiles);
      }
      const partCount = Number(data?.partCount || 0);
      if (partCount > 0) {
        const partPromises = Array.from({ length: Math.min(partCount, 12) }, (_, idx) =>
          getDoc(doc(db, 'pusula_coaching', `${safeSchool}_part_${idx + 1}`)).catch(() => null)
        );
        const partSnaps = await Promise.all(partPromises);
        partSnaps.forEach((ps) => {
          if (ps && ps.exists()) {
            const pdata = ps.data() as any;
            if (pdata?.profiles && typeof pdata.profiles === 'object') {
              Object.assign(merged, pdata.profiles);
            }
          }
        });
      }
    }
  } catch (err) {
    console.warn('[HolisticPerf] Pusula fetch error:', err);
  }

  // Fallback to localStorage cache if Firestore had nothing
  if (Object.keys(merged).length === 0) {
    try {
      const raw = localStorage.getItem(`pusula_coaching_v1_${safeSchool}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.profiles && typeof parsed.profiles === 'object') {
          Object.assign(merged, parsed.profiles);
        }
      }
    } catch {
      // ignore
    }
  }

  const normCls = normalizeClassToken(className);
  const entries = Object.entries(merged);

  // Exact class + student match first
  const exact = entries.find(([key, prof]) => {
    const pName = prof?.studentName || key.split('_').slice(1).join('_');
    const pCls = normalizeClassToken(prof?.className || key.split('_')[0] || '');
    return isSameStudent(pName, studentName) && (!normCls || !pCls || pCls === normCls);
  });
  if (exact) return exact[1];

  // Fallback: name match regardless of class
  const byName = entries.find(([key, prof]) => {
    const pName = prof?.studentName || key.split('_').slice(1).join('_');
    return isSameStudent(pName, studentName);
  });
  return byName ? byName[1] : null;
}

/**
 * Fetches student's Edebiyat store from Firestore `edebiyat_school_data/{schoolId}` with localStorage fallback.
 */
async function fetchEdebiyatStore(schoolId: string): Promise<EdebiyatSchoolStore> {
  const safeSchool = schoolId || 'default';
  try {
    const snap = await getDoc(doc(db, 'edebiyat_school_data', safeSchool));
    if (snap.exists()) {
      const data = snap.data() as any;
      return {
        customWorks: Array.isArray(data?.customWorks) ? data.customWorks : [],
        students: data?.students && typeof data.students === 'object' ? data.students : {},
        updatedAt: typeof data?.updatedAt === 'string' ? data.updatedAt : '',
      };
    }
  } catch {
    // fallback below
  }
  return loadLocalEdebiyatStore(safeSchool);
}

/**
 * Fetches student's Sözel Mantık solved count from Firestore `sozel_mantik_progress` + localStorage fallback.
 */
async function fetchStudentSozelMantikSolvedCount(
  schoolId: string,
  studentId: string,
  studentName: string
): Promise<number> {
  const safeSchool = schoolId || 'default';
  const candidateKeys = Array.from(
    new Set(
      [
        studentId ? normalizeSozelKey(studentId) : '',
        studentName ? normalizeSozelKey(studentName) : '',
        normalizeStudentIdentity(studentName),
      ].filter(Boolean)
    )
  );

  const solvedIds = new Set<string>();

  // LocalStorage check
  candidateKeys.forEach((key) => {
    try {
      const raw = localStorage.getItem(`alim_sozel_mantik_answers_${safeSchool}_${key}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          Object.keys(parsed).forEach((qId) => solvedIds.add(String(qId)));
        }
      }
    } catch {
      // ignore
    }
  });

  // Firestore direct document lookup for candidate keys
  await Promise.all(
    candidateKeys.map(async (key) => {
      try {
        const snap = await getDoc(doc(db, 'sozel_mantik_progress', `${safeSchool}_${key}`));
        if (snap.exists()) {
          const data = snap.data() as any;
          if (data?.answers && typeof data.answers === 'object') {
            Object.keys(data.answers).forEach((qId) => solvedIds.add(String(qId)));
          } else if (typeof data?.answeredCount === 'number' && data.answeredCount > solvedIds.size) {
            for (let i = 0; i < data.answeredCount; i++) solvedIds.add(`cnt_${i}`);
          }
        }
      } catch {
        // ignore
      }
    })
  );

  return solvedIds.size;
}

/**
 * Fetches student's Digital Notebook (`research_chats/{studentUserId}`) saved researches & user queries.
 */
async function fetchStudentDigitalNotebookStats(
  studentUserId: string,
  studentUsername: string
): Promise<{ savedCount: number; userMsgCount: number }> {
  const idsToTry = Array.from(new Set([studentUserId, studentUsername].filter(Boolean)));
  for (const id of idsToTry) {
    try {
      const snap = await getDoc(doc(db, 'research_chats', id));
      if (snap.exists()) {
        const data = snap.data() as any;
        const saved = Array.isArray(data?.savedResearches) ? data.savedResearches.length : 0;
        const msgs = Array.isArray(data?.messages)
          ? data.messages.filter((m: any) => m?.role === 'user').length
          : 0;
        if (saved > 0 || msgs > 0) {
          return { savedCount: saved, userMsgCount: msgs };
        }
      }
    } catch {
      // ignore
    }
  }
  return { savedCount: 0, userMsgCount: 0 };
}

/**
 * Resolves student's Gelişim Kartı activities & Behavior logs even when called from Student Profile view
 * (where App.tsx's selectedStudent listener isn't active for the student).
 */
async function resolveStudentDevAndBehavior(
  state: any,
  schoolId: string,
  studentName: string,
  canonicalRosterName: string,
  overrideDevCardData?: any,
  overrideBehaviorLog?: any[]
): Promise<{ activities: any[]; behaviorLogs: any[] }> {
  const safeSchool = schoolId || 'default';
  const activities: any[] = [];
  const behaviorLogs: any[] = [];
  const seenAct = new Set<string>();
  const seenBeh = new Set<string>();

  const pushActs = (list: any) => {
    if (!Array.isArray(list)) return;
    list.forEach((a) => {
      if (!a || typeof a !== 'object') return;
      const key = a.id ? String(a.id) : `${a.date || ''}_${a.description || ''}_${a.score || ''}`;
      if (!seenAct.has(key)) {
        seenAct.add(key);
        activities.push(a);
      }
    });
  };

  const pushBehs = (list: any) => {
    if (!Array.isArray(list)) return;
    list.forEach((b) => {
      if (!b || typeof b !== 'object' || b.isDeleted) return;
      const key = b.id ? String(b.id) : `${b.date || ''}_${b.description || ''}_${b.score || ''}_${b.cardId || ''}`;
      if (!seenBeh.has(key)) {
        seenBeh.add(key);
        behaviorLogs.push(b);
      }
    });
  };

  // 1. Prefer live state overrides if supplied (e.g. PortfolioPanel for selectedStudent)
  if (overrideDevCardData?.activities) pushActs(overrideDevCardData.activities);
  if (Array.isArray(overrideBehaviorLog)) pushBehs(overrideBehaviorLog);

  // 2. Check already-loaded schoolPortfolios map in state
  const portfoliosMap = state?.schoolPortfolios || {};
  Object.entries(portfoliosMap).forEach(([k, val]: [string, any]) => {
    if (!val || typeof val !== 'object') return;
    const candidateName = val.fullName || val.studentName || k;
    if (isSameStudent(candidateName, studentName) || isSameStudent(k, canonicalRosterName)) {
      pushActs(val.activities || val.developmentCard?.activities);
      pushBehs(val.behaviorLog);
    }
  });

  // 3. If still empty (e.g. Student Profile view where schoolPortfolios/selectedStudent may not be hydrated),
  // read directly from Firestore portfolios_{schoolId} and activities_{schoolId}
  if (activities.length === 0 || behaviorLogs.length === 0) {
    const docIds = Array.from(new Set([canonicalRosterName, studentName].filter(Boolean)));
    const cols = [`portfolios_${safeSchool}`, `activities_${safeSchool}`];
    await Promise.all(
      cols.flatMap((col) =>
        docIds.map(async (id) => {
          try {
            const snap = await getDoc(doc(db, col, id));
            if (snap.exists()) {
              const data = snap.data() as any;
              pushActs(data?.activities || data?.developmentCard?.activities);
              pushBehs(data?.behaviorLog);
            }
          } catch {
            // ignore
          }
        })
      )
    );
  }

  return { activities, behaviorLogs };
}

/**
 * Computes the complete 100-point Holistic Performance Indicators across all 12 platform modules.
 */
export async function computeHolisticPerformance(
  input: HolisticPerformanceInput
): Promise<HolisticPerformanceResult> {
  const { state, studentName, className, studentUser, overrideDevCardData, overrideBehaviorLog } = input;
  const activeSchoolId: string = state?.activeSchoolId || 'default';

  const { matchedUser, resolvedClass, canonicalRosterName, studentUserId, studentUsername } =
    resolveStudentIdentity(state, studentName, className, studentUser);

  const normClass = normalizeClassToken(resolvedClass);

  // Fetch remote module datasets in parallel (bounded & resilient)
  const [
    devAndBehavior,
    digitalNotebook,
    makaleSubmissions,
    edebiyatStore,
    sozelSolvedCount,
    hizliOkumaMap,
    pusulaProfile,
    mitDiagReports,
    mitMentalResults,
    mitStudySessions,
    mitConfig,
    socialClubsFallback,
    schoolArifSettings,
  ] = await Promise.all([
    resolveStudentDevAndBehavior(
      state,
      activeSchoolId,
      studentName,
      canonicalRosterName,
      overrideDevCardData,
      overrideBehaviorLog
    ),
    fetchStudentDigitalNotebookStats(studentUserId, studentUsername),
    fetchMakaleSubmissionsFromFirestore(activeSchoolId).catch(() => []),
    fetchEdebiyatStore(activeSchoolId).catch((): EdebiyatSchoolStore => ({ customWorks: [], students: {}, updatedAt: '' })),
    fetchStudentSozelMantikSolvedCount(activeSchoolId, studentUserId, canonicalRosterName).catch(() => 0),
    fetchSchoolRealHizliOkumaMap(activeSchoolId).catch(() => null),
    fetchStudentPusulaProfile(activeSchoolId, canonicalRosterName, resolvedClass).catch(() => null),
    getDiagnosticReports(activeSchoolId).catch(() => []),
    getMentalMathResults(activeSchoolId).catch(() => []),
    getStudySessions(activeSchoolId).catch(() => []),
    getSchoolMitAnalyticsConfig(activeSchoolId).catch(() => ({ manualLevels: {}, assignments: [] })),
    (async () => {
      if (Array.isArray(state?.socialClubs) && state.socialClubs.length > 0) return state.socialClubs;
      try {
        const colName = activeSchoolId === 'default' ? 'social_clubs' : `social_clubs_${activeSchoolId}`;
        const snap = await getDocs(collection(db, colName));
        return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      } catch {
        return [];
      }
    })(),
    state?.arifModuleSettings?.holisticWeights
      ? Promise.resolve(state.arifModuleSettings)
      : fetchArifModuleSettings(activeSchoolId).catch(() => null),
  ]);

  return calculateHolisticScoresFromDatasets({
    state,
    activeSchoolId,
    studentName,
    canonicalRosterName,
    resolvedClass,
    normClass,
    matchedUser,
    studentUserId,
    studentUsername,
    devAndBehavior,
    digitalNotebook,
    makaleSubmissions,
    edebiyatStore,
    sozelSolvedCount,
    speedMetrics: resolvePortfolioSpeedReadingMetrics(
      canonicalRosterName,
      activeSchoolId,
      hizliOkumaMap
    ),
    pusulaProfile,
    mitDiagReports,
    mitMentalResults,
    mitStudySessions,
    mitConfig,
    socialClubs: Array.isArray(socialClubsFallback) ? socialClubsFallback : [],
    weights: schoolArifSettings?.holisticWeights,
  });
}

export interface HolisticDatasetsInput {
  state: any;
  activeSchoolId?: string;
  studentName: string;
  canonicalRosterName?: string;
  resolvedClass?: string;
  normClass?: string;
  matchedUser?: any;
  studentUserId?: string;
  studentUsername?: string;
  devAndBehavior?: { activities: any[]; behaviorLogs: any[] };
  digitalNotebook?: { savedCount: number; userMsgCount: number };
  makaleSubmissions?: any[];
  edebiyatStore?: EdebiyatSchoolStore;
  sozelSolvedCount?: number;
  speedMetrics?: any;
  pusulaProfile?: PusulaStudentProfile | null;
  mitDiagReports?: any[];
  mitMentalResults?: any[];
  mitStudySessions?: any[];
  mitConfig?: { manualLevels?: Record<string, any>; assignments?: any[] };
  socialClubs?: any[];
  localStudyBadgeCount?: number;
  weights?: Partial<Record<HolisticMetricItem['id'], number>>;
}

/**
 * Pure deterministic 12-module holistic scoring engine (Total Max = 100 points).
 * Used both by `computeHolisticPerformance` and offline unit tests.
 */
export function calculateHolisticScoresFromDatasets(
  rawInput: HolisticDatasetsInput
): HolisticPerformanceResult {
  const state = rawInput.state || {};
  const studentName = rawInput.studentName || '';
  const canonicalRosterName = rawInput.canonicalRosterName || studentName;
  const resolvedClass = rawInput.resolvedClass || '';
  const normClass = rawInput.normClass ?? normalizeClassToken(resolvedClass);
  const matchedUser = rawInput.matchedUser || null;
  const studentUserId = rawInput.studentUserId ?? (matchedUser?.id || matchedUser?.username || '');
  const studentUsername = rawInput.studentUsername ?? (matchedUser?.username || '');
  const devAndBehavior = rawInput.devAndBehavior || { activities: [], behaviorLogs: [] };
  const digitalNotebook = rawInput.digitalNotebook || { savedCount: 0, userMsgCount: 0 };
  const makaleSubmissions = Array.isArray(rawInput.makaleSubmissions) ? rawInput.makaleSubmissions : [];
  const edebiyatStore: EdebiyatSchoolStore = rawInput.edebiyatStore || { customWorks: [], students: {}, updatedAt: '' };
  const sozelSolvedCount = Number(rawInput.sozelSolvedCount || 0);
  const pusulaProfile = rawInput.pusulaProfile || null;
  const mitDiagReports = Array.isArray(rawInput.mitDiagReports) ? rawInput.mitDiagReports : [];
  const mitMentalResults = Array.isArray(rawInput.mitMentalResults) ? rawInput.mitMentalResults : [];
  const mitStudySessions = Array.isArray(rawInput.mitStudySessions) ? rawInput.mitStudySessions : [];
  const mitConfig = rawInput.mitConfig || { manualLevels: {}, assignments: [] };
  const socialClubsFallback = Array.isArray(rawInput.socialClubs) ? rawInput.socialClubs : [];
  const speedMetrics = rawInput.speedMetrics ?? null;

  // =========================================================================
  // 1. DEĞERLER EĞİTİMİ (8 Puan)
  // İşlem gören her değer görevinden 0,33 puan; o değerle ilgili görevler tam
  // yerine geldiyse 1 puan (maks. 8 puan).
  // =========================================================================
  const categories: string[] = Array.isArray(state?.categories) ? state.categories : [];
  const tasksMap: Record<string, any[]> = state?.tasks || {};
  const evaluationsMap: Record<string, any> = state?.evaluations || {};

  // Match student's evaluations entry flexibly (handles "16 - AD SOYAD" vs "AD SOYAD")
  let studentEvals: Record<string, any> =
    evaluationsMap[canonicalRosterName] || evaluationsMap[studentName] || {};
  if (!studentEvals || Object.keys(studentEvals).length === 0) {
    const matchedEvalEntry = Object.entries(evaluationsMap).find(([k]) =>
      isSameStudent(k, canonicalRosterName)
    );
    if (matchedEvalEntry) studentEvals = matchedEvalEntry[1] || {};
  }

  let degerlerScoreRaw = 0;
  let completedValuesCount = 0;
  let processedTasksCount = 0;

  categories.forEach((cat) => {
    const catTasks = Array.isArray(tasksMap[cat]) ? tasksMap[cat] : [];
    const catEvals = studentEvals?.[cat] || {};
    let processedInCat = 0;
    let doneInCat = 0;

    if (catTasks.length > 0) {
      catTasks.forEach((_, idx) => {
        const ev = catEvals[idx] ?? catEvals[String(idx)];
        if (ev && ev.status !== undefined && ev.status !== null && ev.status !== '') {
          processedInCat++;
          if (ev.status === 'YAPTI' || ev.status === true) {
            doneInCat++;
          }
        }
      });
      if (doneInCat >= catTasks.length) {
        degerlerScoreRaw += 1;
        completedValuesCount++;
      } else {
        degerlerScoreRaw += Math.min(1, processedInCat * 0.33);
      }
    } else if (catEvals && typeof catEvals === 'object') {
      const vals = Object.values(catEvals) as any[];
      vals.forEach((ev) => {
        if (ev && ev.status !== undefined && ev.status !== null && ev.status !== '') {
          processedInCat++;
          if (ev.status === 'YAPTI' || ev.status === true) doneInCat++;
        }
      });
      if (processedInCat > 0 && doneInCat === processedInCat && processedInCat >= 3) {
        degerlerScoreRaw += 1;
        completedValuesCount++;
      } else {
        degerlerScoreRaw += Math.min(1, processedInCat * 0.33);
      }
    }
    processedTasksCount += processedInCat;
  });

  const degerlerScore = round2(clamp(degerlerScoreRaw, 0, 8));
  const degerlerDetail =
    processedTasksCount > 0
      ? `${completedValuesCount}/${categories.length || 8} tam değer · ${processedTasksCount} işlem gören görev`
      : 'Henüz değer değerlendirmesi yok';

  // =========================================================================
  // 2. GELİŞİM KARTI (5 Puan)
  // =========================================================================
  const devCardConfig = state?.devCardConfig || {};
  const devLevels: any[] = Array.isArray(devCardConfig?.levels) ? devCardConfig.levels : [];
  const devRubrics: any[] = Array.isArray(devCardConfig?.rubrics) ? devCardConfig.rubrics : [];
  const devTitles: any[] = Array.isArray(devCardConfig?.titles) ? devCardConfig.titles : [];

  const totalDevPoints = devAndBehavior.activities.reduce((acc, act) => {
    const l = devLevels.find((lvl) => String(lvl.id) === String(act?.levelId));
    const r = devRubrics.find((rub) => String(rub.id) === String(act?.rubricId));
    const pts = Number(act?.score ?? (l?.score || 0) * (r?.multiplier || 0)) || 0;
    return acc + pts;
  }, 0);

  const maxTitleThreshold = Math.max(
    20,
    ...devTitles.map((t) => Number(t?.threshold ?? t?.minScore ?? 0) || 0),
    100
  );
  const gelisimScore = round2(clamp((totalDevPoints / maxTitleThreshold) * 5, 0, 5));
  const gelisimDetail =
    devAndBehavior.activities.length > 0
      ? `${totalDevPoints}/${maxTitleThreshold} puan · ${devAndBehavior.activities.length} aktivite`
      : 'Henüz gelişim aktivitesi yok';

  // =========================================================================
  // 3. DAVRANIŞ NOTU (5 Puan)
  // =========================================================================
  const activeBehLogs = devAndBehavior.behaviorLogs.filter((l) => !l?.isDeleted);
  const netBehaviorScore = activeBehLogs.reduce((acc, l) => acc + (Number(l?.score ?? l?.points ?? 0) || 0), 0);
  const positiveBehCount = activeBehLogs.filter((l) => {
    const cid = String(l?.cardId || '');
    const pts = Number(l?.score ?? l?.points ?? 0);
    return cid === 'white' || cid === 'green' || cid === 'struggle_pos' || pts > 0;
  }).length;
  const warningBehCount = activeBehLogs.filter((l) => {
    const cid = String(l?.cardId || '');
    const pts = Number(l?.score ?? l?.points ?? 0);
    return cid === 'yellow' || cid === 'red' || cid === 'struggle_neg' || pts < 0;
  }).length;

  const BEHAVIOR_TARGET = 25;
  const davranisScore =
    netBehaviorScore > 0 ? round2(clamp((netBehaviorScore / BEHAVIOR_TARGET) * 5, 0, 5)) : 0;
  const davranisDetail =
    activeBehLogs.length > 0
      ? `Net ${netBehaviorScore >= 0 ? '+' : ''}${netBehaviorScore} puan (${positiveBehCount} olumlu · ${warningBehCount} uyarı)`
      : 'Henüz davranış kaydı yok';

  // =========================================================================
  // 4. DİJİTAL DEFTER (5 Puan)
  // =========================================================================
  const notebookRaw =
    digitalNotebook.savedCount * 1 + Math.floor(digitalNotebook.userMsgCount / 2) * 0.5;
  const dijitalDefterScore = round2(clamp(notebookRaw, 0, 5));
  const dijitalDefterDetail =
    digitalNotebook.savedCount > 0 || digitalNotebook.userMsgCount > 0
      ? `${digitalNotebook.savedCount} kayıtlı araştırma · ${digitalNotebook.userMsgCount} sorgu`
      : 'Henüz dijital defter kaydı yok';

  // =========================================================================
  // 5. KELİMELİK (5 Puan) & 6. ÖDEVLER (5 Puan)
  // =========================================================================
  const allAssignments: any[] = Array.isArray(state?.assignments) ? state.assignments : [];
  const hwProgressObj: Record<string, any> =
    state?.hwProgress && typeof state.hwProgress === 'object' ? state.hwProgress : {};

  const studentObjForMatch = matchedUser || {
    id: studentUserId,
    name: canonicalRosterName,
    username: studentUsername,
    classLevel: resolvedClass,
  };

  const isHwCompleted = (assignmentId: string): boolean => {
    if (studentUserId) {
      const direct = hwProgressObj[`${studentUserId}_${assignmentId}`];
      if (direct?.completed) return true;
    }
    if (studentUsername) {
      const byU = hwProgressObj[`${studentUsername}_${assignmentId}`];
      if (byU?.completed) return true;
    }
    return Object.values(hwProgressObj).some((p: any) => {
      if (!p || !p.completed) return false;
      const pAssignId = String(p.assignmentId || '');
      if (pAssignId && pAssignId !== String(assignmentId)) return false;
      if (studentUserId && String(p.studentId || '') === String(studentUserId)) return true;
      if (p.studentName && isSameStudent(p.studentName, canonicalRosterName)) return true;
      return false;
    });
  };

  const kelimelikAssignments = allAssignments.filter((a) => {
    if (!a) return false;
    const isKelime =
      a.type === 'kelime' ||
      (!a.type && (a.words?.length > 0 || (Array.isArray(a.questions) && a.questions[0]?.word)));
    if (!isKelime) return false;
    return doesAssignmentApplyToStudent(a, studentObjForMatch);
  });

  const homeworkAssignments = allAssignments.filter((a) => {
    if (!a) return false;
    const isKelime =
      a.type === 'kelime' ||
      (!a.type && (a.words?.length > 0 || (Array.isArray(a.questions) && a.questions[0]?.word)));
    if (isKelime) return false;
    return doesAssignmentApplyToStudent(a, studentObjForMatch);
  });

  const kelimelikDone = kelimelikAssignments.filter((a) => isHwCompleted(a.id)).length;
  const kelimelikScore =
    kelimelikAssignments.length > 0
      ? round2(clamp((kelimelikDone / kelimelikAssignments.length) * 5, 0, 5))
      : 0;
  const kelimelikDetail =
    kelimelikAssignments.length > 0
      ? `${kelimelikDone}/${kelimelikAssignments.length} kelimelik görevi tamamlandı`
      : 'Atanmış kelimelik görevi yok';

  const homeworkDone = homeworkAssignments.filter((a) => isHwCompleted(a.id)).length;
  const odevlerScore =
    homeworkAssignments.length > 0
      ? round2(clamp((homeworkDone / homeworkAssignments.length) * 5, 0, 5))
      : 0;
  const odevlerDetail =
    homeworkAssignments.length > 0
      ? `${homeworkDone}/${homeworkAssignments.length} ödev tamamlandı`
      : 'Atanmış ödev bulunmuyor';

  // =========================================================================
  // 7. MİT MODÜLÜ (20 Puan) — MİT Görevleri (10p) + Çalışma Odası (10p)
  // =========================================================================
  const studentMitDiags = mitDiagReports.filter((r) => isSameStudent(r.studentName || '', canonicalRosterName));
  const studentMitMental = mitMentalResults.filter((r) => isSameStudent(r.studentName || '', canonicalRosterName));
  const studentMitSessions = mitStudySessions.filter((r) => isSameStudent(r.studentName || '', canonicalRosterName));

  const assignedMitTasks = (mitConfig?.assignments || []).filter((a) => {
    if (!a) return false;
    if (a.targetType === 'student') {
      return isSameStudent(a.targetStudentName || '', canonicalRosterName);
    }
    if (a.targetType === 'class') {
      return !normClass || normalizeClassToken(a.targetClass || '') === normClass;
    }
    return false;
  });

  // Match completed study room topics & practice sessions
  const completedStudyTopics = new Set(
    studentMitSessions
      .filter((s) => (s.totalQuestions || 0) > 0)
      .map((s) => `${s.topic || ''}_${s.difficulty || ''}`.toLocaleLowerCase('tr-TR'))
  );

  // Also read local study room badges if current user is this student
  let localStudyBadgeCount = Number(rawInput.localStudyBadgeCount || 0);
  const isViewingSelf =
    state?.currentUser &&
    (isSameStudent(state.currentUser.name || '', canonicalRosterName) ||
      isSameStudent(state.currentUser.username || '', canonicalRosterName));
  if (rawInput.localStudyBadgeCount === undefined && isViewingSelf && typeof localStorage !== 'undefined') {
    try {
      const savedBadges = JSON.parse(localStorage.getItem('mit_study_badges') || '{}');
      if (savedBadges && typeof savedBadges === 'object') {
        localStudyBadgeCount = Object.values(savedBadges).filter(Boolean).length;
      }
    } catch {
      // ignore
    }
  }

  // Part A: MİT Görevleri (10 puan)
  let mitTasksScore = 0;
  let mitTasksDesc = '';
  if (assignedMitTasks.length > 0) {
    const completedAssigned = assignedMitTasks.filter((task) => {
      const titleNorm = String(task.itemTitle || '').toLocaleLowerCase('tr-TR');
      if (task.assignMode === 'practice') {
        return studentMitMental.length > 0 || studentMitDiags.length > 0;
      }
      return studentMitSessions.some(
        (s) =>
          String(s.topic || '').toLocaleLowerCase('tr-TR').includes(titleNorm) ||
          titleNorm.includes(String(s.topic || '').toLocaleLowerCase('tr-TR'))
      );
    }).length;
    mitTasksScore = clamp((completedAssigned / assignedMitTasks.length) * 10, 0, 10);
    mitTasksDesc = `${completedAssigned}/${assignedMitTasks.length} atanan görev`;
  } else {
    // No explicit teacher task assigned yet: evaluate diagnostic test + mental math practice
    const diagPart = studentMitDiags.length > 0 ? 4 : 0;
    const mentalPart = clamp((studentMitMental.length / 15) * 6, 0, 6);
    mitTasksScore = clamp(diagPart + mentalPart, 0, 10);
    mitTasksDesc = `${studentMitDiags.length} tanı · ${studentMitMental.length} zihinden işlem`;
  }

  // Part B: Çalışma Odası (10 puan — 10 çalışma odası oturumu / rozeti = 10 tam puan)
  const studyRoomEffectiveCount = Math.max(
    studentMitSessions.length,
    completedStudyTopics.size,
    localStudyBadgeCount
  );
  const mitStudyRoomScore = clamp((studyRoomEffectiveCount / 10) * 10, 0, 10);
  const mitTotalScore = round2(clamp(mitTasksScore + mitStudyRoomScore, 0, 20));
  const mitDetail = `Görev: ${mitTasksDesc} · Çalışma Odası: ${studyRoomEffectiveCount}/10`;

  // =========================================================================
  // 8. GENEL KÜLTÜR (10 Puan)
  // =========================================================================
  const gkAssignments: any[] = Array.isArray(state?.gkAssignments) ? state.gkAssignments : [];
  const gkProgressObj: Record<string, any> =
    state?.gkProgress && typeof state.gkProgress === 'object' ? state.gkProgress : {};

  const myGkAssignments = gkAssignments.filter((a) => {
    if (!a) return false;
    if (a.targetType === 'class') {
      return !normClass || normalizeClassToken(a.targetClass || '') === normClass;
    }
    if (a.targetType === 'student') {
      return (
        isSameStudent(a.targetStudent || '', canonicalRosterName) ||
        (studentUsername && String(a.targetStudent || '').toLowerCase() === studentUsername.toLowerCase())
      );
    }
    return false;
  });

  const isGkCompleted = (assignment: any): boolean => {
    const testId = assignment?.testId;
    if (studentUserId && testId && gkProgressObj[`${studentUserId}_${testId}`]) return true;
    return Object.values(gkProgressObj).some((p: any) => {
      if (!p) return false;
      const matchesTest =
        (testId && String(p.testId || '') === String(testId)) ||
        (assignment?.id && String(p.assignmentId || '') === String(assignment.id));
      if (!matchesTest) return false;
      if (studentUserId && String(p.studentId || '') === String(studentUserId)) return true;
      if (p.studentName && isSameStudent(p.studentName, canonicalRosterName)) return true;
      return false;
    });
  };

  const gkDoneCount = myGkAssignments.filter(isGkCompleted).length;
  const gkScore =
    myGkAssignments.length > 0
      ? round2(clamp((gkDoneCount / myGkAssignments.length) * 10, 0, 10))
      : 0;
  const gkDetail =
    myGkAssignments.length > 0
      ? `${gkDoneCount}/${myGkAssignments.length} genel kültür görevi tamamlandı`
      : 'Atanmış genel kültür görevi yok';

  // =========================================================================
  // 9. MAKALE OKULU (20 Puan)
  //    - Makale Kütüphanesi: 20 çalışma = 7 puan
  //    - Sözel Mantık Atölyesi: 20 çalışma = 7 puan
  //    - Edebiyat Köşesi: 18 çalışma = 6 puan
  // =========================================================================
  // 9a. Makale Kütüphanesi (20 = 7p)
  const studentMakaleSubs = makaleSubmissions.filter(
    (s) =>
      (studentUserId && String(s.studentId || '') === String(studentUserId)) ||
      isSameStudent(s.studentName || '', canonicalRosterName)
  );
  const uniqueMakaleIds = new Set(studentMakaleSubs.map((s) => String(s.articleId)));
  const makaleCount = uniqueMakaleIds.size;
  const makaleLibraryScore = round2(clamp((makaleCount / 20) * 7, 0, 7));

  // 9b. Sözel Mantık Atölyesi (20 = 7p)
  const sozelScore = round2(clamp((sozelSolvedCount / 20) * 7, 0, 7));

  // 9c. Edebiyat Köşesi (18 = 6p)
  const edebiyatStudents: Record<string, EdebiyatStudentRecord> = edebiyatStore?.students || {};
  let edebiyatCompletedWorks = 0;
  const matchedEdebiyatRecords = Object.entries(edebiyatStudents).filter(([key, rec]) => {
    if (!rec) return false;
    if (studentUserId && (String(rec.studentId || '') === String(studentUserId) || key === normalizeSozelKey(studentUserId))) {
      return true;
    }
    return isSameStudent(rec.studentName || key, canonicalRosterName);
  });

  if (matchedEdebiyatRecords.length > 0) {
    const doneWorkIds = new Set<string>();
    let creativeCount = 0;
    matchedEdebiyatRecords.forEach(([, rec]) => {
      Object.entries(rec.works || {}).forEach(([wId, wp]) => {
        if (
          wp &&
          (wp.memorized ||
            wp.usedInWriting ||
            Boolean(wp.scenarioText && wp.scenarioText.trim().length > 0) ||
            Boolean(wp.usageExample && wp.usageExample.trim().length > 0) ||
            Boolean(wp.review))
        ) {
          doneWorkIds.add(wId);
        }
      });
      if (Array.isArray(rec.creativeWorks)) {
        creativeCount += rec.creativeWorks.filter((cw) => cw && (cw.content || cw.title)).length;
      }
    });
    edebiyatCompletedWorks = doneWorkIds.size + creativeCount;
  }
  const edebiyatScore = round2(clamp((edebiyatCompletedWorks / 18) * 6, 0, 6));

  const makaleOkuluScore = round2(clamp(makaleLibraryScore + sozelScore + edebiyatScore, 0, 20));
  const makaleOkuluDetail = `Makale ${makaleCount}/20 · Sözel ${sozelSolvedCount}/20 · Edebiyat ${edebiyatCompletedWorks}/18`;

  // =========================================================================
  // 10. HIZLI OKUMA (10 Puan) — 21 günlük program
  // =========================================================================
  const completed21Days = speedMetrics?.isCourse21Completed
    ? 21
    : clamp(Number(speedMetrics?.completedDaysCount || 0), 0, 21);
  const hizliOkumaScore = round2(clamp((completed21Days / 21) * 10, 0, 10));
  const resolvedLatestWpm = speedMetrics?.term2Wpm ?? speedMetrics?.term1Wpm ?? null;
  const hizliOkumaDetail = speedMetrics?.hasAnyRealData
    ? `${completed21Days}/21 gün tamamlandı${resolvedLatestWpm ? ` · ${resolvedLatestWpm} K/Dk` : ''}`
    : '21 günlük program henüz başlamadı';

  // =========================================================================
  // 11. PUSULA HAFTALIK ÇALIŞMA PLANI (4 Puan)
  // =========================================================================
  const pusulaPlanResult = computePusulaWeeklyPlanScore(pusulaProfile);
  const pusulaPlanScore = round2(clamp(pusulaPlanResult.scoreOutOf4, 0, 4));
  const pusulaPlanDetail =
    pusulaPlanResult.trackedWeeksCount > 0
      ? `%${pusulaPlanResult.averagePercent} yıl boyu ort. (${pusulaPlanResult.trackedWeeksCount} hafta · bu hafta ${pusulaPlanResult.currentWeekCompleted}/${pusulaPlanResult.currentWeekTotal})`
      : 'Henüz çalışma planı tamamlanması yok';

  // =========================================================================
  // 12. GRUP ÇALIŞMALARI / SOSYAL KULÜP (3 Puan)
  // =========================================================================
  const allClubs: any[] = Array.isArray(socialClubsFallback) ? socialClubsFallback : [];
  let clubTasksTotal = 0;
  let clubTasksCompleted = 0;
  let joinedClubsCount = 0;

  allClubs.forEach((club) => {
    if (!club) return;
    const isMember = Array.isArray(club.members)
      ? club.members.some(
          (m: any) =>
            (studentUserId && String(m?.userId || m?.id || '') === String(studentUserId)) ||
            (m?.name && isSameStudent(m.name, canonicalRosterName))
        )
      : false;
    if (isMember) joinedClubsCount++;

    const tasksList: any[] = Array.isArray(club.tasks) ? club.tasks : [];
    tasksList.forEach((t) => {
      if (!t) return;
      const matchesStudent =
        (studentUserId && String(t.studentId || '') === String(studentUserId)) ||
        (t.studentName && isSameStudent(t.studentName, canonicalRosterName));
      if (matchesStudent) {
        clubTasksTotal++;
        if (t.completed || t.status === 'completed' || Number(t.score || 0) > 0) {
          clubTasksCompleted++;
        }
      }
    });
  });

  const sosyalKulupScore =
    clubTasksTotal > 0 ? round2(clamp((clubTasksCompleted / clubTasksTotal) * 3, 0, 3)) : 0;
  const sosyalKulupDetail =
    clubTasksTotal > 0
      ? `${clubTasksCompleted}/${clubTasksTotal} kulüp görevi tamamlandı`
      : joinedClubsCount > 0
        ? `${joinedClubsCount} kulübe üye · görev bekleniyor`
        : 'Henüz kulüp görevi atanmadı';

  // =========================================================================
  // Assemble all 12 items (Total Max = 100 points)
  // =========================================================================
  const items: HolisticMetricItem[] = [
    {
      id: 'degerler',
      order: 1,
      label: 'Değerler Eğitimi',
      projectTag: 'ARİF',
      score: degerlerScore,
      maxScore: 8,
      percent: Math.round((degerlerScore / 8) * 100),
      detail: degerlerDetail,
      accent: 'blue',
    },
    {
      id: 'gelisim_karti',
      order: 2,
      label: 'Gelişim Kartı',
      projectTag: 'ARİF',
      score: gelisimScore,
      maxScore: 5,
      percent: Math.round((gelisimScore / 5) * 100),
      detail: gelisimDetail,
      accent: 'amber',
    },
    {
      id: 'davranis',
      order: 3,
      label: 'Davranış Notu',
      projectTag: 'ARİF',
      score: davranisScore,
      maxScore: 5,
      percent: Math.round((davranisScore / 5) * 100),
      detail: davranisDetail,
      accent: 'emerald',
    },
    {
      id: 'dijital_defter',
      order: 4,
      label: 'Dijital Defter',
      projectTag: 'ARİF',
      score: dijitalDefterScore,
      maxScore: 5,
      percent: Math.round((dijitalDefterScore / 5) * 100),
      detail: dijitalDefterDetail,
      accent: 'sky',
    },
    {
      id: 'kelimelik',
      order: 5,
      label: 'Kelimelik',
      projectTag: 'ALİM',
      score: kelimelikScore,
      maxScore: 5,
      percent: Math.round((kelimelikScore / 5) * 100),
      detail: kelimelikDetail,
      accent: 'teal',
    },
    {
      id: 'odevler',
      order: 6,
      label: 'Ödevler',
      projectTag: 'ALİM',
      score: odevlerScore,
      maxScore: 5,
      percent: Math.round((odevlerScore / 5) * 100),
      detail: odevlerDetail,
      accent: 'indigo',
    },
    {
      id: 'mit',
      order: 7,
      label: 'MİT Modülü',
      projectTag: 'ALİM',
      score: mitTotalScore,
      maxScore: 20,
      percent: Math.round((mitTotalScore / 20) * 100),
      detail: mitDetail,
      accent: 'violet',
      subMetrics: [
        {
          label: 'MİT Görevleri',
          score: round2(mitTasksScore),
          maxScore: 10,
          detail: mitTasksDesc,
        },
        {
          label: 'Çalışma Odası',
          score: round2(mitStudyRoomScore),
          maxScore: 10,
          detail: `${studyRoomEffectiveCount}/10 oturum`,
        },
      ],
    },
    {
      id: 'genel_kultur',
      order: 8,
      label: 'Genel Kültür',
      projectTag: 'ARİF',
      score: gkScore,
      maxScore: 10,
      percent: Math.round((gkScore / 10) * 100),
      detail: gkDetail,
      accent: 'cyan',
    },
    {
      id: 'makale_okulu',
      order: 9,
      label: 'Makale Okulu',
      projectTag: 'ALİM',
      score: makaleOkuluScore,
      maxScore: 20,
      percent: Math.round((makaleOkuluScore / 20) * 100),
      detail: makaleOkuluDetail,
      accent: 'emerald',
      subMetrics: [
        {
          label: 'Makale Kütüphanesi',
          score: makaleLibraryScore,
          maxScore: 7,
          detail: `${makaleCount}/20 çalışma`,
        },
        {
          label: 'Sözel Mantık Atölyesi',
          score: sozelScore,
          maxScore: 7,
          detail: `${sozelSolvedCount}/20 çalışma`,
        },
        {
          label: 'Edebiyat Köşesi',
          score: edebiyatScore,
          maxScore: 6,
          detail: `${edebiyatCompletedWorks}/18 eser`,
        },
      ],
    },
    {
      id: 'hizli_okuma',
      order: 10,
      label: 'Hızlı Okuma',
      projectTag: 'ALİM',
      score: hizliOkumaScore,
      maxScore: 10,
      percent: Math.round((hizliOkumaScore / 10) * 100),
      detail: hizliOkumaDetail,
      accent: 'orange',
    },
    {
      id: 'pusula_plan',
      order: 11,
      label: 'Pusula Haftalık Çalışma Planı',
      projectTag: 'PUSULA',
      score: pusulaPlanScore,
      maxScore: 4,
      percent: Math.round((pusulaPlanScore / 4) * 100),
      detail: pusulaPlanDetail,
      accent: 'purple',
    },
    {
      id: 'sosyal_kulup',
      order: 12,
      label: 'Grup Çalışmaları / Sosyal Kulüp',
      projectTag: 'ARİF',
      score: sosyalKulupScore,
      maxScore: 3,
      percent: Math.round((sosyalKulupScore / 3) * 100),
      detail: sosyalKulupDetail,
      accent: 'rose',
    },
  ];

  const customWeights = rawInput.weights || state?.arifModuleSettings?.holisticWeights || null;
  const resolvedItems: HolisticMetricItem[] = customWeights
    ? (() => {
        const weightSum = items.reduce((acc, item) => {
          const w = Number(customWeights[item.id]);
          return acc + (Number.isFinite(w) && w >= 0 ? w : item.maxScore);
        }, 0);
        if (Math.abs(weightSum - 100) > 0.2) return items;
        return items.map((item) => {
          const customMaxRaw = Number(customWeights[item.id]);
          const customMax = Number.isFinite(customMaxRaw) && customMaxRaw >= 0 ? round2(customMaxRaw) : item.maxScore;
          if (Math.abs(customMax - item.maxScore) < 0.001) return item;
          const ratio = item.maxScore > 0 ? clamp(item.score / item.maxScore, 0, 1) : 0;
          const scaledScore = customMax > 0 ? round2(clamp(ratio * customMax, 0, customMax)) : 0;
          const subScale = item.maxScore > 0 ? customMax / item.maxScore : 0;
          const scaledSubMetrics = item.subMetrics?.map((sm) => {
            const smMax = round2(sm.maxScore * subScale);
            const smRatio = sm.maxScore > 0 ? clamp(sm.score / sm.maxScore, 0, 1) : 0;
            return {
              ...sm,
              maxScore: smMax,
              score: smMax > 0 ? round2(clamp(smRatio * smMax, 0, smMax)) : 0,
            };
          });
          return {
            ...item,
            maxScore: customMax,
            score: scaledScore,
            percent: customMax > 0 ? Math.round((scaledScore / customMax) * 100) : 0,
            ...(scaledSubMetrics ? { subMetrics: scaledSubMetrics } : {}),
          };
        });
      })()
    : items;

  const totalScore = round2(
    clamp(
      resolvedItems.reduce((sum, item) => sum + item.score, 0),
      0,
      100
    )
  );

  return {
    studentName: canonicalRosterName,
    className: resolvedClass,
    totalScore,
    maxScore: 100,
    completionPercent: Math.round(totalScore),
    items: resolvedItems,
    computedAt: new Date().toISOString(),
  };
}
