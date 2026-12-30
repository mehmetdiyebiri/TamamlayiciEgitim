import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyExternalReportToDoc,
  mergeExternalReportSections,
  parseAnnualReportTextRuleBased,
  sanitizeExternalReportSections,
  stripHtmlToPlainText,
  summarizeExternalReportCoverage,
} from '../annualReportImportHelper';
import {
  ANNUAL_REPORT_10_SECTIONS,
  ANNUAL_REPORT_8_FIELDS,
  AnnualSchoolReportDoc,
} from '../../types/okulGelisim';

function makeEmptyAnnualReportDoc(): AnnualSchoolReportDoc {
  const sections = {} as AnnualSchoolReportDoc['sections'];
  for (const sec of ANNUAL_REPORT_10_SECTIONS) {
    const fields = {} as AnnualSchoolReportDoc['sections'][typeof sec.id]['fields'];
    for (const f of ANNUAL_REPORT_8_FIELDS) {
      fields[f.key] = { value: '', status: 'pending_data' };
    }
    sections[sec.id] = { sectionId: sec.id, fields };
  }
  return {
    schoolId: 'school_1',
    schoolName: 'Test Ortaokulu',
    schoolType: 'Ortaokul',
    academicYear: '2026-2027',
    status: 'draft',
    version: 1,
    sections,
    schoolSpecificFields: [],
    localGoals: [],
    versionHistory: [],
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: '2026-09-01T00:00:00.000Z',
    updatedBy: 'Test Müdür',
  };
}

describe('annualReportImportHelper', () => {
  it('strips HTML-based Word export markup into clean structured text', () => {
    const html = `
      <html><head><style>body{font-family:Arial;}</style></head>
      <body>
        <h1>1. Okulun Genel Durumu</h1>
        <table>
          <tr><td>Mevcut durum</td><td>Ölçüldü</td><td>12 şube, 320 öğrenci, 24 öğretmen</td></tr>
          <tr><td>Yapılan çalışmalar</td><td>Ölçüldü</td><td>Kayıt ve şube dengesi sağlandı</td></tr>
        </table>
      </body></html>
    `;
    const plain = stripHtmlToPlainText(html);
    assert.ok(plain.includes('1. Okulun Genel Durumu'));
    assert.ok(plain.includes('Mevcut durum | Ölçüldü | 12 şube, 320 öğrenci, 24 öğretmen'));
    assert.ok(!plain.includes('<table'));
    assert.ok(!plain.includes('font-family'));
  });

  it('parses structured Turkish school reports into the 10 standard sections and 8 fields', () => {
    const sampleText = [
      '1. Okulun Genel Durumu',
      'Mevcut durum: Okulumuzda 14 şube, 340 öğrenci ve 28 öğretmen bulunmaktadır.',
      'Gelecek yıl önerisi: Yeni bir teknoloji sınıfı planlanmalıdır.',
      '',
      '2. Akademik Gelişim',
      'Mevcut durum: 8. sınıf deneme net ortalaması 64,2 olarak gerçekleşmiştir.',
      'Geçen yılla karşılaştırma: Geçen yıla göre %6 artış sağlanmıştır.',
      'Karşılaşılan sorunlar: Matematik problem okuma hızında eksiklik görülmüştür.',
      '',
      '6. Veli Katılımı ve İletişim',
      'Yapılan çalışmalar: Dönem başına 2 genel veli toplantısı ve 45 ev ziyareti yapıldı.',
      'Elde edilen sonuç: Veli katılım oranı %78 seviyesine ulaştı.',
    ].join('\n');

    const parsed = parseAnnualReportTextRuleBased(sampleText);
    assert.equal(parsed.matchedCount, 7);
    assert.ok(parsed.sections.sec_1_genel_durum?.mevcutDurum?.includes('340 öğrenci'));
    assert.ok(parsed.sections.sec_1_genel_durum?.gelecekYilOnerisi?.includes('teknoloji sınıfı'));
    assert.ok(parsed.sections.sec_2_akademik?.gecenYillaKarsilastirma?.includes('%6 artış'));
    assert.ok(parsed.sections.sec_6_veli_katilim?.eldeEdilenSonuc?.includes('%78'));
  });

  it('whitelists valid section/field keys and ignores bare zero placeholders', () => {
    const sanitized = sanitizeExternalReportSections({
      sec_1_genel_durum: {
        mevcutDurum: '10 şube ve 210 öğrenci mevcuttur.',
        karsilasilanSorunlar: '0',
        gelisimIhtiyaci: 'Henüz veri yok',
        unknownField: 'should be stripped',
      },
      malicious_section: {
        mevcutDurum: 'should be stripped',
      },
    });

    assert.deepEqual(Object.keys(sanitized), ['sec_1_genel_durum']);
    assert.equal(sanitized.sec_1_genel_durum?.mevcutDurum, '10 şube ve 210 öğrenci mevcuttur.');
    assert.equal(sanitized.sec_1_genel_durum?.karsilasilanSorunlar, undefined);
    assert.equal(sanitized.sec_1_genel_durum?.gelisimIhtiyaci, undefined);
  });

  it('summarizes filled vs empty coverage and merges safely in fill_empty vs overwrite modes', () => {
    const doc = makeEmptyAnnualReportDoc();
    doc.sections.sec_1_genel_durum.fields.mevcutDurum = {
      value: 'Mevcut elle girilmiş veri',
      status: 'measured',
    };

    const incoming = mergeExternalReportSections(
      {
        sec_1_genel_durum: {
          mevcutDurum: 'Dış rapordan gelen veri',
          yapilanCalismalar: 'Dış rapordan yapılan çalışmalar',
        },
      },
      {
        sec_5_rehberlik: {
          mevcutDurum: 'Rehberlik servisi 120 görüşme gerçekleştirdi.',
        },
      }
    );

    const coverage = summarizeExternalReportCoverage(incoming, doc);
    assert.equal(coverage.totalFields, 80);
    assert.equal(coverage.filledCount, 3);
    assert.equal(coverage.emptyCount, 77);
    assert.equal(coverage.coveredSectionsCount, 2);

    // Mode: fill_empty preserves existing sec_1_genel_durum.mevcutDurum
    const fillEmptyRes = applyExternalReportToDoc(doc, incoming, {
      mode: 'fill_empty',
      selectedKeys: new Set(coverage.flatFilledItems.map((i) => i.keyPath)),
      localGoals: [{ title: 'Okuma kültürünü güçlendirmek', target: 'Aylık 2 kitap' }],
      includeLocalGoals: true,
    });
    assert.equal(fillEmptyRes.appliedCount, 2);
    assert.equal(fillEmptyRes.skippedExistingCount, 1);
    assert.equal(fillEmptyRes.goalsAddedCount, 1);
    assert.equal(
      fillEmptyRes.nextReport.sections.sec_1_genel_durum.fields.mevcutDurum.value,
      'Mevcut elle girilmiş veri'
    );
    assert.equal(
      fillEmptyRes.nextReport.sections.sec_1_genel_durum.fields.yapilanCalismalar.value,
      'Dış rapordan yapılan çalışmalar'
    );
    assert.equal(
      fillEmptyRes.nextReport.sections.sec_1_genel_durum.fields.yapilanCalismalar.status,
      'measured'
    );

    // Mode: overwrite replaces existing value when selected
    const overwriteRes = applyExternalReportToDoc(doc, incoming, {
      mode: 'overwrite',
      selectedKeys: new Set(['sec_1_genel_durum.mevcutDurum']),
    });
    assert.equal(overwriteRes.appliedCount, 1);
    assert.equal(
      overwriteRes.nextReport.sections.sec_1_genel_durum.fields.mevcutDurum.value,
      'Dış rapordan gelen veri'
    );
  });
});
