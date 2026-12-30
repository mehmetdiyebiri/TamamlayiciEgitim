import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_OKDS_CRITERIA_VERSION,
  OKDS_CRITERIA,
  OkdsLevel,
  OkdsSchoolEvaluationDoc,
} from '../../data/arifOkdsCriteria';
import { createEmptyOkdsEvaluation } from '../arifOkdsService';
import {
  buildMinistry9SectionReportData,
  classifySchoolTypeCategory,
  computeDistrictEgmKpis,
  computeMinistryAuditSummary,
  computeProvincialDistrictDisparities,
  computeSchoolTypeBreakdown,
  getLastNAcademicYears,
  sanitizeForUpperTier,
  synthesizeFiveYearDossier,
} from '../educationDevelopmentCenterService';

const makeEval = (params: {
  schoolId: string;
  schoolName: string;
  districtName?: string;
  academicYear?: string;
  coreLevel: OkdsLevel;
  difficultyLevel?: OkdsLevel;
  workflowStage?: OkdsSchoolEvaluationDoc['workflowStage'];
  criteriaVersionId?: string;
  criteriaVersionLabel?: string;
  overrides?: Partial<Record<string, Partial<OkdsSchoolEvaluationDoc['criteria']['A1']>>>;
}): OkdsSchoolEvaluationDoc => {
  const base = createEmptyOkdsEvaluation({
    schoolId: params.schoolId,
    schoolName: params.schoolName,
    districtId: 'd_test',
    districtName: params.districtName || 'Merkez',
    academicYear: params.academicYear || '2025-2026',
    version: {
      ...DEFAULT_OKDS_CRITERIA_VERSION,
      versionLabel: params.criteriaVersionLabel || DEFAULT_OKDS_CRITERIA_VERSION.versionLabel,
    },
    actorName: 'Komisyon',
  });
  if (params.criteriaVersionId) base.criteriaVersionId = params.criteriaVersionId;
  if (params.criteriaVersionLabel) base.criteriaVersionLabel = params.criteriaVersionLabel;

  OKDS_CRITERIA.forEach((def) => {
    const lvl = def.isSupportProfile ? (params.difficultyLevel ?? 1) : params.coreLevel;
    base.criteria[def.code] = {
      ...base.criteria[def.code],
      commissionLevel: lvl,
      evidenceReviewed: true,
      evidenceStatus: 'verified',
      commissionRationale:
        lvl === 0 || lvl === 4
          ? 'Yeterli kanıtlar ve ARİF verileri incelenerek gerekçelendirilmiştir.'
          : 'Komisyon değerlendirmesi tamamlandı.',
      ...(params.overrides?.[def.code] || {}),
    };
  });

  if (params.workflowStage) {
    base.workflowStage = params.workflowStage;
  }
  return base;
};

describe('educationDevelopmentCenterService', () => {
  it('computes all 8 exact District EGM KPIs accurately', () => {
    const schools = [
      { id: 's1', name: 'Göynük İHO', schoolLevel: 'İmam Hatip Ortaokulu' },
      { id: 's2', name: 'Atatürk İlkokulu', schoolLevel: 'İlkokul' },
      { id: 's3', name: 'Cumhuriyet Lisesi', schoolLevel: 'Lise' },
    ];

    const ev1Prev = makeEval({
      schoolId: 's1',
      schoolName: 'Göynük İHO',
      academicYear: '2024-2025',
      coreLevel: 2,
      difficultyLevel: 1,
      workflowStage: 'district_approved',
    });
    const ev1Curr = makeEval({
      schoolId: 's1',
      schoolName: 'Göynük İHO',
      academicYear: '2025-2026',
      coreLevel: 3,
      difficultyLevel: 1,
      workflowStage: 'district_approved',
    });
    const ev2Curr = makeEval({
      schoolId: 's2',
      schoolName: 'Atatürk İlkokulu',
      academicYear: '2025-2026',
      coreLevel: 1,
      difficultyLevel: 3,
      workflowStage: 'district_review',
      overrides: {
        B1: { commissionLevel: 1, supportNeeded: 'yes' },
        B4: { commissionLevel: 1, supportNeeded: 'yes' },
      },
    });

    const kpis = computeDistrictEgmKpis({
      schools,
      currentYearEvaluations: [ev1Curr, ev2Curr],
      previousYearEvaluations: [ev1Prev],
      annualReportsMap: {
        s1: {
          schoolId: 's1',
          academicYear: '2025-2026',
          completionPercent: 85,
          status: 'approved',
          goalCount: 3,
          recurringProblems: [],
          strongPractices: [],
          improvementNeeds: [],
          updatedAt: '2026-08-01',
        },
      },
    });

    assert.equal(kpis.totalSchools, 3);
    assert.equal(kpis.completedAnnualReportCount, 1);
    assert.equal(kpis.completedEvaluationCount, 1);
    assert.equal(kpis.awaitingVerificationCount, 2); // district_approved + district_review
    assert.equal(kpis.supportRequiredCount, 1);
    assert.equal(kpis.improvedYoYCount, 1);
    assert.ok(kpis.provincialEscalationCount >= 1);
  });

  it('classifies school types and builds inter-district disparities and 9-section Ministry report', () => {
    const districts = [
      { id: 'd1', name: 'Göynük İlçe MEM' },
      { id: 'd2', name: 'Mudurnu İlçe MEM' },
    ];
    const schools = [
      { id: 's1', name: 'Göynük İmam Hatip Ortaokulu', districtId: 'd1', schoolLevel: 'İmam Hatip Ortaokulu' },
      { id: 's2', name: 'Mudurnu İlkokulu', districtId: 'd2', schoolLevel: 'İlkokul' },
      { id: 's3', name: 'Mudurnu Anadolu Lisesi', districtId: 'd2', schoolLevel: 'Lise' },
    ];
    assert.equal(classifySchoolTypeCategory(schools[0]), 'İHO');
    assert.equal(classifySchoolTypeCategory(schools[1]), 'İlkokul');
    assert.equal(classifySchoolTypeCategory(schools[2]), 'Lise');

    const ev1 = makeEval({
      schoolId: 's1',
      schoolName: schools[0].name,
      districtName: 'Göynük İlçe MEM',
      coreLevel: 3,
      difficultyLevel: 1,
      workflowStage: 'provincial_verified',
    });
    const ev2 = makeEval({
      schoolId: 's2',
      schoolName: schools[1].name,
      districtName: 'Mudurnu İlçe MEM',
      coreLevel: 1,
      difficultyLevel: 3,
      workflowStage: 'district_approved',
      overrides: {
        D2: { commissionLevel: 1, supportNeeded: 'yes' },
        B1: { commissionLevel: 1, supportNeeded: 'yes' },
      },
    });

    const disparities = computeProvincialDistrictDisparities({
      districts,
      schools,
      evaluations: [ev1, ev2],
    });
    assert.equal(disparities.length, 2);

    const typeRows = computeSchoolTypeBreakdown({ schools, evaluations: [ev1, ev2] });
    assert.equal(typeRows.length, 3);

    const report = buildMinistry9SectionReportData({
      provinceName: 'Bolu İl MEM',
      authorityId: 'bolu_il',
      academicYear: '2025-2026',
      districts,
      schools,
      evaluations: [ev1, ev2],
    });

    assert.equal(report.section1ProvinceOverview.totalDistricts, 2);
    assert.equal(report.section1ProvinceOverview.totalSchools, 3);
    assert.equal(report.section1ProvinceOverview.verifiedSchools, 1);
    assert.ok(report.section2DistrictEvaluationStatus.length === 2);
    assert.ok(report.section3InterDistrictDisparities.gapObservations.length >= 1);
    assert.ok(report.section4SchoolTypeAnalysis.length === 3);
    assert.ok(report.section5CommonTeacherInstructionNeeds.some((n) => n.criterionCode === 'D2'));
    assert.equal(report.section6DifficultyProfileAndSupportPriorities.highDifficultySchoolCount, 1);
    assert.equal(report.section8ProvincialVerificationAudit.awaitingProvincialVerification, 1);
    assert.ok(report.section9MinistryPolicyProposals.length >= 1);
  });

  it('scrubs PII strictly for upper-tier Provincial and Ministry views (KVKK boundary)', () => {
    const raw =
      'Öğrenci Adı Soyadı: Ahmet Yılmaz, Müdür: Mehmet Demir, Tel: 0532 123 45 67, TC: 12345678901, E-posta: test@okul.gov.tr';
    const sanitized = sanitizeForUpperTier(raw);
    assert.ok(!sanitized.includes('Ahmet Yılmaz'));
    assert.ok(!sanitized.includes('Mehmet Demir'));
    assert.ok(!sanitized.includes('0532 123 45 67'));
    assert.ok(!sanitized.includes('12345678901'));
    assert.ok(!sanitized.includes('test@okul.gov.tr'));
  });

  it('synthesizes a 5-year school-bound dossier with resolved/unresolved recurring problems and top 3 priorities', () => {
    const years = getLastNAcademicYears('2025-2026', 5);
    assert.deepEqual(years, ['2025-2026', '2024-2025', '2023-2024', '2022-2023', '2021-2022']);

    const evOld = makeEval({
      schoolId: 's1',
      schoolName: 'Göynük İHO',
      academicYear: '2024-2025',
      coreLevel: 2,
      difficultyLevel: 2,
      workflowStage: 'provincial_verified',
      overrides: {
        B5: { commissionLevel: 1, supportNeeded: 'yes' },
        B1: { commissionLevel: 1, supportNeeded: 'yes' },
      },
    });
    const evNew = makeEval({
      schoolId: 's1',
      schoolName: 'Göynük İHO',
      academicYear: '2025-2026',
      coreLevel: 3,
      difficultyLevel: 2,
      workflowStage: 'provincial_verified',
      overrides: {
        B5: { commissionLevel: 3, supportNeeded: 'no' }, // resolved!
        B1: { commissionLevel: 1, supportNeeded: 'yes' }, // still unresolved!
      },
    });

    const dossier = synthesizeFiveYearDossier({
      school: { id: 's1', name: 'Göynük İHO', districtName: 'Göynük' },
      academicYears: years,
      evaluationsByYear: {
        '2024-2025': evOld,
        '2025-2026': evNew,
      },
      annualReportsByYear: {},
      manualDossier: {
        schoolId: 's1',
        providedSupports: [
          {
            id: 'sup1',
            academicYear: '2024-2025',
            date: '2025-02-10',
            provider: 'ilce',
            category: 'Kütüphane Desteği',
            description: 'Okul kütüphanesine 500 kitap takviyesi yapıldı.',
            postSupportChange: 'B5 kriteri Düzey 1 -> Düzey 3 seviyesine yükseldi.',
            status: 'tamamlandi',
          },
        ],
        nextYearTop3Priorities: ['', '', ''],
        institutionalMemoryNote: 'Müdür değişse de B1 donatım talebi takip edilmeli.',
        updatedAt: '2026-08-01',
        updatedByRole: 'İlçe Komisyonu',
      },
    });

    assert.equal(dossier.schoolId, 's1');
    assert.equal(dossier.yearlySnapshots.length, 5);
    assert.ok(dossier.resolvedRecurringProblems.some((p) => p.criterionCode === 'B5'));
    assert.ok(dossier.unresolvedRecurringProblems.some((p) => p.criterionCode === 'B1'));
    assert.equal(dossier.nextYearTop3Priorities.length, 3);
    assert.ok(dossier.nextYearTop3Priorities[0].includes('B1'));
  });

  it('flags data quality issues and filters authorized provinces in Ministry audit summary', () => {
    const provinces = [
      { id: 'p1', name: 'Bolu' },
      { id: 'p2', name: 'Düzce' },
    ];
    const districts = [
      { id: 'd1', name: 'Göynük', parentId: 'p1' },
      { id: 'd2', name: 'Akçakoca', parentId: 'p2' },
    ];
    const schools = [
      { id: 's1', name: 'Göynük İHO', districtId: 'd1', parentIlId: 'p1' },
      { id: 's2', name: 'Akçakoca Ortaokulu', districtId: 'd2', parentIlId: 'p2' },
    ];

    const ev1 = makeEval({
      schoolId: 's1',
      schoolName: 'Göynük İHO',
      coreLevel: 3,
      workflowStage: 'provincial_verified',
      criteriaVersionId: 'v1.0',
      criteriaVersionLabel: 'v1.0',
      overrides: {
        A1: { evidenceReviewed: false, evidenceStatus: 'contradictory' },
      },
    });
    const ev2 = makeEval({
      schoolId: 's2',
      schoolName: 'Akçakoca Ortaokulu',
      coreLevel: 2,
      workflowStage: 'district_approved',
      criteriaVersionId: 'v2.0',
      criteriaVersionLabel: 'v2.0',
    });

    const filtered = computeMinistryAuditSummary({
      academicYear: '2025-2026',
      provinces,
      selectedProvinceIds: ['p1'],
      districts,
      schools,
      evaluationsWithSource: [
        { evaluation: ev1, sourceAuthorityId: 'd1' },
        { evaluation: ev2, sourceAuthorityId: 'd2' },
      ],
    });

    assert.equal(filtered.selectedProvinceCount, 1);
    assert.equal(filtered.totalSchools, 1);
    assert.equal(filtered.evaluatedCount, 1);
    assert.ok(filtered.dataQualityIssues.some((i) => i.issueType === 'eksik_kanit_inceleme'));
    assert.ok(filtered.dataQualityIssues.some((i) => i.issueType === 'celiskili_beyan'));

    const allProv = computeMinistryAuditSummary({
      academicYear: '2025-2026',
      provinces,
      selectedProvinceIds: [],
      districts,
      schools,
      evaluationsWithSource: [
        { evaluation: ev1, sourceAuthorityId: 'd1' },
        { evaluation: ev2, sourceAuthorityId: 'd2' },
      ],
    });
    assert.ok(allProv.dataQualityIssues.some((i) => i.issueType === 'surum_uyumsuzlugu'));
  });
});
