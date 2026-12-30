import { collection, deleteDoc, doc, limit, onSnapshot, query, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { normStudentIdentityStr } from '../lib/utils';
import { trackFirestoreDelete } from './firebaseUsageTracker';
import {
  ArabicConfusedWordSummary,
  ArabicStudentProgressRecord,
  ArabicStudyEntry,
  ArabicStudyMode,
  ArabicStudyReport,
  ArabicStudySet,
  ArabicWordMistakeStat,
  RahleAiPersonalPackResponse,
  RahleAiWordAnalysis,
} from '../types/rahleArabic';
import { getRahleExtraStudentDocId } from './rahleExtrasService';

const SETS_LOCAL_PREFIX = 'rahle_arabic_sets_';
const PROGRESS_LOCAL_PREFIX = 'rahle_arabic_progress_';
const MAX_SAVED_REPORTS = 30;
const MAX_PERSONAL_PACKS = 10;

export function getRahleArabicSetsCollectionName(schoolId: string): string {
  const safe = schoolId || 'default';
  return safe === 'default' ? 'rahle_arabic_sets' : `rahle_arabic_sets_${safe}`;
}

export function getRahleArabicProgressCollectionName(schoolId: string): string {
  const safe = schoolId || 'default';
  return safe === 'default' ? 'rahle_arabic_progress' : `rahle_arabic_progress_${safe}`;
}

function stripUndefinedDeep<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

export function normalizeArabicKey(text: string): string {
  return String(text || '')
    .trim()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // strip Arabic diacritics & tatweel for consistent matching
    .replace(/\s+/g, ' ');
}

export function createEmptyArabicProgress(
  studentName: string,
  className: string,
  studentId?: string
): ArabicStudentProgressRecord {
  return {
    studentKey: getRahleExtraStudentDocId(studentName, studentId),
    studentId: studentId || '',
    studentName: studentName || 'Öğrenci',
    className: className || 'Hafızlık Havuzu',
    wordStats: {},
    reports: [],
    personalPacks: [],
    totalSessions: 0,
    bestSuccessPercent: 0,
    updatedAt: '',
  };
}

export function findArabicStudentProgress(
  map: Record<string, ArabicStudentProgressRecord>,
  studentName: string,
  studentId?: string
): ArabicStudentProgressRecord | null {
  if (!map || !studentName) return null;
  const docId = getRahleExtraStudentDocId(studentName, studentId);
  if (map[docId]) return map[docId];
  const targetNorm = normStudentIdentityStr(studentName);
  for (const rec of Object.values(map)) {
    if (!rec) continue;
    if (studentId && rec.studentId && rec.studentId === studentId) return rec;
    if (rec.studentKey === docId) return rec;
    if (targetNorm && rec.studentName && normStudentIdentityStr(rec.studentName) === targetNorm) return rec;
  }
  return null;
}

export function doesArabicSetApplyToStudent(
  set: ArabicStudySet,
  studentName: string,
  studentClass: string
): boolean {
  if (set.isPreset || set.targetType === 'all') return true;
  if (set.targetType === 'student') {
    if (!set.targetStudent) return false;
    const normTarget = normStudentIdentityStr(set.targetStudent);
    const normStu = normStudentIdentityStr(studentName);
    return Boolean(
      normTarget &&
        normStu &&
        (normTarget === normStu || normStu.includes(normTarget) || normTarget.includes(normStu))
    );
  }
  if (set.targetType === 'class') {
    const cleanStuCls = String(studentClass || '').replace(/_/g, '').trim().toLocaleLowerCase('tr-TR');
    return (set.targetClasses || []).some((cls) => {
      const cleanCls = String(cls || '').replace(/_/g, '').trim().toLocaleLowerCase('tr-TR');
      return cleanCls === 'hafızlık havuzu' || cleanCls === cleanStuCls;
    });
  }
  return false;
}

// ============================================================================
// REPORT & SMART RECOMMENDATION BUILDER
// ============================================================================

export function buildArabicStudyReport(params: {
  setId: string;
  setTitle: string;
  mode: ArabicStudyMode;
  totalWords: number;
  correctCount: number;
  wrongCount: number;
  sessionWordMistakes: Record<string, { arabic: string; turkish: string; wrongCount: number }>;
}): ArabicStudyReport {
  const { setId, setTitle, mode, totalWords, correctCount, wrongCount, sessionWordMistakes } = params;
  const totalAttempts = correctCount + wrongCount;
  const successPercent =
    totalAttempts > 0
      ? Math.min(100, Math.round((correctCount / totalAttempts) * 100))
      : totalWords > 0
      ? Math.min(100, Math.round((correctCount / totalWords) * 100))
      : 0;

  const mostConfused: ArabicConfusedWordSummary[] = Object.values(sessionWordMistakes)
    .filter((w) => w.wrongCount > 0)
    .sort((a, b) => b.wrongCount - a.wrongCount)
    .slice(0, 5);

  let recommendation = '';
  if (mostConfused.length === 0) {
    recommendation =
      'Tebrikler! Tüm kelimeleri hatasız tamamladın. Kalıcılığı artırmak için birkaç gün sonra Hafıza Kartı moduyla hızlı bir tekrar yapabilirsin.';
  } else {
    const trLabels = mostConfused
      .slice(0, 3)
      .map((w) => w.turkish.split(',')[0].trim().toLocaleLowerCase('tr-TR'))
      .filter(Boolean);
    const joinedLabels =
      trLabels.length === 1
        ? `"${trLabels[0]}" kelimesi`
        : trLabels.length === 2
        ? `${trLabels[0]} ve ${trLabels[1]} kelimeleri`
        : `${trLabels.slice(0, -1).join(', ')} ve ${trLabels[trLabels.length - 1]} kelimeleri`;

    if (successPercent >= 80) {
      recommendation = `${joinedLabels.charAt(0).toUpperCase()}${joinedLabels.slice(1)} sık tekrar edilmeli; Rahle AI ile kök ve ayet örneklerine bakarak eksiksiz hale getirebilirsin.`;
    } else if (successPercent >= 55) {
      recommendation = `${joinedLabels.charAt(0).toUpperCase()}${joinedLabels.slice(1)} sık tekrar edilmeli. Önce Hafıza Kartı ile çalışıp ardından Akıllı Tekrar modunu çözmen önerilir.`;
    } else {
      recommendation = `${joinedLabels.charAt(0).toUpperCase()}${joinedLabels.slice(1)} sık tekrar edilmeli. Rahle AI ile zorlandığın kelimelerden Kişisel Çalışma Paketi oluşturup adım adım tekrar etmelisin.`;
    }
  }

  return {
    id: `ar-rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    setId,
    setTitle,
    mode,
    totalWords,
    correctCount,
    wrongCount,
    successPercent,
    mostConfused,
    recommendation,
    completedAt: new Date().toISOString(),
  };
}

// ============================================================================
// FIRESTORE SUBSCRIPTIONS & MUTATIONS
// ============================================================================

export function subscribeSchoolArabicSets(
  schoolId: string,
  callback: (sets: ArabicStudySet[]) => void
): () => void {
  const safeSchool = schoolId || 'default';
  try {
    const raw = localStorage.getItem(`${SETS_LOCAL_PREFIX}${safeSchool}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) callback(parsed);
    }
  } catch {
    // ignore
  }

  const qRef = query(collection(db, getRahleArabicSetsCollectionName(safeSchool)), limit(200));
  return onSnapshot(
    qRef,
    (snap) => {
      const list: ArabicStudySet[] = [];
      snap.forEach((d) => {
        const data = d.data() as ArabicStudySet;
        if (data && Array.isArray(data.items)) {
          list.push({ ...data, id: d.id });
        }
      });
      list.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
      try {
        localStorage.setItem(`${SETS_LOCAL_PREFIX}${safeSchool}`, JSON.stringify(list));
      } catch {}
      callback(list);
    },
    (err) => console.error('[RahleArabic] Sets listener error:', err)
  );
}

export async function saveTeacherArabicSet(schoolId: string, studySet: ArabicStudySet): Promise<void> {
  const safeSchool = schoolId || 'default';
  const clean = stripUndefinedDeep(studySet);
  await setDoc(doc(db, getRahleArabicSetsCollectionName(safeSchool), clean.id), clean);
}

export async function deleteTeacherArabicSet(schoolId: string, setId: string): Promise<void> {
  const safeSchool = schoolId || 'default';
  await deleteDoc(doc(db, getRahleArabicSetsCollectionName(safeSchool), setId));
  trackFirestoreDelete(1);
}

export function subscribeSchoolArabicProgress(
  schoolId: string,
  callback: (records: Record<string, ArabicStudentProgressRecord>) => void
): () => void {
  const safeSchool = schoolId || 'default';
  try {
    const raw = localStorage.getItem(`${PROGRESS_LOCAL_PREFIX}${safeSchool}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') callback(parsed);
    }
  } catch {
    // ignore
  }

  const qRef = query(collection(db, getRahleArabicProgressCollectionName(safeSchool)), limit(500));
  return onSnapshot(
    qRef,
    (snap) => {
      const next: Record<string, ArabicStudentProgressRecord> = {};
      snap.forEach((d) => {
        const data = d.data() as Partial<ArabicStudentProgressRecord>;
        if (data) {
          next[d.id] = {
            studentKey: d.id,
            studentId: data.studentId || '',
            studentName: data.studentName || d.id,
            className: data.className || 'Hafızlık Havuzu',
            wordStats: data.wordStats && typeof data.wordStats === 'object' ? data.wordStats : {},
            reports: Array.isArray(data.reports) ? data.reports : [],
            personalPacks: Array.isArray(data.personalPacks) ? data.personalPacks : [],
            totalSessions: Number(data.totalSessions) || 0,
            bestSuccessPercent: Number(data.bestSuccessPercent) || 0,
            updatedAt: data.updatedAt || '',
          };
        }
      });
      try {
        localStorage.setItem(`${PROGRESS_LOCAL_PREFIX}${safeSchool}`, JSON.stringify(next));
      } catch {}
      callback(next);
    },
    (err) => console.error('[RahleArabic] Progress listener error:', err)
  );
}

export function subscribeSingleStudentArabicProgress(
  schoolId: string,
  studentName: string,
  className: string,
  studentId: string | undefined,
  callback: (record: ArabicStudentProgressRecord) => void
): () => void {
  const safeSchool = schoolId || 'default';
  const docId = getRahleExtraStudentDocId(studentName, studentId);

  try {
    const raw = localStorage.getItem(`${PROGRESS_LOCAL_PREFIX}${safeSchool}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed[docId]) {
        callback(parsed[docId]);
      } else {
        callback(createEmptyArabicProgress(studentName, className, studentId));
      }
    } else {
      callback(createEmptyArabicProgress(studentName, className, studentId));
    }
  } catch {
    callback(createEmptyArabicProgress(studentName, className, studentId));
  }

  const docRef = doc(db, getRahleArabicProgressCollectionName(safeSchool), docId);
  return onSnapshot(
    docRef,
    (snap) => {
      if (snap.exists()) {
        const data = snap.data() as Partial<ArabicStudentProgressRecord>;
        const rec: ArabicStudentProgressRecord = {
          studentKey: docId,
          studentId: data.studentId || studentId || '',
          studentName: data.studentName || studentName,
          className: data.className || className,
          wordStats: data.wordStats && typeof data.wordStats === 'object' ? data.wordStats : {},
          reports: Array.isArray(data.reports) ? data.reports : [],
          personalPacks: Array.isArray(data.personalPacks) ? data.personalPacks : [],
          totalSessions: Number(data.totalSessions) || 0,
          bestSuccessPercent: Number(data.bestSuccessPercent) || 0,
          updatedAt: data.updatedAt || '',
        };
        callback(rec);
      } else {
        callback(createEmptyArabicProgress(studentName, className, studentId));
      }
    },
    (err) => console.error('[RahleArabic] Student progress listener error:', err)
  );
}

export async function saveStudentArabicStudySession(
  schoolId: string,
  currentRecord: ArabicStudentProgressRecord,
  report: ArabicStudyReport,
  wordOutcomes: { entry: ArabicStudyEntry; correctDelta: number; wrongDelta: number }[]
): Promise<ArabicStudentProgressRecord> {
  const safeSchool = schoolId || 'default';
  const docId =
    currentRecord.studentKey || getRahleExtraStudentDocId(currentRecord.studentName, currentRecord.studentId);
  const nowIso = new Date().toISOString();

  const nextWordStats: Record<string, ArabicWordMistakeStat> = { ...(currentRecord.wordStats || {}) };
  wordOutcomes.forEach(({ entry, correctDelta, wrongDelta }) => {
    const key = normalizeArabicKey(entry.arabic) || entry.id;
    const prev = nextWordStats[key] || {
      entryId: entry.id,
      arabic: entry.arabic,
      turkish: entry.turkish,
      wrongCount: 0,
      correctCount: 0,
    };
    nextWordStats[key] = {
      ...prev,
      arabic: entry.arabic,
      turkish: entry.turkish,
      correctCount: (Number(prev.correctCount) || 0) + Math.max(0, correctDelta),
      wrongCount: (Number(prev.wrongCount) || 0) + Math.max(0, wrongDelta),
      ...(wrongDelta > 0 ? { lastWrongAt: nowIso } : {}),
    };
  });

  const nextReports = [report, ...(currentRecord.reports || [])].slice(0, MAX_SAVED_REPORTS);
  const nextRecord: ArabicStudentProgressRecord = stripUndefinedDeep({
    ...currentRecord,
    studentKey: docId,
    wordStats: nextWordStats,
    reports: nextReports,
    totalSessions: (Number(currentRecord.totalSessions) || 0) + 1,
    bestSuccessPercent: Math.max(Number(currentRecord.bestSuccessPercent) || 0, report.successPercent),
    updatedAt: nowIso,
  });

  await setDoc(doc(db, getRahleArabicProgressCollectionName(safeSchool), docId), nextRecord, { merge: true });
  return nextRecord;
}

export async function saveStudentPersonalAiPack(
  schoolId: string,
  currentRecord: ArabicStudentProgressRecord,
  pack: ArabicStudySet
): Promise<ArabicStudentProgressRecord> {
  const safeSchool = schoolId || 'default';
  const docId =
    currentRecord.studentKey || getRahleExtraStudentDocId(currentRecord.studentName, currentRecord.studentId);
  const nowIso = new Date().toISOString();

  const nextPacks = [pack, ...(currentRecord.personalPacks || []).filter((p) => p.id !== pack.id)].slice(
    0,
    MAX_PERSONAL_PACKS
  );
  const nextRecord: ArabicStudentProgressRecord = stripUndefinedDeep({
    ...currentRecord,
    studentKey: docId,
    personalPacks: nextPacks,
    updatedAt: nowIso,
  });

  await setDoc(doc(db, getRahleArabicProgressCollectionName(safeSchool), docId), nextRecord, { merge: true });
  return nextRecord;
}

// ============================================================================
// RAHLE AI CLIENT CALLS (SERVER-SIDE GEMINI PROXY)
// ============================================================================

export async function analyzeArabicWordWithRahleAi(params: {
  arabic: string;
  turkish?: string;
  contextSentence?: string;
}): Promise<RahleAiWordAnalysis> {
  const { maskSensitivePii } = await import('./piiSanitizer');
  const safePayload = {
    arabic: params.arabic,
    turkish: params.turkish ? maskSensitivePii(params.turkish) : undefined,
    contextSentence: params.contextSentence ? maskSensitivePii(params.contextSentence) : undefined,
  };
  const res = await fetch('/api/rahle-ai/analyze-word', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(safePayload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.analysis) {
    throw new Error(data?.error || 'Rahle AI kelime analizi alınamadı.');
  }
  return data.analysis as RahleAiWordAnalysis;
}

export async function generatePersonalStudyPackWithRahleAi(params: {
  struggledWords: { arabic: string; turkish: string; wrongCount: number }[];
  studentName?: string;
}): Promise<RahleAiPersonalPackResponse> {
  const { maskSensitivePii } = await import('./piiSanitizer');
  // KVKK: Öğrenci ad-soyadı sunucuya/modele gönderilmez.
  const safeWords = (params.struggledWords || []).map((w) => ({
    arabic: w.arabic,
    turkish: maskSensitivePii(w.turkish, params.studentName ? [params.studentName] : []),
    wrongCount: w.wrongCount,
  }));
  const res = await fetch('/api/rahle-ai/personal-pack', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ struggledWords: safeWords }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.pack) {
    throw new Error(data?.error || 'Rahle AI kişisel çalışma paketi oluşturulamadı.');
  }
  return data.pack as RahleAiPersonalPackResponse;
}
