import {
  AnnualReportSectionId,
  DataAvailabilityStatus,
  LocalDevelopmentGoal,
} from './okulGelisim';

export type MultiYearIndicatorKey =
  | 'akademikGelisim'
  | 'ogrenciGelisimi'
  | 'okumaKulturu'
  | 'sosyalGelisim'
  | 'veliIsBirligi'
  | 'kurumsalGelisim'
  | 'kaynakYonetimi';

export interface MultiYearIndicatorDef {
  key: MultiYearIndicatorKey;
  order: number;
  label: string;
  shortLabel: string;
  subtitle: string;
  defaultUnit: string;
  colorHex: string;
  relatedSectionId: AnnualReportSectionId;
}

export const MULTI_YEAR_7_INDICATORS: MultiYearIndicatorDef[] = [
  {
    key: 'akademikGelisim',
    order: 1,
    label: 'Akademik Gelişim (LGS / Denemeler)',
    shortLabel: 'Akademik',
    subtitle: 'LGS puan ortalaması, okul geneli deneme neti veya ortak sınav başarı oranı',
    defaultUnit: 'Puan / %',
    colorHex: '#2563eb',
    relatedSectionId: 'sec_2_akademik',
  },
  {
    key: 'ogrenciGelisimi',
    order: 2,
    label: 'Öğrenci Gelişimi (Akademi–Gelişim Geçişleri)',
    shortLabel: 'Öğrenci Gel.',
    subtitle: 'ARİF değerler/davranış, rehberlik ve kademe/program geçiş göstergeleri',
    defaultUnit: '% / Puan',
    colorHex: '#0d9488',
    relatedSectionId: 'sec_5_rehberlik',
  },
  {
    key: 'okumaKulturu',
    order: 3,
    label: 'Okuma Kültürü (Öğrenci Başı Kitap / Kütüphane)',
    shortLabel: 'Okuma',
    subtitle: 'Yıllık öğrenci başı okunan kitap sayısı, kütüphane kullanımı ve okuma hızı',
    defaultUnit: 'Kitap / Öğr.',
    colorHex: '#7c3aed',
    relatedSectionId: 'sec_2_akademik',
  },
  {
    key: 'sosyalGelisim',
    order: 4,
    label: 'Sosyal Gelişim (Etkinlik / Proje)',
    shortLabel: 'Sosyal & Proje',
    subtitle: 'Sosyal, kültürel, sportif faaliyet, kulüp ve proje katılım göstergesi',
    defaultUnit: 'Etkinlik / %',
    colorHex: '#d97706',
    relatedSectionId: 'sec_4_sosyal_kulturel',
  },
  {
    key: 'veliIsBirligi',
    order: 5,
    label: 'Veli İş Birliği',
    shortLabel: 'Veli İş Birliği',
    subtitle: 'Veli toplantısı katılımı, bireysel görüşme ve memnuniyet oranı',
    defaultUnit: '% Katılım',
    colorHex: '#e11d48',
    relatedSectionId: 'sec_6_veli_katilim',
  },
  {
    key: 'kurumsalGelisim',
    order: 6,
    label: 'Kurumsal Gelişim (Tamamlanan Hedef / Kurul Kararları)',
    shortLabel: 'Kurumsal',
    subtitle: 'Çalışma programı görev gerçekleşmesi, yerel hedefler ve kurul kararları oranı',
    defaultUnit: '% Tamamlama',
    colorHex: '#0284c7',
    relatedSectionId: 'sec_9_kurul_kararlari',
  },
  {
    key: 'kaynakYonetimi',
    order: 7,
    label: 'Kaynak Yönetimi',
    shortLabel: 'Kaynak Yön.',
    subtitle: 'Fiziksel mekân, laboratuvar/kütüphane donanımı ve bütçe kullanım verimliliği',
    defaultUnit: '% / Puan',
    colorHex: '#475569',
    relatedSectionId: 'sec_7_fiziksel_mali',
  },
];

export interface YearlyIndicatorMetric {
  /** Strictly null when unmeasured / not applicable / pending — never default to 0. */
  value: number | null;
  status: DataAvailabilityStatus;
  unitLabel?: string;
  note?: string;
}

export interface MultiYearIndicatorsDoc {
  schoolId: string;
  years: Record<string, Record<MultiYearIndicatorKey, YearlyIndicatorMetric>>;
  updatedAt: string;
  updatedBy: string;
}

export interface MultiYearIndicatorPoint {
  year: string;
  value: number | null;
  status: DataAvailabilityStatus;
  unitLabel?: string;
  note?: string;
}

export interface MultiYearIndicatorSeries {
  indicator: MultiYearIndicatorDef;
  points: MultiYearIndicatorPoint[];
  latestMeasured: MultiYearIndicatorPoint | null;
  previousMeasured: MultiYearIndicatorPoint | null;
  delta: number | null;
  trend: 'up' | 'down' | 'stable' | 'insufficient_data';
}

export interface RecurringProblemCluster {
  id: string;
  themeLabel: string;
  sectionTitle: string;
  yearsObserved: string[];
  excerpts: Array<{ year: string; text: string; rootCause?: string }>;
}

export interface StrongPracticeItem {
  id: string;
  year: string;
  sectionTitle: string;
  text: string;
}

export interface UnmetGoalReasonItem {
  id: string;
  year: string;
  goal: LocalDevelopmentGoal;
  sectionTitle: string;
  possibleReason: string;
}

export interface MultiYearAnalysisSummary {
  yearsOrder: string[];
  series: MultiYearIndicatorSeries[];
  recurringProblems: RecurringProblemCluster[];
  strongPractices: StrongPracticeItem[];
  unmetGoals: UnmetGoalReasonItem[];
}

// ---------------- Zümre Gelişim Panosu & Okul İhtiyaç Analizi ----------------

export interface BranchNeedsSummary {
  branchName: string;
  reportCount: number;
  approvedOrSubmittedCount: number;
  reporters: string[];
  teachingNeeds: string[];
  learningOutcomeGaps: string[];
  materialAndTrainingNeeds: string[];
  projectOpportunities: string[];
}

export interface InterdisciplinaryOpportunity {
  id: string;
  theme: string;
  branches: string[];
  evidenceExcerpts: string[];
}

export interface ZumreNeedsAnalysis {
  totalReports: number;
  submittedOrApprovedReports: number;
  branchCount: number;
  branches: BranchNeedsSummary[];
  commonTeachingNeeds: Array<{ branch: string; text: string }>;
  learningOutcomeGaps: Array<{ branch: string; text: string }>;
  materialAndTrainingNeeds: Array<{ branch: string; text: string; category: 'materyal' | 'hizmet_ici' | 'genel' }>;
  interdisciplinaryOpportunities: InterdisciplinaryOpportunity[];
}

// ---------------- Stratejik Planlama, Eylem Planları & İzleme/Değerlendirme ----------------

export type StrategicActionStatus =
  | 'planned'
  | 'in_progress'
  | 'monitoring'
  | 'completed'
  | 'revised';

export interface StrategicMonitoringLog {
  id: string;
  date: string;
  note: string;
  progressPercent: number | null;
  author: string;
}

export interface StrategicActionPlanItem {
  id: string;
  title: string;
  indicatorKey: MultiYearIndicatorKey;
  relatedSectionId: AnnualReportSectionId;
  linkedGoalId?: string;
  // Exact 9 structured fields required
  sorunNedir: string;
  neZamandirDevamEdiyor: string;
  hangiGruplariEtkiliyor: string;
  olasiNedenler: string;
  dahaOnceNeYapildi: string;
  uygulanabilirCozum: string;
  basariGostergesi: string;
  sorumlu: string;
  takvim: string;
  // Monitoring & Evaluation
  status: StrategicActionStatus;
  progressPercent: number | null;
  monitoringLogs: StrategicMonitoringLog[];
  source: 'manual' | 'from_report' | 'from_assistant';
  createdAt: string;
  updatedAt: string;
  updatedBy?: string;
}

export interface StrategicPlanDoc {
  academicYear: string;
  schoolId: string;
  items: StrategicActionPlanItem[];
  updatedAt: string;
  updatedBy: string;
}

export const STRATEGIC_STATUS_META: Record<
  StrategicActionStatus,
  { label: string; colorClass: string }
> = {
  planned: { label: 'Planlandı', colorClass: 'text-slate-700' },
  in_progress: { label: 'Uygulamada', colorClass: 'text-blue-700' },
  monitoring: { label: 'İzleme / Değerlendirmede', colorClass: 'text-indigo-700' },
  completed: { label: 'Tamamlandı', colorClass: 'text-emerald-700' },
  revised: { label: 'Revize Edildi', colorClass: 'text-amber-700' },
};

// ---------------- ARİF Gelişim Asistanı (10 Soruluk Karar Mantığı) ----------------

export interface TenQuestionDecisionResult {
  title: string;
  q1_sorunNedir: string;
  q2_neZamandirDevamEdiyor: string;
  q3_hangiGruplariEtkiliyor: string;
  q4_verilerNeGosteriyor: string;
  q5_olasiNedenler: string;
  q6_dahaOnceNeYapildi: string;
  q7_uygulanabilirCozum: string;
  q8_basariGostergesi: string;
  q9_sorumlu: string;
  q10_takvimVeIzleme: string;
  recommendedIndicatorKey?: MultiYearIndicatorKey;
  recommendedSectionId?: AnnualReportSectionId;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  mode: 'qa' | 'ten_question_decision';
  text: string;
  decisionPlan?: TenQuestionDecisionResult;
  createdAt: string;
}
