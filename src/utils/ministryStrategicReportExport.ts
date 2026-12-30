import type { WorkSheet } from 'xlsx';
import { Ministry9SectionReportData } from './educationDevelopmentCenterService';
import { sanitizeAcademicYearKey } from './okulGelisimService';

const PDF_FONT_FAMILY =
  "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

const sanitizeFilenameTitle = (str: string): string => {
  const cleaned = String(str || 'Il_MEM')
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
  return cleaned || 'Il_MEM';
};

const getDateStamp = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
};

const escapeHtml = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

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

const priorityTr = (p: 'yuksek' | 'orta' | 'izleme'): string =>
  p === 'yuksek' ? 'Yüksek Öncelik' : p === 'orta' ? 'Orta Öncelik' : 'İzleme';

// =========================================================================
// 9-SECTION STRATEGIC REPORT TO MINISTRY — EXCEL EXPORT (DYNAMIC `xlsx`)
// =========================================================================

export async function exportMinistry9SectionReportExcel(
  report: Ministry9SectionReportData
): Promise<string> {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();

  // Sheet 1: 1. İl Genel Görünüm & 8. Doğrulama Denetimi
  const s1: any[][] = [
    ['BAKANLIĞA 9 BAŞLIKLI İL EĞİTİM GELİŞİM STRATEJİK RAPORU'],
    [`İl: ${report.provinceName} | Dönem: ${report.academicYear} | Oluşturulma: ${report.generatedAt.slice(0, 16).replace('T', ' ')}`],
    [report.kvkkComplianceNotice],
    [],
    ['1. İL GENEL EĞİTİM VE DEĞERLENDİRME GÖRÜNÜMÜ', 'DEĞER'],
    ['Toplam İlçe Sayısı', report.section1ProvinceOverview.totalDistricts],
    ['Toplam Okul Sayısı', report.section1ProvinceOverview.totalSchools],
    ['ARİF-OKDS Değerlendirmesi Yapılan Okul', report.section1ProvinceOverview.evaluatedSchools],
    ['İl Komisyonu Doğrulanan Okul', report.section1ProvinceOverview.verifiedSchools],
    ['Bölge / Bakanlık Denetiminden Geçen Okul', report.section1ProvinceOverview.regionalAuditedSchools],
    ['Yıllık Okul Raporunu Tamamlayan Okul', report.section1ProvinceOverview.reportCompletedSchools],
    ['Ortalama Kurumsal Puan (400 Üzerinden)', report.section1ProvinceOverview.avgCoreTotal ?? 'Ölçülmedi'],
    ['Ortalama Güçlük Profili (Ayrı 60 Üzerinden)', report.section1ProvinceOverview.avgDifficultyScore ?? 'Ölçülmedi'],
    ['İlke Notu', report.section1ProvinceOverview.nonRankingNotice],
    [],
    ['8. İL KOMİSYONU DOĞRULAMA DENETİMİ VE VERİ KALİTESİ', 'DEĞER'],
    ['İl Doğrulaması Bekleyen Dosya', report.section8ProvincialVerificationAudit.awaitingProvincialVerification],
    ['İl Komisyonunca Doğrulanan Dosya', report.section8ProvincialVerificationAudit.provinciallyVerifiedCount],
    ['Düzeltme / İtiraz Sürecindeki Dosya', report.section8ProvincialVerificationAudit.revisionRequestedCount],
    ['Kanıt-Beyan Çelişkisi Kriter Sayısı', report.section8ProvincialVerificationAudit.contradictoryEvidenceCount],
    ['Açık Güvenlik / KVKK Özel Kaydı Olan Okul', report.section8ProvincialVerificationAudit.specialFlagCount],
    ...report.section8ProvincialVerificationAudit.auditFindings.map((f, idx) => [
      `Denetim Bulgusu ${idx + 1}`,
      f,
    ]),
  ];
  const ws1 = XLSX.utils.aoa_to_sheet(s1);
  autoFitAoaColumns(ws1, s1);
  XLSX.utils.book_append_sheet(wb, ws1, '1-8 Genel ve Denetim');

  // Sheet 2: 2. İlçe Değerlendirme Durumu & 3. İlçeler Arası Farklılıklar
  const s2: any[][] = [
    ['2. İLÇE DEĞERLENDİRME DURUMU VE 3. İLÇELER ARASI GELİŞİM / İHTİYAÇ FARKLILIKLARI'],
    [],
    [
      'İlçe',
      'Okul Sayısı',
      'Değerlendirilen',
      'İl Doğrulanan',
      'Rapor Tamam',
      'A Ort. (105)',
      'B Ort. (175)',
      'C Ort. (80)',
      'D Ort. (40)',
      'Kurumsal Ort. (400)',
      'Güçlük Ort. (Ayrı 60)',
      'Destek Gereken',
      'İl Talebi Sayısı',
      'Öncelikli Ortak İhtiyaç',
    ],
    ...report.section2DistrictEvaluationStatus.map((d) => [
      d.districtName,
      d.schoolCount,
      d.evaluatedCount,
      d.verifiedCount,
      d.reportCompletedCount,
      d.avgAreaA ?? '—',
      d.avgAreaB ?? '—',
      d.avgAreaC ?? '—',
      d.avgAreaD ?? '—',
      d.avgCoreTotal ?? '—',
      d.avgDifficultyScore ?? '—',
      d.supportRequiredCount,
      d.provincialEscalationCount,
      d.topNeedTitle,
    ]),
    [],
    ['3. İLÇELER ARASI FARKLILIK GÖZLEMLERİ'],
    ...report.section3InterDistrictDisparities.gapObservations.map((g, i) => [`${i + 1}.`, g]),
  ];
  const ws2 = XLSX.utils.aoa_to_sheet(s2);
  autoFitAoaColumns(ws2, s2);
  XLSX.utils.book_append_sheet(wb, ws2, '2-3 Ilce Farklilik');

  // Sheet 3: 4. Okul Türü Analizi & 5. Ortak Öğretmen/Öğretim İhtiyaçları
  const s3: any[][] = [
    ['4. OKUL TÜRLERİNE GÖRE ANALİZ (İLKOKUL / ORTAOKUL / İHO / LİSE)'],
    [],
    [
      'Okul Türü',
      'Okul Sayısı',
      'Değerlendirilen',
      'A Ort.',
      'B Ort.',
      'C Ort.',
      'D Ort.',
      'Kurumsal Ort. (400)',
      'Güçlük Ort. (Ayrı 60)',
      'Destek Gereken',
      'Öne Çıkan İhtiyaç',
    ],
    ...report.section4SchoolTypeAnalysis.map((row) => [
      row.category,
      row.schoolCount,
      row.evaluatedCount,
      row.avgAreaA ?? '—',
      row.avgAreaB ?? '—',
      row.avgAreaC ?? '—',
      row.avgAreaD ?? '—',
      row.avgCoreTotal ?? '—',
      row.avgDifficultyScore ?? '—',
      row.supportRequiredCount,
      row.topNeedSummary,
    ]),
    [],
    ['5. ORTAK ÖĞRETMEN VE ÖĞRETİM İHTİYAÇLARI'],
    ['Kriter', 'Başlık', 'Etkilenen Okul Sayısı', 'Ort. Düzey (0-4)', 'Kademe', 'Önerilen Destek'],
    ...report.section5CommonTeacherInstructionNeeds.map((n) => [
      n.criterionCode,
      n.criterionTitle,
      n.affectedSchoolCount,
      n.avgLevel ?? '—',
      n.escalationTier === 'provincial_escalation' ? 'İl / Bakanlık Desteği' : 'İlçe Düzeyi',
      n.recommendedAction,
    ]),
  ];
  const ws3 = XLSX.utils.aoa_to_sheet(s3);
  autoFitAoaColumns(ws3, s3);
  XLSX.utils.book_append_sheet(wb, ws3, '4-5 Okul Turu ve Ihtiyac');

  // Sheet 4: 6. Güçlük Profili & İl Talepleri + 7. İyi Uygulamalar + 9. Bakanlık Önerileri
  const s4: any[][] = [
    ['6. YAPISAL GÜÇLÜK PROFİLİ (AYRI 60 PUAN) VE İL DESTEĞİ TALEPLERİ'],
    ['Yüksek Güçlük (>=30/60) Okul Sayısı', report.section6DifficultyProfileAndSupportPriorities.highDifficultySchoolCount],
    ['İl Geneli Ortalama Güçlük Puanı', report.section6DifficultyProfileAndSupportPriorities.avgDifficultyScore ?? '—'],
    [],
    ['Okul', 'İlçe', 'Sorun', 'Kanıt Özeti', 'Kaynak İhtiyacı', 'Sorumlu', 'İzleme Tarihi'],
    ...report.section6DifficultyProfileAndSupportPriorities.provincialEscalationItems.map((it) => [
      it.schoolName,
      it.districtName,
      it.problem,
      it.evidence,
      it.resourceNeed,
      it.responsible,
      it.monitoringDate,
    ]),
    [],
    ['7. YAYGINLAŞTIRILABİLİR İYİ UYGULAMALAR HAVUZU'],
    ['Başlık', 'Okul', 'İlçe', 'Okul Türü', 'Alan', 'Özet', 'Ölçülebilir Etki', 'Durum'],
    ...report.section7GoodPracticesPool.map((gp) => [
      gp.title,
      gp.schoolName,
      gp.districtName,
      gp.schoolType,
      gp.areaCode,
      gp.summary,
      gp.measurableImpact,
      gp.scalabilityStatus,
    ]),
    [],
    ['9. BAKANLIK POLİTİKA, YATIRIM VE MÜDAHALE ÖNERİLERİ'],
    ['Öncelik', 'Konu', 'Kanıt Dayanağı', 'Beklenen Sonuç', 'Kaynak İhtiyacı', 'Sorumlu Birim'],
    ...report.section9MinistryPolicyProposals.map((p) => [
      priorityTr(p.priority),
      p.topic,
      p.evidenceBasis,
      p.expectedOutcome,
      p.resourceRequirement,
      p.responsibleUnit,
    ]),
  ];
  const ws4 = XLSX.utils.aoa_to_sheet(s4);
  autoFitAoaColumns(ws4, s4);
  XLSX.utils.book_append_sheet(wb, ws4, '6-7-9 Destek ve Politika');

  const fileName = `Bakanlik_9_Baslikli_Stratejik_Rapor_${sanitizeFilenameTitle(
    report.provinceName
  )}_${sanitizeAcademicYearKey(report.academicYear)}_${getDateStamp()}.xlsx`;
  XLSX.writeFile(wb, fileName);
  return fileName;
}

// =========================================================================
// 9-SECTION STRATEGIC REPORT TO MINISTRY — CLEAN A4 PDF EXPORT
// =========================================================================

const buildPageShell = (
  report: Ministry9SectionReportData,
  pageNumber: number,
  totalPages: number,
  bodyHtml: string
): string => `
  <div style="width:794px;min-height:1123px;box-sizing:border-box;padding:34px 38px 30px;background:#ffffff;color:#0f172a;font-family:${PDF_FONT_FAMILY};display:flex;flex-direction:column;justify-content:space-between;">
    <div>
      <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0f172a;padding-bottom:10px;margin-bottom:16px;">
        <div>
          <div style="font-size:10px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#1d4ed8;">
            ARİF EĞİTİM GELİŞİM MERKEZİ · BAKANLIĞA 9 BAŞLIKLI STRATEJİK RAPOR
          </div>
          <div style="font-size:16px;font-weight:800;color:#0f172a;margin-top:3px;">
            ${escapeHtml(report.provinceName)} · ${escapeHtml(report.academicYear)}
          </div>
        </div>
        <div style="text-align:right;font-size:10px;color:#475569;line-height:1.45;">
          <div><strong>Tarih:</strong> ${escapeHtml(report.generatedAt.slice(0, 10))}</div>
          <div><strong>Gizlilik:</strong> KVKK Toplulaştırılmış</div>
          <div><strong>Sayfa:</strong> ${pageNumber} / ${totalPages}</div>
        </div>
      </div>
      ${bodyHtml}
    </div>
    <div style="margin-top:16px;padding-top:8px;border-top:1px solid #e2e8f0;display:flex;justify-content:space-between;font-size:9px;color:#64748b;">
      <span>${escapeHtml(report.kvkkComplianceNotice)}</span>
      <span style="white-space:nowrap;margin-left:12px;">Sayfa ${pageNumber}/${totalPages}</span>
    </div>
  </div>
`;

const sectionHeading = (title: string): string => `
  <div style="font-size:12px;font-weight:800;color:#0f172a;border-bottom:1px solid #cbd5e1;padding-bottom:4px;margin:14px 0 8px;">
    ${escapeHtml(title)}
  </div>
`;

export async function exportMinistry9SectionReportPdf(
  report: Ministry9SectionReportData
): Promise<string> {
  const [{ jsPDF }, { toPng }] = await Promise.all([
    import('jspdf'),
    import('html-to-image'),
  ]);

  const ov = report.section1ProvinceOverview;
  const page1Body = `
    ${sectionHeading('1. İl Genel Eğitim ve Değerlendirme Görünümü')}
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:10px;">
      <div style="border:1px solid #e2e8f0;border-radius:8px;padding:8px;">
        <div style="font-size:9px;color:#64748b;font-weight:600;">İLÇE / OKUL</div>
        <div style="font-size:15px;font-weight:800;color:#0f172a;margin-top:2px;">${ov.totalDistricts} / ${ov.totalSchools}</div>
      </div>
      <div style="border:1px solid #e2e8f0;border-radius:8px;padding:8px;">
        <div style="font-size:9px;color:#64748b;font-weight:600;">DEĞERLENDİRİLEN / İL ONAYLI</div>
        <div style="font-size:15px;font-weight:800;color:#0f172a;margin-top:2px;">${ov.evaluatedSchools} / ${ov.verifiedSchools}</div>
      </div>
      <div style="border:1px solid #e2e8f0;border-radius:8px;padding:8px;">
        <div style="font-size:9px;color:#64748b;font-weight:600;">KURUMSAL ORT. (400)</div>
        <div style="font-size:15px;font-weight:800;color:#1d4ed8;margin-top:2px;">${ov.avgCoreTotal ?? '—'}</div>
      </div>
      <div style="border:1px solid #e2e8f0;border-radius:8px;padding:8px;">
        <div style="font-size:9px;color:#64748b;font-weight:600;">GÜÇLÜK PROFİLİ (AYRI 60)</div>
        <div style="font-size:15px;font-weight:800;color:#b45309;margin-top:2px;">${ov.avgDifficultyScore ?? '—'}</div>
      </div>
    </div>
    <div style="font-size:10px;color:#334155;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:7px 10px;margin-bottom:10px;">
      ${escapeHtml(ov.nonRankingNotice)}
    </div>

    ${sectionHeading('2. İlçe Değerlendirme Durumu ve 3. İlçeler Arası Farklılıklar')}
    <table style="width:100%;border-collapse:collapse;font-size:9.5px;margin-bottom:10px;">
      <thead>
        <tr style="background:#f1f5f9;text-align:left;">
          <th style="padding:5px 6px;border:1px solid #e2e8f0;">İlçe</th>
          <th style="padding:5px 6px;border:1px solid #e2e8f0;">Okul</th>
          <th style="padding:5px 6px;border:1px solid #e2e8f0;">Değerl.</th>
          <th style="padding:5px 6px;border:1px solid #e2e8f0;">Doğr.</th>
          <th style="padding:5px 6px;border:1px solid #e2e8f0;">Kurumsal (400)</th>
          <th style="padding:5px 6px;border:1px solid #e2e8f0;">Güçlük (60)</th>
          <th style="padding:5px 6px;border:1px solid #e2e8f0;">Destek / İl Talebi</th>
          <th style="padding:5px 6px;border:1px solid #e2e8f0;">Öncelikli İhtiyaç</th>
        </tr>
      </thead>
      <tbody>
        ${
          report.section2DistrictEvaluationStatus.length > 0
            ? report.section2DistrictEvaluationStatus
                .slice(0, 14)
                .map(
                  (d) => `
          <tr>
            <td style="padding:4px 6px;border:1px solid #e2e8f0;font-weight:600;">${escapeHtml(d.districtName)}</td>
            <td style="padding:4px 6px;border:1px solid #e2e8f0;">${d.schoolCount}</td>
            <td style="padding:4px 6px;border:1px solid #e2e8f0;">${d.evaluatedCount}</td>
            <td style="padding:4px 6px;border:1px solid #e2e8f0;">${d.verifiedCount}</td>
            <td style="padding:4px 6px;border:1px solid #e2e8f0;font-weight:700;">${d.avgCoreTotal ?? '—'}</td>
            <td style="padding:4px 6px;border:1px solid #e2e8f0;">${d.avgDifficultyScore ?? '—'}</td>
            <td style="padding:4px 6px;border:1px solid #e2e8f0;">${d.supportRequiredCount} / ${d.provincialEscalationCount}</td>
            <td style="padding:4px 6px;border:1px solid #e2e8f0;">${escapeHtml(d.topNeedTitle)}</td>
          </tr>`
                )
                .join('')
            : `<tr><td colspan="8" style="padding:8px;border:1px solid #e2e8f0;color:#64748b;">İlçe değerlendirme kaydı bulunmuyor.</td></tr>`
        }
      </tbody>
    </table>
    <ul style="margin:4px 0 0 16px;padding:0;font-size:10px;color:#334155;line-height:1.5;">
      ${report.section3InterDistrictDisparities.gapObservations
        .map((g) => `<li style="margin-bottom:3px;">${escapeHtml(g)}</li>`)
        .join('')}
    </ul>
  `;

  const page2Body = `
    ${sectionHeading('4. Okul Türlerine Göre (İlkokul / Ortaokul / İHO / Lise) Analiz')}
    <table style="width:100%;border-collapse:collapse;font-size:9.5px;margin-bottom:12px;">
      <thead>
        <tr style="background:#f1f5f9;text-align:left;">
          <th style="padding:5px 6px;border:1px solid #e2e8f0;">Okul Türü</th>
          <th style="padding:5px 6px;border:1px solid #e2e8f0;">Okul / Değerl.</th>
          <th style="padding:5px 6px;border:1px solid #e2e8f0;">A (105)</th>
          <th style="padding:5px 6px;border:1px solid #e2e8f0;">B (175)</th>
          <th style="padding:5px 6px;border:1px solid #e2e8f0;">C (80)</th>
          <th style="padding:5px 6px;border:1px solid #e2e8f0;">D (40)</th>
          <th style="padding:5px 6px;border:1px solid #e2e8f0;">Güçlük (60)</th>
          <th style="padding:5px 6px;border:1px solid #e2e8f0;">Öne Çıkan İhtiyaç</th>
        </tr>
      </thead>
      <tbody>
        ${report.section4SchoolTypeAnalysis
          .map(
            (r) => `
          <tr>
            <td style="padding:4px 6px;border:1px solid #e2e8f0;font-weight:700;">${escapeHtml(r.category)}</td>
            <td style="padding:4px 6px;border:1px solid #e2e8f0;">${r.schoolCount} / ${r.evaluatedCount}</td>
            <td style="padding:4px 6px;border:1px solid #e2e8f0;">${r.avgAreaA ?? '—'}</td>
            <td style="padding:4px 6px;border:1px solid #e2e8f0;">${r.avgAreaB ?? '—'}</td>
            <td style="padding:4px 6px;border:1px solid #e2e8f0;">${r.avgAreaC ?? '—'}</td>
            <td style="padding:4px 6px;border:1px solid #e2e8f0;">${r.avgAreaD ?? '—'}</td>
            <td style="padding:4px 6px;border:1px solid #e2e8f0;">${r.avgDifficultyScore ?? '—'}</td>
            <td style="padding:4px 6px;border:1px solid #e2e8f0;">${escapeHtml(r.topNeedSummary)}</td>
          </tr>`
          )
          .join('')}
      </tbody>
    </table>

    ${sectionHeading('5. Ortak Öğretmen ve Öğretim İhtiyaçları')}
    <table style="width:100%;border-collapse:collapse;font-size:9.5px;margin-bottom:12px;">
      <thead>
        <tr style="background:#f1f5f9;text-align:left;">
          <th style="padding:5px 6px;border:1px solid #e2e8f0;">Kriter</th>
          <th style="padding:5px 6px;border:1px solid #e2e8f0;">Etkilenen Okul</th>
          <th style="padding:5px 6px;border:1px solid #e2e8f0;">Ort. Düzey</th>
          <th style="padding:5px 6px;border:1px solid #e2e8f0;">Önerilen Destek / Eğitim</th>
        </tr>
      </thead>
      <tbody>
        ${
          report.section5CommonTeacherInstructionNeeds.length > 0
            ? report.section5CommonTeacherInstructionNeeds
                .slice(0, 8)
                .map(
                  (n) => `
          <tr>
            <td style="padding:4px 6px;border:1px solid #e2e8f0;font-weight:600;">${escapeHtml(n.criterionCode)} · ${escapeHtml(n.criterionTitle)}</td>
            <td style="padding:4px 6px;border:1px solid #e2e8f0;">${n.affectedSchoolCount}</td>
            <td style="padding:4px 6px;border:1px solid #e2e8f0;">${n.avgLevel ?? '—'} / 4</td>
            <td style="padding:4px 6px;border:1px solid #e2e8f0;">${escapeHtml(n.recommendedAction)}</td>
          </tr>`
                )
                .join('')
            : `<tr><td colspan="4" style="padding:6px;border:1px solid #e2e8f0;color:#64748b;">Ortak öğretmen/öğretim ihtiyacı kaydı oluşmamıştır.</td></tr>`
        }
      </tbody>
    </table>

    ${sectionHeading('6. Yapısal Güçlük Profili (Ayrı 60 Puan) ve Öncelikli İl Destek Talepleri')}
    <div style="font-size:10px;color:#334155;margin-bottom:6px;">
      Yüksek güçlük profili (&ge;30/60) tespit edilen okul sayısı: <strong>${report.section6DifficultyProfileAndSupportPriorities.highDifficultySchoolCount}</strong> ·
      İl ortalaması: <strong>${report.section6DifficultyProfileAndSupportPriorities.avgDifficultyScore ?? '—'} / 60</strong>
    </div>
    <table style="width:100%;border-collapse:collapse;font-size:9px;">
      <thead>
        <tr style="background:#f1f5f9;text-align:left;">
          <th style="padding:4px 6px;border:1px solid #e2e8f0;">Okul / İlçe</th>
          <th style="padding:4px 6px;border:1px solid #e2e8f0;">Sorun</th>
          <th style="padding:4px 6px;border:1px solid #e2e8f0;">Kaynak İhtiyacı</th>
          <th style="padding:4px 6px;border:1px solid #e2e8f0;">İzleme</th>
        </tr>
      </thead>
      <tbody>
        ${
          report.section6DifficultyProfileAndSupportPriorities.provincialEscalationItems.length > 0
            ? report.section6DifficultyProfileAndSupportPriorities.provincialEscalationItems
                .slice(0, 8)
                .map(
                  (it) => `
          <tr>
            <td style="padding:4px 6px;border:1px solid #e2e8f0;font-weight:600;">${escapeHtml(it.schoolName)} (${escapeHtml(it.districtName)})</td>
            <td style="padding:4px 6px;border:1px solid #e2e8f0;">${escapeHtml(it.problem)}</td>
            <td style="padding:4px 6px;border:1px solid #e2e8f0;">${escapeHtml(it.resourceNeed)}</td>
            <td style="padding:4px 6px;border:1px solid #e2e8f0;">${escapeHtml(it.monitoringDate)}</td>
          </tr>`
                )
                .join('')
            : `<tr><td colspan="4" style="padding:6px;border:1px solid #e2e8f0;color:#64748b;">İl desteği kademesine yükseltilen talep kaydı bulunmuyor.</td></tr>`
        }
      </tbody>
    </table>
  `;

  const page3Body = `
    ${sectionHeading('7. Yaygınlaştırılabilir İyi Uygulamalar Havuzu')}
    <table style="width:100%;border-collapse:collapse;font-size:9.5px;margin-bottom:12px;">
      <thead>
        <tr style="background:#f1f5f9;text-align:left;">
          <th style="padding:5px 6px;border:1px solid #e2e8f0;">Uygulama Başlığı</th>
          <th style="padding:5px 6px;border:1px solid #e2e8f0;">Okul / İlçe</th>
          <th style="padding:5px 6px;border:1px solid #e2e8f0;">Alan</th>
          <th style="padding:5px 6px;border:1px solid #e2e8f0;">Ölçülebilir Etki</th>
        </tr>
      </thead>
      <tbody>
        ${
          report.section7GoodPracticesPool.length > 0
            ? report.section7GoodPracticesPool
                .slice(0, 8)
                .map(
                  (gp) => `
          <tr>
            <td style="padding:4px 6px;border:1px solid #e2e8f0;font-weight:600;">${escapeHtml(gp.title)}</td>
            <td style="padding:4px 6px;border:1px solid #e2e8f0;">${escapeHtml(gp.schoolName)} · ${escapeHtml(gp.districtName)}</td>
            <td style="padding:4px 6px;border:1px solid #e2e8f0;">Alan ${escapeHtml(gp.areaCode)}</td>
            <td style="padding:4px 6px;border:1px solid #e2e8f0;">${escapeHtml(gp.measurableImpact || gp.summary)}</td>
          </tr>`
                )
                .join('')
            : `<tr><td colspan="4" style="padding:6px;border:1px solid #e2e8f0;color:#64748b;">İyi uygulamalar havuzuna henüz kayıt eklenmedi.</td></tr>`
        }
      </tbody>
    </table>

    ${sectionHeading('8. İl Komisyonu Doğrulama Denetimi ve Veri Kalitesi Bulguları')}
    <ul style="margin:4px 0 12px 16px;padding:0;font-size:10px;color:#334155;line-height:1.55;">
      ${report.section8ProvincialVerificationAudit.auditFindings
        .map((f) => `<li style="margin-bottom:3px;">${escapeHtml(f)}</li>`)
        .join('')}
    </ul>

    ${sectionHeading('9. Bakanlık Politika, Yatırım ve Müdahale Önerileri')}
    <table style="width:100%;border-collapse:collapse;font-size:9.5px;">
      <thead>
        <tr style="background:#f1f5f9;text-align:left;">
          <th style="padding:5px 6px;border:1px solid #e2e8f0;">Öncelik</th>
          <th style="padding:5px 6px;border:1px solid #e2e8f0;">Politika / Yatırım Konusu</th>
          <th style="padding:5px 6px;border:1px solid #e2e8f0;">Kanıt Dayanağı</th>
          <th style="padding:5px 6px;border:1px solid #e2e8f0;">Kaynak & Sorumlu</th>
        </tr>
      </thead>
      <tbody>
        ${report.section9MinistryPolicyProposals
          .map(
            (p) => `
          <tr>
            <td style="padding:4px 6px;border:1px solid #e2e8f0;font-weight:700;">${escapeHtml(priorityTr(p.priority))}</td>
            <td style="padding:4px 6px;border:1px solid #e2e8f0;font-weight:600;">${escapeHtml(p.topic)}</td>
            <td style="padding:4px 6px;border:1px solid #e2e8f0;">${escapeHtml(p.evidenceBasis)}</td>
            <td style="padding:4px 6px;border:1px solid #e2e8f0;">${escapeHtml(p.resourceRequirement)} (${escapeHtml(p.responsibleUnit)})</td>
          </tr>`
          )
          .join('')}
      </tbody>
    </table>
  `;

  const pagesHtml = [
    buildPageShell(report, 1, 3, page1Body),
    buildPageShell(report, 2, 3, page2Body),
    buildPageShell(report, 3, 3, page3Body),
  ];

  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-10000px';
  container.style.top = '0';
  container.style.zIndex = '-1';
  document.body.appendChild(container);

  try {
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    for (let i = 0; i < pagesHtml.length; i++) {
      container.innerHTML = pagesHtml[i];
      const target = container.firstElementChild as HTMLElement;
      const dataUrl = await toPng(target, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
      });
      if (i > 0) pdf.addPage();
      pdf.addImage(dataUrl, 'PNG', 0, 0, 210, 297);
    }

    const fileName = `Bakanlik_9_Baslikli_Stratejik_Rapor_${sanitizeFilenameTitle(
      report.provinceName
    )}_${sanitizeAcademicYearKey(report.academicYear)}_${getDateStamp()}.pdf`;
    pdf.save(fileName);
    return fileName;
  } finally {
    document.body.removeChild(container);
  }
}
