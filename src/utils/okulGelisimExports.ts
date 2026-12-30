import * as XLSX from 'xlsx';
import {
  ANNUAL_REPORT_10_SECTIONS,
  ANNUAL_REPORT_8_FIELDS,
  ANNUAL_REPORT_STATUS_META,
  AnnualSchoolReportDoc,
  DATA_STATUS_META,
  DataAvailabilityStatus,
  TEACHER_REPORT_SECTIONS,
  TEACHER_REPORT_STATUS_META,
  TeacherAnnualReport,
  WORK_TASK_STATUS_META,
  WorkProgramTask,
} from '../types/okulGelisim';
import {
  MULTI_YEAR_7_INDICATORS,
  STRATEGIC_STATUS_META,
  StrategicActionPlanItem,
} from '../types/okulGelisimPhase2';

const escapeHtml = (str: string): string =>
  String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const sanitizeFileSlug = (val: string): string =>
  String(val || 'rapor')
    .trim()
    .replace(/[çÇ]/g, 'c')
    .replace(/[ğĞ]/g, 'g')
    .replace(/[ıİ]/g, 'i')
    .replace(/[öÖ]/g, 'o')
    .replace(/[şŞ]/g, 's')
    .replace(/[üÜ]/g, 'u')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60) || 'rapor';

const formatFieldDisplay = (
  value: string,
  status: DataAvailabilityStatus,
  blankTemplate?: boolean
): string => {
  if (blankTemplate) return '';
  if (status === 'measured') {
    return value.trim() || '[Veri Eksik — Açıklama Girilmelidir]';
  }
  const statusLabel = DATA_STATUS_META[status]?.label || 'Veri Bekleniyor';
  return value.trim() ? `[${statusLabel}] ${value.trim()}` : `[${statusLabel}]`;
};

const formatDateTr = (iso?: string): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

const triggerBlobDownload = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const buildAnnualReportHtmlBody = (
  report: AnnualSchoolReportDoc,
  options?: { blankTemplate?: boolean }
): string => {
  const blank = Boolean(options?.blankTemplate);
  const statusLabel = ANNUAL_REPORT_STATUS_META[report.status]?.label || 'Taslak';

  const sectionsHtml = ANNUAL_REPORT_10_SECTIONS.map((sec) => {
    const secData = report.sections[sec.id];
    const rowsHtml = ANNUAL_REPORT_8_FIELDS.map((f) => {
      const field = secData?.fields?.[f.key];
      const text = formatFieldDisplay(
        field?.value || '',
        field?.status || 'pending_data',
        blank
      );
      const statusBadge = blank
        ? 'Veri Var / Ölçülmedi / Uygulanamaz / Veri Bekleniyor'
        : DATA_STATUS_META[field?.status || 'pending_data']?.shortLabel || 'Veri Bekleniyor';
      return `
        <tr>
          <td style="width:24%;padding:7px 9px;border:1px solid #cbd5e1;background:#f8fafc;font-weight:600;vertical-align:top;font-size:11px;color:#0f172a;">
            ${f.order}. ${escapeHtml(f.label)}
          </td>
          <td style="width:16%;padding:7px 8px;border:1px solid #cbd5e1;vertical-align:top;font-size:10px;color:#334155;">
            ${escapeHtml(statusBadge)}
          </td>
          <td style="width:60%;padding:7px 9px;border:1px solid #cbd5e1;vertical-align:top;font-size:11px;color:#1e293b;white-space:pre-wrap;min-height:28px;">
            ${blank ? `<span style="color:#94a3b8;">${escapeHtml(f.guideQuestion)}</span>` : escapeHtml(text)}
          </td>
        </tr>
      `;
    }).join('');

    return `
      <div style="margin-bottom:18px;page-break-inside:avoid;">
        <h2 style="margin:0 0 6px 0;padding:7px 10px;background:#1e3a8a;color:#ffffff;font-size:13px;font-weight:700;">
          ${sec.number}. ${escapeHtml(sec.title)}
        </h2>
        <table style="width:100%;border-collapse:collapse;table-layout:fixed;">
          <thead>
            <tr>
              <th style="width:24%;padding:6px 9px;border:1px solid #cbd5e1;background:#eff6ff;text-align:left;font-size:10px;color:#1e3a8a;">Standart Alan</th>
              <th style="width:16%;padding:6px 8px;border:1px solid #cbd5e1;background:#eff6ff;text-align:left;font-size:10px;color:#1e3a8a;">Veri Durumu</th>
              <th style="width:60%;padding:6px 9px;border:1px solid #cbd5e1;background:#eff6ff;text-align:left;font-size:10px;color:#1e3a8a;">Değerlendirme / Kanıt</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    `;
  }).join('');

  const specificRows = (report.schoolSpecificFields || [])
    .map(
      (sf, idx) => `
      <tr>
        <td style="padding:6px 8px;border:1px solid #cbd5e1;font-size:11px;">${idx + 1}</td>
        <td style="padding:6px 8px;border:1px solid #cbd5e1;font-size:11px;font-weight:600;">${escapeHtml(sf.label)}</td>
        <td style="padding:6px 8px;border:1px solid #cbd5e1;font-size:10px;">${escapeHtml(
          blank ? 'Veri Var / Ölçülmedi / Uygulanamaz / Veri Bekleniyor' : DATA_STATUS_META[sf.status].shortLabel
        )}</td>
        <td style="padding:6px 8px;border:1px solid #cbd5e1;font-size:11px;white-space:pre-wrap;">${escapeHtml(
          formatFieldDisplay(sf.value, sf.status, blank)
        )}</td>
      </tr>
    `
    )
    .join('');

  const goalsRows = (
    blank && (report.localGoals || []).length === 0
      ? [1, 2, 3, 4, 5].map((n) => ({
          title: `${n}. Yerel Gelişim Hedefi`,
          indicator: '',
          baseline: '',
          baselineStatus: 'pending_data' as DataAvailabilityStatus,
          target: '',
          responsible: '',
        }))
      : report.localGoals || []
  )
    .map(
      (g, idx) => `
      <tr>
        <td style="padding:6px 8px;border:1px solid #cbd5e1;font-size:11px;font-weight:600;">${idx + 1}. ${escapeHtml(g.title)}</td>
        <td style="padding:6px 8px;border:1px solid #cbd5e1;font-size:11px;">${escapeHtml(g.indicator)}</td>
        <td style="padding:6px 8px;border:1px solid #cbd5e1;font-size:11px;">${escapeHtml(
          formatFieldDisplay(g.baseline, g.baselineStatus, blank)
        )}</td>
        <td style="padding:6px 8px;border:1px solid #cbd5e1;font-size:11px;">${escapeHtml(g.target)}</td>
        <td style="padding:6px 8px;border:1px solid #cbd5e1;font-size:11px;">${escapeHtml(g.responsible)}</td>
      </tr>
    `
    )
    .join('');

  return `
    <div style="font-family:Inter,Arial,Helvetica,sans-serif;color:#0f172a;line-height:1.45;">
      <div style="border-bottom:2px solid #1e3a8a;padding-bottom:12px;margin-bottom:16px;">
        <div style="font-size:11px;color:#475569;font-weight:600;">ARİF • OKUL GELİŞİM YÖNETİMİ — KURUMSAL HAFIZA VE RAPOR MERKEZİ</div>
        <h1 style="margin:4px 0 6px 0;font-size:19px;font-weight:800;color:#0f172a;">
          ${escapeHtml(report.schoolName)} — ${escapeHtml(report.academicYear)} Yıllık Okul Raporu
          ${blank ? '(Standart Şablon)' : ''}
        </h1>
        <div style="font-size:11px;color:#334155;">
          Okul Türü: <strong>${escapeHtml(report.schoolType)}</strong> &nbsp;|&nbsp;
          Durum: <strong>${escapeHtml(blank ? 'Boş Şablon' : statusLabel)}</strong> &nbsp;|&nbsp;
          Sürüm: <strong>v${report.version}</strong> &nbsp;|&nbsp;
          Tarih: <strong>${escapeHtml(formatDateTr(report.approvedAt || report.updatedAt))}</strong>
        </div>
      </div>

      <div style="padding:8px 12px;background:#f8fafc;border:1px solid #cbd5e1;margin-bottom:16px;font-size:11px;color:#334155;">
        <strong>Veri Bütünlüğü Kuralı:</strong> Ölçümü yapılmayan veya verisi henüz ulaşmayan alanlara kesinlikle <strong>"0"</strong> yazılmaz;
        ilgili alan <strong>Ölçülmedi</strong>, <strong>Uygulanamaz</strong> veya <strong>Veri Bekleniyor</strong> olarak işaretlenir.
      </div>

      ${sectionsHtml}

      ${
        specificRows
          ? `<div style="margin-bottom:18px;page-break-inside:avoid;">
              <h2 style="margin:0 0 6px 0;padding:7px 10px;background:#334155;color:#ffffff;font-size:13px;font-weight:700;">
                Okul Türüne Özgü Alanlar (${escapeHtml(report.schoolType)})
              </h2>
              <table style="width:100%;border-collapse:collapse;">
                <thead>
                  <tr>
                    <th style="width:6%;padding:6px 8px;border:1px solid #cbd5e1;background:#f1f5f9;text-align:left;font-size:10px;">#</th>
                    <th style="width:32%;padding:6px 8px;border:1px solid #cbd5e1;background:#f1f5f9;text-align:left;font-size:10px;">Alan / Gösterge</th>
                    <th style="width:18%;padding:6px 8px;border:1px solid #cbd5e1;background:#f1f5f9;text-align:left;font-size:10px;">Veri Durumu</th>
                    <th style="width:44%;padding:6px 8px;border:1px solid #cbd5e1;background:#f1f5f9;text-align:left;font-size:10px;">Değerlendirme / Sonuç</th>
                  </tr>
                </thead>
                <tbody>${specificRows}</tbody>
              </table>
            </div>`
          : ''
      }

      ${
        goalsRows
          ? `<div style="margin-bottom:18px;page-break-inside:avoid;">
              <h2 style="margin:0 0 6px 0;padding:7px 10px;background:#0f766e;color:#ffffff;font-size:13px;font-weight:700;">
                Yerel Gelişim Hedefleri (En Fazla 3–5 Hedef)
              </h2>
              <table style="width:100%;border-collapse:collapse;">
                <thead>
                  <tr>
                    <th style="width:26%;padding:6px 8px;border:1px solid #cbd5e1;background:#f0fdfa;text-align:left;font-size:10px;">Hedef</th>
                    <th style="width:22%;padding:6px 8px;border:1px solid #cbd5e1;background:#f0fdfa;text-align:left;font-size:10px;">Başarı Göstergesi</th>
                    <th style="width:16%;padding:6px 8px;border:1px solid #cbd5e1;background:#f0fdfa;text-align:left;font-size:10px;">Başlangıç</th>
                    <th style="width:18%;padding:6px 8px;border:1px solid #cbd5e1;background:#f0fdfa;text-align:left;font-size:10px;">Hedef Değer</th>
                    <th style="width:18%;padding:6px 8px;border:1px solid #cbd5e1;background:#f0fdfa;text-align:left;font-size:10px;">Sorumlu</th>
                  </tr>
                </thead>
                <tbody>${goalsRows}</tbody>
              </table>
            </div>`
          : ''
      }

      <div style="margin-top:24px;padding-top:14px;border-top:1px solid #cbd5e1;display:flex;justify-content:space-between;font-size:11px;color:#334155;">
        <div>
          <div><strong>Hazırlayan / Güncelleyen:</strong> ${escapeHtml(report.submittedBy || report.updatedBy || '................................')}</div>
          <div style="margin-top:4px;">Tarih: ${escapeHtml(formatDateTr(report.submittedAt || report.updatedAt))}</div>
        </div>
        <div style="text-align:right;">
          <div><strong>Onaylayan (Okul Müdürü):</strong> ${escapeHtml(report.approvedBy || '................................')}</div>
          <div style="margin-top:4px;">Onay Tarihi: ${escapeHtml(formatDateTr(report.approvedAt))}</div>
        </div>
      </div>
    </div>
  `;
};

export const downloadAnnualReportWord = (
  report: AnnualSchoolReportDoc,
  options?: { blankTemplate?: boolean }
) => {
  const body = buildAnnualReportHtmlBody(report, options);
  const fullHtml = `\ufeff<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="tr">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(report.schoolName)} - ${escapeHtml(report.academicYear)} Yıllık Okul Raporu</title>
  <style>
    @page { size: A4; margin: 18mm 15mm; }
    body { font-family: Inter, Arial, sans-serif; color: #0f172a; }
    table { border-collapse: collapse; width: 100%; }
  </style>
</head>
<body>${body}</body>
</html>`;
  const blob = new Blob([fullHtml], { type: 'application/msword;charset=utf-8' });
  const suffix = options?.blankTemplate ? 'Sablon' : `v${report.version}`;
  triggerBlobDownload(
    blob,
    `${sanitizeFileSlug(report.schoolName)}_Yillik_Okul_Raporu_${sanitizeFileSlug(report.academicYear)}_${suffix}.doc`
  );
};

export const downloadAnnualReportExcel = (
  report: AnnualSchoolReportDoc,
  options?: { blankTemplate?: boolean }
) => {
  const blank = Boolean(options?.blankTemplate);
  const wb = XLSX.utils.book_new();

  // Sheet 1: 10 Sections x 8 Fields
  const mainRows: Array<Record<string, string | number>> = [];
  ANNUAL_REPORT_10_SECTIONS.forEach((sec) => {
    const secData = report.sections[sec.id];
    ANNUAL_REPORT_8_FIELDS.forEach((f) => {
      const field = secData?.fields?.[f.key];
      mainRows.push({
        'Bölüm No': sec.number,
        'Başlık': sec.title,
        'Madde No': f.order,
        'Standart Alan': f.label,
        'Veri Durumu': blank
          ? 'Veri Bekleniyor'
          : DATA_STATUS_META[field?.status || 'pending_data'].label,
        'Açıklama / Veri': blank
          ? ''
          : formatFieldDisplay(field?.value || '', field?.status || 'pending_data', false),
        'Doldurma Kılavuzu': f.guideQuestion,
      });
    });
  });

  const wsMain = XLSX.utils.json_to_sheet(mainRows);
  wsMain['!cols'] = [
    { wch: 10 },
    { wch: 36 },
    { wch: 10 },
    { wch: 24 },
    { wch: 20 },
    { wch: 52 },
    { wch: 44 },
  ];
  XLSX.utils.book_append_sheet(wb, wsMain, 'Yıllık Okul Raporu');

  // Sheet 2: Local Development Goals (3–5)
  const goalSource =
    blank && report.localGoals.length === 0
      ? [1, 2, 3, 4, 5].map((i) => ({
          'Sıra': i,
          'Yerel Gelişim Hedefi (En Fazla 5)': '',
          'Başarı Göstergesi': '',
          'Başlangıç Durumu': 'Veri Bekleniyor',
          'Başlangıç Değeri': '',
          'Hedef Değer': '',
          'İlgili Rapor Başlığı': '',
          'Sorumlu': '',
        }))
      : report.localGoals.map((g, idx) => ({
          'Sıra': idx + 1,
          'Yerel Gelişim Hedefi (En Fazla 5)': g.title,
          'Başarı Göstergesi': g.indicator,
          'Başlangıç Durumu': DATA_STATUS_META[g.baselineStatus].label,
          'Başlangıç Değeri': formatFieldDisplay(g.baseline, g.baselineStatus, blank),
          'Hedef Değer': g.target,
          'İlgili Rapor Başlığı':
            ANNUAL_REPORT_10_SECTIONS.find((s) => s.id === g.relatedSectionId)?.title || '',
          'Sorumlu': g.responsible,
        }));
  const wsGoals = XLSX.utils.json_to_sheet(goalSource);
  wsGoals['!cols'] = [
    { wch: 8 },
    { wch: 34 },
    { wch: 28 },
    { wch: 18 },
    { wch: 22 },
    { wch: 22 },
    { wch: 30 },
    { wch: 22 },
  ];
  XLSX.utils.book_append_sheet(wb, wsGoals, 'Yerel Gelişim Hedefleri');

  // Sheet 3: School-Specific Fields
  const specificRows = (report.schoolSpecificFields || []).map((sf, idx) => ({
    'Sıra': idx + 1,
    'Kategori': sf.category,
    'Okula Özgü Alan': sf.label,
    'Veri Durumu': blank ? 'Veri Bekleniyor' : DATA_STATUS_META[sf.status].label,
    'Değer / Açıklama': formatFieldDisplay(sf.value, sf.status, blank),
    'Not': blank ? '' : sf.note || '',
  }));
  const wsSpec = XLSX.utils.json_to_sheet(
    specificRows.length > 0
      ? specificRows
      : [{ 'Sıra': 1, 'Kategori': report.schoolType, 'Okula Özgü Alan': '', 'Veri Durumu': 'Veri Bekleniyor', 'Değer / Açıklama': '', 'Not': '' }]
  );
  wsSpec['!cols'] = [{ wch: 8 }, { wch: 22 }, { wch: 38 }, { wch: 18 }, { wch: 42 }, { wch: 28 }];
  XLSX.utils.book_append_sheet(wb, wsSpec, 'Okula Özgü Alanlar');

  // Sheet 4: Filling Guide
  const guideRows = [
    {
      'Kural / Madde': 'Veri Yoksa 0 Yazılmaz',
      'Açıklama':
        'Ölçüm yapılmayan veya henüz toplanmayan verilere kesinlikle 0 yazılmamalı; Ölçülmedi, Uygulanamaz veya Veri Bekleniyor seçilmelidir.',
    },
    {
      'Kural / Madde': 'Yerel Gelişim Hedefleri',
      'Açıklama': 'Her yıl için odaklanılabilir en az 3, en fazla 5 yerel gelişim hedefi belirlenmesi önerilir.',
    },
    ...ANNUAL_REPORT_8_FIELDS.map((f) => ({
      'Kural / Madde': `${f.order}. ${f.label}`,
      'Açıklama': f.guideQuestion,
    })),
  ];
  const wsGuide = XLSX.utils.json_to_sheet(guideRows);
  wsGuide['!cols'] = [{ wch: 28 }, { wch: 80 }];
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Doldurma Kılavuzu');

  const suffix = blank ? 'Sablon' : `v${report.version}`;
  XLSX.writeFile(
    wb,
    `${sanitizeFileSlug(report.schoolName)}_Yillik_Okul_Raporu_${sanitizeFileSlug(report.academicYear)}_${suffix}.xlsx`
  );
};

export const downloadAnnualReportPdf = async (report: AnnualSchoolReportDoc): Promise<void> => {
  const html2pdfMod = await import('html2pdf.js');
  const html2pdf = (html2pdfMod as any).default || html2pdfMod;

  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-99999px';
  container.style.top = '0';
  container.style.width = '794px';
  container.style.padding = '24px';
  container.style.background = '#ffffff';
  container.innerHTML = buildAnnualReportHtmlBody(report, { blankTemplate: false });
  document.body.appendChild(container);

  try {
    const filename = `${sanitizeFileSlug(report.schoolName)}_Yillik_Okul_Raporu_${sanitizeFileSlug(
      report.academicYear
    )}_v${report.version}.pdf`;
    await html2pdf()
      .set({
        margin: [10, 10, 12, 10],
        filename,
        image: { type: 'jpeg', quality: 0.96 },
        html2canvas: { scale: 2, useCORS: true, logging: false },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['avoid-all', 'css', 'legacy'] },
      })
      .from(container)
      .save();
  } finally {
    document.body.removeChild(container);
  }
};

export const downloadWorkProgramExcel = (
  academicYear: string,
  schoolName: string,
  tasks: WorkProgramTask[]
) => {
  const wb = XLSX.utils.book_new();
  const rows = tasks.map((t, idx) => {
    const sec = ANNUAL_REPORT_10_SECTIONS.find((s) => s.id === t.relatedSectionId);
    return {
      'No': idx + 1,
      'Ay': t.month,
      'Tarih Aralığı': t.dateRange,
      'Faaliyet / Görev': t.title,
      'İlgili Yıllık Rapor Başlığı': sec ? `${sec.number}. ${sec.title}` : '',
      'Sorumlu Öğretmen': t.responsibleTeacherName || 'Atanmadı',
      'Yardımcı Sorumlular': t.coResponsibleNames || '',
      'Öncelik': t.priority === 'high' ? 'Yüksek' : 'Normal',
      'Durum': WORK_TASK_STATUS_META[t.status]?.label || t.status,
      'Tamamlanma Tarihi': formatDateTr(t.completedAt),
      'Uygulama / Tamamlama Notu': t.completionNote || '',
    };
  });
  const ws = XLSX.utils.json_to_sheet(
    rows.length > 0
      ? rows
      : [{ 'No': 1, 'Ay': 'Eylül', 'Tarih Aralığı': '', 'Faaliyet / Görev': '', 'Sorumlu Öğretmen': '' }]
  );
  ws['!cols'] = [
    { wch: 6 },
    { wch: 12 },
    { wch: 16 },
    { wch: 44 },
    { wch: 32 },
    { wch: 24 },
    { wch: 22 },
    { wch: 12 },
    { wch: 16 },
    { wch: 16 },
    { wch: 34 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Yıllık Çalışma Programı');
  XLSX.writeFile(
    wb,
    `${sanitizeFileSlug(schoolName)}_Yillik_Calisma_Programi_${sanitizeFileSlug(academicYear)}.xlsx`
  );
};

// ---------------- Teacher / Zümre Annual Report Exports ----------------

const buildTeacherReportHtmlBody = (
  report: TeacherAnnualReport,
  schoolName: string,
  options?: { blankTemplate?: boolean }
): string => {
  const blank = Boolean(options?.blankTemplate);
  const typeLabel =
    report.reportType === 'zumre' ? 'Zümre Yıllık Değerlendirme Raporu' : 'Öğretmen Yıllık Değerlendirme Raporu';

  const rowsHtml = TEACHER_REPORT_SECTIONS.map((sec) => {
    const field = report.sections[sec.key];
    const text = formatFieldDisplay(
      field?.value || '',
      field?.status || 'pending_data',
      blank
    );
    const statusText = blank
      ? 'Veri Var / Ölçülmedi / Uygulanamaz / Veri Bekleniyor'
      : DATA_STATUS_META[field?.status || 'pending_data']?.shortLabel || 'Veri Bekleniyor';
    return `
      <tr>
        <td style="width:28%;padding:8px 10px;border:1px solid #cbd5e1;background:#f8fafc;font-weight:600;vertical-align:top;font-size:11px;">
          ${sec.order}. ${escapeHtml(sec.label)}
          <div style="font-weight:400;font-size:10px;color:#64748b;margin-top:3px;">${escapeHtml(sec.guideHint)}</div>
        </td>
        <td style="width:16%;padding:8px;border:1px solid #cbd5e1;vertical-align:top;font-size:10px;color:#334155;">
          ${escapeHtml(statusText)}
        </td>
        <td style="width:56%;padding:8px 10px;border:1px solid #cbd5e1;vertical-align:top;font-size:11px;white-space:pre-wrap;min-height:42px;">
          ${blank ? '' : escapeHtml(text)}
        </td>
      </tr>
    `;
  }).join('');

  return `
    <div style="font-family:Inter,Arial,Helvetica,sans-serif;color:#0f172a;line-height:1.45;">
      <div style="border-bottom:2px solid #1e3a8a;padding-bottom:10px;margin-bottom:14px;">
        <div style="font-size:11px;color:#475569;font-weight:600;">${escapeHtml(schoolName)} • ARİF OKUL GELİŞİM YÖNETİMİ</div>
        <h1 style="margin:4px 0 6px 0;font-size:18px;font-weight:800;">
          ${escapeHtml(report.academicYear)} ${escapeHtml(typeLabel)} ${blank ? '(Şablon)' : ''}
        </h1>
        <table style="width:100%;border-collapse:collapse;margin-top:8px;">
          <tr>
            <td style="padding:5px 8px;border:1px solid #cbd5e1;background:#f8fafc;font-size:11px;"><strong>Öğretmen / Zümre Başkanı:</strong> ${escapeHtml(blank ? '' : report.teacherName)}</td>
            <td style="padding:5px 8px;border:1px solid #cbd5e1;background:#f8fafc;font-size:11px;"><strong>Branş / Zümre:</strong> ${escapeHtml(blank ? '' : report.branch || '—')}</td>
          </tr>
          <tr>
            <td style="padding:5px 8px;border:1px solid #cbd5e1;font-size:11px;"><strong>Okutulan Sınıflar:</strong> ${escapeHtml(blank ? '' : report.classesTaught || '—')}</td>
            <td style="padding:5px 8px;border:1px solid #cbd5e1;font-size:11px;"><strong>Durum / Tarih:</strong> ${escapeHtml(
              blank ? 'Boş Şablon' : `${TEACHER_REPORT_STATUS_META[report.status].label} · ${formatDateTr(report.updatedAt)}`
            )}</td>
          </tr>
        </table>
      </div>

      <div style="padding:7px 10px;background:#f8fafc;border:1px solid #cbd5e1;margin-bottom:12px;font-size:10.5px;color:#334155;">
        <strong>Hatırlatma:</strong> Ölçümü yapılmayan alanlara "0" yazmayınız; <strong>Ölçülmedi</strong>, <strong>Uygulanamaz</strong> veya <strong>Veri Bekleniyor</strong> olarak belirtiniz.
      </div>

      <table style="width:100%;border-collapse:collapse;table-layout:fixed;">
        <thead>
          <tr>
            <th style="width:28%;padding:7px 10px;border:1px solid #cbd5e1;background:#eff6ff;text-align:left;font-size:10.5px;color:#1e3a8a;">Rapor Bölümü</th>
            <th style="width:16%;padding:7px 8px;border:1px solid #cbd5e1;background:#eff6ff;text-align:left;font-size:10.5px;color:#1e3a8a;">Veri Durumu</th>
            <th style="width:56%;padding:7px 10px;border:1px solid #cbd5e1;background:#eff6ff;text-align:left;font-size:10.5px;color:#1e3a8a;">Değerlendirme / Öneriler</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>

      <div style="margin-top:24px;display:flex;justify-content:space-between;font-size:11px;color:#334155;">
        <div>
          <strong>Hazırlayan:</strong> ${escapeHtml(blank ? '...........................' : report.teacherName)}<br/>
          İmza: ...........................
        </div>
        <div style="text-align:right;">
          <strong>Okul İdaresi İnceleme / Onay:</strong> ${escapeHtml(report.reviewedBy || '...........................')}<br/>
          Tarih: ${escapeHtml(formatDateTr(report.reviewedAt))}
        </div>
      </div>
    </div>
  `;
};

export const downloadTeacherReportWord = (
  report: TeacherAnnualReport,
  schoolName: string,
  options?: { blankTemplate?: boolean }
) => {
  const body = buildTeacherReportHtmlBody(report, schoolName, options);
  const html = `\ufeff<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="tr">
<head><meta charset="utf-8" /><title>Öğretmen / Zümre Yıllık Raporu</title></head>
<body>${body}</body>
</html>`;
  const blob = new Blob([html], { type: 'application/msword;charset=utf-8' });
  const suffix = options?.blankTemplate ? 'Sablon' : sanitizeFileSlug(report.teacherName);
  triggerBlobDownload(
    blob,
    `Ogretmen_Zumre_Raporu_${sanitizeFileSlug(report.academicYear)}_${suffix}.doc`
  );
};

export const downloadTeacherReportExcel = (
  report: TeacherAnnualReport,
  schoolName: string,
  options?: { blankTemplate?: boolean }
) => {
  const blank = Boolean(options?.blankTemplate);
  const wb = XLSX.utils.book_new();
  const rows = TEACHER_REPORT_SECTIONS.map((sec) => {
    const field = report.sections[sec.key];
    return {
      'No': sec.order,
      'Rapor Bölümü': sec.label,
      'Veri Durumu': blank
        ? 'Veri Bekleniyor'
        : DATA_STATUS_META[field?.status || 'pending_data'].label,
      'Açıklama / Değerlendirme': blank
        ? ''
        : formatFieldDisplay(field?.value || '', field?.status || 'pending_data', false),
      'Kılavuz Notu': sec.guideHint,
    };
  });
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [{ wch: 6 }, { wch: 36 }, { wch: 20 }, { wch: 56 }, { wch: 44 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Öğretmen Zümre Raporu');

  const metaWs = XLSX.utils.json_to_sheet([
    {
      'Okul': schoolName,
      'Eğitim-Öğretim Yılı': report.academicYear,
      'Rapor Türü': report.reportType === 'zumre' ? 'Zümre Raporu' : 'Bireysel Öğretmen Raporu',
      'Öğretmen / Başkan': blank ? '' : report.teacherName,
      'Branş / Zümre': blank ? '' : report.branch,
      'Okutulan Sınıflar': blank ? '' : report.classesTaught,
    },
  ]);
  metaWs['!cols'] = [{ wch: 28 }, { wch: 18 }, { wch: 26 }, { wch: 24 }, { wch: 20 }, { wch: 24 }];
  XLSX.utils.book_append_sheet(wb, metaWs, 'Rapor Bilgileri');

  const suffix = blank ? 'Sablon' : sanitizeFileSlug(report.teacherName);
  XLSX.writeFile(
    wb,
    `Ogretmen_Zumre_Raporu_${sanitizeFileSlug(report.academicYear)}_${suffix}.xlsx`
  );
};

export const downloadTeacherReportPdf = async (
  report: TeacherAnnualReport,
  schoolName: string
): Promise<void> => {
  const html2pdfMod = await import('html2pdf.js');
  const html2pdf = (html2pdfMod as any).default || html2pdfMod;

  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-99999px';
  container.style.top = '0';
  container.style.width = '794px';
  container.style.padding = '24px';
  container.style.background = '#ffffff';
  container.innerHTML = buildTeacherReportHtmlBody(report, schoolName, { blankTemplate: false });
  document.body.appendChild(container);

  try {
    await html2pdf()
      .set({
        margin: [10, 10, 12, 10],
        filename: `Ogretmen_Zumre_Raporu_${sanitizeFileSlug(report.academicYear)}_${sanitizeFileSlug(
          report.teacherName
        )}.pdf`,
        image: { type: 'jpeg', quality: 0.96 },
        html2canvas: { scale: 2, useCORS: true, logging: false },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['avoid-all', 'css', 'legacy'] },
      })
      .from(container)
      .save();
  } finally {
    document.body.removeChild(container);
  }
};

export const downloadStrategicPlanExcel = (
  academicYear: string,
  schoolName: string,
  items: StrategicActionPlanItem[]
) => {
  const wb = XLSX.utils.book_new();
  const rows = items.map((item, idx) => {
    const ind = MULTI_YEAR_7_INDICATORS.find((i) => i.key === item.indicatorKey);
    const sec = ANNUAL_REPORT_10_SECTIONS.find((s) => s.id === item.relatedSectionId);
    const latestLog =
      item.monitoringLogs && item.monitoringLogs.length > 0
        ? item.monitoringLogs[item.monitoringLogs.length - 1]
        : null;
    return {
      'No': idx + 1,
      'Eylem Planı Başlığı': item.title,
      '7 Ana Gösterge': ind ? ind.label : '',
      'İlgili Rapor Başlığı': sec ? `${sec.number}. ${sec.title}` : '',
      '1. Sorun Nedir?': item.sorunNedir,
      '2. Ne Zamandır Devam Ediyor?': item.neZamandirDevamEdiyor,
      '3. Hangi Grupları Etkiliyor?': item.hangiGruplariEtkiliyor,
      '4. Olası Nedenler': item.olasiNedenler,
      '5. Daha Önce Ne Yapıldı?': item.dahaOnceNeYapildi,
      '6. Uygulanabilir Çözüm': item.uygulanabilirCozum,
      '7. Başarı Göstergesi': item.basariGostergesi,
      '8. Sorumlu': item.sorumlu,
      '9. Takvim': item.takvim,
      'Durum': STRATEGIC_STATUS_META[item.status]?.label || item.status,
      'İlerleme %': item.progressPercent !== null ? `%${item.progressPercent}` : 'Ölçülmedi',
      'Son İzleme Kaydı': latestLog ? `${latestLog.date}: ${latestLog.note}` : '',
    };
  });

  const ws = XLSX.utils.json_to_sheet(
    rows.length > 0
      ? rows
      : [
          {
            'No': 1,
            'Eylem Planı Başlığı': '',
            '1. Sorun Nedir?': '',
            '6. Uygulanabilir Çözüm': '',
            '7. Başarı Göstergesi': '',
            '8. Sorumlu': '',
            '9. Takvim': '',
          },
        ]
  );
  ws['!cols'] = [
    { wch: 6 },
    { wch: 32 },
    { wch: 24 },
    { wch: 28 },
    { wch: 34 },
    { wch: 22 },
    { wch: 24 },
    { wch: 32 },
    { wch: 30 },
    { wch: 38 },
    { wch: 30 },
    { wch: 22 },
    { wch: 22 },
    { wch: 18 },
    { wch: 14 },
    { wch: 36 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Stratejik Eylem Planları');
  XLSX.writeFile(
    wb,
    `${sanitizeFileSlug(schoolName)}_Stratejik_Eylem_Planlari_${sanitizeFileSlug(academicYear)}.xlsx`
  );
};

