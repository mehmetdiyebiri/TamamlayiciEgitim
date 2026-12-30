import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ANNUAL_REPORT_10_SECTIONS,
  ANNUAL_REPORT_8_FIELDS,
  MAX_LOCAL_DEVELOPMENT_GOALS,
  WorkProgramTask,
} from '../../types/okulGelisim';
import {
  analyzeWorkProgramBalance,
  buildSection3SummaryFromTeacherReports,
  createDefaultAnnualSchoolReport,
  createEmptyTeacherAnnualReport,
  getPreviousAcademicYear,
  getSystemCollectionName,
  getTeacherWorkProgramSummary,
  isBareZeroPlaceholder,
  mergePreviousYearIntoReport,
  validateAnnualSchoolReport,
} from '../okulGelisimService';
import {
  MULTI_YEAR_7_INDICATORS,
  MultiYearIndicatorsDoc,
} from '../../types/okulGelisimPhase2';
import {
  buildChronologicalYearWindow,
  buildSanitizedInstitutionalContext,
  computeMultiYearAnalysis,
  computeZumreNeedsAnalysis,
  createEmptyYearIndicatorsRow,
  generateDraftStrategicPlansFromReport,
} from '../okulGelisimPhase2Service';

describe('okulGelisimService — Okul Gelişim Yönetimi (Faz 1)', () => {
  it('10 standart başlık ve her başlıkta 8 standart doldurma alanını eksiksiz oluşturur', () => {
    assert.equal(ANNUAL_REPORT_10_SECTIONS.length, 10);
    assert.equal(ANNUAL_REPORT_8_FIELDS.length, 8);

    const report = createDefaultAnnualSchoolReport({
      academicYear: '2026-2027',
      schoolId: 'gihosistem',
      schoolName: 'Göynük İHO',
      schoolType: 'İmam Hatip Ortaokulu',
    });

    assert.equal(Object.keys(report.sections).length, 10);
    ANNUAL_REPORT_10_SECTIONS.forEach((sec) => {
      assert.equal(Object.keys(report.sections[sec.id].fields).length, 8);
      assert.equal(report.sections[sec.id].fields.mevcutDurum.status, 'pending_data');
    });
    assert.equal(getSystemCollectionName('gihosistem'), 'system_gihosistem');
    assert.equal(getSystemCollectionName('default'), 'system');
    assert.equal(getPreviousAcademicYear('2026-2027'), '2025-2026');
  });

  it('veri yokken 0 girilmesini hata olarak yakalar, Ölçülmedi/Uygulanamaz durumlarını geçerli sayar', () => {
    assert.equal(isBareZeroPlaceholder('0'), true);
    assert.equal(isBareZeroPlaceholder('0%'), true);
    assert.equal(isBareZeroPlaceholder('0,0'), true);
    assert.equal(isBareZeroPlaceholder('yok'), true);
    assert.equal(isBareZeroPlaceholder('120 öğrenci'), false);

    const report = createDefaultAnnualSchoolReport({
      academicYear: '2026-2027',
      schoolId: 's1',
      schoolName: 'Test Okulu',
    });

    // Mark every section as not_measured first except one field with invalid "0"
    ANNUAL_REPORT_10_SECTIONS.forEach((sec) => {
      ANNUAL_REPORT_8_FIELDS.forEach((f) => {
        report.sections[sec.id].fields[f.key] = { value: '', status: 'not_measured' };
      });
    });

    report.sections.sec_2_akademik.fields.mevcutDurum = { value: '0', status: 'measured' };
    report.sections.sec_2_akademik.fields.karsilasilanSorunlar = {
      value: 'Devamsızlık oranı arttı',
      status: 'measured',
    };
    report.sections.sec_2_akademik.fields.sorununMuhtemelNedeni = {
      value: '',
      status: 'pending_data',
    };

    const issues = validateAnnualSchoolReport(report);
    assert.equal(
      issues.some((i) => i.code === 'zero_placeholder' && i.severity === 'error'),
      true
    );
    assert.equal(
      issues.some((i) => i.code === 'logic_gap' && i.sectionId === 'sec_2_akademik'),
      true
    );
    assert.equal(
      issues.some((i) => i.code === 'goal_count'),
      true
    );
    assert.equal(MAX_LOCAL_DEVELOPMENT_GOALS, 5);
  });

  it('önceki yılın verilerini mevcut yıla aktarır ve eski yıl kaydını bozmaz', () => {
    const prev = createDefaultAnnualSchoolReport({
      academicYear: '2025-2026',
      schoolId: 's1',
      schoolName: 'Test Okulu',
    });
    prev.sections.sec_1_genel_durum.fields.mevcutDurum = {
      value: '12 şube, 310 öğrenci',
      status: 'measured',
    };
    prev.sections.sec_1_genel_durum.fields.gelecekYilOnerisi = {
      value: 'Okuma saati haftada 2 güne çıkarılmalı',
      status: 'measured',
    };

    const curr = createDefaultAnnualSchoolReport({
      academicYear: '2026-2027',
      schoolId: 's1',
      schoolName: 'Test Okulu',
    });

    const { updatedReport, importedCount } = mergePreviousYearIntoReport(curr, prev);
    assert.ok(importedCount >= 1);
    const compText = updatedReport.sections.sec_1_genel_durum.fields.gecenYillaKarsilastirma.value;
    assert.ok(compText.includes('[2025-2026 Mevcut Durum]: 12 şube, 310 öğrenci'));
    assert.ok(compText.includes('Okuma saati haftada 2 güne çıkarılmalı'));
    assert.equal(prev.academicYear, '2025-2026');
  });

  it('çalışma programı görev dengesizliğini, eksik rapor başlıklarını ve öğretmen tamamlama özetini doğru hesaplar', () => {
    const staffUsers = [
      { id: 't1', name: 'Ahmet Hoca', role: 'teacher', branch: 'Türkçe' },
      { id: 't2', name: 'Ayşe Hoca', role: 'teacher', branch: 'Matematik' },
      { id: 't3', name: 'Mehmet Hoca', role: 'teacher', branch: 'Fen' },
    ];
    const now = new Date().toISOString();
    const makeTask = (
      id: string,
      teacherId: string,
      teacherName: string,
      status: WorkProgramTask['status'],
      sectionId: WorkProgramTask['relatedSectionId'] = 'sec_2_akademik'
    ): WorkProgramTask => ({
      id,
      month: 'Eylül',
      dateRange: '1-15 Eylül',
      title: `Görev ${id}`,
      relatedSectionId: sectionId,
      responsibleTeacherId: teacherId,
      responsibleTeacherName: teacherName,
      status,
      priority: 'normal',
      createdAt: now,
      updatedAt: now,
    });

    const tasks: WorkProgramTask[] = [
      makeTask('1', 't1', 'Ahmet Hoca', 'completed', 'sec_1_genel_durum'),
      makeTask('2', 't1', 'Ahmet Hoca', 'completed', 'sec_2_akademik'),
      makeTask('3', 't1', 'Ahmet Hoca', 'in_progress', 'sec_2_akademik'),
      makeTask('4', 't1', 'Ahmet Hoca', 'planned', 'sec_3_ogretmen_zumre'),
      makeTask('5', 't1', 'Ahmet Hoca', 'planned', 'sec_4_sosyal_kulturel'),
      makeTask('6', 't2', 'Ayşe Hoca', 'completed', 'sec_5_rehberlik'),
    ];

    const report = createDefaultAnnualSchoolReport({
      academicYear: '2026-2027',
      schoolId: 's1',
      schoolName: 'Test Okulu',
    });
    report.sections.sec_6_veli_katilim.fields.gelisimIhtiyaci = {
      value: 'Veli toplantısı katılımı artırılmalı',
      status: 'measured',
    };

    const analysis = analyzeWorkProgramBalance({ tasks, staffUsers, annualReport: report });
    assert.equal(analysis.totalTasks, 6);
    assert.equal(analysis.completedTasks, 3);
    assert.equal(analysis.meanTasksPerTeacher, 2);
    assert.equal(
      analysis.overloadedTeachers.some((t) => t.teacherKey === 't1'),
      true
    );
    assert.equal(
      analysis.underloadedTeachers.some((t) => t.teacherKey === 't3'),
      true
    );
    assert.equal(
      analysis.sectionGaps.some(
        (g) => g.sectionId === 'sec_6_veli_katilim' && g.gapReason === 'unaddressed_need'
      ),
      true
    );

    const t1PerfSummary = getTeacherWorkProgramSummary(tasks, { id: 't1', name: 'Ahmet Hoca' });
    assert.equal(t1PerfSummary.total, 5);
    assert.equal(t1PerfSummary.completed, 2);
    assert.equal(t1PerfSummary.completionRate, 40);
  });

  it('onaylı öğretmen ve zümre raporlarını 3. başlık için özetler', () => {
    const rep = createEmptyTeacherAnnualReport({
      academicYear: '2026-2027',
      teacherId: 't1',
      teacherName: 'Selim Bey',
      branch: 'Türkçe',
      reportType: 'zumre',
    });
    rep.status = 'approved';
    rep.sections.mufredatGerceklesme = {
      value: 'Tüm kazanımlar zamanında tamamlandı.',
      status: 'measured',
    };
    rep.sections.gelecekYilOnerileri = {
      value: 'Haftalık okuma değerlendirmesi eklensin.',
      status: 'measured',
    };

    const summary = buildSection3SummaryFromTeacherReports([rep]);
    assert.equal(summary.includedCount, 1);
    assert.ok(summary.mevcutDurum.includes('Selim Bey'));
    assert.ok(summary.gelecekYilOnerisi.includes('Haftalık okuma'));
  });
});

describe('okulGelisimPhase2Service — Okul Gelişim Yönetimi (Faz 2)', () => {
  it('7 ana göstergeyi 3-5 yıllık pencerede 0 yazmadan (null koruyarak) analiz eder ve tekrarlayan sorunları özetler', () => {
    assert.equal(MULTI_YEAR_7_INDICATORS.length, 7);
    const yearsOrder = buildChronologicalYearWindow('2026-2027', [], 3);
    assert.deepEqual(yearsOrder, ['2024-2025', '2025-2026', '2026-2027']);

    const row2024 = createEmptyYearIndicatorsRow();
    row2024.akademikGelisim = { value: 380, status: 'measured', unitLabel: 'LGS Puan' };
    row2024.okumaKulturu = { value: null, status: 'not_measured', unitLabel: 'Kitap / Öğr.' };

    const row2025 = createEmptyYearIndicatorsRow();
    row2025.akademikGelisim = { value: 396.5, status: 'measured', unitLabel: 'LGS Puan' };

    const indicatorsDoc: MultiYearIndicatorsDoc = {
      schoolId: 's1',
      years: {
        '2024-2025': row2024,
        '2025-2026': row2025,
      },
      updatedAt: '',
      updatedBy: '',
    };

    const rep2025 = createDefaultAnnualSchoolReport({
      academicYear: '2025-2026',
      schoolId: 's1',
      schoolName: 'Test İHO',
    });
    rep2025.sections.sec_2_akademik.fields.karsilasilanSorunlar = {
      value: 'Paragraf sorularında süre yönetimi sorunu yaşanıyor',
      status: 'measured',
    };
    rep2025.sections.sec_2_akademik.fields.sorununMuhtemelNedeni = {
      value: 'Düzenli okuma saati takibinin zayıf kalması',
      status: 'measured',
    };

    const rep2026 = createDefaultAnnualSchoolReport({
      academicYear: '2026-2027',
      schoolId: 's1',
      schoolName: 'Test İHO',
    });
    rep2026.sections.sec_2_akademik.fields.karsilasilanSorunlar = {
      value: 'Uzun paragraf sorularında dikkat dağınıklığı devam ediyor',
      status: 'measured',
    };
    rep2026.sections.sec_2_akademik.fields.eldeEdilenSonuc = {
      value: 'Deneme analizleri şube bazında düzenli paylaşıldı',
      status: 'measured',
    };
    rep2026.localGoals = [
      {
        id: 'g1',
        title: 'Okuma hızını artırma',
        indicator: 'Öğrenci başı 15 kitap',
        baseline: '8 kitap',
        baselineStatus: 'measured',
        target: '15 kitap',
        relatedSectionId: 'sec_2_akademik',
        responsible: 'Türkçe Zümresi',
        status: 'partially_achieved',
      },
    ];

    const analysis = computeMultiYearAnalysis({
      yearsOrder,
      indicatorsDoc,
      reportsByYear: {
        '2024-2025': null,
        '2025-2026': rep2025,
        '2026-2027': rep2026,
      },
      activeAcademicYear: '2026-2027',
    });

    const akad = analysis.series.find((s) => s.indicator.key === 'akademikGelisim')!;
    assert.equal(akad.trend, 'up');
    assert.equal(akad.delta, 16.5);

    const okuma = analysis.series.find((s) => s.indicator.key === 'okumaKulturu')!;
    assert.equal(okuma.points[0].value, null);
    assert.equal(okuma.points[0].status, 'not_measured');

    assert.equal(analysis.recurringProblems.length, 1);
    assert.deepEqual(analysis.recurringProblems[0].yearsObserved, ['2025-2026', '2026-2027']);
    assert.equal(analysis.strongPractices.length, 1);
    assert.equal(analysis.unmetGoals.length, 1);
  });

  it('zümre raporlarından branş ihtiyaçlarını, materyal/hizmet içi taleplerini ve disiplinler arası fırsatları çıkarır', () => {
    const trRep = createEmptyTeacherAnnualReport({
      academicYear: '2026-2027',
      teacherId: 't1',
      teacherName: 'Elif Öğretmen',
      branch: 'Türkçe',
      reportType: 'zumre',
    });
    trRep.status = 'approved';
    trRep.sections.akademikAnaliz = {
      value: 'Paragraf okuma ve anlam çıkarma kazanımlarında destek gerekiyor',
      status: 'measured',
    };
    trRep.sections.sorunlarCozumler = {
      value: 'Sınıf kitaplıklarında güncel kaynak kitap ve materyal eksikliği var',
      status: 'measured',
    };
    trRep.sections.gelecekYilOnerileri = {
      value: 'Ölçme değerlendirme konusunda hizmet içi eğitim semineri planlanmalı',
      status: 'measured',
    };

    const matRep = createEmptyTeacherAnnualReport({
      academicYear: '2026-2027',
      teacherId: 't2',
      teacherName: 'Burak Öğretmen',
      branch: 'Matematik',
      reportType: 'zumre',
    });
    matRep.status = 'submitted';
    matRep.sections.akademikAnaliz = {
      value: 'Yeni nesil problem çözme ve okuduğunu anlama sorularında eksiklik gözleniyor',
      status: 'measured',
    };

    const zumre = computeZumreNeedsAnalysis([trRep, matRep]);
    assert.equal(zumre.branchCount, 2);
    assert.equal(zumre.learningOutcomeGaps.length, 2);
    assert.equal(
      zumre.materialAndTrainingNeeds.some((m) => m.category === 'materyal'),
      true
    );
    assert.equal(
      zumre.materialAndTrainingNeeds.some((m) => m.category === 'hizmet_ici'),
      true
    );
    assert.equal(zumre.interdisciplinaryOpportunities.length >= 1, true);
    assert.ok(zumre.interdisciplinaryOpportunities[0].branches.includes('Türkçe'));
    assert.ok(zumre.interdisciplinaryOpportunities[0].branches.includes('Matematik'));
  });

  it('yıllık rapordan 9 alanlı stratejik eylem taslağı üretir ve ARİF Asistanı bağlamında öğrenci kişisel verilerini maskeler', () => {
    const rep = createDefaultAnnualSchoolReport({
      academicYear: '2026-2027',
      schoolId: 's1',
      schoolName: 'Göynük İHO',
    });
    // Accidentally inject student PII into a report text to verify sanitizer removes it!
    rep.sections.sec_5_rehberlik.fields.karsilasilanSorunlar = {
      value: 'Zeynep Yılmaz adlı öğrenci ve 12345678901 TC no, 05551234567 tel ile devamsızlık takip edildi.',
      status: 'measured',
    };
    rep.sections.sec_5_rehberlik.fields.sorununMuhtemelNedeni = {
      value: 'Veli iletişimi gecikmesi',
      status: 'measured',
    };
    rep.sections.sec_5_rehberlik.fields.gelecekYilOnerisi = {
      value: 'Haftalık devamsızlık erken uyarı takibi yapılsın',
      status: 'measured',
    };

    const multiYear = computeMultiYearAnalysis({
      yearsOrder: ['2026-2027'],
      indicatorsDoc: { schoolId: 's1', years: {}, updatedAt: '', updatedBy: '' },
      reportsByYear: { '2026-2027': rep },
      activeAcademicYear: '2026-2027',
    });

    const drafts = generateDraftStrategicPlansFromReport({
      annualReport: rep,
      multiYearAnalysis: multiYear,
      existingItems: [],
    });
    assert.equal(drafts.length, 1);
    assert.ok(drafts[0].sorunNedir.length > 0);
    assert.ok(drafts[0].uygulanabilirCozum.includes('erken uyarı'));
    assert.ok(drafts[0].basariGostergesi.length > 0);
    assert.ok(drafts[0].sorumlu.length > 0);
    assert.ok(drafts[0].takvim.length > 0);

    const sanitizedContext = buildSanitizedInstitutionalContext({
      schoolName: 'Göynük İHO',
      schoolType: 'İmam Hatip Ortaokulu',
      academicYear: '2026-2027',
      schoolLiveStats: { classCount: 12, studentCount: 300, teacherCount: 22, clubCount: 6 },
      annualReport: rep,
      multiYearAnalysis: multiYear,
      zumreAnalysis: computeZumreNeedsAnalysis([]),
      workProgramTasks: [],
      staffUsers: [],
      strategicItems: drafts,
      knownStudentNames: ['Zeynep Yılmaz'],
    });

    assert.equal(sanitizedContext.includes('Zeynep Yılmaz'), false);
    assert.equal(sanitizedContext.includes('12345678901'), false);
    assert.equal(sanitizedContext.includes('05551234567'), false);
    assert.ok(sanitizedContext.includes('Göynük İHO'));
  });
});

