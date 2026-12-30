import type { WorkSheet } from 'xlsx';
import { OKDS_WORKFLOW_STAGES } from '../data/arifOkdsCriteria';
import { Okds15SectionReportData } from './arifOkdsService';
import { sanitizeAcademicYearKey } from './okulGelisimService';

const PDF_FONT_FAMILY =
  "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

const sanitizeFilenameTitle = (str: string): string => {
  const cleaned = String(str || 'Okul')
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
  return cleaned || 'Okul';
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

const autoFitColumns = (ws: WorkSheet, rows: Record<string, any>[]) => {
  if (!rows || rows.length === 0) return;
  const keys = Object.keys(rows[0]);
  ws['!cols'] = keys.map((key) => {
    const maxLen = rows.reduce((max, row) => {
      const val = row[key] !== undefined && row[key] !== null ? String(row[key]) : '';
      return Math.max(max, val.length);
    }, key.length);
    return { wch: Math.min(50, Math.max(12, maxLen + 3)) };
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
    cols.push({ wch: Math.min(56, Math.max(14, maxLen + 3)) });
  }
  ws['!cols'] = cols;
};

const chunkArray = <T,>(items: T[], size: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
};

const priorityLabel = (p: 'yuksek' | 'orta' | 'izleme'): string =>
  p === 'yuksek' ? 'Yüksek Öncelik' : p === 'orta' ? 'Orta Öncelik' : 'İzleme';

// =========================================================================
// 15-SECTION MULTI-SHEET EXCEL EXPORT (DYNAMICALLY LOADS `xlsx`)
// =========================================================================

export async function exportOkds15SectionReportExcel(
  report: Okds15SectionReportData
): Promise<string> {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();

  // Sheet 1: Sections 1, 2, 3, 4
  const overviewAoa: any[][] = [
    ['ARİF-OKDS / İLÇE OKUL KURUMSAL DEĞERLENDİRME RAPORU (15 BÖLÜM)'],
    [`Oluşturulma Tarihi: ${report.generatedAt.slice(0, 16).replace('T', ' ')}`],
    [],
    ['1. OKUL KİMLİK VE PROFİLİ', 'DEĞER'],
    ['Okul Adı', report.section1Profile.schoolName],
    ['İlçe / Yönetim Makamı', `${report.section1Profile.districtName} / ${report.section3Commission.authorityOrgTitle}`],
    ['Okul Türü / Kademe', report.section1Profile.schoolLevelLabel],
    ['Okul Müdürü', report.section1Profile.principalName],
    [
      'Öğrenci / Öğretmen / Şube',
      report.section1Profile.studentCount !== null
        ? `${report.section1Profile.studentCount} / ${report.section1Profile.teacherCount ?? '—'} / ${report.section1Profile.classCount ?? '—'}`
        : 'Ölçülmedi',
    ],
    [
      'Aktif ARİF Modülleri',
      report.section1Profile.activeModules.length > 0
        ? report.section1Profile.activeModules.join(', ')
        : '—',
    ],
    [
      'Veri Doluluk Oranı',
      report.section1Profile.dataCompletenessRate !== null
        ? `%${report.section1Profile.dataCompletenessRate}`
        : 'Ölçülmedi',
    ],
    [],
    ['2. DEĞERLENDİRME DÖNEMİ & 3. KOMİSYON KARAR BİLGİSİ', 'DEĞER'],
    ['Eğitim-Öğretim Yılı', report.section2Period.academicYear],
    ['İş Akışı Aşaması', report.section2Period.workflowStageLabel],
    ['10 Adımlı Doğrulama İlerlemesi', `${report.section2Period.completedStepsCount} / 10 adım`],
    ['Kriter Sürümü (Kilitli)', `${report.section2Period.criteriaVersionLabel} (${report.section2Period.criteriaVersionId})`],
    ['Komisyon Üyeleri', report.section3Commission.commissionMembers],
    ['Karar Tarihi', report.section3Commission.decisionDate],
    ['Kesinleştiren / Güncelleyen', report.section3Commission.finalizedBy],
    [],
    ['4. A / B / C / D ALAN PUANLARI VE AYRI 60 PUANLIK GÜÇLÜK PROFİLİ', 'PUAN', 'AZAMİ', 'ORAN %', 'NOT'],
    ...report.section4AreaScores.areas.map((a) => [
      a.title,
      a.score,
      a.max,
      `%${a.percent}`,
      a.isSupportProfile ? 'AYRI DESTEK PROFİLİ — 400 PUANA EKLENMEZ' : 'Kurumsal Değerlendirme Alanı',
    ]),
    [
      'KURUMSAL DEĞERLENDİRME TOPLAMI (A+B+C+D)',
      report.section4AreaScores.coreTotal,
      report.section4AreaScores.coreMax,
      report.section4AreaScores.coreMax > 0
        ? `%${Math.round((report.section4AreaScores.coreTotal / report.section4AreaScores.coreMax) * 100)}`
        : '%0',
      report.section4AreaScores.nonRankingNotice,
    ],
    [
      'E. OKULUN GÜÇLÜK PROFİLİ TOPLAMI (AYRI 60)',
      report.section4AreaScores.supportTotal,
      report.section4AreaScores.supportMax,
      report.section4AreaScores.supportMax > 0
        ? `%${Math.round((report.section4AreaScores.supportTotal / report.section4AreaScores.supportMax) * 100)}`
        : '%0',
      '400 puana eklenmez; destek önceliklendirmesinde ayrı kullanılır.',
    ],
  ];
  const ws1 = XLSX.utils.aoa_to_sheet(overviewAoa);
  autoFitAoaColumns(ws1, overviewAoa);
  XLSX.utils.book_append_sheet(wb, ws1, '1-4 Özet & Puanlar');

  // Sheet 2: Section 5 — 22 Criteria Details & Evidences
  const sec5Rows = report.section5CriteriaDetails.map((c) => ({
    'Kod': c.code,
    'Alan': c.area,
    'Kriter': c.title,
    'Azami Puan': c.maxPoints,
    'Komisyon Düzeyi': c.levelLabel,
    'Kriter Puanı': c.score ?? '—',
    'Önceki Yıl Düzeyi': c.previousYearLevel ?? '—',
    'Kanıt İncelendi': c.evidenceReviewed ? 'Evet' : 'Hayır',
    'Kanıt Durumu': c.evidenceStatusLabel,
    'Kanıt Belgeleri': c.evidenceDocTitles.join(' | ') || 'Belge eklenmemiş',
    'Karar': c.decisionLabel,
    'Destek Gereksinimi': c.supportNeeded ? 'Var' : 'Yok',
    'Okul Beyanı': c.schoolStatement,
    'Otomatik ARİF Verisi': c.autoArifDataSummary,
    'Komisyon Gerekçesi': c.commissionRationale,
  }));
  const ws2 = XLSX.utils.json_to_sheet(sec5Rows);
  autoFitColumns(ws2, sec5Rows);
  XLSX.utils.book_append_sheet(wb, ws2, '5 Kriter ve Kanıtlar');

  // Sheet 3: Section 6 — School Difficulty Conditions (Separate 60)
  const sec6Rows = report.section6DifficultyProfile.items.map((item) => ({
    'Kod': item.code,
    'Güçlük Koşulu': item.title,
    'Azami Puan': item.maxPoints,
    'Düzey (0-4)': item.levelLabel,
    'Güçlük Puanı': item.score ?? '—',
    'Okul Beyanı': item.schoolStatement || '—',
    'Komisyon Değerlendirmesi': item.rationale || '—',
    'Kural Notu': '400 puanlık başarı puanına eklenmez',
  }));
  const ws3 = XLSX.utils.json_to_sheet(sec6Rows);
  autoFitColumns(ws3, sec6Rows);
  XLSX.utils.book_append_sheet(wb, ws3, '6 Güçlük Profili (60p)');

  // Sheet 4: Section 7 — Multi-Year Comparison
  const sec7Rows =
    report.section7YearComparison.criterionDeltas.length > 0
      ? report.section7YearComparison.criterionDeltas.map((d) => ({
          'Kod': d.code,
          'Kriter': d.title,
          'Önceki Yıl Düzeyi': d.prevLevel ?? 'Veri Yok',
          'Mevcut Yıl Düzeyi': d.currLevel ?? 'Seçilmedi',
          'Düzey Farkı': d.delta !== null ? (d.delta > 0 ? `+${d.delta}` : String(d.delta)) : '—',
          'Büyük Sapma (±2)': d.largeDeviation ? 'Evet — İnceleme Gerekli' : 'Hayır',
        }))
      : [
          {
            'Kod': '—',
            'Kriter': 'Önceki yıl karşılaştırma verisi henüz oluşmadı',
            'Önceki Yıl Düzeyi': '—',
            'Mevcut Yıl Düzeyi': '—',
            'Düzey Farkı': '—',
            'Büyük Sapma (±2)': '—',
          },
        ];
  const ws4 = XLSX.utils.json_to_sheet(sec7Rows);
  autoFitColumns(ws4, sec7Rows);
  XLSX.utils.book_append_sheet(wb, ws4, '7 Yıllık Karşılaştırma');

  // Sheet 5: Sections 8, 9, 10 — Strong Practices, Development Areas, Priority Support
  const sec8910Aoa: any[][] = [
    ['8. GÜÇLÜ KURUMSAL UYGULAMALAR (Düzey 3–4)'],
    ['Kod', 'Kriter', 'Düzey', 'Puan', 'Öne Çıkan Bulgu'],
    ...(report.section8StrongPractices.length > 0
      ? report.section8StrongPractices.map((s) => [s.code, s.title, `${s.level}/4`, s.score, s.highlight])
      : [['—', 'Henüz Düzey 3–4 kriteri işaretlenmedi', '—', '—', '—']]),
    [],
    ['9. GELİŞİME AÇIK ALANLAR'],
    ['Kod', 'Kriter', 'Mevcut Düzey', 'Gelişim İhtiyacı', 'Önerilen Eylem'],
    ...(report.section9DevelopmentAreas.length > 0
      ? report.section9DevelopmentAreas.map((d) => [
          d.code,
          d.title,
          d.level !== null ? `${d.level}/4` : 'Seçilmedi',
          d.issueSummary,
          d.recommendedAction,
        ])
      : [['—', 'Gelişime açık alan bulunmuyor', '—', '—', '—']]),
    [],
    ['10. ÖNCELİKLİ DESTEK İHTİYAÇLARI'],
    ['Kod', 'Başlık', 'Kategori', 'Açıklama'],
    ...(report.section10PrioritySupports.length > 0
      ? report.section10PrioritySupports.map((p) => [
          p.code,
          p.title,
          p.category === 'acil_guvenlik'
            ? 'Acil / Güvenlik Kaydı'
            : p.category === 'gucluk_profili'
            ? 'Güçlük Profili'
            : 'Komisyon Destek Talebi',
          p.detail,
        ])
      : [['—', 'Öncelikli destek kaydı bulunmuyor', '—', '—']]),
  ];
  const ws5 = XLSX.utils.aoa_to_sheet(sec8910Aoa);
  autoFitAoaColumns(ws5, sec8910Aoa);
  XLSX.utils.book_append_sheet(wb, ws5, '8-10 Güçlü-Gelişim-Destek');

  // Sheet 6: Sections 11 & 12 — Strategic Targets & Action Plans (School + District)
  const sec1112Rows =
    report.section12ActionPlans.length > 0
      ? report.section12ActionPlans.map((item, idx) => ({
          'Sıra': idx + 1,
          'Kademe':
            item.tier === 'school_development'
              ? '1. Okul Gelişim Önerisi'
              : item.tier === 'district_support'
              ? '2. İlçe Destek Önerisi'
              : '3. İl Desteği Talebi',
          'Başlık': item.title,
          'Kriterler': item.criterionCodes.join(', '),
          'Öncelik': priorityLabel(item.priority),
          'Sorun': item.problem,
          'Kanıt': item.evidence,
          'Beklenen Sonuç': item.expectedOutcome,
          'Kaynak İhtiyacı': item.resourceNeed,
          'Sorumlu': item.responsible,
          'İzleme Tarihi': item.monitoringDate,
          'Etkilenen Okullar': item.affectedSchoolNames.join(', '),
        }))
      : [
          {
            'Sıra': 1,
            'Kademe': '—',
            'Başlık': 'Stratejik eylem planı üretilmedi',
            'Kriterler': '—',
            'Öncelik': '—',
            'Sorun': '—',
            'Kanıt': '—',
            'Beklenen Sonuç': '—',
            'Kaynak İhtiyacı': '—',
            'Sorumlu': '—',
            'İzleme Tarihi': '—',
            'Etkilenen Okullar': '—',
          },
        ];
  const ws6 = XLSX.utils.json_to_sheet(sec1112Rows);
  autoFitColumns(ws6, sec1112Rows);
  XLSX.utils.book_append_sheet(wb, ws6, '11-12 Hedef & Eylem Planı');

  // Sheet 7: Section 13 — Provincial Support Requests
  const sec13Rows =
    report.section13ProvincialSupportRequests.length > 0
      ? report.section13ProvincialSupportRequests.map((item, idx) => ({
          'Sıra': idx + 1,
          'Talep Başlığı': item.title,
          'Kriterler': item.criterionCodes.join(', '),
          'Sorun': item.problem,
          'Kanıt': item.evidence,
          'Beklenen Sonuç': item.expectedOutcome,
          'Kaynak İhtiyacı': item.resourceNeed,
          'Sorumlu': item.responsible,
          'İzleme Tarihi': item.monitoringDate,
          'Kapsanan Okullar': item.affectedSchoolNames.join(', '),
        }))
      : [
          {
            'Sıra': 1,
            'Talep Başlığı': 'İlçe kapasitesini aşan İl Desteği Talebi tespit edilmedi',
            'Kriterler': '—',
            'Sorun': '—',
            'Kanıt': '—',
            'Beklenen Sonuç': '—',
            'Kaynak İhtiyacı': '—',
            'Sorumlu': '—',
            'İzleme Tarihi': '—',
            'Kapsanan Okullar': '—',
          },
        ];
  const ws7 = XLSX.utils.json_to_sheet(sec13Rows);
  autoFitColumns(ws7, sec13Rows);
  XLSX.utils.book_append_sheet(wb, ws7, '13 İl Desteği Talepleri');

  // Sheet 8: Sections 14 & 15 — Reasoned Decision & Provincial Verification Dossier
  const sec1415Aoa: any[][] = [
    ['14. KOMİSYON GEREKÇELİ KARARI'],
    ['Gerekçeli Karar Metni', report.section14ReasonedDecision.decisionText],
    ['7 Zorunlu Kontrol Özeti', report.section14ReasonedDecision.controlSummary],
    ['İl Komisyonu Doğrulama Notu', report.section14ReasonedDecision.provincialVerificationNote || 'Bekleniyor'],
    ['Bölge / Bakanlık Denetim Notu', report.section14ReasonedDecision.regionalAuditNote || 'Bekleniyor'],
    [],
    ['15. İL KOMİSYONUNA AKTARILACAK DOĞRULAMA DOSYASI'],
    ['Kriter Sürümü', `${report.section15ProvincialTransferDossier.criteriaVersionLabel} (${report.section15ProvincialTransferDossier.criteriaVersionId})`],
    [
      'Kanıt İnceleme Bütünlüğü',
      `${report.section15ProvincialTransferDossier.reviewedCriteriaCount}/${report.section15ProvincialTransferDossier.totalCriteriaCount} kriter · ${report.section15ProvincialTransferDossier.totalEvidenceDocsCount} kanıt belgesi`,
    ],
    ['Kriter Karar Revizyon Kaydı Sayısı', report.section15ProvincialTransferDossier.criterionRevisionCount],
    [],
    ['DEĞİŞTİRİLEMEZ İŞ AKIŞI VE DOĞRULAMA TARİHÇESİ'],
    ['Tarih', 'Adım', 'Aşama Geçişi', 'Yetkili', 'Rol', 'Kriter Sürümü', 'İncelenen Kanıt', 'Puan (400 / 60)', 'Gerekçe / İtiraz Kaydı'],
    ...(report.section15ProvincialTransferDossier.workflowHistory.length > 0
      ? report.section15ProvincialTransferDossier.workflowHistory.map((h) => [
          h.timestamp.slice(0, 16).replace('T', ' '),
          `Adım ${h.stepNumber}`,
          `${OKDS_WORKFLOW_STAGES[h.fromStage]?.label || h.fromStage} → ${OKDS_WORKFLOW_STAGES[h.toStage]?.label || h.toStage}`,
          h.actorName,
          h.actorRoleLabel,
          h.criteriaVersionLabel,
          `${h.reviewedCriteriaCount}/${h.totalCriteriaCount} kriter (${h.reviewedEvidenceDocCount} belge)`,
          `${h.coreTotalSnapshot}/400 · ${h.supportTotalSnapshot}/60`,
          [h.rationale, h.appealOrRevisionNote ? `İtiraz/Düzeltme: ${h.appealOrRevisionNote}` : '']
            .filter(Boolean)
            .join(' | '),
        ])
      : [['—', '—', '—', '—', '—', '—', '—', '—', 'Henüz aşama geçişi kaydedilmedi']]),
  ];
  const ws8 = XLSX.utils.aoa_to_sheet(sec1415Aoa);
  autoFitAoaColumns(ws8, sec1415Aoa);
  XLSX.utils.book_append_sheet(wb, ws8, '14-15 Karar & Doğrulama');

  const fileName = `ARIF_OKDS_15Bolum_${sanitizeFilenameTitle(
    report.section1Profile.schoolName
  )}_${sanitizeAcademicYearKey(report.section2Period.academicYear)}_${getDateStamp()}.xlsx`;
  XLSX.writeFile(wb, fileName);
  return fileName;
}

// =========================================================================
// 15-SECTION CLEAN A4 PDF EXPORT (DYNAMICALLY LOADS `jspdf` + `html-to-image`)
// =========================================================================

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

const sectionHeaderHtml = (num: number, title: string, rightText = ''): string => `
  <div style="display:flex;align-items:baseline;justify-content:space-between;border-bottom:1.5px solid #0f172a;padding-bottom:4px;margin-bottom:8px;">
    <div style="font-size:11.5px;font-weight:800;color:#0f172a;letter-spacing:-0.01em;">${num}. ${escapeHtml(title)}</div>
    ${rightText ? `<div style="font-size:9px;font-weight:600;color:#64748b;">${escapeHtml(rightText)}</div>` : ''}
  </div>
`;

export async function exportOkds15SectionReportPdf(
  report: Okds15SectionReportData
): Promise<string> {
  const [jspdfMod, htmlToImageMod] = await Promise.all([
    import('jspdf'),
    import('html-to-image'),
  ]);
  const JsPDFCtor = (jspdfMod as any).jsPDF || (jspdfMod as any).default;
  const { toPng } = htmlToImageMod;

  const blocks: HTMLDivElement[] = [];

  // BLOCK 1: Official Cover Header + Sections 1, 2, 3
  blocks.push(
    createOffscreenBlock(`
      <div style="border:1.5px solid #0f172a;border-radius:10px;padding:16px 18px;margin-bottom:12px;background:#f8fafc;">
        <div style="font-size:9px;font-weight:700;color:#1d4ed8;letter-spacing:0.06em;text-transform:uppercase;">
          ARİF-OKDS · OKUL KURUMSAL DEĞERLENDİRME SİSTEMİ
        </div>
        <div style="font-size:17px;font-weight:800;color:#0f172a;margin-top:4px;line-height:1.25;">
          İlçe Okul Kurumsal Değerlendirme Sonuç Raporu (15 Bölüm)
        </div>
        <div style="font-size:10px;color:#475569;margin-top:4px;">
          ${escapeHtml(report.section1Profile.schoolName)} · ${escapeHtml(
            report.section1Profile.districtName
          )} · ${escapeHtml(report.section2Period.academicYear)} Eğitim-Öğretim Yılı
        </div>
      </div>

      ${sectionHeaderHtml(1, 'Okul Kimlik ve Profili')}
      <table style="width:100%;border-collapse:collapse;font-size:9.5px;margin-bottom:12px;">
        <tbody>
          <tr>
            <td style="padding:5px 8px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:700;width:24%;">Okul Adı</td>
            <td style="padding:5px 8px;border:1px solid #e2e8f0;width:26%;">${escapeHtml(report.section1Profile.schoolName)}</td>
            <td style="padding:5px 8px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:700;width:24%;">İlçe / Makam</td>
            <td style="padding:5px 8px;border:1px solid #e2e8f0;width:26%;">${escapeHtml(report.section1Profile.districtName)}</td>
          </tr>
          <tr>
            <td style="padding:5px 8px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:700;">Okul Türü / Kademe</td>
            <td style="padding:5px 8px;border:1px solid #e2e8f0;">${escapeHtml(report.section1Profile.schoolLevelLabel)}</td>
            <td style="padding:5px 8px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:700;">Okul Müdürü</td>
            <td style="padding:5px 8px;border:1px solid #e2e8f0;">${escapeHtml(report.section1Profile.principalName)}</td>
          </tr>
          <tr>
            <td style="padding:5px 8px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:700;">Öğrenci / Öğretmen / Şube</td>
            <td style="padding:5px 8px;border:1px solid #e2e8f0;">${
              report.section1Profile.studentCount !== null
                ? `${report.section1Profile.studentCount} / ${report.section1Profile.teacherCount ?? '—'} / ${report.section1Profile.classCount ?? '—'}`
                : 'Ölçülmedi'
            }</td>
            <td style="padding:5px 8px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:700;">ARİF Veri Doluluğu</td>
            <td style="padding:5px 8px;border:1px solid #e2e8f0;">${
              report.section1Profile.dataCompletenessRate !== null
                ? `%${report.section1Profile.dataCompletenessRate}`
                : 'Ölçülmedi'
            } (${escapeHtml(report.section1Profile.activeModules.join(', ') || '—')})</td>
          </tr>
        </tbody>
      </table>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
        <div>
          ${sectionHeaderHtml(2, 'Değerlendirme Dönemi')}
          <table style="width:100%;border-collapse:collapse;font-size:9.5px;">
            <tbody>
              <tr><td style="padding:4px 7px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:700;">Dönem</td><td style="padding:4px 7px;border:1px solid #e2e8f0;">${escapeHtml(report.section2Period.academicYear)}</td></tr>
              <tr><td style="padding:4px 7px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:700;">İş Akışı Aşaması</td><td style="padding:4px 7px;border:1px solid #e2e8f0;font-weight:700;color:#1d4ed8;">${escapeHtml(report.section2Period.workflowStageLabel)}</td></tr>
              <tr><td style="padding:4px 7px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:700;">Kriter Sürümü</td><td style="padding:4px 7px;border:1px solid #e2e8f0;">${escapeHtml(report.section2Period.criteriaVersionLabel)}</td></tr>
              <tr><td style="padding:4px 7px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:700;">Doğrulama İlerlemesi</td><td style="padding:4px 7px;border:1px solid #e2e8f0;">${report.section2Period.completedStepsCount} / 10 Adım</td></tr>
            </tbody>
          </table>
        </div>
        <div>
          ${sectionHeaderHtml(3, 'Komisyon ve Karar Tarihi')}
          <table style="width:100%;border-collapse:collapse;font-size:9.5px;">
            <tbody>
              <tr><td style="padding:4px 7px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:700;">Değerlendirme Makamı</td><td style="padding:4px 7px;border:1px solid #e2e8f0;">${escapeHtml(report.section3Commission.authorityOrgTitle)}</td></tr>
              <tr><td style="padding:4px 7px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:700;">Komisyon Üyeleri</td><td style="padding:4px 7px;border:1px solid #e2e8f0;">${escapeHtml(report.section3Commission.commissionMembers)}</td></tr>
              <tr><td style="padding:4px 7px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:700;">Karar Tarihi</td><td style="padding:4px 7px;border:1px solid #e2e8f0;">${escapeHtml(report.section3Commission.decisionDate)}</td></tr>
              <tr><td style="padding:4px 7px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:700;">Son İşlem Yapan</td><td style="padding:4px 7px;border:1px solid #e2e8f0;">${escapeHtml(report.section3Commission.finalizedBy)}</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `)
  );

  // BLOCK 2: Section 4 (A/B/C/D Area Scores + Separate 60 Difficulty Profile — NO total-only ranking!)
  blocks.push(
    createOffscreenBlock(`
      ${sectionHeaderHtml(
        4,
        'A / B / C / D Alan Puanları ve Ayrı 60 Puanlık Güçlük Profili',
        'Sadece toplam puanla sıralama yapılmaz'
      )}
      <div style="font-size:9px;color:#334155;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;padding:7px 10px;margin-bottom:8px;">
        ${escapeHtml(report.section4AreaScores.nonRankingNotice)}
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:9.5px;">
        <thead>
          <tr style="background:#0f172a;color:#ffffff;">
            <th style="padding:6px 8px;border:1px solid #0f172a;text-align:left;">Değerlendirme Alanı</th>
            <th style="padding:6px 8px;border:1px solid #0f172a;text-align:right;width:14%;">Alınan Puan</th>
            <th style="padding:6px 8px;border:1px solid #0f172a;text-align:right;width:14%;">Azami Puan</th>
            <th style="padding:6px 8px;border:1px solid #0f172a;text-align:right;width:12%;">Oran</th>
            <th style="padding:6px 8px;border:1px solid #0f172a;text-align:left;width:24%;">Kapsam / Kural</th>
          </tr>
        </thead>
        <tbody>
          ${report.section4AreaScores.areas
            .map(
              (a) => `
              <tr style="${a.isSupportProfile ? 'background:#fff1f2;color:#881337;font-weight:700;' : ''}">
                <td style="padding:5px 8px;border:1px solid #e2e8f0;font-weight:600;">${escapeHtml(a.title)}</td>
                <td style="padding:5px 8px;border:1px solid #e2e8f0;text-align:right;font-weight:700;">${a.score}</td>
                <td style="padding:5px 8px;border:1px solid #e2e8f0;text-align:right;">${a.max}</td>
                <td style="padding:5px 8px;border:1px solid #e2e8f0;text-align:right;">%${a.percent}</td>
                <td style="padding:5px 8px;border:1px solid #e2e8f0;font-size:8.5px;">${
                  a.isSupportProfile
                    ? 'AYRI 60 PUAN — 400 PUANA EKLENMEZ'
                    : '400 Puanlık Kurumsal Profil'
                }</td>
              </tr>
            `
            )
            .join('')}
          <tr style="background:#eff6ff;font-weight:800;">
            <td style="padding:6px 8px;border:1px solid #bfdbfe;color:#1e3a8a;">4 ANA ALAN TOPLAMI (A + B + C + D)</td>
            <td style="padding:6px 8px;border:1px solid #bfdbfe;text-align:right;color:#1e3a8a;">${report.section4AreaScores.coreTotal}</td>
            <td style="padding:6px 8px;border:1px solid #bfdbfe;text-align:right;color:#1e3a8a;">${report.section4AreaScores.coreMax}</td>
            <td style="padding:6px 8px;border:1px solid #bfdbfe;text-align:right;color:#1e3a8a;">%${
              report.section4AreaScores.coreMax > 0
                ? Math.round((report.section4AreaScores.coreTotal / report.section4AreaScores.coreMax) * 100)
                : 0
            }</td>
            <td style="padding:6px 8px;border:1px solid #bfdbfe;font-size:8.5px;color:#1e40af;">Güçlük profilinden bağımsızdır</td>
          </tr>
        </tbody>
      </table>
    `)
  );

  // BLOCK 3+: Section 5 — Criteria-by-Criteria Evaluation & Evidences (chunked 8 rows/page for crisp readability)
  const critChunks = chunkArray(report.section5CriteriaDetails, 8);
  critChunks.forEach((chunk, idx) => {
    blocks.push(
      createOffscreenBlock(`
        ${sectionHeaderHtml(
          5,
          `Kriter Bazlı Değerlendirme ve Kanıtlar${critChunks.length > 1 ? ` (${idx + 1}/${critChunks.length})` : ''}`,
          '22 Kurumsal Kriter (A–D)'
        )}
        <table style="width:100%;border-collapse:collapse;font-size:8.8px;">
          <thead>
            <tr style="background:#1e293b;color:#ffffff;">
              <th style="padding:5px;border:1px solid #1e293b;text-align:left;width:6%;">Kod</th>
              <th style="padding:5px;border:1px solid #1e293b;text-align:left;width:23%;">Kriter</th>
              <th style="padding:5px;border:1px solid #1e293b;text-align:center;width:11%;">Düzey / Puan</th>
              <th style="padding:5px;border:1px solid #1e293b;text-align:center;width:12%;">Kanıt & Karar</th>
              <th style="padding:5px;border:1px solid #1e293b;text-align:left;width:23%;">Kanıt Belgeleri & ARİF Özeti</th>
              <th style="padding:5px;border:1px solid #1e293b;text-align:left;width:25%;">Komisyon Gerekçesi</th>
            </tr>
          </thead>
          <tbody>
            ${chunk
              .map(
                (c) => `
                <tr>
                  <td style="padding:4.5px 5px;border:1px solid #e2e8f0;font-weight:800;">${escapeHtml(c.code)}</td>
                  <td style="padding:4.5px 5px;border:1px solid #e2e8f0;font-weight:600;">${escapeHtml(c.title)}</td>
                  <td style="padding:4.5px 5px;border:1px solid #e2e8f0;text-align:center;">
                    <div style="font-weight:700;">${c.level !== null ? `${c.level}/4` : '—'}</div>
                    <div style="color:#475569;">${c.score !== null ? `${c.score}/${c.maxPoints}` : '—'}</div>
                  </td>
                  <td style="padding:4.5px 5px;border:1px solid #e2e8f0;text-align:center;">
                    <div>${escapeHtml(c.evidenceStatusLabel)}</div>
                    <div style="font-weight:700;color:#1d4ed8;">${escapeHtml(c.decisionLabel)}</div>
                  </td>
                  <td style="padding:4.5px 5px;border:1px solid #e2e8f0;color:#334155;">
                    ${escapeHtml(
                      c.evidenceDocTitles.length > 0
                        ? c.evidenceDocTitles.slice(0, 3).join(', ')
                        : c.autoArifDataSummary.slice(0, 110) || 'Belge girilmedi'
                    )}
                  </td>
                  <td style="padding:4.5px 5px;border:1px solid #e2e8f0;color:#334155;">
                    ${escapeHtml((c.commissionRationale || '—').slice(0, 150))}
                  </td>
                </tr>
              `
              )
              .join('')}
          </tbody>
        </table>
      `)
    );
  });

  // BLOCK: Section 6 (Difficulty Conditions 60) + Section 7 (Multi-Year Comparison)
  blocks.push(
    createOffscreenBlock(`
      ${sectionHeaderHtml(6, 'Okulun Güçlük Koşulları (Ayrı 60 Puanlık Destek Profili)', `${report.section6DifficultyProfile.total} / ${report.section6DifficultyProfile.max} puan`)}
      <div style="font-size:8.8px;color:#881337;background:#fff1f2;border:1px solid #fecdd3;border-radius:6px;padding:6px 9px;margin-bottom:7px;">
        ${escapeHtml(report.section6DifficultyProfile.separationRuleNote)}
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:9px;margin-bottom:14px;">
        <thead>
          <tr style="background:#881337;color:#ffffff;">
            <th style="padding:5px 7px;border:1px solid #881337;text-align:left;width:8%;">Kod</th>
            <th style="padding:5px 7px;border:1px solid #881337;text-align:left;width:30%;">Güçlük Koşulu</th>
            <th style="padding:5px 7px;border:1px solid #881337;text-align:center;width:16%;">Düzey / Puan</th>
            <th style="padding:5px 7px;border:1px solid #881337;text-align:left;">Değerlendirme / Gerekçe</th>
          </tr>
        </thead>
        <tbody>
          ${report.section6DifficultyProfile.items
            .map(
              (item) => `
              <tr>
                <td style="padding:5px 7px;border:1px solid #fecdd3;font-weight:800;">${escapeHtml(item.code)}</td>
                <td style="padding:5px 7px;border:1px solid #fecdd3;font-weight:600;">${escapeHtml(item.title)}</td>
                <td style="padding:5px 7px;border:1px solid #fecdd3;text-align:center;font-weight:700;">
                  ${item.level !== null ? `${item.level}/4 (${item.score}/${item.maxPoints}p)` : 'Seçilmedi'}
                </td>
                <td style="padding:5px 7px;border:1px solid #fecdd3;">${escapeHtml(item.rationale || item.schoolStatement || '—')}</td>
              </tr>
            `
            )
            .join('')}
        </tbody>
      </table>

      ${sectionHeaderHtml(
        7,
        'Önceki Yıllarla Karşılaştırma',
        report.section7YearComparison.previousAcademicYear
          ? `${report.section7YearComparison.previousAcademicYear} → ${report.section2Period.academicYear}`
          : 'İlk değerlendirme dönemi'
      )}
      ${
        report.section7YearComparison.sameVersionWarning
          ? `<div style="font-size:8.8px;color:#92400e;background:#fffbeb;border:1px solid #fde68a;border-radius:6px;padding:6px 9px;margin-bottom:7px;">${escapeHtml(
              report.section7YearComparison.sameVersionWarning
            )}</div>`
          : ''
      }
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:8px;font-size:9.5px;">
        <div style="border:1px solid #e2e8f0;border-radius:6px;padding:7px 10px;">
          <div style="font-size:8.5px;color:#64748b;font-weight:700;">KURUMSAL PUAN DEĞİŞİMİ (400)</div>
          <div style="font-weight:800;margin-top:2px;">
            ${report.section7YearComparison.previousCoreTotal ?? 'Veri Yok'} → ${report.section7YearComparison.currentCoreTotal}
            ${
              report.section7YearComparison.coreDelta !== null
                ? ` (${report.section7YearComparison.coreDelta >= 0 ? '+' : ''}${report.section7YearComparison.coreDelta})`
                : ''
            }
          </div>
        </div>
        <div style="border:1px solid #fecdd3;border-radius:6px;padding:7px 10px;background:#fff1f2;">
          <div style="font-size:8.5px;color:#9f1239;font-weight:700;">GÜÇLÜK PROFİLİ DEĞİŞİMİ (AYRI 60)</div>
          <div style="font-weight:800;color:#881337;margin-top:2px;">
            ${report.section7YearComparison.previousSupportTotal ?? 'Veri Yok'} → ${report.section7YearComparison.currentSupportTotal}
            ${
              report.section7YearComparison.supportDelta !== null
                ? ` (${report.section7YearComparison.supportDelta >= 0 ? '+' : ''}${report.section7YearComparison.supportDelta})`
                : ''
            }
          </div>
        </div>
      </div>
      <div style="font-size:8.8px;color:#334155;">
        ${
          report.section7YearComparison.criterionDeltas.filter((d) => d.delta !== null).length > 0
            ? report.section7YearComparison.criterionDeltas
                .filter((d) => d.delta !== null)
                .slice(0, 12)
                .map(
                  (d) =>
                    `<span style="display:inline-block;margin:0 8px 4px 0;"><strong>${escapeHtml(
                      d.code
                    )}</strong>: ${d.prevLevel}→${d.currLevel} (${d.delta! > 0 ? '+' : ''}${d.delta}${
                      d.largeDeviation ? ' · Sapma!' : ''
                    })</span>`
                )
                .join('')
            : 'Önceki yıl kriter düzey verisi bulunmadığından bu dönem baz yıl olarak kayıt altına alınmıştır.'
        }
      </div>
    `)
  );

  // BLOCK: Sections 8, 9, 10 (Strong Practices, Development Areas, Priority Support Needs)
  blocks.push(
    createOffscreenBlock(`
      ${sectionHeaderHtml(8, 'Güçlü Kurumsal Uygulamalar', `${report.section8StrongPractices.length} kriter`)}
      <div style="font-size:9px;margin-bottom:12px;">
        ${
          report.section8StrongPractices.length > 0
            ? report.section8StrongPractices
                .slice(0, 10)
                .map(
                  (s) =>
                    `<div style="padding:4px 0;border-bottom:1px solid #f1f5f9;"><strong>${escapeHtml(
                      s.code
                    )} · ${escapeHtml(s.title)}</strong> (${s.level}/4 · ${s.score}p): ${escapeHtml(
                      s.highlight
                    )}</div>`
                )
                .join('')
            : '<div style="color:#64748b;">Düzey 3–4 aralığında doğrulanmış kriter henüz bulunmamaktadır.</div>'
        }
      </div>

      ${sectionHeaderHtml(9, 'Gelişime Açık Alanlar', `${report.section9DevelopmentAreas.length} kriter`)}
      <div style="font-size:9px;margin-bottom:12px;">
        ${
          report.section9DevelopmentAreas.length > 0
            ? report.section9DevelopmentAreas
                .slice(0, 10)
                .map(
                  (d) =>
                    `<div style="padding:4px 0;border-bottom:1px solid #f1f5f9;"><strong>${escapeHtml(
                      d.code
                    )} · ${escapeHtml(d.title)}</strong> (${d.level !== null ? `${d.level}/4` : '—'}): ${escapeHtml(
                      d.issueSummary
                    )} <em>Öneri: ${escapeHtml(d.recommendedAction)}</em></div>`
                )
                .join('')
            : '<div style="color:#64748b;">Gelişime açık kritik alan tespit edilmemiştir.</div>'
        }
      </div>

      ${sectionHeaderHtml(10, 'Öncelikli Destek İhtiyaçları', `${report.section10PrioritySupports.length} başlık`)}
      <div style="font-size:9px;">
        ${
          report.section10PrioritySupports.length > 0
            ? report.section10PrioritySupports
                .slice(0, 10)
                .map(
                  (p) =>
                    `<div style="padding:4px 0;border-bottom:1px solid #f1f5f9;"><strong>[${escapeHtml(
                      p.code
                    )}] ${escapeHtml(p.title)}</strong> — ${escapeHtml(p.detail)}</div>`
                )
                .join('')
            : '<div style="color:#64748b;">Öncelikli ilçe/il destek gereksinimi işaretlenmemiştir.</div>'
        }
      </div>
    `)
  );

  // BLOCK: Sections 11 & 12 (Strategic Targets & Action Plans with all 6 mandatory fields)
  const renderStrategyTable = (items: Okds15SectionReportData['section12ActionPlans'], emptyMsg: string) => {
    if (items.length === 0) {
      return `<div style="font-size:9px;color:#64748b;padding:6px 0;">${escapeHtml(emptyMsg)}</div>`;
    }
    return `
      <table style="width:100%;border-collapse:collapse;font-size:8.5px;">
        <thead>
          <tr style="background:#0f172a;color:#ffffff;">
            <th style="padding:4.5px;border:1px solid #0f172a;text-align:left;width:16%;">Hedef / Kademe</th>
            <th style="padding:4.5px;border:1px solid #0f172a;text-align:left;width:20%;">Sorun & Kanıt</th>
            <th style="padding:4.5px;border:1px solid #0f172a;text-align:left;width:20%;">Beklenen Sonuç</th>
            <th style="padding:4.5px;border:1px solid #0f172a;text-align:left;width:18%;">Kaynak İhtiyacı</th>
            <th style="padding:4.5px;border:1px solid #0f172a;text-align:left;width:16%;">Sorumlu</th>
            <th style="padding:4.5px;border:1px solid #0f172a;text-align:center;width:10%;">İzleme</th>
          </tr>
        </thead>
        <tbody>
          ${items
            .map(
              (item) => `
              <tr>
                <td style="padding:4.5px;border:1px solid #e2e8f0;font-weight:700;">
                  ${escapeHtml(item.title)}
                  <div style="font-size:7.8px;font-weight:600;color:#475569;margin-top:2px;">${
                    item.tier === 'school_development'
                      ? '1. Okul Gelişim'
                      : item.tier === 'district_support'
                      ? '2. İlçe Destek'
                      : '3. İl Desteği Talebi'
                  }</div>
                </td>
                <td style="padding:4.5px;border:1px solid #e2e8f0;">
                  <div>${escapeHtml(item.problem.slice(0, 110))}</div>
                  <div style="color:#64748b;margin-top:2px;">${escapeHtml(item.evidence.slice(0, 95))}</div>
                </td>
                <td style="padding:4.5px;border:1px solid #e2e8f0;">${escapeHtml(item.expectedOutcome.slice(0, 120))}</td>
                <td style="padding:4.5px;border:1px solid #e2e8f0;">${escapeHtml(item.resourceNeed.slice(0, 110))}</td>
                <td style="padding:4.5px;border:1px solid #e2e8f0;">${escapeHtml(item.responsible)}</td>
                <td style="padding:4.5px;border:1px solid #e2e8f0;text-align:center;font-weight:700;">${escapeHtml(item.monitoringDate)}</td>
              </tr>
            `
            )
            .join('')}
        </tbody>
      </table>
    `;
  };

  blocks.push(
    createOffscreenBlock(`
      ${sectionHeaderHtml(11, 'Önerilen Stratejik Hedefler (Okul Gelişim Önerileri)', `${report.section11StrategicTargets.length} hedef`)}
      <div style="font-size:9px;margin-bottom:12px;">
        ${
          report.section11StrategicTargets.length > 0
            ? report.section11StrategicTargets
                .slice(0, 8)
                .map(
                  (t, i) =>
                    `<div style="padding:3.5px 0;border-bottom:1px solid #f1f5f9;"><strong>${i + 1}. ${escapeHtml(
                      t.title
                    )}</strong> — ${escapeHtml(t.expectedOutcome)} (İzleme: ${escapeHtml(
                      t.monitoringDate
                    )})</div>`
                )
                .join('')
            : '<div style="color:#64748b;">Stratejik hedef kaydı bulunmuyor.</div>'
        }
      </div>

      ${sectionHeaderHtml(12, 'Eylem Planları ve İzleme Göstergeleri (Okul & İlçe Kademeleri)', `${report.section12ActionPlans.length} eylem`)}
      ${renderStrategyTable(
        report.section12ActionPlans.slice(0, 10),
        'Henüz eylem planı üretilmemiştir.'
      )}
    `)
  );

  // BLOCK: Sections 13, 14, 15 + Official Signature Block
  blocks.push(
    createOffscreenBlock(`
      ${sectionHeaderHtml(13, 'İl Desteği Gerektiren Konular (İlçe Kapasitesini Aşan Talepler)', `${report.section13ProvincialSupportRequests.length} talep`)}
      <div style="margin-bottom:14px;">
        ${renderStrategyTable(
          report.section13ProvincialSupportRequests.slice(0, 8),
          'İlçe kapasitesini aşan İl Desteği Talebi tespit edilmemiştir.'
        )}
      </div>

      ${sectionHeaderHtml(14, 'Komisyon Gerekçeli Kararı')}
      <div style="border:1px solid #cbd5e1;border-radius:8px;padding:9px 11px;background:#f8fafc;font-size:9.3px;margin-bottom:12px;">
        <div style="line-height:1.45;color:#0f172a;">${escapeHtml(report.section14ReasonedDecision.decisionText)}</div>
        <div style="margin-top:6px;font-size:8.5px;color:#475569;">
          <strong>7 Zorunlu Kontrol:</strong> ${escapeHtml(report.section14ReasonedDecision.controlSummary)}
          ${
            report.section14ReasonedDecision.specialRecords.length > 0
              ? ` · <strong>B7/D4 Özel Kayıtlar:</strong> ${report.section14ReasonedDecision.specialRecords.length} adet`
              : ''
          }
        </div>
        ${
          report.section14ReasonedDecision.provincialVerificationNote
            ? `<div style="margin-top:4px;font-size:8.5px;color:#312e81;"><strong>İl Komisyonu Notu:</strong> ${escapeHtml(
                report.section14ReasonedDecision.provincialVerificationNote
              )}</div>`
            : ''
        }
        ${
          report.section14ReasonedDecision.regionalAuditNote
            ? `<div style="margin-top:4px;font-size:8.5px;color:#5b21b6;"><strong>Bölge/Bakanlık Denetim Notu:</strong> ${escapeHtml(
                report.section14ReasonedDecision.regionalAuditNote
              )}</div>`
            : ''
        }
      </div>

      ${sectionHeaderHtml(15, 'İl Komisyonuna Aktarılacak Doğrulama Dosyası', `${report.section15ProvincialTransferDossier.workflowHistory.length} tarihçe kaydı`)}
      <div style="font-size:8.8px;color:#334155;margin-bottom:7px;">
        <strong>Kriter Sürümü:</strong> ${escapeHtml(report.section15ProvincialTransferDossier.criteriaVersionLabel)} ·
        <strong>Kanıt İncelemesi:</strong> ${report.section15ProvincialTransferDossier.reviewedCriteriaCount}/${report.section15ProvincialTransferDossier.totalCriteriaCount} kriter (${report.section15ProvincialTransferDossier.totalEvidenceDocsCount} belge) ·
        <strong>Kriter Revizyon Kaydı:</strong> ${report.section15ProvincialTransferDossier.criterionRevisionCount}
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:8.3px;margin-bottom:14px;">
        <thead>
          <tr style="background:#1e293b;color:#ffffff;">
            <th style="padding:4px 5px;border:1px solid #1e293b;text-align:left;width:15%;">Tarih</th>
            <th style="padding:4px 5px;border:1px solid #1e293b;text-align:left;width:22%;">Aşama Geçişi</th>
            <th style="padding:4px 5px;border:1px solid #1e293b;text-align:left;width:20%;">Yetkili / Rol</th>
            <th style="padding:4px 5px;border:1px solid #1e293b;text-align:center;width:13%;">Puan (400/60)</th>
            <th style="padding:4px 5px;border:1px solid #1e293b;text-align:left;">Gerekçe / İtiraz Kaydı</th>
          </tr>
        </thead>
        <tbody>
          ${
            report.section15ProvincialTransferDossier.workflowHistory.length > 0
              ? report.section15ProvincialTransferDossier.workflowHistory
                  .slice(-8)
                  .map(
                    (h) => `
                    <tr>
                      <td style="padding:4px 5px;border:1px solid #e2e8f0;">${escapeHtml(h.timestamp.slice(0, 16).replace('T', ' '))}</td>
                      <td style="padding:4px 5px;border:1px solid #e2e8f0;font-weight:700;">Adım ${h.stepNumber}: ${escapeHtml(
                        OKDS_WORKFLOW_STAGES[h.toStage]?.shortLabel || h.toStage
                      )}</td>
                      <td style="padding:4px 5px;border:1px solid #e2e8f0;">${escapeHtml(h.actorName)} (${escapeHtml(h.actorRoleLabel)})</td>
                      <td style="padding:4px 5px;border:1px solid #e2e8f0;text-align:center;">${h.coreTotalSnapshot} / ${h.supportTotalSnapshot}</td>
                      <td style="padding:4px 5px;border:1px solid #e2e8f0;">${escapeHtml(
                        [h.rationale, h.appealOrRevisionNote ? `İtiraz: ${h.appealOrRevisionNote}` : '']
                          .filter(Boolean)
                          .join(' · ')
                          .slice(0, 120)
                      )}</td>
                    </tr>
                  `
                  )
                  .join('')
              : `<tr><td colspan="5" style="padding:5px;border:1px solid #e2e8f0;color:#64748b;">Henüz aşama geçişi kaydedilmedi.</td></tr>`
          }
        </tbody>
      </table>

      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;margin-top:8px;">
        <div style="border:1px solid #cbd5e1;border-radius:8px;padding:9px;text-align:center;font-size:8.5px;">
          <div style="font-weight:800;color:#475569;">İLÇE DEĞERLENDİRME KOMİSYONU</div>
          <div style="margin-top:4px;font-weight:700;color:#0f172a;">${escapeHtml(report.section3Commission.commissionMembers)}</div>
          <div style="margin-top:22px;border-top:1px dashed #94a3b8;padding-top:4px;color:#64748b;">Tarih: ${escapeHtml(report.section3Commission.decisionDate)} · İmza</div>
        </div>
        <div style="border:1px solid #cbd5e1;border-radius:8px;padding:9px;text-align:center;font-size:8.5px;">
          <div style="font-weight:800;color:#312e81;">İL DEĞERLENDİRME KOMİSYONU</div>
          <div style="margin-top:4px;color:#475569;">Doğrulama Onayı</div>
          <div style="margin-top:22px;border-top:1px dashed #94a3b8;padding-top:4px;color:#64748b;">Tarih: ..../..../20.. · İmza</div>
        </div>
        <div style="border:1px solid #cbd5e1;border-radius:8px;padding:9px;text-align:center;font-size:8.5px;background:#f8fafc;">
          <div style="font-weight:800;color:#0f172a;">BÖLGE KOORDİNATÖRÜ / ONAY</div>
          <div style="margin-top:4px;color:#475569;">Resmi Denetim & Arşiv</div>
          <div style="margin-top:22px;border-top:1px dashed #94a3b8;padding-top:4px;color:#64748b;">Mühür / İmza</div>
        </div>
      </div>
    `)
  );

  // Off-screen rasterization & A4 pagination (identical robust approach to regionalReportExport.ts)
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

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const marginX = 10;
    const marginTop = 10;
    const marginBottom = 14;
    const blockGap = 4;
    const maxRenderWidth = pageWidth - marginX * 2;
    const maxRenderHeight = pageHeight - marginTop - marginBottom;

    let cursorY = marginTop;

    for (let i = 0; i < blocks.length; i++) {
      const blockEl = blocks[i];
      host.innerHTML = '';
      host.appendChild(blockEl);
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

    const totalPages = pdf.getNumberOfPages();
    const asciiSchool = sanitizeFilenameTitle(report.section1Profile.schoolName).replace(/_/g, ' ');
    for (let p = 1; p <= totalPages; p++) {
      pdf.setPage(p);
      pdf.setDrawColor(226, 232, 240);
      pdf.setLineWidth(0.25);
      pdf.line(marginX, pageHeight - 10, pageWidth - marginX, pageHeight - 10);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(100, 116, 139);
      pdf.text(`ARIF-OKDS 15 Bolumlu Rapor - ${asciiSchool} (${getDateStamp()})`, marginX, pageHeight - 6);
      pdf.text(`Sayfa ${p} / ${totalPages}`, pageWidth - marginX, pageHeight - 6, { align: 'right' });
    }

    const fileName = `ARIF_OKDS_15Bolum_${sanitizeFilenameTitle(
      report.section1Profile.schoolName
    )}_${sanitizeAcademicYearKey(report.section2Period.academicYear)}_${getDateStamp()}.pdf`;
    pdf.save(fileName);
    return fileName;
  } finally {
    if (host.parentNode) {
      host.parentNode.removeChild(host);
    }
  }
}
