import type { WorkSheet } from 'xlsx';
import {
  DistrictRealSummary,
  RegionalBenchmarks,
  RegionalExecutiveBrief,
  RegionalMacroSummary,
  RegionalOutcomeGap,
  SchoolRealMetrics,
  evaluateSchoolBenchmarks,
  formatLastDataEntry,
  formatLastDataEntryDateOnly,
  isSchoolPassive,
  sortSchoolsDataFirst,
} from '../services/regionalAnalyticsService';

export interface RegionalExportPayload {
  orgTitle: string;
  roleLabel: string;
  scopeLabel: string;
  periodLabel: string;
  activeFiltersSummary: string;
  isProvincial: boolean;
  metricsList: SchoolRealMetrics[];
  districtSummaries: DistrictRealSummary[];
  macro: RegionalMacroSummary;
  executiveBrief: RegionalExecutiveBrief;
  benchmarks: RegionalBenchmarks;
  outcomeGaps: RegionalOutcomeGap[];
  passiveThresholdDays: 15 | 30;
  preparedByName?: string;
  preparedByTitle?: string;
}

const sanitizeFilenameTitle = (str: string): string => {
  const cleaned = String(str || 'Kurum')
    .replace(/ç/g, 'c')
    .replace(/Ç/g, 'C')
    .replace(/ğ/g, 'g')
    .replace(/Ğ/g, 'G')
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'I')
    .replace(/ö/g, 'o')
    .replace(/Ö/g, 'O')
    .replace(/ş/g, 's')
    .replace(/Ş/g, 'S')
    .replace(/ü/g, 'u')
    .replace(/Ü/g, 'U')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || 'Kurum';
};

const getDateStamp = (): string => {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const formatDisplayDateTime = (): string =>
  new Date().toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

const formatDisplayDateShort = (): string =>
  new Date().toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

const escapeHtml = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const benchmarkStatusLabel = (status: 'above' | 'below' | 'none'): string => {
  if (status === 'above') return 'Hedef Üstü';
  if (status === 'below') return 'Hedef Altı';
  return 'Veri Girişi Yok';
};

const autoFitColumns = (ws: WorkSheet, rows: Record<string, any>[]) => {
  if (!rows || rows.length === 0) return;
  const keys = Object.keys(rows[0]);
  ws['!cols'] = keys.map((key) => {
    const maxLen = rows.reduce((max, row) => {
      const val = row[key] !== undefined && row[key] !== null ? String(row[key]) : '';
      return Math.max(max, val.length);
    }, key.length);
    return { wch: Math.min(48, Math.max(12, maxLen + 3)) };
  });
};

const autoFitAoaColumns = (ws: WorkSheet, aoa: any[][]) => {
  if (!aoa || aoa.length === 0) return;
  const colCount = aoa.reduce((max, row) => Math.max(max, row.length), 0);
  const cols: { wch: number }[] = [];
  for (let c = 0; c < colCount; c++) {
    let maxLen = 12;
    for (let r = 0; r < aoa.length; r++) {
      const val = aoa[r]?.[c];
      if (val !== undefined && val !== null) {
        maxLen = Math.max(maxLen, String(val).length);
      }
    }
    cols.push({ wch: Math.min(54, Math.max(14, maxLen + 3)) });
  }
  ws['!cols'] = cols;
};

const chunkArray = <T,>(items: T[], chunkSize: number): T[][] => {
  if (items.length === 0) return [];
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += chunkSize) {
    chunks.push(items.slice(i, i + chunkSize));
  }
  return chunks;
};

// =========================================================================
// MULTI-SHEET REGIONAL EXCEL WORKBOOK EXPORT (DYNAMICALLY LOADS `xlsx`)
// =========================================================================

export async function exportRegionalWorkbookExcel(payload: RegionalExportPayload): Promise<string> {
  const XLSX = await import('xlsx');
  const {
    orgTitle,
    roleLabel,
    scopeLabel,
    periodLabel,
    activeFiltersSummary,
    isProvincial,
    metricsList,
    districtSummaries,
    macro,
    executiveBrief,
    benchmarks,
  } = payload;

  const wb = XLSX.utils.book_new();
  const reportDateTime = formatDisplayDateTime();

  // -----------------------------------------------------------------------
  // SHEET 1: Genel Özet
  // -----------------------------------------------------------------------
  const generalSummaryAoa: any[][] = [
    [`${roleLabel.toUpperCase()} — ${orgTitle.toUpperCase()}`],
    ['Resmi İzleme ve Değerlendirme Çok Sekmeli Raporu'],
    [],
    ['RAPOR BİLGİLERİ', 'DEĞER'],
    ['Kurum / Makam', `${roleLabel} · ${orgTitle}`],
    ['Kapsam', scopeLabel],
    ['Aktif Dönem', periodLabel],
    ['Aktif Filtreler', activeFiltersSummary],
    ['Rapor Oluşturma Tarihi', reportDateTime],
    [
      'Aktif Hedef Eşikleri',
      `Ödev ≥ %${benchmarks.homeworkRate} | Hızlı Okuma ≥ ${benchmarks.hizliOkumaWpm} WPM | BEP ≥ %${benchmarks.bepCompletionRate} | Devamsızlık ≤ %${benchmarks.absenteeismMaxRate}`,
    ],
    [],
    ['TEMEL GÖSTERGELER (KPI)', 'DEĞER', 'AÇIKLAMA / KAPSAM'],
    ['Toplam Okul Sayısı', macro.schoolCount, `${macro.schoolsWithDataCount} okulda canlı veri, ${macro.schoolsWithoutDataCount} okulda veri girişi yok`],
    ['Ortalama Veri Doluluk Oranı', `%${macro.avgDataCompletenessRate}`, `Son 15 gün pasif: ${macro.passive15DaysCount} | Son 30 gün pasif: ${macro.passive30DaysCount}`],
    ['Toplam Öğrenci / Öğretmen / Şube', `${macro.totalStudents} / ${macro.totalTeachers} / ${macro.totalClasses}`, 'Kayıtlı aktif kurum nüfusu'],
    ['LGS Ortalama Puan / Net', macro.lgsDataSchools > 0 ? `${macro.avgLgsScore} puan (${macro.avgLgsNet} net)` : 'Veri Girişi Yok', `${macro.lgsDataSchools} okul · ${macro.totalExamRecords} deneme kaydı`],
    ['Yazılı Sınav Ortalaması', macro.writtenExamDataSchools > 0 ? `${macro.avgWrittenScore} (%${macro.avgWrittenPassRate} başarı)` : 'Veri Girişi Yok', `${macro.writtenExamDataSchools} okul · ${macro.totalWrittenExams} yazılı analizi`],
    ['ARİF Ödev Tamamlama Ort.', macro.homeworkDataSchools > 0 ? `%${macro.avgHomeworkRate}` : 'Veri Girişi Yok', `${macro.homeworkDataSchools} okul · ${macro.totalErdemActivities} Erdem faaliyeti`],
    ['ALİM Makale Başarı Ort.', macro.makaleDataSchools > 0 ? `%${macro.avgMakalePassRate}` : 'Veri Girişi Yok', `${macro.totalMakaleSubmissions} gönderim · ${macro.totalKelimelikCorrect} Kelimelik doğru`],
    ['ALİM Hızlı Okuma Ort.', macro.hizliOkumaDataSchools > 0 ? `${macro.avgHizliOkumaWpm} WPM` : 'Veri Girişi Yok', `${macro.hizliOkumaDataSchools} okul · Edebiyat: ${macro.totalEdebiyatCompleted} eser/etkinlik`],
    ['ALİM MİT & BEP Özeti', macro.bepDataSchools > 0 ? `BEP %${macro.avgBepCompletionRate}` : 'Veri Girişi Yok', `BEP: ${macro.totalBepStudents} öğrenci | MİT Tanı: %${macro.avgMitDiagnosticRate}`],
    ['RAHLE Hafızlık Ort.', macro.rahleDataSchools > 0 ? `${macro.avgCompletedJuz} Cüz` : 'Veri Girişi Yok', `${macro.totalHafizCandidates} hafız adayı · ${macro.totalIcazet} icazet · Sure/Dua %${macro.avgSureDuaCompletionRate}`],
    ['Sürekli Devamsız / Kırmızı Kart', `${macro.totalSurekliDevamsiz} / ${macro.totalRedCards}`, `Devamsızlık ort: %${macro.avgAbsenteeismRate} · Rehberlik yanıtı: ${macro.totalGuidanceResponses}`],
    [],
    ['OTOMATİK YÖNETİCİ ÖZETİ', 'DURUM', 'DETAY'],
    [
      'En Yüksek Performanslı İlk 3 Okul',
      executiveBrief.topSchools.length > 0 ? `${executiveBrief.topSchools.length} Okul` : 'Veri Girişi Yok',
      executiveBrief.topSchools.length > 0
        ? executiveBrief.topSchools
            .map((s, idx) => `${idx + 1}. ${s.schoolName} (${s.districtName}) — ${s.compositeScore} puan (${s.highlight})`)
            .join(' | ')
        : 'Henüz değerlendirilecek canlı okul verisi bulunmuyor',
    ],
    [
      'Kritik Destek Gerektiren Okullar',
      `${executiveBrief.criticalSupportCount} Okul`,
      executiveBrief.topRiskReasonCount > 0
        ? `En sık risk nedeni: ${executiveBrief.topRiskReason} (${executiveBrief.topRiskReasonCount} okul)`
        : executiveBrief.topRiskReason,
    ],
    [
      'Son 15 Günde Veri Girmeyen Okullar',
      `${executiveBrief.passive15Count} Okul`,
      executiveBrief.passive15Count > 0
        ? 'İlgili kurumların detayları "Risk ve Pasif Okullar" sekmesinde listelenmiştir.'
        : 'Tüm bağlı okullar son 15 günde güncel veri girişi yapmıştır.',
    ],
    [
      'Hedef Eşiği Altındaki Okullar',
      `${executiveBrief.belowBenchmarkSchoolCount} / ${executiveBrief.evaluatedBenchmarkSchoolCount} Okul`,
      'Yalnızca ilgili metrikte gerçek kaydı bulunan okullar eşik değerlendirmesine dahil edilmiştir.',
    ],
  ];

  const wsGeneral = XLSX.utils.aoa_to_sheet(generalSummaryAoa);
  autoFitAoaColumns(wsGeneral, generalSummaryAoa);
  XLSX.utils.book_append_sheet(wb, wsGeneral, 'Genel Özet');

  // -----------------------------------------------------------------------
  // SHEET 2: İlçe Karnesi (İl MEM ise)
  // -----------------------------------------------------------------------
  if (isProvincial && districtSummaries.length > 0) {
    const districtRows = districtSummaries.map((d, idx) => ({
      'Sıra': idx + 1,
      'İlçe Adı': d.name,
      'Okul Sayısı': d.schools.length,
      'Veri Giren Okul': d.schoolsWithData,
      'Aktif Veri Oranı %': d.activeDataSchoolRate,
      'Ort. Veri Doluluk %': d.avgDataCompletenessRate,
      '15 Gün Pasif Okul': d.passive15DaysCount,
      '30 Gün Pasif Okul': d.passive30DaysCount,
      'Öğrenci': d.studentCount,
      'Öğretmen': d.teacherCount,
      'Şube': d.classCount,
      'ARİF Ödev Ort. %': d.arifDataSchools > 0 ? d.avgArifHomeworkRate : 'Veri Girişi Yok',
      'ARİF Erdem Faaliyeti': d.totalArifErdemActivities,
      'ALİM Makale Başarı %': d.alimDataSchools > 0 ? d.avgAlimMakalePassRate : 'Veri Girişi Yok',
      'ALİM Kelimelik Doğru': d.totalAlimKelimelikCorrect,
      'PUSULA LGS Ort. Puan': d.lgsSchoolCount > 0 ? d.avgLgsScore : 'Veri Girişi Yok',
      'PUSULA LGS Ort. Net': d.lgsSchoolCount > 0 ? d.avgLgsNet : 'Veri Girişi Yok',
      'Yazılı Ort.': d.writtenSchoolCount > 0 ? d.avgWrittenScore : 'Veri Girişi Yok',
      'RAHLE Hafız Adayı': d.totalHafizCandidates,
      'RAHLE Ort. Cüz': d.rahleDataSchools > 0 ? d.avgCompletedJuz : 'Veri Girişi Yok',
      'Sürekli Devamsız': d.totalSurekliDevamsiz,
      'Kırmızı Kart': d.totalRedCards,
      'Rehberlik Yanıtı': d.totalGuidanceResponses,
    }));
    const wsDistricts = XLSX.utils.json_to_sheet(districtRows);
    autoFitColumns(wsDistricts, districtRows);
    XLSX.utils.book_append_sheet(wb, wsDistricts, 'İlçe Karnesi');
  }

  // -----------------------------------------------------------------------
  // SHEET 3: Okul Detayları
  // -----------------------------------------------------------------------
  const sortedGeneral = sortSchoolsDataFirst(
    metricsList,
    (m) => m.hasAnyData,
    (m) => m.dataCompletenessRate * 100 + m.activeDataModuleCount * 50 + m.studentCount * 0.01
  );

  const schoolDetailRows = sortedGeneral.map((m, idx) => {
    const evalRes = evaluateSchoolBenchmarks(m, benchmarks);
    const passive15 = isSchoolPassive(m, 15);
    const passive30 = isSchoolPassive(m, 30);
    return {
      'Sıra': idx + 1,
      'Okul Adı': m.schoolName,
      'İlçe': m.districtName,
      'Okul Türü': m.schoolLevelLabel,
      'Okul Müdürü': m.schoolPrincipal || '—',
      'Öğrenci': m.studentCount,
      'Öğretmen': m.teacherCount,
      'Şube': m.classCount,
      'Veri Durumu': m.hasAnyData ? `Aktif (${m.activeDataModuleCount} Alan)` : 'Veri Girişi Yok',
      'Veri Doluluk %': m.dataCompletenessRate,
      'Aktif Modüller': m.dataModules.length > 0 ? m.dataModules.join(', ') : 'Veri Girişi Yok',
      'Son Veri Girişi': formatLastDataEntry(m.lastDataEntryAt, m.daysSinceLastEntry),
      'Pasiflik Durumu': !m.lastDataEntryAt
        ? 'Hiç Veri Yok'
        : passive30
        ? '30+ Gün Pasif'
        : passive15
        ? '15+ Gün Pasif'
        : 'Güncel',
      'LGS Ort. Puan': m.pusula.lgsExamCount > 0 ? m.pusula.lgsAvgScore : 'Veri Girişi Yok',
      'Yazılı Ort.': m.writtenExams.examCount > 0 ? m.writtenExams.avgScore : 'Veri Girişi Yok',
      'Ödev Tamamlama %': m.arif.homeworkTotalRecords > 0 ? m.arif.homeworkRate : 'Veri Girişi Yok',
      'Hızlı Okuma WPM': m.alim.hizliOkumaStudentCount > 0 ? m.alim.hizliOkumaAvgWpm : 'Veri Girişi Yok',
      'BEP Tamamlama %': m.alim.bepTotalGoals > 0 ? m.alim.bepCompletionRate : 'Veri Girişi Yok',
      'Devamsızlık %': m.attendanceAndGuidance.trackedAttendanceCount > 0 ? m.attendanceAndGuidance.absenteeismRate : 'Veri Girişi Yok',
      'Hedef Değerlendirmesi':
        evalRes.evaluatedCount === 0
          ? 'Veri Girişi Yok'
          : evalRes.isBelowAnyTarget
          ? `Hedef Altı: ${evalRes.belowLabels.join(' | ')}`
          : 'Tüm Ölçülen Hedeflerde Başarılı',
    };
  });

  schoolDetailRows.push({
    'Sıra': 0,
    'Okul Adı': `GENEL TOPLAM / ORTALAMA (${scopeLabel})`,
    'İlçe': orgTitle,
    'Okul Türü': `${macro.schoolCount} Okul`,
    'Okul Müdürü': `${macro.schoolsWithDataCount}/${macro.schoolCount} Okulda Veri`,
    'Öğrenci': macro.totalStudents,
    'Öğretmen': macro.totalTeachers,
    'Şube': macro.totalClasses,
    'Veri Durumu': 'Bölge Özeti',
    'Veri Doluluk %': macro.avgDataCompletenessRate,
    'Aktif Modüller': `${periodLabel}`,
    'Son Veri Girişi': `15g Pasif: ${macro.passive15DaysCount} | 30g Pasif: ${macro.passive30DaysCount}`,
    'Pasiflik Durumu': `${macro.passive15DaysCount} Okul (15g)`,
    'LGS Ort. Puan': macro.lgsDataSchools > 0 ? macro.avgLgsScore : 'Veri Girişi Yok',
    'Yazılı Ort.': macro.writtenExamDataSchools > 0 ? macro.avgWrittenScore : 'Veri Girişi Yok',
    'Ödev Tamamlama %': macro.homeworkDataSchools > 0 ? macro.avgHomeworkRate : 'Veri Girişi Yok',
    'Hızlı Okuma WPM': macro.hizliOkumaDataSchools > 0 ? macro.avgHizliOkumaWpm : 'Veri Girişi Yok',
    'BEP Tamamlama %': macro.bepDataSchools > 0 ? macro.avgBepCompletionRate : 'Veri Girişi Yok',
    'Devamsızlık %': macro.attendanceDataSchools > 0 ? macro.avgAbsenteeismRate : 'Veri Girişi Yok',
    'Hedef Değerlendirmesi': `${executiveBrief.belowBenchmarkSchoolCount} okul hedef altında`,
  });

  const wsSchoolDetails = XLSX.utils.json_to_sheet(schoolDetailRows);
  autoFitColumns(wsSchoolDetails, schoolDetailRows);
  XLSX.utils.book_append_sheet(wb, wsSchoolDetails, 'Okul Detayları');

  // -----------------------------------------------------------------------
  // SHEET 4: ARİF
  // -----------------------------------------------------------------------
  const sortedArif = sortSchoolsDataFirst(
    metricsList,
    (m) => m.arif.hasData,
    (m) => m.arif.homeworkRate * 10 + m.arif.erdemActivityCount + m.arif.teacherPerfActivityCount
  );
  const arifRows = sortedArif.map((m) => {
    const evalRes = evaluateSchoolBenchmarks(m, benchmarks);
    return {
      'Okul Adı': m.schoolName,
      'İlçe': m.districtName,
      'Okul Türü': m.schoolLevelLabel,
      'Durum': m.arif.hasData ? 'Veri Var' : 'Veri Girişi Yok',
      'Aktif Portfolyo': m.arif.portfolioCount,
      'Erdem Faaliyeti': m.arif.erdemActivityCount,
      'Erdem Puan Ort.': m.arif.erdemActivityCount > 0 ? m.arif.erdemAvgScore : 'Veri Girişi Yok',
      'Tanımlı Ödev': m.arif.assignmentCount,
      'Tamamlanan Ödev Kaydı': m.arif.homeworkCompletedCount,
      'Ödev Tamamlama %': m.arif.homeworkTotalRecords > 0 ? m.arif.homeworkRate : 'Veri Girişi Yok',
      'Ödev Hedef Durumu': benchmarkStatusLabel(evalRes.homework),
      'Genel Kültür Tamamlama %': m.arif.gkTotalRecords > 0 ? m.arif.gkRate : 'Veri Girişi Yok',
      'Öğretmen Perf. Öğretmen': m.arif.teacherPerfTeacherCount,
      'Öğretmen Perf. Faaliyeti': m.arif.teacherPerfActivityCount,
      'Sosyal Kulüp': m.arif.socialClubCount,
      'Fikir Havuzu': m.arif.ideaCount,
    };
  });
  const wsArif = XLSX.utils.json_to_sheet(arifRows);
  autoFitColumns(wsArif, arifRows);
  XLSX.utils.book_append_sheet(wb, wsArif, 'ARİF');

  // -----------------------------------------------------------------------
  // SHEET 5: ALİM
  // -----------------------------------------------------------------------
  const sortedAlim = sortSchoolsDataFirst(
    metricsList,
    (m) => m.alim.hasData,
    (m) => m.alim.makaleSubmissionCount * 10 + m.alim.kelimelikTotalCorrect + m.alim.edebiyatCompletedCount * 5
  );
  const alimRows = sortedAlim.map((m) => {
    const evalRes = evaluateSchoolBenchmarks(m, benchmarks);
    return {
      'Okul Adı': m.schoolName,
      'İlçe': m.districtName,
      'Okul Türü': m.schoolLevelLabel,
      'Durum': m.alim.hasData ? 'Veri Var' : 'Veri Girişi Yok',
      'Kelimelik Aktif Öğrenci': m.alim.kelimelikActiveStudents,
      'Kelimelik Toplam Doğru': m.alim.kelimelikTotalCorrect,
      'Makale Gönderimi': m.alim.makaleSubmissionCount,
      'Makale Başarı %': m.alim.makaleSubmissionCount > 0 ? m.alim.makalePassRate : 'Veri Girişi Yok',
      'Edebiyat Tamamlanan Eser/Etkinlik': m.alim.edebiyatCompletedCount,
      'Edebiyat Ezber': m.alim.edebiyatMemorizedCount,
      'Edebiyat Özgün Eser': m.alim.edebiyatCreativeCount,
      'Edebiyat Başarı Ort. %': m.alim.edebiyatReviewedCount > 0 ? m.alim.edebiyatAvgScore : 'Veri Girişi Yok',
      'Hızlı Okuma Öğrenci': m.alim.hizliOkumaStudentCount,
      'Hızlı Okuma Ort. WPM': m.alim.hizliOkumaStudentCount > 0 ? m.alim.hizliOkumaAvgWpm : 'Veri Girişi Yok',
      'Hızlı Okuma Hedef Durumu': benchmarkStatusLabel(evalRes.hizliOkuma),
      'MİT Tanılama %': m.alim.mitDiagnosticStudentCount > 0 ? m.alim.mitDiagnosticCompletionRate : 'Veri Girişi Yok',
      'MİT Matematik Başarı %': m.alim.mitMathScoredItems > 0 ? m.alim.mitMathSuccessAvg : 'Veri Girişi Yok',
      'MİT Toplam Kayıt': m.alim.mitReportCount + m.alim.mitMathCount + m.alim.mitStudyCount,
      'BEP Öğrenci': m.alim.bepStudentCount,
      'BEP Hedef Tamamlama %': m.alim.bepTotalGoals > 0 ? m.alim.bepCompletionRate : 'Veri Girişi Yok',
      'BEP Hedef Durumu': benchmarkStatusLabel(evalRes.bep),
    };
  });
  const wsAlim = XLSX.utils.json_to_sheet(alimRows);
  autoFitColumns(wsAlim, alimRows);
  XLSX.utils.book_append_sheet(wb, wsAlim, 'ALİM');

  // -----------------------------------------------------------------------
  // SHEET 6: Pusula
  // -----------------------------------------------------------------------
  const sortedPusula = sortSchoolsDataFirst(
    metricsList,
    (m) => m.pusula.hasData || m.writtenExams.hasData,
    (m) => (m.pusula.lgsExamCount > 0 ? m.pusula.lgsAvgScore : m.writtenExams.avgScore)
  );
  const pusulaRows = sortedPusula.map((m) => ({
    'Okul Adı': m.schoolName,
    'İlçe': m.districtName,
    'Okul Türü': m.schoolLevelLabel,
    'Durum': m.pusula.hasData || m.writtenExams.hasData ? 'Veri Var' : 'Veri Girişi Yok',
    'Koçluk Öğrencisi': m.pusula.coachedStudentCount,
    'Denemeye Giren Öğrenci': m.pusula.studentsWithExamCount,
    'Toplam Deneme Kaydı': m.pusula.totalExamRecords,
    'LGS Ort. Puan': m.pusula.lgsExamCount > 0 ? m.pusula.lgsAvgScore : 'Veri Girişi Yok',
    'LGS Toplam Net': m.pusula.lgsExamCount > 0 ? m.pusula.lgsAvgTotalNet : 'Veri Girişi Yok',
    'Türkçe Net': m.pusula.lgsExamCount > 0 ? m.pusula.lgsSubjects.tur : '—',
    'Matematik Net': m.pusula.lgsExamCount > 0 ? m.pusula.lgsSubjects.mat : '—',
    'Fen Net': m.pusula.lgsExamCount > 0 ? m.pusula.lgsSubjects.fen : '—',
    'İnkılap/Sos. Net': m.pusula.lgsExamCount > 0 ? m.pusula.lgsSubjects.sos : '—',
    'Din K. Net': m.pusula.lgsExamCount > 0 ? m.pusula.lgsSubjects.din : '—',
    'İngilizce Net': m.pusula.lgsExamCount > 0 ? m.pusula.lgsSubjects.ing : '—',
    'TYT Ort. Net': m.pusula.tytExamCount > 0 ? m.pusula.tytAvgNet : '—',
    'AYT Ort. Net': m.pusula.aytExamCount > 0 ? m.pusula.aytAvgNet : '—',
    'Koçluk Notu': m.pusula.coachingNoteCount,
    'Yazılı Sınav Sayısı': m.writtenExams.examCount,
    'Yazılı Puan Ort.': m.writtenExams.examCount > 0 ? m.writtenExams.avgScore : 'Veri Girişi Yok',
    'Yazılı Başarı (>=50) %': m.writtenExams.examCount > 0 ? m.writtenExams.passRate : '—',
    'Öğrenci Dönütü': m.writtenExams.feedbackCount,
    'Eksik Kazanım Sayısı': m.writtenExams.outcomeGaps.length,
  }));
  const wsPusula = XLSX.utils.json_to_sheet(pusulaRows);
  autoFitColumns(wsPusula, pusulaRows);
  XLSX.utils.book_append_sheet(wb, wsPusula, 'Pusula');

  // -----------------------------------------------------------------------
  // SHEET 7: Rahle
  // -----------------------------------------------------------------------
  const sortedRahle = sortSchoolsDataFirst(
    metricsList,
    (m) => m.rahle.hasData,
    (m) => m.rahle.totalMemorizedPages + m.rahle.hafizCandidateCount * 10
  );
  const rahleRows = sortedRahle.map((m) => ({
    'Okul Adı': m.schoolName,
    'İlçe': m.districtName,
    'Okul Türü': m.schoolLevelLabel,
    'Durum': m.rahle.hasData ? 'Veri Var' : 'Veri Girişi Yok',
    'Hafız Adayı': m.rahle.hafizCandidateCount,
    'Aktif Profil': m.rahle.activeProfileCount,
    'Ort. Tamamlanan Cüz': m.rahle.activeProfileCount > 0 ? m.rahle.avgCompletedJuz : 'Veri Girişi Yok',
    'Toplam Ezber Sayfa': m.rahle.totalMemorizedPages,
    'Çiğ': m.rahle.cigCount,
    'Pişkin': m.rahle.piskinCount,
    'Dönüş': m.rahle.donusCount,
    'İcazet': m.rahle.icazetCount,
    'Toplam Verilen Ders': m.rahle.totalLessonsGiven,
    'Ort. Ders Puanı': m.rahle.avgLessonScore > 0 ? m.rahle.avgLessonScore : 'Veri Girişi Yok',
    'Sure/Dua Takip Öğrenci': m.rahle.sureDuaStudentCount,
    'Sure/Dua Tamamlama %': m.rahle.sureDuaStudentCount > 0 ? m.rahle.sureDuaCompletionRate : 'Veri Girişi Yok',
    'Yüzünden Hazırlık Öğrenci': m.rahle.yuzundenStudentCount,
    'Yüzünden İlerleme %': m.rahle.yuzundenStudentCount > 0 ? m.rahle.yuzundenPrepRate : 'Veri Girişi Yok',
  }));
  const wsRahle = XLSX.utils.json_to_sheet(rahleRows);
  autoFitColumns(wsRahle, rahleRows);
  XLSX.utils.book_append_sheet(wb, wsRahle, 'Rahle');

  // -----------------------------------------------------------------------
  // SHEET 8: Risk ve Pasif Okullar
  // -----------------------------------------------------------------------
  const sortedRiskAndPassive = [...metricsList].sort((a, b) => {
    const evalA = evaluateSchoolBenchmarks(a, benchmarks);
    const evalB = evaluateSchoolBenchmarks(b, benchmarks);
    const priorityScore = (m: SchoolRealMetrics, evalR: ReturnType<typeof evaluateSchoolBenchmarks>) => {
      let s = 0;
      if (m.attendanceAndGuidance.attentionLevel === 'Öncelikli') s += 400;
      else if (m.attendanceAndGuidance.attentionLevel === 'Takip Önerilir') s += 200;
      if (evalR.isBelowAnyTarget) s += 150 + evalR.belowCount * 30;
      if (isSchoolPassive(m, 30)) s += 120;
      else if (isSchoolPassive(m, 15)) s += 80;
      s += m.attendanceAndGuidance.surekliDevamsizCount * 5 + m.attendanceAndGuidance.redCardCount * 4;
      return s;
    };
    const diff = priorityScore(b, evalB) - priorityScore(a, evalA);
    if (diff !== 0) return diff;
    return a.schoolName.localeCompare(b.schoolName, 'tr');
  });

  const riskAndPassiveRows = sortedRiskAndPassive.map((m) => {
    const evalRes = evaluateSchoolBenchmarks(m, benchmarks);
    const passive15 = isSchoolPassive(m, 15);
    const passive30 = isSchoolPassive(m, 30);
    return {
      'Okul Adı': m.schoolName,
      'İlçe': m.districtName,
      'Okul Türü': m.schoolLevelLabel,
      'Okul Müdürü': m.schoolPrincipal || '—',
      'Takip Düzeyi': m.attendanceAndGuidance.attentionLevel,
      'Pasiflik Durumu': !m.lastDataEntryAt
        ? 'Hiç Veri Girişi Yok'
        : passive30
        ? '30+ Gün Pasif'
        : passive15
        ? '15+ Gün Pasif'
        : 'Güncel',
      'Son Veri Girişi': formatLastDataEntry(m.lastDataEntryAt, m.daysSinceLastEntry),
      'Veri Doluluk %': m.dataCompletenessRate,
      'Devam Eden': m.attendanceAndGuidance.devamEdenCount,
      'Sürekli Devamsız': m.attendanceAndGuidance.surekliDevamsizCount,
      'Kayıt Donduran': m.attendanceAndGuidance.kayitDondurduCount,
      'Nakil': m.attendanceAndGuidance.nakilCount,
      'Devamsızlık %': m.attendanceAndGuidance.trackedAttendanceCount > 0 ? m.attendanceAndGuidance.absenteeismRate : 'Veri Girişi Yok',
      'Devamsızlık Hedef Durumu': benchmarkStatusLabel(evalRes.absenteeism),
      'Yeşil Kart (+)': m.attendanceAndGuidance.greenCardCount,
      'Sarı Kart': m.attendanceAndGuidance.yellowCardCount,
      'Kırmızı Kart': m.attendanceAndGuidance.redCardCount,
      'Rehberlik Formu': m.attendanceAndGuidance.guidanceFormCount,
      'Rehberlik Yanıtı': m.attendanceAndGuidance.guidanceResponseCount,
      'Hedef Altı Alanlar': evalRes.belowLabels.length > 0 ? evalRes.belowLabels.join(' | ') : '—',
      'Değerlendirme': m.attendanceAndGuidance.attentionReason,
    };
  });
  const wsRiskPassive = XLSX.utils.json_to_sheet(riskAndPassiveRows);
  autoFitColumns(wsRiskPassive, riskAndPassiveRows);
  XLSX.utils.book_append_sheet(wb, wsRiskPassive, 'Risk ve Pasif Okullar');

  const fileName = `${sanitizeFilenameTitle(orgTitle)}_Rapor_${getDateStamp()}.xlsx`;
  XLSX.writeFile(wb, fileName);
  return fileName;
}

// =========================================================================
// SINGLE-SCHOOL EXCEL EXPORT (DYNAMICALLY LOADS `xlsx`)
// =========================================================================

export async function exportSingleSchoolExcel(m: SchoolRealMetrics, orgTitle: string): Promise<string> {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();

  const overviewRows = [
    { 'Alan': 'Bağlı Birim', 'Değer': orgTitle },
    { 'Alan': 'Okul Adı', 'Değer': m.schoolName },
    { 'Alan': 'İlçe', 'Değer': m.districtName },
    { 'Alan': 'Okul Türü', 'Değer': m.schoolLevelLabel },
    { 'Alan': 'Okul Müdürü', 'Değer': m.schoolPrincipal || '—' },
    { 'Alan': 'Toplam Öğrenci', 'Değer': m.studentCount },
    { 'Alan': 'Toplam Öğretmen', 'Değer': m.teacherCount },
    { 'Alan': 'Toplam Şube', 'Değer': m.classCount },
    { 'Alan': 'Veri Doluluk / Aktiflik Oranı', 'Değer': `%${m.dataCompletenessRate} (${m.activeProjectsWithDataCount}/${m.activeProjectsTotalCount} aktif modül)` },
    { 'Alan': 'Son Veri Girişi Tarihi', 'Değer': formatLastDataEntry(m.lastDataEntryAt, m.daysSinceLastEntry) },
    { 'Alan': 'Aktif Veri Alanları', 'Değer': m.dataModules.length > 0 ? m.dataModules.join(', ') : 'Veri Girişi Yok' },
    { 'Alan': 'LGS Ortalama Puanı', 'Değer': m.pusula.lgsExamCount > 0 ? m.pusula.lgsAvgScore : 'Veri Girişi Yok' },
    { 'Alan': 'LGS Ortalama Toplam Net', 'Değer': m.pusula.lgsExamCount > 0 ? m.pusula.lgsAvgTotalNet : 'Veri Girişi Yok' },
    { 'Alan': 'Yazılı Sınav Ortalaması', 'Değer': m.writtenExams.examCount > 0 ? m.writtenExams.avgScore : 'Veri Girişi Yok' },
    { 'Alan': 'Kelimelik Toplam Doğru', 'Değer': m.alim.kelimelikTotalCorrect },
    { 'Alan': 'Makale Okulu Gönderimi', 'Değer': m.alim.makaleSubmissionCount },
    { 'Alan': 'Edebiyat Tamamlanan Eser/Etkinlik', 'Değer': m.alim.edebiyatCompletedCount },
    { 'Alan': 'Hızlı Okuma Ortalama WPM', 'Değer': m.alim.hizliOkumaStudentCount > 0 ? m.alim.hizliOkumaAvgWpm : 'Veri Girişi Yok' },
    { 'Alan': 'MİT Tanılama / Matematik Ort.', 'Değer': m.alim.mitDiagnosticStudentCount > 0 || m.alim.mitMathScoredItems > 0 ? `%${m.alim.mitDiagnosticCompletionRate} / %${m.alim.mitMathSuccessAvg}` : 'Veri Girişi Yok' },
    { 'Alan': 'BEP Öğrenci / Hedef Tamamlama', 'Değer': m.alim.bepTotalGoals > 0 ? `${m.alim.bepStudentCount} / %${m.alim.bepCompletionRate}` : 'Veri Girişi Yok' },
    { 'Alan': 'ARİF Erdem Faaliyeti / Ödev Oranı', 'Değer': m.arif.homeworkTotalRecords > 0 ? `${m.arif.erdemActivityCount} / %${m.arif.homeworkRate}` : `${m.arif.erdemActivityCount} / Veri Girişi Yok` },
    { 'Alan': 'RAHLE Hafız Adayı / Ort. Cüz', 'Değer': m.rahle.activeProfileCount > 0 ? `${m.rahle.hafizCandidateCount} / ${m.rahle.avgCompletedJuz}` : 'Veri Girişi Yok' },
    { 'Alan': 'RAHLE Sure-Dua % / Yüzünden %', 'Değer': m.rahle.sureDuaStudentCount > 0 || m.rahle.yuzundenStudentCount > 0 ? `%${m.rahle.sureDuaCompletionRate} / %${m.rahle.yuzundenPrepRate}` : 'Veri Girişi Yok' },
    { 'Alan': 'Sürekli Devamsız / Kayıt Donduran / Nakil', 'Değer': `${m.attendanceAndGuidance.surekliDevamsizCount} / ${m.attendanceAndGuidance.kayitDondurduCount} / ${m.attendanceAndGuidance.nakilCount}` },
    { 'Alan': 'Davranış Kartları (Yeşil / Sarı / Kırmızı)', 'Değer': `${m.attendanceAndGuidance.greenCardCount} / ${m.attendanceAndGuidance.yellowCardCount} / ${m.attendanceAndGuidance.redCardCount}` },
    { 'Alan': 'Rehberlik Form / Yanıt', 'Değer': `${m.attendanceAndGuidance.guidanceFormCount} / ${m.attendanceAndGuidance.guidanceResponseCount}` },
  ];
  const wsOverview = XLSX.utils.json_to_sheet(overviewRows);
  autoFitColumns(wsOverview, overviewRows);
  XLSX.utils.book_append_sheet(wb, wsOverview, 'Okul Özeti');

  if (m.pusula.examBreakdowns.length > 0) {
    const examRows = m.pusula.examBreakdowns.map((e) => ({
      'Sınav Adı': e.examName,
      'Tür': e.type,
      'Tarih': e.date || '—',
      'Katılımcı': e.participantCount,
      'Ort. Puan': e.avgScore,
      'Ort. Toplam Net': e.avgTotalNet,
      'Türkçe': e.subjects.tur,
      'Matematik': e.subjects.mat,
      'Fen': e.subjects.fen,
      'İnkılap': e.subjects.sos,
      'Din': e.subjects.din,
      'İngilizce': e.subjects.ing,
    }));
    const wsExams = XLSX.utils.json_to_sheet(examRows);
    autoFitColumns(wsExams, examRows);
    XLSX.utils.book_append_sheet(wb, wsExams, 'Deneme Sınavları');
  }

  if (m.writtenExams.exams.length > 0) {
    const wRows = m.writtenExams.exams.map((ex) => ({
      'Ders': ex.subject,
      'Sınıf': ex.className,
      'Sınav': ex.examNumber,
      'Öğretmen': ex.teacherName || '—',
      'Giren': ex.enteredCount,
      'Girmeyen': ex.absentCount,
      'Ortalama': ex.avgScore,
      'Başarı (>=50) %': ex.passRate,
      'Kazanım Sayısı': ex.outcomeCount,
    }));
    const wsWritten = XLSX.utils.json_to_sheet(wRows);
    autoFitColumns(wsWritten, wRows);
    XLSX.utils.book_append_sheet(wb, wsWritten, 'Yazılı Sınavlar');
  }

  if (m.writtenExams.outcomeGaps.length > 0) {
    const gRows = m.writtenExams.outcomeGaps.map((g, idx) => ({
      'Sıra': idx + 1,
      'Ders': g.subject,
      'Sınıf': g.className,
      'Kazanım': g.outcome,
      'Başarı %': g.avgRate,
      'Öğrenci': g.studentCount,
    }));
    const wsGaps = XLSX.utils.json_to_sheet(gRows);
    autoFitColumns(wsGaps, gRows);
    XLSX.utils.book_append_sheet(wb, wsGaps, 'Eksik Kazanımlar');
  }

  const fileName = `${sanitizeFilenameTitle(m.schoolName)}_Okul_Karnesi_${getDateStamp()}.xlsx`;
  XLSX.writeFile(wb, fileName);
  return fileName;
}

// =========================================================================
// OFFICIAL A4 BRIEFING PDF EXPORT (DYNAMICALLY LOADS `jspdf` + `html-to-image`)
// =========================================================================

const PDF_FONT_FAMILY =
  "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

function buildBadgeHtml(text: string, tone: 'emerald' | 'amber' | 'rose' | 'slate'): string {
  const styles: Record<string, string> = {
    emerald: 'background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;',
    amber: 'background:#fffbeb;color:#b45309;border:1px solid #fde68a;',
    rose: 'background:#fff1f2;color:#be123c;border:1px solid #fecdd3;',
    slate: 'background:#f1f5f9;color:#475569;border:1px solid #e2e8f0;',
  };
  return `<span style="display:inline-block;padding:2px 6px;border-radius:4px;font-size:9px;font-weight:700;line-height:1.2;white-space:nowrap;${styles[tone]}">${escapeHtml(text)}</span>`;
}

function createOffscreenBlock(html: string): HTMLDivElement {
  const el = document.createElement('div');
  el.style.width = '794px';
  el.style.boxSizing = 'border-box';
  el.style.background = '#ffffff';
  el.style.color = '#0f172a';
  el.style.fontFamily = PDF_FONT_FAMILY;
  el.style.padding = '0';
  el.innerHTML = html;
  return el;
}

export async function exportRegionalBriefingPdf(payload: RegionalExportPayload): Promise<string> {
  const [jspdfMod, htmlToImageMod] = await Promise.all([
    import('jspdf'),
    import('html-to-image'),
  ]);
  const JsPDFCtor = (jspdfMod as any).jsPDF || (jspdfMod as any).default;
  const { toPng } = htmlToImageMod;

  const {
    orgTitle,
    roleLabel,
    scopeLabel,
    periodLabel,
    activeFiltersSummary,
    isProvincial,
    metricsList,
    districtSummaries,
    macro,
    executiveBrief,
    benchmarks,
    passiveThresholdDays,
    preparedByName,
    preparedByTitle,
  } = payload;

  const reportDateTime = formatDisplayDateTime();
  const reportDateShort = formatDisplayDateShort();

  // Sort schools for briefing table (data-first)
  const sortedSchools = sortSchoolsDataFirst(
    metricsList,
    (m) => m.hasAnyData,
    (m) => m.dataCompletenessRate * 100 + m.activeDataModuleCount * 50 + m.studentCount * 0.01
  );

  // Collect Risky, Below-Benchmark & Passive schools for dedicated summary table
  const attentionSchools = metricsList
    .map((m) => {
      const evalRes = evaluateSchoolBenchmarks(m, benchmarks);
      const isPassive = isSchoolPassive(m, passiveThresholdDays);
      const isPassive15 = isSchoolPassive(m, 15);
      const isAttRisk =
        m.attendanceAndGuidance.attentionLevel === 'Öncelikli' ||
        m.attendanceAndGuidance.attentionLevel === 'Takip Önerilir';
      const reasons: string[] = [];
      if (isAttRisk) {
        reasons.push(`${m.attendanceAndGuidance.attentionLevel}: ${m.attendanceAndGuidance.attentionReason}`);
      }
      if (evalRes.belowLabels.length > 0) {
        reasons.push(`Hedef Altı (${evalRes.belowLabels.join(', ')})`);
      }
      if (isPassive || isPassive15) {
        reasons.push(
          !m.lastDataEntryAt
            ? 'Hiç veri girişi yapılmamış'
            : `${m.daysSinceLastEntry} gündür veri girişi yok`
        );
      }
      const severity =
        (m.attendanceAndGuidance.attentionLevel === 'Öncelikli' ? 300 : 0) +
        (m.attendanceAndGuidance.attentionLevel === 'Takip Önerilir' ? 150 : 0) +
        evalRes.belowCount * 60 +
        (isPassive15 ? 80 : 0);
      return {
        school: m,
        evalRes,
        isPassive: isPassive || isPassive15,
        isAttRisk,
        reasons,
        severity,
      };
    })
    .filter((item) => item.reasons.length > 0)
    .sort((a, b) => b.severity - a.severity || a.school.schoolName.localeCompare(b.school.schoolName, 'tr'));

  const blocks: HTMLDivElement[] = [];

  // -----------------------------------------------------------------------
  // BLOCK 1: OFFICIAL LETTERHEAD + KPI SUMMARY TABLE
  // -----------------------------------------------------------------------
  const kpiCardsHtml = `
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:14px;">
      <div style="border:1px solid #cbd5e1;border-radius:10px;padding:10px 12px;background:#f8fafc;">
        <div style="font-size:9px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.05em;">Okul / Veri Giren</div>
        <div style="font-size:18px;font-weight:800;color:#0f172a;margin-top:4px;">${macro.schoolsWithDataCount} / ${macro.schoolCount}</div>
        <div style="font-size:10px;color:#475569;margin-top:2px;">Doluluk Ort: <strong>%${macro.avgDataCompletenessRate}</strong></div>
      </div>
      <div style="border:1px solid #cbd5e1;border-radius:10px;padding:10px 12px;background:#f8fafc;">
        <div style="font-size:9px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.05em;">Öğrenci / Öğretmen</div>
        <div style="font-size:18px;font-weight:800;color:#0f172a;margin-top:4px;">${macro.totalStudents.toLocaleString('tr-TR')}</div>
        <div style="font-size:10px;color:#475569;margin-top:2px;">${macro.totalTeachers.toLocaleString('tr-TR')} Öğretmen · ${macro.totalClasses.toLocaleString('tr-TR')} Şube</div>
      </div>
      <div style="border:1px solid #cbd5e1;border-radius:10px;padding:10px 12px;background:#f8fafc;">
        <div style="font-size:9px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.05em;">LGS &amp; Yazılı Ort.</div>
        <div style="font-size:18px;font-weight:800;color:#0f172a;margin-top:4px;">${
          macro.lgsDataSchools > 0 ? macro.avgLgsScore.toFixed(1) : '—'
        } <span style="font-size:11px;font-weight:600;color:#64748b;">/ ${
          macro.writtenExamDataSchools > 0 ? macro.avgWrittenScore.toFixed(1) : '—'
        }</span></div>
        <div style="font-size:10px;color:#475569;margin-top:2px;">${macro.lgsDataSchools} LGS · ${macro.totalWrittenExams} Yazılı</div>
      </div>
      <div style="border:1px solid #cbd5e1;border-radius:10px;padding:10px 12px;background:#f8fafc;">
        <div style="font-size:9px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.05em;">Risk &amp; Pasif Okul</div>
        <div style="font-size:18px;font-weight:800;color:${
          executiveBrief.criticalSupportCount > 0 || executiveBrief.passive15Count > 0 ? '#be123c' : '#047857'
        };margin-top:4px;">${executiveBrief.criticalSupportCount} <span style="font-size:11px;font-weight:600;color:#64748b;">/ ${executiveBrief.passive15Count} pasif</span></div>
        <div style="font-size:10px;color:#475569;margin-top:2px;">${macro.totalSurekliDevamsiz} Devamsız · ${macro.totalRedCards} Kır. Kart</div>
      </div>
    </div>
  `;

  const kpiSummaryTableHtml = `
    <table style="width:100%;border-collapse:collapse;margin-top:12px;font-size:10px;">
      <thead>
        <tr style="background:#0f172a;color:#ffffff;">
          <th style="padding:6px 8px;text-align:left;font-weight:700;border:1px solid #0f172a;">Modül / Gösterge Alanı</th>
          <th style="padding:6px 8px;text-align:left;font-weight:700;border:1px solid #0f172a;">Gerçek Veri Özeti</th>
          <th style="padding:6px 8px;text-align:right;font-weight:700;border:1px solid #0f172a;width:110px;">Veri Giren Okul</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="padding:5px 8px;border:1px solid #e2e8f0;font-weight:700;color:#1e293b;">PUSULA · LGS, Deneme &amp; Yazılı</td>
          <td style="padding:5px 8px;border:1px solid #e2e8f0;color:#334155;">${
            macro.lgsDataSchools > 0 || macro.writtenExamDataSchools > 0
              ? `LGS Ort: ${macro.lgsDataSchools > 0 ? `${macro.avgLgsScore} puan (${macro.avgLgsNet} net)` : 'Veri Girişi Yok'} · Yazılı Ort: ${macro.writtenExamDataSchools > 0 ? `${macro.avgWrittenScore} (%${macro.avgWrittenPassRate} başarı)` : 'Veri Girişi Yok'} · Koçluk: ${macro.totalCoachedStudents} öğr.`
              : 'Veri Girişi Yok'
          }</td>
          <td style="padding:5px 8px;border:1px solid #e2e8f0;text-align:right;font-weight:700;">${macro.pusulaDataSchools} / ${macro.schoolCount}</td>
        </tr>
        <tr style="background:#f8fafc;">
          <td style="padding:5px 8px;border:1px solid #e2e8f0;font-weight:700;color:#1e293b;">ALİM · Okuryazarlık, MİT &amp; BEP</td>
          <td style="padding:5px 8px;border:1px solid #e2e8f0;color:#334155;">${
            macro.alimDataSchools > 0
              ? `Makale: ${macro.totalMakaleSubmissions} (%${macro.avgMakalePassRate}) · Hızlı Okuma: ${macro.hizliOkumaDataSchools > 0 ? `${macro.avgHizliOkumaWpm} WPM` : 'Veri Yok'} · Edebiyat: ${macro.totalEdebiyatCompleted} eser · MİT Tanı: %${macro.avgMitDiagnosticRate} · BEP: ${macro.bepDataSchools > 0 ? `%${macro.avgBepCompletionRate}` : 'Veri Yok'}`
              : 'Veri Girişi Yok'
          }</td>
          <td style="padding:5px 8px;border:1px solid #e2e8f0;text-align:right;font-weight:700;">${macro.alimDataSchools} / ${macro.schoolCount}</td>
        </tr>
        <tr>
          <td style="padding:5px 8px;border:1px solid #e2e8f0;font-weight:700;color:#1e293b;">ARİF · Değerler, Ödev &amp; Performans</td>
          <td style="padding:5px 8px;border:1px solid #e2e8f0;color:#334155;">${
            macro.arifDataSchools > 0
              ? `Ödev Tamamlama Ort: ${macro.homeworkDataSchools > 0 ? `%${macro.avgHomeworkRate}` : 'Veri Yok'} · Erdem Faaliyeti: ${macro.totalErdemActivities} · Genel Kültür: %${macro.avgGkRate} · Öğretmen Perf: ${macro.totalTeacherPerfActivities}`
              : 'Veri Girişi Yok'
          }</td>
          <td style="padding:5px 8px;border:1px solid #e2e8f0;text-align:right;font-weight:700;">${macro.arifDataSchools} / ${macro.schoolCount}</td>
        </tr>
        <tr style="background:#f8fafc;">
          <td style="padding:5px 8px;border:1px solid #e2e8f0;font-weight:700;color:#1e293b;">RAHLE · Hafızlık, Sure/Dua &amp; Yüzünden</td>
          <td style="padding:5px 8px;border:1px solid #e2e8f0;color:#334155;">${
            macro.rahleDataSchools > 0
              ? `Hafız Adayı: ${macro.totalHafizCandidates} · Ort. Cüz: ${macro.avgCompletedJuz} · İcazet: ${macro.totalIcazet} · Sure/Dua: %${macro.avgSureDuaCompletionRate} · Yüzünden: %${macro.avgYuzundenPrepRate}`
              : 'Veri Girişi Yok'
          }</td>
          <td style="padding:5px 8px;border:1px solid #e2e8f0;text-align:right;font-weight:700;">${macro.rahleDataSchools} / ${macro.schoolCount}</td>
        </tr>
        <tr>
          <td style="padding:5px 8px;border:1px solid #e2e8f0;font-weight:700;color:#1e293b;">Devam, Davranış Kartı &amp; Rehberlik</td>
          <td style="padding:5px 8px;border:1px solid #e2e8f0;color:#334155;">${
            macro.attendanceDataSchools > 0
              ? `Sürekli Devamsız: ${macro.totalSurekliDevamsiz} (%${macro.avgAbsenteeismRate}) · Kartlar: Yeşil ${macro.totalGreenCards} / Sarı ${macro.totalYellowCards} / Kırmızı ${macro.totalRedCards} · Rehberlik Yanıtı: ${macro.totalGuidanceResponses}`
              : 'Veri Girişi Yok'
          }</td>
          <td style="padding:5px 8px;border:1px solid #e2e8f0;text-align:right;font-weight:700;">${macro.attendanceDataSchools} / ${macro.schoolCount}</td>
        </tr>
      </tbody>
    </table>
  `;

  blocks.push(
    createOffscreenBlock(`
      <div style="border-bottom:2.5px solid #0f172a;padding-bottom:12px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;">
          <div>
            <div style="font-size:10px;font-weight:800;letter-spacing:0.12em;color:#475569;text-transform:uppercase;">
              T.C. · ${escapeHtml(roleLabel)}
            </div>
            <div style="font-size:21px;font-weight:900;color:#0f172a;letter-spacing:-0.02em;margin-top:3px;">
              ${escapeHtml(orgTitle)}
            </div>
            <div style="font-size:11px;font-weight:600;color:#334155;margin-top:2px;">
              Resmi Yönetici İzleme ve Brifing Raporu
            </div>
          </div>
          <div style="text-align:right;font-size:10px;color:#475569;line-height:1.5;flex-shrink:0;">
            <div><strong>Rapor Tarihi:</strong> ${escapeHtml(reportDateTime)}</div>
            <div><strong>Dönem:</strong> ${escapeHtml(periodLabel)}</div>
            <div><strong>Kapsam:</strong> ${escapeHtml(scopeLabel)}</div>
          </div>
        </div>
        <div style="margin-top:10px;padding:7px 10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;font-size:9.5px;color:#334155;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <span><strong>Aktif Filtreler:</strong> ${escapeHtml(activeFiltersSummary)}</span>
          <span><strong>Hedef Eşikleri:</strong> Ödev ≥ %${benchmarks.homeworkRate} · WPM ≥ ${benchmarks.hizliOkumaWpm} · BEP ≥ %${benchmarks.bepCompletionRate} · Devamsızlık ≤ %${benchmarks.absenteeismMaxRate}</span>
        </div>
      </div>
      ${kpiCardsHtml}
      ${kpiSummaryTableHtml}
    `)
  );

  // -----------------------------------------------------------------------
  // BLOCK 2: AUTOMATIC EXECUTIVE BRIEF SUMMARY ITEMS
  // -----------------------------------------------------------------------
  const topSchoolsHtml =
    executiveBrief.topSchools.length > 0
      ? executiveBrief.topSchools
          .map(
            (s, idx) => `
            <div style="display:flex;justify-content:space-between;align-items:center;padding:4px 0;border-bottom:${
              idx < executiveBrief.topSchools.length - 1 ? '1px dashed #e2e8f0' : 'none'
            };">
              <span style="font-size:10px;color:#0f172a;"><strong>${idx + 1}. ${escapeHtml(s.schoolName)}</strong> <span style="color:#64748b;">(${escapeHtml(s.districtName)})</span></span>
              <span style="font-size:9.5px;font-weight:700;color:#047857;">${s.compositeScore} puan · ${escapeHtml(s.highlight)}</span>
            </div>`
          )
          .join('')
      : `<div style="font-size:10px;color:#64748b;">Henüz sıralama için canlı okul verisi bulunmuyor.</div>`;

  blocks.push(
    createOffscreenBlock(`
      <div style="border:1px solid #cbd5e1;border-radius:10px;overflow:hidden;">
        <div style="background:#f1f5f9;padding:8px 12px;border-bottom:1px solid #cbd5e1;font-size:11px;font-weight:800;color:#0f172a;text-transform:uppercase;letter-spacing:0.04em;">
          Yönetici Özeti — Karar Destek Bulguları
        </div>
        <div style="display:grid;grid-template-columns:1.25fr 1fr;gap:12px;padding:12px;">
          <div style="border:1px solid #e2e8f0;border-radius:8px;padding:9px 11px;background:#ffffff;">
            <div style="font-size:9.5px;font-weight:800;color:#047857;text-transform:uppercase;margin-bottom:5px;">
              1. En Yüksek Performanslı İlk 3 Kurum
            </div>
            ${topSchoolsHtml}
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;">
            <div style="border:1px solid #fecdd3;border-radius:8px;padding:8px 10px;background:#fff1f2;">
              <div style="font-size:9.5px;font-weight:800;color:#9f1239;text-transform:uppercase;">
                2. Kritik Destek Gerektiren Kurumlar: ${executiveBrief.criticalSupportCount} Okul
              </div>
              <div style="font-size:10px;color:#881337;margin-top:3px;">
                En sık görülen neden: <strong>${escapeHtml(executiveBrief.topRiskReason)}</strong>${
                  executiveBrief.topRiskReasonCount > 0 ? ` (${executiveBrief.topRiskReasonCount} okul)` : ''
                }
              </div>
            </div>
            <div style="border:1px solid #fde68a;border-radius:8px;padding:8px 10px;background:#fffbeb;">
              <div style="font-size:9.5px;font-weight:800;color:#92400e;text-transform:uppercase;">
                3. Son 15 Günde Veri Girmeyen Okullar: ${executiveBrief.passive15Count} Okul
              </div>
              <div style="font-size:10px;color:#78350f;margin-top:3px;">
                4. Hedef Altı Kurum Sayısı: <strong>${executiveBrief.belowBenchmarkSchoolCount}</strong> / ${executiveBrief.evaluatedBenchmarkSchoolCount} değerlendirilen okul
              </div>
            </div>
          </div>
        </div>
      </div>
    `)
  );

  // -----------------------------------------------------------------------
  // BLOCK 3+: DISTRICT SCORECARD TABLE (PROVINCIAL ONLY, CHUNKED)
  // -----------------------------------------------------------------------
  if (isProvincial && districtSummaries.length > 0) {
    const districtChunks = chunkArray(districtSummaries, 16);
    districtChunks.forEach((chunk, chunkIdx) => {
      const startRank = chunkIdx * 16;
      const rowsHtml = chunk
        .map(
          (d, i) => `
          <tr style="background:${i % 2 === 1 ? '#f8fafc' : '#ffffff'};">
            <td style="padding:5px 6px;border:1px solid #e2e8f0;text-align:center;font-weight:700;color:#64748b;">${startRank + i + 1}</td>
            <td style="padding:5px 6px;border:1px solid #e2e8f0;font-weight:700;color:#0f172a;">${escapeHtml(d.name)}</td>
            <td style="padding:5px 6px;border:1px solid #e2e8f0;text-align:right;">${d.schoolsWithData}/${d.schools.length} (%${d.activeDataSchoolRate})</td>
            <td style="padding:5px 6px;border:1px solid #e2e8f0;text-align:right;">${d.studentCount.toLocaleString('tr-TR')} / ${d.teacherCount}</td>
            <td style="padding:5px 6px;border:1px solid #e2e8f0;text-align:right;">${d.arifDataSchools > 0 ? `%${d.avgArifHomeworkRate}` : '—'}</td>
            <td style="padding:5px 6px;border:1px solid #e2e8f0;text-align:right;">${d.alimDataSchools > 0 ? `%${d.avgAlimMakalePassRate}` : '—'}</td>
            <td style="padding:5px 6px;border:1px solid #e2e8f0;text-align:right;">${d.lgsSchoolCount > 0 ? d.avgLgsScore.toFixed(1) : '—'}</td>
            <td style="padding:5px 6px;border:1px solid #e2e8f0;text-align:right;">${d.rahleDataSchools > 0 ? `${d.avgCompletedJuz} Cüz` : '—'}</td>
            <td style="padding:5px 6px;border:1px solid #e2e8f0;text-align:right;font-weight:700;color:${d.passive15DaysCount > 0 ? '#b45309' : '#047857'};">${d.passive15DaysCount}</td>
          </tr>`
        )
        .join('');

      blocks.push(
        createOffscreenBlock(`
          <div>
            <div style="font-size:11px;font-weight:800;color:#0f172a;text-transform:uppercase;letter-spacing:0.04em;margin-bottom:6px;display:flex;justify-content:space-between;">
              <span>İlçe Bazlı Karşılaştırma Karnesi${districtChunks.length > 1 ? ` (Bölüm ${chunkIdx + 1}/${districtChunks.length})` : ''}</span>
              <span style="font-size:9.5px;font-weight:600;color:#64748b;">Toplam ${districtSummaries.length} İlçe</span>
            </div>
            <table style="width:100%;border-collapse:collapse;font-size:9.5px;">
              <thead>
                <tr style="background:#1e293b;color:#ffffff;">
                  <th style="padding:6px 6px;border:1px solid #1e293b;width:28px;">#</th>
                  <th style="padding:6px 6px;border:1px solid #1e293b;text-align:left;">İlçe</th>
                  <th style="padding:6px 6px;border:1px solid #1e293b;text-align:right;">Aktif Okul</th>
                  <th style="padding:6px 6px;border:1px solid #1e293b;text-align:right;">Öğr. / Öğrt.</th>
                  <th style="padding:6px 6px;border:1px solid #1e293b;text-align:right;">ARİF Ödev</th>
                  <th style="padding:6px 6px;border:1px solid #1e293b;text-align:right;">ALİM Mak.</th>
                  <th style="padding:6px 6px;border:1px solid #1e293b;text-align:right;">LGS Ort.</th>
                  <th style="padding:6px 6px;border:1px solid #1e293b;text-align:right;">RAHLE</th>
                  <th style="padding:6px 6px;border:1px solid #1e293b;text-align:right;">Pasif (15g)</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        `)
      );
    });
  }

  // -----------------------------------------------------------------------
  // BLOCK 4+: SCHOOL RANKING TABLE (CHUNKED IN GROUPS OF 15)
  // -----------------------------------------------------------------------
  const schoolChunks = chunkArray(sortedSchools, 15);
  schoolChunks.forEach((chunk, chunkIdx) => {
    const startRank = chunkIdx * 15;
    const rowsHtml = chunk
      .map((m, i) => {
        const evalRes = evaluateSchoolBenchmarks(m, benchmarks);
        const homeworkCell =
          m.arif.homeworkTotalRecords > 0
            ? buildBadgeHtml(`%${m.arif.homeworkRate}`, evalRes.homework === 'above' ? 'emerald' : 'amber')
            : '<span style="color:#94a3b8;">—</span>';
        const wpmCell =
          m.alim.hizliOkumaStudentCount > 0
            ? buildBadgeHtml(`${m.alim.hizliOkumaAvgWpm}`, evalRes.hizliOkuma === 'above' ? 'emerald' : 'amber')
            : '<span style="color:#94a3b8;">—</span>';
        const attCell =
          m.attendanceAndGuidance.trackedAttendanceCount > 0
            ? buildBadgeHtml(
                `%${m.attendanceAndGuidance.absenteeismRate}`,
                evalRes.absenteeism === 'above' ? 'emerald' : 'rose'
              )
            : '<span style="color:#94a3b8;">—</span>';

        return `
          <tr style="background:${i % 2 === 1 ? '#f8fafc' : '#ffffff'};">
            <td style="padding:5px 5px;border:1px solid #e2e8f0;text-align:center;font-weight:700;color:#64748b;">${startRank + i + 1}</td>
            <td style="padding:5px 6px;border:1px solid #e2e8f0;">
              <div style="font-weight:700;color:#0f172a;">${escapeHtml(m.schoolName)}</div>
              <div style="font-size:8.5px;color:#64748b;">${escapeHtml(m.districtName)} · ${escapeHtml(m.schoolLevelLabel)}</div>
            </td>
            <td style="padding:5px 5px;border:1px solid #e2e8f0;text-align:right;font-weight:600;">${m.studentCount}</td>
            <td style="padding:5px 5px;border:1px solid #e2e8f0;text-align:right;font-weight:700;color:${
              m.dataCompletenessRate >= 75 ? '#047857' : m.dataCompletenessRate > 0 ? '#b45309' : '#94a3b8'
            };">%${m.dataCompletenessRate}</td>
            <td style="padding:5px 5px;border:1px solid #e2e8f0;text-align:right;font-size:8.5px;color:#475569;">${escapeHtml(
              formatLastDataEntryDateOnly(m.lastDataEntryAt)
            )}</td>
            <td style="padding:5px 5px;border:1px solid #e2e8f0;text-align:right;">${
              m.pusula.lgsExamCount > 0 ? m.pusula.lgsAvgScore.toFixed(1) : '<span style="color:#94a3b8;">—</span>'
            }</td>
            <td style="padding:5px 5px;border:1px solid #e2e8f0;text-align:right;">${
              m.writtenExams.examCount > 0 ? m.writtenExams.avgScore.toFixed(1) : '<span style="color:#94a3b8;">—</span>'
            }</td>
            <td style="padding:5px 5px;border:1px solid #e2e8f0;text-align:center;">${homeworkCell}</td>
            <td style="padding:5px 5px;border:1px solid #e2e8f0;text-align:center;">${wpmCell}</td>
            <td style="padding:5px 5px;border:1px solid #e2e8f0;text-align:center;">${attCell}</td>
          </tr>`;
      })
      .join('');

    blocks.push(
      createOffscreenBlock(`
        <div>
          <div style="font-size:11px;font-weight:800;color:#0f172a;text-transform:uppercase;letter-spacing:0.04em;margin-bottom:6px;display:flex;justify-content:space-between;">
            <span>Kurum Performans ve Veri Doluluk Sıralaması${schoolChunks.length > 1 ? ` (Bölüm ${chunkIdx + 1}/${schoolChunks.length})` : ''}</span>
            <span style="font-size:9.5px;font-weight:600;color:#64748b;">${sortedSchools.length} Okul · Verisi Olanlar Üstte</span>
          </div>
          <table style="width:100%;border-collapse:collapse;font-size:9px;">
            <thead>
              <tr style="background:#0f172a;color:#ffffff;">
                <th style="padding:6px 5px;border:1px solid #0f172a;width:26px;">#</th>
                <th style="padding:6px 6px;border:1px solid #0f172a;text-align:left;">Okul / İlçe / Tür</th>
                <th style="padding:6px 5px;border:1px solid #0f172a;text-align:right;">Öğr.</th>
                <th style="padding:6px 5px;border:1px solid #0f172a;text-align:right;">Doluluk</th>
                <th style="padding:6px 5px;border:1px solid #0f172a;text-align:right;">Son Veri</th>
                <th style="padding:6px 5px;border:1px solid #0f172a;text-align:right;">LGS</th>
                <th style="padding:6px 5px;border:1px solid #0f172a;text-align:right;">Yazılı</th>
                <th style="padding:6px 5px;border:1px solid #0f172a;text-align:center;">Ödev %</th>
                <th style="padding:6px 5px;border:1px solid #0f172a;text-align:center;">WPM</th>
                <th style="padding:6px 5px;border:1px solid #0f172a;text-align:center;">Devams.</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      `)
    );
  });

  // -----------------------------------------------------------------------
  // BLOCK 5+: RISKY, BELOW-BENCHMARK & PASSIVE SCHOOLS SUMMARY
  // -----------------------------------------------------------------------
  if (attentionSchools.length === 0) {
    blocks.push(
      createOffscreenBlock(`
        <div style="border:1px solid #a7f3d0;background:#ecfdf5;border-radius:10px;padding:11px 14px;">
          <div style="font-size:11px;font-weight:800;color:#065f46;text-transform:uppercase;">
            Riskli, Hedef Altı ve Pasif Okullar Özeti
          </div>
          <div style="font-size:10px;color:#047857;margin-top:4px;">
            Seçili kapsamda kritik risk uyarısı, hedef eşiği altında kalan gösterge veya son 15 günde pasif kalan okul tespit edilmemiştir.
          </div>
        </div>
      `)
    );
  } else {
    const attentionChunks = chunkArray(attentionSchools, 14);
    attentionChunks.forEach((chunk, chunkIdx) => {
      const rowsHtml = chunk
        .map(
          (item, i) => `
          <tr style="background:${i % 2 === 1 ? '#fff7f7' : '#ffffff'};">
            <td style="padding:5px 6px;border:1px solid #e2e8f0;font-weight:700;color:#0f172a;">
              ${escapeHtml(item.school.schoolName)}
              <div style="font-size:8.5px;font-weight:500;color:#64748b;">${escapeHtml(item.school.districtName)}${
                item.school.schoolPrincipal ? ` · Müdür: ${escapeHtml(item.school.schoolPrincipal)}` : ''
              }</div>
            </td>
            <td style="padding:5px 6px;border:1px solid #e2e8f0;text-align:center;">${buildBadgeHtml(
              item.isAttRisk
                ? item.school.attendanceAndGuidance.attentionLevel
                : item.evalRes.isBelowAnyTarget
                ? 'Hedef Altı'
                : 'Pasif',
              item.school.attendanceAndGuidance.attentionLevel === 'Öncelikli' ? 'rose' : 'amber'
            )}</td>
            <td style="padding:5px 6px;border:1px solid #e2e8f0;text-align:right;font-size:8.5px;color:#475569;">${escapeHtml(
              formatLastDataEntry(item.school.lastDataEntryAt, item.school.daysSinceLastEntry)
            )}</td>
            <td style="padding:5px 6px;border:1px solid #e2e8f0;font-size:9px;color:#334155;">${escapeHtml(
              item.reasons.join(' · ')
            )}</td>
          </tr>`
        )
        .join('');

      blocks.push(
        createOffscreenBlock(`
          <div>
            <div style="font-size:11px;font-weight:800;color:#9f1239;text-transform:uppercase;letter-spacing:0.04em;margin-bottom:6px;display:flex;justify-content:space-between;">
              <span>Riskli, Hedef Altı ve Pasif Okullar Özeti${attentionChunks.length > 1 ? ` (Bölüm ${chunkIdx + 1}/${attentionChunks.length})` : ''}</span>
              <span style="font-size:9.5px;font-weight:600;color:#64748b;">Toplam ${attentionSchools.length} Takip Edilecek Okul</span>
            </div>
            <table style="width:100%;border-collapse:collapse;font-size:9.5px;">
              <thead>
                <tr style="background:#881337;color:#ffffff;">
                  <th style="padding:6px 6px;border:1px solid #881337;text-align:left;width:28%;">Okul / İlçe</th>
                  <th style="padding:6px 6px;border:1px solid #881337;text-align:center;width:14%;">Durum</th>
                  <th style="padding:6px 6px;border:1px solid #881337;text-align:right;width:17%;">Son Veri Girişi</th>
                  <th style="padding:6px 6px;border:1px solid #881337;text-align:left;">Gerekçe / Öncelikli Takip Notu</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        `)
      );
    });
  }

  // -----------------------------------------------------------------------
  // FINAL BLOCK: OFFICIAL DATE & SIGNATURE / APPROVAL BLOCK
  // -----------------------------------------------------------------------
  const approvalTitle = isProvincial ? 'İl Millî Eğitim Müdürü' : 'İlçe Millî Eğitim Müdürü';
  blocks.push(
    createOffscreenBlock(`
      <div style="margin-top:8px;border-top:1.5px solid #cbd5e1;padding-top:14px;">
        <div style="font-size:9px;color:#64748b;margin-bottom:14px;">
          Bu resmi brifing raporu, bağlı kurumların canlı veritabanı kayıtlarından otomatik olarak derlenmiştir. Veri girişi yapılmayan modüller ortalamalara dahil edilmemiştir.
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:36px;">
          <div style="border:1px solid #e2e8f0;border-radius:10px;padding:12px 16px;text-align:center;min-height:105px;display:flex;flex-direction:column;justify-content:space-between;">
            <div>
              <div style="font-size:9.5px;font-weight:800;color:#475569;text-transform:uppercase;letter-spacing:0.08em;">DÜZENLEYEN</div>
              <div style="font-size:11px;font-weight:700;color:#0f172a;margin-top:6px;">${escapeHtml(
                preparedByName || '........................................'
              )}</div>
              <div style="font-size:9.5px;color:#64748b;margin-top:2px;">${escapeHtml(
                preparedByTitle || (isProvincial ? 'İl MEM Yöneticisi' : 'İlçe MEM Yöneticisi')
              )}</div>
            </div>
            <div style="font-size:9.5px;color:#475569;margin-top:26px;border-top:1px dashed #cbd5e1;padding-top:6px;">
              Tarih: ${escapeHtml(reportDateShort)} &nbsp;·&nbsp; İmza
            </div>
          </div>
          <div style="border:1px solid #cbd5e1;border-radius:10px;padding:12px 16px;text-align:center;min-height:105px;background:#f8fafc;display:flex;flex-direction:column;justify-content:space-between;">
            <div>
              <div style="font-size:9.5px;font-weight:800;color:#0f172a;text-transform:uppercase;letter-spacing:0.08em;">ONAYLAYAN</div>
              <div style="font-size:11px;font-weight:800;color:#0f172a;margin-top:6px;">${escapeHtml(approvalTitle)}</div>
              <div style="font-size:9.5px;color:#64748b;margin-top:2px;">${escapeHtml(orgTitle)}</div>
            </div>
            <div style="font-size:9.5px;color:#475569;margin-top:26px;border-top:1px dashed #94a3b8;padding-top:6px;">
              Tarih: ${escapeHtml(reportDateShort)} &nbsp;·&nbsp; Mühür / İmza
            </div>
          </div>
        </div>
      </div>
    `)
  );

  // Mount temporary off-screen host container to capture blocks cleanly as crisp UTF-8 PNGs
  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.left = '-10000px';
  host.style.top = '0';
  host.style.width = '794px';
  host.style.background = '#ffffff';
  host.style.pointerEvents = 'none';
  host.style.zIndex = '-1';
  document.body.appendChild(host);

  try {
    const pdf = new JsPDFCtor({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const pageWidth = pdf.internal.pageSize.getWidth(); // 210mm
    const pageHeight = pdf.internal.pageSize.getHeight(); // 297mm
    const marginX = 10;
    const marginTop = 10;
    const marginBottom = 14;
    const blockGap = 4.5;
    const maxRenderWidth = pageWidth - marginX * 2; // 190mm
    const maxRenderHeight = pageHeight - marginTop - marginBottom; // 273mm

    let cursorY = marginTop;

    for (let i = 0; i < blocks.length; i++) {
      const blockEl = blocks[i];
      host.innerHTML = '';
      host.appendChild(blockEl);

      // Let layout flush before rasterizing
      await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));

      const dataUrl = await toPng(blockEl, {
        quality: 1.0,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        skipFonts: true,
      });

      const imgProps = pdf.getImageProperties(dataUrl);
      let drawW = maxRenderWidth;
      let drawH = (imgProps.height * drawW) / imgProps.width;

      // Guard if a single block ever exceeds one full page height
      if (drawH > maxRenderHeight) {
        const scale = maxRenderHeight / drawH;
        drawH = maxRenderHeight;
        drawW = drawW * scale;
      }

      if (cursorY > marginTop && cursorY + drawH > pageHeight - marginBottom) {
        pdf.addPage();
        cursorY = marginTop;
      }

      const drawX = marginX + (maxRenderWidth - drawW) / 2;
      pdf.addImage(dataUrl, 'PNG', drawX, cursorY, drawW, drawH, undefined, 'FAST');
      cursorY += drawH + blockGap;
    }

    // Add clean ASCII-safe page numbers & date stamp footer on every page
    const totalPages = pdf.getNumberOfPages();
    const asciiOrg = sanitizeFilenameTitle(orgTitle).replace(/_/g, ' ');
    for (let p = 1; p <= totalPages; p++) {
      pdf.setPage(p);
      pdf.setDrawColor(226, 232, 240);
      pdf.setLineWidth(0.25);
      pdf.line(marginX, pageHeight - 10, pageWidth - marginX, pageHeight - 10);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(100, 116, 139);
      pdf.text(`${asciiOrg} - Resmi Brifing Raporu (${getDateStamp()})`, marginX, pageHeight - 6);
      pdf.text(`Sayfa ${p} / ${totalPages}`, pageWidth - marginX, pageHeight - 6, { align: 'right' });
    }

    const fileName = `${sanitizeFilenameTitle(orgTitle)}_Brifing_${getDateStamp()}.pdf`;
    pdf.save(fileName);
    return fileName;
  } finally {
    if (host.parentNode) {
      host.parentNode.removeChild(host);
    }
  }
}
