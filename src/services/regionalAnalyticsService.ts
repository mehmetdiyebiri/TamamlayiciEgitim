import { collection, doc, getDoc, getDocs, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { calculateHafizlikStats, calculateYuzundenHatimStats, getDayLessons } from '../utils/rahleData';
import { calculateSureDuaStudentStats } from '../utils/sureDuaData';

export type ModuleKey = 'arif' | 'alim' | 'pusula' | 'rahle';

export type RegionalPeriodKey = 'last_7_days' | 'last_30_days' | 'term_1' | 'term_2' | 'full_year';

export const REGIONAL_PERIOD_OPTIONS: {
  key: RegionalPeriodKey;
  label: string;
  shortLabel: string;
  prevLabel: string;
}[] = [
  { key: 'last_7_days', label: 'Son 7 Gün', shortLabel: '7 Gün', prevLabel: 'önceki 7 güne göre' },
  { key: 'last_30_days', label: 'Son 30 Gün', shortLabel: '30 Gün', prevLabel: 'önceki 30 güne göre' },
  { key: 'term_1', label: '1. Dönem', shortLabel: '1. Dönem', prevLabel: 'önceki döneme göre' },
  { key: 'term_2', label: '2. Dönem', shortLabel: '2. Dönem', prevLabel: '1. döneme göre' },
  { key: 'full_year', label: 'Tüm Eğitim Yılı', shortLabel: 'Tüm Yıl', prevLabel: 'önceki 30 güne göre' },
];

export interface SchoolTimelineEvents {
  homework: { ts: number; completed: boolean }[];
  erdem: { ts: number }[];
  lgsExams: { ts: number; score: number; net: number }[];
  writtenExams: { ts: number; score: number; passRate: number; enteredCount: number; term: string }[];
  makale: { ts: number; passed: boolean }[];
  hizliOkuma: { ts: number; wpm: number }[];
  rahleEntries: { ts: number; pages: number; lessons: number }[];
  behaviorGreen: { ts: number }[];
  behaviorYellow: { ts: number }[];
  behaviorRed: { ts: number }[];
  guidanceResponses: { ts: number }[];
}

export interface MonthlyTrendPoint {
  monthKey: string;
  label: string;
  shortLabel: string;
  homeworkRate: number | null;
  homeworkCount: number;
  lgsAvgNet: number | null;
  lgsExamCount: number;
  hizliOkumaWpm: number | null;
  hizliSessionCount: number;
  rahleJuzProgress: number | null;
  rahleLessonCount: number;
}

export interface MetricDelta {
  hasComparison: boolean;
  direction: 'up' | 'down' | 'flat' | 'none';
  percentChange: number;
  absoluteChange: number;
  formatted: string;
  comparisonLabel: string;
}

export interface RegionalKpiDeltas {
  activeRecords: MetricDelta;
  lgsScore: MetricDelta;
  writtenScore: MetricDelta;
  behaviorAlerts: MetricDelta;
  homeworkRate: MetricDelta;
  lgsNet: MetricDelta;
  hizliWpm: MetricDelta;
  rahleJuz: MetricDelta;
  comparisonLabel: string;
}

export type SchoolLevelValue = 'ilkokul' | 'ortaokul' | 'lise' | 'imam_hatip' | 'ozel_egitim';
export type SchoolLevelKey = 'all' | SchoolLevelValue;

export const SCHOOL_LEVEL_OPTIONS: { key: SchoolLevelKey; label: string }[] = [
  { key: 'all', label: 'Tüm Okul Türleri' },
  { key: 'ilkokul', label: 'İlkokul' },
  { key: 'ortaokul', label: 'Ortaokul' },
  { key: 'lise', label: 'Lise' },
  { key: 'imam_hatip', label: 'İmam Hatip / Hafızlık' },
  { key: 'ozel_egitim', label: 'Özel Eğitim' },
];

export interface SchoolInsightItem {
  title: string;
  metric: string;
  detail: string;
  module: string;
}

export interface SubjectNetAverages {
  tur: number;
  sos: number;
  din: number;
  ing: number;
  mat: number;
  fen: number;
}

export interface SchoolExamBreakdown {
  examName: string;
  examKey: string;
  type: 'LGS' | 'TYT' | 'AYT' | 'OTHER';
  date: string;
  participantCount: number;
  avgScore: number;
  avgTotalNet: number;
  subjects: SubjectNetAverages;
}

export interface SchoolWrittenExamSummary {
  id: string;
  subject: string;
  className: string;
  examNumber: string;
  teacherName: string;
  term: string;
  enteredCount: number;
  absentCount: number;
  avgScore: number;
  passRate: number;
  outcomeCount: number;
}

export interface OutcomeGapRecord {
  schoolId: string;
  schoolName: string;
  districtName: string;
  subject: string;
  className: string;
  outcome: string;
  avgRate: number;
  studentCount: number;
  examCount: number;
}

export interface SchoolRealMetrics {
  schoolId: string;
  schoolName: string;
  districtId?: string;
  districtName: string;
  schoolLevel: SchoolLevelValue;
  schoolLevelLabel: string;
  isSpecialEducation: boolean;
  activeProjects: ModuleKey[];
  schoolPrincipal: string;
  studentCount: number;
  teacherCount: number;
  classCount: number;
  hasAnyData: boolean;
  activeDataModuleCount: number;
  dataModules: string[];
  activeProjectsWithDataCount: number;
  activeProjectsTotalCount: number;
  dataCompletenessRate: number;
  lastDataEntryAt: string | null;
  daysSinceLastEntry: number | null;
  lastFetchedAt: string;

  pusula: {
    active: boolean;
    hasData: boolean;
    coachedStudentCount: number;
    studentsWithExamCount: number;
    totalExamRecords: number;
    lgsExamCount: number;
    lgsAvgScore: number;
    lgsAvgTotalNet: number;
    lgsSubjects: SubjectNetAverages;
    tytExamCount: number;
    tytAvgNet: number;
    aytExamCount: number;
    aytAvgNet: number;
    weeklyQuestionGoalAvg: number;
    coachingNoteCount: number;
    weeklyPlanCount: number;
    examBreakdowns: SchoolExamBreakdown[];
  };

  writtenExams: {
    hasData: boolean;
    examCount: number;
    totalStudentEntries: number;
    avgScore: number;
    passRate: number;
    feedbackCount: number;
    studiedFeedbackRate: number;
    exams: SchoolWrittenExamSummary[];
    outcomeGaps: OutcomeGapRecord[];
    allOutcomes: OutcomeGapRecord[];
  };

  alim: {
    active: boolean;
    hasData: boolean;
    kelimelikActiveStudents: number;
    kelimelikTotalCorrect: number;
    kelimelikAvgCorrect: number;
    makaleSubmissionCount: number;
    makalePassedCount: number;
    makalePassRate: number;
    makaleUniqueStudents: number;
    makaleAvgMinutes: number;
    makaleAvgScore: number;
    makaleScoredCount: number;
    edebiyatActiveStudents: number;
    edebiyatMemorizedCount: number;
    edebiyatScenarioCount: number;
    edebiyatCreativeCount: number;
    edebiyatCompletedCount: number;
    edebiyatShowcaseCount: number;
    edebiyatAvgScore: number;
    edebiyatReviewedCount: number;
    hizliOkumaStudentCount: number;
    hizliOkumaAvgWpm: number;
    hizliOkumaAvgComp: number;
    hizliOkumaTotalExercises: number;
    mitReportCount: number;
    mitDiagnosticStudentCount: number;
    mitDiagnosticCompletionRate: number;
    mitMathCount: number;
    mitMathAccuracy: number;
    mitMathSuccessAvg: number;
    mitMathScoredItems: number;
    mitStudyCount: number;
    bepDocCount: number;
    bepStudentCount: number;
    bepTotalGoals: number;
    bepCompletedGoals: number;
    bepCompletionRate: number;
  };

  arif: {
    active: boolean;
    hasData: boolean;
    portfolioCount: number;
    erdemActivityCount: number;
    erdemAvgScore: number;
    assignmentCount: number;
    homeworkCompletedCount: number;
    homeworkTotalRecords: number;
    homeworkRate: number;
    gkAssignmentCount: number;
    gkCompletedCount: number;
    gkTotalRecords: number;
    gkRate: number;
    teacherPerfTeacherCount: number;
    teacherPerfActivityCount: number;
    socialClubCount: number;
    ideaCount: number;
  };

  rahle: {
    active: boolean;
    hasData: boolean;
    hafizCandidateCount: number;
    activeProfileCount: number;
    totalMemorizedPages: number;
    avgCompletedJuz: number;
    cigCount: number;
    piskinCount: number;
    donusCount: number;
    icazetCount: number;
    totalLessonsGiven: number;
    avgLessonScore: number;
    sureDuaStudentCount: number;
    sureDuaCompletionRate: number;
    sureDuaCompletedItemsTotal: number;
    yuzundenStudentCount: number;
    yuzundenPrepRate: number;
  };

  attendanceAndGuidance: {
    hasData: boolean;
    trackedAttendanceCount: number;
    devamEdenCount: number;
    surekliDevamsizCount: number;
    kayitDondurduCount: number;
    nakilCount: number;
    absenteeismRate: number;
    greenCardCount: number;
    yellowCardCount: number;
    redCardCount: number;
    totalBehaviorLogs: number;
    guidanceFormCount: number;
    guidanceResponseCount: number;
    guidanceFormTitles: string[];
    attentionLevel: 'Veri Yok' | 'Normal' | 'Takip Önerilir' | 'Öncelikli';
    attentionReason: string;
  };

  timeline: SchoolTimelineEvents;
}

export interface RegionalMacroSummary {
  schoolCount: number;
  schoolsWithDataCount: number;
  schoolsWithoutDataCount: number;
  avgDataCompletenessRate: number;
  passive15DaysCount: number;
  passive30DaysCount: number;
  totalStudents: number;
  totalTeachers: number;
  totalClasses: number;

  // PUSULA
  pusulaDataSchools: number;
  lgsDataSchools: number;
  totalExamRecords: number;
  avgLgsScore: number;
  avgLgsNet: number;
  avgLgsSubjects: SubjectNetAverages;
  avgTytNet: number;
  avgAytNet: number;
  tytDataSchools: number;
  aytDataSchools: number;
  totalCoachedStudents: number;

  // Yazılı Analiz
  writtenExamDataSchools: number;
  totalWrittenExams: number;
  totalWrittenStudentEntries: number;
  avgWrittenScore: number;
  avgWrittenPassRate: number;
  totalFeedbackDocs: number;

  // ALİM
  alimDataSchools: number;
  totalKelimelikCorrect: number;
  makaleDataSchools: number;
  totalMakaleSubmissions: number;
  avgMakalePassRate: number;
  edebiyatDataSchools: number;
  totalEdebiyatMemorized: number;
  totalEdebiyatCreative: number;
  totalEdebiyatCompleted: number;
  avgEdebiyatScore: number;
  edebiyatScoredSchools: number;
  avgHizliOkumaWpm: number;
  hizliOkumaDataSchools: number;
  mitDataSchools: number;
  totalMitRecords: number;
  totalMitDiagnosticStudents: number;
  mitDiagnosticDataSchools: number;
  avgMitDiagnosticRate: number;
  mitMathDataSchools: number;
  avgMitMathSuccessAvg: number;
  totalBepStudents: number;
  avgBepCompletionRate: number;
  bepDataSchools: number;

  // ARİF
  arifDataSchools: number;
  totalErdemActivities: number;
  avgHomeworkRate: number;
  homeworkDataSchools: number;
  avgGkRate: number;
  gkDataSchools: number;
  totalTeacherPerfActivities: number;
  totalSocialClubs: number;
  totalIdeas: number;

  // RAHLE
  rahleDataSchools: number;
  totalHafizCandidates: number;
  avgCompletedJuz: number;
  totalIcazet: number;
  totalRahleLessons: number;
  sureDuaDataSchools: number;
  totalSureDuaStudents: number;
  avgSureDuaCompletionRate: number;
  yuzundenDataSchools: number;
  totalYuzundenStudents: number;
  avgYuzundenPrepRate: number;

  // Devam, Davranış & Rehberlik
  attendanceDataSchools: number;
  totalDevamEden: number;
  totalSurekliDevamsiz: number;
  totalKayitDondurdu: number;
  totalNakil: number;
  avgAbsenteeismRate: number;
  totalGreenCards: number;
  totalYellowCards: number;
  totalRedCards: number;
  totalGuidanceForms: number;
  totalGuidanceResponses: number;
  priorityAttentionSchools: number;
}

export interface DistrictRealSummary {
  id: string;
  name: string;
  schools: SchoolRealMetrics[];
  schoolsWithData: number;
  activeDataSchoolRate: number;
  avgDataCompletenessRate: number;
  passive15DaysCount: number;
  passive30DaysCount: number;
  studentCount: number;
  teacherCount: number;
  classCount: number;
  arifDataSchools: number;
  avgArifHomeworkRate: number;
  totalArifErdemActivities: number;
  alimDataSchools: number;
  avgAlimMakalePassRate: number;
  totalAlimKelimelikCorrect: number;
  pusulaDataSchools: number;
  avgLgsScore: number;
  avgLgsNet: number;
  lgsSchoolCount: number;
  avgWrittenScore: number;
  writtenSchoolCount: number;
  totalMakaleSubmissions: number;
  rahleDataSchools: number;
  totalHafizCandidates: number;
  avgCompletedJuz: number;
  totalRahleLessons: number;
  totalSurekliDevamsiz: number;
  totalRedCards: number;
  totalGuidanceResponses: number;
}

export interface RegionalOutcomeGap {
  subject: string;
  outcome: string;
  avgRate: number;
  totalStudents: number;
  schoolCount: number;
  examCount: number;
  schools: string[];
}

export interface RegionalExamOption {
  examKey: string;
  examName: string;
  type: 'LGS' | 'TYT' | 'AYT' | 'OTHER';
  schoolCount: number;
  totalParticipants: number;
}

const RESERVED_SCHOOL_DATA_KEYS = new Set([
  'categories',
  'tasks',
  'successDescriptions',
  'remedialTasks',
  'remedialProblems',
  'uncompletedReasons',
  'classes',
  'devCardConfig',
  'teacherPerfConfig',
  'behaviorConfig',
  'classOrder',
  'hafizlikStudents',
  'rahleClasses',
  'rahleClassOrder',
  'rahleClassGenders',
  'rahleOnlyStudents',
  'studentGenders',
  'studentAttendanceStatuses',
  'classAdvisors',
  'schoolPrincipal',
  'vicePrincipals',
]);

const round1 = (val: number): number => (Number.isFinite(val) ? Number(val.toFixed(1)) : 0);
const round2 = (val: number): number => (Number.isFinite(val) ? Number(val.toFixed(2)) : 0);

const normalizeTr = (str: string): string =>
  String(str || '')
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .trim();

const matchLgsSubjectKey = (rawKey: string): keyof SubjectNetAverages | null => {
  const k = normalizeTr(rawKey);
  if (!k) return null;
  if (k.includes('turkce') || k === 'tur' || k.startsWith('turk')) return 'tur';
  if (k.includes('matematik') || k === 'mat') return 'mat';
  if (k.includes('fen')) return 'fen';
  if (k.includes('inkilap') || k.includes('sosyal') || k.includes('tarih') || k === 'sos') return 'sos';
  if (k.includes('din') || k.includes('dkab')) return 'din';
  if (k.includes('ingilizce') || k.includes('yabanci') || k === 'ing') return 'ing';
  return null;
};

const estimateLgsScore = (s: SubjectNetAverages): number => {
  const raw = 194.75 + s.tur * 4.34 + s.mat * 4.25 + s.fen * 4.12 + s.sos * 1.66 + s.din * 1.89 + s.ing * 1.5;
  return round2(Math.max(100, Math.min(500, raw)));
};

const normalizeExamKey = (name: string): string =>
  normalizeTr(name).replace(/[^a-z0-9]+/g, ' ').trim();

const MIN_VALID_TS_MS = Date.UTC(2020, 0, 1);

export function parseTimestampMs(val: any): number | null {
  if (val === null || val === undefined || val === '') return null;
  let ms: number | null = null;

  if (typeof val === 'number') {
    if (Number.isFinite(val)) {
      ms = val > 1e12 ? val : val > 1e9 ? val * 1000 : null;
    }
  } else if (val instanceof Date) {
    ms = val.getTime();
  } else if (typeof val === 'object') {
    if (typeof val.toMillis === 'function') {
      try {
        ms = val.toMillis();
      } catch {
        ms = null;
      }
    } else if (typeof val.seconds === 'number') {
      ms = val.seconds * 1000;
    } else if (typeof val._seconds === 'number') {
      ms = val._seconds * 1000;
    }
  } else if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return null;

    // Match Turkish date formats: DD.MM.YYYY or DD/MM/YYYY (with optional HH:mm)
    const trMatch = trimmed.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})(?:[\sT]+(\d{1,2}):(\d{2}))?/);
    if (trMatch) {
      const day = Number(trMatch[1]);
      const month = Number(trMatch[2]);
      const year = Number(trMatch[3]);
      const hour = trMatch[4] ? Number(trMatch[4]) : 12;
      const minute = trMatch[5] ? Number(trMatch[5]) : 0;
      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        ms = new Date(year, month - 1, day, hour, minute).getTime();
      }
    } else {
      // Match YYYY-MM-DD (avoid UTC midnight shifting back a day in local TZ)
      const isoDateOnly = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (isoDateOnly) {
        ms = new Date(
          Number(isoDateOnly[1]),
          Number(isoDateOnly[2]) - 1,
          Number(isoDateOnly[3]),
          12,
          0
        ).getTime();
      } else {
        const parsed = Date.parse(trimmed);
        if (Number.isFinite(parsed)) {
          ms = parsed;
        }
      }
    }
  }

  if (ms === null || !Number.isFinite(ms)) return null;
  const maxValidMs = Date.now() + 7 * 86_400_000;
  if (ms < MIN_VALID_TS_MS || ms > maxValidMs) return null;
  return ms;
}

export function isSchoolPassive(m: SchoolRealMetrics, thresholdDays: number): boolean {
  if (!m.lastDataEntryAt || m.daysSinceLastEntry === null) return true;
  return m.daysSinceLastEntry >= thresholdDays;
}

export function formatLastDataEntryDateOnly(iso: string | null): string {
  if (!iso) return 'Veri Girişi Yok';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return 'Veri Girişi Yok';
  return new Date(ms).toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function formatLastDataEntry(iso: string | null, days: number | null): string {
  if (!iso) return 'Veri Girişi Yok';
  const dateStr = formatLastDataEntryDateOnly(iso);
  if (days === null) return dateStr;
  if (days <= 0) return `${dateStr} (Bugün)`;
  if (days === 1) return `${dateStr} (Dün)`;
  return `${dateStr} (${days} gün önce)`;
}

// Module-level cache to avoid repetitive Firestore reads across tab switches
const datasetCache = new Map<string, { fetchedAt: number; data: Record<string, SchoolRealMetrics> }>();
const CACHE_TTL_MS = 1000 * 60 * 5; // 5 minutes

interface SharedCollectionsBundle {
  makaleBySchool: Record<string, any[]>;
  mitReportsBySchool: Record<string, any[]>;
  mitMathBySchool: Record<string, any[]>;
  mitStudyBySchool: Record<string, any[]>;
  hizliProfilesBySchool: Record<string, any[]>;
}

async function fetchSharedCollectionsOnce(): Promise<SharedCollectionsBundle> {
  const bundle: SharedCollectionsBundle = {
    makaleBySchool: {},
    mitReportsBySchool: {},
    mitMathBySchool: {},
    mitStudyBySchool: {},
    hizliProfilesBySchool: {},
  };

  const pushTo = (map: Record<string, any[]>, schoolId: string, item: any) => {
    const key = schoolId || 'default';
    if (!map[key]) map[key] = [];
    map[key].push(item);
  };

  await Promise.all([
    // 1. Makale Okulu submissions
    (async () => {
      try {
        const snap = await getDocs(collection(db, 'makale_submissions'));
        snap.forEach((d) => {
          if (d.id.startsWith('sub-seed-')) return;
          const data = d.data();
          if (!data) return;
          pushTo(bundle.makaleBySchool, data.schoolId || 'default', { id: d.id, ...data });
        });
      } catch {}
    })(),
    // 2. MIT diagnostic reports
    (async () => {
      try {
        const snap = await getDocs(collection(db, 'mit_diagnostic_reports'));
        snap.forEach((d) => {
          const data = d.data();
          if (data) pushTo(bundle.mitReportsBySchool, data.schoolId || 'default', { id: d.id, ...data });
        });
      } catch {}
    })(),
    // 3. MIT mental math results
    (async () => {
      try {
        const snap = await getDocs(collection(db, 'mit_mental_math_results'));
        snap.forEach((d) => {
          const data = d.data();
          if (data) pushTo(bundle.mitMathBySchool, data.schoolId || 'default', { id: d.id, ...data });
        });
      } catch {}
    })(),
    // 4. MIT study sessions
    (async () => {
      try {
        const snap = await getDocs(collection(db, 'mit_study_sessions'));
        snap.forEach((d) => {
          const data = d.data();
          if (data) pushTo(bundle.mitStudyBySchool, data.schoolId || 'default', { id: d.id, ...data });
        });
      } catch {}
    })(),
    // 5. Legacy shared hizliOkumaProfiles
    (async () => {
      try {
        const snap = await getDocs(collection(db, 'hizliOkumaProfiles'));
        snap.forEach((d) => {
          const data = d.data();
          if (data) pushTo(bundle.hizliProfilesBySchool, data.schoolId || 'default', { id: d.id, ...data });
        });
      } catch {}
    })(),
  ]);

  return bundle;
}

async function fetchPusulaProfilesForSchool(
  schoolId: string
): Promise<{ profiles: Record<string, any>; updatedAt: any }> {
  try {
    const snap = await getDoc(doc(db, 'pusula_coaching', schoolId));
    if (!snap.exists()) return { profiles: {}, updatedAt: null };
    const data = snap.data() || {};
    const updatedAt = data.updatedAt || data.lastUpdated || null;

    if (Array.isArray(data.profilesChunks) && data.profilesChunks.length > 0) {
      let allChunks: string[] = [...data.profilesChunks];
      const overflowCount = Number(data.overflowDocCount || 0);
      if (overflowCount > 0) {
        const partSnaps = await Promise.all(
          Array.from({ length: overflowCount }, (_, idx) =>
            getDoc(doc(db, 'pusula_coaching', `${schoolId}_part_${idx + 1}`)).catch(() => null)
          )
        );
        partSnaps.forEach((ps) => {
          if (ps && ps.exists()) {
            const pChunks = ps.data()?.profilesChunks;
            if (Array.isArray(pChunks)) {
              allChunks = allChunks.concat(pChunks);
            }
          }
        });
      }
      try {
        const parsed = JSON.parse(allChunks.join(''));
        if (parsed && typeof parsed === 'object') return { profiles: parsed, updatedAt };
      } catch {}
    }

    if (typeof data.profilesJson === 'string' && data.profilesJson.trim()) {
      try {
        const parsed = JSON.parse(data.profilesJson);
        if (parsed && typeof parsed === 'object') return { profiles: parsed, updatedAt };
      } catch {}
    }

    if (data.profiles && typeof data.profiles === 'object') {
      return { profiles: data.profiles, updatedAt };
    }
  } catch {}
  return { profiles: {}, updatedAt: null };
}

async function fetchSchoolRealMetrics(
  school: any,
  districtName: string,
  shared: SharedCollectionsBundle
): Promise<SchoolRealMetrics> {
  const schoolId: string = school.id;
  const isDef = schoolId === 'default';
  const sysCol = isDef ? 'system' : `system_${schoolId}`;
  const userCol = isDef ? 'users' : `users_${schoolId}`;
  const portCol = `portfolios_${schoolId}`;
  const legacyPortCol = isDef ? 'portfolios' : null;
  const legacyActCol = `activities_${schoolId}`;
  const assignCol = isDef ? 'assignments' : `assignments_${schoolId}`;
  const hwProgCol = isDef ? 'homework_progress' : `homework_progress_${schoolId}`;
  const gkAssignCol = isDef ? 'gk_assignments' : `gk_assignments_${schoolId}`;
  const gkProgCol = isDef ? 'gk_progress' : `gk_progress_${schoolId}`;
  const teacherPerfCol = isDef ? 'teacher_performances' : `teacher_performances_${schoolId}`;
  const clubsCol = isDef ? 'social_clubs' : `social_clubs_${schoolId}`;
  const ideasCol = isDef ? 'ideas' : `ideas_${schoolId}`;
  const sinavCol = isDef ? 'sinav_analizleri' : `sinav_analizleri_${schoolId}`;
  const donutCol = isDef ? 'sinav_donuts' : `sinav_donuts_${schoolId}`;
  const formAssignCol = isDef ? 'form_assignments' : `form_assignments_${schoolId}`;
  const guidanceRespCol = isDef ? 'guidance_responses' : `guidance_responses_${schoolId}`;
  const hizliCol = isDef ? 'hizli_okuma_records' : `hizli_okuma_records_${schoolId}`;
  const rahlePerStudentCol = isDef ? 'rahle_profiles' : `rahle_profiles_${schoolId}`;

  const activeProjects: ModuleKey[] = school.isSpecialEducation
    ? ['alim']
    : Array.isArray(school.activeProjects) && school.activeProjects.length > 0
    ? school.activeProjects
    : ['arif', 'alim', 'pusula', 'rahle'];

  const safeGetDocs = async (colName: string) => {
    try {
      return await getDocs(collection(db, colName));
    } catch {
      return null;
    }
  };

  const safeGetDoc = async (colName: string, docId: string) => {
    try {
      return await getDoc(doc(db, colName, docId));
    } catch {
      return null;
    }
  };

  const [
    sysSnap,
    usersSnap,
    portfoliosSnap,
    legacyPortfoliosSnap,
    legacyActivitiesSnap,
    assignmentsSnap,
    hwProgSnap,
    gkAssignSnap,
    gkProgSnap,
    teacherPerfSnap,
    clubsSnap,
    ideasSnap,
    sinavSnap,
    donutSnap,
    formAssignSnap,
    guidanceRespSnap,
    edebiyatSnap,
    hizliSnap,
    rahlePerStudentSnap,
    rahleLegacySnap,
    rahleSureDuaSnap,
    pusulaFetchResult,
  ] = await Promise.all([
    safeGetDocs(sysCol),
    safeGetDocs(userCol),
    safeGetDocs(portCol),
    legacyPortCol ? safeGetDocs(legacyPortCol) : Promise.resolve(null),
    safeGetDocs(legacyActCol),
    safeGetDocs(assignCol),
    safeGetDocs(hwProgCol),
    safeGetDocs(gkAssignCol),
    safeGetDocs(gkProgCol),
    safeGetDocs(teacherPerfCol),
    safeGetDocs(clubsCol),
    safeGetDocs(ideasCol),
    safeGetDocs(sinavCol),
    safeGetDocs(donutCol),
    safeGetDocs(formAssignCol),
    safeGetDocs(guidanceRespCol),
    safeGetDoc('edebiyat_school_data', schoolId),
    safeGetDocs(hizliCol),
    safeGetDocs(rahlePerStudentCol),
    safeGetDoc('rahle_hafizlik', schoolId),
    safeGetDoc('rahle_sure_dua', schoolId),
    fetchPusulaProfilesForSchool(schoolId),
  ]);

  const pusulaProfiles = pusulaFetchResult?.profiles || {};
  const pusulaDocUpdatedAt = pusulaFetchResult?.updatedAt || null;

  let maxDataTimestampMs: number | null = null;
  const trackTs = (val: any) => {
    const ms = parseTimestampMs(val);
    if (ms !== null && (maxDataTimestampMs === null || ms > maxDataTimestampMs)) {
      maxDataTimestampMs = ms;
    }
  };
  const firstValidTs = (...vals: any[]): number | null => {
    for (const v of vals) {
      const ms = parseTimestampMs(v);
      if (ms !== null) return ms;
    }
    return null;
  };

  const timeline: SchoolTimelineEvents = {
    homework: [],
    erdem: [],
    lgsExams: [],
    writtenExams: [],
    makale: [],
    hizliOkuma: [],
    rahleEntries: [],
    behaviorGreen: [],
    behaviorYellow: [],
    behaviorRed: [],
    guidanceResponses: [],
  };

  // --- 1. SYSTEM (schoolData, teacherConfig, BEP docs) ---
  let schoolData: any = null;
  let teacherConfigCount = 0;
  let bepDocCount = 0;
  const bepStudentSet = new Set<string>();
  let bepTotalGoals = 0;
  let bepCompletedGoals = 0;

  if (sysSnap) {
    sysSnap.forEach((d) => {
      if (d.id === 'schoolData') {
        schoolData = d.data();
      } else if (d.id === 'teacherConfig') {
        const tData = d.data();
        if (Array.isArray(tData?.teachers)) {
          teacherConfigCount = tData.teachers.length;
        }
      } else if (d.id.startsWith('bep_')) {
        const bData = d.data();
        bepDocCount++;
        trackTs(bData?.updatedAt);
        trackTs(bData?.createdAt);
        trackTs(bData?.date);
        const studentKey = bData?.studentName || d.id.split('_')[1] || d.id;
        bepStudentSet.add(String(studentKey));
        const goalsArr = Array.isArray(bData?.goals) ? bData.goals : [];
        goalsArr.forEach((g: any) => {
          const ltgs = Array.isArray(g?.longTermGoals) ? g.longTermGoals : [];
          ltgs.forEach((ltg: any) => {
            const stgs = Array.isArray(ltg?.shortTermGoals) ? ltg.shortTermGoals : [];
            stgs.forEach((stg: any) => {
              if (!stg) return;
              bepTotalGoals++;
              const st = normalizeTr(String(stg.status || ''));
              if (st === 'yeterli' || st === 'kazandi' || st === 'tamamlandi' || st === 'evet' || st === 'basarili') {
                bepCompletedGoals++;
              }
            });
          });
        });
      }
    });
  }

  let classCount = 0;
  const classNames: string[] = [];
  const rosterStudents = new Set<string>();
  let schoolPrincipal = '';
  let hafizlikStudentsCount = 0;
  let trackedAttendanceCount = 0;
  let devamEdenCount = 0;
  let surekliDevamsizCount = 0;
  let kayitDondurduCount = 0;
  let nakilCount = 0;

  if (schoolData && typeof schoolData === 'object') {
    schoolPrincipal = typeof schoolData.schoolPrincipal === 'string' ? schoolData.schoolPrincipal : '';
    if (Array.isArray(schoolData.hafizlikStudents)) {
      hafizlikStudentsCount = schoolData.hafizlikStudents.filter(Boolean).length;
    }

    Object.entries(schoolData).forEach(([key, val]) => {
      if (!RESERVED_SCHOOL_DATA_KEYS.has(key) && Array.isArray(val)) {
        classCount++;
        classNames.push(key);
        val.forEach((stu) => {
          if (typeof stu === 'string' && stu.trim()) {
            rosterStudents.add(stu.trim());
          }
        });
      }
    });

    const attMap = schoolData.studentAttendanceStatuses;
    if (attMap && typeof attMap === 'object') {
      Object.values(attMap).forEach((rawStatus: any) => {
        const st = String(rawStatus || '').trim();
        if (!st) return;
        trackedAttendanceCount++;
        const norm = normalizeTr(st);
        if (norm.includes('devamsiz')) surekliDevamsizCount++;
        else if (norm.includes('dondur')) kayitDondurduCount++;
        else if (norm.includes('nakil')) nakilCount++;
        else devamEdenCount++;
      });
    }
  }

  // --- 2. USERS & KELİMELİK ---
  let userStudentCount = 0;
  let userTeacherCount = 0;
  let kelimelikActiveStudents = 0;
  let kelimelikTotalCorrect = 0;

  if (usersSnap) {
    usersSnap.forEach((d) => {
      const u = d.data();
      if (!u) return;
      const role = normalizeTr(String(u.role || ''));
      if (role === 'student' || role === 'ogrenci') {
        userStudentCount++;
        const tc = Number(u.totalCorrect || 0);
        if (tc > 0) {
          kelimelikActiveStudents++;
          kelimelikTotalCorrect += tc;
        }
      } else if (role === 'teacher' || role === 'ogretmen') {
        userTeacherCount++;
      }
    });
  }

  const studentCount = Math.max(rosterStudents.size, userStudentCount);
  const teacherCount = Math.max(teacherConfigCount, userTeacherCount);

  // --- 3. PORTFOLIOS (ARİF Erdem + Davranış Kartı — merged across school & legacy collections) ---
  const mergedPortfolios = new Map<
    string,
    { activities: any[]; actKeys: Set<string>; behaviorLog: any[]; logMap: Map<string, number> }
  >();

  const absorbPortfolioSnap = (snap: any) => {
    if (!snap) return;
    snap.forEach((d: any) => {
      const p = d.data();
      if (!p || typeof p !== 'object') return;
      const stuKey = normalizeTr(String(p.fullName || d.id || ''));
      if (!stuKey) return;

      let rec = mergedPortfolios.get(stuKey);
      if (!rec) {
        rec = { activities: [], actKeys: new Set(), behaviorLog: [], logMap: new Map() };
        mergedPortfolios.set(stuKey, rec);
      }

      const acts = Array.isArray(p.activities)
        ? p.activities
        : Array.isArray(p.developmentCard?.activities)
        ? p.developmentCard.activities
        : [];
      acts.forEach((a: any) => {
        if (!a || typeof a !== 'object') return;
        trackTs(a.date);
        trackTs(a.createdAt);
        trackTs(a.updatedAt);
        const aKey = a.id ? String(a.id) : `${a.date || ''}_${a.description || ''}_${a.score ?? ''}`;
        if (!rec!.actKeys.has(aKey)) {
          rec!.actKeys.add(aKey);
          rec!.activities.push(a);
        }
      });

      const bLog = Array.isArray(p.behaviorLog) ? p.behaviorLog : [];
      bLog.forEach((item: any) => {
        if (!item || typeof item !== 'object') return;
        if (item.isDeleted !== true) {
          trackTs(item.date);
          trackTs(item.createdAt);
          trackTs(item.updatedAt);
        }
        const lKey = item.id
          ? String(item.id)
          : `${item.date || ''}_${item.description || ''}_${item.card || ''}_${item.score ?? ''}`;
        if (!rec!.logMap.has(lKey)) {
          rec!.logMap.set(lKey, rec!.behaviorLog.length);
          rec!.behaviorLog.push(item);
        } else if (item.isDeleted) {
          const existingIdx = rec!.logMap.get(lKey)!;
          rec!.behaviorLog[existingIdx] = { ...rec!.behaviorLog[existingIdx], isDeleted: true };
        }
      });

      if (acts.length > 0 || bLog.some((item: any) => item && item.isDeleted !== true)) {
        trackTs(p.updatedAt);
        trackTs(p.lastUpdated);
      }
    });
  };

  absorbPortfolioSnap(portfoliosSnap);
  absorbPortfolioSnap(legacyPortfoliosSnap);
  absorbPortfolioSnap(legacyActivitiesSnap);

  let portfolioCount = 0;
  let erdemActivityCount = 0;
  let erdemScoreSum = 0;
  let erdemScoredStudents = 0;
  let greenCardCount = 0;
  let yellowCardCount = 0;
  let redCardCount = 0;

  mergedPortfolios.forEach((rec) => {
    const activeBehavior = rec.behaviorLog.filter((item: any) => item && item.isDeleted !== true);
    if (rec.activities.length > 0 || activeBehavior.length > 0) {
      portfolioCount++;
    }

    if (rec.activities.length > 0) {
      erdemActivityCount += rec.activities.length;
      let stuPts = 0;
      let hasNumericScore = false;
      rec.activities.forEach((a: any) => {
        const ts = firstValidTs(a?.date, a?.createdAt, a?.updatedAt);
        if (ts !== null) timeline.erdem.push({ ts });
        const pts = Number(a?.score ?? a?.points ?? a?.puan ?? 0);
        if (Number.isFinite(pts) && pts !== 0) {
          stuPts += pts;
          hasNumericScore = true;
        }
      });
      erdemScoreSum += hasNumericScore ? stuPts : rec.activities.length * 10;
      erdemScoredStudents++;
    }

    activeBehavior.forEach((item: any) => {
      const card = normalizeTr(String(item.card || ''));
      const ts = firstValidTs(item.date, item.createdAt, item.updatedAt);
      if (card === 'white' || card === 'green' || card === 'yesil') {
        greenCardCount++;
        if (ts !== null) timeline.behaviorGreen.push({ ts });
      } else if (card === 'yellow' || card === 'sari') {
        yellowCardCount++;
        if (ts !== null) timeline.behaviorYellow.push({ ts });
      } else if (card === 'red' || card === 'kirmizi') {
        redCardCount++;
        if (ts !== null) timeline.behaviorRed.push({ ts });
      }
    });
  });

  const totalBehaviorLogs = greenCardCount + yellowCardCount + redCardCount;

  // --- 4. ARİF HOMEWORKS, GK, TEACHER PERF, CLUBS, IDEAS ---
  const assignmentCount = assignmentsSnap ? assignmentsSnap.size : 0;
  if (assignmentsSnap) {
    assignmentsSnap.forEach((d) => {
      const data = d.data();
      if (!data) return;
      trackTs(data.updatedAt);
      trackTs(data.createdAt);
      trackTs(data.date);
    });
  }
  let homeworkTotalRecords = 0;
  let homeworkCompletedCount = 0;
  if (hwProgSnap) {
    hwProgSnap.forEach((d) => {
      const data = d.data();
      if (!data) return;
      homeworkTotalRecords++;
      trackTs(data.updatedAt);
      trackTs(data.completedAt);
      trackTs(data.createdAt);
      trackTs(data.date);
      const isCompleted =
        data.completed === true ||
        (Array.isArray(data.remainingIndices) && data.remainingIndices.length === 0 && (data.correctCount || 0) > 0);
      if (isCompleted) {
        homeworkCompletedCount++;
      }
      const hwTs = firstValidTs(data.completedAt, data.updatedAt, data.createdAt, data.date);
      if (hwTs !== null) {
        timeline.homework.push({ ts: hwTs, completed: isCompleted });
      }
    });
  }

  const gkAssignmentCount = gkAssignSnap ? gkAssignSnap.size : 0;
  if (gkAssignSnap) {
    gkAssignSnap.forEach((d) => {
      const data = d.data();
      if (!data) return;
      trackTs(data.updatedAt);
      trackTs(data.createdAt);
      trackTs(data.date);
    });
  }
  let gkTotalRecords = 0;
  let gkCompletedCount = 0;
  if (gkProgSnap) {
    gkProgSnap.forEach((d) => {
      const data = d.data();
      if (!data) return;
      gkTotalRecords++;
      trackTs(data.updatedAt);
      trackTs(data.completedAt);
      trackTs(data.createdAt);
      trackTs(data.date);
      if (data.completed === true || (Number(data.correctCount || 0) > 0 && Array.isArray(data.remainingIndices) && data.remainingIndices.length === 0)) {
        gkCompletedCount++;
      }
    });
  }

  let teacherPerfTeacherCount = 0;
  let teacherPerfActivityCount = 0;
  if (teacherPerfSnap) {
    teacherPerfSnap.forEach((d) => {
      const data = d.data();
      const acts = Array.isArray(data?.activities) ? data.activities : [];
      if (acts.length > 0) {
        teacherPerfTeacherCount++;
        teacherPerfActivityCount += acts.length;
        trackTs(data?.updatedAt);
        acts.forEach((a: any) => {
          trackTs(a?.date);
          trackTs(a?.createdAt);
        });
      }
    });
  }

  const socialClubCount = clubsSnap ? clubsSnap.size : 0;
  if (clubsSnap) {
    clubsSnap.forEach((d) => {
      const data = d.data();
      trackTs(data?.updatedAt);
      trackTs(data?.createdAt);
    });
  }
  const ideaCount = ideasSnap ? ideasSnap.size : 0;
  if (ideasSnap) {
    ideasSnap.forEach((d) => {
      const data = d.data();
      trackTs(data?.updatedAt);
      trackTs(data?.createdAt);
      trackTs(data?.date);
    });
  }

  // --- 5. PUSULA (LGS / TYT / AYT Denemeler & Koçluk) ---
  const pusulaProfileList = Object.values(pusulaProfiles || {}).filter(
    (p: any) => p && typeof p === 'object'
  );
  let coachedStudentCount = 0;
  let studentsWithExamCount = 0;
  let totalExamRecords = 0;
  let lgsExamCount = 0;
  let lgsScoreSum = 0;
  let lgsNetSum = 0;
  const lgsSubSums: SubjectNetAverages = { tur: 0, sos: 0, din: 0, ing: 0, mat: 0, fen: 0 };
  const lgsSubCounts: SubjectNetAverages = { tur: 0, sos: 0, din: 0, ing: 0, mat: 0, fen: 0 };

  let tytExamCount = 0;
  let tytNetSum = 0;
  let aytExamCount = 0;
  let aytNetSum = 0;

  let weeklyGoalSum = 0;
  let weeklyGoalCnt = 0;
  let coachingNoteCount = 0;
  let weeklyPlanCount = 0;

  // Group exams by normalized name within this school
  const examMap = new Map<
    string,
    {
      examName: string;
      examKey: string;
      type: 'LGS' | 'TYT' | 'AYT' | 'OTHER';
      date: string;
      participants: number;
      scoreSum: number;
      netSum: number;
      subSums: SubjectNetAverages;
      subCounts: SubjectNetAverages;
    }
  >();

  pusulaProfileList.forEach((prof: any) => {
    const exams = Array.isArray(prof.exams) ? prof.exams : [];
    const notes = Array.isArray(prof.coachingNotes) ? prof.coachingNotes : [];
    const plans = Array.isArray(prof.weeklyPlan) ? prof.weeklyPlan : [];
    const goal = Number(prof.weeklyQuestionGoal || 0);

    const hasProfileActivity = exams.length > 0 || notes.length > 0 || plans.length > 0 || goal > 0;
    if (hasProfileActivity) {
      coachedStudentCount++;
      trackTs(prof.updatedAt);
    }
    if (exams.length > 0) studentsWithExamCount++;
    if (goal > 0) {
      weeklyGoalSum += goal;
      weeklyGoalCnt++;
    }
    coachingNoteCount += notes.length;
    notes.forEach((n: any) => {
      trackTs(n?.date);
      trackTs(n?.createdAt);
    });
    weeklyPlanCount += plans.length;
    plans.forEach((pl: any) => {
      trackTs(pl?.date);
      trackTs(pl?.updatedAt);
      trackTs(pl?.createdAt);
    });

    exams.forEach((ex: any) => {
      if (!ex) return;
      totalExamRecords++;
      trackTs(ex.date);
      trackTs(ex.createdAt);
      trackTs(ex.updatedAt);
      const rawType = String(ex.type || 'LGS').toUpperCase();
      const exType: 'LGS' | 'TYT' | 'AYT' | 'OTHER' =
        rawType.includes('TYT')
          ? 'TYT'
          : rawType.includes('AYT')
          ? 'AYT'
          : rawType.includes('LGS') || !ex.type
          ? 'LGS'
          : 'OTHER';

      const scoresObj: Record<string, any> = ex.scores && typeof ex.scores === 'object' ? ex.scores : {};
      const parsedSubs: Partial<SubjectNetAverages> = {};
      let computedNetFromSubs = 0;
      let hasAnySub = false;

      Object.entries(scoresObj).forEach(([subjKey, rawVal]) => {
        const num = Number(rawVal);
        if (!Number.isFinite(num)) return;
        const matched = matchLgsSubjectKey(subjKey);
        if (matched) {
          parsedSubs[matched] = num;
          computedNetFromSubs += num;
          hasAnySub = true;
        }
      });

      const totalNet = Number.isFinite(Number(ex.totalNet)) && Number(ex.totalNet) !== 0
        ? Number(ex.totalNet)
        : hasAnySub
        ? round2(computedNetFromSubs)
        : 0;

      const fullSubs: SubjectNetAverages = {
        tur: parsedSubs.tur ?? 0,
        sos: parsedSubs.sos ?? 0,
        din: parsedSubs.din ?? 0,
        ing: parsedSubs.ing ?? 0,
        mat: parsedSubs.mat ?? 0,
        fen: parsedSubs.fen ?? 0,
      };

      const rawScore = Number(ex.score || 0);
      const effectiveScore =
        rawScore > 0
          ? rawScore
          : exType === 'LGS' && hasAnySub
          ? estimateLgsScore(fullSubs)
          : 0;

      if (exType === 'LGS') {
        lgsExamCount++;
        lgsNetSum += totalNet;
        if (effectiveScore > 0) lgsScoreSum += effectiveScore;
        const exTs = firstValidTs(ex.date, ex.createdAt, ex.updatedAt, prof.updatedAt, pusulaDocUpdatedAt);
        if (exTs !== null) {
          timeline.lgsExams.push({ ts: exTs, score: effectiveScore, net: totalNet });
        }
        (['tur', 'sos', 'din', 'ing', 'mat', 'fen'] as (keyof SubjectNetAverages)[]).forEach((k) => {
          if (parsedSubs[k] !== undefined) {
            lgsSubSums[k] += parsedSubs[k]!;
            lgsSubCounts[k] += 1;
          }
        });
      } else if (exType === 'TYT') {
        tytExamCount++;
        tytNetSum += totalNet;
      } else if (exType === 'AYT') {
        aytExamCount++;
        aytNetSum += totalNet;
      }

      const examName = String(ex.name || `${exType} Denemesi`).trim();
      const examKey = normalizeExamKey(examName) || `${exType.toLowerCase()}_deneme`;
      let bucket = examMap.get(examKey);
      if (!bucket) {
        bucket = {
          examName,
          examKey,
          type: exType,
          date: String(ex.date || ''),
          participants: 0,
          scoreSum: 0,
          netSum: 0,
          subSums: { tur: 0, sos: 0, din: 0, ing: 0, mat: 0, fen: 0 },
          subCounts: { tur: 0, sos: 0, din: 0, ing: 0, mat: 0, fen: 0 },
        };
        examMap.set(examKey, bucket);
      }
      bucket.participants += 1;
      bucket.netSum += totalNet;
      bucket.scoreSum += effectiveScore;
      if (!bucket.date && ex.date) bucket.date = String(ex.date);
      (['tur', 'sos', 'din', 'ing', 'mat', 'fen'] as (keyof SubjectNetAverages)[]).forEach((k) => {
        if (parsedSubs[k] !== undefined) {
          bucket!.subSums[k] += parsedSubs[k]!;
          bucket!.subCounts[k] += 1;
        }
      });
    });
  });

  if (coachedStudentCount > 0 || totalExamRecords > 0) {
    trackTs(pusulaDocUpdatedAt);
  }

  const examBreakdowns: SchoolExamBreakdown[] = Array.from(examMap.values())
    .map((b) => ({
      examName: b.examName,
      examKey: b.examKey,
      type: b.type,
      date: b.date,
      participantCount: b.participants,
      avgScore: b.participants > 0 ? round2(b.scoreSum / b.participants) : 0,
      avgTotalNet: b.participants > 0 ? round2(b.netSum / b.participants) : 0,
      subjects: {
        tur: b.subCounts.tur > 0 ? round2(b.subSums.tur / b.subCounts.tur) : 0,
        sos: b.subCounts.sos > 0 ? round2(b.subSums.sos / b.subCounts.sos) : 0,
        din: b.subCounts.din > 0 ? round2(b.subSums.din / b.subCounts.din) : 0,
        ing: b.subCounts.ing > 0 ? round2(b.subSums.ing / b.subCounts.ing) : 0,
        mat: b.subCounts.mat > 0 ? round2(b.subSums.mat / b.subCounts.mat) : 0,
        fen: b.subCounts.fen > 0 ? round2(b.subSums.fen / b.subCounts.fen) : 0,
      },
    }))
    .sort((a, b) => b.date.localeCompare(a.date) || b.participantCount - a.participantCount);

  // --- 6. YAZILI SINAV KAZANIM ANALİZİ ---
  const writtenExamsList: SchoolWrittenExamSummary[] = [];
  const schoolOutcomeAgg = new Map<
    string,
    { subject: string; className: string; outcome: string; earned: number; possible: number; studentCount: number; examCount: number }
  >();
  let totalWrittenStudentEntries = 0;
  let writtenScoreSum = 0;
  let writtenPassCount = 0;

  if (sinavSnap) {
    sinavSnap.forEach((d) => {
      const ex = d.data();
      if (!ex) return;
      trackTs(ex.updatedAt);
      trackTs(ex.createdAt);
      trackTs(ex.examDate);
      trackTs(ex.date);
      const studentsArr = Array.isArray(ex.students) ? ex.students : [];
      const questionsArr = Array.isArray(ex.questions) ? ex.questions : [];
      const entered = studentsArr.filter((st: any) => st && (st.status === 'girdi' || !st.status));
      const absentCount = studentsArr.length - entered.length;

      let examScoreSum = 0;
      let examPassCount = 0;
      entered.forEach((st: any) => {
        let total = Number(st.totalScore);
        if (!Number.isFinite(total)) {
          const scores = st.scores && typeof st.scores === 'object' ? Object.values(st.scores) : [];
          total = scores.reduce<number>((a, v) => a + (Number(v) || 0), 0);
        }
        examScoreSum += total;
        if (total >= 50) examPassCount++;
      });

      const enteredCount = entered.length;
      if (enteredCount > 0) {
        totalWrittenStudentEntries += enteredCount;
        writtenScoreSum += examScoreSum;
        writtenPassCount += examPassCount;
      }

      const subject = String(ex.subject || 'Genel').trim();
      const className = String(ex.className || 'Genel').trim();

      const avgExamScore = enteredCount > 0 ? round1(examScoreSum / enteredCount) : 0;
      const examPassRate = enteredCount > 0 ? round1((examPassCount / enteredCount) * 100) : 0;
      const exTerm = String(ex.term || '');
      const writtenTs = firstValidTs(ex.examDate, ex.date, ex.updatedAt, ex.createdAt);
      if (enteredCount > 0 && writtenTs !== null) {
        timeline.writtenExams.push({
          ts: writtenTs,
          score: avgExamScore,
          passRate: examPassRate,
          enteredCount,
          term: exTerm,
        });
      }

      writtenExamsList.push({
        id: d.id,
        subject,
        className,
        examNumber: String(ex.examNumber || '1. Yazılı'),
        teacherName: String(ex.teacherName || ''),
        term: exTerm,
        enteredCount,
        absentCount,
        avgScore: avgExamScore,
        passRate: examPassRate,
        outcomeCount: questionsArr.length,
      });

      // Compute per-question outcome rates
      if (enteredCount > 0 && questionsArr.length > 0) {
        questionsArr.forEach((q: any, qIdx: number) => {
          const outcomeText = String(q?.outcome || '').trim();
          const maxScore = Number(q?.maxScore || 0);
          if (!outcomeText || maxScore <= 0) return;
          const qNum = q?.questionNumber ?? qIdx + 1;

          let earnedForQ = 0;
          entered.forEach((st: any) => {
            const scMap = st?.scores || {};
            const val = Number(scMap[qNum] ?? scMap[String(qNum)] ?? 0);
            if (Number.isFinite(val)) earnedForQ += val;
          });

          const key = `${normalizeTr(subject)}__${normalizeTr(className)}__${normalizeTr(outcomeText)}`;
          const prev = schoolOutcomeAgg.get(key) || {
            subject,
            className,
            outcome: outcomeText,
            earned: 0,
            possible: 0,
            studentCount: 0,
            examCount: 0,
          };
          prev.earned += earnedForQ;
          prev.possible += maxScore * enteredCount;
          prev.studentCount += enteredCount;
          prev.examCount += 1;
          schoolOutcomeAgg.set(key, prev);
        });
      }
    });
  }

  const allOutcomes: OutcomeGapRecord[] = Array.from(schoolOutcomeAgg.values())
    .filter((o) => o.possible > 0)
    .map((o) => ({
      schoolId,
      schoolName: school.name,
      districtName,
      subject: o.subject,
      className: o.className,
      outcome: o.outcome,
      avgRate: round1((o.earned / o.possible) * 100),
      studentCount: o.studentCount,
      examCount: o.examCount,
    }))
    .sort((a, b) => a.avgRate - b.avgRate);

  const outcomeGaps: OutcomeGapRecord[] = allOutcomes.slice(0, 20);

  let feedbackCount = 0;
  let totalFeedbackItems = 0;
  let studiedFeedbackItems = 0;
  if (donutSnap) {
    donutSnap.forEach((d) => {
      const data = d.data();
      if (!data) return;
      feedbackCount++;
      trackTs(data.updatedAt);
      trackTs(data.createdAt);
      trackTs(data.date);
      const items = Array.isArray(data.items) ? data.items : [];
      items.forEach((it: any) => {
        totalFeedbackItems++;
        if (it?.studied === true) studiedFeedbackItems++;
      });
    });
  }

  // --- 7. ALİM (Makale, Edebiyat, Hızlı Okuma, MİT, Kelimelik, BEP) ---
  const makaleSubs = shared.makaleBySchool[schoolId] || [];
  const makaleSubmissionCount = makaleSubs.length;
  const makalePassedCount = makaleSubs.filter(
    (m) => m.isPassed === true || m.quizSelectedOption?.isCorrect === true
  ).length;
  const makaleStudentSet = new Set<string>();
  let makaleTimeSum = 0;
  let makaleTimeCnt = 0;
  let makaleScoreSum = 0;
  let makaleScoredCount = 0;
  makaleSubs.forEach((m) => {
    trackTs(m.submittedAt);
    trackTs(m.updatedAt);
    trackTs(m.createdAt);
    trackTs(m.date);
    const mTs = firstValidTs(m.submittedAt, m.updatedAt, m.createdAt, m.date);
    if (mTs !== null) {
      timeline.makale.push({
        ts: mTs,
        passed: m.isPassed === true || m.quizSelectedOption?.isCorrect === true,
      });
    }
    if (m.studentName) makaleStudentSet.add(String(m.studentName));
    else if (m.studentId) makaleStudentSet.add(String(m.studentId));
    const mins = Number(m.timeSpentMinutes || 0);
    if (mins > 0) {
      makaleTimeSum += mins;
      makaleTimeCnt++;
    }
    const rawMakaleScore =
      typeof m.teacherReview?.score === 'number' && Number.isFinite(m.teacherReview.score)
        ? m.teacherReview.score
        : typeof m.workspaceInput?.aiScore === 'number' && Number.isFinite(m.workspaceInput.aiScore)
        ? m.workspaceInput.aiScore
        : null;
    if (rawMakaleScore !== null && rawMakaleScore >= 0 && rawMakaleScore <= 100) {
      makaleScoreSum += rawMakaleScore;
      makaleScoredCount++;
    }
  });

  let edebiyatActiveStudents = 0;
  let edebiyatMemorizedCount = 0;
  let edebiyatScenarioCount = 0;
  let edebiyatCreativeCount = 0;
  let edebiyatShowcaseCount = 0;
  let edebiyatScoreSum = 0;
  let edebiyatReviewedCount = 0;

  if (edebiyatSnap && edebiyatSnap.exists()) {
    const edData = edebiyatSnap.data() || {};
    const studentsMap = edData.students && typeof edData.students === 'object' ? edData.students : {};
    Object.values(studentsMap).forEach((stRec: any) => {
      if (!stRec || typeof stRec !== 'object') return;
      let studentHasAct = false;
      const worksMap = stRec.works && typeof stRec.works === 'object' ? stRec.works : {};
      Object.values(worksMap).forEach((w: any) => {
        if (!w || typeof w !== 'object') return;
        if (w.memorized) {
          edebiyatMemorizedCount++;
          studentHasAct = true;
        }
        if (typeof w.scenarioText === 'string' && w.scenarioText.trim()) {
          edebiyatScenarioCount++;
          studentHasAct = true;
        }
        if (w.liked || w.usedInWriting) studentHasAct = true;
        if (w.review?.publishedToShowcase) edebiyatShowcaseCount++;
        const rScore = Number(w.review?.totalScore);
        if (w.review && Number.isFinite(rScore) && rScore >= 0 && rScore <= 100) {
          edebiyatScoreSum += rScore;
          edebiyatReviewedCount++;
          studentHasAct = true;
        }
      });
      const creatives = Array.isArray(stRec.creativeWorks) ? stRec.creativeWorks : [];
      if (creatives.length > 0) {
        edebiyatCreativeCount += creatives.length;
        studentHasAct = true;
        creatives.forEach((cw: any) => {
          trackTs(cw?.createdAt);
          trackTs(cw?.updatedAt);
          if (cw?.review?.publishedToShowcase) edebiyatShowcaseCount++;
          const cwScore = Number(cw?.review?.totalScore);
          if (cw?.review && Number.isFinite(cwScore) && cwScore >= 0 && cwScore <= 100) {
            edebiyatScoreSum += cwScore;
            edebiyatReviewedCount++;
          }
        });
      }
      if (studentHasAct) {
        edebiyatActiveStudents++;
        trackTs(stRec.updatedAt);
      }
    });
    if (edebiyatActiveStudents > 0) {
      trackTs(edData.updatedAt);
    }
  }
  const edebiyatCompletedCount = edebiyatMemorizedCount + edebiyatScenarioCount + edebiyatCreativeCount;
  const edebiyatAvgScore = edebiyatReviewedCount > 0 ? round1(edebiyatScoreSum / edebiyatReviewedCount) : 0;

  let hizliStudentCount = 0;
  let hizliWpmSum = 0;
  let hizliWpmCnt = 0;
  let hizliCompSum = 0;
  let hizliCompCnt = 0;
  let hizliTotalExercises = 0;
  const seenHizliKeys = new Set<string>();

  if (hizliSnap) {
    hizliSnap.forEach((d) => {
      const r = d.data();
      if (!r) return;
      const sessionsArr = Array.isArray(r.sessions) ? r.sessions : [];
      const sessionsCount = sessionsArr.length;
      const exTotal = Number(r.exerciseCounts?.total || 0);
      if (sessionsCount === 0 && exTotal === 0) return;
      trackTs(r.lastActiveDate);
      trackTs(r.updatedAt);
      let recordedSessionWpm = false;
      sessionsArr.forEach((s: any) => {
        trackTs(s?.date);
        trackTs(s?.createdAt);
        const sWpm = Number(s?.wpm ?? s?.speed ?? s?.currentWpm ?? 0);
        const sTs = firstValidTs(s?.date, s?.createdAt, r.lastActiveDate, r.updatedAt);
        if (sTs !== null && sWpm >= 30 && sWpm <= 1000) {
          timeline.hizliOkuma.push({ ts: sTs, wpm: sWpm });
          recordedSessionWpm = true;
        }
      });
      const key = normalizeTr(String(r.studentName || r.studentKey || d.id));
      seenHizliKeys.add(key);
      hizliStudentCount++;
      const wpm = Number(r.currentWpm || 0);
      if (wpm >= 30 && wpm <= 1000) {
        hizliWpmSum += wpm;
        hizliWpmCnt++;
        if (!recordedSessionWpm) {
          const rTs = firstValidTs(r.lastActiveDate, r.updatedAt, r.createdAt);
          if (rTs !== null) {
            timeline.hizliOkuma.push({ ts: rTs, wpm });
          }
        }
      }
      if (Number(r.avgComp || 0) > 0) {
        hizliCompSum += Number(r.avgComp);
        hizliCompCnt++;
      }
      hizliTotalExercises += exTotal || sessionsCount;
    });
  }

  const sharedHizli = shared.hizliProfilesBySchool[schoolId] || [];
  sharedHizli.forEach((p) => {
    const key = normalizeTr(String(p.userName || p.id || ''));
    if (!key || seenHizliKeys.has(key)) return;
    const wpm = Number(p.currentWpm || p.initialWpm || 0);
    if (wpm <= 0) return;
    trackTs(p.lastActiveDate);
    trackTs(p.updatedAt);
    trackTs(p.createdAt);
    seenHizliKeys.add(key);
    hizliStudentCount++;
    if (wpm >= 30 && wpm <= 1000) {
      hizliWpmSum += wpm;
      hizliWpmCnt++;
      const pTs = firstValidTs(p.lastActiveDate, p.updatedAt, p.createdAt);
      if (pTs !== null) {
        timeline.hizliOkuma.push({ ts: pTs, wpm });
      }
    }
    if (Number(p.initialComp || 0) > 0) {
      hizliCompSum += Number(p.initialComp);
      hizliCompCnt++;
    }
    hizliTotalExercises += 1;
  });

  const mitReports = shared.mitReportsBySchool[schoolId] || [];
  const mitMath = shared.mitMathBySchool[schoolId] || [];
  const mitStudy = shared.mitStudyBySchool[schoolId] || [];
  [...mitReports, ...mitMath, ...mitStudy].forEach((item) => {
    trackTs(item?.completedAt);
    trackTs(item?.timestampIso);
    trackTs(item?.createdAt);
    trackTs(item?.updatedAt);
    trackTs(item?.date);
    trackTs(item?.timestamp);
  });
  const mitMathCorrect = mitMath.filter((m) => m.correct === true).length;

  // MİT Diagnostic completion & combined real math success average (%)
  const mitDiagnosticStudentSet = new Set<string>();
  let mitMathWeightedSum = 0;
  let mitMathScoredItems = 0;

  mitReports.forEach((r) => {
    const stuKey = normalizeTr(String(r?.studentName || r?.studentId || r?.id || ''));
    if (stuKey) mitDiagnosticStudentSet.add(stuKey);
    const totalQ = Number(r?.totalQuestions || 0);
    const correctQ = Number(r?.correctCount || 0);
    const rawRate = Number(r?.successRate);
    if (totalQ > 0 && Number.isFinite(correctQ) && correctQ >= 0) {
      const pct = Math.max(0, Math.min(100, (correctQ / totalQ) * 100));
      mitMathWeightedSum += pct * totalQ;
      mitMathScoredItems += totalQ;
    } else if (Number.isFinite(rawRate) && rawRate >= 0 && rawRate <= 100) {
      mitMathWeightedSum += rawRate;
      mitMathScoredItems += 1;
    }
  });

  mitMath.forEach((m) => {
    mitMathWeightedSum += m?.correct === true ? 100 : 0;
    mitMathScoredItems += 1;
  });

  mitStudy.forEach((s) => {
    const totalQ = Number(s?.totalQuestions || 0);
    const sc = Number(s?.score || 0);
    if (totalQ > 0 && Number.isFinite(sc) && sc >= 0) {
      const pct = Math.max(0, Math.min(100, (sc / totalQ) * 100));
      mitMathWeightedSum += pct * totalQ;
      mitMathScoredItems += totalQ;
    }
  });

  const mitDiagnosticStudentCount = mitDiagnosticStudentSet.size;
  const mitDiagnosticCompletionRate =
    mitDiagnosticStudentCount > 0 && studentCount > 0
      ? round1(Math.min(100, (mitDiagnosticStudentCount / studentCount) * 100))
      : 0;
  const mitMathSuccessAvg =
    mitMathScoredItems > 0 ? round1(mitMathWeightedSum / mitMathScoredItems) : 0;

  // --- 8. RAHLE (Hafızlık — deduplicate by normalized student name across legacy + per-student collections) ---
  const mergedRahleProfiles: Record<string, any> = {};
  if (rahleLegacySnap && rahleLegacySnap.exists()) {
    const legProfiles = rahleLegacySnap.data()?.profiles;
    if (legProfiles && typeof legProfiles === 'object') {
      Object.entries(legProfiles).forEach(([k, v]: [string, any]) => {
        if (v && typeof v === 'object') {
          const normKey = normalizeTr(String(v.studentName || k));
          mergedRahleProfiles[normKey] = v;
        }
      });
    }
  }
  if (rahlePerStudentSnap) {
    rahlePerStudentSnap.forEach((d) => {
      const data = d.data();
      if (data && typeof data === 'object') {
        const normKey = normalizeTr(String(data.studentName || d.id));
        mergedRahleProfiles[normKey] = data;
      }
    });
  }

  let activeRahleProfiles = 0;
  let totalMemorizedPages = 0;
  let cigCount = 0;
  let piskinCount = 0;
  let donusCount = 0;
  let icazetCount = 0;
  let totalLessonsGiven = 0;
  let lessonScoreSum = 0;
  let lessonScoreCount = 0;
  let yuzundenStudentCount = 0;
  let yuzundenRateSum = 0;

  Object.values(mergedRahleProfiles).forEach((prof: any) => {
    try {
      // Evaluate real Yüzünden Hazırlık progress independently of ezber entries
      const rawYuzRecords = Array.isArray(prof.yuzundenRecords)
        ? prof.yuzundenRecords.filter(
            (r: any) =>
              r &&
              typeof r === 'object' &&
              !String(r.id || '').startsWith('prep_2023_') &&
              !String(r.id || '').startsWith('prep_2024_')
          )
        : [];
      const rawYuzReadings = Array.isArray(prof.yuzundenDailyReadings)
        ? prof.yuzundenDailyReadings.filter((r: any) => r && Number(r.pagesRead) > 0)
        : [];
      const priorHatims = Math.max(0, Math.floor(Number(prof.yuzundenPriorHatims || 0)));

      if (rawYuzRecords.length > 0) {
        const sortedYuz = [...rawYuzRecords].sort((a: any, b: any) =>
          String(a.date || a.createdAt || '').localeCompare(String(b.date || b.createdAt || ''))
        );
        const latest = sortedYuz[sortedYuz.length - 1];
        const idxScore = Math.max(0, Math.min(100, Number(latest?.indexScore || 0)));
        yuzundenStudentCount++;
        yuzundenRateSum += idxScore;
        rawYuzRecords.forEach((yr: any) => {
          trackTs(yr?.date);
          trackTs(yr?.createdAt);
        });
      } else if (rawYuzReadings.length > 0 || priorHatims > 0) {
        const hatimStats = calculateYuzundenHatimStats(rawYuzReadings, priorHatims);
        const pct = hatimStats.completedHatims > 0 ? 100 : Math.max(0, Math.min(100, hatimStats.currentHatimPct));
        yuzundenStudentCount++;
        yuzundenRateSum += pct;
        rawYuzReadings.forEach((rr: any) => {
          trackTs(rr?.date);
          trackTs(rr?.createdAt);
        });
      }

      const st = calculateHafizlikStats(prof);
      const hasEntries =
        (st.totalLessonsGiven || 0) > 0 ||
        (st.totalMemorizedPages || 0) > 0 ||
        (prof.donusHistory?.length || 0) > 0;
      if (!hasEntries) return;
      activeRahleProfiles++;
      trackTs(prof.updatedAt);
      if (prof.dailyEntries && typeof prof.dailyEntries === 'object') {
        Object.entries(prof.dailyEntries).forEach(([dateKey, entryVal]: [string, any]) => {
          trackTs(dateKey);
          if (entryVal && typeof entryVal === 'object') {
            trackTs(entryVal.date);
            trackTs(entryVal.updatedAt);
            if (entryVal.status === 'okudu') {
              const eTs = firstValidTs(entryVal.date, dateKey, entryVal.updatedAt);
              if (eTs !== null) {
                const dayLessons = getDayLessons(entryVal);
                const lessonCount = Math.max(1, dayLessons.length);
                timeline.rahleEntries.push({
                  ts: eTs,
                  pages: lessonCount,
                  lessons: lessonCount,
                });
              }
            }
          }
        });
      }
      if (Array.isArray(prof.donusHistory)) {
        prof.donusHistory.forEach((dh: any) => {
          trackTs(dh?.completedDate);
          trackTs(dh?.date);
        });
      }
      totalMemorizedPages += st.totalMemorizedPages || 0;
      totalLessonsGiven += st.totalLessonsGiven || 0;
      if (st.averageScore > 0) {
        lessonScoreSum += st.averageScore;
        lessonScoreCount++;
      }
      const status = String(prof.status || '').toLowerCase();
      if (status === 'mezun' || status === 'icazet') icazetCount++;
      else if (status === 'donus') donusCount++;
      else if (status === 'piskin') piskinCount++;
      else cigCount++;
    } catch {}
  });

  if ((activeRahleProfiles > 0 || yuzundenStudentCount > 0) && rahleLegacySnap && rahleLegacySnap.exists()) {
    trackTs(rahleLegacySnap.data()?.updatedAt);
  }

  let sureDuaStudentCount = 0;
  let sureDuaPctSum = 0;
  let sureDuaPctCount = 0;
  let sureDuaCompletedItemsTotal = 0;
  if (rahleSureDuaSnap && rahleSureDuaSnap.exists()) {
    const sd = rahleSureDuaSnap.data() || {};
    let sdStudentList: any[] = [];
    if (Array.isArray(sd.students)) {
      sdStudentList = sd.students.filter((item: any) => item && typeof item === 'object');
    } else if (sd.records && typeof sd.records === 'object') {
      sdStudentList = Object.values(sd.records).filter((item: any) => item && typeof item === 'object');
    } else {
      sdStudentList = Object.entries(sd)
        .filter(([k, v]) => k !== 'updatedAt' && k !== 'schoolId' && v && typeof v === 'object')
        .map(([, v]) => v);
    }

    sureDuaStudentCount = sdStudentList.length;
    if (sureDuaStudentCount > 0) {
      trackTs(sd.updatedAt);
      sdStudentList.forEach((stuRec: any) => {
        trackTs(stuRec?.updatedAt);
        try {
          const stats = calculateSureDuaStudentStats(stuRec);
          sureDuaPctSum += stats.standardPct;
          sureDuaPctCount++;
          sureDuaCompletedItemsTotal += stats.totalCompleted;
        } catch {}
      });
    }
  }

  const sureDuaCompletionRate = sureDuaPctCount > 0 ? round1(sureDuaPctSum / sureDuaPctCount) : 0;
  const yuzundenPrepRate = yuzundenStudentCount > 0 ? round1(yuzundenRateSum / yuzundenStudentCount) : 0;
  const hafizCandidateCount = Math.max(hafizlikStudentsCount, activeRahleProfiles);

  // --- 9. REHBERLİK (Formlar & Yanıtlar) ---
  const guidanceFormCount = formAssignSnap ? formAssignSnap.size : 0;
  const guidanceResponseCount = guidanceRespSnap ? guidanceRespSnap.size : 0;
  const guidanceTitlesSet = new Set<string>();
  if (formAssignSnap) {
    formAssignSnap.forEach((d) => {
      const data = d.data();
      trackTs(data?.updatedAt);
      trackTs(data?.createdAt);
      trackTs(data?.assignedAt);
      const t = data?.title || data?.formTitle;
      if (t) guidanceTitlesSet.add(String(t));
    });
  }
  if (guidanceRespSnap) {
    guidanceRespSnap.forEach((d) => {
      const data = d.data();
      trackTs(data?.submittedAt);
      trackTs(data?.updatedAt);
      trackTs(data?.createdAt);
      trackTs(data?.date);
      const gTs = firstValidTs(data?.submittedAt, data?.updatedAt, data?.createdAt, data?.date);
      if (gTs !== null) {
        timeline.guidanceResponses.push({ ts: gTs });
      }
      const t = data?.formTitle || data?.title;
      if (t) guidanceTitlesSet.add(String(t));
    });
  }

  // --- REAL DATA FLAGS ---
  const pusulaHasData = coachedStudentCount > 0 || totalExamRecords > 0;
  const writtenHasData = writtenExamsList.length > 0 || feedbackCount > 0;
  const alimHasData =
    kelimelikTotalCorrect > 0 ||
    makaleSubmissionCount > 0 ||
    edebiyatActiveStudents > 0 ||
    hizliStudentCount > 0 ||
    mitReports.length > 0 ||
    mitMath.length > 0 ||
    mitStudy.length > 0 ||
    bepDocCount > 0;
  const arifHasData =
    erdemActivityCount > 0 ||
    homeworkTotalRecords > 0 ||
    assignmentCount > 0 ||
    gkTotalRecords > 0 ||
    gkAssignmentCount > 0 ||
    teacherPerfActivityCount > 0 ||
    socialClubCount > 0 ||
    ideaCount > 0;
  const rahleHasData =
    activeRahleProfiles > 0 ||
    sureDuaStudentCount > 0 ||
    yuzundenStudentCount > 0 ||
    hafizlikStudentsCount > 0;
  const attendanceGuidanceHasData =
    trackedAttendanceCount > 0 || totalBehaviorLogs > 0 || guidanceFormCount > 0 || guidanceResponseCount > 0;

  const dataModules: string[] = [];
  if (pusulaHasData) dataModules.push('PUSULA');
  if (writtenHasData) dataModules.push('Yazılı Analiz');
  if (alimHasData) dataModules.push('ALİM');
  if (arifHasData) dataModules.push('ARİF');
  if (rahleHasData) dataModules.push('RAHLE');
  if (attendanceGuidanceHasData) dataModules.push('Devam/Rehberlik');

  const hasAnyData = dataModules.length > 0 || studentCount > 0 || teacherCount > 0;

  // Real data completeness rate across the school's active modules
  const moduleHasDataMap: Record<ModuleKey, boolean> = {
    arif: arifHasData,
    alim: alimHasData,
    pusula: pusulaHasData || writtenHasData,
    rahle: rahleHasData,
  };
  const activeProjectsTotalCount = activeProjects.length;
  const activeProjectsWithDataCount = activeProjects.filter((mk) => moduleHasDataMap[mk]).length;
  const dataCompletenessRate =
    activeProjectsTotalCount > 0
      ? Math.round((activeProjectsWithDataCount / activeProjectsTotalCount) * 100)
      : 0;

  // Fallback to schoolData.updatedAt only when attendance/hafizlik roster updates exist without other timestamps
  if (maxDataTimestampMs === null && (trackedAttendanceCount > 0 || hafizlikStudentsCount > 0) && schoolData) {
    trackTs(schoolData.updatedAt);
    trackTs(schoolData.lastUpdated);
  }

  const lastDataEntryAt = maxDataTimestampMs !== null ? new Date(maxDataTimestampMs).toISOString() : null;
  const daysSinceLastEntry =
    maxDataTimestampMs !== null
      ? Math.max(0, Math.floor((Date.now() - maxDataTimestampMs) / 86_400_000))
      : null;

  // Transparent, real-data-only attention classification (NEVER fabricated!)
  const attendanceDenominator = Math.max(studentCount, trackedAttendanceCount);
  const absenteeismRate =
    attendanceDenominator > 0 && surekliDevamsizCount > 0
      ? round1((surekliDevamsizCount / attendanceDenominator) * 100)
      : 0;

  let attentionLevel: 'Veri Yok' | 'Normal' | 'Takip Önerilir' | 'Öncelikli' = 'Veri Yok';
  let attentionReason = 'Devam, davranış kartı veya rehberlik kaydı henüz girilmemiş.';

  if (attendanceGuidanceHasData) {
    const reasons: string[] = [];
    if (surekliDevamsizCount >= 5 || absenteeismRate >= 8) {
      reasons.push(`${surekliDevamsizCount} sürekli devamsız (%${absenteeismRate})`);
    }
    if (redCardCount >= 3) {
      reasons.push(`${redCardCount} kırmızı davranış kartı`);
    }
    if (reasons.length > 0) {
      attentionLevel = 'Öncelikli';
      attentionReason = reasons.join(' · ');
    } else if (surekliDevamsizCount > 0 || redCardCount > 0 || yellowCardCount >= 5) {
      attentionLevel = 'Takip Önerilir';
      const subReasons: string[] = [];
      if (surekliDevamsizCount > 0) subReasons.push(`${surekliDevamsizCount} sürekli devamsız`);
      if (redCardCount > 0) subReasons.push(`${redCardCount} kırmızı kart`);
      if (yellowCardCount >= 5) subReasons.push(`${yellowCardCount} sarı kart`);
      attentionReason = subReasons.join(' · ');
    } else {
      attentionLevel = 'Normal';
      attentionReason = 'Kayıtlı devam ve davranış verileri olağan aralıkta.';
    }
  }

  const levelInfo = classifySchoolLevel(school, classNames);

  return {
    schoolId,
    schoolName: school.name || schoolId,
    districtId: school.districtId,
    districtName,
    schoolLevel: levelInfo.key,
    schoolLevelLabel: levelInfo.label,
    isSpecialEducation: Boolean(school.isSpecialEducation),
    activeProjects,
    schoolPrincipal,
    studentCount,
    teacherCount,
    classCount,
    hasAnyData,
    activeDataModuleCount: dataModules.length,
    dataModules,
    activeProjectsWithDataCount,
    activeProjectsTotalCount,
    dataCompletenessRate,
    lastDataEntryAt,
    daysSinceLastEntry,
    lastFetchedAt: new Date().toISOString(),

    pusula: {
      active: activeProjects.includes('pusula'),
      hasData: pusulaHasData,
      coachedStudentCount,
      studentsWithExamCount,
      totalExamRecords,
      lgsExamCount,
      lgsAvgScore: lgsExamCount > 0 ? round2(lgsScoreSum / lgsExamCount) : 0,
      lgsAvgTotalNet: lgsExamCount > 0 ? round2(lgsNetSum / lgsExamCount) : 0,
      lgsSubjects: {
        tur: lgsSubCounts.tur > 0 ? round2(lgsSubSums.tur / lgsSubCounts.tur) : 0,
        sos: lgsSubCounts.sos > 0 ? round2(lgsSubSums.sos / lgsSubCounts.sos) : 0,
        din: lgsSubCounts.din > 0 ? round2(lgsSubSums.din / lgsSubCounts.din) : 0,
        ing: lgsSubCounts.ing > 0 ? round2(lgsSubSums.ing / lgsSubCounts.ing) : 0,
        mat: lgsSubCounts.mat > 0 ? round2(lgsSubSums.mat / lgsSubCounts.mat) : 0,
        fen: lgsSubCounts.fen > 0 ? round2(lgsSubSums.fen / lgsSubCounts.fen) : 0,
      },
      tytExamCount,
      tytAvgNet: tytExamCount > 0 ? round2(tytNetSum / tytExamCount) : 0,
      aytExamCount,
      aytAvgNet: aytExamCount > 0 ? round2(aytNetSum / aytExamCount) : 0,
      weeklyQuestionGoalAvg: weeklyGoalCnt > 0 ? Math.round(weeklyGoalSum / weeklyGoalCnt) : 0,
      coachingNoteCount,
      weeklyPlanCount,
      examBreakdowns,
    },

    writtenExams: {
      hasData: writtenHasData,
      examCount: writtenExamsList.length,
      totalStudentEntries: totalWrittenStudentEntries,
      avgScore: totalWrittenStudentEntries > 0 ? round1(writtenScoreSum / totalWrittenStudentEntries) : 0,
      passRate: totalWrittenStudentEntries > 0 ? round1((writtenPassCount / totalWrittenStudentEntries) * 100) : 0,
      feedbackCount,
      studiedFeedbackRate: totalFeedbackItems > 0 ? round1((studiedFeedbackItems / totalFeedbackItems) * 100) : 0,
      exams: writtenExamsList.sort((a, b) => a.subject.localeCompare(b.subject, 'tr')),
      outcomeGaps,
      allOutcomes,
    },

    alim: {
      active: activeProjects.includes('alim'),
      hasData: alimHasData,
      kelimelikActiveStudents,
      kelimelikTotalCorrect,
      kelimelikAvgCorrect: kelimelikActiveStudents > 0 ? Math.round(kelimelikTotalCorrect / kelimelikActiveStudents) : 0,
      makaleSubmissionCount,
      makalePassedCount,
      makalePassRate: makaleSubmissionCount > 0 ? round1((makalePassedCount / makaleSubmissionCount) * 100) : 0,
      makaleUniqueStudents: makaleStudentSet.size,
      makaleAvgMinutes: makaleTimeCnt > 0 ? round1(makaleTimeSum / makaleTimeCnt) : 0,
      makaleAvgScore: makaleScoredCount > 0 ? round1(makaleScoreSum / makaleScoredCount) : 0,
      makaleScoredCount,
      edebiyatActiveStudents,
      edebiyatMemorizedCount,
      edebiyatScenarioCount,
      edebiyatCreativeCount,
      edebiyatCompletedCount,
      edebiyatShowcaseCount,
      edebiyatAvgScore,
      edebiyatReviewedCount,
      hizliOkumaStudentCount: hizliStudentCount,
      hizliOkumaAvgWpm: hizliWpmCnt > 0 ? Math.round(hizliWpmSum / hizliWpmCnt) : 0,
      hizliOkumaAvgComp: hizliCompCnt > 0 ? Math.round(hizliCompSum / hizliCompCnt) : 0,
      hizliOkumaTotalExercises: hizliTotalExercises,
      mitReportCount: mitReports.length,
      mitDiagnosticStudentCount,
      mitDiagnosticCompletionRate,
      mitMathCount: mitMath.length,
      mitMathAccuracy: mitMath.length > 0 ? round1((mitMathCorrect / mitMath.length) * 100) : 0,
      mitMathSuccessAvg,
      mitMathScoredItems,
      mitStudyCount: mitStudy.length,
      bepDocCount,
      bepStudentCount: bepStudentSet.size,
      bepTotalGoals,
      bepCompletedGoals,
      bepCompletionRate: bepTotalGoals > 0 ? round1((bepCompletedGoals / bepTotalGoals) * 100) : 0,
    },

    arif: {
      active: activeProjects.includes('arif'),
      hasData: arifHasData,
      portfolioCount,
      erdemActivityCount,
      erdemAvgScore: erdemScoredStudents > 0 ? round1(erdemScoreSum / erdemScoredStudents) : 0,
      assignmentCount,
      homeworkCompletedCount,
      homeworkTotalRecords,
      homeworkRate: homeworkTotalRecords > 0 ? round1((homeworkCompletedCount / homeworkTotalRecords) * 100) : 0,
      gkAssignmentCount,
      gkCompletedCount,
      gkTotalRecords,
      gkRate: gkTotalRecords > 0 ? round1((gkCompletedCount / gkTotalRecords) * 100) : 0,
      teacherPerfTeacherCount,
      teacherPerfActivityCount,
      socialClubCount,
      ideaCount,
    },

    rahle: {
      active: activeProjects.includes('rahle'),
      hasData: rahleHasData,
      hafizCandidateCount,
      activeProfileCount: activeRahleProfiles,
      totalMemorizedPages,
      avgCompletedJuz: activeRahleProfiles > 0 ? round1(totalMemorizedPages / 20 / activeRahleProfiles) : 0,
      cigCount,
      piskinCount,
      donusCount,
      icazetCount,
      totalLessonsGiven,
      avgLessonScore: lessonScoreCount > 0 ? Math.round(lessonScoreSum / lessonScoreCount) : 0,
      sureDuaStudentCount,
      sureDuaCompletionRate,
      sureDuaCompletedItemsTotal,
      yuzundenStudentCount,
      yuzundenPrepRate,
    },

    attendanceAndGuidance: {
      hasData: attendanceGuidanceHasData,
      trackedAttendanceCount,
      devamEdenCount,
      surekliDevamsizCount,
      kayitDondurduCount,
      nakilCount,
      absenteeismRate,
      greenCardCount,
      yellowCardCount,
      redCardCount,
      totalBehaviorLogs,
      guidanceFormCount,
      guidanceResponseCount,
      guidanceFormTitles: Array.from(guidanceTitlesSet).slice(0, 8),
      attentionLevel,
      attentionReason,
    },

    timeline,
  };
}

function createEmptySchoolMetrics(school: any, districtName: string): SchoolRealMetrics {
  const activeProjects: ModuleKey[] = school?.isSpecialEducation
    ? ['alim']
    : Array.isArray(school?.activeProjects) && school.activeProjects.length > 0
    ? school.activeProjects
    : ['arif', 'alim', 'pusula', 'rahle'];

  const levelInfo = classifySchoolLevel(school, []);

  return {
    schoolId: school?.id || 'unknown',
    schoolName: school?.name || school?.id || 'Kurum',
    districtId: school?.districtId,
    districtName,
    schoolLevel: levelInfo.key,
    schoolLevelLabel: levelInfo.label,
    isSpecialEducation: Boolean(school?.isSpecialEducation),
    activeProjects,
    schoolPrincipal: '',
    studentCount: 0,
    teacherCount: 0,
    classCount: 0,
    hasAnyData: false,
    activeDataModuleCount: 0,
    dataModules: [],
    activeProjectsWithDataCount: 0,
    activeProjectsTotalCount: activeProjects.length,
    dataCompletenessRate: 0,
    lastDataEntryAt: null,
    daysSinceLastEntry: null,
    lastFetchedAt: new Date().toISOString(),
    pusula: {
      active: activeProjects.includes('pusula'),
      hasData: false,
      coachedStudentCount: 0,
      studentsWithExamCount: 0,
      totalExamRecords: 0,
      lgsExamCount: 0,
      lgsAvgScore: 0,
      lgsAvgTotalNet: 0,
      lgsSubjects: { tur: 0, sos: 0, din: 0, ing: 0, mat: 0, fen: 0 },
      tytExamCount: 0,
      tytAvgNet: 0,
      aytExamCount: 0,
      aytAvgNet: 0,
      weeklyQuestionGoalAvg: 0,
      coachingNoteCount: 0,
      weeklyPlanCount: 0,
      examBreakdowns: [],
    },
    writtenExams: {
      hasData: false,
      examCount: 0,
      totalStudentEntries: 0,
      avgScore: 0,
      passRate: 0,
      feedbackCount: 0,
      studiedFeedbackRate: 0,
      exams: [],
      outcomeGaps: [],
      allOutcomes: [],
    },
    alim: {
      active: activeProjects.includes('alim'),
      hasData: false,
      kelimelikActiveStudents: 0,
      kelimelikTotalCorrect: 0,
      kelimelikAvgCorrect: 0,
      makaleSubmissionCount: 0,
      makalePassedCount: 0,
      makalePassRate: 0,
      makaleUniqueStudents: 0,
      makaleAvgMinutes: 0,
      makaleAvgScore: 0,
      makaleScoredCount: 0,
      edebiyatActiveStudents: 0,
      edebiyatMemorizedCount: 0,
      edebiyatScenarioCount: 0,
      edebiyatCreativeCount: 0,
      edebiyatCompletedCount: 0,
      edebiyatShowcaseCount: 0,
      edebiyatAvgScore: 0,
      edebiyatReviewedCount: 0,
      hizliOkumaStudentCount: 0,
      hizliOkumaAvgWpm: 0,
      hizliOkumaAvgComp: 0,
      hizliOkumaTotalExercises: 0,
      mitReportCount: 0,
      mitDiagnosticStudentCount: 0,
      mitDiagnosticCompletionRate: 0,
      mitMathCount: 0,
      mitMathAccuracy: 0,
      mitMathSuccessAvg: 0,
      mitMathScoredItems: 0,
      mitStudyCount: 0,
      bepDocCount: 0,
      bepStudentCount: 0,
      bepTotalGoals: 0,
      bepCompletedGoals: 0,
      bepCompletionRate: 0,
    },
    arif: {
      active: activeProjects.includes('arif'),
      hasData: false,
      portfolioCount: 0,
      erdemActivityCount: 0,
      erdemAvgScore: 0,
      assignmentCount: 0,
      homeworkCompletedCount: 0,
      homeworkTotalRecords: 0,
      homeworkRate: 0,
      gkAssignmentCount: 0,
      gkCompletedCount: 0,
      gkTotalRecords: 0,
      gkRate: 0,
      teacherPerfTeacherCount: 0,
      teacherPerfActivityCount: 0,
      socialClubCount: 0,
      ideaCount: 0,
    },
    rahle: {
      active: activeProjects.includes('rahle'),
      hasData: false,
      hafizCandidateCount: 0,
      activeProfileCount: 0,
      totalMemorizedPages: 0,
      avgCompletedJuz: 0,
      cigCount: 0,
      piskinCount: 0,
      donusCount: 0,
      icazetCount: 0,
      totalLessonsGiven: 0,
      avgLessonScore: 0,
      sureDuaStudentCount: 0,
      sureDuaCompletionRate: 0,
      sureDuaCompletedItemsTotal: 0,
      yuzundenStudentCount: 0,
      yuzundenPrepRate: 0,
    },
    attendanceAndGuidance: {
      hasData: false,
      trackedAttendanceCount: 0,
      devamEdenCount: 0,
      surekliDevamsizCount: 0,
      kayitDondurduCount: 0,
      nakilCount: 0,
      absenteeismRate: 0,
      greenCardCount: 0,
      yellowCardCount: 0,
      redCardCount: 0,
      totalBehaviorLogs: 0,
      guidanceFormCount: 0,
      guidanceResponseCount: 0,
      guidanceFormTitles: [],
      attentionLevel: 'Veri Yok',
      attentionReason: 'Devam, davranış kartı veya rehberlik kaydı henüz girilmemiş.',
    },
    timeline: {
      homework: [],
      erdem: [],
      lgsExams: [],
      writtenExams: [],
      makale: [],
      hizliOkuma: [],
      rahleEntries: [],
      behaviorGreen: [],
      behaviorYellow: [],
      behaviorRed: [],
      guidanceResponses: [],
    },
  };
}

export async function fetchRegionalAnalyticsDataset(
  targetSchools: any[],
  allSchoolsList: any[],
  options: {
    isProvincial: boolean;
    orgTitle: string;
    forceRefresh?: boolean;
    onProgress?: (loaded: number, total: number) => void;
  }
): Promise<Record<string, SchoolRealMetrics>> {
  const { isProvincial, orgTitle, forceRefresh = false, onProgress } = options;

  if (!targetSchools || targetSchools.length === 0) {
    return {};
  }

  const cacheKey = targetSchools
    .map((s) => s.id)
    .sort()
    .join('|');

  if (!forceRefresh) {
    const cached = datasetCache.get(cacheKey);
    if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
      if (onProgress) onProgress(targetSchools.length, targetSchools.length);
      return cached.data;
    }
  }

  const shared = await fetchSharedCollectionsOnce().catch(
    (): SharedCollectionsBundle => ({
      makaleBySchool: {},
      mitReportsBySchool: {},
      mitMathBySchool: {},
      mitStudyBySchool: {},
      hizliProfilesBySchool: {},
    })
  );
  const resultMap: Record<string, SchoolRealMetrics> = {};
  const districtNameById = new Map<string, string>();
  allSchoolsList.forEach((s) => {
    if (s.type === 'ilce' && s.id) {
      districtNameById.set(s.id, s.name || s.id);
    }
  });

  // Controlled concurrency: 4 schools per batch to stay fast and quota-friendly
  const BATCH_SIZE = 4;
  let completed = 0;
  if (onProgress) onProgress(0, targetSchools.length);

  for (let i = 0; i < targetSchools.length; i += BATCH_SIZE) {
    const batch = targetSchools.slice(i, i + BATCH_SIZE);
    const batchResults = await Promise.all(
      batch.map((sch) => {
        const dName = sch.districtId
          ? districtNameById.get(sch.districtId) || 'İlçe'
          : isProvincial
          ? 'Merkez İlçe'
          : orgTitle;
        return fetchSchoolRealMetrics(sch, dName, shared).catch(() =>
          createEmptySchoolMetrics(sch, dName)
        );
      })
    );

    batchResults.forEach((metrics) => {
      resultMap[metrics.schoolId] = metrics;
    });

    completed += batch.length;
    if (onProgress) onProgress(completed, targetSchools.length);
  }

  datasetCache.set(cacheKey, { fetchedAt: Date.now(), data: resultMap });
  return resultMap;
}

/**
 * Pure data-first comparator: schools with real data ALWAYS appear above empty schools.
 */
export function sortSchoolsDataFirst(
  list: SchoolRealMetrics[],
  hasModuleDataFn: (m: SchoolRealMetrics) => boolean,
  metricValueFn: (m: SchoolRealMetrics) => number
): SchoolRealMetrics[] {
  return [...list].sort((a, b) => {
    const aHas = hasModuleDataFn(a) ? 1 : 0;
    const bHas = hasModuleDataFn(b) ? 1 : 0;
    if (aHas !== bHas) return bHas - aHas;

    const diff = metricValueFn(b) - metricValueFn(a);
    if (diff !== 0) return diff;

    if (a.hasAnyData !== b.hasAnyData) return a.hasAnyData ? -1 : 1;
    if (b.studentCount !== a.studentCount) return b.studentCount - a.studentCount;
    return a.schoolName.localeCompare(b.schoolName, 'tr');
  });
}

export function computeRegionalMacroSummary(list: SchoolRealMetrics[]): RegionalMacroSummary {
  const avgOver = (items: SchoolRealMetrics[], getter: (m: SchoolRealMetrics) => number, decimals: 1 | 2 = 1) => {
    if (items.length === 0) return 0;
    const val = items.reduce((acc, item) => acc + getter(item), 0) / items.length;
    return decimals === 2 ? round2(val) : round1(val);
  };

  const schoolsWithData = list.filter((m) => m.hasAnyData);
  const pusulaData = list.filter((m) => m.pusula.hasData);
  const lgsSchools = list.filter((m) => m.pusula.lgsExamCount > 0);
  const tytSchools = list.filter((m) => m.pusula.tytExamCount > 0);
  const aytSchools = list.filter((m) => m.pusula.aytExamCount > 0);
  const writtenSchools = list.filter((m) => m.writtenExams.examCount > 0);
  const alimData = list.filter((m) => m.alim.hasData);
  const makaleSchools = list.filter((m) => m.alim.makaleSubmissionCount > 0);
  const edebiyatSchools = list.filter((m) => m.alim.edebiyatActiveStudents > 0 || m.alim.edebiyatCompletedCount > 0);
  const edebiyatScoredSchoolsList = list.filter((m) => m.alim.edebiyatReviewedCount > 0);
  const hizliSchools = list.filter((m) => m.alim.hizliOkumaStudentCount > 0);
  const mitDataSchoolsList = list.filter(
    (m) => m.alim.mitReportCount > 0 || m.alim.mitMathCount > 0 || m.alim.mitStudyCount > 0
  );
  const mitDiagSchools = list.filter((m) => m.alim.mitDiagnosticStudentCount > 0 && m.studentCount > 0);
  const mitMathSchools = list.filter((m) => m.alim.mitMathScoredItems > 0);
  const bepSchools = list.filter((m) => m.alim.bepTotalGoals > 0);
  const arifData = list.filter((m) => m.arif.hasData);
  const hwSchools = list.filter((m) => m.arif.homeworkTotalRecords > 0);
  const gkSchools = list.filter((m) => m.arif.gkTotalRecords > 0);
  const rahleData = list.filter((m) => m.rahle.hasData);
  const rahleActiveJuz = list.filter((m) => m.rahle.activeProfileCount > 0);
  const sureDuaSchools = list.filter((m) => m.rahle.sureDuaStudentCount > 0);
  const yuzundenSchools = list.filter((m) => m.rahle.yuzundenStudentCount > 0);
  const attData = list.filter((m) => m.attendanceAndGuidance.hasData);
  const attTrackedSchools = list.filter((m) => m.attendanceAndGuidance.trackedAttendanceCount > 0);

  return {
    schoolCount: list.length,
    schoolsWithDataCount: schoolsWithData.length,
    schoolsWithoutDataCount: list.length - schoolsWithData.length,
    avgDataCompletenessRate:
      list.length > 0
        ? Math.round(list.reduce((a, b) => a + b.dataCompletenessRate, 0) / list.length)
        : 0,
    passive15DaysCount: list.filter((m) => isSchoolPassive(m, 15)).length,
    passive30DaysCount: list.filter((m) => isSchoolPassive(m, 30)).length,
    totalStudents: list.reduce((a, b) => a + b.studentCount, 0),
    totalTeachers: list.reduce((a, b) => a + b.teacherCount, 0),
    totalClasses: list.reduce((a, b) => a + b.classCount, 0),

    pusulaDataSchools: pusulaData.length,
    lgsDataSchools: lgsSchools.length,
    totalExamRecords: list.reduce((a, b) => a + b.pusula.totalExamRecords, 0),
    avgLgsScore: avgOver(lgsSchools, (m) => m.pusula.lgsAvgScore, 2),
    avgLgsNet: avgOver(lgsSchools, (m) => m.pusula.lgsAvgTotalNet, 2),
    avgLgsSubjects: {
      tur: avgOver(lgsSchools, (m) => m.pusula.lgsSubjects.tur, 2),
      sos: avgOver(lgsSchools, (m) => m.pusula.lgsSubjects.sos, 2),
      din: avgOver(lgsSchools, (m) => m.pusula.lgsSubjects.din, 2),
      ing: avgOver(lgsSchools, (m) => m.pusula.lgsSubjects.ing, 2),
      mat: avgOver(lgsSchools, (m) => m.pusula.lgsSubjects.mat, 2),
      fen: avgOver(lgsSchools, (m) => m.pusula.lgsSubjects.fen, 2),
    },
    avgTytNet: avgOver(tytSchools, (m) => m.pusula.tytAvgNet, 1),
    avgAytNet: avgOver(aytSchools, (m) => m.pusula.aytAvgNet, 1),
    tytDataSchools: tytSchools.length,
    aytDataSchools: aytSchools.length,
    totalCoachedStudents: list.reduce((a, b) => a + b.pusula.coachedStudentCount, 0),

    writtenExamDataSchools: writtenSchools.length,
    totalWrittenExams: list.reduce((a, b) => a + b.writtenExams.examCount, 0),
    totalWrittenStudentEntries: list.reduce((a, b) => a + b.writtenExams.totalStudentEntries, 0),
    avgWrittenScore: avgOver(writtenSchools, (m) => m.writtenExams.avgScore, 1),
    avgWrittenPassRate: avgOver(writtenSchools, (m) => m.writtenExams.passRate, 1),
    totalFeedbackDocs: list.reduce((a, b) => a + b.writtenExams.feedbackCount, 0),

    alimDataSchools: alimData.length,
    totalKelimelikCorrect: list.reduce((a, b) => a + b.alim.kelimelikTotalCorrect, 0),
    makaleDataSchools: makaleSchools.length,
    totalMakaleSubmissions: list.reduce((a, b) => a + b.alim.makaleSubmissionCount, 0),
    avgMakalePassRate: avgOver(makaleSchools, (m) => m.alim.makalePassRate, 1),
    edebiyatDataSchools: edebiyatSchools.length,
    totalEdebiyatMemorized: list.reduce((a, b) => a + b.alim.edebiyatMemorizedCount, 0),
    totalEdebiyatCreative: list.reduce((a, b) => a + b.alim.edebiyatCreativeCount, 0),
    totalEdebiyatCompleted: list.reduce((a, b) => a + b.alim.edebiyatCompletedCount, 0),
    avgEdebiyatScore: avgOver(edebiyatScoredSchoolsList, (m) => m.alim.edebiyatAvgScore, 1),
    edebiyatScoredSchools: edebiyatScoredSchoolsList.length,
    avgHizliOkumaWpm: Math.round(avgOver(hizliSchools, (m) => m.alim.hizliOkumaAvgWpm, 1)),
    hizliOkumaDataSchools: hizliSchools.length,
    mitDataSchools: mitDataSchoolsList.length,
    totalMitRecords: list.reduce((a, b) => a + b.alim.mitReportCount + b.alim.mitMathCount + b.alim.mitStudyCount, 0),
    totalMitDiagnosticStudents: list.reduce((a, b) => a + b.alim.mitDiagnosticStudentCount, 0),
    mitDiagnosticDataSchools: mitDiagSchools.length,
    avgMitDiagnosticRate: avgOver(mitDiagSchools, (m) => m.alim.mitDiagnosticCompletionRate, 1),
    mitMathDataSchools: mitMathSchools.length,
    avgMitMathSuccessAvg: avgOver(mitMathSchools, (m) => m.alim.mitMathSuccessAvg, 1),
    totalBepStudents: list.reduce((a, b) => a + b.alim.bepStudentCount, 0),
    avgBepCompletionRate: avgOver(bepSchools, (m) => m.alim.bepCompletionRate, 1),
    bepDataSchools: bepSchools.length,

    arifDataSchools: arifData.length,
    totalErdemActivities: list.reduce((a, b) => a + b.arif.erdemActivityCount, 0),
    avgHomeworkRate: avgOver(hwSchools, (m) => m.arif.homeworkRate, 1),
    homeworkDataSchools: hwSchools.length,
    avgGkRate: avgOver(gkSchools, (m) => m.arif.gkRate, 1),
    gkDataSchools: gkSchools.length,
    totalTeacherPerfActivities: list.reduce((a, b) => a + b.arif.teacherPerfActivityCount, 0),
    totalSocialClubs: list.reduce((a, b) => a + b.arif.socialClubCount, 0),
    totalIdeas: list.reduce((a, b) => a + b.arif.ideaCount, 0),

    rahleDataSchools: rahleData.length,
    totalHafizCandidates: list.reduce((a, b) => a + b.rahle.hafizCandidateCount, 0),
    avgCompletedJuz: avgOver(rahleActiveJuz, (m) => m.rahle.avgCompletedJuz, 1),
    totalIcazet: list.reduce((a, b) => a + b.rahle.icazetCount, 0),
    totalRahleLessons: list.reduce((a, b) => a + b.rahle.totalLessonsGiven, 0),
    sureDuaDataSchools: sureDuaSchools.length,
    totalSureDuaStudents: list.reduce((a, b) => a + b.rahle.sureDuaStudentCount, 0),
    avgSureDuaCompletionRate: avgOver(sureDuaSchools, (m) => m.rahle.sureDuaCompletionRate, 1),
    yuzundenDataSchools: yuzundenSchools.length,
    totalYuzundenStudents: list.reduce((a, b) => a + b.rahle.yuzundenStudentCount, 0),
    avgYuzundenPrepRate: avgOver(yuzundenSchools, (m) => m.rahle.yuzundenPrepRate, 1),

    attendanceDataSchools: attData.length,
    totalDevamEden: list.reduce((a, b) => a + b.attendanceAndGuidance.devamEdenCount, 0),
    totalSurekliDevamsiz: list.reduce((a, b) => a + b.attendanceAndGuidance.surekliDevamsizCount, 0),
    totalKayitDondurdu: list.reduce((a, b) => a + b.attendanceAndGuidance.kayitDondurduCount, 0),
    totalNakil: list.reduce((a, b) => a + b.attendanceAndGuidance.nakilCount, 0),
    avgAbsenteeismRate: avgOver(attTrackedSchools, (m) => m.attendanceAndGuidance.absenteeismRate, 1),
    totalGreenCards: list.reduce((a, b) => a + b.attendanceAndGuidance.greenCardCount, 0),
    totalYellowCards: list.reduce((a, b) => a + b.attendanceAndGuidance.yellowCardCount, 0),
    totalRedCards: list.reduce((a, b) => a + b.attendanceAndGuidance.redCardCount, 0),
    totalGuidanceForms: list.reduce((a, b) => a + b.attendanceAndGuidance.guidanceFormCount, 0),
    totalGuidanceResponses: list.reduce((a, b) => a + b.attendanceAndGuidance.guidanceResponseCount, 0),
    priorityAttentionSchools: list.filter((m) => m.attendanceAndGuidance.attentionLevel === 'Öncelikli').length,
  };
}

export function classifySchoolLevel(
  school: any,
  classNames: string[] = []
): { key: SchoolLevelValue; label: string } {
  if (school?.isSpecialEducation) {
    return { key: 'ozel_egitim', label: 'Özel Eğitim' };
  }

  const rawText = [school?.schoolType, school?.level, school?.category, school?.name]
    .filter(Boolean)
    .join(' ');
  const norm = normalizeTr(rawText);

  if (
    norm.includes('ozel egitim') ||
    norm.includes('ozel egit') ||
    norm.includes('uygulama okulu') ||
    norm.includes('rehabilitasyon') ||
    norm.includes('is okulu')
  ) {
    return { key: 'ozel_egitim', label: 'Özel Eğitim' };
  }

  if (
    norm.includes('imam hatip') ||
    norm.includes('hafizlik') ||
    norm.includes('kuran kursu') ||
    /\biho\b/.test(norm) ||
    /\baihl\b/.test(norm) ||
    /\bihl\b/.test(norm)
  ) {
    return { key: 'imam_hatip', label: 'İmam Hatip / Hafızlık' };
  }

  if (
    norm.includes('lise') ||
    norm.includes('anadolu') ||
    norm.includes('fen lisesi') ||
    norm.includes('mesleki') ||
    norm.includes('sosyal bilimler') ||
    /\bmtal\b/.test(norm)
  ) {
    return { key: 'lise', label: 'Lise' };
  }

  if (norm.includes('ortaokul') || norm.includes('yatili bolge') || /\bybo\b/.test(norm)) {
    return { key: 'ortaokul', label: 'Ortaokul' };
  }

  if (norm.includes('ilkokul') || norm.includes('anaokul')) {
    return { key: 'ilkokul', label: 'İlkokul' };
  }

  let maxGrade = 0;
  classNames.forEach((cn) => {
    const match = String(cn || '').trim().match(/^(\d{1,2})\b/);
    if (match) {
      const g = Number(match[1]);
      if (g >= 1 && g <= 12 && g > maxGrade) maxGrade = g;
    }
  });
  if (maxGrade >= 9) return { key: 'lise', label: 'Lise' };
  if (maxGrade >= 5) return { key: 'ortaokul', label: 'Ortaokul' };
  if (maxGrade >= 1) return { key: 'ilkokul', label: 'İlkokul' };

  return { key: 'ortaokul', label: 'Ortaokul' };
}

export function computeDistrictSummaries(
  myDistricts: any[],
  allSchools: any[],
  metricsMap: Record<string, SchoolRealMetrics>,
  orgTitle: string,
  allowedSchoolIds?: Set<string>
): DistrictRealSummary[] {
  const buildGroup = (id: string, name: string, dSchools: SchoolRealMetrics[]): DistrictRealSummary => {
    const sorted = sortSchoolsDataFirst(
      dSchools,
      (m) => m.hasAnyData,
      (m) => m.activeDataModuleCount * 1000 + m.studentCount
    );
    const schoolsWithData = sorted.filter((m) => m.hasAnyData).length;
    const arifDataSchools = sorted.filter((m) => m.arif.hasData).length;
    const arifHwSchools = sorted.filter((m) => m.arif.homeworkTotalRecords > 0);
    const alimDataSchools = sorted.filter((m) => m.alim.hasData).length;
    const alimMakaleSchools = sorted.filter((m) => m.alim.makaleSubmissionCount > 0);
    const pusulaDataSchools = sorted.filter((m) => m.pusula.hasData).length;
    const lgsSchools = sorted.filter((m) => m.pusula.lgsExamCount > 0);
    const writtenSchools = sorted.filter((m) => m.writtenExams.examCount > 0);
    const rahleDataSchools = sorted.filter((m) => m.rahle.hasData).length;
    const rahleActive = sorted.filter((m) => m.rahle.activeProfileCount > 0);

    return {
      id,
      name,
      schools: sorted,
      schoolsWithData,
      activeDataSchoolRate: sorted.length > 0 ? Math.round((schoolsWithData / sorted.length) * 100) : 0,
      avgDataCompletenessRate:
        sorted.length > 0
          ? Math.round(sorted.reduce((a, b) => a + b.dataCompletenessRate, 0) / sorted.length)
          : 0,
      passive15DaysCount: sorted.filter((m) => isSchoolPassive(m, 15)).length,
      passive30DaysCount: sorted.filter((m) => isSchoolPassive(m, 30)).length,
      studentCount: sorted.reduce((a, b) => a + b.studentCount, 0),
      teacherCount: sorted.reduce((a, b) => a + b.teacherCount, 0),
      classCount: sorted.reduce((a, b) => a + b.classCount, 0),
      arifDataSchools,
      avgArifHomeworkRate:
        arifHwSchools.length > 0
          ? round1(arifHwSchools.reduce((a, b) => a + b.arif.homeworkRate, 0) / arifHwSchools.length)
          : 0,
      totalArifErdemActivities: sorted.reduce((a, b) => a + b.arif.erdemActivityCount, 0),
      alimDataSchools,
      avgAlimMakalePassRate:
        alimMakaleSchools.length > 0
          ? round1(alimMakaleSchools.reduce((a, b) => a + b.alim.makalePassRate, 0) / alimMakaleSchools.length)
          : 0,
      totalAlimKelimelikCorrect: sorted.reduce((a, b) => a + b.alim.kelimelikTotalCorrect, 0),
      pusulaDataSchools,
      avgLgsScore:
        lgsSchools.length > 0
          ? round2(lgsSchools.reduce((a, b) => a + b.pusula.lgsAvgScore, 0) / lgsSchools.length)
          : 0,
      avgLgsNet:
        lgsSchools.length > 0
          ? round2(lgsSchools.reduce((a, b) => a + b.pusula.lgsAvgTotalNet, 0) / lgsSchools.length)
          : 0,
      lgsSchoolCount: lgsSchools.length,
      avgWrittenScore:
        writtenSchools.length > 0
          ? round1(writtenSchools.reduce((a, b) => a + b.writtenExams.avgScore, 0) / writtenSchools.length)
          : 0,
      writtenSchoolCount: writtenSchools.length,
      totalMakaleSubmissions: sorted.reduce((a, b) => a + b.alim.makaleSubmissionCount, 0),
      rahleDataSchools,
      totalHafizCandidates: sorted.reduce((a, b) => a + b.rahle.hafizCandidateCount, 0),
      avgCompletedJuz:
        rahleActive.length > 0
          ? round1(rahleActive.reduce((a, b) => a + b.rahle.avgCompletedJuz, 0) / rahleActive.length)
          : 0,
      totalRahleLessons: sorted.reduce((a, b) => a + b.rahle.totalLessonsGiven, 0),
      totalSurekliDevamsiz: sorted.reduce((a, b) => a + b.attendanceAndGuidance.surekliDevamsizCount, 0),
      totalRedCards: sorted.reduce((a, b) => a + b.attendanceAndGuidance.redCardCount, 0),
      totalGuidanceResponses: sorted.reduce((a, b) => a + b.attendanceAndGuidance.guidanceResponseCount, 0),
    };
  };

  const matchAllowed = (s: any) => !allowedSchoolIds || allowedSchoolIds.has(s.id);

  const groups: DistrictRealSummary[] = myDistricts
    .map((d: any) => {
      const dSchools = allSchools
        .filter((s: any) => s.districtId === d.id && matchAllowed(s))
        .map((s: any) => metricsMap[s.id])
        .filter(Boolean);
      return buildGroup(d.id, d.name, dSchools);
    })
    .filter((g) => !allowedSchoolIds || g.schools.length > 0);

  const merkezSchools = allSchools
    .filter((s: any) => !s.districtId && matchAllowed(s))
    .map((s: any) => metricsMap[s.id])
    .filter(Boolean);

  if (merkezSchools.length > 0) {
    groups.unshift(buildGroup('__merkez__', `${orgTitle} Merkez Okulları`, merkezSchools));
  }

  return groups.sort((a, b) => {
    if (b.schoolsWithData !== a.schoolsWithData) return b.schoolsWithData - a.schoolsWithData;
    return b.studentCount - a.studentCount;
  });
}

const MODULE_LABELS: Record<ModuleKey, string> = {
  arif: 'ARİF',
  alim: 'ALİM',
  pusula: 'PUSULA',
  rahle: 'RAHLE',
};

/**
 * Derives up to 3 genuine strengths and 3 genuine improvement areas strictly from real Firestore metrics.
 * Never fabricates scores when a module has no recorded data.
 */
export function computeSchoolStrengthsAndImprovements(
  school: SchoolRealMetrics,
  peers: SchoolRealMetrics[] = []
): { strengths: SchoolInsightItem[]; improvements: SchoolInsightItem[] } {
  const peerLgsSchools = peers.filter((p) => p.pusula.lgsExamCount > 0);
  const peerAvgLgs =
    peerLgsSchools.length > 0
      ? round1(peerLgsSchools.reduce((a, b) => a + b.pusula.lgsAvgScore, 0) / peerLgsSchools.length)
      : 0;
  const peerWrittenSchools = peers.filter((p) => p.writtenExams.examCount > 0);
  const peerAvgWritten =
    peerWrittenSchools.length > 0
      ? round1(peerWrittenSchools.reduce((a, b) => a + b.writtenExams.avgScore, 0) / peerWrittenSchools.length)
      : 0;

  const strengthCandidates: { score: number; item: SchoolInsightItem }[] = [];
  const improvementCandidates: { score: number; item: SchoolInsightItem }[] = [];

  // 1. Data completeness & freshness
  if (school.activeProjectsTotalCount > 0 && school.dataCompletenessRate >= 75) {
    strengthCandidates.push({
      score: 90 + school.dataCompletenessRate / 10,
      item: {
        title: 'Yüksek Modül Veri Doluluğu',
        metric: `%${school.dataCompletenessRate}`,
        detail: `${school.activeProjectsWithDataCount}/${school.activeProjectsTotalCount} aktif modülde canlı kayıt bulunuyor.`,
        module: 'Genel',
      },
    });
  } else if (school.activeProjectsTotalCount > 0 && school.activeProjectsWithDataCount < school.activeProjectsTotalCount) {
    const missingModules = school.activeProjects
      .filter((mk) => {
        if (mk === 'arif') return !school.arif.hasData;
        if (mk === 'alim') return !school.alim.hasData;
        if (mk === 'pusula') return !school.pusula.hasData && !school.writtenExams.hasData;
        if (mk === 'rahle') return !school.rahle.hasData;
        return false;
      })
      .map((mk) => MODULE_LABELS[mk]);
    improvementCandidates.push({
      score: school.dataCompletenessRate === 0 ? 105 : 88 - school.dataCompletenessRate * 0.3,
      item: {
        title: school.dataCompletenessRate === 0 ? 'Aktif Modüllerde Veri Girişi Yok' : 'Eksik Modül Veri Girişi',
        metric: `%${school.dataCompletenessRate} doluluk`,
        detail:
          missingModules.length > 0
            ? `${missingModules.join(', ')} modüllerinde henüz canlı kayıt bulunmuyor.`
            : 'Aktif modüllerde düzenli veri girişi başlatılması gerekiyor.',
        module: 'Genel',
      },
    });
  }

  if (school.daysSinceLastEntry !== null && school.daysSinceLastEntry <= 7) {
    strengthCandidates.push({
      score: 84,
      item: {
        title: 'Güncel Veri Akışı',
        metric: school.daysSinceLastEntry === 0 ? 'Bugün' : `${school.daysSinceLastEntry} gün önce`,
        detail: 'Okul kayıtları son 7 gün içinde aktif olarak güncellenmiş.',
        module: 'Genel',
      },
    });
  } else if (school.daysSinceLastEntry === null || school.daysSinceLastEntry >= 15) {
    improvementCandidates.push({
      score: school.daysSinceLastEntry === null ? 98 : 80 + Math.min(school.daysSinceLastEntry, 60) * 0.2,
      item: {
        title: school.daysSinceLastEntry === null ? 'Henüz Kayıt Tarihi Oluşmadı' : 'Veri Güncellemesi Gecikti',
        metric: school.daysSinceLastEntry === null ? 'Kayıt Yok' : `${school.daysSinceLastEntry} gündür pasif`,
        detail:
          school.daysSinceLastEntry === null
            ? 'Kurumda herhangi bir modüle tarihli kayıt girilmemiş.'
            : 'Son 15 gün içinde yeni deneme, yazılı, ödev veya takip kaydı girilmemiş.',
        module: 'Genel',
      },
    });
  }

  // 2. PUSULA (LGS / Deneme)
  if (school.pusula.lgsExamCount > 0) {
    if (peerAvgLgs > 0 && school.pusula.lgsAvgScore >= peerAvgLgs) {
      const diff = round1(school.pusula.lgsAvgScore - peerAvgLgs);
      strengthCandidates.push({
        score: 94 + Math.min(diff, 40) * 0.2,
        item: {
          title: 'LGS Deneme Başarısı',
          metric: `${school.pusula.lgsAvgScore.toFixed(1)} puan`,
          detail: `${school.pusula.lgsAvgTotalNet.toFixed(1)} net ortalaması (bölge ort. ${diff > 0 ? `+${diff}` : 'üzeri'}).`,
          module: 'PUSULA',
        },
      });
    } else if (school.pusula.lgsAvgScore >= 320) {
      strengthCandidates.push({
        score: 86,
        item: {
          title: 'LGS Deneme Performansı',
          metric: `${school.pusula.lgsAvgScore.toFixed(1)} puan`,
          detail: `${school.pusula.lgsExamCount} LGS kaydında ${school.pusula.lgsAvgTotalNet.toFixed(1)} ortalama net.`,
          module: 'PUSULA',
        },
      });
    } else if (peerAvgLgs > 0 && school.pusula.lgsAvgScore < peerAvgLgs - 10) {
      improvementCandidates.push({
        score: 86,
        item: {
          title: 'LGS Puan Ortalaması Bölge Altında',
          metric: `${school.pusula.lgsAvgScore.toFixed(1)} puan`,
          detail: `Bölge LGS ortalaması ${peerAvgLgs.toFixed(1)}; özellikle zayıf ders netlerinde takviye planlanabilir.`,
          module: 'PUSULA',
        },
      });
    }
  } else if (school.pusula.hasData && school.pusula.coachedStudentCount > 0) {
    strengthCandidates.push({
      score: 70,
      item: {
        title: 'Koçluk Takibi Aktif',
        metric: `${school.pusula.coachedStudentCount} öğrenci`,
        detail: `${school.pusula.weeklyPlanCount} çalışma planı ve ${school.pusula.coachingNoteCount} koçluk notu kayıtlı.`,
        module: 'PUSULA',
      },
    });
  }

  // 3. Written Exams & Outcome Gaps
  if (school.writtenExams.examCount > 0) {
    if (school.writtenExams.avgScore >= 70 || (peerAvgWritten > 0 && school.writtenExams.avgScore >= peerAvgWritten)) {
      strengthCandidates.push({
        score: 88,
        item: {
          title: 'Yazılı Sınav Ortalaması',
          metric: `${school.writtenExams.avgScore.toFixed(1)} puan`,
          detail: `${school.writtenExams.examCount} yazılı sınavda %${school.writtenExams.passRate} geçme oranı.`,
          module: 'Yazılı',
        },
      });
    } else if (school.writtenExams.avgScore < 60 || school.writtenExams.passRate < 65) {
      improvementCandidates.push({
        score: 85,
        item: {
          title: 'Yazılı Sınav Başarısı Desteklenmeli',
          metric: `${school.writtenExams.avgScore.toFixed(1)} puan`,
          detail: `${school.writtenExams.examCount} sınavda %${school.writtenExams.passRate} geçme oranı kaydedildi.`,
          module: 'Yazılı',
        },
      });
    }
    const worstGap = [...school.writtenExams.outcomeGaps].sort((a, b) => a.avgRate - b.avgRate)[0];
    if (worstGap && worstGap.avgRate < 65) {
      improvementCandidates.push({
        score: 84,
        item: {
          title: `${worstGap.subject} Kazanım Eksiği`,
          metric: `%${worstGap.avgRate} başarı`,
          detail: `"${worstGap.outcome}" kazanımında destek çalışması önerilir.`,
          module: 'Yazılı',
        },
      });
    }
  }

  // 4. ARİF
  if (school.arif.homeworkTotalRecords > 0) {
    if (school.arif.homeworkRate >= 65) {
      strengthCandidates.push({
        score: 82 + school.arif.homeworkRate * 0.1,
        item: {
          title: 'Ödev Tamamlama Disiplini',
          metric: `%${school.arif.homeworkRate}`,
          detail: `${school.arif.homeworkCompletedCount}/${school.arif.homeworkTotalRecords} ödev kaydı tamamlandı.`,
          module: 'ARİF',
        },
      });
    } else if (school.arif.homeworkRate < 60) {
      improvementCandidates.push({
        score: 79,
        item: {
          title: 'Ödev Tamamlama Oranı Düşük',
          metric: `%${school.arif.homeworkRate}`,
          detail: `${school.arif.homeworkTotalRecords} ödev kaydında takip ve geri bildirim artırılabilir.`,
          module: 'ARİF',
        },
      });
    }
  }
  if (school.arif.erdemActivityCount > 0) {
    strengthCandidates.push({
      score: school.arif.erdemActivityCount >= 3 ? 78 : 66,
      item: {
        title: 'Erdem & Değerler Faaliyetleri',
        metric: `${school.arif.erdemActivityCount} etkinlik`,
        detail:
          school.arif.erdemAvgScore > 0
            ? `Ortalama değerlendirme puanı ${school.arif.erdemAvgScore}, ${school.arif.socialClubCount} kulüp kaydı.`
            : `${school.arif.teacherPerfActivityCount} öğretmen performans ve ${school.arif.socialClubCount} kulüp kaydı.`,
        module: 'ARİF',
      },
    });
  }

  // 5. ALİM
  if (school.alim.makaleSubmissionCount > 0) {
    if (school.alim.makalePassRate >= 60) {
      strengthCandidates.push({
        score: 83,
        item: {
          title: 'Okuma & Makale Başarısı',
          metric: `%${school.alim.makalePassRate} başarı`,
          detail: `${school.alim.makaleSubmissionCount} makale gönderimi (${school.alim.makaleUniqueStudents} öğrenci).`,
          module: 'ALİM',
        },
      });
    } else {
      improvementCandidates.push({
        score: 77,
        item: {
          title: 'Makale Anlama Oranı Geliştirilebilir',
          metric: `%${school.alim.makalePassRate}`,
          detail: `${school.alim.makaleSubmissionCount} gönderimde okuduğunu anlama desteği planlanabilir.`,
          module: 'ALİM',
        },
      });
    }
  } else if (school.alim.kelimelikTotalCorrect > 0) {
    strengthCandidates.push({
      score: 74,
      item: {
        title: 'Kelimelik & Dil Etkinliği',
        metric: `${school.alim.kelimelikTotalCorrect} doğru`,
        detail: `${school.alim.kelimelikActiveStudents} aktif öğrenci (ort. ${school.alim.kelimelikAvgCorrect} doğru).`,
        module: 'ALİM',
      },
    });
  }
  if (school.alim.bepTotalGoals > 0) {
    if (school.alim.bepCompletionRate >= 60) {
      strengthCandidates.push({
        score: 81,
        item: {
          title: 'BEP Hedef Gerçekleşmesi',
          metric: `%${school.alim.bepCompletionRate}`,
          detail: `${school.alim.bepStudentCount} BEP öğrencisinde ${school.alim.bepCompletedGoals}/${school.alim.bepTotalGoals} hedef tamamlandı.`,
          module: 'ALİM',
        },
      });
    } else {
      improvementCandidates.push({
        score: 76,
        item: {
          title: 'BEP Hedef Takibi Desteklenmeli',
          metric: `%${school.alim.bepCompletionRate}`,
          detail: `${school.alim.bepStudentCount} BEP öğrencisinde ${school.alim.bepTotalGoals - school.alim.bepCompletedGoals} bekleyen hedef var.`,
          module: 'ALİM',
        },
      });
    }
  }

  // 6. RAHLE
  if (school.rahle.activeProfileCount > 0) {
    strengthCandidates.push({
      score: school.rahle.avgCompletedJuz >= 3 ? 85 : 72,
      item: {
        title: 'Hafızlık Süreç Takibi',
        metric: `${school.rahle.avgCompletedJuz} ort. cüz`,
        detail: `${school.rahle.hafizCandidateCount} hafız adayı, ${school.rahle.totalLessonsGiven} dinlenen ders.`,
        module: 'RAHLE',
      },
    });
  }

  // 7. Attendance & Behavior
  if (school.attendanceAndGuidance.hasData) {
    if (
      school.attendanceAndGuidance.attentionLevel === 'Öncelikli' ||
      school.attendanceAndGuidance.attentionLevel === 'Takip Önerilir'
    ) {
      improvementCandidates.push({
        score: school.attendanceAndGuidance.attentionLevel === 'Öncelikli' ? 96 : 82,
        item: {
          title:
            school.attendanceAndGuidance.attentionLevel === 'Öncelikli'
              ? 'Öncelikli Devam / Davranış Takibi'
              : 'Devam & Davranış İzleme Önerisi',
          metric: school.attendanceAndGuidance.attentionLevel,
          detail: school.attendanceAndGuidance.attentionReason,
          module: 'Devam/Rehberlik',
        },
      });
    } else if (school.attendanceAndGuidance.attentionLevel === 'Normal') {
      strengthCandidates.push({
        score: 76,
        item: {
          title: 'Dengeli Devam & Davranış Profili',
          metric: `${school.attendanceAndGuidance.greenCardCount} yeşil kart`,
          detail: `Sürekli devamsız ve kırmızı kart kaydı yok; ${school.attendanceAndGuidance.guidanceResponseCount} rehberlik yanıtı.`,
          module: 'Devam/Rehberlik',
        },
      });
    }
  } else if (school.studentCount > 0) {
    improvementCandidates.push({
      score: 68,
      item: {
        title: 'Devam ve Rehberlik Kaydı Girilmemiş',
        metric: 'Veri Girişi Yok',
        detail: 'Öğrenci devam durumu, davranış kartı veya rehberlik formu henüz kayıtlı değil.',
        module: 'Devam/Rehberlik',
      },
    });
  }

  const pickTop3 = (arr: { score: number; item: SchoolInsightItem }[]): SchoolInsightItem[] => {
    const seen = new Set<string>();
    const out: SchoolInsightItem[] = [];
    arr
      .sort((a, b) => b.score - a.score)
      .forEach((entry) => {
        if (out.length >= 3 || seen.has(entry.item.title)) return;
        seen.add(entry.item.title);
        out.push(entry.item);
      });
    return out;
  };

  return {
    strengths: pickTop3(strengthCandidates),
    improvements: pickTop3(improvementCandidates),
  };
}

export function aggregateRegionalOutcomeGaps(
  list: SchoolRealMetrics[],
  subjectFilter: string = 'all'
): RegionalOutcomeGap[] {
  const map = new Map<
    string,
    { subject: string; outcome: string; rateSum: number; weightSum: number; examCount: number; schools: Set<string> }
  >();

  list.forEach((m) => {
    m.writtenExams.outcomeGaps.forEach((gap) => {
      if (subjectFilter !== 'all' && gap.subject !== subjectFilter) return;
      const key = `${normalizeTr(gap.subject)}__${normalizeTr(gap.outcome)}`;
      const prev = map.get(key) || {
        subject: gap.subject,
        outcome: gap.outcome,
        rateSum: 0,
        weightSum: 0,
        examCount: 0,
        schools: new Set<string>(),
      };
      const weight = Math.max(1, gap.studentCount);
      prev.rateSum += gap.avgRate * weight;
      prev.weightSum += weight;
      prev.examCount += gap.examCount;
      prev.schools.add(gap.schoolName);
      map.set(key, prev);
    });
  });

  return Array.from(map.values())
    .map((item) => ({
      subject: item.subject,
      outcome: item.outcome,
      avgRate: item.weightSum > 0 ? round1(item.rateSum / item.weightSum) : 0,
      totalStudents: item.weightSum,
      schoolCount: item.schools.size,
      examCount: item.examCount,
      schools: Array.from(item.schools),
    }))
    .sort((a, b) => a.avgRate - b.avgRate || b.totalStudents - a.totalStudents)
    .slice(0, 30);
}

export function extractRegionalExamOptions(list: SchoolRealMetrics[]): RegionalExamOption[] {
  const map = new Map<
    string,
    { examKey: string; examName: string; type: 'LGS' | 'TYT' | 'AYT' | 'OTHER'; schools: Set<string>; participants: number }
  >();

  list.forEach((m) => {
    m.pusula.examBreakdowns.forEach((eb) => {
      const prev = map.get(eb.examKey) || {
        examKey: eb.examKey,
        examName: eb.examName,
        type: eb.type,
        schools: new Set<string>(),
        participants: 0,
      };
      prev.schools.add(m.schoolId);
      prev.participants += eb.participantCount;
      map.set(eb.examKey, prev);
    });
  });

  return Array.from(map.values())
    .map((x) => ({
      examKey: x.examKey,
      examName: x.examName,
      type: x.type,
      schoolCount: x.schools.size,
      totalParticipants: x.participants,
    }))
    .sort((a, b) => b.schoolCount - a.schoolCount || b.totalParticipants - a.totalParticipants);
}

export function extractWrittenExamSubjects(list: SchoolRealMetrics[]): string[] {
  const set = new Set<string>();
  list.forEach((m) => {
    m.writtenExams.exams.forEach((ex) => {
      if (ex.subject) set.add(ex.subject);
    });
  });
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'tr'));
}

const TR_MONTH_SHORT = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

export function getRegionalPeriodWindows(
  period: RegionalPeriodKey,
  nowMs: number = Date.now()
): {
  current: { startMs: number; endMs: number } | null;
  deltaCurrent: { startMs: number; endMs: number };
  deltaPrevious: { startMs: number; endMs: number };
  prevLabel: string;
  academicStartYear: number;
} {
  const now = new Date(nowMs);
  const ayStartYear = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  const DAY_MS = 86_400_000;

  const term1Start = new Date(ayStartYear, 8, 1, 0, 0, 0, 0).getTime();
  const term1End = new Date(ayStartYear + 1, 0, 31, 23, 59, 59, 999).getTime();
  const term2Start = new Date(ayStartYear + 1, 1, 1, 0, 0, 0, 0).getTime();
  const term2End = new Date(ayStartYear + 1, 5, 30, 23, 59, 59, 999).getTime();
  const prevTermBefore1Start = new Date(ayStartYear, 1, 1, 0, 0, 0, 0).getTime();
  const prevTermBefore1End = new Date(ayStartYear, 7, 31, 23, 59, 59, 999).getTime();

  const option = REGIONAL_PERIOD_OPTIONS.find((o) => o.key === period);
  const prevLabel = option?.prevLabel || 'önceki döneme göre';

  if (period === 'last_7_days') {
    const cur = { startMs: nowMs - 7 * DAY_MS, endMs: nowMs };
    const prev = { startMs: nowMs - 14 * DAY_MS, endMs: nowMs - 7 * DAY_MS };
    return { current: cur, deltaCurrent: cur, deltaPrevious: prev, prevLabel, academicStartYear: ayStartYear };
  }

  if (period === 'last_30_days') {
    const cur = { startMs: nowMs - 30 * DAY_MS, endMs: nowMs };
    const prev = { startMs: nowMs - 60 * DAY_MS, endMs: nowMs - 30 * DAY_MS };
    return { current: cur, deltaCurrent: cur, deltaPrevious: prev, prevLabel, academicStartYear: ayStartYear };
  }

  if (period === 'term_1') {
    const cur = { startMs: term1Start, endMs: term1End };
    const prev = { startMs: prevTermBefore1Start, endMs: prevTermBefore1End };
    return { current: cur, deltaCurrent: cur, deltaPrevious: prev, prevLabel, academicStartYear: ayStartYear };
  }

  if (period === 'term_2') {
    const cur = { startMs: term2Start, endMs: term2End };
    const prev = { startMs: term1Start, endMs: term1End };
    return { current: cur, deltaCurrent: cur, deltaPrevious: prev, prevLabel, academicStartYear: ayStartYear };
  }

  // full_year: no clipping on displayed totals; KPI deltas compare latest 30 days vs prior 30 days
  return {
    current: null,
    deltaCurrent: { startMs: nowMs - 30 * DAY_MS, endMs: nowMs },
    deltaPrevious: { startMs: nowMs - 60 * DAY_MS, endMs: nowMs - 30 * DAY_MS },
    prevLabel,
    academicStartYear: ayStartYear,
  };
}

function inWindow(ts: number, win: { startMs: number; endMs: number }): boolean {
  return ts >= win.startMs && ts <= win.endMs;
}

function matchesWrittenTermOrWindow(
  item: { ts: number; term: string },
  period: RegionalPeriodKey,
  win: { startMs: number; endMs: number }
): boolean {
  if (inWindow(item.ts, win)) return true;
  if (period === 'term_1' && /1\s*\.?\s*d[oö]nem/i.test(item.term)) return true;
  if (period === 'term_2' && /2\s*\.?\s*d[oö]nem/i.test(item.term)) return true;
  return false;
}

/**
 * Applies the selected time period filter to a school's real metrics in memory (zero extra Firestore reads).
 * For 'full_year', returns the original full-year metrics untouched.
 */
export function applyPeriodFilterToSchool(
  m: SchoolRealMetrics,
  period: RegionalPeriodKey,
  nowMs: number = Date.now()
): SchoolRealMetrics {
  if (period === 'full_year') return m;

  const { current } = getRegionalPeriodWindows(period, nowMs);
  if (!current) return m;

  const tl = m.timeline;
  const hwItems = tl.homework.filter((x) => inWindow(x.ts, current));
  const hwTotal = hwItems.length;
  const hwCompleted = hwItems.filter((x) => x.completed).length;
  const hwRate = hwTotal > 0 ? round1((hwCompleted / hwTotal) * 100) : 0;

  const erdemItems = tl.erdem.filter((x) => inWindow(x.ts, current));
  const lgsItems = tl.lgsExams.filter((x) => inWindow(x.ts, current));
  const lgsScoreValid = lgsItems.filter((x) => x.score > 0);
  const writtenItems = tl.writtenExams.filter((x) => matchesWrittenTermOrWindow(x, period, current));
  const makaleItems = tl.makale.filter((x) => inWindow(x.ts, current));
  const hizliItems = tl.hizliOkuma.filter((x) => inWindow(x.ts, current));
  const rahleItems = tl.rahleEntries.filter((x) => inWindow(x.ts, current));
  const greenItems = tl.behaviorGreen.filter((x) => inWindow(x.ts, current));
  const yellowItems = tl.behaviorYellow.filter((x) => inWindow(x.ts, current));
  const redItems = tl.behaviorRed.filter((x) => inWindow(x.ts, current));
  const guidanceItems = tl.guidanceResponses.filter((x) => inWindow(x.ts, current));

  const writtenTotalEntries = writtenItems.reduce((a, b) => a + b.enteredCount, 0);
  const writtenAvgScore =
    writtenTotalEntries > 0
      ? round1(writtenItems.reduce((a, b) => a + b.score * b.enteredCount, 0) / writtenTotalEntries)
      : 0;
  const writtenPassRate =
    writtenTotalEntries > 0
      ? round1(writtenItems.reduce((a, b) => a + b.passRate * b.enteredCount, 0) / writtenTotalEntries)
      : 0;

  const makalePassed = makaleItems.filter((x) => x.passed).length;
  const rahlePages = rahleItems.reduce((a, b) => a + b.pages, 0);
  const rahleLessons = rahleItems.reduce((a, b) => a + b.lessons, 0);

  const pusulaHasData = lgsItems.length > 0;
  const writtenHasData = writtenItems.length > 0;
  const alimHasData = makaleItems.length > 0 || hizliItems.length > 0;
  const arifHasData = hwTotal > 0 || erdemItems.length > 0;
  const rahleHasData = rahleLessons > 0;
  const behaviorTotal = greenItems.length + yellowItems.length + redItems.length;
  const attHasData =
    m.attendanceAndGuidance.trackedAttendanceCount > 0 || behaviorTotal > 0 || guidanceItems.length > 0;

  const dataModules: string[] = [];
  if (pusulaHasData) dataModules.push('PUSULA');
  if (writtenHasData) dataModules.push('Yazılı Analiz');
  if (alimHasData) dataModules.push('ALİM');
  if (arifHasData) dataModules.push('ARİF');
  if (rahleHasData) dataModules.push('RAHLE');
  if (attHasData) dataModules.push('Devam/Rehberlik');

  const moduleHasDataMap: Record<ModuleKey, boolean> = {
    arif: arifHasData,
    alim: alimHasData,
    pusula: pusulaHasData || writtenHasData,
    rahle: rahleHasData,
  };
  const activeProjectsWithDataCount = m.activeProjects.filter((mk) => moduleHasDataMap[mk]).length;
  const dataCompletenessRate =
    m.activeProjectsTotalCount > 0
      ? Math.round((activeProjectsWithDataCount / m.activeProjectsTotalCount) * 100)
      : 0;

  const filteredExamBreakdowns = m.pusula.examBreakdowns.filter((eb) => {
    const ebTs = parseTimestampMs(eb.date);
    return ebTs !== null ? inWindow(ebTs, current) : false;
  });

  return {
    ...m,
    hasAnyData: dataModules.length > 0,
    activeDataModuleCount: dataModules.length,
    dataModules,
    activeProjectsWithDataCount,
    dataCompletenessRate,
    pusula: {
      ...m.pusula,
      hasData: pusulaHasData,
      totalExamRecords: lgsItems.length,
      lgsExamCount: lgsItems.length,
      lgsAvgScore:
        lgsScoreValid.length > 0
          ? round2(lgsScoreValid.reduce((a, b) => a + b.score, 0) / lgsScoreValid.length)
          : 0,
      lgsAvgTotalNet:
        lgsItems.length > 0 ? round2(lgsItems.reduce((a, b) => a + b.net, 0) / lgsItems.length) : 0,
      examBreakdowns: filteredExamBreakdowns,
    },
    writtenExams: {
      ...m.writtenExams,
      hasData: writtenHasData,
      examCount: writtenItems.length,
      totalStudentEntries: writtenTotalEntries,
      avgScore: writtenAvgScore,
      passRate: writtenPassRate,
    },
    alim: {
      ...m.alim,
      hasData: alimHasData,
      makaleSubmissionCount: makaleItems.length,
      makalePassedCount: makalePassed,
      makalePassRate: makaleItems.length > 0 ? round1((makalePassed / makaleItems.length) * 100) : 0,
      hizliOkumaStudentCount: hizliItems.length,
      hizliOkumaAvgWpm:
        hizliItems.length > 0
          ? Math.round(hizliItems.reduce((a, b) => a + b.wpm, 0) / hizliItems.length)
          : 0,
    },
    arif: {
      ...m.arif,
      hasData: arifHasData,
      erdemActivityCount: erdemItems.length,
      homeworkTotalRecords: hwTotal,
      homeworkCompletedCount: hwCompleted,
      homeworkRate: hwRate,
    },
    rahle: {
      ...m.rahle,
      hasData: rahleHasData,
      totalMemorizedPages: rahlePages,
      totalLessonsGiven: rahleLessons,
      avgCompletedJuz:
        rahlePages > 0 ? round1(rahlePages / 20 / Math.max(1, m.rahle.activeProfileCount || 1)) : 0,
    },
    attendanceAndGuidance: {
      ...m.attendanceAndGuidance,
      hasData: attHasData,
      greenCardCount: greenItems.length,
      yellowCardCount: yellowItems.length,
      redCardCount: redItems.length,
      totalBehaviorLogs: behaviorTotal,
      guidanceResponseCount: guidanceItems.length,
    },
  };
}

function buildMetricDelta(
  curr: number | null,
  prev: number | null,
  comparisonLabel: string
): MetricDelta {
  if (curr === null || prev === null || prev === 0) {
    return {
      hasComparison: false,
      direction: 'none',
      percentChange: 0,
      absoluteChange: 0,
      formatted: 'Önceki veri yok',
      comparisonLabel,
    };
  }
  const absDiff = round2(curr - prev);
  const pct = round1(((curr - prev) / Math.abs(prev)) * 100);
  if (Math.abs(pct) < 0.05) {
    return {
      hasComparison: true,
      direction: 'flat',
      percentChange: 0,
      absoluteChange: absDiff,
      formatted: '0.0% →',
      comparisonLabel,
    };
  }
  const isUp = pct > 0;
  return {
    hasComparison: true,
    direction: isUp ? 'up' : 'down',
    percentChange: pct,
    absoluteChange: absDiff,
    formatted: `${isUp ? '+' : ''}${pct.toFixed(1)}% ${isUp ? '↑' : '↓'}`,
    comparisonLabel,
  };
}

/**
 * Computes genuine period-over-period KPI delta badges strictly from real timestamped school records.
 */
export function computeRegionalKpiDeltas(
  schools: SchoolRealMetrics[],
  period: RegionalPeriodKey,
  nowMs: number = Date.now()
): RegionalKpiDeltas {
  const { deltaCurrent, deltaPrevious, prevLabel } = getRegionalPeriodWindows(period, nowMs);

  const summarizeWindow = (win: { startMs: number; endMs: number }) => {
    let hwTotal = 0;
    let hwComp = 0;
    let lgsScoreSum = 0;
    let lgsScoreCnt = 0;
    let lgsNetSum = 0;
    let lgsNetCnt = 0;
    let writtenWeightedSum = 0;
    let writtenWeight = 0;
    let wpmSum = 0;
    let wpmCnt = 0;
    let rahlePages = 0;
    let rahleEntriesCnt = 0;
    let alertCount = 0;
    let behaviorTotal = 0;
    let totalEntries = 0;

    schools.forEach((m) => {
      const tl = m.timeline;
      if (!tl) return;

      tl.homework.forEach((x) => {
        if (!inWindow(x.ts, win)) return;
        hwTotal++;
        totalEntries++;
        if (x.completed) hwComp++;
      });
      tl.erdem.forEach((x) => {
        if (inWindow(x.ts, win)) totalEntries++;
      });
      tl.lgsExams.forEach((x) => {
        if (!inWindow(x.ts, win)) return;
        totalEntries++;
        if (x.score > 0) {
          lgsScoreSum += x.score;
          lgsScoreCnt++;
        }
        lgsNetSum += x.net;
        lgsNetCnt++;
      });
      tl.writtenExams.forEach((x) => {
        if (!inWindow(x.ts, win)) return;
        totalEntries++;
        const w = Math.max(1, x.enteredCount);
        writtenWeightedSum += x.score * w;
        writtenWeight += w;
      });
      tl.makale.forEach((x) => {
        if (inWindow(x.ts, win)) totalEntries++;
      });
      tl.hizliOkuma.forEach((x) => {
        if (!inWindow(x.ts, win)) return;
        totalEntries++;
        wpmSum += x.wpm;
        wpmCnt++;
      });
      tl.rahleEntries.forEach((x) => {
        if (!inWindow(x.ts, win)) return;
        totalEntries += x.lessons;
        rahlePages += x.pages;
        rahleEntriesCnt += x.lessons;
      });
      tl.behaviorRed.forEach((x) => {
        if (inWindow(x.ts, win)) {
          alertCount++;
          behaviorTotal++;
          totalEntries++;
        }
      });
      tl.behaviorYellow.forEach((x) => {
        if (inWindow(x.ts, win)) {
          alertCount++;
          behaviorTotal++;
          totalEntries++;
        }
      });
      tl.behaviorGreen.forEach((x) => {
        if (inWindow(x.ts, win)) {
          behaviorTotal++;
          totalEntries++;
        }
      });
      tl.guidanceResponses.forEach((x) => {
        if (inWindow(x.ts, win)) totalEntries++;
      });
    });

    return {
      totalEntries: totalEntries > 0 ? totalEntries : null,
      homeworkRate: hwTotal > 0 ? round1((hwComp / hwTotal) * 100) : null,
      lgsScore: lgsScoreCnt > 0 ? round2(lgsScoreSum / lgsScoreCnt) : null,
      lgsNet: lgsNetCnt > 0 ? round2(lgsNetSum / lgsNetCnt) : null,
      writtenScore: writtenWeight > 0 ? round1(writtenWeightedSum / writtenWeight) : null,
      hizliWpm: wpmCnt > 0 ? round1(wpmSum / wpmCnt) : null,
      rahleJuz: rahleEntriesCnt > 0 ? round2(rahlePages / 20) : null,
      behaviorAlerts: behaviorTotal > 0 ? alertCount : null,
    };
  };

  const cur = summarizeWindow(deltaCurrent);
  const prev = summarizeWindow(deltaPrevious);

  return {
    activeRecords: buildMetricDelta(cur.totalEntries, prev.totalEntries, prevLabel),
    lgsScore: buildMetricDelta(cur.lgsScore, prev.lgsScore, prevLabel),
    writtenScore: buildMetricDelta(cur.writtenScore, prev.writtenScore, prevLabel),
    behaviorAlerts: buildMetricDelta(cur.behaviorAlerts, prev.behaviorAlerts, prevLabel),
    homeworkRate: buildMetricDelta(cur.homeworkRate, prev.homeworkRate, prevLabel),
    lgsNet: buildMetricDelta(cur.lgsNet, prev.lgsNet, prevLabel),
    hizliWpm: buildMetricDelta(cur.hizliWpm, prev.hizliWpm, prevLabel),
    rahleJuz: buildMetricDelta(cur.rahleJuz, prev.rahleJuz, prevLabel),
    comparisonLabel: prevLabel,
  };
}

/**
 * Aggregates real month-by-month regional development trends for:
 * 1) Ödev Tamamlama Oranı (%)
 * 2) Deneme Net Ortalaması (LGS Net)
 * 3) Hızlı Okuma (WPM)
 * 4) Rahle Cüz İlerlemesi (Cüz)
 */
export function computeRegionalMonthlyTrends(
  schools: SchoolRealMetrics[],
  period: RegionalPeriodKey,
  nowMs: number = Date.now()
): MonthlyTrendPoint[] {
  const { academicStartYear: defaultAyStartYear } = getRegionalPeriodWindows(period, nowMs);
  const now = new Date(nowMs);

  let effectiveAyStartYear = defaultAyStartYear;
  if (period === 'full_year') {
    const defaultStart = new Date(defaultAyStartYear, 8, 1, 0, 0, 0, 0).getTime();
    const defaultEnd = new Date(defaultAyStartYear + 1, 5, 30, 23, 59, 59, 999).getTime();
    let hasInDefault = false;
    let maxRealTs = 0;
    const inspectTs = (ts: number) => {
      if (ts >= defaultStart && ts <= defaultEnd) hasInDefault = true;
      if (ts > maxRealTs) maxRealTs = ts;
    };
    schools.forEach((m) => {
      const tl = m.timeline;
      if (!tl) return;
      tl.homework.forEach((x) => inspectTs(x.ts));
      tl.lgsExams.forEach((x) => inspectTs(x.ts));
      tl.hizliOkuma.forEach((x) => inspectTs(x.ts));
      tl.rahleEntries.forEach((x) => inspectTs(x.ts));
    });
    if (!hasInDefault && maxRealTs > 0) {
      const latest = new Date(maxRealTs);
      effectiveAyStartYear = latest.getMonth() >= 8 ? latest.getFullYear() : latest.getFullYear() - 1;
    }
  }

  const monthSpecs: { year: number; month: number }[] = [];
  if (period === 'term_1') {
    // Sep .. Jan (5 months)
    for (let i = 0; i < 5; i++) {
      const m = (8 + i) % 12;
      const y = 8 + i >= 12 ? effectiveAyStartYear + 1 : effectiveAyStartYear;
      monthSpecs.push({ year: y, month: m });
    }
  } else if (period === 'term_2') {
    // Feb .. Jun (5 months)
    for (let m = 1; m <= 5; m++) {
      monthSpecs.push({ year: effectiveAyStartYear + 1, month: m });
    }
  } else if (period === 'last_7_days' || period === 'last_30_days') {
    // Last 6 months ending at current month for readable monthly progression
    for (let back = 5; back >= 0; back--) {
      const d = new Date(now.getFullYear(), now.getMonth() - back, 1);
      monthSpecs.push({ year: d.getFullYear(), month: d.getMonth() });
    }
  } else {
    // full_year: Sep .. Jun (10 academic months)
    for (let i = 0; i < 10; i++) {
      const m = (8 + i) % 12;
      const y = 8 + i >= 12 ? effectiveAyStartYear + 1 : effectiveAyStartYear;
      monthSpecs.push({ year: y, month: m });
    }
  }

  const buckets = new Map<
    string,
    {
      monthKey: string;
      label: string;
      shortLabel: string;
      hwTotal: number;
      hwComp: number;
      lgsNetSum: number;
      lgsCount: number;
      wpmSum: number;
      wpmCount: number;
      rahlePages: number;
      rahleLessons: number;
    }
  >();

  monthSpecs.forEach(({ year, month }) => {
    const key = `${year}-${String(month + 1).padStart(2, '0')}`;
    const shortLabel = TR_MONTH_SHORT[month];
    buckets.set(key, {
      monthKey: key,
      label: `${shortLabel} ${year}`,
      shortLabel,
      hwTotal: 0,
      hwComp: 0,
      lgsNetSum: 0,
      lgsCount: 0,
      wpmSum: 0,
      wpmCount: 0,
      rahlePages: 0,
      rahleLessons: 0,
    });
  });

  const toMonthKey = (ts: number): string => {
    const d = new Date(ts);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  };

  schools.forEach((m) => {
    const tl = m.timeline;
    if (!tl) return;

    tl.homework.forEach((x) => {
      const b = buckets.get(toMonthKey(x.ts));
      if (!b) return;
      b.hwTotal++;
      if (x.completed) b.hwComp++;
    });

    tl.lgsExams.forEach((x) => {
      const b = buckets.get(toMonthKey(x.ts));
      if (!b) return;
      b.lgsNetSum += x.net;
      b.lgsCount++;
    });

    tl.hizliOkuma.forEach((x) => {
      const b = buckets.get(toMonthKey(x.ts));
      if (!b) return;
      b.wpmSum += x.wpm;
      b.wpmCount++;
    });

    tl.rahleEntries.forEach((x) => {
      const b = buckets.get(toMonthKey(x.ts));
      if (!b) return;
      b.rahlePages += x.pages;
      b.rahleLessons += x.lessons;
    });
  });

  return Array.from(buckets.values()).map((b) => ({
    monthKey: b.monthKey,
    label: b.label,
    shortLabel: b.shortLabel,
    homeworkRate: b.hwTotal > 0 ? round1((b.hwComp / b.hwTotal) * 100) : null,
    homeworkCount: b.hwTotal,
    lgsAvgNet: b.lgsCount > 0 ? round2(b.lgsNetSum / b.lgsCount) : null,
    lgsExamCount: b.lgsCount,
    hizliOkumaWpm: b.wpmCount > 0 ? Math.round(b.wpmSum / b.wpmCount) : null,
    hizliSessionCount: b.wpmCount,
    rahleJuzProgress: b.rahleLessons > 0 ? round2(b.rahlePages / 20) : null,
    rahleLessonCount: b.rahleLessons,
  }));
}

export interface RegionalPusulaOutcomeRank {
  key: string;
  title: string;
  subject: string;
  sourceLabel: 'LGS Deneme' | 'Yazılı Kazanım' | 'Yazılı Ders';
  avgRate: number;
  avgNet?: number;
  maxQuestions?: number;
  schoolCount: number;
  studentCount: number;
}

export interface RegionalPusulaOutcomeExtremes {
  lowest5Outcomes: RegionalPusulaOutcomeRank[];
  highest5Outcomes: RegionalPusulaOutcomeRank[];
  totalOutcomesCount: number;
  lowest5Subjects: RegionalPusulaOutcomeRank[];
  highest5Subjects: RegionalPusulaOutcomeRank[];
  totalSubjectsCount: number;
}

const LGS_SUBJECT_DEFS: { key: keyof SubjectNetAverages; label: string; maxQ: number }[] = [
  { key: 'tur', label: 'Türkçe', maxQ: 20 },
  { key: 'mat', label: 'Matematik', maxQ: 20 },
  { key: 'fen', label: 'Fen Bilimleri', maxQ: 20 },
  { key: 'sos', label: 'T.C. İnkılap Tarihi', maxQ: 10 },
  { key: 'din', label: 'Din Kültürü ve A.B.', maxQ: 10 },
  { key: 'ing', label: 'İngilizce', maxQ: 10 },
];

/**
 * Computes the 5 lowest-performing and 5 highest-performing subjects and question-level outcomes
 * across the selected province/district strictly from real Pusula exam & written-exam records.
 */
export function computeRegionalPusulaOutcomeExtremes(
  list: SchoolRealMetrics[],
  selectedExamKey: string = 'all'
): RegionalPusulaOutcomeExtremes {
  const splitTopAndBottom5 = (sortedAsc: RegionalPusulaOutcomeRank[]) => {
    const n = sortedAsc.length;
    if (n === 0) return { lowest: [], highest: [] };
    if (n === 1) return { lowest: [sortedAsc[0]], highest: [sortedAsc[0]] };
    const lowCount = Math.min(5, Math.ceil(n / 2));
    const lowest = sortedAsc.slice(0, lowCount);
    const remaining = n >= 10 ? sortedAsc.slice(n - 5) : sortedAsc.slice(lowCount);
    const highest = [...remaining].sort((a, b) => b.avgRate - a.avgRate).slice(0, 5);
    return { lowest, highest };
  };

  // 1. Question-level exam outcomes (Yazılı Kazanım) aggregated regionally across schools
  const outcomeAgg = new Map<
    string,
    {
      subject: string;
      outcome: string;
      weightedSum: number;
      totalStudents: number;
      schools: Set<string>;
    }
  >();

  list.forEach((m) => {
    const sourceOutcomes =
      Array.isArray(m.writtenExams.allOutcomes) && m.writtenExams.allOutcomes.length > 0
        ? m.writtenExams.allOutcomes
        : m.writtenExams.outcomeGaps || [];
    sourceOutcomes.forEach((g) => {
      const k = `${normalizeTr(g.subject)}__${normalizeTr(g.outcome)}`;
      const prev = outcomeAgg.get(k) || {
        subject: g.subject,
        outcome: g.outcome,
        weightedSum: 0,
        totalStudents: 0,
        schools: new Set<string>(),
      };
      const weight = Math.max(1, g.studentCount);
      prev.weightedSum += g.avgRate * weight;
      prev.totalStudents += g.studentCount;
      prev.schools.add(m.schoolId);
      outcomeAgg.set(k, prev);
    });
  });

  const outcomeRanksAsc: RegionalPusulaOutcomeRank[] = Array.from(outcomeAgg.entries())
    .map(([k, v]) => ({
      key: `out_${k}`,
      title: v.outcome,
      subject: v.subject,
      sourceLabel: 'Yazılı Kazanım' as const,
      avgRate: round1(v.weightedSum / Math.max(1, v.totalStudents)),
      schoolCount: v.schools.size,
      studentCount: v.totalStudents,
    }))
    .sort((a, b) => a.avgRate - b.avgRate);

  const outcomeSplit = splitTopAndBottom5(outcomeRanksAsc);

  // 2. Subject-level rates from Pusula LGS branch nets (plus written exam subjects if distinct)
  const subjectRanks: RegionalPusulaOutcomeRank[] = [];

  LGS_SUBJECT_DEFS.forEach((def) => {
    let weightedNetSum = 0;
    let totalWeight = 0;
    const schools = new Set<string>();

    list.forEach((m) => {
      let netVal = 0;
      let weight = 0;
      if (selectedExamKey === 'all') {
        if (m.pusula.lgsExamCount > 0) {
          netVal = Number(m.pusula.lgsSubjects[def.key] || 0);
          weight = Math.max(1, m.pusula.studentsWithExamCount || m.pusula.lgsExamCount);
        }
      } else {
        const found = m.pusula.examBreakdowns.find((eb) => eb.examKey === selectedExamKey);
        if (found) {
          netVal = Number(found.subjects[def.key] || 0);
          weight = Math.max(1, found.participantCount);
        }
      }
      if (weight > 0) {
        weightedNetSum += netVal * weight;
        totalWeight += weight;
        schools.add(m.schoolId);
      }
    });

    if (totalWeight > 0) {
      const avgNet = round2(weightedNetSum / totalWeight);
      const avgRate = round1(Math.max(0, Math.min(100, (avgNet / def.maxQ) * 100)));
      subjectRanks.push({
        key: `lgs_${def.key}`,
        title: `${def.label} (LGS Branşı)`,
        subject: def.label,
        sourceLabel: 'LGS Deneme',
        avgRate,
        avgNet,
        maxQuestions: def.maxQ,
        schoolCount: schools.size,
        studentCount: totalWeight,
      });
    }
  });

  // Also include written exam subject averages (weighted by enteredCount) when available
  const writtenSubjAgg = new Map<
    string,
    { label: string; weightedScoreSum: number; totalEntries: number; schools: Set<string> }
  >();
  list.forEach((m) => {
    m.writtenExams.exams.forEach((ex) => {
      if (ex.enteredCount <= 0) return;
      const nk = normalizeTr(ex.subject);
      if (!nk) return;
      const prev = writtenSubjAgg.get(nk) || {
        label: ex.subject,
        weightedScoreSum: 0,
        totalEntries: 0,
        schools: new Set<string>(),
      };
      prev.weightedScoreSum += ex.avgScore * ex.enteredCount;
      prev.totalEntries += ex.enteredCount;
      prev.schools.add(m.schoolId);
      writtenSubjAgg.set(nk, prev);
    });
  });

  writtenSubjAgg.forEach((v, nk) => {
    if (v.totalEntries <= 0) return;
    subjectRanks.push({
      key: `wr_${nk}`,
      title: `${v.label} (Yazılı Ort.)`,
      subject: v.label,
      sourceLabel: 'Yazılı Ders',
      avgRate: round1(Math.max(0, Math.min(100, v.weightedScoreSum / v.totalEntries))),
      schoolCount: v.schools.size,
      studentCount: v.totalEntries,
    });
  });

  const subjectsAsc = [...subjectRanks].sort((a, b) => a.avgRate - b.avgRate);
  const subjectSplit = splitTopAndBottom5(subjectsAsc);

  return {
    lowest5Outcomes: outcomeSplit.lowest,
    highest5Outcomes: outcomeSplit.highest,
    totalOutcomesCount: outcomeRanksAsc.length,
    lowest5Subjects: subjectSplit.lowest,
    highest5Subjects: subjectSplit.highest,
    totalSubjectsCount: subjectsAsc.length,
  };
}

// =========================================================================
// KPI BENCHMARK THRESHOLDS & AUTOMATIC EXECUTIVE BRIEF (DECISION SUPPORT)
// =========================================================================

export interface RegionalBenchmarks {
  homeworkRate: number;       // Minimum % (default 80)
  hizliOkumaWpm: number;      // Minimum WPM (default 180)
  bepCompletionRate: number;  // Minimum % (default 85)
  absenteeismMaxRate: number; // Maximum allowed % (default 5)
  updatedAt?: string;
}

export const DEFAULT_REGIONAL_BENCHMARKS: RegionalBenchmarks = {
  homeworkRate: 80,
  hizliOkumaWpm: 180,
  bepCompletionRate: 85,
  absenteeismMaxRate: 5,
};

export type BenchmarkStatus = 'above' | 'below' | 'none';

export interface SchoolBenchmarkEvaluation {
  homework: BenchmarkStatus;
  hizliOkuma: BenchmarkStatus;
  bep: BenchmarkStatus;
  absenteeism: BenchmarkStatus;
  aboveCount: number;
  belowCount: number;
  evaluatedCount: number;
  isBelowAnyTarget: boolean;
  belowLabels: string[];
}

export interface ExecutiveBriefTopSchool {
  schoolId: string;
  schoolName: string;
  districtName: string;
  compositeScore: number;
  highlight: string;
}

export interface RegionalExecutiveBrief {
  topSchools: ExecutiveBriefTopSchool[];
  criticalSupportCount: number;
  topRiskReason: string;
  topRiskReasonCount: number;
  passive15Count: number;
  belowBenchmarkSchoolCount: number;
  evaluatedBenchmarkSchoolCount: number;
}

function clampBenchmarkNum(raw: unknown, fallback: number, min: number, max: number): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.round(Math.max(min, Math.min(max, num)) * 10) / 10;
}

export function sanitizeRegionalBenchmarks(input?: Partial<RegionalBenchmarks> | null): RegionalBenchmarks {
  const src = input || {};
  return {
    homeworkRate: clampBenchmarkNum(src.homeworkRate, DEFAULT_REGIONAL_BENCHMARKS.homeworkRate, 10, 100),
    hizliOkumaWpm: Math.round(
      clampBenchmarkNum(src.hizliOkumaWpm, DEFAULT_REGIONAL_BENCHMARKS.hizliOkumaWpm, 50, 500)
    ),
    bepCompletionRate: clampBenchmarkNum(
      src.bepCompletionRate,
      DEFAULT_REGIONAL_BENCHMARKS.bepCompletionRate,
      10,
      100
    ),
    absenteeismMaxRate: clampBenchmarkNum(
      src.absenteeismMaxRate,
      DEFAULT_REGIONAL_BENCHMARKS.absenteeismMaxRate,
      0.5,
      50
    ),
    ...(typeof src.updatedAt === 'string' ? { updatedAt: src.updatedAt } : {}),
  };
}

function getBenchmarksStorageKey(orgId?: string): string {
  return `regional_benchmarks_v1_${orgId || 'default'}`;
}

export function readLocalRegionalBenchmarks(orgId?: string): RegionalBenchmarks {
  try {
    const raw = localStorage.getItem(getBenchmarksStorageKey(orgId));
    if (!raw) return { ...DEFAULT_REGIONAL_BENCHMARKS };
    return sanitizeRegionalBenchmarks(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_REGIONAL_BENCHMARKS };
  }
}

export async function loadRegionalBenchmarks(orgId?: string): Promise<RegionalBenchmarks> {
  const localVal = readLocalRegionalBenchmarks(orgId);
  if (!orgId) return localVal;
  try {
    const colName = orgId === 'default' ? 'system' : `system_${orgId}`;
    const snap = await getDoc(doc(db, colName, 'regionalBenchmarks'));
    if (snap.exists()) {
      const merged = sanitizeRegionalBenchmarks(snap.data() as Partial<RegionalBenchmarks>);
      try {
        localStorage.setItem(getBenchmarksStorageKey(orgId), JSON.stringify(merged));
      } catch {}
      return merged;
    }
  } catch {
    // Graceful fallback to localStorage if org Firestore settings doc is unavailable
  }
  return localVal;
}

export async function saveRegionalBenchmarks(
  orgId: string | undefined,
  benchmarks: Partial<RegionalBenchmarks>
): Promise<{ saved: RegionalBenchmarks; syncedToFirestore: boolean }> {
  const sanitized: RegionalBenchmarks = {
    ...sanitizeRegionalBenchmarks(benchmarks),
    updatedAt: new Date().toISOString(),
  };

  try {
    localStorage.setItem(getBenchmarksStorageKey(orgId), JSON.stringify(sanitized));
  } catch {}

  let syncedToFirestore = false;
  if (orgId) {
    try {
      const colName = orgId === 'default' ? 'system' : `system_${orgId}`;
      await setDoc(doc(db, colName, 'regionalBenchmarks'), sanitized, { merge: true });
      syncedToFirestore = true;
    } catch {
      syncedToFirestore = false;
    }
  }

  return { saved: sanitized, syncedToFirestore };
}

/**
 * Evaluates a school's real metrics against the active regional KPI thresholds.
 * Metrics without real records remain 'none' so missing data is never mislabeled.
 */
export function evaluateSchoolBenchmarks(
  m: SchoolRealMetrics,
  benchmarks: RegionalBenchmarks
): SchoolBenchmarkEvaluation {
  const belowLabels: string[] = [];

  const homework: BenchmarkStatus =
    m.arif.homeworkTotalRecords > 0
      ? m.arif.homeworkRate >= benchmarks.homeworkRate
        ? 'above'
        : 'below'
      : 'none';
  if (homework === 'below') {
    belowLabels.push(`Ödev %${m.arif.homeworkRate} (< %${benchmarks.homeworkRate})`);
  }

  const hizliOkuma: BenchmarkStatus =
    m.alim.hizliOkumaStudentCount > 0 && m.alim.hizliOkumaAvgWpm > 0
      ? m.alim.hizliOkumaAvgWpm >= benchmarks.hizliOkumaWpm
        ? 'above'
        : 'below'
      : 'none';
  if (hizliOkuma === 'below') {
    belowLabels.push(`Hızlı Okuma ${m.alim.hizliOkumaAvgWpm} (< ${benchmarks.hizliOkumaWpm} WPM)`);
  }

  const bep: BenchmarkStatus =
    m.alim.bepTotalGoals > 0
      ? m.alim.bepCompletionRate >= benchmarks.bepCompletionRate
        ? 'above'
        : 'below'
      : 'none';
  if (bep === 'below') {
    belowLabels.push(`BEP %${m.alim.bepCompletionRate} (< %${benchmarks.bepCompletionRate})`);
  }

  const absenteeism: BenchmarkStatus =
    m.attendanceAndGuidance.trackedAttendanceCount > 0
      ? m.attendanceAndGuidance.absenteeismRate <= benchmarks.absenteeismMaxRate
        ? 'above'
        : 'below'
      : 'none';
  if (absenteeism === 'below') {
    belowLabels.push(
      `Devamsızlık %${m.attendanceAndGuidance.absenteeismRate} (> %${benchmarks.absenteeismMaxRate})`
    );
  }

  const statuses = [homework, hizliOkuma, bep, absenteeism];
  const aboveCount = statuses.filter((s) => s === 'above').length;
  const belowCount = statuses.filter((s) => s === 'below').length;
  const evaluatedCount = aboveCount + belowCount;

  return {
    homework,
    hizliOkuma,
    bep,
    absenteeism,
    aboveCount,
    belowCount,
    evaluatedCount,
    isBelowAnyTarget: belowCount > 0,
    belowLabels,
  };
}

/**
 * Generates an automatic executive brief strictly from real school metrics & active KPI benchmarks.
 */
export function computeRegionalExecutiveBrief(
  list: SchoolRealMetrics[],
  benchmarks: RegionalBenchmarks
): RegionalExecutiveBrief {
  // 1. Top 3 schools by genuine composite real score (strictly schools with actual data)
  const scoredSchools: ExecutiveBriefTopSchool[] = list
    .filter((m) => m.hasAnyData)
    .map((m) => {
      const components: { score: number; weight: number; tag: string }[] = [];

      if (m.pusula.lgsExamCount > 0 && m.pusula.lgsAvgScore > 0) {
        const lgsNorm = Math.min(100, (m.pusula.lgsAvgScore / 500) * 100);
        components.push({ score: lgsNorm, weight: 2.2, tag: `LGS ${m.pusula.lgsAvgScore.toFixed(1)}` });
      }
      if (m.writtenExams.examCount > 0 && m.writtenExams.avgScore > 0) {
        components.push({
          score: Math.min(100, m.writtenExams.avgScore),
          weight: 1.8,
          tag: `Yazılı ${m.writtenExams.avgScore.toFixed(1)}`,
        });
      }
      if (m.arif.homeworkTotalRecords > 0) {
        components.push({
          score: Math.min(100, m.arif.homeworkRate),
          weight: 1.4,
          tag: `Ödev %${m.arif.homeworkRate}`,
        });
      }
      if (m.alim.makaleSubmissionCount > 0) {
        components.push({
          score: Math.min(100, m.alim.makalePassRate),
          weight: 1.1,
          tag: `Makale %${m.alim.makalePassRate}`,
        });
      }
      if (m.alim.hizliOkumaStudentCount > 0 && m.alim.hizliOkumaAvgWpm > 0) {
        const wpmNorm = Math.min(100, (m.alim.hizliOkumaAvgWpm / Math.max(100, benchmarks.hizliOkumaWpm)) * 100);
        components.push({
          score: wpmNorm,
          weight: 1.0,
          tag: `${m.alim.hizliOkumaAvgWpm} WPM`,
        });
      }
      if (m.alim.bepTotalGoals > 0) {
        components.push({
          score: Math.min(100, m.alim.bepCompletionRate),
          weight: 1.0,
          tag: `BEP %${m.alim.bepCompletionRate}`,
        });
      }
      if (m.rahle.activeProfileCount > 0 && m.rahle.avgCompletedJuz > 0) {
        const juzNorm = Math.min(100, (m.rahle.avgCompletedJuz / 30) * 100);
        components.push({
          score: juzNorm,
          weight: 1.2,
          tag: `${m.rahle.avgCompletedJuz} Cüz`,
        });
      }

      // Data completeness contributes transparently so active multi-module schools rank fairly
      components.push({
        score: m.dataCompletenessRate,
        weight: 1.0,
        tag: `Doluluk %${m.dataCompletenessRate}`,
      });

      const totalWeight = components.reduce((acc, c) => acc + c.weight, 0);
      const compositeScore =
        totalWeight > 0
          ? round1(components.reduce((acc, c) => acc + c.score * c.weight, 0) / totalWeight)
          : 0;

      const bestTags = components
        .filter((c) => !c.tag.startsWith('Doluluk'))
        .sort((a, b) => b.score - a.score)
        .slice(0, 2)
        .map((c) => c.tag);
      const highlight = bestTags.length > 0 ? bestTags.join(' · ') : `Doluluk %${m.dataCompletenessRate}`;

      return {
        schoolId: m.schoolId,
        schoolName: m.schoolName,
        districtName: m.districtName,
        compositeScore,
        highlight,
      };
    })
    .sort((a, b) => b.compositeScore - a.compositeScore || a.schoolName.localeCompare(b.schoolName, 'tr'));

  // 2. Critical support count & most frequent real risk reason
  const riskReasonCounts = new Map<string, number>();
  const addRiskReason = (reason: string) => {
    riskReasonCounts.set(reason, (riskReasonCounts.get(reason) || 0) + 1);
  };

  let criticalSupportCount = 0;
  let belowBenchmarkSchoolCount = 0;
  let evaluatedBenchmarkSchoolCount = 0;

  list.forEach((m) => {
    const evalRes = evaluateSchoolBenchmarks(m, benchmarks);
    if (evalRes.evaluatedCount > 0) evaluatedBenchmarkSchoolCount++;
    if (evalRes.isBelowAnyTarget) belowBenchmarkSchoolCount++;

    const hasAttendanceRisk =
      m.attendanceAndGuidance.surekliDevamsizCount > 0 || evalRes.absenteeism === 'below';
    const hasBehaviorRisk =
      m.attendanceAndGuidance.redCardCount > 0 || m.attendanceAndGuidance.yellowCardCount >= 5;
    const isPriorityAttention =
      m.attendanceAndGuidance.attentionLevel === 'Öncelikli' ||
      m.attendanceAndGuidance.attentionLevel === 'Takip Önerilir';

    if (hasAttendanceRisk) addRiskReason('Sürekli devamsızlık / eşik aşımı');
    if (hasBehaviorRisk) addRiskReason('Kırmızı / sarı davranış kartı yoğunluğu');
    if (evalRes.homework === 'below') addRiskReason('Ödev tamamlama hedef altı');
    if (evalRes.hizliOkuma === 'below') addRiskReason('Hızlı okuma (WPM) hedef altı');
    if (evalRes.bep === 'below') addRiskReason('BEP hedef tamamlama eksikliği');

    if (isPriorityAttention || evalRes.isBelowAnyTarget) {
      criticalSupportCount++;
    }
  });

  let topRiskReason = 'Kritik risk kaydı bulunmuyor';
  let topRiskReasonCount = 0;
  riskReasonCounts.forEach((cnt, label) => {
    if (cnt > topRiskReasonCount) {
      topRiskReasonCount = cnt;
      topRiskReason = label;
    }
  });

  // 3. Passive schools in last 15 days
  const passive15Count = list.filter((m) => isSchoolPassive(m, 15)).length;

  return {
    topSchools: scoredSchools.slice(0, 3),
    criticalSupportCount,
    topRiskReason,
    topRiskReasonCount,
    passive15Count,
    belowBenchmarkSchoolCount,
    evaluatedBenchmarkSchoolCount,
  };
}

