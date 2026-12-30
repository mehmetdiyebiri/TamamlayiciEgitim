export type HadisCategory =
  | 'iman_ibadet'
  | 'ahlak_edep'
  | 'ilim_kuran'
  | 'aile_toplum'
  | 'sabir_dua'
  | 'kardeslik_merhamet';

export interface HadisItem {
  id: string;
  number: number; // 1 - 60
  title: string;
  category: HadisCategory;
  narrator: string; // Ravi (örn. Hz. Ömer (r.a.))
  source: string; // Kaynak (örn. Buhârî, Bed'ü'l-vahy, 1; Müslim, İmâre, 155)
  arabic: string; // Hareke destekli Arapça metin
  turkish: string; // Türkçe anlamı
  studyNote: string; // Kısa öğrenme ve hayata aktarma notu
  shortKeyPhrase: string; // Eşleştirme ve hızlı hatırlama için kısa öz
}

export interface HadisStudentItemProgress {
  read?: boolean;
  memorized?: boolean;
  quizPassed?: boolean;
  note?: string;
  updatedAt?: string;
}

export interface HadisStudentRecord {
  studentKey: string;
  studentId?: string;
  studentName: string;
  className: string;
  items: Record<string, HadisStudentItemProgress>;
  practiceCorrectTotal: number;
  practiceAttemptTotal: number;
  updatedAt: string;
}

export type DiniQuizCategory = 'siyer' | 'ilmihal' | 'kuran' | 'islam_tarihi';

export type DiniQuizPlayMode = DiniQuizCategory | 'karma';

export interface DiniQuizQuestion {
  id: string;
  category: DiniQuizCategory;
  difficulty: 'kolay' | 'orta' | 'ileri';
  question: string;
  options: [string, string, string, string];
  correctIndex: number; // 0..3
  explanation: string;
  reference: string;
}

export interface DiniQuizAttempt {
  id: string;
  category: DiniQuizPlayMode;
  score: number;
  correctCount: number;
  wrongCount: number;
  emptyCount: number;
  totalQuestions: number;
  accuracyPercent: number;
  durationSeconds: number;
  maxStreak: number;
  completedAt: string;
}

export interface DiniQuizStudentRecord {
  studentKey: string;
  studentId?: string;
  studentName: string;
  className: string;
  bestScore: number;
  bestAccuracy: number;
  totalGames: number;
  totalCorrect: number;
  totalQuestions: number;
  categoryBest: Partial<Record<DiniQuizPlayMode, number>>;
  recentAttempts: DiniQuizAttempt[]; // En fazla son 20 yarışma
  updatedAt: string;
}
