export interface PusulaExamOutcomeQuestion {
  no: number; // Soru numarası (1, 2, 3...)
  dc?: string; // Doğru Cevap (A, B, C, D, E, İ...)
  oc?: string; // Öğrenci Cevabı (A-E veya boş '')
  result: '+' | '-' | 'b'; // '+' Doğru, '-' Yanlış, 'b' Boş
}

export interface PusulaExamOutcome {
  subject: string; // e.g. "Türkçe", "Sosyal Bilgiler", "Din K.ve A.B.", "İngilizce", "Matematik", "Fen"
  outcome: string; // Dersin kazanım açıklaması (örn: "Metnin yüzey anlamını belirleyebilme")
  totalQuestions: number; // S (Soru sayısı)
  correct: number; // D (Doğru sayısı)
  wrong: number; // Y (Yanlış sayısı)
  empty?: number; // B (Boş sayısı)
  successPercent: number; // B% (Başarı yüzdesi)
  questionDetails?: PusulaExamOutcomeQuestion[]; // Soru bazlı döküm (DC / ÖC / ?)
}

export interface PusulaExam {
  id: string;
  name: string;
  date: string;
  type: 'TYT' | 'AYT' | 'LGS' | 'KPSS' | 'AGS' | 'Branş';
  branchType?: string; // e.g. "Matematik", "Türkçe"
  scores: Record<string, number>; // subject -> net
  detailedScores?: Record<string, { d: number; y: number; b?: number; net: number }>; // detailed D/Y/B
  outcomes?: PusulaExamOutcome[]; // Derslere göre kazanım analizleri (S, D, Y, B%)
  mistakeTopics?: string[]; // topics where questions were lost
  topicMistakesBySubject?: Record<string, string[]>; // subject -> list of topics
  totalNet: number;
  score?: number; // Sınav puanı (örn: 281.508)
  rankInClass?: string; // Sınıf derecesi (örn: "7 / 13")
  rankInSchool?: string; // Kurum derecesi (örn: "10 / 22")
  rankInDistrict?: string; // İlçe derecesi (örn: "10 / 22")
  rankInProvince?: string; // İl derecesi (örn: "51 / 105")
  rankGeneral?: string; // Genel derece (örn: "2698 / 5383")
  weakAreas?: string[]; // identified weak topics / areas
  feedbackText?: string; // generated / customized coaching feedback
  generatedPlanItems?: PusulaPlanItem[]; // generated study tasks
}

export interface PusulaPlanItem {
  id: string;
  day: 'Pazartesi' | 'Salı' | 'Çarşamba' | 'Perşembe' | 'Cuma' | 'Cumartesi' | 'Pazar';
  subject: string;
  topic?: string;
  resource?: string;
  targetCount?: number; // target questions
  targetMinutes?: number;
  completed?: boolean;
  completedAt?: string;
  completedBy?: 'student' | 'teacher';
  weekKey?: string;
  type: 'routine' | 'study' | 'exam' | 'custom';
  notes?: string;
  sourceExamId?: string;
  sourceExamName?: string;
}

export interface PusulaWeeklyPlanSnapshot {
  weekKey: string; // e.g. "2026-W50"
  weekLabel?: string;
  totalTasks: number;
  completedTasks: number;
  updatedAt: string;
}

export interface PusulaTopicProgress {
  seen: boolean;
  status: 'unstarted' | 'in_progress' | 'completed' | 'needs_review';
  solvedQuestions: number;
  targetQuestions: number;
  resources: string[];
  resourceStatus?: Record<string, 'done' | 'half' | 'planned' | 'none'>;
  studentCompletedAt?: string;
  lastTestCorrect?: number;
  lastTestTotal?: number;
  lastTestAt?: string;
}

export interface PusulaCoachingNote {
  id: string;
  date: string;
  title: string;
  sessionType: 'Birebir Koçluk' | 'Hedef & Motivasyon' | 'Deneme Değerlendirmesi' | 'Sınav Kaygısı' | 'Veli Görüşmesi' | 'Genel';
  summary: string;
  actionItems: string[]; // decisions / homework
  nextMeetingDate?: string;
  sourceExamId?: string;
  sourceExamName?: string;
}

export type BloomLevel = 'kavrama' | 'analiz' | 'sentez' | 'degerlendirme';

export interface PusulaTopicConcept {
  term: string;
  definition: string;
}

export interface PusulaTopicExample {
  title: string;
  problem: string;
  solution: string;
}

export interface PusulaPracticeMcq {
  id: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number; // 0..3
  explanation: string;
  isCustom?: boolean;
  createdBy?: string;
}

export interface PusulaBloomQuestion {
  id: string;
  level: BloomLevel;
  question: string;
  solution: string;
  rubricHint?: string;
  isCustom?: boolean;
  createdBy?: string;
}

export interface PusulaTopicStudyPack {
  summary: string;
  keyConcepts: PusulaTopicConcept[];
  examples: PusulaTopicExample[];
  watchOuts: string[];
  studyMinutes: number;
  mcqTest: PusulaPracticeMcq[];
  bloomQuestions: PusulaBloomQuestion[];
}

export interface PusulaCustomNote {
  id: string;
  title: string;
  content: string;
  createdBy: string;
  createdAt: string;
}

export interface PusulaCustomAttachment {
  id: string;
  title: string;
  fileName?: string;
  mimeType?: string;
  fileSize?: number;
  dataUrl?: string;
  externalUrl?: string;
  createdBy: string;
  createdAt: string;
}

export interface PusulaCustomTopicBundle {
  notes: PusulaCustomNote[];
  attachments: PusulaCustomAttachment[];
  customMcqs: PusulaPracticeMcq[];
  customBlooms: PusulaBloomQuestion[];
}

export interface PusulaStudyAssignment {
  id: string;
  schoolId: string;
  category: string;
  subject: string;
  topicName: string;
  targetType: 'student' | 'class';
  targetClass: string;
  targetStudent?: string;
  includeStudy: boolean;
  includeQuestions: boolean;
  dueDate?: string;
  teacherNote?: string;
  createdBy: string;
  createdAt: string;
}

export interface PusulaStudentProfile {
  studentId?: string;
  studentNo?: string;
  studentName: string;
  className: string;
  targetSchool?: string; // e.g. "Hacettepe Tıp" or "Galatasaray Lisesi"
  targetScoreOrNet?: string; // e.g. "105 Net / 500 Puan"
  weeklyQuestionGoal: number;
  currentCategory: 'YKS' | 'LGS' | '11. Sınıf' | '10. Sınıf' | '9. Sınıf' | '7. Sınıf' | '6. Sınıf' | '5. Sınıf' | 'KPSS' | 'AGS';
  exams: PusulaExam[];
  weeklyPlan: PusulaPlanItem[];
  weeklyPlanHistory?: PusulaWeeklyPlanSnapshot[];
  curriculumProgress: Record<string, Record<string, PusulaTopicProgress>>; // subject -> topicName -> progress
  subjectResources?: Record<string, string[]>; // subject -> list of assigned resource names
  coachingNotes: PusulaCoachingNote[];
  testResults: Record<string, any>;
}

export interface PusulaQuestionAnalysisDef {
  questionNumber: number;
  outcome: string; // Öğrenme Çıktısı / Süreç Bileşeni / Kazanım
  maxScore: number; // Soru Puan Değeri (örn: 10, 12, 16)
}

export interface PusulaStudentExamRow {
  id: string;
  studentNumber: string; // Okul No
  studentName: string; // Ad Soyad
  status: 'girdi' | 'girmedi' | 'kopya'; // Sınav Durumu
  scores: Record<number, number>; // questionNumber -> scored point
  totalScore: number; // calculated total score
}

export interface PusulaSinavAnaliziDoc {
  id: string;
  schoolName: string; // OKUL ADI (örn: GÖYNÜK İMAM HATİP ORTAOKULU)
  academicYear: string; // ÖĞRETİM YILI (örn: 2025-2026)
  term: '1' | '2' | ''; // DÖNEM (1. Dönem / 2. Dönem)
  className: string; // SINIF (örn: 8/A)
  subject: string; // DERS (örn: Temel Dini Bilgiler)
  teacherName: string; // ÖĞRETMEN ADI
  examNumber: number | ''; // SINAV NO (1, 2, 3)
  principalName: string; // OKUL MÜDÜRÜ
  scenarioNumber: string; // SENARYO NO (örn: 1)
  questionCount: number; // Soru Sayısı (varsayılan 10)
  questions: PusulaQuestionAnalysisDef[];
  students: PusulaStudentExamRow[];
  teacherComment: string; // SINAVA-SINIFA ÖĞRETMENİN YORUMU
  isSaved?: boolean;
  createdBy?: string;
  createdByName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PusulaStudentOutcomeFeedbackItem {
  id: string;
  questionNumber?: number;
  outcome: string;
  studentScore?: number;
  maxScore?: number;
  studied: boolean;
  studiedAt?: string;
}

export interface PusulaStudentOutcomeFeedbackDoc {
  id: string;
  schoolId: string;
  examId: string;
  subject: string;
  examNumber: number | '';
  academicYear: string;
  term: '1' | '2' | '';
  className: string;
  teacherName: string;
  studentUserId?: string;
  studentUsername?: string;
  studentNumber: string;
  studentName: string;
  totalScore: number;
  items: PusulaStudentOutcomeFeedbackItem[];
  sentAt: string;
  updatedAt: string;
  sentBy?: string;
  sentByName?: string;
}


