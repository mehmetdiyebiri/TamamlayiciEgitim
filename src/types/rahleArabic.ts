export type ArabicEntryType = 'kelime' | 'cumle';

export interface ArabicStudyEntry {
  id: string;
  entryType: ArabicEntryType;
  arabic: string;
  turkish: string;
  transliteration?: string;
  root?: string;
  frequency?: number;
  exampleArabic?: string;
  exampleTurkish?: string;
}

export interface ArabicStudySet {
  id: string;
  title: string;
  description?: string;
  targetType: 'all' | 'class' | 'student';
  targetClasses: string[];
  targetStudent?: string;
  items: ArabicStudyEntry[];
  createdBy: string;
  createdAt: string;
  isPreset?: boolean;
  isPersonalAiPack?: boolean;
  ownerStudentKey?: string;
  aiAdvice?: string;
  level?: 'temel' | 'orta' | 'ileri';
  packCategory?: 'kuran500' | 'kurallar' | 'gunluk';
}

export type ArabicStudyMode =
  | 'eslestirme'
  | 'bosluk'
  | 'coktan_secmeli'
  | 'flashcard'
  | 'akilli_tekrar';

export interface ArabicWordMistakeStat {
  entryId: string;
  arabic: string;
  turkish: string;
  wrongCount: number;
  correctCount: number;
  lastWrongAt?: string;
}

export interface ArabicConfusedWordSummary {
  arabic: string;
  turkish: string;
  wrongCount: number;
}

export interface ArabicStudyReport {
  id: string;
  setId: string;
  setTitle: string;
  mode: ArabicStudyMode;
  totalWords: number;
  correctCount: number;
  wrongCount: number;
  successPercent: number;
  mostConfused: ArabicConfusedWordSummary[];
  recommendation: string;
  completedAt: string;
}

export interface ArabicStudentProgressRecord {
  studentKey: string;
  studentId?: string;
  studentName: string;
  className: string;
  wordStats: Record<string, ArabicWordMistakeStat>;
  reports: ArabicStudyReport[];
  personalPacks: ArabicStudySet[];
  totalSessions: number;
  bestSuccessPercent: number;
  updatedAt: string;
}

export interface RahleAiQuranExample {
  surahAyah: string;
  arabicSnippet: string;
  turkishTranslation: string;
}

export interface RahleAiRelatedWord {
  arabic: string;
  turkish: string;
  relation?: string;
}

export interface RahleAiWordAnalysis {
  arabic: string;
  turkish: string;
  root: string;
  rootMeaning: string;
  quranExamples: RahleAiQuranExample[];
  similarWords: RahleAiRelatedWord[];
  synonyms: RahleAiRelatedWord[];
  memoryTip: string;
}

export interface RahleAiPersonalPackResponse {
  packTitle: string;
  studyAdvice: string;
  items: {
    arabic: string;
    turkish: string;
    transliteration?: string;
    root?: string;
    exampleArabic?: string;
    exampleTurkish?: string;
    entryType?: ArabicEntryType;
  }[];
}
