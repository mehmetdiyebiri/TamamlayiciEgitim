import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDefaultWeightsMap,
  CORE_CRITERIA_MAX_TOTAL,
  DEFAULT_OKDS_CRITERIA_VERSION,
  OKDS_10_STEP_VERIFICATION_FLOW,
  OKDS_AREAS,
  OKDS_CRITERIA,
  OKDS_LEVEL_RUBRIC,
  SUPPORT_PROFILE_MAX_TOTAL,
} from '../../data/arifOkdsCriteria';
import {
  applyCriterionRevisionWithHistory,
  buildOkds15SectionReportData,
  calculateCriterionScore,
  checkCrossVersionComparability,
  compute10StepVerificationProgress,
  computeEvaluationTotals,
  createCalibratedCriteriaVersion,
  createEmptyOkdsEvaluation,
  evaluateMandatoryControls,
  generateThreeTierStrategyOutputs,
  openAppealOnEvaluation,
  resolveWorkflowStage,
  syncSpecialRecordsForFlags,
  transitionOkdsWorkflowStage,
} from '../arifOkdsService';

describe('arifOkdsService — ARİF-OKDS (Okul Kurumsal Değerlendirme Sistemi)', () => {
  it('400 puanlık 4 ana alanı (22 kriter) ve ayrı 60 puanlık güçlük destek profilini (4 koşul) eksiksiz tanımlar', () => {
    assert.equal(OKDS_AREAS.length, 5);
    assert.equal(OKDS_CRITERIA.length, 26);

    const coreCriteria = OKDS_CRITERIA.filter((c) => !c.isSupportProfile);
    const supportCriteria = OKDS_CRITERIA.filter((c) => c.isSupportProfile);
    assert.equal(coreCriteria.length, 22);
    assert.equal(supportCriteria.length, 4);

    const sumByArea = (area: string) =>
      OKDS_CRITERIA.filter((c) => c.area === area).reduce((s, c) => s + c.defaultMaxPoints, 0);

    assert.equal(sumByArea('A'), 105);
    assert.equal(sumByArea('B'), 175);
    assert.equal(sumByArea('C'), 80);
    assert.equal(sumByArea('D'), 40);
    assert.equal(sumByArea('E'), 60);
    assert.equal(CORE_CRITERIA_MAX_TOTAL, 400);
    assert.equal(SUPPORT_PROFILE_MAX_TOTAL, 60);
    assert.equal(OKDS_LEVEL_RUBRIC.length, 5);
  });

  it('(Düzey / 4) × Azami Puan formülünü doğru uygular ve E güçlük profilini 400 puana ASLA eklemez', () => {
    assert.equal(calculateCriterionScore(0, 25), 0);
    assert.equal(calculateCriterionScore(1, 25), 6.25);
    assert.equal(calculateCriterionScore(2, 25), 12.5);
    assert.equal(calculateCriterionScore(3, 20), 15);
    assert.equal(calculateCriterionScore(4, 15), 15);
    assert.equal(calculateCriterionScore(null, 15), null);

    const ev = createEmptyOkdsEvaluation({
      schoolId: 'school_1',
      schoolName: 'Göynük İHO',
      districtId: 'dist_1',
      districtName: 'Göynük İlçe MEM',
      academicYear: '2025-2026',
      version: DEFAULT_OKDS_CRITERIA_VERSION,
    });

    // Set all 22 core criteria to Level 3 (75% of 400 = 300) and all 4 support criteria to Level 4 (100% of 60 = 60)
    OKDS_CRITERIA.forEach((c) => {
      ev.criteria[c.code].commissionLevel = c.isSupportProfile ? 4 : 3;
      ev.criteria[c.code].computedScore = calculateCriterionScore(
        ev.criteria[c.code].commissionLevel,
        c.defaultMaxPoints
      );
    });

    const totals = computeEvaluationTotals(ev.criteria, ev.weightsSnapshot);
    assert.equal(totals.areaA, 78.75);
    assert.equal(totals.areaB, 131.25);
    assert.equal(totals.areaC, 60);
    assert.equal(totals.areaD, 30);
    assert.equal(totals.coreTotal, 300); // Strictly 400 scale — E(60) NOT added!
    assert.equal(totals.supportTotal, 60); // Separate 60-pt support profile!
  });

  it('7 zorunlu kontrolü ve B7 güvenlik / D4 veri ihlali otomatik kayıtlarını eksiksiz denetler', () => {
    const ev = createEmptyOkdsEvaluation({
      schoolId: 'school_2',
      schoolName: 'Merkez Ortaokulu',
      districtId: 'dist_1',
      districtName: 'İlçe MEM',
      academicYear: '2025-2026',
      version: DEFAULT_OKDS_CRITERIA_VERSION,
    });

    // Fill all criteria with Level 2 + reviewed first
    OKDS_CRITERIA.forEach((c) => {
      ev.criteria[c.code].commissionLevel = 2;
      ev.criteria[c.code].evidenceReviewed = true;
      ev.criteria[c.code].evidenceStatus = 'verified';
    });

    // Inject specific violations to test every mandatory control:
    ev.criteria.A1.evidenceReviewed = false; // Control 1: unreviewed evidence
    ev.criteria.A2.evidenceStatus = 'contradictory'; // Control 2: contradiction warning
    ev.criteria.B1.commissionLevel = 4; // Control 3: exceptional score without rationale
    ev.criteria.B1.commissionRationale = 'Kısa';
    ev.criteria.B3.previousYearLevel = 1;
    ev.criteria.B3.commissionLevel = 3; // Control 4: +2 YoY jump without review/rationale
    ev.criteria.B3.decision = 'approved';
    ev.criteria.B7.criticalSafetyDeficiency = true; // B7 special rule
    ev.criteria.D4.personalDataBreachFlag = true; // D4 special rule

    const issuesBeforeSync = evaluateMandatoryControls(ev);
    assert.equal(
      issuesBeforeSync.some((i) => i.code === 'unreviewed_evidence' && i.criterionCode === 'A1'),
      true
    );
    assert.equal(
      issuesBeforeSync.some((i) => i.code === 'evidence_contradiction' && i.criterionCode === 'A2'),
      true
    );
    assert.equal(
      issuesBeforeSync.some(
        (i) => i.code === 'exceptional_score_rationale' && i.criterionCode === 'B1'
      ),
      true
    );
    assert.equal(
      issuesBeforeSync.some((i) => i.code === 'large_yoy_deviation' && i.criterionCode === 'B3'),
      true
    );
    assert.equal(
      issuesBeforeSync.some((i) => i.code === 'safety_corrective_action_required'),
      true
    );
    assert.equal(
      issuesBeforeSync.some((i) => i.code === 'data_security_incident_required'),
      true
    );

    // Auto-syncing B7 & D4 records must create both mandatory incident records
    ev.specialRecords = syncSpecialRecordsForFlags(ev, 'Komisyon Başkanı');
    assert.equal(
      ev.specialRecords.some((r) => r.type === 'safety_corrective_action' && r.criterionCode === 'B7'),
      true
    );
    assert.equal(
      ev.specialRecords.some((r) => r.type === 'data_security_incident' && r.criterionCode === 'D4'),
      true
    );
  });

  it('itiraz/düzeltmede eski kararı silmeden tarihçede korur ve farklı kriter sürümlerinin doğrudan sıralanmasını engeller', () => {
    const evV1 = createEmptyOkdsEvaluation({
      schoolId: 'school_1',
      schoolName: 'Okul A',
      districtId: 'd1',
      districtName: 'İlçe',
      academicYear: '2025-2026',
      version: DEFAULT_OKDS_CRITERIA_VERSION,
    });
    evV1.criteria.A1.commissionLevel = 2;
    evV1.criteria.A1.computedScore = 7.5;
    evV1.criteria.A1.decision = 'approved';
    evV1.criteria.A1.commissionRationale = 'İlk komisyon incelemesi temel düzeyde doğrulandı.';
    evV1.status = 'finalized';

    // Open appeal without deleting prior decision
    const appealed = openAppealOnEvaluation(evV1, 'Komisyon Üyesi', 'Okul ek kanıt sundu.');
    assert.equal(appealed.status, 'appealed');
    assert.equal(appealed.appealAndRevisionHistory.length, 1);

    // Revise A1 from level 2 -> 3 and confirm old decision is preserved in history
    const revisedA1 = applyCriterionRevisionWithHistory({
      existing: appealed.criteria.A1,
      nextLevel: 3,
      nextDecision: 'approved',
      nextRationale: 'Yeni sunulan stratejik plan tutanakları ile düzey 3 doğrulandı.',
      maxPoints: 15,
      actorName: 'Komisyon Üyesi',
      changeType: 'appeal',
      changeReason: 'İtiraz değerlendirmesi',
    });
    assert.equal(revisedA1.commissionLevel, 3);
    assert.equal(revisedA1.computedScore, 11.25);
    assert.equal(revisedA1.history.length, 1);
    assert.equal(revisedA1.history[0].previousLevel, 2);
    assert.equal(revisedA1.history[0].previousScore, 7.5);

    // Calibrated version validation & cross-version comparability protection
    const badWeights = { ...buildDefaultWeightsMap(), A1: 20 }; // Core sum becomes 405 -> rejected!
    const badRes = createCalibratedCriteriaVersion({
      existingVersions: [DEFAULT_OKDS_CRITERIA_VERSION],
      versionLabel: 'v1.1 Hatalı',
      changeSummary: 'Test',
      weights: badWeights,
      actorName: 'Admin',
    });
    assert.ok(badRes.error);

    const validWeights = { ...buildDefaultWeightsMap(), A1: 20, A2: 10 }; // Core sum stays 400!
    const goodRes = createCalibratedCriteriaVersion({
      existingVersions: [DEFAULT_OKDS_CRITERIA_VERSION],
      versionLabel: 'v1.1 Kalibre',
      changeSummary: 'A1 artırıldı A2 dengelendi',
      weights: validWeights,
      actorName: 'Admin',
    });
    assert.equal(goodRes.error, undefined);
    assert.equal(goodRes.version.coreMaxTotal, 400);
    assert.equal(goodRes.version.supportMaxTotal, 60);

    const evV2 = createEmptyOkdsEvaluation({
      schoolId: 'school_2',
      schoolName: 'Okul B',
      districtId: 'd1',
      districtName: 'İlçe',
      academicYear: '2025-2026',
      version: goodRes.version,
    });

    const comp = checkCrossVersionComparability([evV1, evV2]);
    assert.equal(comp.comparable, false);
    assert.equal(comp.versionIds.length, 2);
    assert.ok(comp.warning);
  });

  it('10 adımlı resmi doğrulama akışını ve Okul → İlçe → İl → Bölge durum makinesini değiştirilemez tarihçe ile yürütür', () => {
    assert.equal(OKDS_10_STEP_VERIFICATION_FLOW.length, 10);

    let ev = createEmptyOkdsEvaluation({
      schoolId: 'school_wf',
      schoolName: 'Atatürk Ortaokulu',
      districtId: 'd1',
      districtName: 'Göynük',
      academicYear: '2025-2026',
      version: DEFAULT_OKDS_CRITERIA_VERSION,
      actorName: 'Okul Müdürü',
    });
    assert.equal(resolveWorkflowStage(ev), 'school_draft');
    assert.equal(ev.workflowHistory?.length, 1);

    // Fill all criteria properly to allow district_approved later
    OKDS_CRITERIA.forEach((c) => {
      ev.criteria[c.code].schoolStatement = `${c.code} okul beyanı`;
      ev.criteria[c.code].commissionLevel = 3;
      ev.criteria[c.code].computedScore = calculateCriterionScore(3, c.defaultMaxPoints);
      ev.criteria[c.code].evidenceReviewed = true;
      ev.criteria[c.code].evidenceStatus = 'verified';
      ev.criteria[c.code].decision = 'approved';
    });
    ev.totals = computeEvaluationTotals(ev.criteria, ev.weightsSnapshot);

    // Invalid jump: school_draft -> provincial_verified must be blocked
    const invalidJump = transitionOkdsWorkflowStage({
      evaluation: ev,
      targetStage: 'provincial_verified',
      actorName: 'İl Komisyonu',
      actorRole: 'il_komisyonu',
      rationale: 'Doğrudan geçiş denemesi',
    });
    assert.ok(invalidJump.error);

    // Valid pipeline: school_draft -> school_approved -> district_review -> district_approved -> provincial_verified -> regional_audit
    const s1 = transitionOkdsWorkflowStage({
      evaluation: ev,
      targetStage: 'school_approved',
      actorName: 'Okul Müdürü',
      actorRole: 'okul_yonetimi',
      rationale: 'Okul öz değerlendirmesi onaylanarak ilçeye sevk edildi.',
    });
    assert.equal(s1.error, undefined);
    assert.equal(s1.evaluation.workflowStage, 'school_approved');

    const s2 = transitionOkdsWorkflowStage({
      evaluation: s1.evaluation,
      targetStage: 'district_review',
      actorName: 'İlçe Komisyon Başkanı',
      actorRole: 'ilce_komisyonu',
      rationale: 'Dosya incelemeye alındı.',
    });
    assert.equal(s2.error, undefined);

    const s3 = transitionOkdsWorkflowStage({
      evaluation: s2.evaluation,
      targetStage: 'district_approved',
      actorName: 'İlçe Komisyon Başkanı',
      actorRole: 'ilce_komisyonu',
      rationale: '7 zorunlu kontrol tamamlandı ve komisyonca onaylandı.',
    });
    assert.equal(s3.error, undefined);
    assert.equal(s3.evaluation.workflowStage, 'district_approved');
    assert.ok(s3.evaluation.strategyOutputs); // Auto-generated on approval!

    const s4 = transitionOkdsWorkflowStage({
      evaluation: s3.evaluation,
      targetStage: 'provincial_verified',
      actorName: 'İl Komisyon Üyesi',
      actorRole: 'il_komisyonu',
      rationale: 'İl komisyonu doğrulaması tamamlandı.',
    });
    assert.equal(s4.error, undefined);

    const s5 = transitionOkdsWorkflowStage({
      evaluation: s4.evaluation,
      targetStage: 'regional_audit',
      actorName: 'Bölge Koordinatörü',
      actorRole: 'bolge_koordinatoru',
      rationale: 'Üst denetim ve arşivleme tamamlandı.',
    });
    assert.equal(s5.error, undefined);
    assert.equal(s5.evaluation.workflowStage, 'regional_audit');
    // Immutable history grew by 5 transitions (+1 initial = 6 records)
    assert.equal(s5.evaluation.workflowHistory?.length, 6);

    const progress = compute10StepVerificationProgress(s5.evaluation);
    assert.equal(progress.completedCount, 10);
  });

  it('3 kademeli otomatik strateji çıktısını (Okul, ortak İlçe, İl Desteği) 6 zorunlu alanla ve 15 bölümlü raporu eksiksiz üretir', () => {
    const ev1 = createEmptyOkdsEvaluation({
      schoolId: 's1',
      schoolName: 'Şehit Mehmet Ortaokulu',
      districtId: 'd1',
      districtName: 'Göynük',
      academicYear: '2025-2026',
      version: DEFAULT_OKDS_CRITERIA_VERSION,
    });
    const ev2 = createEmptyOkdsEvaluation({
      schoolId: 's2',
      schoolName: 'Cumhuriyet İlkokulu',
      districtId: 'd1',
      districtName: 'Göynük',
      academicYear: '2025-2026',
      version: DEFAULT_OKDS_CRITERIA_VERSION,
    });

    // Both schools share low B5 (reading culture) -> triggers District Support (multi-school common need)
    OKDS_CRITERIA.forEach((c) => {
      ev1.criteria[c.code].commissionLevel = 3;
      ev1.criteria[c.code].computedScore = calculateCriterionScore(3, c.defaultMaxPoints);
      ev1.criteria[c.code].evidenceReviewed = true;
      ev1.criteria[c.code].evidenceStatus = 'verified';

      ev2.criteria[c.code].commissionLevel = 3;
      ev2.criteria[c.code].computedScore = calculateCriterionScore(3, c.defaultMaxPoints);
      ev2.criteria[c.code].evidenceReviewed = true;
      ev2.criteria[c.code].evidenceStatus = 'verified';
    });

    ev1.criteria.B5.commissionLevel = 1;
    ev1.criteria.B5.computedScore = calculateCriterionScore(1, 25);
    ev1.criteria.B5.supportNeeded = 'yes';
    ev1.criteria.B5.developmentNeed = 'Kütüphane kitap çeşitliliği yetersiz.';
    ev2.criteria.B5.commissionLevel = 2;
    ev2.criteria.B5.computedScore = calculateCriterionScore(2, 25);

    // High structural difficulty E1=4 + B7 critical safety flag -> triggers Provincial Support Request!
    ev1.criteria.E1.commissionLevel = 4;
    ev1.criteria.E1.computedScore = 15;
    ev1.criteria.E1.commissionRationale = 'Ücretli öğretmen oranı %45 ve norm açığı yüksek.';
    ev1.criteria.B7.criticalSafetyDeficiency = true;
    ev1.criteria.B7.commissionRationale = 'Yangın merdiveni acil onarım gerektiriyor.';
    ev1.specialRecords = syncSpecialRecordsForFlags(ev1, 'Komisyon');
    ev1.totals = computeEvaluationTotals(ev1.criteria, ev1.weightsSnapshot);

    const strategy = generateThreeTierStrategyOutputs({
      evaluation: ev1,
      districtEvaluations: [ev1, ev2],
    });

    assert.ok(strategy.schoolDevelopmentProposals.some((i) => i.criterionCodes.includes('B5')));
    const districtB5 = strategy.districtSupportProposals.find((i) => i.criterionCodes.includes('B5'));
    assert.ok(districtB5);
    assert.equal(districtB5!.affectedSchoolNames.length, 2); // Detected multi-school common need!
    assert.ok(strategy.provincialSupportRequests.some((i) => i.criterionCodes.includes('E1')));
    assert.ok(strategy.provincialSupportRequests.some((i) => i.criterionCodes.includes('B7')));

    // Every single strategy item across all 3 tiers must contain all 6 required fields
    const allItems = [
      ...strategy.schoolDevelopmentProposals,
      ...strategy.districtSupportProposals,
      ...strategy.provincialSupportRequests,
    ];
    allItems.forEach((item) => {
      assert.ok(item.problem.trim().length > 0);
      assert.ok(item.evidence.trim().length > 0);
      assert.ok(item.expectedOutcome.trim().length > 0);
      assert.ok(item.resourceNeed.trim().length > 0);
      assert.ok(item.responsible.trim().length > 0);
      assert.match(item.monitoringDate, /^\d{4}-\d{2}-\d{2}$/);
    });

    // Verify all 15 sections of official report data
    const report = buildOkds15SectionReportData({
      evaluation: { ...ev1, strategyOutputs: strategy },
      authorityOrgTitle: 'Göynük İlçe MEM',
      districtEvaluations: [ev1, ev2],
    });

    assert.equal(report.section1Profile.schoolName, 'Şehit Mehmet Ortaokulu');
    assert.equal(report.section2Period.academicYear, '2025-2026');
    assert.ok(report.section3Commission.decisionDate.length >= 10);
    assert.equal(report.section4AreaScores.areas.length, 5); // A, B, C, D + Separate E
    assert.equal(report.section5CriteriaDetails.length, 22);
    assert.equal(report.section6DifficultyProfile.items.length, 4);
    assert.ok(report.section7YearComparison.criterionDeltas.length > 0);
    assert.ok(report.section8StrongPractices.length > 0);
    assert.ok(report.section9DevelopmentAreas.some((d) => d.code === 'B5'));
    assert.ok(report.section10PrioritySupports.length > 0);
    assert.ok(report.section11StrategicTargets.length > 0);
    assert.ok(report.section12ActionPlans.length > 0);
    assert.ok(report.section13ProvincialSupportRequests.length >= 2);
    assert.ok(report.section14ReasonedDecision.decisionText.length > 20);
    assert.equal(report.section15ProvincialTransferDossier.stepStatuses.length, 10);
  });
});

