import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { getRahleExtraStudentDocId } from './rahleExtrasService';

export interface FlaggedMushafWord {
  key: string; // `${passageId}_${ayahNo}_${wordIdx}`
  passageId: string;
  passageTitle: string;
  ayahNo: number;
  wordIdx: number;
  word: string;
  flaggedAt: string;
}

export interface KuranRepeatLogItem {
  id: string;
  label: string;
  targetCount: number;
  currentCount: number;
  updatedAt: string;
}

export interface KuranPlatformStudentState {
  studentKey: string;
  studentName: string;
  className: string;
  // 1. Mahreç Koçu
  practicedLetters: string[];
  mahrecQuizBest: number;
  mahrecQuizTotal: number;
  // 2. Tecvid Koçu
  tecvidRuleScores: Record<string, { correct: number; total: number; updatedAt: string }>;
  // 3. Sesli Öğrenme
  sesliPracticeCounts: Record<string, number>;
  // 4. Ezber Takibi
  dailyRepeatGoal: number;
  dailyPageGoal: number;
  activeStudyLabel: string;
  repeatCountsByDate: Record<string, number>; // YYYY-MM-DD -> total repeats
  itemRepeatCounters: Record<string, KuranRepeatLogItem>;
  // 5. Gölgeli Mushaf
  flaggedWords: Record<string, FlaggedMushafWord>;
  mushafCompletedIds: string[];
  updatedAt: string;
}

const LOCAL_PREFIX = 'rahle_kuran_platform_';

export function getTodayDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createEmptyKuranPlatformState(
  studentName: string,
  className: string,
  studentId?: string
): KuranPlatformStudentState {
  return {
    studentKey: getRahleExtraStudentDocId(studentName, studentId),
    studentName: studentName || 'Öğrenci',
    className: className || 'Hafızlık Havuzu',
    practicedLetters: [],
    mahrecQuizBest: 0,
    mahrecQuizTotal: 0,
    tecvidRuleScores: {},
    sesliPracticeCounts: {},
    dailyRepeatGoal: 20,
    dailyPageGoal: 1,
    activeStudyLabel: 'Günlük Ezber Sayfam',
    repeatCountsByDate: {},
    itemRepeatCounters: {},
    flaggedWords: {},
    mushafCompletedIds: [],
    updatedAt: ''
  };
}

function getCollectionName(schoolId: string): string {
  const safe = schoolId || 'default';
  return safe === 'default' ? 'rahle_kuran_platform' : `rahle_kuran_platform_${safe}`;
}

function getLocalStorageKey(schoolId: string, docId: string): string {
  return `${LOCAL_PREFIX}${schoolId || 'default'}_${docId}`;
}

export function loadLocalKuranPlatformState(
  schoolId: string,
  studentName: string,
  className: string,
  studentId?: string
): KuranPlatformStudentState {
  const docId = getRahleExtraStudentDocId(studentName, studentId);
  const base = createEmptyKuranPlatformState(studentName, className, studentId);
  try {
    const raw = localStorage.getItem(getLocalStorageKey(schoolId, docId));
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<KuranPlatformStudentState>;
    return {
      ...base,
      ...parsed,
      practicedLetters: Array.isArray(parsed.practicedLetters) ? parsed.practicedLetters : [],
      tecvidRuleScores: parsed.tecvidRuleScores || {},
      sesliPracticeCounts: parsed.sesliPracticeCounts || {},
      repeatCountsByDate: parsed.repeatCountsByDate || {},
      itemRepeatCounters: parsed.itemRepeatCounters || {},
      flaggedWords: parsed.flaggedWords || {},
      mushafCompletedIds: Array.isArray(parsed.mushafCompletedIds) ? parsed.mushafCompletedIds : []
    };
  } catch {
    return base;
  }
}

export function subscribeKuranPlatformState(
  schoolId: string,
  studentName: string,
  className: string,
  studentId: string | undefined,
  onData: (state: KuranPlatformStudentState) => void
): () => void {
  const docId = getRahleExtraStudentDocId(studentName, studentId);
  const colName = getCollectionName(schoolId);
  const ref = doc(db, colName, docId);
  const base = createEmptyKuranPlatformState(studentName, className, studentId);

  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) return;
      const raw = snap.data() as Partial<KuranPlatformStudentState>;
      const merged: KuranPlatformStudentState = {
        ...base,
        ...raw,
        practicedLetters: Array.isArray(raw.practicedLetters) ? raw.practicedLetters : [],
        tecvidRuleScores: raw.tecvidRuleScores || {},
        sesliPracticeCounts: raw.sesliPracticeCounts || {},
        repeatCountsByDate: raw.repeatCountsByDate || {},
        itemRepeatCounters: raw.itemRepeatCounters || {},
        flaggedWords: raw.flaggedWords || {},
        mushafCompletedIds: Array.isArray(raw.mushafCompletedIds) ? raw.mushafCompletedIds : []
      };
      try {
        localStorage.setItem(getLocalStorageKey(schoolId, docId), JSON.stringify(merged));
      } catch {}
      onData(merged);
    },
    (err) => {
      console.warn('KuranPlatform Firestore sync warning:', err);
    }
  );
}

export async function saveKuranPlatformState(
  schoolId: string,
  nextState: KuranPlatformStudentState,
  studentId?: string
): Promise<void> {
  const docId = nextState.studentKey || getRahleExtraStudentDocId(nextState.studentName, studentId);
  const clean: KuranPlatformStudentState = JSON.parse(
    JSON.stringify({
      ...nextState,
      studentKey: docId,
      updatedAt: new Date().toISOString()
    })
  );

  try {
    localStorage.setItem(getLocalStorageKey(schoolId, docId), JSON.stringify(clean));
  } catch {}

  try {
    const colName = getCollectionName(schoolId);
    await setDoc(doc(db, colName, docId), clean);
  } catch (err) {
    console.warn('KuranPlatform Firestore write warning:', err);
  }
}

/**
 * Speaks Arabic text gracefully via browser Web Speech API (ar-SA) with rate control.
 * Returns true if speechSynthesis was invoked, false if unsupported.
 */
export function speakArabicText(text: string, rate: number = 0.85, onEnd?: () => void): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'ar-SA';
    utter.rate = Math.max(0.55, Math.min(1.2, rate));
    const voices = window.speechSynthesis.getVoices();
    const arVoice = voices.find((v) => v.lang.toLowerCase().startsWith('ar'));
    if (arVoice) {
      utter.voice = arVoice;
    }
    if (onEnd) {
      utter.onend = () => onEnd();
      utter.onerror = () => onEnd();
    }
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    onEnd?.();
    return false;
  }
}
