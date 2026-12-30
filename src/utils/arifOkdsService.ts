import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  Unsubscribe,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  buildDefaultWeightsMap,
  DEFAULT_OKDS_CRITERIA_VERSION,
  OKDS_10_STEP_VERIFICATION_FLOW,
  OKDS_AREAS,
  OKDS_CRITERIA,
  OKDS_DECISION_META,
  OKDS_EVIDENCE_STATUS_META,
  OKDS_LEVEL_RUBRIC,
  OKDS_WORKFLOW_ROLE_LABELS,
  OKDS_WORKFLOW_STAGES,
  OkdsCommissionDecision,
  OkdsControlIssue,
  OkdsCriteriaVersion,
  OkdsCriterionCode,
  OkdsCriterionEvaluation,
  OkdsDecisionHistoryEntry,
  OkdsEvaluationAuditEntry,
  OkdsLevel,
  OkdsSchoolEvaluationDoc,
  OkdsScoreTotals,
  OkdsSpecialRecord,
  OkdsStrategyActionItem,
  OkdsThreeTierStrategyOutput,
  OkdsWorkflowHistoryEntry,
  OkdsWorkflowRole,
  OkdsWorkflowStage,
} from '../data/arifOkdsCriteria';
import { SchoolRealMetrics } from '../services/regionalAnalyticsService';
import {
  computeAnnualReportCompletion,
  fetchAnnualSchoolReportOnce,
  getPreviousAcademicYear,
  getSystemCollectionName,
  sanitizeAcademicYearKey,
} from './okulGelisimService';

export const OKDS_VERSIONS_DOC_ID = 'arif_okds_criteria_versions';

export const getOkdsEvaluationsCollectionName = (authorityId: string): string => {
  const clean = String(authorityId || 'default').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `okds_evaluations_${clean}`;
};

export const getOkdsEvaluationDocId = (schoolId: string, academicYear: string): string => {
  const cleanSchool = String(schoolId || 'school').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${cleanSchool}__${sanitizeAcademicYearKey(academicYear)}`;
};

/**
 * Exact ARİF-OKDS scoring formula:
 * Kriter Puanı = (Düzey / 4) × Azami Puan
 */
export const calculateCriterionScore = (
  level: OkdsLevel | null | undefined,
  maxPoints: number
): number | null => {
  if (level === null || level === undefined) return null;
  if (!Number.isFinite(level) || level < 0 || level > 4) return null;
  const safeMax = Number.isFinite(maxPoints) && maxPoints > 0 ? maxPoints : 0;
  return Math.round(((level / 4) * safeMax) * 100) / 100;
};

/**
 * Computes area and grand totals while strictly separating
 * 400-point Core Evaluation (A + B + C + D) from 60-point School Difficulty Support Profile (E).
 */
export const computeEvaluationTotals = (
  criteria: Record<OkdsCriterionCode, OkdsCriterionEvaluation>,
  weights: Record<OkdsCriterionCode, number>
): OkdsScoreTotals => {
  let areaA = 0;
  let areaAMax = 0;
  let areaB = 0;
  let areaBMax = 0;
  let areaC = 0;
  let areaCMax = 0;
  let areaD = 0;
  let areaDMax = 0;
  let coreEvaluatedCount = 0;
  let coreTotalCount = 0;

  let supportTotal = 0;
  let supportMax = 0;
  let supportEvaluatedCount = 0;
  let supportTotalCount = 0;

  OKDS_CRITERIA.forEach((def) => {
    const maxPts =
      typeof weights?.[def.code] === 'number' && Number.isFinite(weights[def.code])
        ? weights[def.code]
        : def.defaultMaxPoints;
    const entry = criteria?.[def.code];
    const score = calculateCriterionScore(entry?.commissionLevel ?? null, maxPts);

    if (def.isSupportProfile) {
      supportMax += maxPts;
      supportTotalCount += 1;
      if (score !== null) {
        supportTotal += score;
        supportEvaluatedCount += 1;
      }
      return;
    }

    coreTotalCount += 1;
    if (score !== null) coreEvaluatedCount += 1;
    const val = score ?? 0;

    if (def.area === 'A') {
      areaA += val;
      areaAMax += maxPts;
    } else if (def.area === 'B') {
      areaB += val;
      areaBMax += maxPts;
    } else if (def.area === 'C') {
      areaC += val;
      areaCMax += maxPts;
    } else if (def.area === 'D') {
      areaD += val;
      areaDMax += maxPts;
    }
  });

  const round2 = (n: number) => Math.round(n * 100) / 100;
  const coreTotal = round2(areaA + areaB + areaC + areaD);
  const coreMax = round2(areaAMax + areaBMax + areaCMax + areaDMax);

  return {
    areaA: round2(areaA),
    areaAMax: round2(areaAMax),
    areaB: round2(areaB),
    areaBMax: round2(areaBMax),
    areaC: round2(areaC),
    areaCMax: round2(areaCMax),
    areaD: round2(areaD),
    areaDMax: round2(areaDMax),
    coreTotal,
    coreMax,
    coreEvaluatedCount,
    coreTotalCount,
    supportTotal: round2(supportTotal),
    supportMax: round2(supportMax),
    supportEvaluatedCount,
    supportTotalCount,
  };
};

/**
 * Evaluates all 7 Mandatory Controls and special B7/D4 safety/privacy triggers.
 */
export const evaluateMandatoryControls = (
  evaluation: OkdsSchoolEvaluationDoc
): OkdsControlIssue[] => {
  const issues: OkdsControlIssue[] = [];

  OKDS_CRITERIA.forEach((def) => {
    const c = evaluation.criteria?.[def.code];
    if (!c) return;

    // Control 1a: Missing level blocks finalization
    if (c.commissionLevel === null || c.commissionLevel === undefined) {
      issues.push({
        id: `c1_missing_${def.code}`,
        controlNumber: 1,
        severity: 'blocking',
        criterionCode: def.code,
        code: 'missing_level',
        message: `${def.code} (${def.title}): Komisyon 0–4 düzeyi henüz seçilmedi.`,
      });
    }

    // Control 1b: Evidence must be reviewed before finalization
    if (!c.evidenceReviewed) {
      issues.push({
        id: `c1_unreviewed_${def.code}`,
        controlNumber: 1,
        severity: 'blocking',
        criterionCode: def.code,
        code: 'unreviewed_evidence',
        message: `${def.code} (${def.title}): Kanıtlar incelenmeden kesinleştirme yapılamaz ("Kanıtları İnceledim" onayı eksik).`,
      });
    }

    // Control 2: Evidence-Statement contradiction warning
    if (c.evidenceStatus === 'contradictory') {
      issues.push({
        id: `c2_contra_${def.code}`,
        controlNumber: 2,
        severity: 'warning',
        criterionCode: def.code,
        code: 'evidence_contradiction',
        message: `${def.code} (${def.title}): Okul beyanı ile kanıtlar arasında çelişki işaretlendi; yerinde inceleme veya açıklama talep edilmelidir.`,
      });
    } else if (
      c.evidenceStatus === 'missing' &&
      c.commissionLevel !== null &&
      c.commissionLevel >= 3
    ) {
      issues.push({
        id: `c2_missing_high_${def.code}`,
        controlNumber: 2,
        severity: 'warning',
        criterionCode: def.code,
        code: 'evidence_contradiction',
        message: `${def.code} (${def.title}): Kanıt durumu "Eksik" iken ${c.commissionLevel} düzeyi verilmiş — kanıt-puan tutarlılığını kontrol edin.`,
      });
    }

    // Control 3: Exceptional score (0 or 4) requires written commission rationale
    if (
      (c.commissionLevel === 0 || c.commissionLevel === 4) &&
      c.commissionRationale.trim().length < 15
    ) {
      issues.push({
        id: `c3_exceptional_${def.code}`,
        controlNumber: 3,
        severity: 'blocking',
        criterionCode: def.code,
        code: 'exceptional_score_rationale',
        message: `${def.code} (${def.title}): İstisnai düzey (${c.commissionLevel}) için en az 15 karakterlik komisyon gerekçesi zorunludur.`,
      });
    }

    // Control 4: Large Year-over-Year deviation (|delta| >= 2 levels) flagged for review
    if (
      c.commissionLevel !== null &&
      c.previousYearLevel !== null &&
      Math.abs(c.commissionLevel - c.previousYearLevel) >= 2
    ) {
      const diff = c.commissionLevel - c.previousYearLevel;
      const sign = diff > 0 ? `+${diff}` : String(diff);
      const isReviewMarked = c.decision === 'review' || c.commissionRationale.trim().length >= 15;
      issues.push({
        id: `c4_yoy_${def.code}`,
        controlNumber: 4,
        severity: isReviewMarked ? 'warning' : 'blocking',
        criterionCode: def.code,
        code: 'large_yoy_deviation',
        message: `${def.code} (${def.title}): Önceki yıla göre büyük sapma (${c.previousYearLevel} → ${c.commissionLevel}, ${sign} düzey). İnceleme kararı veya açıklayıcı gerekçe gereklidir.`,
      });
    }

    // Special B7 rule: Critical safety deficiency cannot be compensated by points -> opens Acil Düzeltici Faaliyet Kaydı
    if (def.code === 'B7' && c.criticalSafetyDeficiency) {
      const hasSafetyRecord = (evaluation.specialRecords || []).some(
        (r) => r.type === 'safety_corrective_action' && r.criterionCode === 'B7'
      );
      if (!hasSafetyRecord) {
        issues.push({
          id: 'special_b7_missing_record',
          controlNumber: 2,
          severity: 'blocking',
          criterionCode: 'B7',
          code: 'safety_corrective_action_required',
          message:
            'B7: Kritik güvenlik eksikliği işaretlendi ancak henüz "Acil Düzeltici Faaliyet Kaydı" oluşturulmadı.',
        });
      }
    }

    // Special D4 rule: Personal data breach -> opens Güvenlik Olayı Kaydı
    if (def.code === 'D4' && c.personalDataBreachFlag) {
      const hasSecurityRecord = (evaluation.specialRecords || []).some(
        (r) => r.type === 'data_security_incident' && r.criterionCode === 'D4'
      );
      if (!hasSecurityRecord) {
        issues.push({
          id: 'special_d4_missing_record',
          controlNumber: 2,
          severity: 'blocking',
          criterionCode: 'D4',
          code: 'data_security_incident_required',
          message:
            'D4: Kişisel veri ihlali işaretlendi ancak henüz ayrı "Güvenlik Olayı Kaydı" oluşturulmadı.',
        });
      }
    }
  });

  return issues;
};

/**
 * Control #5 & Calibration Guard:
 * Checks whether a list of evaluations share the same criteria version.
 * Different criteria versions MUST NOT be directly ranked together.
 */
export const checkCrossVersionComparability = (
  evaluations: OkdsSchoolEvaluationDoc[]
): {
  comparable: boolean;
  versionIds: string[];
  versionLabels: string[];
  warning: string | null;
} => {
  const map = new Map<string, string>();
  evaluations.forEach((ev) => {
    map.set(ev.criteriaVersionId, ev.criteriaVersionLabel || ev.criteriaVersionId);
  });
  const versionIds = Array.from(map.keys());
  const versionLabels = Array.from(map.values());
  if (versionIds.length <= 1) {
    return { comparable: true, versionIds, versionLabels, warning: null };
  }
  return {
    comparable: false,
    versionIds,
    versionLabels,
    warning: `Listede ${versionIds.length} farklı kriter sürümü (${versionLabels.join(', ')}) bulunmaktadır. Sürüm bütünlüğü kuralı gereği farklı sürümler doğrudan sıralanmaz; sonuçlar sürüm bazında ayrı gruplanır.`,
  };
};

/**
 * Control #6: Preserves prior criterion decision in immutable history when revised/appealed.
 */
export const applyCriterionRevisionWithHistory = (params: {
  existing: OkdsCriterionEvaluation;
  nextLevel: OkdsLevel | null;
  nextDecision: OkdsCommissionDecision;
  nextRationale: string;
  maxPoints: number;
  actorName: string;
  changeType: OkdsDecisionHistoryEntry['changeType'];
  changeReason: string;
}): OkdsCriterionEvaluation => {
  const {
    existing,
    nextLevel,
    nextDecision,
    nextRationale,
    maxPoints,
    actorName,
    changeType,
    changeReason,
  } = params;

  const hasMeaningfulChange =
    existing.commissionLevel !== nextLevel ||
    existing.decision !== nextDecision ||
    existing.commissionRationale.trim() !== nextRationale.trim();

  const nextHistory = [...(existing.history || [])];
  if (hasMeaningfulChange && existing.commissionLevel !== null) {
    nextHistory.push({
      id: `hist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      changedAt: new Date().toISOString(),
      changedBy: actorName || 'Komisyon',
      changeType,
      previousLevel: existing.commissionLevel,
      previousScore: existing.computedScore,
      previousDecision: existing.decision,
      previousRationale: existing.commissionRationale,
      newLevel: nextLevel,
      newDecision: nextDecision,
      reason: changeReason.trim() || 'Komisyon kararı güncellendi',
    });
  }

  return {
    ...existing,
    commissionLevel: nextLevel,
    computedScore: calculateCriterionScore(nextLevel, maxPoints),
    decision: nextDecision,
    commissionRationale: nextRationale,
    history: nextHistory,
  };
};

/**
 * Opens an appeal/revision on a finalized evaluation WITHOUT deleting the previous decision.
 */
export const openAppealOnEvaluation = (
  evaluation: OkdsSchoolEvaluationDoc,
  actorName: string,
  appealNote: string
): OkdsSchoolEvaluationDoc => {
  const now = new Date().toISOString();
  const auditEntry: OkdsEvaluationAuditEntry = {
    id: `aud_${Date.now()}`,
    timestamp: now,
    actor: actorName || 'Komisyon',
    actionType: 'appeal_opened',
    note: appealNote.trim() || 'İtiraz / düzeltme süreci başlatıldı (önceki karar arşivi korundu).',
    previousCoreTotal: evaluation.totals.coreTotal,
    previousSupportTotal: evaluation.totals.supportTotal,
    previousStatus: evaluation.status,
  };

  return {
    ...evaluation,
    status: 'appealed',
    appealAndRevisionHistory: [...(evaluation.appealAndRevisionHistory || []), auditEntry],
    updatedAt: now,
    updatedBy: actorName || 'Komisyon',
  };
};

/**
 * Ensures automatic incident / corrective action record exists when B7 safety or D4 privacy flag is toggled on.
 */
export const syncSpecialRecordsForFlags = (
  evaluation: OkdsSchoolEvaluationDoc,
  actorName: string
): OkdsSpecialRecord[] => {
  const records = [...(evaluation.specialRecords || [])];
  const now = new Date().toISOString();

  const b7 = evaluation.criteria?.B7;
  if (b7?.criticalSafetyDeficiency) {
    const exists = records.some(
      (r) => r.type === 'safety_corrective_action' && r.criterionCode === 'B7'
    );
    if (!exists) {
      records.unshift({
        id: `sr_b7_${Date.now()}`,
        type: 'safety_corrective_action',
        criterionCode: 'B7',
        title: `B7 Acil Düzeltici Faaliyet Kaydı — ${evaluation.schoolName}`,
        description:
          b7.commissionRationale.trim() ||
          'B7 kriterinde kritik güvenlik eksikliği tespit edildi. Puanla telafi edilemez; ivedilikle giderilmesi zorunludur.',
        status: 'open',
        createdAt: now,
        createdBy: actorName || 'Komisyon',
      });
    }
  }

  const d4 = evaluation.criteria?.D4;
  if (d4?.personalDataBreachFlag) {
    const exists = records.some(
      (r) => r.type === 'data_security_incident' && r.criterionCode === 'D4'
    );
    if (!exists) {
      records.unshift({
        id: `sr_d4_${Date.now()}`,
        type: 'data_security_incident',
        criterionCode: 'D4',
        title: `D4 Kişisel Veri Güvenliği Olayı Kaydı — ${evaluation.schoolName}`,
        description:
          d4.commissionRationale.trim() ||
          'D4 kriterinde kişisel veri güvenliği ihlali tespit edildi. Ayrı güvenlik olayı süreci başlatıldı.',
        status: 'open',
        createdAt: now,
        createdBy: actorName || 'Komisyon',
      });
    }
  }

  return records;
};

/**
 * Automatically extracts objective ARİF/ALİM/PUSULA/RAHLE & Okul Gelişim evidence text per criterion.
 */
export const buildAutoArifDataForCriteria = (params: {
  metrics?: SchoolRealMetrics | null;
  annualReportCompletionPct?: number | null;
  annualReportStatus?: string | null;
  annualReportGoalCount?: number | null;
  workProgramTotal?: number | null;
  workProgramCompleted?: number | null;
  strategicPlanCount?: number | null;
}): Record<OkdsCriterionCode, string> => {
  const {
    metrics,
    annualReportCompletionPct,
    annualReportStatus,
    annualReportGoalCount,
    workProgramTotal,
    workProgramCompleted,
    strategicPlanCount,
  } = params;

  const out = {} as Record<OkdsCriterionCode, string>;
  const hasMetrics = Boolean(metrics);

  const reportLine =
    typeof annualReportCompletionPct === 'number'
      ? `Yıllık Okul Raporu doluluğu %${annualReportCompletionPct} (${annualReportStatus || 'taslak'}), ${annualReportGoalCount ?? 0} yerel hedef.`
      : 'Yıllık Okul Raporu kaydı henüz bulunmuyor.';
  const workLine =
    typeof workProgramTotal === 'number' && workProgramTotal > 0
      ? `Yıllık Çalışma Programı: ${workProgramCompleted ?? 0}/${workProgramTotal} görev tamamlandı.`
      : 'Yıllık Çalışma Programı kaydı henüz girilmemiş.';
  const stratLine =
    typeof strategicPlanCount === 'number' && strategicPlanCount > 0
      ? `${strategicPlanCount} stratejik eylem planı tanımlı.`
      : 'Stratejik eylem planı kaydı bulunmuyor.';

  out.A1 = `${workLine} ${stratLine} Yerel hedef sayısı: ${annualReportGoalCount ?? 0}.`;
  out.A2 = hasMetrics
    ? `${metrics!.teacherCount} öğretmen, ${metrics!.classCount} şube · ${workLine}`
    : workLine;
  out.A3 = hasMetrics
    ? `ARİF veri bütünlüğü: %${metrics!.dataCompletenessRate} (${metrics!.activeDataModuleCount} aktif veri modülü). Son giriş: ${metrics!.lastDataEntryAt ? metrics!.lastDataEntryAt.slice(0, 10) : 'Kayıt yok'}.`
    : 'Canlı veri modülü özeti bekleniyor.';
  out.A4 = hasMetrics
    ? `${metrics!.studentCount} öğrenci, ${metrics!.teacherCount} öğretmen (${metrics!.teacherCount > 0 ? Math.round((metrics!.studentCount / metrics!.teacherCount) * 10) / 10 : '—'} öğrenci/öğretmen).`
    : 'Kaynak göstergeleri bekleniyor.';
  out.A5 = hasMetrics
    ? `ARİF portfolyo: ${metrics!.arif.portfolioCount} kayıt, ödev takibi: %${metrics!.arif.homeworkRate} (${metrics!.arif.homeworkTotalRecords} kayıt).`
    : 'Veli ve paydaş verisi bekleniyor.';
  out.A6 = reportLine;
  out.A7 = `${stratLine} ${reportLine}`;

  out.B1 = hasMetrics
    ? `${metrics!.classCount} aktif şube, ortalama ${metrics!.classCount > 0 ? Math.round(metrics!.studentCount / metrics!.classCount) : '—'} öğrenci/şube.`
    : 'Fiziksel sınıf bilgisi bekleniyor.';
  out.B2 = hasMetrics
    ? `Ortak yazılı sınav: ${metrics!.writtenExams.examCount} sınav, ${metrics!.writtenExams.totalStudentEntries} öğrenci notu, geçme oranı %${metrics!.writtenExams.passRate}.`
    : 'Öğretim planı uygulama verisi bekleniyor.';
  out.B3 = hasMetrics
    ? `PUSULA takip: ${metrics!.pusula.studentsWithExamCount} öğrenci deneme kaydı (${metrics!.pusula.lgsExamCount} LGS denemesi), ${metrics!.pusula.coachedStudentCount} koçluk, ${metrics!.pusula.weeklyPlanCount} haftalık plan. (Ham ortalama değil gelişim takibi esastır.)`
    : 'Akademik gelişim izleme verisi bekleniyor.';
  out.B4 = hasMetrics
    ? `Tespit edilen kazanım eksiği: ${metrics!.writtenExams.outcomeGaps.length} başlık, yazılı geri bildirim çalışma oranı %${metrics!.writtenExams.studiedFeedbackRate}, ALİM M.I.T: ${metrics!.alim.mitMathCount} çalışma, ödev tamamlama %${metrics!.arif.homeworkRate}.`
    : 'Öğrenme desteği verisi bekleniyor.';
  out.B5 = hasMetrics
    ? `ALİM Hızlı Okuma: ${metrics!.alim.hizliOkumaStudentCount} öğrenci (ort. ${metrics!.alim.hizliOkumaAvgWpm} K/dk), Makale: ${metrics!.alim.makaleSubmissionCount} gönderim, Edebiyat: ${metrics!.alim.edebiyatActiveStudents} aktif öğrenci.`
    : 'Okuma kültürü verisi bekleniyor.';
  out.B6 = hasMetrics
    ? `BEP: ${metrics!.alim.bepStudentCount} öğrenci (%${metrics!.alim.bepCompletionRate} hedef tamamlama), ARİF Değerler: ${metrics!.arif.erdemActivityCount} etkinlik (ort. ${metrics!.arif.erdemAvgScore}/5).`
    : 'Rehberlik ve BEP verisi bekleniyor.';
  out.B7 = 'İSG, acil durum tatbikatı ve fiziki güvenlik kanıtları komisyon tarafından yerinde/belgeyle doğrulanmalıdır.';

  out.C1 = hasMetrics
    ? `ARİF sosyal kulüp: ${metrics!.arif.socialClubCount} kulüp, okul türü: ${metrics!.schoolLevelLabel}.`
    : 'Sosyal kulüp verisi bekleniyor.';
  out.C2 = hasMetrics
    ? `Edebiyat/Sanat vitrini: ${metrics!.alim.edebiyatShowcaseCount} çalışma, portfolyo yetenek takibi: ${metrics!.arif.portfolioCount} kayıt.`
    : 'Sanatsal faaliyet verisi bekleniyor.';
  out.C3 = 'Sportif faaliyet ve okul sporları katılım belgeleri okul beyanı ve kanıt eklerinden incelenmelidir.';
  out.C4 = hasMetrics
    ? `Öğrenci fikir/katılım kayıtları: ${metrics!.arif.ideaCount} öneri, öğretmen etkinlik kaydı: ${metrics!.arif.teacherPerfActivityCount}.`
    : 'Proje ve öğrenci katılımı verisi bekleniyor.';

  out.D1 = hasMetrics
    ? `Aktif modüller: ${metrics!.activeProjects.map((m) => m.toUpperCase()).join(', ') || '—'} · Veri doluluğu %${metrics!.dataCompletenessRate} · Son veri girişi: ${metrics!.daysSinceLastEntry !== null ? `${metrics!.daysSinceLastEntry} gün önce` : 'Kayıt yok'}.`
    : 'Dijital kayıt düzeni verisi bekleniyor.';
  out.D2 = hasMetrics
    ? `ALİM Kelimelik: ${metrics!.alim.kelimelikActiveStudents} öğrenci, Makale/Edebiyat/M.I.T dijital etkinlikleri aktif.`
    : 'Eğitimde teknoloji kullanımı verisi bekleniyor.';
  out.D3 = 'İnternet, etkileşimli tahta ve donanım sürekliliği okul beyanı ve bakım kayıtlarından doğrulanır.';
  out.D4 = 'KVKK, rol tabanlı erişim ve dijital güvenlik uyumu incelenir; ihlal varsa ayrı Güvenlik Olayı Kaydı açılır.';

  out.E1 = hasMetrics
    ? `Kayıtlı öğretmen sayısı: ${metrics!.teacherCount}. Kadro sürekliliği ve norm açığı komisyonca okul beyanıyla değerlendirilir.`
    : 'Personel sürekliliği bilgisi okul beyanından incelenir.';
  out.E2 = hasMetrics
    ? `${metrics!.classCount} şube / ${metrics!.studentCount} öğrenci (ort. ${metrics!.classCount > 0 ? Math.round(metrics!.studentCount / metrics!.classCount) : '—'} öğrenci/şube).`
    : 'Fiziksel kapasite bilgisi okul beyanından incelenir.';
  out.E3 = 'Taşımalı eğitim, kırsal ulaşım ve ev erişim koşulları destek profili olarak ayrı değerlendirilir.';
  out.E4 = 'Sosyoekonomik ve çevresel güçlükler destek profili olarak ayrı değerlendirilir (400 puana eklenmez).';

  return out;
};

export const createEmptyOkdsEvaluation = (params: {
  schoolId: string;
  schoolName: string;
  districtId: string;
  districtName: string;
  academicYear: string;
  version: OkdsCriteriaVersion;
  autoArifMap?: Partial<Record<OkdsCriterionCode, string>>;
  previousEvaluation?: OkdsSchoolEvaluationDoc | null;
  actorName?: string;
}): OkdsSchoolEvaluationDoc => {
  const {
    schoolId,
    schoolName,
    districtId,
    districtName,
    academicYear,
    version,
    autoArifMap,
    previousEvaluation,
    actorName,
  } = params;

  const weightsSnapshot = { ...buildDefaultWeightsMap(), ...(version.weights || {}) };
  const criteria = {} as Record<OkdsCriterionCode, OkdsCriterionEvaluation>;

  OKDS_CRITERIA.forEach((def) => {
    const prevCrit = previousEvaluation?.criteria?.[def.code];
    criteria[def.code] = {
      criterionCode: def.code,
      schoolStatement: '',
      autoArifDataSummary: autoArifMap?.[def.code] || '',
      evidenceDocs: [],
      evidenceReviewed: false,
      previousYearLevel: prevCrit?.commissionLevel ?? null,
      previousYearScore: prevCrit?.computedScore ?? null,
      commissionLevel: null,
      computedScore: null,
      evidenceStatus: 'missing',
      commissionRationale: '',
      developmentNeed: '',
      recommendedAction: '',
      supportNeeded: 'no',
      decision: 'review',
      ...(def.code === 'B7' ? { criticalSafetyDeficiency: false } : {}),
      ...(def.code === 'D4' ? { personalDataBreachFlag: false } : {}),
      aiSuggestion: null,
      history: [],
    };
  });

  const now = new Date().toISOString();
  return {
    id: getOkdsEvaluationDocId(schoolId, academicYear),
    schoolId,
    schoolName,
    districtId,
    districtName,
    academicYear,
    criteriaVersionId: version.versionId,
    criteriaVersionLabel: version.versionLabel,
    weightsSnapshot,
    status: 'draft',
    workflowStage: 'school_draft',
    workflowHistory: [
      {
        id: `wf_init_${Date.now()}`,
        timestamp: now,
        fromStage: 'school_draft',
        toStage: 'school_draft',
        stepNumber: 1,
        actorName: actorName || 'Okul Yönetimi',
        actorRole: 'okul_yonetimi',
        actorRoleLabel: OKDS_WORKFLOW_ROLE_LABELS.okul_yonetimi,
        criteriaVersionId: version.versionId,
        criteriaVersionLabel: version.versionLabel,
        reviewedCriteriaCount: 0,
        totalCriteriaCount: OKDS_CRITERIA.length,
        reviewedEvidenceDocCount: 0,
        rationale: 'ARİF-OKDS değerlendirme dosyası başlatıldı.',
        coreTotalSnapshot: 0,
        supportTotalSnapshot: 0,
      },
    ],
    commissionMembers: actorName || '',
    commissionReasonedDecision: '',
    strategyOutputs: null,
    criteria,
    specialRecords: [],
    appealAndRevisionHistory: [],
    totals: computeEvaluationTotals(criteria, weightsSnapshot),
    updatedAt: now,
    updatedBy: actorName || 'Komisyon',
  };
};

/**
 * Validates and builds a new immutable calibrated criteria version.
 * Old versions remain untouched so historical scores stay intact.
 */
export const createCalibratedCriteriaVersion = (params: {
  existingVersions: OkdsCriteriaVersion[];
  versionLabel: string;
  changeSummary: string;
  weights: Record<OkdsCriterionCode, number>;
  actorName: string;
}): { version: OkdsCriteriaVersion; error?: string } => {
  const { existingVersions, versionLabel, changeSummary, weights, actorName } = params;
  const label = versionLabel.trim();
  if (!label) {
    return {
      version: DEFAULT_OKDS_CRITERIA_VERSION,
      error: 'Sürüm etiketi boş bırakılamaz (örn: v1.1 — 2026-2027 Kalibrasyonu).',
    };
  }

  let coreMaxTotal = 0;
  let supportMaxTotal = 0;
  const cleanWeights = {} as Record<OkdsCriterionCode, number>;

  for (const def of OKDS_CRITERIA) {
    const raw = Number(weights[def.code]);
    if (!Number.isFinite(raw) || raw < 1 || raw > 100) {
      return {
        version: DEFAULT_OKDS_CRITERIA_VERSION,
        error: `${def.code} kriter ağırlığı 1 ile 100 arasında geçerli bir sayı olmalıdır.`,
      };
    }
    const rounded = Math.round(raw * 10) / 10;
    cleanWeights[def.code] = rounded;
    if (def.isSupportProfile) supportMaxTotal += rounded;
    else coreMaxTotal += rounded;
  }

  coreMaxTotal = Math.round(coreMaxTotal * 10) / 10;
  supportMaxTotal = Math.round(supportMaxTotal * 10) / 10;

  if (Math.abs(coreMaxTotal - 400) > 0.01) {
    return {
      version: DEFAULT_OKDS_CRITERIA_VERSION,
      error: `4 Ana Alan (A+B+C+D) ağırlık toplamı tam 400 puan olmalıdır (mevcut toplam: ${coreMaxTotal}).`,
    };
  }
  if (Math.abs(supportMaxTotal - 60) > 0.01) {
    return {
      version: DEFAULT_OKDS_CRITERIA_VERSION,
      error: `E. Okulun Güçlük Koşulları (Destek Profili) toplamı tam 60 puan olmalıdır (mevcut toplam: ${supportMaxTotal}).`,
    };
  }

  const nextNum = existingVersions.length + 1;
  return {
    version: {
      versionId: `okds_v${nextNum}_${Date.now()}`,
      versionLabel: label,
      createdAt: new Date().toISOString(),
      createdBy: actorName || 'Yetkili Yönetici',
      changeSummary: changeSummary.trim() || 'Ağırlık kalibrasyonu güncellendi',
      weights: cleanWeights,
      coreMaxTotal,
      supportMaxTotal,
      isActive: true,
    },
  };
};

// ---------------- Firestore Layer ----------------

export const subscribeOkdsVersions = (
  authorityId: string,
  onData: (versions: OkdsCriteriaVersion[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe => {
  const colName = getSystemCollectionName(authorityId);
  const ref = doc(db, colName, OKDS_VERSIONS_DOC_ID);
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        const d = snap.data() as { versions?: OkdsCriteriaVersion[] };
        const list =
          Array.isArray(d.versions) && d.versions.length > 0
            ? d.versions
            : [DEFAULT_OKDS_CRITERIA_VERSION];
        onData(list);
      } else {
        onData([DEFAULT_OKDS_CRITERIA_VERSION]);
      }
    },
    (err) => {
      console.error('subscribeOkdsVersions error:', err);
      onError?.(err);
    }
  );
};

export const saveOkdsVersionsList = async (
  authorityId: string,
  versions: OkdsCriteriaVersion[],
  actorName: string
): Promise<void> => {
  const colName = getSystemCollectionName(authorityId);
  const ref = doc(db, colName, OKDS_VERSIONS_DOC_ID);
  await setDoc(
    ref,
    JSON.parse(
      JSON.stringify({
        versions,
        updatedAt: new Date().toISOString(),
        updatedBy: actorName || 'Yetkili Yönetici',
      })
    )
  );
};

export const subscribeOkdsEvaluationsForYear = (
  authorityId: string,
  academicYear: string,
  onData: (list: OkdsSchoolEvaluationDoc[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe => {
  const colName = getOkdsEvaluationsCollectionName(authorityId);
  return onSnapshot(
    collection(db, colName),
    (snap) => {
      const list: OkdsSchoolEvaluationDoc[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data() as OkdsSchoolEvaluationDoc;
        if (d && d.academicYear === academicYear) {
          list.push(d);
        }
      });
      onData(list);
    },
    (err) => {
      console.error('subscribeOkdsEvaluationsForYear error:', err);
      onError?.(err);
    }
  );
};

export const saveOkdsSchoolEvaluation = async (
  authorityId: string,
  evaluation: OkdsSchoolEvaluationDoc,
  actorName: string
): Promise<OkdsSchoolEvaluationDoc> => {
  const colName = getOkdsEvaluationsCollectionName(authorityId);
  const now = new Date().toISOString();
  const syncedRecords = syncSpecialRecordsForFlags(evaluation, actorName);
  const totals = computeEvaluationTotals(evaluation.criteria, evaluation.weightsSnapshot);

  const payload: OkdsSchoolEvaluationDoc = {
    ...evaluation,
    specialRecords: syncedRecords,
    totals,
    updatedAt: now,
    updatedBy: actorName || evaluation.updatedBy || 'Komisyon',
  };

  await setDoc(doc(db, colName, payload.id), JSON.parse(JSON.stringify(payload)));
  return payload;
};

export const fetchPreviousYearOkdsEvaluation = async (
  authorityId: string,
  schoolId: string,
  currentAcademicYear: string
): Promise<OkdsSchoolEvaluationDoc | null> => {
  const prevYear = getPreviousAcademicYear(currentAcademicYear);
  if (!prevYear) return null;
  try {
    const colName = getOkdsEvaluationsCollectionName(authorityId);
    const snap = await getDoc(doc(db, colName, getOkdsEvaluationDocId(schoolId, prevYear)));
    return snap.exists() ? (snap.data() as OkdsSchoolEvaluationDoc) : null;
  } catch {
    return null;
  }
};

/**
 * One-shot read of a school's Okul Gelişim records (Annual Report, Work Program, Strategic Plan)
 * to populate real automatic ARİF evidence into OKDS criteria.
 */
export const fetchSchoolOkulGelisimSummaryForOkds = async (
  schoolId: string,
  schoolName: string,
  academicYear: string
): Promise<{
  annualReportCompletionPct: number | null;
  annualReportStatus: string | null;
  annualReportGoalCount: number | null;
  workProgramTotal: number | null;
  workProgramCompleted: number | null;
  strategicPlanCount: number | null;
}> => {
  try {
    const sysCol = getSystemCollectionName(schoolId);
    const yearKey = sanitizeAcademicYearKey(academicYear);

    const [rep, workSnap, stratSnap] = await Promise.all([
      fetchAnnualSchoolReportOnce(schoolId, academicYear, { schoolName }),
      getDoc(doc(db, sysCol, `okul_gelisim_workplan_${yearKey}`)),
      getDoc(doc(db, sysCol, `okul_gelisim_strategy_${yearKey}`)),
    ]);

    const repComp = rep ? computeAnnualReportCompletion(rep) : null;
    const tasks: any[] = workSnap.exists() && Array.isArray(workSnap.data()?.tasks) ? workSnap.data().tasks : [];
    const activeTasks = tasks.filter((t) => t?.status !== 'cancelled');
    const completedTasks = activeTasks.filter((t) => t?.status === 'completed').length;
    const stratItems: any[] =
      stratSnap.exists() && Array.isArray(stratSnap.data()?.items) ? stratSnap.data().items : [];

    return {
      annualReportCompletionPct: repComp ? repComp.percent : null,
      annualReportStatus: rep ? rep.status : null,
      annualReportGoalCount: rep ? rep.localGoals.length : null,
      workProgramTotal: activeTasks.length,
      workProgramCompleted: completedTasks,
      strategicPlanCount: stratItems.length,
    };
  } catch {
    return {
      annualReportCompletionPct: null,
      annualReportStatus: null,
      annualReportGoalCount: null,
      workProgramTotal: null,
      workProgramCompleted: null,
      strategicPlanCount: null,
    };
  }
};

// ---------------- 10-Step Official Verification Workflow ----------------

export const resolveWorkflowStage = (
  evaluation: Pick<OkdsSchoolEvaluationDoc, 'workflowStage' | 'status'>
): OkdsWorkflowStage => {
  if (evaluation.workflowStage && OKDS_WORKFLOW_STAGES[evaluation.workflowStage]) {
    return evaluation.workflowStage;
  }
  if (evaluation.status === 'finalized') return 'district_approved';
  if (evaluation.status === 'appealed') return 'district_revision_requested';
  if (evaluation.status === 'under_review') return 'district_review';
  return 'school_draft';
};

export interface OkdsWorkflowTransitionOption {
  targetStage: OkdsWorkflowStage;
  label: string;
  actorRole: OkdsWorkflowRole;
  stepNumber: number;
  requiresControlsPass?: boolean;
  isRevisionOrAppeal?: boolean;
  tone: 'primary' | 'amber' | 'indigo' | 'violet' | 'neutral';
}

export const getAllowedWorkflowTransitions = (
  currentStage: OkdsWorkflowStage
): OkdsWorkflowTransitionOption[] => {
  switch (currentStage) {
    case 'school_draft':
      return [
        {
          targetStage: 'school_approved',
          label: 'Okul Onayla & İlçeye Sevk Et',
          actorRole: 'okul_yonetimi',
          stepNumber: 3,
          tone: 'primary',
        },
        {
          targetStage: 'district_review',
          label: 'İlçe Komisyonu İncelemesini Başlat',
          actorRole: 'ilce_komisyonu',
          stepNumber: 4,
          tone: 'neutral',
        },
      ];
    case 'school_approved':
      return [
        {
          targetStage: 'district_review',
          label: 'İlçe Komisyonu İncelemeye Al',
          actorRole: 'ilce_komisyonu',
          stepNumber: 4,
          tone: 'primary',
        },
        {
          targetStage: 'district_revision_requested',
          label: 'Eksik Evrak / Düzeltme İste',
          actorRole: 'ilce_komisyonu',
          stepNumber: 7,
          isRevisionOrAppeal: true,
          tone: 'amber',
        },
      ];
    case 'district_review':
      return [
        {
          targetStage: 'district_approved',
          label: 'İlçe Komisyonu Onayla (Kesinleştir)',
          actorRole: 'ilce_komisyonu',
          stepNumber: 7,
          requiresControlsPass: true,
          tone: 'primary',
        },
        {
          targetStage: 'district_revision_requested',
          label: 'Düzeltme / Ek Kanıt İste',
          actorRole: 'ilce_komisyonu',
          stepNumber: 7,
          isRevisionOrAppeal: true,
          tone: 'amber',
        },
      ];
    case 'district_revision_requested':
      return [
        {
          targetStage: 'district_review',
          label: 'Yeniden İlçe İncelemesine Al',
          actorRole: 'ilce_komisyonu',
          stepNumber: 4,
          tone: 'primary',
        },
        {
          targetStage: 'district_approved',
          label: 'Düzeltme Sonrası İlçe Onayla',
          actorRole: 'ilce_komisyonu',
          stepNumber: 7,
          requiresControlsPass: true,
          tone: 'primary',
        },
      ];
    case 'district_approved':
      return [
        {
          targetStage: 'provincial_verified',
          label: 'İl Komisyonu Doğrula',
          actorRole: 'il_komisyonu',
          stepNumber: 9,
          tone: 'indigo',
        },
        {
          targetStage: 'district_revision_requested',
          label: 'İtiraz / Düzeltme İçin Yeniden Aç',
          actorRole: 'il_komisyonu',
          stepNumber: 7,
          isRevisionOrAppeal: true,
          tone: 'amber',
        },
      ];
    case 'provincial_verified':
      return [
        {
          targetStage: 'regional_audit',
          label: 'Bölge / Bakanlık Denetimini Tamamla',
          actorRole: 'bolge_koordinatoru',
          stepNumber: 10,
          tone: 'violet',
        },
        {
          targetStage: 'district_revision_requested',
          label: 'Denetim Düzeltmesi İste',
          actorRole: 'bolge_koordinatoru',
          stepNumber: 7,
          isRevisionOrAppeal: true,
          tone: 'amber',
        },
      ];
    case 'regional_audit':
      return [
        {
          targetStage: 'district_revision_requested',
          label: 'Denetim İtiraz / Düzeltme Kaydı Aç',
          actorRole: 'bolge_koordinatoru',
          stepNumber: 7,
          isRevisionOrAppeal: true,
          tone: 'amber',
        },
      ];
    default:
      return [];
  }
};

export interface OkdsVerificationStepStatus {
  stepNumber: number;
  title: string;
  actorRole: OkdsWorkflowRole;
  actorRoleLabel: string;
  stage: OkdsWorkflowStage;
  summary: string;
  state: 'completed' | 'active' | 'pending' | 'revision';
}

export const compute10StepVerificationProgress = (
  evaluation: OkdsSchoolEvaluationDoc
): {
  steps: OkdsVerificationStepStatus[];
  completedCount: number;
  currentStage: OkdsWorkflowStage;
} => {
  const currentStage = resolveWorkflowStage(evaluation);
  const criteriaList = OKDS_CRITERIA.map((d) => evaluation.criteria?.[d.code]).filter(Boolean);
  const hasStatements = criteriaList.some((c) => c.schoolStatement.trim().length > 0);
  const hasAutoOrEvidence = criteriaList.some(
    (c) => c.autoArifDataSummary.trim().length > 0 || (c.evidenceDocs?.length || 0) > 0
  );
  const reviewedCount = criteriaList.filter((c) => c.evidenceReviewed).length;
  const scoredCount = criteriaList.filter((c) => c.commissionLevel !== null).length;
  const blockingIssues = evaluateMandatoryControls(evaluation).filter(
    (i) => i.severity === 'blocking'
  );
  const hasStrategy = Boolean(
    evaluation.strategyOutputs &&
      (evaluation.strategyOutputs.schoolDevelopmentProposals.length > 0 ||
        evaluation.strategyOutputs.districtSupportProposals.length > 0 ||
        evaluation.strategyOutputs.provincialSupportRequests.length > 0)
  );

  const stageOrder = OKDS_WORKFLOW_STAGES[currentStage].order;
  const isAtLeast = (s: OkdsWorkflowStage) => stageOrder >= OKDS_WORKFLOW_STAGES[s].order;
  const isRevision = currentStage === 'district_revision_requested';

  const completedFlags: Record<number, boolean> = {
    1: hasStatements || isAtLeast('school_approved'),
    2: hasAutoOrEvidence || isAtLeast('school_approved'),
    3: isAtLeast('school_approved'),
    4: reviewedCount === OKDS_CRITERIA.length || isAtLeast('district_approved'),
    5: scoredCount === OKDS_CRITERIA.length || isAtLeast('district_approved'),
    6: (scoredCount === OKDS_CRITERIA.length && blockingIssues.length === 0) || isAtLeast('district_approved'),
    7: isAtLeast('district_approved'),
    8: (isAtLeast('district_approved') && hasStrategy) || isAtLeast('provincial_verified'),
    9: isAtLeast('provincial_verified'),
    10: isAtLeast('regional_audit'),
  };

  let activeAssigned = false;
  const steps: OkdsVerificationStepStatus[] = OKDS_10_STEP_VERIFICATION_FLOW.map((def) => {
    if (isRevision && def.stepNumber === 7) {
      activeAssigned = true;
      return {
        ...def,
        actorRoleLabel: OKDS_WORKFLOW_ROLE_LABELS[def.actorRole],
        state: 'revision',
      };
    }
    if (completedFlags[def.stepNumber]) {
      return {
        ...def,
        actorRoleLabel: OKDS_WORKFLOW_ROLE_LABELS[def.actorRole],
        state: 'completed',
      };
    }
    if (!activeAssigned) {
      activeAssigned = true;
      return {
        ...def,
        actorRoleLabel: OKDS_WORKFLOW_ROLE_LABELS[def.actorRole],
        state: 'active',
      };
    }
    return {
      ...def,
      actorRoleLabel: OKDS_WORKFLOW_ROLE_LABELS[def.actorRole],
      state: 'pending',
    };
  });

  return {
    steps,
    completedCount: steps.filter((s) => s.state === 'completed').length,
    currentStage,
  };
};

/**
 * Transitions the evaluation across the official 10-step workflow state machine,
 * enforcing the 7 Mandatory Controls on district approval and appending an immutable
 * audit record (date, role, criteria version, reviewed evidence counts, rationale, appeal/revision note).
 */
export const transitionOkdsWorkflowStage = (params: {
  evaluation: OkdsSchoolEvaluationDoc;
  targetStage: OkdsWorkflowStage;
  actorName: string;
  actorRole: OkdsWorkflowRole;
  rationale: string;
  appealOrRevisionNote?: string;
  districtEvaluations?: OkdsSchoolEvaluationDoc[];
  schoolMetrics?: SchoolRealMetrics | null;
}): { evaluation: OkdsSchoolEvaluationDoc; error?: string; blockingIssues?: OkdsControlIssue[] } => {
  const {
    evaluation,
    targetStage,
    actorName,
    actorRole,
    rationale,
    appealOrRevisionNote,
    districtEvaluations = [],
    schoolMetrics = null,
  } = params;

  const fromStage = resolveWorkflowStage(evaluation);
  const allowed = getAllowedWorkflowTransitions(fromStage);
  const option = allowed.find((opt) => opt.targetStage === targetStage);
  if (!option) {
    return {
      evaluation,
      error: `"${OKDS_WORKFLOW_STAGES[fromStage].label}" aşamasından "${OKDS_WORKFLOW_STAGES[targetStage].label}" aşamasına doğrudan geçiş yapılamaz.`,
    };
  }

  const syncedRecords = syncSpecialRecordsForFlags(evaluation, actorName);
  const syncedEval: OkdsSchoolEvaluationDoc = {
    ...evaluation,
    specialRecords: syncedRecords,
    totals: computeEvaluationTotals(evaluation.criteria, evaluation.weightsSnapshot),
  };

  if (option.requiresControlsPass) {
    const blockers = evaluateMandatoryControls(syncedEval).filter((i) => i.severity === 'blocking');
    if (blockers.length > 0) {
      return {
        evaluation: syncedEval,
        blockingIssues: blockers,
        error: `İlçe komisyonu onayı için ${blockers.length} zorunlu kontrol eksikliğini gidermelisiniz.`,
      };
    }
  }

  if (option.isRevisionOrAppeal && !rationale.trim() && !(appealOrRevisionNote || '').trim()) {
    return {
      evaluation: syncedEval,
      error: 'Düzeltme veya itiraz kaydı için gerekçe yazılması zorunludur.',
    };
  }

  const now = new Date().toISOString();
  const criteriaList = OKDS_CRITERIA.map((d) => syncedEval.criteria[d.code]).filter(Boolean);
  const reviewedCriteriaCount = criteriaList.filter((c) => c.evidenceReviewed).length;
  const reviewedEvidenceDocCount = criteriaList.reduce(
    (acc, c) => acc + (c.evidenceDocs?.length || 0),
    0
  );

  const historyEntry: OkdsWorkflowHistoryEntry = {
    id: `wfh_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: now,
    fromStage,
    toStage: targetStage,
    stepNumber: option.stepNumber,
    actorName: actorName || OKDS_WORKFLOW_ROLE_LABELS[actorRole],
    actorRole,
    actorRoleLabel: OKDS_WORKFLOW_ROLE_LABELS[actorRole],
    criteriaVersionId: syncedEval.criteriaVersionId,
    criteriaVersionLabel: syncedEval.criteriaVersionLabel,
    reviewedCriteriaCount,
    totalCriteriaCount: OKDS_CRITERIA.length,
    reviewedEvidenceDocCount,
    rationale:
      rationale.trim() ||
      `${OKDS_WORKFLOW_STAGES[fromStage].label} → ${OKDS_WORKFLOW_STAGES[targetStage].label} aşamasına geçirildi.`,
    ...(appealOrRevisionNote?.trim() ? { appealOrRevisionNote: appealOrRevisionNote.trim() } : {}),
    coreTotalSnapshot: syncedEval.totals.coreTotal,
    supportTotalSnapshot: syncedEval.totals.supportTotal,
  };

  const nextStatus = OKDS_WORKFLOW_STAGES[targetStage].legacyStatus;
  const nextAudit = [...(syncedEval.appealAndRevisionHistory || [])];
  if (targetStage === 'district_approved' || option.isRevisionOrAppeal) {
    nextAudit.push({
      id: `aud_wf_${Date.now()}`,
      timestamp: now,
      actor: actorName || OKDS_WORKFLOW_ROLE_LABELS[actorRole],
      actionType: option.isRevisionOrAppeal ? 'appeal_opened' : 'finalized',
      note: historyEntry.rationale,
      previousCoreTotal: syncedEval.totals.coreTotal,
      previousSupportTotal: syncedEval.totals.supportTotal,
      previousStatus: syncedEval.status,
    });
  }

  let nextStrategy = syncedEval.strategyOutputs || null;
  if (targetStage === 'district_approved' && !nextStrategy) {
    nextStrategy = generateThreeTierStrategyOutputs({
      evaluation: syncedEval,
      districtEvaluations,
      schoolMetrics,
    });
  }

  const nextDoc: OkdsSchoolEvaluationDoc = {
    ...syncedEval,
    status: nextStatus,
    workflowStage: targetStage,
    workflowHistory: [...(syncedEval.workflowHistory || []), historyEntry],
    appealAndRevisionHistory: nextAudit,
    strategyOutputs: nextStrategy,
    ...(targetStage === 'district_approved'
      ? {
          finalizedAt: now,
          finalizedBy: actorName || 'İlçe Komisyonu',
          commissionDecisionDate: now.slice(0, 10),
          commissionReasonedDecision:
            rationale.trim() || syncedEval.commissionReasonedDecision || historyEntry.rationale,
        }
      : {}),
    ...(targetStage === 'provincial_verified'
      ? {
          provincialVerificationNote: rationale.trim() || syncedEval.provincialVerificationNote || '',
        }
      : {}),
    ...(targetStage === 'regional_audit'
      ? {
          regionalAuditNote: rationale.trim() || syncedEval.regionalAuditNote || '',
        }
      : {}),
    updatedAt: now,
    updatedBy: actorName || 'Komisyon',
  };

  return { evaluation: nextDoc };
};

// ---------------- 3-Tier Automatic Strategy Output Generator ----------------

const addMonthsToIsoDate = (months: number): string => {
  const d = new Date();
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
};

/**
 * Generates 3 separate structured action lists from an OKDS evaluation + peer district evaluations:
 * 1. Okul Gelişim Önerisi (school-level actions)
 * 2. İlçe Destek Önerisi (shared needs across multiple schools or district-supported needs)
 * 3. İl Desteği Talebi (issues exceeding district capacity: E1-E4 >= 3, B7/D4 critical incidents, systemic >= 3 schools)
 */
export const generateThreeTierStrategyOutputs = (params: {
  evaluation: OkdsSchoolEvaluationDoc;
  districtEvaluations?: OkdsSchoolEvaluationDoc[];
  schoolMetrics?: SchoolRealMetrics | null;
}): OkdsThreeTierStrategyOutput => {
  const { evaluation, districtEvaluations = [], schoolMetrics } = params;
  const peerList = districtEvaluations.some((e) => e.schoolId === evaluation.schoolId)
    ? districtEvaluations.map((e) => (e.schoolId === evaluation.schoolId ? evaluation : e))
    : [...districtEvaluations, evaluation];

  // Count how many schools in the district share a need for each criterion
  const sharedNeedSchoolsByCode = new Map<OkdsCriterionCode, string[]>();
  OKDS_CRITERIA.forEach((def) => {
    const affected: string[] = [];
    peerList.forEach((ev) => {
      const c = ev.criteria?.[def.code];
      if (!c) return;
      const needsHelp = def.isSupportProfile
        ? c.commissionLevel !== null && c.commissionLevel >= 2
        : (c.commissionLevel !== null && c.commissionLevel <= 2) ||
          c.supportNeeded === 'yes' ||
          c.evidenceStatus === 'contradictory';
      if (needsHelp) {
        affected.push(ev.schoolName);
      }
    });
    sharedNeedSchoolsByCode.set(def.code, affected);
  });

  const schoolDevelopmentProposals: OkdsStrategyActionItem[] = [];
  const districtSupportProposals: OkdsStrategyActionItem[] = [];
  const provincialSupportRequests: OkdsStrategyActionItem[] = [];

  const monitoring3m = addMonthsToIsoDate(3);
  const monitoring6m = addMonthsToIsoDate(6);
  const monitoring1m = addMonthsToIsoDate(1);

  OKDS_CRITERIA.forEach((def) => {
    const c = evaluation.criteria?.[def.code];
    if (!c) return;
    const sharedSchools = sharedNeedSchoolsByCode.get(def.code) || [evaluation.schoolName];
    const evidenceText =
      [
        c.commissionLevel !== null
          ? `${def.code} Komisyon Düzeyi: ${c.commissionLevel}/4 (${OKDS_LEVEL_RUBRIC[c.commissionLevel]?.label})`
          : `${def.code} düzey henüz belirlenmedi`,
        `Kanıt: ${OKDS_EVIDENCE_STATUS_META[c.evidenceStatus]?.label} (${c.evidenceDocs?.length || 0} belge)`,
        c.autoArifDataSummary ? `ARİF: ${c.autoArifDataSummary.slice(0, 140)}` : '',
      ]
        .filter(Boolean)
        .join(' · ');

    // --- TIER 1: OKUL GELİŞİM ÖNERİSİ (Core criteria A-D with level <= 2 or explicit developmentNeed / contradiction) ---
    if (
      !def.isSupportProfile &&
      ((c.commissionLevel !== null && c.commissionLevel <= 2) ||
        c.developmentNeed.trim().length > 0 ||
        c.evidenceStatus === 'contradictory')
    ) {
      const isUrgent = c.commissionLevel === 0 || c.commissionLevel === 1 || c.criticalSafetyDeficiency;
      schoolDevelopmentProposals.push({
        id: `strat_school_${def.code}`,
        tier: 'school_development',
        title: `${def.code} · ${def.title} Gelişim Planı`,
        criterionCodes: [def.code],
        affectedSchoolNames: [evaluation.schoolName],
        priority: isUrgent ? 'yuksek' : 'orta',
        problem:
          c.developmentNeed.trim() ||
          c.commissionRationale.trim() ||
          `${def.code} (${def.title}) kriterinde kurumsal olgunluk düzeyi geliştirilmelidir.`,
        evidence: evidenceText,
        expectedOutcome:
          c.recommendedAction.trim() ||
          `${def.code} kriterinin en az ${Math.min(4, (c.commissionLevel ?? 1) + 1)}/4 düzeyine yükseltilmesi ve kanıtlarının ARİF üzerinde doğrulanması.`,
        resourceNeed:
          c.supportNeeded === 'yes'
            ? 'Okul içi zümre planlaması + ilçe rehberlik/materyal desteği'
            : 'Okul içi kurul/zümre koordinasyonu ve mevcut ARİF modüllerinin düzenli kullanımı',
        responsible:
          def.area === 'A'
            ? 'Okul Müdürü & Strateji Ekibi'
            : def.area === 'B'
            ? 'Müdür Yardımcısı & İlgili Zümre Başkanları'
            : def.area === 'C'
            ? 'Sosyal Etkinlikler Kurulu & Kulüp Danışmanları'
            : 'Bilişim / ARİF Okul Koordinatörü',
        monitoringDate: isUrgent ? monitoring3m : monitoring6m,
        autoGenerated: true,
      });
    }

    // --- TIER 2: İLÇE DESTEK ÖNERİSİ (Shared across >= 2 schools OR explicit supportNeeded === 'yes' OR E1-E4 level == 2) ---
    const isMultiSchoolCommonNeed = sharedSchools.length >= 2 && sharedSchools.includes(evaluation.schoolName);
    const isDirectDistrictSupport =
      (!def.isSupportProfile && c.supportNeeded === 'yes') ||
      (def.isSupportProfile && c.commissionLevel !== null && c.commissionLevel >= 2);

    if (isMultiSchoolCommonNeed || isDirectDistrictSupport) {
      districtSupportProposals.push({
        id: `strat_district_${def.code}`,
        tier: 'district_support',
        title: isMultiSchoolCommonNeed
          ? `${def.code} · ${def.title} (${sharedSchools.length} Okulda Ortak İlçe Desteği)`
          : `${def.code} · ${def.title} İlçe Destek Programı`,
        criterionCodes: [def.code],
        affectedSchoolNames: isMultiSchoolCommonNeed ? sharedSchools : [evaluation.schoolName],
        priority: isMultiSchoolCommonNeed || c.commissionLevel === 0 || (def.isSupportProfile && (c.commissionLevel ?? 0) >= 3) ? 'yuksek' : 'orta',
        problem: isMultiSchoolCommonNeed
          ? `${def.code} (${def.title}) alanında ${sharedSchools.length} okulda ortak gelişim/destek ihtiyacı tespit edilmiştir (${sharedSchools.slice(0, 4).join(', ')}${sharedSchools.length > 4 ? ' vb.' : ''}).`
          : c.developmentNeed.trim() ||
            `${evaluation.schoolName} için ${def.code} (${def.title}) alanında ilçe komisyonu destek gereksinimi işaretlenmiştir.`,
        evidence: isMultiSchoolCommonNeed
          ? `${sharedSchools.length} okul ortak bulgusu · ${evidenceText}`
          : evidenceText,
        expectedOutcome:
          c.recommendedAction.trim() ||
          `İlçe genelinde ortak hizmet içi eğitim, rehberlik ziyareti veya paylaşım ağı ile ${def.code} göstergelerinde ölçülebilir iyileşme sağlanması.`,
        resourceNeed: def.isSupportProfile
          ? 'İlçe destek havuzu, yerel paydaş iş birliği ve öncelikli personel/ulaşım planlaması'
          : 'İlçe zümre çalıştayı, rehberlik danışmanlığı ve ortak eğitim materyali desteği',
        responsible: `${evaluation.districtName} İlçe MEM Şube Müdürlüğü & İlçe Komisyonu`,
        monitoringDate: monitoring3m,
        autoGenerated: true,
      });
    }

    // --- TIER 3: İL DESTEĞİ TALEBİ (Exceeds district capacity: E1-E4 >= 3, B7 safety / D4 data breach, systemic >= 3 schools, or severe 0-1 with support needed) ---
    const isHighStructuralDifficulty = def.isSupportProfile && c.commissionLevel !== null && c.commissionLevel >= 3;
    const isCriticalSpecialIncident =
      (def.code === 'B7' && Boolean(c.criticalSafetyDeficiency)) ||
      (def.code === 'D4' && Boolean(c.personalDataBreachFlag));
    const isSystemicDistrictOverflow =
      sharedSchools.length >= 3 &&
      sharedSchools.includes(evaluation.schoolName) &&
      (c.supportNeeded === 'yes' || (c.commissionLevel !== null && c.commissionLevel <= 1));
    const isSevereCapacityGap =
      !def.isSupportProfile &&
      c.supportNeeded === 'yes' &&
      c.commissionLevel !== null &&
      c.commissionLevel <= 1;

    if (
      isHighStructuralDifficulty ||
      isCriticalSpecialIncident ||
      isSystemicDistrictOverflow ||
      isSevereCapacityGap
    ) {
      const reasonTag = isCriticalSpecialIncident
        ? def.code === 'B7'
          ? 'Kritik Güvenlik Eksikliği (Acil Düzeltici Faaliyet)'
          : 'Kişisel Veri Güvenliği Olayı'
        : isHighStructuralDifficulty
        ? `Yüksek Güçlük Profili (${c.commissionLevel}/4)`
        : isSystemicDistrictOverflow
        ? `İlçe Geneli Sistemik İhtiyaç (${sharedSchools.length} Okul)`
        : 'İlçe Kapasitesini Aşan Kritik Destek İhtiyacı';

      provincialSupportRequests.push({
        id: `strat_prov_${def.code}`,
        tier: 'provincial_support',
        title: `${def.code} · ${def.title} — ${reasonTag}`,
        criterionCodes: [def.code],
        affectedSchoolNames: isSystemicDistrictOverflow ? sharedSchools : [evaluation.schoolName],
        priority: 'yuksek',
        problem:
          c.commissionRationale.trim() ||
          c.developmentNeed.trim() ||
          `${evaluation.schoolName} (${evaluation.districtName}) için ${def.code} alanında ilçe imkânlarını aşan yapısal/acil destek ihtiyacı oluşmuştur (${reasonTag}).`,
        evidence: `${reasonTag} · ${evidenceText}`,
        expectedOutcome: isCriticalSpecialIncident
          ? 'Güvenlik/veri ihlali riskinin ivedilikle tamamen giderilmesi ve il komisyonu tarafından doğrulanarak kapatılması.'
          : 'İl düzeyinde yatırım, norm kadro, donanım veya özel destek tahsisiyle yapısal kısıtların azaltılması.',
        resourceNeed:
          def.code === 'E1'
            ? 'İl MEM norm kadro ataması / sürekli öğretmen ve rehberlik görevlendirmesi'
            : def.code === 'E2' || def.code === 'B1' || def.code === 'B7'
            ? 'İl yatırım programı, fiziki bakım-onarım ve İSG donanım bütçesi'
            : def.code === 'E3' || def.code === 'E4'
            ? 'Taşımalı eğitim / sosyal destek / fırsat eşitliği il koordinasyon ödeneği'
            : def.code === 'D3' || def.code === 'D4'
            ? 'İl FATİH / BT altyapı donanımı ve bilgi güvenliği uzman desteği'
            : 'İl MEM özel proje bütçesi, uzman ekip ve hizmet içi eğitim desteği',
        responsible: 'İl Milli Eğitim Müdürlüğü & İl Değerlendirme Komisyonu',
        monitoringDate: isCriticalSpecialIncident ? monitoring1m : monitoring6m,
        autoGenerated: true,
      });
    }
  });

  // Fallback baseline school proposal if all criteria are high (3-4) so strategy list stays meaningful
  if (schoolDevelopmentProposals.length === 0 && evaluation.totals.coreEvaluatedCount > 0) {
    schoolDevelopmentProposals.push({
      id: 'strat_school_sustain',
      tier: 'school_development',
      title: 'İyi Uygulamaların Sürdürülmesi ve Yaygınlaştırılması',
      criterionCodes: ['A6', 'A7'],
      affectedSchoolNames: [evaluation.schoolName],
      priority: 'izleme',
      problem: `${evaluation.schoolName} mevcut dönemde yüksek kurumsal olgunluk göstermiştir; kazanımların sürdürülebilirliği ve ilçe paylaşımı planlanmalıdır.`,
      evidence: `Kurumsal Puan: ${evaluation.totals.coreTotal}/${evaluation.totals.coreMax} · Güçlük Profili: ${evaluation.totals.supportTotal}/${evaluation.totals.supportMax}${schoolMetrics ? ` · Veri Doluluk: %${schoolMetrics.dataCompletenessRate}` : ''}`,
      expectedOutcome: 'Güçlü kurumsal uygulamaların dokümante edilerek ilçe iyi örnek havuzuna aktarılması.',
      resourceNeed: 'İlçe iyi örnek paylaşım toplantısı ve dijital kurumsal hafıza arşivi',
      responsible: 'Okul Müdürlüğü & ARİF Kurumsal Gelişim Ekibi',
      monitoringDate: monitoring6m,
      autoGenerated: true,
    });
  }

  return {
    generatedAt: new Date().toISOString(),
    schoolDevelopmentProposals,
    districtSupportProposals,
    provincialSupportRequests,
  };
};

// ---------------- 15-Section Official Report Data Builder ----------------

export interface Okds15SectionReportData {
  generatedAt: string;
  section1Profile: {
    schoolId: string;
    schoolName: string;
    districtName: string;
    schoolLevelLabel: string;
    principalName: string;
    studentCount: number | null;
    teacherCount: number | null;
    classCount: number | null;
    activeModules: string[];
    dataCompletenessRate: number | null;
  };
  section2Period: {
    academicYear: string;
    workflowStageLabel: string;
    criteriaVersionLabel: string;
    criteriaVersionId: string;
    completedStepsCount: number;
  };
  section3Commission: {
    commissionMembers: string;
    decisionDate: string;
    finalizedBy: string;
    finalizedAt: string;
    authorityOrgTitle: string;
  };
  section4AreaScores: {
    areas: Array<{
      key: string;
      title: string;
      score: number;
      max: number;
      percent: number;
      isSupportProfile: boolean;
    }>;
    coreTotal: number;
    coreMax: number;
    supportTotal: number;
    supportMax: number;
    nonRankingNotice: string;
  };
  section5CriteriaDetails: Array<{
    code: OkdsCriterionCode;
    area: string;
    title: string;
    maxPoints: number;
    level: OkdsLevel | null;
    levelLabel: string;
    score: number | null;
    previousYearLevel: OkdsLevel | null;
    evidenceReviewed: boolean;
    evidenceStatusLabel: string;
    evidenceDocTitles: string[];
    decisionLabel: string;
    supportNeeded: boolean;
    schoolStatement: string;
    autoArifDataSummary: string;
    commissionRationale: string;
  }>;
  section6DifficultyProfile: {
    total: number;
    max: number;
    separationRuleNote: string;
    items: Array<{
      code: OkdsCriterionCode;
      title: string;
      maxPoints: number;
      level: OkdsLevel | null;
      levelLabel: string;
      score: number | null;
      rationale: string;
      schoolStatement: string;
    }>;
  };
  section7YearComparison: {
    previousAcademicYear: string | null;
    previousCoreTotal: number | null;
    currentCoreTotal: number;
    coreDelta: number | null;
    previousSupportTotal: number | null;
    currentSupportTotal: number;
    supportDelta: number | null;
    sameVersionWarning: string | null;
    criterionDeltas: Array<{
      code: OkdsCriterionCode;
      title: string;
      prevLevel: OkdsLevel | null;
      currLevel: OkdsLevel | null;
      delta: number | null;
      largeDeviation: boolean;
    }>;
  };
  section8StrongPractices: Array<{
    code: OkdsCriterionCode;
    title: string;
    level: OkdsLevel;
    score: number;
    highlight: string;
  }>;
  section9DevelopmentAreas: Array<{
    code: OkdsCriterionCode;
    title: string;
    level: OkdsLevel | null;
    issueSummary: string;
    recommendedAction: string;
  }>;
  section10PrioritySupports: Array<{
    code: OkdsCriterionCode;
    title: string;
    category: 'acil_guvenlik' | 'gucluk_profili' | 'destek_talebi';
    detail: string;
  }>;
  section11StrategicTargets: OkdsStrategyActionItem[];
  section12ActionPlans: OkdsStrategyActionItem[];
  section13ProvincialSupportRequests: OkdsStrategyActionItem[];
  section14ReasonedDecision: {
    decisionText: string;
    blockingControlCount: number;
    warningControlCount: number;
    controlSummary: string;
    specialRecords: OkdsSpecialRecord[];
    provincialVerificationNote: string;
    regionalAuditNote: string;
  };
  section15ProvincialTransferDossier: {
    criteriaVersionId: string;
    criteriaVersionLabel: string;
    reviewedCriteriaCount: number;
    totalCriteriaCount: number;
    totalEvidenceDocsCount: number;
    workflowHistory: OkdsWorkflowHistoryEntry[];
    criterionRevisionCount: number;
    appealEntries: OkdsEvaluationAuditEntry[];
    stepStatuses: OkdsVerificationStepStatus[];
  };
}

export const buildOkds15SectionReportData = (params: {
  evaluation: OkdsSchoolEvaluationDoc;
  authorityOrgTitle: string;
  schoolMetrics?: SchoolRealMetrics | null;
  previousEvaluation?: OkdsSchoolEvaluationDoc | null;
  districtEvaluations?: OkdsSchoolEvaluationDoc[];
}): Okds15SectionReportData => {
  const {
    evaluation,
    authorityOrgTitle,
    schoolMetrics = null,
    previousEvaluation = null,
    districtEvaluations = [],
  } = params;

  const currentStage = resolveWorkflowStage(evaluation);
  const progress = compute10StepVerificationProgress(evaluation);
  const strategy =
    evaluation.strategyOutputs ||
    generateThreeTierStrategyOutputs({
      evaluation,
      districtEvaluations,
      schoolMetrics,
    });
  const controls = evaluateMandatoryControls(evaluation);
  const blockingControlCount = controls.filter((c) => c.severity === 'blocking').length;
  const warningControlCount = controls.filter((c) => c.severity === 'warning').length;

  const coreCriteriaDefs = OKDS_CRITERIA.filter((d) => !d.isSupportProfile);
  const supportCriteriaDefs = OKDS_CRITERIA.filter((d) => d.isSupportProfile);

  const section5CriteriaDetails = coreCriteriaDefs.map((def) => {
    const c = evaluation.criteria[def.code];
    const maxPts = evaluation.weightsSnapshot?.[def.code] ?? def.defaultMaxPoints;
    return {
      code: def.code,
      area: def.area,
      title: def.title,
      maxPoints: maxPts,
      level: c?.commissionLevel ?? null,
      levelLabel:
        c?.commissionLevel !== null && c?.commissionLevel !== undefined
          ? OKDS_LEVEL_RUBRIC[c.commissionLevel]?.shortLabel || String(c.commissionLevel)
          : 'Seçilmedi',
      score: c?.computedScore ?? null,
      previousYearLevel: c?.previousYearLevel ?? null,
      evidenceReviewed: Boolean(c?.evidenceReviewed),
      evidenceStatusLabel: c ? OKDS_EVIDENCE_STATUS_META[c.evidenceStatus]?.label : 'Eksik',
      evidenceDocTitles: (c?.evidenceDocs || []).map((d) => d.title),
      decisionLabel: c ? OKDS_DECISION_META[c.decision]?.label : 'İnceleme',
      supportNeeded: c?.supportNeeded === 'yes',
      schoolStatement: c?.schoolStatement || '',
      autoArifDataSummary: c?.autoArifDataSummary || '',
      commissionRationale: c?.commissionRationale || '',
    };
  });

  const section6Items = supportCriteriaDefs.map((def) => {
    const c = evaluation.criteria[def.code];
    const maxPts = evaluation.weightsSnapshot?.[def.code] ?? def.defaultMaxPoints;
    return {
      code: def.code,
      title: def.title,
      maxPoints: maxPts,
      level: c?.commissionLevel ?? null,
      levelLabel:
        c?.commissionLevel !== null && c?.commissionLevel !== undefined
          ? OKDS_LEVEL_RUBRIC[c.commissionLevel]?.shortLabel || String(c.commissionLevel)
          : 'Seçilmedi',
      score: c?.computedScore ?? null,
      rationale: c?.commissionRationale || '',
      schoolStatement: c?.schoolStatement || '',
    };
  });

  const criterionDeltas = OKDS_CRITERIA.map((def) => {
    const c = evaluation.criteria[def.code];
    const prevLevel = c?.previousYearLevel ?? previousEvaluation?.criteria?.[def.code]?.commissionLevel ?? null;
    const currLevel = c?.commissionLevel ?? null;
    const delta = prevLevel !== null && currLevel !== null ? currLevel - prevLevel : null;
    return {
      code: def.code,
      title: def.title,
      prevLevel,
      currLevel,
      delta,
      largeDeviation: delta !== null && Math.abs(delta) >= 2,
    };
  }).filter((row) => row.prevLevel !== null || row.currLevel !== null);

  const sameVersionWarning =
    previousEvaluation && previousEvaluation.criteriaVersionId !== evaluation.criteriaVersionId
      ? `Önceki yıl (${previousEvaluation.criteriaVersionLabel}) ile mevcut yıl (${evaluation.criteriaVersionLabel}) farklı kriter sürümleri kullanmaktadır; puan kıyaslaması yalnızca kriter düzeyleri üzerinden yorumlanmalıdır.`
      : null;

  const section8StrongPractices = coreCriteriaDefs
    .map((def) => {
      const c = evaluation.criteria[def.code];
      if (!c || c.commissionLevel === null || c.commissionLevel < 3) return null;
      return {
        code: def.code,
        title: def.title,
        level: c.commissionLevel,
        score: c.computedScore ?? 0,
        highlight:
          c.commissionRationale.trim() ||
          c.autoArifDataSummary.trim() ||
          `${OKDS_LEVEL_RUBRIC[c.commissionLevel].label} düzeyinde kanıtla doğrulanmış kurumsal uygulama.`,
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const section9DevelopmentAreas = coreCriteriaDefs
    .map((def) => {
      const c = evaluation.criteria[def.code];
      if (!c) return null;
      const isOpen =
        (c.commissionLevel !== null && c.commissionLevel <= 2) ||
        c.evidenceStatus === 'contradictory' ||
        c.decision === 'revision' ||
        c.developmentNeed.trim().length > 0;
      if (!isOpen) return null;
      return {
        code: def.code,
        title: def.title,
        level: c.commissionLevel,
        issueSummary:
          c.developmentNeed.trim() ||
          c.commissionRationale.trim() ||
          `${def.title} kriterinde gelişim ve kanıt güçlendirmesi önerilmektedir.`,
        recommendedAction:
          c.recommendedAction.trim() || 'Okul gelişim planına alınarak dönem içinde izlenmesi önerilir.',
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const section10PrioritySupports: Okds15SectionReportData['section10PrioritySupports'] = [];
  (evaluation.specialRecords || []).forEach((rec) => {
    section10PrioritySupports.push({
      code: rec.criterionCode,
      title: rec.title,
      category: 'acil_guvenlik',
      detail: `${rec.description} (Durum: ${rec.status === 'closed' ? 'Kapatıldı' : rec.status === 'in_progress' ? 'Süreçte' : 'Açık'})`,
    });
  });
  supportCriteriaDefs.forEach((def) => {
    const c = evaluation.criteria[def.code];
    if (c?.commissionLevel !== null && c?.commissionLevel >= 2) {
      section10PrioritySupports.push({
        code: def.code,
        title: `${def.code} · ${def.title} (${c.commissionLevel}/4)`,
        category: 'gucluk_profili',
        detail:
          c.commissionRationale.trim() ||
          c.schoolStatement.trim() ||
          'Yapısal güçlük koşulu nedeniyle ilçe/il kaynak önceliklendirmesi önerilir.',
      });
    }
  });
  coreCriteriaDefs.forEach((def) => {
    const c = evaluation.criteria[def.code];
    if (c?.supportNeeded === 'yes') {
      section10PrioritySupports.push({
        code: def.code,
        title: `${def.code} · ${def.title}`,
        category: 'destek_talebi',
        detail:
          c.developmentNeed.trim() ||
          c.recommendedAction.trim() ||
          'Komisyon tarafından ilçe/il destek gereksinimi işaretlenmiştir.',
      });
    }
  });

  const reviewedCriteriaCount = OKDS_CRITERIA.filter(
    (d) => evaluation.criteria[d.code]?.evidenceReviewed
  ).length;
  const totalEvidenceDocsCount = OKDS_CRITERIA.reduce(
    (acc, d) => acc + (evaluation.criteria[d.code]?.evidenceDocs?.length || 0),
    0
  );
  const criterionRevisionCount = OKDS_CRITERIA.reduce(
    (acc, d) => acc + (evaluation.criteria[d.code]?.history?.length || 0),
    0
  );

  const pct = (val: number, max: number) => (max > 0 ? Math.round((val / max) * 100) : 0);

  return {
    generatedAt: new Date().toISOString(),
    section1Profile: {
      schoolId: evaluation.schoolId,
      schoolName: evaluation.schoolName,
      districtName: evaluation.districtName,
      schoolLevelLabel: schoolMetrics?.schoolLevelLabel || 'Kurum Profili',
      principalName: schoolMetrics?.schoolPrincipal || 'Belirtilmedi',
      studentCount: schoolMetrics ? schoolMetrics.studentCount : null,
      teacherCount: schoolMetrics ? schoolMetrics.teacherCount : null,
      classCount: schoolMetrics ? schoolMetrics.classCount : null,
      activeModules: schoolMetrics ? schoolMetrics.activeProjects.map((m) => m.toUpperCase()) : [],
      dataCompletenessRate: schoolMetrics ? schoolMetrics.dataCompletenessRate : null,
    },
    section2Period: {
      academicYear: evaluation.academicYear,
      workflowStageLabel: OKDS_WORKFLOW_STAGES[currentStage].label,
      criteriaVersionLabel: evaluation.criteriaVersionLabel,
      criteriaVersionId: evaluation.criteriaVersionId,
      completedStepsCount: progress.completedCount,
    },
    section3Commission: {
      commissionMembers: evaluation.commissionMembers || evaluation.updatedBy || 'İlçe Değerlendirme Komisyonu',
      decisionDate:
        evaluation.commissionDecisionDate ||
        (evaluation.finalizedAt ? evaluation.finalizedAt.slice(0, 10) : evaluation.updatedAt.slice(0, 10)),
      finalizedBy: evaluation.finalizedBy || evaluation.updatedBy || 'Komisyon',
      finalizedAt: evaluation.finalizedAt || evaluation.updatedAt,
      authorityOrgTitle,
    },
    section4AreaScores: {
      areas: [
        {
          key: 'A',
          title: 'A. Kurumsal Yönetim ve İşleyiş',
          score: evaluation.totals.areaA,
          max: evaluation.totals.areaAMax,
          percent: pct(evaluation.totals.areaA, evaluation.totals.areaAMax),
          isSupportProfile: false,
        },
        {
          key: 'B',
          title: 'B. Eğitim Ortamı ve Akademik Gelişim',
          score: evaluation.totals.areaB,
          max: evaluation.totals.areaBMax,
          percent: pct(evaluation.totals.areaB, evaluation.totals.areaBMax),
          isSupportProfile: false,
        },
        {
          key: 'C',
          title: 'C. Sosyal, Kültürel, Sanatsal ve Sportif Gelişim',
          score: evaluation.totals.areaC,
          max: evaluation.totals.areaCMax,
          percent: pct(evaluation.totals.areaC, evaluation.totals.areaCMax),
          isSupportProfile: false,
        },
        {
          key: 'D',
          title: 'D. Teknoloji ve Dijital Eğitim',
          score: evaluation.totals.areaD,
          max: evaluation.totals.areaDMax,
          percent: pct(evaluation.totals.areaD, evaluation.totals.areaDMax),
          isSupportProfile: false,
        },
        {
          key: 'E',
          title: 'E. Okulun Güçlük Koşulları (Ayrı 60 Puanlık Destek Profili)',
          score: evaluation.totals.supportTotal,
          max: evaluation.totals.supportMax,
          percent: pct(evaluation.totals.supportTotal, evaluation.totals.supportMax),
          isSupportProfile: true,
        },
      ],
      coreTotal: evaluation.totals.coreTotal,
      coreMax: evaluation.totals.coreMax,
      supportTotal: evaluation.totals.supportTotal,
      supportMax: evaluation.totals.supportMax,
      nonRankingNotice:
        'ARİF-OKDS ilkesi gereği okullar yalnızca toplam puana göre sıralanmaz; A, B, C, D alan puanları ile 400 puana eklenmeyen 60 puanlık Okulun Güçlük Profili birlikte değerlendirilir.',
    },
    section5CriteriaDetails,
    section6DifficultyProfile: {
      total: evaluation.totals.supportTotal,
      max: evaluation.totals.supportMax,
      separationRuleNote:
        'Bu 60 puanlık destek profili 400 puanlık kurumsal değerlendirme puanına ASLA eklenmez; yalnızca ilçe ve il destek önceliklendirmesinde kullanılır.',
      items: section6Items,
    },
    section7YearComparison: {
      previousAcademicYear: previousEvaluation?.academicYear || getPreviousAcademicYear(evaluation.academicYear) || null,
      previousCoreTotal: previousEvaluation ? previousEvaluation.totals.coreTotal : null,
      currentCoreTotal: evaluation.totals.coreTotal,
      coreDelta: previousEvaluation
        ? Math.round((evaluation.totals.coreTotal - previousEvaluation.totals.coreTotal) * 100) / 100
        : null,
      previousSupportTotal: previousEvaluation ? previousEvaluation.totals.supportTotal : null,
      currentSupportTotal: evaluation.totals.supportTotal,
      supportDelta: previousEvaluation
        ? Math.round((evaluation.totals.supportTotal - previousEvaluation.totals.supportTotal) * 100) / 100
        : null,
      sameVersionWarning,
      criterionDeltas,
    },
    section8StrongPractices,
    section9DevelopmentAreas,
    section10PrioritySupports,
    section11StrategicTargets: strategy.schoolDevelopmentProposals,
    section12ActionPlans: [
      ...strategy.schoolDevelopmentProposals,
      ...strategy.districtSupportProposals,
    ],
    section13ProvincialSupportRequests: strategy.provincialSupportRequests,
    section14ReasonedDecision: {
      decisionText:
        evaluation.commissionReasonedDecision?.trim() ||
        `${evaluation.schoolName} kurumu ${evaluation.academicYear} eğitim-öğretim yılı için ${evaluation.criteriaVersionLabel} sürümü kapsamında kanıta dayalı olarak değerlendirilmiştir. 4 ana alanda ${evaluation.totals.coreTotal}/${evaluation.totals.coreMax} puan, ayrı güçlük destek profilinde ${evaluation.totals.supportTotal}/${evaluation.totals.supportMax} puan tespit edilmiştir.`,
      blockingControlCount,
      warningControlCount,
      controlSummary:
        blockingControlCount === 0
          ? `7 zorunlu kontrol eksiksiz sağlanmıştır (${warningControlCount} komisyon uyarısı).`
          : `${blockingControlCount} kesinleştirme engeli ve ${warningControlCount} uyarı bulunmaktadır.`,
      specialRecords: evaluation.specialRecords || [],
      provincialVerificationNote: evaluation.provincialVerificationNote || '',
      regionalAuditNote: evaluation.regionalAuditNote || '',
    },
    section15ProvincialTransferDossier: {
      criteriaVersionId: evaluation.criteriaVersionId,
      criteriaVersionLabel: evaluation.criteriaVersionLabel,
      reviewedCriteriaCount,
      totalCriteriaCount: OKDS_CRITERIA.length,
      totalEvidenceDocsCount,
      workflowHistory: evaluation.workflowHistory || [],
      criterionRevisionCount,
      appealEntries: evaluation.appealAndRevisionHistory || [],
      stepStatuses: progress.steps,
    },
  };
};

// ---------------- Legacy Quick Excel Export (Dynamic xlsx import) ----------------

export const downloadOkdsEvaluationExcel = async (evaluation: OkdsSchoolEvaluationDoc) => {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();

  const summaryRows = [
    {
      'Okul': evaluation.schoolName,
      'İlçe': evaluation.districtName,
      'Eğitim-Öğretim Yılı': evaluation.academicYear,
      'Kriter Sürümü': evaluation.criteriaVersionLabel,
      'İş Akışı Aşaması': OKDS_WORKFLOW_STAGES[resolveWorkflowStage(evaluation)].label,
      'A. Kurumsal Yönetim': `${evaluation.totals.areaA} / ${evaluation.totals.areaAMax}`,
      'B. Eğitim & Akademik': `${evaluation.totals.areaB} / ${evaluation.totals.areaBMax}`,
      'C. Sosyal & Kültürel': `${evaluation.totals.areaC} / ${evaluation.totals.areaCMax}`,
      'D. Teknoloji & Dijital': `${evaluation.totals.areaD} / ${evaluation.totals.areaDMax}`,
      'KURUMSAL TOPLAM (400)': `${evaluation.totals.coreTotal} / ${evaluation.totals.coreMax}`,
      'E. GÜÇLÜK DESTEK PROFİLİ (AYRI 60 — EKLENMEZ)': `${evaluation.totals.supportTotal} / ${evaluation.totals.supportMax}`,
    },
  ];
  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'OKDS Özet');

  const detailRows = OKDS_CRITERIA.map((def) => {
    const c = evaluation.criteria[def.code];
    const maxPts = evaluation.weightsSnapshot?.[def.code] ?? def.defaultMaxPoints;
    const areaTitle = OKDS_AREAS.find((a) => a.key === def.area)?.shortTitle || def.area;
    const levelLabel =
      c?.commissionLevel !== null && c?.commissionLevel !== undefined
        ? OKDS_LEVEL_RUBRIC[c.commissionLevel]?.shortLabel
        : 'Seçilmedi';
    return {
      'Kod': def.code,
      'Alan': areaTitle,
      'Kriter': def.title,
      'Azami Puan': maxPts,
      'Komisyon Düzeyi (0-4)': levelLabel,
      'Kriter Puanı': c?.computedScore !== null && c?.computedScore !== undefined ? c.computedScore : '—',
      'Önceki Yıl Düzeyi': c?.previousYearLevel ?? '—',
      'Kanıt İncelendi': c?.evidenceReviewed ? 'Evet' : 'Hayır',
      'Kanıt Durumu': c ? OKDS_EVIDENCE_STATUS_META[c.evidenceStatus]?.label : 'Eksik',
      'Karar': c ? OKDS_DECISION_META[c.decision]?.label : 'İnceleme',
      'Destek Gereksinimi': c?.supportNeeded === 'yes' ? 'Var' : 'Yok',
      'Okul Beyanı': c?.schoolStatement || '',
      'Otomatik ARİF Verisi': c?.autoArifDataSummary || '',
      'Komisyon Gerekçesi': c?.commissionRationale || '',
      'Gelişim İhtiyacı': c?.developmentNeed || '',
      'Önerilen Eylem': c?.recommendedAction || '',
      'Karar Tarihçesi Sayısı': c?.history?.length || 0,
    };
  });
  const wsDetail = XLSX.utils.json_to_sheet(detailRows);
  wsDetail['!cols'] = [
    { wch: 7 },
    { wch: 24 },
    { wch: 36 },
    { wch: 11 },
    { wch: 22 },
    { wch: 12 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 12 },
    { wch: 16 },
    { wch: 32 },
    { wch: 32 },
    { wch: 32 },
    { wch: 28 },
    { wch: 28 },
    { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, wsDetail, '26 Kriter Değerlendirme');

  if (evaluation.specialRecords.length > 0) {
    const specialRows = evaluation.specialRecords.map((r) => ({
      'Kriter': r.criterionCode,
      'Kayıt Türü':
        r.type === 'safety_corrective_action'
          ? 'Acil Düzeltici Faaliyet Kaydı (B7)'
          : 'Kişisel Veri Güvenliği Olayı Kaydı (D4)',
      'Başlık': r.title,
      'Açıklama': r.description,
      'Durum': r.status,
      'Oluşturan': r.createdBy,
      'Tarih': r.createdAt.slice(0, 10),
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(specialRows), 'Acil & Güvenlik Kayıtları');
  }

  const slug = evaluation.schoolName
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .slice(0, 48);
  XLSX.writeFile(wb, `ARIF_OKDS_${slug}_${sanitizeAcademicYearKey(evaluation.academicYear)}.xlsx`);
};
