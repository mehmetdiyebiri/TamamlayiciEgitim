import { collection, doc, limit, onSnapshot, query, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { normStudentIdentityStr } from '../lib/utils';
import {
  DiniQuizAttempt,
  DiniQuizStudentRecord,
  HadisStudentItemProgress,
  HadisStudentRecord,
} from '../types/rahleExtras';

const HADIS_LOCAL_PREFIX = 'rahle_hadis_progress_';
const QUIZ_LOCAL_PREFIX = 'rahle_dini_quiz_';
const MAX_RECENT_ATTEMPTS = 20;

export function getRahleHadisCollectionName(schoolId: string): string {
  const safe = schoolId || 'default';
  return safe === 'default' ? 'rahle_hadis_progress' : `rahle_hadis_progress_${safe}`;
}

export function getRahleDiniQuizCollectionName(schoolId: string): string {
  const safe = schoolId || 'default';
  return safe === 'default' ? 'rahle_dini_quiz' : `rahle_dini_quiz_${safe}`;
}

/**
 * Generates a deterministic Firestore document ID matching RahlePanel's student key normalization.
 */
export function getRahleExtraStudentDocId(studentName: string, studentId?: string): string {
  const normName = normStudentIdentityStr(studentName);
  if (normName) return normName;
  const fallback = String(studentId || studentName || 'student')
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/[^a-z0-9ğüşıöç]+/gi, '_')
    .replace(/^_+|_+$/g, '');
  return fallback || 'student';
}

function stripUndefinedDeep<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

export function createEmptyHadisRecord(
  studentName: string,
  className: string,
  studentId?: string
): HadisStudentRecord {
  return {
    studentKey: getRahleExtraStudentDocId(studentName, studentId),
    studentId: studentId || '',
    studentName: studentName || 'Öğrenci',
    className: className || 'Hafızlık Havuzu',
    items: {},
    practiceCorrectTotal: 0,
    practiceAttemptTotal: 0,
    updatedAt: '',
  };
}

export function createEmptyDiniQuizRecord(
  studentName: string,
  className: string,
  studentId?: string
): DiniQuizStudentRecord {
  return {
    studentKey: getRahleExtraStudentDocId(studentName, studentId),
    studentId: studentId || '',
    studentName: studentName || 'Öğrenci',
    className: className || 'Hafızlık Havuzu',
    bestScore: 0,
    bestAccuracy: 0,
    totalGames: 0,
    totalCorrect: 0,
    totalQuestions: 0,
    categoryBest: {},
    recentAttempts: [],
    updatedAt: '',
  };
}

export function findStudentRecordInMap<T extends { studentKey?: string; studentName?: string; studentId?: string }>(
  recordsMap: Record<string, T>,
  studentName: string,
  studentId?: string
): T | null {
  if (!recordsMap || !studentName) return null;
  const docId = getRahleExtraStudentDocId(studentName, studentId);
  if (recordsMap[docId]) return recordsMap[docId];

  const targetNorm = normStudentIdentityStr(studentName);
  const values = Object.values(recordsMap);
  for (const rec of values) {
    if (!rec) continue;
    if (studentId && rec.studentId && rec.studentId === studentId) return rec;
    if (rec.studentKey && rec.studentKey === docId) return rec;
    if (targetNorm && rec.studentName && normStudentIdentityStr(rec.studentName) === targetNorm) {
      return rec;
    }
  }
  return null;
}

// ============================================================================
// HADIS KÖŞESİ FIRESTORE & CACHE HELPERS
// ============================================================================

export function loadLocalHadisMap(schoolId: string): Record<string, HadisStudentRecord> {
  try {
    const raw = localStorage.getItem(`${HADIS_LOCAL_PREFIX}${schoolId || 'default'}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveLocalHadisMap(schoolId: string, map: Record<string, HadisStudentRecord>): void {
  try {
    localStorage.setItem(`${HADIS_LOCAL_PREFIX}${schoolId || 'default'}`, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

export function subscribeSchoolHadisRecords(
  schoolId: string,
  callback: (records: Record<string, HadisStudentRecord>) => void
): () => void {
  const safeSchool = schoolId || 'default';
  const cached = loadLocalHadisMap(safeSchool);
  if (Object.keys(cached).length > 0) {
    callback(cached);
  }

  const colRef = query(collection(db, getRahleHadisCollectionName(safeSchool)), limit(500));
  const unsub = onSnapshot(
    colRef,
    (snap) => {
      const next: Record<string, HadisStudentRecord> = {};
      snap.forEach((docSnap) => {
        const data = docSnap.data() as Partial<HadisStudentRecord>;
        if (data) {
          next[docSnap.id] = {
            studentKey: docSnap.id,
            studentId: data.studentId || '',
            studentName: data.studentName || docSnap.id,
            className: data.className || 'Hafızlık Havuzu',
            items: data.items && typeof data.items === 'object' ? data.items : {},
            practiceCorrectTotal: Number(data.practiceCorrectTotal) || 0,
            practiceAttemptTotal: Number(data.practiceAttemptTotal) || 0,
            updatedAt: data.updatedAt || '',
          };
        }
      });
      saveLocalHadisMap(safeSchool, next);
      callback(next);
    },
    (err) => {
      console.error('[RahleHadis] Firestore listener error:', err);
    }
  );

  return unsub;
}

export function subscribeSingleStudentHadisRecord(
  schoolId: string,
  studentName: string,
  className: string,
  studentId: string | undefined,
  callback: (record: HadisStudentRecord) => void
): () => void {
  const safeSchool = schoolId || 'default';
  const docId = getRahleExtraStudentDocId(studentName, studentId);
  const localMap = loadLocalHadisMap(safeSchool);
  if (localMap[docId]) {
    callback(localMap[docId]);
  } else {
    callback(createEmptyHadisRecord(studentName, className, studentId));
  }

  const docRef = doc(db, getRahleHadisCollectionName(safeSchool), docId);
  const unsub = onSnapshot(
    docRef,
    (snap) => {
      if (snap.exists()) {
        const data = snap.data() as Partial<HadisStudentRecord>;
        const rec: HadisStudentRecord = {
          studentKey: docId,
          studentId: data.studentId || studentId || '',
          studentName: data.studentName || studentName,
          className: data.className || className,
          items: data.items && typeof data.items === 'object' ? data.items : {},
          practiceCorrectTotal: Number(data.practiceCorrectTotal) || 0,
          practiceAttemptTotal: Number(data.practiceAttemptTotal) || 0,
          updatedAt: data.updatedAt || '',
        };
        const currentMap = loadLocalHadisMap(safeSchool);
        currentMap[docId] = rec;
        saveLocalHadisMap(safeSchool, currentMap);
        callback(rec);
      } else {
        callback(createEmptyHadisRecord(studentName, className, studentId));
      }
    },
    (err) => {
      console.error('[RahleHadis] Student Firestore listener error:', err);
    }
  );

  return unsub;
}

export async function saveStudentHadisItemUpdate(
  schoolId: string,
  currentRecord: HadisStudentRecord,
  hadisId: string,
  patch: Partial<HadisStudentItemProgress>
): Promise<HadisStudentRecord> {
  const safeSchool = schoolId || 'default';
  const docId = currentRecord.studentKey || getRahleExtraStudentDocId(currentRecord.studentName, currentRecord.studentId);
  const nowIso = new Date().toISOString();
  const prevItem = currentRecord.items?.[hadisId] || {};
  const nextItem: HadisStudentItemProgress = {
    ...prevItem,
    ...patch,
    updatedAt: nowIso,
  };
  // Marking as memorized automatically marks as read too
  if (nextItem.memorized) {
    nextItem.read = true;
  }

  const nextRecord: HadisStudentRecord = stripUndefinedDeep({
    ...currentRecord,
    studentKey: docId,
    items: {
      ...(currentRecord.items || {}),
      [hadisId]: nextItem,
    },
    updatedAt: nowIso,
  });

  const localMap = loadLocalHadisMap(safeSchool);
  localMap[docId] = nextRecord;
  saveLocalHadisMap(safeSchool, localMap);

  await setDoc(doc(db, getRahleHadisCollectionName(safeSchool), docId), nextRecord, { merge: true });
  return nextRecord;
}

export async function recordHadisPracticeSession(
  schoolId: string,
  currentRecord: HadisStudentRecord,
  correctCount: number,
  attemptCount: number,
  passedHadisIds: string[]
): Promise<HadisStudentRecord> {
  const safeSchool = schoolId || 'default';
  const docId = currentRecord.studentKey || getRahleExtraStudentDocId(currentRecord.studentName, currentRecord.studentId);
  const nowIso = new Date().toISOString();
  const nextItems = { ...(currentRecord.items || {}) };

  passedHadisIds.forEach((hId) => {
    const prev = nextItems[hId] || {};
    nextItems[hId] = {
      ...prev,
      read: true,
      quizPassed: true,
      updatedAt: nowIso,
    };
  });

  const nextRecord: HadisStudentRecord = stripUndefinedDeep({
    ...currentRecord,
    studentKey: docId,
    items: nextItems,
    practiceCorrectTotal: (Number(currentRecord.practiceCorrectTotal) || 0) + Math.max(0, correctCount),
    practiceAttemptTotal: (Number(currentRecord.practiceAttemptTotal) || 0) + Math.max(0, attemptCount),
    updatedAt: nowIso,
  });

  const localMap = loadLocalHadisMap(safeSchool);
  localMap[docId] = nextRecord;
  saveLocalHadisMap(safeSchool, localMap);

  await setDoc(doc(db, getRahleHadisCollectionName(safeSchool), docId), nextRecord, { merge: true });
  return nextRecord;
}

export function calculateHadisStats(record: HadisStudentRecord | null | undefined, totalCount = 60) {
  const items = record?.items || {};
  let readCount = 0;
  let memorizedCount = 0;
  let quizPassedCount = 0;
  let notesCount = 0;

  Object.values(items).forEach((item) => {
    if (!item) return;
    if (item.read || item.memorized) readCount += 1;
    if (item.memorized) memorizedCount += 1;
    if (item.quizPassed) quizPassedCount += 1;
    if (item.note && item.note.trim().length > 0) notesCount += 1;
  });

  // Completed counts hadiths read OR memorized; memorized is highlighted distinctly
  const completedCount = readCount;
  const readPercent = totalCount > 0 ? Math.min(100, Math.round((readCount / totalCount) * 100)) : 0;
  const memorizedPercent = totalCount > 0 ? Math.min(100, Math.round((memorizedCount / totalCount) * 100)) : 0;
  const practiceAttempts = Number(record?.practiceAttemptTotal) || 0;
  const practiceCorrect = Number(record?.practiceCorrectTotal) || 0;
  const practiceAccuracy =
    practiceAttempts > 0 ? Math.min(100, Math.round((practiceCorrect / practiceAttempts) * 100)) : 0;

  return {
    totalCount,
    readCount,
    memorizedCount,
    completedCount,
    quizPassedCount,
    notesCount,
    readPercent,
    memorizedPercent,
    practiceAttempts,
    practiceCorrect,
    practiceAccuracy,
  };
}

// ============================================================================
// DİNİ GENEL KÜLTÜR YARIŞMASI FIRESTORE & CACHE HELPERS
// ============================================================================

export function loadLocalDiniQuizMap(schoolId: string): Record<string, DiniQuizStudentRecord> {
  try {
    const raw = localStorage.getItem(`${QUIZ_LOCAL_PREFIX}${schoolId || 'default'}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveLocalDiniQuizMap(schoolId: string, map: Record<string, DiniQuizStudentRecord>): void {
  try {
    localStorage.setItem(`${QUIZ_LOCAL_PREFIX}${schoolId || 'default'}`, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

export function subscribeSchoolDiniQuizRecords(
  schoolId: string,
  callback: (records: Record<string, DiniQuizStudentRecord>) => void
): () => void {
  const safeSchool = schoolId || 'default';
  const cached = loadLocalDiniQuizMap(safeSchool);
  if (Object.keys(cached).length > 0) {
    callback(cached);
  }

  const colRef = query(collection(db, getRahleDiniQuizCollectionName(safeSchool)), limit(500));
  const unsub = onSnapshot(
    colRef,
    (snap) => {
      const next: Record<string, DiniQuizStudentRecord> = {};
      snap.forEach((docSnap) => {
        const data = docSnap.data() as Partial<DiniQuizStudentRecord>;
        if (data) {
          next[docSnap.id] = {
            studentKey: docSnap.id,
            studentId: data.studentId || '',
            studentName: data.studentName || docSnap.id,
            className: data.className || 'Hafızlık Havuzu',
            bestScore: Number(data.bestScore) || 0,
            bestAccuracy: Number(data.bestAccuracy) || 0,
            totalGames: Number(data.totalGames) || 0,
            totalCorrect: Number(data.totalCorrect) || 0,
            totalQuestions: Number(data.totalQuestions) || 0,
            categoryBest: data.categoryBest && typeof data.categoryBest === 'object' ? data.categoryBest : {},
            recentAttempts: Array.isArray(data.recentAttempts) ? data.recentAttempts : [],
            updatedAt: data.updatedAt || '',
          };
        }
      });
      saveLocalDiniQuizMap(safeSchool, next);
      callback(next);
    },
    (err) => {
      console.error('[RahleDiniQuiz] Firestore listener error:', err);
    }
  );

  return unsub;
}

export async function saveStudentDiniQuizAttempt(
  schoolId: string,
  currentRecord: DiniQuizStudentRecord,
  attempt: DiniQuizAttempt
): Promise<DiniQuizStudentRecord> {
  const safeSchool = schoolId || 'default';
  const docId =
    currentRecord.studentKey || getRahleExtraStudentDocId(currentRecord.studentName, currentRecord.studentId);
  const nowIso = new Date().toISOString();

  const prevBest = Number(currentRecord.bestScore) || 0;
  const prevBestAcc = Number(currentRecord.bestAccuracy) || 0;
  const prevCatBest = Number(currentRecord.categoryBest?.[attempt.category]) || 0;

  const nextCategoryBest = {
    ...(currentRecord.categoryBest || {}),
    [attempt.category]: Math.max(prevCatBest, attempt.score),
  };

  const nextAttempts = [attempt, ...(currentRecord.recentAttempts || [])].slice(0, MAX_RECENT_ATTEMPTS);

  const nextRecord: DiniQuizStudentRecord = stripUndefinedDeep({
    studentKey: docId,
    studentId: currentRecord.studentId || '',
    studentName: currentRecord.studentName,
    className: currentRecord.className || 'Hafızlık Havuzu',
    bestScore: Math.max(prevBest, attempt.score),
    bestAccuracy: Math.max(prevBestAcc, attempt.accuracyPercent),
    totalGames: (Number(currentRecord.totalGames) || 0) + 1,
    totalCorrect: (Number(currentRecord.totalCorrect) || 0) + attempt.correctCount,
    totalQuestions: (Number(currentRecord.totalQuestions) || 0) + attempt.totalQuestions,
    categoryBest: nextCategoryBest,
    recentAttempts: nextAttempts,
    updatedAt: nowIso,
  });

  const localMap = loadLocalDiniQuizMap(safeSchool);
  localMap[docId] = nextRecord;
  saveLocalDiniQuizMap(safeSchool, localMap);

  await setDoc(doc(db, getRahleDiniQuizCollectionName(safeSchool), docId), nextRecord, { merge: true });
  return nextRecord;
}
