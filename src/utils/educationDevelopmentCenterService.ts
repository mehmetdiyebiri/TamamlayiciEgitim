import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  setDoc,
  Unsubscribe,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  OKDS_AREAS,
  OKDS_CRITERIA,
  OKDS_WORKFLOW_STAGES,
  OkdsCriterionCode,
  OkdsSchoolEvaluationDoc,
  OkdsStrategyActionItem,
  OkdsWorkflowStage,
} from '../data/arifOkdsCriteria';
import {
  computeEvaluationTotals,
  evaluateMandatoryControls,
  generateThreeTierStrategyOutputs,
  getOkdsEvaluationsCollectionName,
  resolveWorkflowStage,
} from './arifOkdsService';
import {
  computeAnnualReportCompletion,
  fetchAnnualSchoolReportOnce,
  getPreviousAcademicYear,
  getSystemCollectionName,
  sanitizeAcademicYearKey,
} from './okulGelisimService';
import { maskSensitivePii } from './piiSanitizer';
import { SchoolRealMetrics } from '../services/regionalAnalyticsService';

export const FIVE_YEAR_DOSSIER_DOC_ID = 'arif_five_year_support_dossier';
export const EGM_GOVERNANCE_DOC_ID = 'arif_egm_governance_records';

export type SchoolTypeCategory =
  | 'İlkokul'
  | 'Ortaokul'
  | 'İHO'
  | 'Lise'
  | 'Özel Eğitim'
  | 'Diğer';

export interface OkdsEvalWithSource {
  evaluation: OkdsSchoolEvaluationDoc;
  sourceAuthorityId: string;
}

export interface AnnualReportLightSummary {
  schoolId: string;
  academicYear: string;
  completionPercent: number;
  status: string;
  goalCount: number;
  recurringProblems: string[];
  strongPractices: string[];
  improvementNeeds: string[];
  updatedAt: string;
}

export interface DistrictEgmKpis {
  totalSchools: number;
  completedAnnualReportCount: number;
  completedEvaluationCount: number;
  awaitingVerificationCount: number;
  supportRequiredCount: number;
  districtSolvableNeedsCount: number;
  provincialEscalationCount: number;
  improvedYoYCount: number;
}

export interface CommonNeedSummaryRow {
  criterionCode: OkdsCriterionCode;
  criterionTitle: string;
  area: 'A' | 'B' | 'C' | 'D' | 'E';
  affectedSchoolCount: number;
  affectedSchoolNames: string[];
  avgLevel: number | null;
  escalationTier: 'district_solvable' | 'provincial_escalation';
  recommendedAction: string;
  isTeacherOrInstructionNeed: boolean;
}

export interface DistrictDisparityRow {
  districtId: string;
  districtName: string;
  schoolCount: number;
  evaluatedCount: number;
  verifiedCount: number;
  reportCompletedCount: number;
  avgAreaA: number | null;
  avgAreaB: number | null;
  avgAreaC: number | null;
  avgAreaD: number | null;
  avgCoreTotal: number | null;
  avgDifficultyScore: number | null;
  supportRequiredCount: number;
  provincialEscalationCount: number;
  topNeedCode: OkdsCriterionCode | null;
  topNeedTitle: string;
}

export interface SchoolTypeAnalysisRow {
  category: SchoolTypeCategory;
  schoolCount: number;
  evaluatedCount: number;
  avgAreaA: number | null;
  avgAreaB: number | null;
  avgAreaC: number | null;
  avgAreaD: number | null;
  avgCoreTotal: number | null;
  avgDifficultyScore: number | null;
  supportRequiredCount: number;
  topNeedSummary: string;
}

export interface EgmGoodPracticeItem {
  id: string;
  title: string;
  schoolId: string;
  schoolName: string;
  districtName: string;
  schoolType: SchoolTypeCategory;
  areaCode: 'A' | 'B' | 'C' | 'D';
  criterionCode?: OkdsCriterionCode;
  summary: string;
  measurableImpact: string;
  scalabilityStatus: 'aday' | 'il_havuzunda' | 'yayginlastirildi';
  createdAt: string;
  createdByRole: string;
}

export interface EgmSupportInterventionItem {
  id: string;
  schoolId: string;
  schoolName: string;
  districtName: string;
  academicYear: string;
  tier: 'ilce' | 'il' | 'bakanlik';
  category: string;
  problemSummary: string;
  interventionPlan: string;
  resourceNeed: string;
  responsibleUnit: string;
  targetDate: string;
  status: 'planlandi' | 'uygulaniyor' | 'tamamlandi' | 'izlemede';
  postSupportOutcome: string;
  createdAt: string;
  updatedAt: string;
}

export interface EgmDistrictStrategyItem {
  id: string;
  academicYear: string;
  title: string;
  targetScope: string;
  linkedCriteria: OkdsCriterionCode[];
  actionPlan: string;
  indicator: string;
  status: 'planlandi' | 'devam_ediyor' | 'tamamlandi';
  updatedAt: string;
}

export interface EgmMinistryPolicyOutcome {
  id: string;
  academicYear: string;
  provinceScope: string;
  policyTitle: string;
  targetNeedArea: string;
  interventionSummary: string;
  observedResult: string;
  status: 'planlandi' | 'uygulamada' | 'dogrulandi';
  updatedAt: string;
}

export interface EgmGovernanceRecordsDoc {
  authorityId: string;
  goodPractices: EgmGoodPracticeItem[];
  interventions: EgmSupportInterventionItem[];
  districtStrategies: EgmDistrictStrategyItem[];
  policyOutcomes: EgmMinistryPolicyOutcome[];
  updatedAt: string;
  updatedBy: string;
}

// ---------------- 5-Year Institutional Memory Dossier (School-Bound) ----------------

export interface ProvidedSupportRecord {
  id: string;
  academicYear: string;
  date: string;
  provider: 'ilce' | 'il' | 'bakanlik';
  category: string;
  description: string;
  postSupportChange: string;
  status: 'planlandi' | 'uygulaniyor' | 'tamamlandi';
}

export interface FiveYearManualDossierDoc {
  schoolId: string;
  providedSupports: ProvidedSupportRecord[];
  nextYearTop3Priorities: [string, string, string];
  institutionalMemoryNote: string;
  updatedAt: string;
  updatedByRole: string;
}

export interface FiveYearYearlySnapshot {
  academicYear: string;
  hasOkdsEvaluation: boolean;
  workflowStage: OkdsWorkflowStage | null;
  workflowStageLabel: string;
  criteriaVersionLabel: string;
  areaA: number | null;
  areaB: number | null;
  areaC: number | null;
  areaD: number | null;
  coreTotal: number | null;
  coreMax: number;
  difficultyTotal: number | null;
  difficultyMax: number;
  annualReportCompletionPct: number | null;
  annualReportStatus: string | null;
  supportNeededCriteriaCount: number;
  weakCriteriaCodes: OkdsCriterionCode[];
  strongCriteriaCodes: OkdsCriterionCode[];
  hasSpecialSafetyOrPrivacyFlag: boolean;
}

export interface FiveYearCommissionDecisionItem {
  academicYear: string;
  date: string;
  stageLabel: string;
  roleLabel: string;
  criteriaVersionLabel: string;
  summary: string;
}

export interface FiveYearRecurringProblemItem {
  criterionCode: OkdsCriterionCode | null;
  title: string;
  yearsObserved: string[];
  latestStatus: 'resolved' | 'unresolved';
  trajectoryNote: string;
}

export interface SchoolFiveYearDossier {
  schoolId: string;
  schoolName: string;
  districtName: string;
  provinceName: string;
  schoolType: SchoolTypeCategory;
  academicYears: string[];
  yearlySnapshots: FiveYearYearlySnapshot[];
  resolvedRecurringProblems: FiveYearRecurringProblemItem[];
  unresolvedRecurringProblems: FiveYearRecurringProblemItem[];
  commissionDecisions: FiveYearCommissionDecisionItem[];
  providedSupports: ProvidedSupportRecord[];
  postSupportChangeSummary: string;
  autoSynthesizedTop3Priorities: string[];
  nextYearTop3Priorities: [string, string, string];
  institutionalMemoryNote: string;
  memoryPersistenceNotice: string;
  updatedAt: string;
}

// ---------------- 9-Section Strategic Report to Ministry ----------------

export interface Ministry9SectionReportData {
  generatedAt: string;
  academicYear: string;
  provinceName: string;
  authorityId: string;
  kvkkComplianceNotice: string;
  section1ProvinceOverview: {
    totalDistricts: number;
    totalSchools: number;
    evaluatedSchools: number;
    verifiedSchools: number;
    regionalAuditedSchools: number;
    reportCompletedSchools: number;
    avgCoreTotal: number | null;
    avgDifficultyScore: number | null;
    nonRankingNotice: string;
  };
  section2DistrictEvaluationStatus: DistrictDisparityRow[];
  section3InterDistrictDisparities: {
    highestNeedDistricts: DistrictDisparityRow[];
    mostImprovedSummary: string;
    gapObservations: string[];
  };
  section4SchoolTypeAnalysis: SchoolTypeAnalysisRow[];
  section5CommonTeacherInstructionNeeds: CommonNeedSummaryRow[];
  section6DifficultyProfileAndSupportPriorities: {
    highDifficultySchoolCount: number;
    avgDifficultyScore: number | null;
    provincialEscalationItems: Array<{
      schoolName: string;
      districtName: string;
      problem: string;
      evidence: string;
      resourceNeed: string;
      responsible: string;
      monitoringDate: string;
    }>;
  };
  section7GoodPracticesPool: EgmGoodPracticeItem[];
  section8ProvincialVerificationAudit: {
    awaitingProvincialVerification: number;
    provinciallyVerifiedCount: number;
    revisionRequestedCount: number;
    contradictoryEvidenceCount: number;
    specialFlagCount: number;
    auditFindings: string[];
  };
  section9MinistryPolicyProposals: Array<{
    priority: 'yuksek' | 'orta' | 'izleme';
    topic: string;
    evidenceBasis: string;
    expectedOutcome: string;
    resourceRequirement: string;
    responsibleUnit: string;
  }>;
}

// ---------------- Ministry & Regional Coordinator View ----------------

export interface MinistryDataQualityIssue {
  id: string;
  provinceName: string;
  districtName: string;
  schoolId: string;
  schoolName: string;
  academicYear: string;
  severity: 'kritik' | 'uyari';
  issueType:
    | 'eksik_kanit_inceleme'
    | 'celiskili_beyan'
    | 'eksik_gerekce'
    | 'yil_sapmasi'
    | 'guvenlik_veya_kvkk_kaydi'
    | 'surum_uyumsuzlugu';
  summary: string;
}

export interface MinistryProvinceOverviewRow {
  provinceId: string;
  provinceName: string;
  districtCount: number;
  schoolCount: number;
  evaluatedCount: number;
  provincialVerifiedCount: number;
  regionalAuditedCount: number;
  avgAreaA: number | null;
  avgAreaB: number | null;
  avgAreaC: number | null;
  avgAreaD: number | null;
  avgCoreTotal: number | null;
  avgDifficultyScore: number | null;
  dataQualityIssueCount: number;
  supportPriorityCount: number;
}

export interface MinistryAuditSummary {
  academicYear: string;
  selectedProvinceCount: number;
  totalSchools: number;
  evaluatedCount: number;
  districtApprovedCount: number;
  provincialVerifiedCount: number;
  regionalAuditedCount: number;
  supportPrioritySchoolsCount: number;
  avgAreaA: number | null;
  avgAreaB: number | null;
  avgAreaC: number | null;
  avgAreaD: number | null;
  avgCoreTotal: number | null;
  avgDifficultyScore: number | null;
  provinceRows: MinistryProvinceOverviewRow[];
  schoolTypeRows: SchoolTypeAnalysisRow[];
  dataQualityIssues: MinistryDataQualityIssue[];
  verificationAuditQueue: Array<{
    schoolId: string;
    schoolName: string;
    districtName: string;
    provinceName: string;
    sourceAuthorityId: string;
    academicYear: string;
    workflowStage: OkdsWorkflowStage;
    workflowStageLabel: string;
    criteriaVersionLabel: string;
    coreTotal: number;
    coreMax: number;
    difficultyTotal: number;
    difficultyMax: number;
    issueCount: number;
    hasSpecialFlag: boolean;
    sanitizedLatestRationale: string;
    evaluation: OkdsSchoolEvaluationDoc;
  }>;
  supportPriorities: CommonNeedSummaryRow[];
}

// =========================================================================
// KVKK & HELPER FUNCTIONS
// =========================================================================

/**
 * Strictly strips personal data (emails, phone numbers, TC numbers, IBANs,
 * labeled student/parent/staff names) before displaying free-text institutional
 * notes in Provincial (İl MEM) or Ministry (Bakanlık/Bölge) governance views.
 */
export const sanitizeForUpperTier = (rawText: unknown): string => {
  const base = String(rawText ?? '').trim();
  if (!base) return '';
  let cleaned = maskSensitivePii(base);
  // Also redact labeled staff/principal/teacher personal name lines
  cleaned = cleaned.replace(
    /((?:müdür(?:ü)?|öğretmen(?:i)?|komisyon\s*(?:üyesi|başkanı)?|sorumlu\s*kişi|danışman|rehberlikçi)\s*(?:adı\s*soyadı|adı|ad)?\s*[:=]\s*)([^\n\r,;]{2,60})/gi,
    (_m, label: string) => `${label}[YETKİLİ_MASKELENDİ]`
  );
  return cleaned;
};

export const classifySchoolTypeCategory = (school: any): SchoolTypeCategory => {
  const raw = `${school?.schoolLevel || ''} ${school?.schoolType || ''} ${school?.name || ''}`
    .toLocaleLowerCase('tr-TR');
  if (school?.isSpecialEducation || raw.includes('özel eğitim')) return 'Özel Eğitim';
  if (
    raw.includes('imam hatip ortaokul') ||
    raw.includes('iho') ||
    raw.includes('i.h.o')
  ) {
    return 'İHO';
  }
  if (raw.includes('lise') || raw.includes('ihl') || raw.includes('mesleki ve teknik')) {
    return 'Lise';
  }
  if (raw.includes('ilkokul')) return 'İlkokul';
  if (raw.includes('ortaokul')) return 'Ortaokul';
  return 'Diğer';
};

export const getLastNAcademicYears = (
  currentAcademicYear: string,
  count = 5
): string[] => {
  const years: string[] = [];
  let cursor: string | null = String(currentAcademicYear || '2025-2026').trim();
  for (let i = 0; i < count && cursor; i++) {
    years.push(cursor);
    cursor = getPreviousAcademicYear(cursor);
  }
  return years;
};

const round1 = (val: number): number => Math.round(val * 10) / 10;

const avgOrNull = (nums: number[]): number | null => {
  if (nums.length === 0) return null;
  return round1(nums.reduce((a, b) => a + b, 0) / nums.length);
};

const isSchoolSupportRequired = (
  ev: OkdsSchoolEvaluationDoc,
  totals: ReturnType<typeof computeEvaluationTotals>
): boolean => {
  const hasCoreOrExplicitNeed = OKDS_CRITERIA.some((def) => {
    const c = ev.criteria?.[def.code];
    if (!c) return false;
    if (c.supportNeeded === 'yes') return true;
    return !def.isSupportProfile && c.commissionLevel !== null && c.commissionLevel <= 1;
  });
  return (
    hasCoreOrExplicitNeed ||
    totals.supportTotal >= 30 ||
    (ev.specialRecords || []).some((r) => r.status !== 'closed')
  );
};

const TEACHER_INSTRUCTION_CRITERIA: ReadonlySet<OkdsCriterionCode> = new Set([
  'B2',
  'B3',
  'B4',
  'B5',
  'B6',
  'D1',
  'D2',
  'D3',
]);

const PROVINCIAL_ESCALATION_CRITERIA: ReadonlySet<OkdsCriterionCode> = new Set([
  'B1',
  'B7',
  'D4',
  'E1',
  'E2',
  'E3',
  'E4',
]);

const CRITERION_RECOMMENDED_ACTIONS: Partial<Record<OkdsCriterionCode, string>> = {
  A1: 'Okul stratejik planı ve yıllık hedefler için ilçe rehberlik atölyesi düzenlenmesi',
  A2: 'Kurul ve komisyon karar-takip şablonlarının ortaklaştırılması',
  A3: 'ARİF veri girişi ve yönetim kurulu analiz döngüsünün izlenmesi',
  A4: 'Kaynak kullanım planlaması ve ortak malzeme havuzu koordinasyonu',
  A5: 'Veli katılımı ve okul-aile iş birliği uygulamalarının desteklenmesi',
  A6: 'Ağustos başına hazır yıllık okul raporu rehberliği sağlanması',
  A7: 'Tekrarlayan sorunlara yönelik kök neden ve iyileştirme koçluğu',
  B1: 'Fiziksel eğitim ortamı, bakım-onarım ve donatım için il yatırım planına alınması',
  B2: 'Branş zümreleriyle öğretim planı uygulama ve ders içi rehberlik desteği',
  B3: 'Deneme/yazılı gelişim takibi ve öğrenci bazlı izleme seminerleri',
  B4: 'Öğrenme eksiklerini gidermeye yönelik destekleme/telafi programı açılması',
  B5: 'Kütüphane zenginleştirme ve okul geneli okuma kültürü desteği',
  B6: 'RAM iş birliğiyle rehberlik, BEP ve kapsayıcı eğitim desteği',
  B7: 'Acil güvenlik/risk giderimi için İl MEM ve ilgili birimlerle ortak müdahale',
  C1: 'Değerler eğitimi ve rehberlik etkinlikleri için ortak uygulama kılavuzu',
  C2: 'Kulüp, kültür-sanat ve spor etkinlikleri için ilçe ortak tesis kullanımı',
  C3: 'Öğrenci katılımı ve sorumluluk projelerinin teşvik edilmesi',
  C4: 'Okul iklimi, akran nezaketi ve iletişim güçlendirme çalışmaları',
  D1: 'Zümre iş birliği ve mesleki öğrenme topluluklarının ilçede kurulması',
  D2: 'Öğretmenlerin branş ve pedagojik hizmet içi eğitim taleplerinin karşılanması',
  D3: 'İyi uygulamaların paylaşımı ve dijital öğretim materyali desteği',
  D4: 'KVKK, veri güvenliği ve dijital hijyen konusunda il düzeyi teknik destek',
  E1: 'Yüksek sosyoekonomik güçlük yaşayan okullara ek kaynak ve sosyal destek',
  E2: 'Öğrenci/öğretmen sirkülasyonu yüksek okullar için oryantasyon ve kadro planlaması',
  E3: 'Altyapı ve kapasite kısıtları için il düzeyinde donatım/ek derslik planı',
  E4: 'Özel eğitim ve kaynaştırma yoğunluğu için destek eğitim odası ve uzman takviyesi',
};

// =========================================================================
// FIRESTORE LOADERS & SAVERS
// =========================================================================

/**
 * Loads OKDS evaluations across one or more authorityIds (e.g., province + its districts)
 * and filters to the requested academic years, keeping the latest `updatedAt` record per
 * (schoolId, academicYear) pair and preserving `sourceAuthorityId` so verification transitions
 * write back to the authoritative document.
 */
export const fetchAuthorityOkdsEvaluationsMultiYear = async (
  authorityIds: string[],
  academicYears?: string[]
): Promise<OkdsEvalWithSource[]> => {
  const uniqueIds = Array.from(
    new Set(authorityIds.map((id) => String(id || '').trim()).filter(Boolean))
  );
  if (uniqueIds.length === 0) return [];

  const yearSet = academicYears && academicYears.length > 0 ? new Set(academicYears) : null;
  const dedupMap = new Map<string, OkdsEvalWithSource>();

  await Promise.all(
    uniqueIds.map(async (authId) => {
      try {
        const colName = getOkdsEvaluationsCollectionName(authId);
        const snap = await getDocs(collection(db, colName));
        snap.forEach((docSnap) => {
          const data = docSnap.data() as OkdsSchoolEvaluationDoc;
          if (!data || !data.schoolId || !data.academicYear) return;
          if (yearSet && !yearSet.has(data.academicYear)) return;
          const key = `${data.schoolId}__${sanitizeAcademicYearKey(data.academicYear)}`;
          const existing = dedupMap.get(key);
          if (
            !existing ||
            String(data.updatedAt || '') >= String(existing.evaluation.updatedAt || '')
          ) {
            dedupMap.set(key, { evaluation: data, sourceAuthorityId: authId });
          }
        });
      } catch (err) {
        console.warn(`fetchAuthorityOkdsEvaluationsMultiYear warning (${authId}):`, err);
      }
    })
  );

  return Array.from(dedupMap.values());
};

/**
 * Fetches lightweight annual school report completion summaries for a list of schools
 * for a given academic year (without loading any personal student/staff records).
 */
export const fetchSchoolAnnualReportsSummaryBatch = async (
  schools: Array<{ id: string; name?: string }>,
  academicYear: string
): Promise<Record<string, AnnualReportLightSummary>> => {
  const out: Record<string, AnnualReportLightSummary> = {};
  await Promise.all(
    schools.map(async (sch) => {
      try {
        const rep = await fetchAnnualSchoolReportOnce(sch.id, academicYear, {
          schoolName: sch.name || sch.id,
        });
        if (!rep) return;
        const comp = computeAnnualReportCompletion(rep);
        const recurringProblems: string[] = [];
        const strongPractices: string[] = [];
        const improvementNeeds: string[] = [];
        Object.values(rep.sections || {}).forEach((sec) => {
          const prob = sec?.fields?.karsilasilanSorunlar?.value?.trim();
          const res = sec?.fields?.eldeEdilenSonuc?.value?.trim();
          const need = sec?.fields?.gelisimIhtiyaci?.value?.trim();
          if (prob) recurringProblems.push(sanitizeForUpperTier(prob));
          if (res) strongPractices.push(sanitizeForUpperTier(res));
          if (need) improvementNeeds.push(sanitizeForUpperTier(need));
        });
        out[sch.id] = {
          schoolId: sch.id,
          academicYear,
          completionPercent: comp.percent,
          status: rep.status,
          goalCount: Array.isArray(rep.localGoals) ? rep.localGoals.length : 0,
          recurringProblems: recurringProblems.slice(0, 6),
          strongPractices: strongPractices.slice(0, 6),
          improvementNeeds: improvementNeeds.slice(0, 6),
          updatedAt: rep.updatedAt || '',
        };
      } catch {
        // Ignore individual school read errors so batch succeeds
      }
    })
  );
  return out;
};

export const createEmptyEgmGovernanceDoc = (authorityId: string): EgmGovernanceRecordsDoc => ({
  authorityId,
  goodPractices: [],
  interventions: [],
  districtStrategies: [],
  policyOutcomes: [],
  updatedAt: new Date().toISOString(),
  updatedBy: '',
});

export const subscribeEgmGovernanceRecords = (
  authorityId: string,
  onData: (docData: EgmGovernanceRecordsDoc) => void,
  onError?: (err: unknown) => void
): Unsubscribe => {
  const sysCol = getSystemCollectionName(authorityId);
  return onSnapshot(
    doc(db, sysCol, EGM_GOVERNANCE_DOC_ID),
    (snap) => {
      if (!snap.exists()) {
        onData(createEmptyEgmGovernanceDoc(authorityId));
        return;
      }
      const raw = snap.data() as Partial<EgmGovernanceRecordsDoc>;
      onData({
        authorityId,
        goodPractices: Array.isArray(raw.goodPractices) ? raw.goodPractices : [],
        interventions: Array.isArray(raw.interventions) ? raw.interventions : [],
        districtStrategies: Array.isArray(raw.districtStrategies) ? raw.districtStrategies : [],
        policyOutcomes: Array.isArray(raw.policyOutcomes) ? raw.policyOutcomes : [],
        updatedAt: raw.updatedAt || new Date().toISOString(),
        updatedBy: raw.updatedBy || '',
      });
    },
    (err) => {
      console.error('subscribeEgmGovernanceRecords error:', err);
      onError?.(err);
    }
  );
};

export const saveEgmGovernanceRecords = async (
  authorityId: string,
  docData: EgmGovernanceRecordsDoc,
  actorName: string
): Promise<EgmGovernanceRecordsDoc> => {
  const sysCol = getSystemCollectionName(authorityId);
  const payload: EgmGovernanceRecordsDoc = {
    ...docData,
    authorityId,
    updatedAt: new Date().toISOString(),
    updatedBy: actorName || docData.updatedBy || 'Komisyon',
  };
  await setDoc(doc(db, sysCol, EGM_GOVERNANCE_DOC_ID), JSON.parse(JSON.stringify(payload)));
  return payload;
};

export const fetchSchoolFiveYearManualDossier = async (
  schoolId: string
): Promise<FiveYearManualDossierDoc> => {
  try {
    const sysCol = getSystemCollectionName(schoolId);
    const snap = await getDoc(doc(db, sysCol, FIVE_YEAR_DOSSIER_DOC_ID));
    if (snap.exists()) {
      const raw = snap.data() as Partial<FiveYearManualDossierDoc>;
      const top3 = Array.isArray(raw.nextYearTop3Priorities)
        ? raw.nextYearTop3Priorities
        : ['', '', ''];
      return {
        schoolId,
        providedSupports: Array.isArray(raw.providedSupports) ? raw.providedSupports : [],
        nextYearTop3Priorities: [
          String(top3[0] || ''),
          String(top3[1] || ''),
          String(top3[2] || ''),
        ],
        institutionalMemoryNote: String(raw.institutionalMemoryNote || ''),
        updatedAt: String(raw.updatedAt || ''),
        updatedByRole: String(raw.updatedByRole || ''),
      };
    }
  } catch (err) {
    console.warn('fetchSchoolFiveYearManualDossier warning:', err);
  }
  return {
    schoolId,
    providedSupports: [],
    nextYearTop3Priorities: ['', '', ''],
    institutionalMemoryNote: '',
    updatedAt: '',
    updatedByRole: '',
  };
};

export const saveSchoolFiveYearDossierManualData = async (
  schoolId: string,
  manual: Omit<FiveYearManualDossierDoc, 'schoolId' | 'updatedAt'>,
  actorRoleLabel: string
): Promise<FiveYearManualDossierDoc> => {
  const sysCol = getSystemCollectionName(schoolId);
  const payload: FiveYearManualDossierDoc = {
    schoolId,
    providedSupports: Array.isArray(manual.providedSupports) ? manual.providedSupports : [],
    nextYearTop3Priorities: [
      String(manual.nextYearTop3Priorities?.[0] || '').trim(),
      String(manual.nextYearTop3Priorities?.[1] || '').trim(),
      String(manual.nextYearTop3Priorities?.[2] || '').trim(),
    ],
    institutionalMemoryNote: String(manual.institutionalMemoryNote || '').trim(),
    updatedAt: new Date().toISOString(),
    updatedByRole: actorRoleLabel || 'Yönetim Komisyonu',
  };
  await setDoc(doc(db, sysCol, FIVE_YEAR_DOSSIER_DOC_ID), JSON.parse(JSON.stringify(payload)));
  return payload;
};

// =========================================================================
// PURE ANALYTICAL ENGINES (KVKK-SAFE & UNIT-TESTABLE)
// =========================================================================

/**
 * Computes the exact 8 KPIs for the İlçe MEM Eğitim Gelişim Merkezi top strip.
 */
export const computeDistrictEgmKpis = (params: {
  schools: Array<{ id: string; name?: string }>;
  currentYearEvaluations: OkdsSchoolEvaluationDoc[];
  previousYearEvaluations?: OkdsSchoolEvaluationDoc[];
  annualReportsMap?: Record<string, AnnualReportLightSummary>;
}): DistrictEgmKpis => {
  const {
    schools,
    currentYearEvaluations,
    previousYearEvaluations = [],
    annualReportsMap = {},
  } = params;

  const schoolIdSet = new Set(schools.map((s) => s.id));
  const evalBySchool = new Map<string, OkdsSchoolEvaluationDoc>();
  currentYearEvaluations.forEach((ev) => {
    if (schoolIdSet.size === 0 || schoolIdSet.has(ev.schoolId)) {
      evalBySchool.set(ev.schoolId, ev);
    }
  });
  const prevBySchool = new Map<string, OkdsSchoolEvaluationDoc>();
  previousYearEvaluations.forEach((ev) => {
    if (schoolIdSet.size === 0 || schoolIdSet.has(ev.schoolId)) {
      prevBySchool.set(ev.schoolId, ev);
    }
  });

  let completedAnnualReportCount = 0;
  let completedEvaluationCount = 0;
  let awaitingVerificationCount = 0;
  let supportRequiredCount = 0;
  let districtSolvableNeedsCount = 0;
  let provincialEscalationCount = 0;
  let improvedYoYCount = 0;

  schools.forEach((sch) => {
    const rep = annualReportsMap[sch.id];
    if (
      rep &&
      (rep.status === 'approved' ||
        rep.status === 'archived' ||
        rep.completionPercent >= 70)
    ) {
      completedAnnualReportCount += 1;
    }

    const ev = evalBySchool.get(sch.id);
    if (!ev) return;

    const stage = resolveWorkflowStage(ev);
    const totals = computeEvaluationTotals(ev.criteria, ev.weightsSnapshot);

    if (
      stage === 'district_approved' ||
      stage === 'provincial_verified' ||
      stage === 'regional_audit'
    ) {
      completedEvaluationCount += 1;
    }

    if (
      stage === 'school_approved' ||
      stage === 'district_review' ||
      stage === 'district_revision_requested' ||
      stage === 'district_approved'
    ) {
      awaitingVerificationCount += 1;
    }

    if (isSchoolSupportRequired(ev, totals)) {
      supportRequiredCount += 1;
    }

    const strategy =
      ev.strategyOutputs ||
      generateThreeTierStrategyOutputs({
        evaluation: ev,
        districtEvaluations: currentYearEvaluations,
      });

    districtSolvableNeedsCount += strategy.districtSupportProposals.length;
    provincialEscalationCount += strategy.provincialSupportRequests.length;

    // Year-over-year improvement check (compare previous evaluation or previousYearLevel deltas)
    const prev = prevBySchool.get(sch.id);
    if (prev) {
      const prevTotals = computeEvaluationTotals(prev.criteria, prev.weightsSnapshot);
      if (totals.coreTotal > prevTotals.coreTotal + 5) {
        improvedYoYCount += 1;
      }
    } else {
      const deltas = OKDS_CRITERIA.filter((d) => !d.isSupportProfile)
        .map((d) => {
          const c = ev.criteria?.[d.code];
          if (c && c.commissionLevel !== null && c.previousYearLevel !== null) {
            return c.commissionLevel - c.previousYearLevel;
          }
          return null;
        })
        .filter((d): d is number => d !== null);
      if (deltas.length >= 3 && deltas.reduce((a, b) => a + b, 0) > 0) {
        improvedYoYCount += 1;
      }
    }
  });

  return {
    totalSchools: schools.length,
    completedAnnualReportCount,
    completedEvaluationCount,
    awaitingVerificationCount,
    supportRequiredCount,
    districtSolvableNeedsCount,
    provincialEscalationCount,
    improvedYoYCount,
  };
};

/**
 * Aggregates common school needs across criteria, cleanly separating
 * district-solvable needs from provincial-escalation demands and marking
 * teacher/instructional needs.
 */
export const aggregateCommonNeedsByCriterion = (
  evaluations: OkdsSchoolEvaluationDoc[]
): CommonNeedSummaryRow[] => {
  const rows: CommonNeedSummaryRow[] = [];

  OKDS_CRITERIA.forEach((def) => {
    const affectedSchools: string[] = [];
    const levels: number[] = [];

    evaluations.forEach((ev) => {
      const c = ev.criteria?.[def.code];
      if (!c) return;
      const isNeed = def.isSupportProfile
        ? c.commissionLevel !== null && c.commissionLevel >= 3
        : c.supportNeeded === 'yes' || (c.commissionLevel !== null && c.commissionLevel <= 2);

      if (isNeed) {
        affectedSchools.push(ev.schoolName || ev.schoolId);
      }
      if (c.commissionLevel !== null) {
        levels.push(c.commissionLevel);
      }
    });

    if (affectedSchools.length === 0) return;

    const avgLevel = avgOrNull(levels);
    const escalationTier: 'district_solvable' | 'provincial_escalation' =
      PROVINCIAL_ESCALATION_CRITERIA.has(def.code) ||
      (affectedSchools.length >= 3 && (avgLevel === null || avgLevel <= 1.5))
        ? 'provincial_escalation'
        : 'district_solvable';

    rows.push({
      criterionCode: def.code,
      criterionTitle: def.title,
      area: def.area,
      affectedSchoolCount: affectedSchools.length,
      affectedSchoolNames: affectedSchools,
      avgLevel,
      escalationTier,
      recommendedAction:
        CRITERION_RECOMMENDED_ACTIONS[def.code] ||
        `${def.code} (${def.title}) alanında ortak destek ve iyileştirme çalışması`,
      isTeacherOrInstructionNeed: TEACHER_INSTRUCTION_CRITERIA.has(def.code),
    });
  });

  return rows.sort((a, b) => b.affectedSchoolCount - a.affectedSchoolCount);
};

/**
 * Computes inter-district development & need disparities for Provincial MEM.
 */
export const computeProvincialDistrictDisparities = (params: {
  districts: Array<{ id: string; name: string }>;
  schools: any[];
  evaluations: OkdsSchoolEvaluationDoc[];
  annualReportsMap?: Record<string, AnnualReportLightSummary>;
}): DistrictDisparityRow[] => {
  const { districts, schools, evaluations, annualReportsMap = {} } = params;
  const evalBySchool = new Map(evaluations.map((e) => [e.schoolId, e]));

  const groups: Array<{ id: string; name: string; schools: any[] }> = districts.map((d) => ({
    id: d.id,
    name: d.name,
    schools: schools.filter(
      (s) => s.districtId === d.id || s.parentIlceId === d.id || s.parentId === d.id
    ),
  }));

  const assignedSchoolIds = new Set(groups.flatMap((g) => g.schools.map((s) => s.id)));
  const unassigned = schools.filter((s) => !assignedSchoolIds.has(s.id));
  if (unassigned.length > 0) {
    groups.push({ id: '__merkez__', name: 'Merkez / Doğrudan Bağlı Okullar', schools: unassigned });
  }

  return groups
    .filter((g) => g.schools.length > 0)
    .map((g) => {
      const distEvals = g.schools
        .map((s) => evalBySchool.get(s.id))
        .filter((e): e is OkdsSchoolEvaluationDoc => Boolean(e));

      const areaAs: number[] = [];
      const areaBs: number[] = [];
      const areaCs: number[] = [];
      const areaDs: number[] = [];
      const cores: number[] = [];
      const diffs: number[] = [];

      let verifiedCount = 0;
      let supportRequiredCount = 0;
      let provincialEscalationCount = 0;

      distEvals.forEach((ev) => {
        const t = computeEvaluationTotals(ev.criteria, ev.weightsSnapshot);
        const stage = resolveWorkflowStage(ev);
        if (stage === 'provincial_verified' || stage === 'regional_audit') verifiedCount += 1;
        if (t.coreEvaluatedCount > 0) {
          areaAs.push(t.areaA);
          areaBs.push(t.areaB);
          areaCs.push(t.areaC);
          areaDs.push(t.areaD);
          cores.push(t.coreTotal);
        }
        if (t.supportEvaluatedCount > 0) {
          diffs.push(t.supportTotal);
        }
        if (isSchoolSupportRequired(ev, t)) supportRequiredCount += 1;

        const strategy =
          ev.strategyOutputs ||
          generateThreeTierStrategyOutputs({ evaluation: ev, districtEvaluations: distEvals });
        provincialEscalationCount += strategy.provincialSupportRequests.length;
      });

      const reportCompletedCount = g.schools.filter((s) => {
        const rep = annualReportsMap[s.id];
        return rep && (rep.status === 'approved' || rep.status === 'archived' || rep.completionPercent >= 70);
      }).length;

      const commonNeeds = aggregateCommonNeedsByCriterion(distEvals);
      const topNeed = commonNeeds[0] || null;

      return {
        districtId: g.id,
        districtName: g.name,
        schoolCount: g.schools.length,
        evaluatedCount: distEvals.length,
        verifiedCount,
        reportCompletedCount,
        avgAreaA: avgOrNull(areaAs),
        avgAreaB: avgOrNull(areaBs),
        avgAreaC: avgOrNull(areaCs),
        avgAreaD: avgOrNull(areaDs),
        avgCoreTotal: avgOrNull(cores),
        avgDifficultyScore: avgOrNull(diffs),
        supportRequiredCount,
        provincialEscalationCount,
        topNeedCode: topNeed ? topNeed.criterionCode : null,
        topNeedTitle: topNeed ? `${topNeed.criterionCode} · ${topNeed.criterionTitle}` : 'Belirgin ortak ihtiyaç yok',
      };
    });
};

/**
 * Computes school-type breakdown (İlkokul / Ortaokul / İHO / Lise / Özel Eğitim).
 */
export const computeSchoolTypeBreakdown = (params: {
  schools: any[];
  evaluations: OkdsSchoolEvaluationDoc[];
}): SchoolTypeAnalysisRow[] => {
  const { schools, evaluations } = params;
  const evalBySchool = new Map(evaluations.map((e) => [e.schoolId, e]));
  const categories: SchoolTypeCategory[] = [
    'İlkokul',
    'Ortaokul',
    'İHO',
    'Lise',
    'Özel Eğitim',
    'Diğer',
  ];

  return categories
    .map((cat) => {
      const catSchools = schools.filter((s) => classifySchoolTypeCategory(s) === cat);
      if (catSchools.length === 0) return null;
      const catEvals = catSchools
        .map((s) => evalBySchool.get(s.id))
        .filter((e): e is OkdsSchoolEvaluationDoc => Boolean(e));

      const areaAs: number[] = [];
      const areaBs: number[] = [];
      const areaCs: number[] = [];
      const areaDs: number[] = [];
      const cores: number[] = [];
      const diffs: number[] = [];
      let supportRequiredCount = 0;

      catEvals.forEach((ev) => {
        const t = computeEvaluationTotals(ev.criteria, ev.weightsSnapshot);
        if (t.coreEvaluatedCount > 0) {
          areaAs.push(t.areaA);
          areaBs.push(t.areaB);
          areaCs.push(t.areaC);
          areaDs.push(t.areaD);
          cores.push(t.coreTotal);
        }
        if (t.supportEvaluatedCount > 0) diffs.push(t.supportTotal);
        if (isSchoolSupportRequired(ev, t)) {
          supportRequiredCount += 1;
        }
      });

      const needs = aggregateCommonNeedsByCriterion(catEvals);
      const topNeedSummary = needs[0]
        ? `${needs[0].criterionCode} · ${needs[0].criterionTitle} (${needs[0].affectedSchoolCount} okul)`
        : 'Ortak kritik ihtiyaç kaydı yok';

      return {
        category: cat,
        schoolCount: catSchools.length,
        evaluatedCount: catEvals.length,
        avgAreaA: avgOrNull(areaAs),
        avgAreaB: avgOrNull(areaBs),
        avgAreaC: avgOrNull(areaCs),
        avgAreaD: avgOrNull(areaDs),
        avgCoreTotal: avgOrNull(cores),
        avgDifficultyScore: avgOrNull(diffs),
        supportRequiredCount,
        topNeedSummary,
      };
    })
    .filter((row): row is SchoolTypeAnalysisRow => row !== null);
};

/**
 * Synthesizes a school's 5-Year ARİF Gelişim & Destek Takip Dosyası purely from
 * school-bound institutional records (independent of principal identity).
 */
export const synthesizeFiveYearDossier = (params: {
  school: { id: string; name?: string; districtName?: string; provinceName?: string; schoolLevel?: string; schoolType?: string };
  academicYears: string[];
  evaluationsByYear: Record<string, OkdsSchoolEvaluationDoc | undefined>;
  annualReportsByYear: Record<string, AnnualReportLightSummary | undefined>;
  manualDossier: FiveYearManualDossierDoc;
  sanitizeText?: boolean;
}): SchoolFiveYearDossier => {
  const {
    school,
    academicYears,
    evaluationsByYear,
    annualReportsByYear,
    manualDossier,
    sanitizeText = true,
  } = params;

  const clean = (txt: string) => (sanitizeText ? sanitizeForUpperTier(txt) : txt);
  // Chronological oldest -> newest for trend detection
  const chronologicalYears = [...academicYears].reverse();

  const yearlySnapshots: FiveYearYearlySnapshot[] = academicYears.map((yr) => {
    const ev = evaluationsByYear[yr];
    const rep = annualReportsByYear[yr];
    if (!ev) {
      return {
        academicYear: yr,
        hasOkdsEvaluation: false,
        workflowStage: null,
        workflowStageLabel: 'Değerlendirme Kaydı Yok',
        criteriaVersionLabel: '—',
        areaA: null,
        areaB: null,
        areaC: null,
        areaD: null,
        coreTotal: null,
        coreMax: 400,
        difficultyTotal: null,
        difficultyMax: 60,
        annualReportCompletionPct: rep ? rep.completionPercent : null,
        annualReportStatus: rep ? rep.status : null,
        supportNeededCriteriaCount: 0,
        weakCriteriaCodes: [],
        strongCriteriaCodes: [],
        hasSpecialSafetyOrPrivacyFlag: false,
      };
    }

    const t = computeEvaluationTotals(ev.criteria, ev.weightsSnapshot);
    const stage = resolveWorkflowStage(ev);
    const weakCodes: OkdsCriterionCode[] = [];
    const strongCodes: OkdsCriterionCode[] = [];
    let supportCount = 0;

    OKDS_CRITERIA.forEach((def) => {
      const c = ev.criteria?.[def.code];
      if (!c) return;
      if (c.supportNeeded === 'yes') supportCount += 1;
      if (!def.isSupportProfile && c.commissionLevel !== null) {
        if (c.commissionLevel <= 1) weakCodes.push(def.code);
        if (c.commissionLevel >= 3) strongCodes.push(def.code);
      }
    });

    const hasFlag =
      Boolean(ev.criteria?.B7?.criticalSafetyDeficiency) ||
      Boolean(ev.criteria?.D4?.personalDataBreachFlag) ||
      (ev.specialRecords || []).some((r) => r.status !== 'closed');

    return {
      academicYear: yr,
      hasOkdsEvaluation: true,
      workflowStage: stage,
      workflowStageLabel: OKDS_WORKFLOW_STAGES[stage].label,
      criteriaVersionLabel: ev.criteriaVersionLabel || 'v1.0',
      areaA: t.coreEvaluatedCount > 0 ? t.areaA : null,
      areaB: t.coreEvaluatedCount > 0 ? t.areaB : null,
      areaC: t.coreEvaluatedCount > 0 ? t.areaC : null,
      areaD: t.coreEvaluatedCount > 0 ? t.areaD : null,
      coreTotal: t.coreEvaluatedCount > 0 ? t.coreTotal : null,
      coreMax: t.coreMax || 400,
      difficultyTotal: t.supportEvaluatedCount > 0 ? t.supportTotal : null,
      difficultyMax: t.supportMax || 60,
      annualReportCompletionPct: rep ? rep.completionPercent : null,
      annualReportStatus: rep ? rep.status : null,
      supportNeededCriteriaCount: supportCount,
      weakCriteriaCodes: weakCodes,
      strongCriteriaCodes: strongCodes,
      hasSpecialSafetyOrPrivacyFlag: hasFlag,
    };
  });

  // Track recurring problems across the 5 years (resolved vs unresolved)
  const resolvedRecurringProblems: FiveYearRecurringProblemItem[] = [];
  const unresolvedRecurringProblems: FiveYearRecurringProblemItem[] = [];

  OKDS_CRITERIA.filter((d) => !d.isSupportProfile).forEach((def) => {
    const timeline: Array<{ year: string; level: number | null; supportNeed: boolean }> = [];
    chronologicalYears.forEach((yr) => {
      const ev = evaluationsByYear[yr];
      const c = ev?.criteria?.[def.code];
      if (!c) return;
      timeline.push({
        year: yr,
        level: c.commissionLevel,
        supportNeed: c.supportNeeded === 'yes',
      });
    });

    const problemYears = timeline
      .filter((t) => (t.level !== null && t.level <= 1) || t.supportNeed)
      .map((t) => t.year);

    if (problemYears.length === 0) return;

    const latest = timeline[timeline.length - 1];
    const isResolved =
      Boolean(latest) &&
      latest.level !== null &&
      latest.level >= 3 &&
      !latest.supportNeed;

    const item: FiveYearRecurringProblemItem = {
      criterionCode: def.code,
      title: `${def.code} · ${def.title}`,
      yearsObserved: problemYears,
      latestStatus: isResolved ? 'resolved' : 'unresolved',
      trajectoryNote: isResolved
        ? `${problemYears.join(', ')} dönemlerindeki eksiklik son değerlendirmede Düzey ${latest.level} ile giderildi.`
        : `${problemYears.join(', ')} dönemlerinde tekrarlayan gelişim ihtiyacı sürüyor (son düzey: ${
            latest?.level ?? '—'
          }).`,
    };

    if (isResolved) {
      resolvedRecurringProblems.push(item);
    } else {
      unresolvedRecurringProblems.push(item);
    }
  });

  // Commission decisions timeline across the 5 years
  const commissionDecisions: FiveYearCommissionDecisionItem[] = [];
  academicYears.forEach((yr) => {
    const ev = evaluationsByYear[yr];
    if (!ev) return;
    if (Array.isArray(ev.workflowHistory) && ev.workflowHistory.length > 0) {
      ev.workflowHistory.slice(-4).forEach((h) => {
        commissionDecisions.push({
          academicYear: yr,
          date: h.timestamp ? h.timestamp.slice(0, 10) : '—',
          stageLabel: OKDS_WORKFLOW_STAGES[h.toStage]?.label || h.toStage,
          roleLabel: h.actorRoleLabel || 'Komisyon',
          criteriaVersionLabel: h.criteriaVersionLabel || ev.criteriaVersionLabel || 'v1.0',
          summary: clean(h.rationale || h.appealOrRevisionNote || 'Komisyon aşama kararı kaydedildi.'),
        });
      });
    } else {
      const stage = resolveWorkflowStage(ev);
      commissionDecisions.push({
        academicYear: yr,
        date: ev.updatedAt ? ev.updatedAt.slice(0, 10) : '—',
        stageLabel: OKDS_WORKFLOW_STAGES[stage].label,
        roleLabel: OKDS_WORKFLOW_STAGES[stage].responsibleRoleLabel,
        criteriaVersionLabel: ev.criteriaVersionLabel || 'v1.0',
        summary: clean(ev.commissionReasonedDecision || 'Değerlendirme kaydı işlendi.'),
      });
    }
  });

  // Post-support change summary
  const scoredChrono = [...yearlySnapshots]
    .reverse()
    .filter((s) => s.coreTotal !== null);
  let postSupportChangeSummary =
    'Henüz çok yıllı karşılaştırma için en az iki eğitim-öğretim yılı verisi oluşmadı.';
  if (scoredChrono.length >= 2) {
    const first = scoredChrono[0];
    const last = scoredChrono[scoredChrono.length - 1];
    const diff = round1((last.coreTotal ?? 0) - (first.coreTotal ?? 0));
    const sign = diff > 0 ? `+${diff}` : String(diff);
    postSupportChangeSummary = `${first.academicYear} (${first.coreTotal}/${first.coreMax}) → ${last.academicYear} (${last.coreTotal}/${last.coreMax}) döneminde toplam ${sign} puanlık değişim; ${resolvedRecurringProblems.length} tekrarlayan sorun giderildi, ${unresolvedRecurringProblems.length} sorun izlemede.`;
  } else if (manualDossier.providedSupports.length > 0) {
    const completedSup = manualDossier.providedSupports.filter(
      (s) => s.status === 'tamamlandi'
    ).length;
    postSupportChangeSummary = `${manualDossier.providedSupports.length} destek kaydından ${completedSup} adedi tamamlandı; son yıl değerlendirmesi ile izlenmektedir.`;
  }

  // Auto-synthesized Top 3 priorities for next year
  const autoPriorities: string[] = [];
  unresolvedRecurringProblems.slice(0, 3).forEach((p) => {
    const action = p.criterionCode ? CRITERION_RECOMMENDED_ACTIONS[p.criterionCode] : '';
    autoPriorities.push(
      action ? `${p.title}: ${action}` : `${p.title} alanında kalıcı iyileştirme planı`
    );
  });
  const latestSnap = yearlySnapshots[0];
  if (autoPriorities.length < 3 && latestSnap?.difficultyTotal !== null && latestSnap.difficultyTotal >= 30) {
    autoPriorities.push(
      `Güçlük Profili (${latestSnap.difficultyTotal}/${latestSnap.difficultyMax}): Yapısal koşullar için ilçe/il destek koordinasyonu`
    );
  }
  const latestRep = annualReportsByYear[academicYears[0]];
  if (latestRep?.improvementNeeds?.length) {
    latestRep.improvementNeeds.forEach((need) => {
      if (autoPriorities.length < 3 && need) {
        autoPriorities.push(clean(need));
      }
    });
  }
  while (autoPriorities.length < 3) {
    const fallbacks = [
      'A6 · Kurumsal hafıza ve Ağustos başına hazır yıllık okul raporunun eksiksiz tamamlanması',
      'B3 · Akademik gelişim takibi ve öğrenci öğrenme eksiklerine yönelik destekleme süreçlerinin güçlendirilmesi',
      'D1 · Zümre iş birliği ve iyi uygulamaların okul geneline yaygınlaştırılması',
    ];
    autoPriorities.push(fallbacks[autoPriorities.length]);
  }

  const effectiveTop3: [string, string, string] = [
    manualDossier.nextYearTop3Priorities[0] || autoPriorities[0],
    manualDossier.nextYearTop3Priorities[1] || autoPriorities[1],
    manualDossier.nextYearTop3Priorities[2] || autoPriorities[2],
  ];

  return {
    schoolId: school.id,
    schoolName: school.name || school.id,
    districtName: school.districtName || 'Merkez',
    provinceName: school.provinceName || 'İl MEM',
    schoolType: classifySchoolTypeCategory(school),
    academicYears,
    yearlySnapshots,
    resolvedRecurringProblems,
    unresolvedRecurringProblems,
    commissionDecisions: commissionDecisions.slice(0, 15),
    providedSupports: manualDossier.providedSupports.map((s) => ({
      ...s,
      description: clean(s.description),
      postSupportChange: clean(s.postSupportChange),
    })),
    postSupportChangeSummary,
    autoSynthesizedTop3Priorities: autoPriorities.slice(0, 3),
    nextYearTop3Priorities: effectiveTop3,
    institutionalMemoryNote: clean(manualDossier.institutionalMemoryNote),
    memoryPersistenceNotice:
      'Bu 5 yıllık ARİF Gelişim ve Destek Takip Dosyası doğrudan kurum kimliğine (schoolId) bağlıdır; okul müdürü veya yönetici değişse dahi tüm kurumsal hafıza, destek kayıtları ve karar geçmişi kesintisiz korunur.',
    updatedAt: manualDossier.updatedAt || yearlySnapshots[0]?.academicYear || '',
  };
};

/**
 * Loads full 5-Year ARİF Gelişim ve Destek Takip Dosyası from Firestore for a given school.
 */
export const loadSchoolFiveYearDossier = async (params: {
  school: { id: string; name?: string; districtName?: string; provinceName?: string; schoolLevel?: string; schoolType?: string };
  authorityIds: string[];
  currentAcademicYear: string;
  sanitizeText?: boolean;
}): Promise<SchoolFiveYearDossier> => {
  const { school, authorityIds, currentAcademicYear, sanitizeText = true } = params;
  const academicYears = getLastNAcademicYears(currentAcademicYear, 5);

  const [multiEvals, manualDossier, annualReportsList] = await Promise.all([
    fetchAuthorityOkdsEvaluationsMultiYear(authorityIds, academicYears),
    fetchSchoolFiveYearManualDossier(school.id),
    Promise.all(
      academicYears.map(async (yr) => {
        try {
          const rep = await fetchAnnualSchoolReportOnce(school.id, yr, {
            schoolName: school.name || school.id,
          });
          if (!rep) return null;
          const comp = computeAnnualReportCompletion(rep);
          const improvementNeeds: string[] = [];
          Object.values(rep.sections || {}).forEach((sec) => {
            const need = sec?.fields?.gelisimIhtiyaci?.value?.trim();
            if (need) improvementNeeds.push(sanitizeForUpperTier(need));
          });
          return {
            year: yr,
            summary: {
              schoolId: school.id,
              academicYear: yr,
              completionPercent: comp.percent,
              status: rep.status,
              goalCount: Array.isArray(rep.localGoals) ? rep.localGoals.length : 0,
              recurringProblems: [],
              strongPractices: [],
              improvementNeeds: improvementNeeds.slice(0, 5),
              updatedAt: rep.updatedAt || '',
            } as AnnualReportLightSummary,
          };
        } catch {
          return null;
        }
      })
    ),
  ]);

  const evaluationsByYear: Record<string, OkdsSchoolEvaluationDoc | undefined> = {};
  multiEvals
    .filter((item) => item.evaluation.schoolId === school.id)
    .forEach((item) => {
      evaluationsByYear[item.evaluation.academicYear] = item.evaluation;
    });

  const annualReportsByYear: Record<string, AnnualReportLightSummary | undefined> = {};
  annualReportsList.forEach((entry) => {
    if (entry) annualReportsByYear[entry.year] = entry.summary;
  });

  return synthesizeFiveYearDossier({
    school,
    academicYears,
    evaluationsByYear,
    annualReportsByYear,
    manualDossier,
    sanitizeText,
  });
};

// =========================================================================
// 9-SECTION STRATEGIC REPORT TO MINISTRY (PROVINCIAL MEM)
// =========================================================================

export const buildMinistry9SectionReportData = (params: {
  provinceName: string;
  authorityId: string;
  academicYear: string;
  districts: Array<{ id: string; name: string }>;
  schools: any[];
  evaluations: OkdsSchoolEvaluationDoc[];
  annualReportsMap?: Record<string, AnnualReportLightSummary>;
  goodPractices?: EgmGoodPracticeItem[];
}): Ministry9SectionReportData => {
  const {
    provinceName,
    authorityId,
    academicYear,
    districts,
    schools,
    evaluations,
    annualReportsMap = {},
    goodPractices = [],
  } = params;

  const districtRows = computeProvincialDistrictDisparities({
    districts,
    schools,
    evaluations,
    annualReportsMap,
  });
  const schoolTypeRows = computeSchoolTypeBreakdown({ schools, evaluations });
  const allCommonNeeds = aggregateCommonNeedsByCriterion(evaluations);
  const teacherInstructionNeeds = allCommonNeeds.filter((n) => n.isTeacherOrInstructionNeed);

  const cores: number[] = [];
  const diffs: number[] = [];
  let verifiedCount = 0;
  let regionalAuditedCount = 0;
  let awaitingProvincialVerification = 0;
  let revisionRequestedCount = 0;
  let contradictoryEvidenceCount = 0;
  let specialFlagCount = 0;
  let highDifficultySchoolCount = 0;

  const provincialEscalationItems: Ministry9SectionReportData['section6DifficultyProfileAndSupportPriorities']['provincialEscalationItems'] = [];

  evaluations.forEach((ev) => {
    const t = computeEvaluationTotals(ev.criteria, ev.weightsSnapshot);
    const stage = resolveWorkflowStage(ev);
    if (t.coreEvaluatedCount > 0) cores.push(t.coreTotal);
    if (t.supportEvaluatedCount > 0) {
      diffs.push(t.supportTotal);
      if (t.supportTotal >= 30) highDifficultySchoolCount += 1;
    }
    if (stage === 'district_approved') awaitingProvincialVerification += 1;
    if (stage === 'provincial_verified') verifiedCount += 1;
    if (stage === 'regional_audit') {
      verifiedCount += 1;
      regionalAuditedCount += 1;
    }
    if (stage === 'district_revision_requested') revisionRequestedCount += 1;

    Object.values(ev.criteria || {}).forEach((c) => {
      if (c.evidenceStatus === 'contradictory') contradictoryEvidenceCount += 1;
    });

    if (
      ev.criteria?.B7?.criticalSafetyDeficiency ||
      ev.criteria?.D4?.personalDataBreachFlag ||
      (ev.specialRecords || []).some((r) => r.status !== 'closed')
    ) {
      specialFlagCount += 1;
    }

    const strategy =
      ev.strategyOutputs ||
      generateThreeTierStrategyOutputs({ evaluation: ev, districtEvaluations: evaluations });
    strategy.provincialSupportRequests.forEach((item: OkdsStrategyActionItem) => {
      provincialEscalationItems.push({
        schoolName: ev.schoolName || ev.schoolId,
        districtName: ev.districtName || 'Merkez',
        problem: sanitizeForUpperTier(item.problem),
        evidence: sanitizeForUpperTier(item.evidence),
        resourceNeed: sanitizeForUpperTier(item.resourceNeed),
        responsible: sanitizeForUpperTier(item.responsible),
        monitoringDate: item.monitoringDate || '—',
      });
    });
  });

  const reportCompletedSchools = schools.filter((s) => {
    const r = annualReportsMap[s.id];
    return r && (r.status === 'approved' || r.status === 'archived' || r.completionPercent >= 70);
  }).length;

  const highestNeedDistricts = [...districtRows]
    .sort((a, b) => (b.supportRequiredCount + b.provincialEscalationCount) - (a.supportRequiredCount + a.provincialEscalationCount))
    .slice(0, 5);

  const gapObservations: string[] = [];
  const scoredDistricts = districtRows.filter((d) => d.avgCoreTotal !== null);
  if (scoredDistricts.length >= 2) {
    const maxD = scoredDistricts.reduce((a, b) => ((a.avgCoreTotal ?? 0) >= (b.avgCoreTotal ?? 0) ? a : b));
    const minD = scoredDistricts.reduce((a, b) => ((a.avgCoreTotal ?? 0) <= (b.avgCoreTotal ?? 0) ? a : b));
    gapObservations.push(
      `İlçeler arası kurumsal olgunluk aralığı: ${minD.districtName} (${minD.avgCoreTotal}/400) ile ${maxD.districtName} (${maxD.avgCoreTotal}/400) arasında ${round1((maxD.avgCoreTotal ?? 0) - (minD.avgCoreTotal ?? 0))} puan fark gözlemlenmiştir.`
    );
  }
  const highDiffDistrict = [...districtRows]
    .filter((d) => d.avgDifficultyScore !== null)
    .sort((a, b) => (b.avgDifficultyScore ?? 0) - (a.avgDifficultyScore ?? 0))[0];
  if (highDiffDistrict) {
    gapObservations.push(
      `En yüksek yapısal güçlük profili ortalaması ${highDiffDistrict.districtName} ilçesindedir (${highDiffDistrict.avgDifficultyScore}/60); destek önceliğinde bu ilçe öne alınmalıdır.`
    );
  }
  if (allCommonNeeds[0]) {
    gapObservations.push(
      `İl genelinde en yaygın ortak ihtiyaç alanı: ${allCommonNeeds[0].criterionCode} · ${allCommonNeeds[0].criterionTitle} (${allCommonNeeds[0].affectedSchoolCount} okul).`
    );
  }

  const auditFindings: string[] = [
    `İlçe onaylı ${awaitingProvincialVerification} okul İl Komisyonu doğrulama kuyruğundadır; ${verifiedCount} okul İl Komisyonunca doğrulanmıştır.`,
    contradictoryEvidenceCount > 0
      ? `Kanıt-beyan çelişkisi işaretlenen ${contradictoryEvidenceCount} kriter kaydı için ek doğrulama/yerinde inceleme önerilir.`
      : 'Değerlendirilen dosyalarda kanıt-beyan çelişkisi tespit edilmemiştir.',
    specialFlagCount > 0
      ? `B7 güvenlik veya D4 veri güvenliği özel kaydı bulunan ${specialFlagCount} okul acil eylem takibindedir.`
      : 'Açık kritik güvenlik veya KVKK ihlal kaydı bulunmamaktadır.',
  ];

  // Auto-generate Section 9 policy proposals
  const policyProposals: Ministry9SectionReportData['section9MinistryPolicyProposals'] = [];
  allCommonNeeds
    .filter((n) => n.escalationTier === 'provincial_escalation')
    .slice(0, 4)
    .forEach((n) => {
      policyProposals.push({
        priority: n.affectedSchoolCount >= 3 ? 'yuksek' : 'orta',
        topic: `${n.criterionCode} · ${n.criterionTitle} İyileştirme Programı`,
        evidenceBasis: `${n.affectedSchoolCount} okulda ortak ihtiyaç ve/veya yüksek güçlük profili bulgusu (ort. düzey: ${n.avgLevel ?? '—'})`,
        expectedOutcome: `İlgili okullarda 1 eğitim yılı içinde en az +1 düzey kurumsal iyileşme sağlanması`,
        resourceRequirement: n.recommendedAction,
        responsibleUnit: 'Bakanlık İlgili Genel Müdürlüğü & İl MEM Koordinasyonu',
      });
    });

  if (teacherInstructionNeeds.length > 0) {
    policyProposals.push({
      priority: 'yuksek',
      topic: 'İl Geneli Branş/Zümre Hizmet İçi Eğitim ve Öğretim Materyali Desteği',
      evidenceBasis: `${teacherInstructionNeeds.length} öğretim kriterinde ortak ihtiyaç (${teacherInstructionNeeds
        .slice(0, 3)
        .map((n) => n.criterionCode)
        .join(', ')})`,
      expectedOutcome: 'Zümre iş birliği ve öğrenme eksiklerinin giderilmesinde ölçülebilir ilerleme',
      resourceRequirement: 'Hizmet içi eğitim programı, dijital içerik ve rehber öğretmen desteği',
      responsibleUnit: 'Öğretmen Yetiştirme & İl MEM Ar-Ge Birimi',
    });
  }

  if (policyProposals.length === 0) {
    policyProposals.push({
      priority: 'izleme',
      topic: 'Kurumsal Hafıza ve ARİF-OKDS Kalibrasyon Sürekliliği',
      evidenceBasis: `${provinceName} genelinde ${evaluations.length}/${schools.length} okulun değerlendirme verisi incelendi`,
      expectedOutcome: 'Tüm ilçelerde değerlendirme tamamlanma oranının %100 seviyesine çıkarılması',
      resourceRequirement: 'İlçe komisyonlarına kalibrasyon rehberliği ve izleme desteği',
      responsibleUnit: 'İl MEM Eğitim Gelişim Merkezi',
    });
  }

  return {
    generatedAt: new Date().toISOString(),
    academicYear,
    provinceName,
    authorityId,
    kvkkComplianceNotice:
      'KVKK ve Gizlilik Sınırı: Bu stratejik rapor yalnızca toplulaştırılmış kurumsal göstergeler ve anonimleştirilmiş kanıt özetlerinden oluşur; öğrenci veya personel kişisel verisi içermez.',
    section1ProvinceOverview: {
      totalDistricts: districts.length,
      totalSchools: schools.length,
      evaluatedSchools: evaluations.length,
      verifiedSchools: verifiedCount,
      regionalAuditedSchools: regionalAuditedCount,
      reportCompletedSchools,
      avgCoreTotal: avgOrNull(cores),
      avgDifficultyScore: avgOrNull(diffs),
      nonRankingNotice:
        'ARİF-OKDS İlke Notu: Okullar tek bir toplam puanla sıralanmaz; A/B/C/D kurumsal alan puanları ile ayrı 60 puanlık Okulun Güçlük Profili birlikte yorumlanır.',
    },
    section2DistrictEvaluationStatus: districtRows,
    section3InterDistrictDisparities: {
      highestNeedDistricts,
      mostImprovedSummary: `${evaluations.length} okulun güncel değerlendirme verileri ilçe bazında karşılaştırılmıştır.`,
      gapObservations,
    },
    section4SchoolTypeAnalysis: schoolTypeRows,
    section5CommonTeacherInstructionNeeds: teacherInstructionNeeds,
    section6DifficultyProfileAndSupportPriorities: {
      highDifficultySchoolCount,
      avgDifficultyScore: avgOrNull(diffs),
      provincialEscalationItems: provincialEscalationItems.slice(0, 30),
    },
    section7GoodPracticesPool: goodPractices.map((gp) => ({
      ...gp,
      summary: sanitizeForUpperTier(gp.summary),
      measurableImpact: sanitizeForUpperTier(gp.measurableImpact),
    })),
    section8ProvincialVerificationAudit: {
      awaitingProvincialVerification,
      provinciallyVerifiedCount: verifiedCount,
      revisionRequestedCount,
      contradictoryEvidenceCount,
      specialFlagCount,
      auditFindings,
    },
    section9MinistryPolicyProposals: policyProposals,
  };
};

// =========================================================================
// MINISTRY & REGIONAL COORDINATOR AUDIT ENGINE (STRICT KVKK)
// =========================================================================

export const computeMinistryAuditSummary = (params: {
  academicYear: string;
  provinces: Array<{ id: string; name: string }>;
  selectedProvinceIds: string[];
  districts: Array<{ id: string; name: string; parentId?: string; parentIlId?: string }>;
  schools: any[];
  evaluationsWithSource: OkdsEvalWithSource[];
}): MinistryAuditSummary => {
  const {
    academicYear,
    provinces,
    selectedProvinceIds,
    districts,
    schools,
    evaluationsWithSource,
  } = params;

  const activeProvinceIds =
    selectedProvinceIds.length > 0
      ? new Set(selectedProvinceIds)
      : new Set(provinces.map((p) => p.id));

  const activeProvinces =
    provinces.length > 0
      ? provinces.filter((p) => activeProvinceIds.has(p.id))
      : [];

  const districtToProvince = new Map<string, string>();
  const districtNameById = new Map<string, string>();
  districts.forEach((d) => {
    const pid = d.parentId || d.parentIlId || '';
    if (pid) districtToProvince.set(d.id, pid);
    districtNameById.set(d.id, d.name);
  });

  const provinceNameById = new Map<string, string>();
  provinces.forEach((p) => provinceNameById.set(p.id, p.name));

  const resolveSchoolProvinceId = (s: any): string => {
    const direct = s.parentIlId || (provinceNameById.has(s.parentId) ? s.parentId : '');
    if (direct) return direct;
    const distId = s.districtId || s.parentIlceId || s.parentId || '';
    return districtToProvince.get(distId) || '__genel__';
  };

  const resolveSchoolDistrictName = (s: any): string => {
    const distId = s.districtId || s.parentIlceId || s.parentId || '';
    return districtNameById.get(distId) || s.districtName || 'Merkez';
  };

  const filteredSchools =
    activeProvinces.length > 0 && selectedProvinceIds.length > 0
      ? schools.filter((s) => activeProvinceIds.has(resolveSchoolProvinceId(s)))
      : schools;

  const filteredSchoolIds = new Set(filteredSchools.map((s) => s.id));
  const schoolById = new Map(filteredSchools.map((s) => [s.id, s]));

  const filteredEvalsWithSource = evaluationsWithSource.filter(
    (item) =>
      item.evaluation.academicYear === academicYear &&
      (filteredSchoolIds.size === 0 || filteredSchoolIds.has(item.evaluation.schoolId))
  );
  const filteredEvals = filteredEvalsWithSource.map((i) => i.evaluation);

  const areaAs: number[] = [];
  const areaBs: number[] = [];
  const areaCs: number[] = [];
  const areaDs: number[] = [];
  const cores: number[] = [];
  const diffs: number[] = [];

  let districtApprovedCount = 0;
  let provincialVerifiedCount = 0;
  let regionalAuditedCount = 0;
  let supportPrioritySchoolsCount = 0;

  const dataQualityIssues: MinistryDataQualityIssue[] = [];
  const verificationAuditQueue: MinistryAuditSummary['verificationAuditQueue'] = [];

  const versionsSeen = new Set(
    filteredEvals.map((e) => e.criteriaVersionId || 'v1.0').filter(Boolean)
  );

  filteredEvalsWithSource.forEach(({ evaluation: ev, sourceAuthorityId }) => {
    const sch = schoolById.get(ev.schoolId);
    const provId = sch ? resolveSchoolProvinceId(sch) : '__genel__';
    const provName = provinceNameById.get(provId) || 'Genel / Bağsız İl';
    const distName = sch ? resolveSchoolDistrictName(sch) : ev.districtName || 'Merkez';

    const t = computeEvaluationTotals(ev.criteria, ev.weightsSnapshot);
    const stage = resolveWorkflowStage(ev);

    if (t.coreEvaluatedCount > 0) {
      areaAs.push(t.areaA);
      areaBs.push(t.areaB);
      areaCs.push(t.areaC);
      areaDs.push(t.areaD);
      cores.push(t.coreTotal);
    }
    if (t.supportEvaluatedCount > 0) diffs.push(t.supportTotal);

    if (stage === 'district_approved') districtApprovedCount += 1;
    if (stage === 'provincial_verified') provincialVerifiedCount += 1;
    if (stage === 'regional_audit') regionalAuditedCount += 1;

    if (isSchoolSupportRequired(ev, t)) supportPrioritySchoolsCount += 1;

    // Data quality & standardization checks
    const controlIssues = evaluateMandatoryControls(ev);
    const unreviewedCount = controlIssues.filter((i) => i.code === 'unreviewed_evidence').length;
    const contraCount = controlIssues.filter((i) => i.code === 'evidence_contradiction').length;
    const rationaleCount = controlIssues.filter((i) => i.code === 'exceptional_score_rationale').length;
    const yoyCount = controlIssues.filter((i) => i.code === 'large_yoy_deviation').length;
    const hasSpecialFlag =
      Boolean(ev.criteria?.B7?.criticalSafetyDeficiency) ||
      Boolean(ev.criteria?.D4?.personalDataBreachFlag) ||
      (ev.specialRecords || []).some((r) => r.status !== 'closed');

    if (unreviewedCount > 0 && stage !== 'school_draft') {
      dataQualityIssues.push({
        id: `dq_unrev_${ev.id}`,
        provinceName: provName,
        districtName: distName,
        schoolId: ev.schoolId,
        schoolName: ev.schoolName || ev.schoolId,
        academicYear: ev.academicYear,
        severity: 'kritik',
        issueType: 'eksik_kanit_inceleme',
        summary: `${unreviewedCount} kriterde "Kanıtları İnceledim" onayı olmadan üst aşamaya geçilmiş veya eksik bırakılmış.`,
      });
    }
    if (contraCount > 0) {
      dataQualityIssues.push({
        id: `dq_contra_${ev.id}`,
        provinceName: provName,
        districtName: distName,
        schoolId: ev.schoolId,
        schoolName: ev.schoolName || ev.schoolId,
        academicYear: ev.academicYear,
        severity: 'kritik',
        issueType: 'celiskili_beyan',
        summary: `${contraCount} kriterde okul beyanı ile kanıtlar arasında çelişki veya eksik kanıtla yüksek puanlama tespit edildi.`,
      });
    }
    if (rationaleCount > 0) {
      dataQualityIssues.push({
        id: `dq_rat_${ev.id}`,
        provinceName: provName,
        districtName: distName,
        schoolId: ev.schoolId,
        schoolName: ev.schoolName || ev.schoolId,
        academicYear: ev.academicYear,
        severity: 'uyari',
        issueType: 'eksik_gerekce',
        summary: `${rationaleCount} istisnai puan (0 veya 4) için zorunlu yazılı komisyon gerekçesi eksik.`,
      });
    }
    if (yoyCount > 0) {
      dataQualityIssues.push({
        id: `dq_yoy_${ev.id}`,
        provinceName: provName,
        districtName: distName,
        schoolId: ev.schoolId,
        schoolName: ev.schoolName || ev.schoolId,
        academicYear: ev.academicYear,
        severity: 'uyari',
        issueType: 'yil_sapmasi',
        summary: `${yoyCount} kriterde bir önceki yıla göre 2+ düzey ani sapma kaydı inceleme bekliyor.`,
      });
    }
    if (hasSpecialFlag) {
      dataQualityIssues.push({
        id: `dq_flag_${ev.id}`,
        provinceName: provName,
        districtName: distName,
        schoolId: ev.schoolId,
        schoolName: ev.schoolName || ev.schoolId,
        academicYear: ev.academicYear,
        severity: 'kritik',
        issueType: 'guvenlik_veya_kvkk_kaydi',
        summary: 'B7 kritik güvenlik eksikliği veya D4 kişisel veri güvenliği özel olay kaydı açık durumda.',
      });
    }

    const latestHistory =
      Array.isArray(ev.workflowHistory) && ev.workflowHistory.length > 0
        ? ev.workflowHistory[ev.workflowHistory.length - 1]
        : null;

    verificationAuditQueue.push({
      schoolId: ev.schoolId,
      schoolName: ev.schoolName || ev.schoolId,
      districtName: distName,
      provinceName: provName,
      sourceAuthorityId,
      academicYear: ev.academicYear,
      workflowStage: stage,
      workflowStageLabel: OKDS_WORKFLOW_STAGES[stage].label,
      criteriaVersionLabel: ev.criteriaVersionLabel || 'v1.0',
      coreTotal: t.coreTotal,
      coreMax: t.coreMax,
      difficultyTotal: t.supportTotal,
      difficultyMax: t.supportMax,
      issueCount: controlIssues.length,
      hasSpecialFlag,
      sanitizedLatestRationale: sanitizeForUpperTier(
        latestHistory?.rationale || ev.commissionReasonedDecision || 'Gerekçe özeti kaydedilmedi.'
      ),
      evaluation: ev,
    });
  });

  if (versionsSeen.size > 1 && filteredEvals.length > 0) {
    dataQualityIssues.unshift({
      id: `dq_version_mismatch_${academicYear}`,
      provinceName: 'Ulusal / Bölgesel',
      districtName: 'Tüm İlçeler',
      schoolId: '',
      schoolName: 'Kriter Sürümü Kalibrasyon Uyarısı',
      academicYear,
      severity: 'uyari',
      issueType: 'surum_uyumsuzlugu',
      summary: `Aynı dönemde ${versionsSeen.size} farklı ARİF-OKDS kriter sürümü (${Array.from(
        versionsSeen
      ).join(', ')}) kullanılmış; farklı sürümlerdeki okullar doğrudan kıyaslanmamalıdır.`,
    });
  }

  // Province rows
  const provinceListForRows =
    activeProvinces.length > 0
      ? activeProvinces
      : [{ id: '__genel__', name: 'Genel / Bağsız Kurumlar' }];

  const provinceRows: MinistryProvinceOverviewRow[] = provinceListForRows.map((prov) => {
    const provDistricts = districts.filter(
      (d) => d.parentId === prov.id || d.parentIlId === prov.id
    );
    const provSchools =
      prov.id === '__genel__'
        ? filteredSchools
        : filteredSchools.filter((s) => resolveSchoolProvinceId(s) === prov.id);
    const provSchoolIds = new Set(provSchools.map((s) => s.id));
    const provEvals = filteredEvals.filter((e) => provSchoolIds.has(e.schoolId));

    const pA: number[] = [];
    const pB: number[] = [];
    const pC: number[] = [];
    const pD: number[] = [];
    const pCore: number[] = [];
    const pDiff: number[] = [];
    let pVer = 0;
    let pReg = 0;
    let pSup = 0;

    provEvals.forEach((ev) => {
      const t = computeEvaluationTotals(ev.criteria, ev.weightsSnapshot);
      const st = resolveWorkflowStage(ev);
      if (t.coreEvaluatedCount > 0) {
        pA.push(t.areaA);
        pB.push(t.areaB);
        pC.push(t.areaC);
        pD.push(t.areaD);
        pCore.push(t.coreTotal);
      }
      if (t.supportEvaluatedCount > 0) pDiff.push(t.supportTotal);
      if (st === 'provincial_verified') pVer += 1;
      if (st === 'regional_audit') {
        pVer += 1;
        pReg += 1;
      }
      if (isSchoolSupportRequired(ev, t)) {
        pSup += 1;
      }
    });

    const dqCount = dataQualityIssues.filter((i) => i.provinceName === prov.name).length;

    return {
      provinceId: prov.id,
      provinceName: prov.name,
      districtCount: provDistricts.length,
      schoolCount: provSchools.length,
      evaluatedCount: provEvals.length,
      provincialVerifiedCount: pVer,
      regionalAuditedCount: pReg,
      avgAreaA: avgOrNull(pA),
      avgAreaB: avgOrNull(pB),
      avgAreaC: avgOrNull(pC),
      avgAreaD: avgOrNull(pD),
      avgCoreTotal: avgOrNull(pCore),
      avgDifficultyScore: avgOrNull(pDiff),
      dataQualityIssueCount: dqCount,
      supportPriorityCount: pSup,
    };
  });

  // Sort audit queue: provincial_verified first, then district_approved, then regional_audit
  const stagePriority: Record<OkdsWorkflowStage, number> = {
    provincial_verified: 1,
    district_approved: 2,
    district_revision_requested: 3,
    regional_audit: 4,
    district_review: 5,
    school_approved: 6,
    school_draft: 7,
  };
  verificationAuditQueue.sort(
    (a, b) => stagePriority[a.workflowStage] - stagePriority[b.workflowStage]
  );

  return {
    academicYear,
    selectedProvinceCount: activeProvinces.length || 1,
    totalSchools: filteredSchools.length,
    evaluatedCount: filteredEvals.length,
    districtApprovedCount,
    provincialVerifiedCount,
    regionalAuditedCount,
    supportPrioritySchoolsCount,
    avgAreaA: avgOrNull(areaAs),
    avgAreaB: avgOrNull(areaBs),
    avgAreaC: avgOrNull(areaCs),
    avgAreaD: avgOrNull(areaDs),
    avgCoreTotal: avgOrNull(cores),
    avgDifficultyScore: avgOrNull(diffs),
    provinceRows,
    schoolTypeRows: computeSchoolTypeBreakdown({ schools: filteredSchools, evaluations: filteredEvals }),
    dataQualityIssues,
    verificationAuditQueue,
    supportPriorities: aggregateCommonNeedsByCriterion(filteredEvals),
  };
};

// Keep exported reference to OKDS_AREAS & SchoolRealMetrics cleanly used for UI consumers
export { OKDS_AREAS };
export type { SchoolRealMetrics };
