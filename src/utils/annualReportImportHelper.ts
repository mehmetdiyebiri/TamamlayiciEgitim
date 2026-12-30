import {
  ANNUAL_REPORT_10_SECTIONS,
  ANNUAL_REPORT_8_FIELDS,
  AnnualReportFieldKey,
  AnnualReportSectionId,
  AnnualSchoolReportDoc,
  LocalDevelopmentGoal,
  MAX_LOCAL_DEVELOPMENT_GOALS,
} from '../types/okulGelisim';

function isBareZeroPlaceholder(value: string | undefined | null): boolean {
  const trimmed = String(value ?? '').trim();
  return trimmed === '0' || trimmed === '0.0' || trimmed === '0,0' || trimmed === '-' || trimmed === '—';
}

export type ExternalReportFieldPath = `${AnnualReportSectionId}.${AnnualReportFieldKey}`;

export type ExternalReportParsedSections = Partial<
  Record<AnnualReportSectionId, Partial<Record<AnnualReportFieldKey, string>>>
>;

export interface ExternalReportParsedGoal {
  title: string;
  indicator?: string;
  baseline?: string;
  target?: string;
  relatedSectionId?: AnnualReportSectionId;
  responsible?: string;
}

export interface ExternalReportParseResult {
  fileName: string;
  fileType: 'word' | 'pdf' | 'excel';
  method: 'ai_and_rules' | 'ai' | 'rule_based';
  aiWarning?: string;
  extractedCharCount: number;
  sections: ExternalReportParsedSections;
  localGoals?: ExternalReportParsedGoal[];
  summaryNote?: string;
}

export interface ExternalReportFlatItem {
  keyPath: ExternalReportFieldPath;
  sectionId: AnnualReportSectionId;
  sectionOrder: number;
  sectionTitle: string;
  fieldKey: AnnualReportFieldKey;
  fieldLabel: string;
  extractedValue: string;
  existingValue: string;
  hasExistingValue: boolean;
}

export interface ExternalReportSectionCoverage {
  sectionId: AnnualReportSectionId;
  order: number;
  title: string;
  filledFields: ExternalReportFlatItem[];
  emptyFields: { fieldKey: AnnualReportFieldKey; fieldLabel: string; keyPath: ExternalReportFieldPath }[];
}

export interface ExternalReportCoverageSummary {
  totalFields: number;
  filledCount: number;
  emptyCount: number;
  coveredSectionsCount: number;
  perSection: ExternalReportSectionCoverage[];
  flatFilledItems: ExternalReportFlatItem[];
}

const VALID_SECTION_IDS = new Set<AnnualReportSectionId>(
  ANNUAL_REPORT_10_SECTIONS.map((s) => s.id)
);
const VALID_FIELD_KEYS = new Set<AnnualReportFieldKey>(
  ANNUAL_REPORT_8_FIELDS.map((f) => f.key)
);

const MAX_FIELD_VALUE_LENGTH = 4000;

export function normalizeTrForMatch(input: string): string {
  return String(input || '')
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .replace(/ı/g, 'i')
    .replace(/Ğ/g, 'g')
    .replace(/ğ/g, 'g')
    .replace(/Ü/g, 'u')
    .replace(/ü/g, 'u')
    .replace(/Ş/g, 's')
    .replace(/ş/g, 's')
    .replace(/Ö/g, 'o')
    .replace(/ö/g, 'o')
    .replace(/Ç/g, 'c')
    .replace(/ç/g, 'c')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function stripHtmlToPlainText(html: string): string {
  if (!html) return '';
  return String(html)
    .replace(/<style[\s\S]*?<\/style>/gi, '\n')
    .replace(/<script[\s\S]*?<\/script>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li|tr|section|article)>/gi, '\n')
    .replace(/<\/(td|th)>/gi, ' | ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .split('\n')
    .map((line) =>
      line
        .replace(/[ \t]+/g, ' ')
        .replace(/\s*\|\s*/g, ' | ')
        .replace(/(?:^\|\s*|\s*\|$)/g, '')
        .trim()
    )
    .filter(Boolean)
    .join('\n')
    .trim();
}

export function isMeaningfulExtractedValue(value: unknown): boolean {
  const trimmed = String(value ?? '').trim();
  if (!trimmed || trimmed.length < 2) return false;
  if (isBareZeroPlaceholder(trimmed)) return false;
  const norm = normalizeTrForMatch(trimmed);
  if (
    !norm ||
    norm === 'yok' ||
    norm === 'bos' ||
    norm === 'veri yok' ||
    norm === 'henuz veri yok' ||
    norm === 'veri bekleniyor' ||
    norm === 'olculmedi' ||
    norm === 'uygulanamaz' ||
    norm === 'girilmedi' ||
    norm === 'bilgi yok' ||
    norm === 'bulunmamaktadir'
  ) {
    return false;
  }
  return true;
}

export function sanitizeExternalReportSections(raw: unknown): ExternalReportParsedSections {
  const result: ExternalReportParsedSections = {};
  if (!raw || typeof raw !== 'object') return result;

  for (const [secKey, secVal] of Object.entries(raw as Record<string, unknown>)) {
    if (!VALID_SECTION_IDS.has(secKey as AnnualReportSectionId)) continue;
    if (!secVal || typeof secVal !== 'object') continue;

    const cleanFields: Partial<Record<AnnualReportFieldKey, string>> = {};
    for (const [fieldKey, fieldVal] of Object.entries(secVal as Record<string, unknown>)) {
      if (!VALID_FIELD_KEYS.has(fieldKey as AnnualReportFieldKey)) continue;
      if (!isMeaningfulExtractedValue(fieldVal)) continue;
      const trimmed = String(fieldVal).trim().slice(0, MAX_FIELD_VALUE_LENGTH);
      if (trimmed) {
        cleanFields[fieldKey as AnnualReportFieldKey] = trimmed;
      }
    }

    if (Object.keys(cleanFields).length > 0) {
      result[secKey as AnnualReportSectionId] = cleanFields;
    }
  }

  return result;
}

export function sanitizeExternalLocalGoals(raw: unknown): ExternalReportParsedGoal[] {
  if (!Array.isArray(raw)) return [];
  const goals: ExternalReportParsedGoal[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const title = String(obj.title || '').trim().slice(0, 240);
    if (!isMeaningfulExtractedValue(title)) continue;
    const relatedRaw = String(obj.relatedSectionId || '').trim() as AnnualReportSectionId;
    goals.push({
      title,
      indicator: String(obj.indicator || '').trim().slice(0, 240) || undefined,
      baseline: String(obj.baseline || '').trim().slice(0, 160) || undefined,
      target: String(obj.target || '').trim().slice(0, 240) || undefined,
      relatedSectionId: VALID_SECTION_IDS.has(relatedRaw) ? relatedRaw : 'sec_2_akademik',
      responsible: String(obj.responsible || '').trim().slice(0, 140) || undefined,
    });
    if (goals.length >= MAX_LOCAL_DEVELOPMENT_GOALS) break;
  }
  return goals;
}

const SECTION_KEYWORDS: Record<AnnualReportSectionId, string[]> = {
  sec_1_genel_durum: [
    'okulun genel durumu',
    'genel durum',
    'kurum kimligi',
    'kurumsal kimlik',
    'ogrenci sayisi',
    'sube sayisi',
    'personel yapisi',
    'genel bilgiler',
  ],
  sec_2_akademik: [
    'akademik gelisim',
    'akademik basari',
    'sinav sonuclari',
    'lgs',
    'yks',
    'not ortalamasi',
    'devamsizlik',
    'okuma yazma',
    'ogrenme kaybi',
    'deneme sinavi',
  ],
  sec_3_ogretmen_zumre: [
    'ogretmen ve zumre',
    'zumre calismalari',
    'zumre raporlari',
    'mesleki gelisim',
    'hizmet ici',
    'ogretmen kadrosu',
    'brans',
  ],
  sec_4_sosyal_kulturel: [
    'sosyal kulturel',
    'sportif',
    'degerler egitimi',
    'kulup calismalari',
    'sosyal etkinlik',
    'sanat',
    'yarisma',
    'proje ve etkinlik',
  ],
  sec_5_rehberlik: [
    'rehberlik',
    'psikolojik danisma',
    'pdr',
    'okul iklimi',
    'disiplin',
    'akran zorbaligi',
    'uyum sureci',
    'bep',
  ],
  sec_6_veli_katilim: [
    'veli katilimi',
    'veli iletisim',
    'okul aile birligi',
    'veli toplantisi',
    'ev ziyareti',
    'aile egitimi',
  ],
  sec_7_fiziksel_mali: [
    'fiziksel',
    'mali',
    'donanim',
    'guvenlik',
    'butce',
    'bakim onarim',
    'laboratuvar',
    'kutuphane',
    'bina',
    'is sagligi',
  ],
  sec_8_gzft_swot: [
    'gzft',
    'swot',
    'guclu yonler',
    'zayif yonler',
    'firsatlar',
    'tehditler',
  ],
  sec_9_kurul_kararlari: [
    'kurul kararlari',
    'ogretmenler kurulu',
    'sok',
    'sube ogretmenler kurulu',
    'komisyon kararlari',
    'alınan kararlar',
    'alinan kararlar',
  ],
  sec_10_sorun_cozum: [
    'temel sorunlar',
    'cozum onerileri',
    'sorun ve cozum',
    'gelecek yil eylem',
    'iyilestirme plani',
    'genel degerlendirme ve oneriler',
  ],
};

const FIELD_LABEL_PATTERNS: { key: AnnualReportFieldKey; patterns: string[] }[] = [
  {
    key: 'mevcutDurum',
    patterns: ['mevcut durum', 'mevcut tablo', 'genel gorunum', 'durum analizi', 'durum tespiti'],
  },
  {
    key: 'gecenYillaKarsilastirma',
    patterns: [
      'gecen yilla karsilastirma',
      'onceki yilla karsilastirma',
      'onceki yil ile karsilastirma',
      'yillar arasi karsilastirma',
      'gecen yila gore',
    ],
  },
  {
    key: 'yapilanCalismalar',
    patterns: [
      'yapilan calismalar',
      'yurutulen faaliyetler',
      'gerceklestirilen calismalar',
      'uygulanan faaliyetler',
      'yapilan etkinlikler',
    ],
  },
  {
    key: 'eldeEdilenSonuc',
    patterns: [
      'elde edilen sonuc',
      'elde edilen sonuclar',
      'ciktilar ve sonuclar',
      'ulasilan sonuc',
      'sonuclar ve basarilar',
    ],
  },
  {
    key: 'karsilasilanSorunlar',
    patterns: [
      'karsilasilan sorunlar',
      'yasanan sorunlar',
      'tespit edilen sorunlar',
      'guclukler ve aksakliklar',
      'sorunlar',
    ],
  },
  {
    key: 'sorununMuhtemelNedeni',
    patterns: [
      'sorunun muhtemel nedeni',
      'sorunlarin muhtemel nedenleri',
      'kok neden',
      'muhtemel neden',
      'sorunun nedeni',
      'sebepler',
    ],
  },
  {
    key: 'gelisimIhtiyaci',
    patterns: [
      'gelisim ihtiyaci',
      'gelistirilmesi gereken',
      'iyilestirme ihtiyaci',
      'ihtiyaclar',
    ],
  },
  {
    key: 'gelecekYilOnerisi',
    patterns: [
      'gelecek yil onerisi',
      'gelecek yil onerileri',
      'gelecek donem onerileri',
      'cozum onerisi',
      'cozum onerileri',
      'oneriler',
    ],
  },
];

function detectSectionFromText(line: string): AnnualReportSectionId | null {
  const raw = line.trim();
  if (!raw || raw.length > 220) return null;
  const norm = normalizeTrForMatch(raw);
  if (!norm) return null;

  // 1. Explicit numbered heading like "1. Okulun Genel Durumu" or "Başlık 2: ..."
  const numMatch = raw.match(/^(?:b[oö]l[uü]m|ba[sş]l[ıi]k)?\s*(10|[1-9])\s*[.):\-–]\s*(.+)$/i);
  if (numMatch) {
    const numOrder = parseInt(numMatch[1], 10);
    const restNorm = normalizeTrForMatch(numMatch[2]);
    const secDef = ANNUAL_REPORT_10_SECTIONS.find((s) => s.number === numOrder);
    if (secDef) {
      const kws = SECTION_KEYWORDS[secDef.id];
      if (
        restNorm.includes(normalizeTrForMatch(secDef.shortTitle)) ||
        kws.some((kw) => restNorm.includes(kw))
      ) {
        return secDef.id;
      }
    }
  }

  // 2. Direct title / strong keyword match (preferring shorter heading-like lines)
  let bestId: AnnualReportSectionId | null = null;
  let bestScore = 0;

  for (const sec of ANNUAL_REPORT_10_SECTIONS) {
    const titleNorm = normalizeTrForMatch(sec.title);
    const shortNorm = normalizeTrForMatch(sec.shortTitle);
    if (norm === titleNorm || norm === shortNorm || norm.startsWith(`${sec.number} ${shortNorm}`)) {
      return sec.id;
    }
    let score = 0;
    if (norm.includes(titleNorm)) score += 6;
    if (norm.includes(shortNorm)) score += 4;
    for (const kw of SECTION_KEYWORDS[sec.id]) {
      if (norm.includes(kw)) score += 2;
    }
    if (score > bestScore) {
      bestScore = score;
      bestId = sec.id;
    }
  }

  // Require stronger evidence if the line is long (body text vs heading)
  const threshold = raw.length <= 95 ? 2 : 5;
  return bestScore >= threshold ? bestId : null;
}

function detectFieldFromText(
  line: string
): { fieldKey: AnnualReportFieldKey; inlineValue: string } | null {
  const trimmed = line.trim();
  if (!trimmed) return null;

  // Check pipe-separated or colon-separated prefix first
  const sepMatch = trimmed.match(/^([^:|–—\-]{3,65})\s*[:|–—]\s*(.*)$/);
  const candidateLabel = sepMatch ? sepMatch[1] : trimmed.length <= 60 ? trimmed : '';
  if (!candidateLabel) return null;

  const normLabel = normalizeTrForMatch(candidateLabel);
  if (!normLabel) return null;

  for (const entry of FIELD_LABEL_PATTERNS) {
    for (const pattern of entry.patterns) {
      if (normLabel === pattern || normLabel.startsWith(pattern) || normLabel.includes(pattern)) {
        return {
          fieldKey: entry.key,
          inlineValue: sepMatch ? sepMatch[2].trim() : '',
        };
      }
    }
  }
  return null;
}

/**
 * Deterministic parser for external Word/PDF/Excel school reports.
 * Handles both ARİF-exported tabular templates and general structured Turkish school reports.
 */
export function parseAnnualReportTextRuleBased(rawText: string): {
  sections: ExternalReportParsedSections;
  localGoals: ExternalReportParsedGoal[];
  matchedCount: number;
} {
  const cleanText = String(rawText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = cleanText.split('\n').map((l) => l.trim()).filter(Boolean);

  const buckets: Partial<Record<AnnualReportSectionId, Partial<Record<AnnualReportFieldKey, string[]>>>> = {};

  const pushValue = (secId: AnnualReportSectionId, fieldKey: AnnualReportFieldKey, val: string) => {
    const cleaned = val.trim();
    if (!isMeaningfulExtractedValue(cleaned)) return;
    if (!buckets[secId]) buckets[secId] = {};
    if (!buckets[secId]![fieldKey]) buckets[secId]![fieldKey] = [];
    const arr = buckets[secId]![fieldKey]!;
    if (!arr.includes(cleaned)) {
      arr.push(cleaned);
    }
  };

  let currentSection: AnnualReportSectionId | null = null;
  let currentField: AnnualReportFieldKey | null = null;

  for (const line of lines) {
    // Pattern A: Pipe-delimited Excel/Word table row: "1. Okulun Genel Durumu | Mevcut durum | Ölçüldü | ..."
    if (line.includes('|')) {
      const cells = line.split('|').map((c) => c.trim()).filter((c) => c.length > 0);
      if (cells.length >= 2) {
        const secFromCell0 = detectSectionFromText(cells[0]);
        const fieldFromCell0 = detectFieldFromText(cells[0]);
        const fieldFromCell1 = cells.length >= 2 ? detectFieldFromText(cells[1]) : null;

        if (secFromCell0 && fieldFromCell1 && cells.length >= 3) {
          currentSection = secFromCell0;
          currentField = fieldFromCell1.fieldKey;
          // Skip optional status cell like "Ölçüldü" / "Veri Bekleniyor"
          const remaining = cells.slice(2).filter((c) => {
            const n = normalizeTrForMatch(c);
            return n !== 'olculdu' && n !== 'olculmedi' && n !== 'uygulanamaz' && n !== 'veri bekleniyor';
          });
          if (remaining.length > 0) {
            pushValue(secFromCell0, fieldFromCell1.fieldKey, remaining.join(' — '));
          }
          continue;
        }

        if (currentSection && fieldFromCell0 && cells.length >= 2) {
          currentField = fieldFromCell0.fieldKey;
          const remaining = cells.slice(1).filter((c) => {
            const n = normalizeTrForMatch(c);
            return n !== 'olculdu' && n !== 'olculmedi' && n !== 'uygulanamaz' && n !== 'veri bekleniyor';
          });
          if (remaining.length > 0) {
            pushValue(currentSection, fieldFromCell0.fieldKey, remaining.join(' — '));
          }
          continue;
        }
      }
    }

    // Pattern B: If already inside a section, explicit field labels (e.g. "Gelecek yıl önerisi: ...")
    // take precedence over section heuristics unless the line is an explicit numbered section header.
    const isExplicitNumberedHeading = /^(?:b[oö]l[uü]m|ba[sş]l[ıi]k)?\s*(10|[1-9])\s*[.):\-–]\s+/i.test(
      line
    );
    if (currentSection && !isExplicitNumberedHeading) {
      const detectedField = detectFieldFromText(line);
      if (detectedField) {
        currentField = detectedField.fieldKey;
        if (detectedField.inlineValue) {
          pushValue(currentSection, detectedField.fieldKey, detectedField.inlineValue);
        }
        continue;
      }
    }

    // Pattern C: Section heading line
    const detectedSec = detectSectionFromText(line);
    if (detectedSec) {
      currentSection = detectedSec;
      currentField = null;
      // If heading has inline content after colon/dash that is long, store under mevcutDurum
      const colonIdx = line.indexOf(':');
      if (colonIdx > 3 && colonIdx < 80) {
        const afterColon = line.slice(colonIdx + 1).trim();
        if (afterColon.length >= 20) {
          pushValue(detectedSec, 'mevcutDurum', afterColon);
          currentField = 'mevcutDurum';
        }
      }
      continue;
    }

    // Pattern D: Body line under current section (& current field, defaulting to mevcutDurum)
    if (currentSection) {
      const targetField: AnnualReportFieldKey = currentField || 'mevcutDurum';
      if (line.length >= 8) {
        pushValue(currentSection, targetField, line);
      }
    }
  }

  const sections: ExternalReportParsedSections = {};
  let matchedCount = 0;
  for (const [secId, fields] of Object.entries(buckets)) {
    if (!fields) continue;
    const secOut: Partial<Record<AnnualReportFieldKey, string>> = {};
    for (const [fKey, parts] of Object.entries(fields)) {
      if (!parts || parts.length === 0) continue;
      const joined = parts.join('\n').trim().slice(0, MAX_FIELD_VALUE_LENGTH);
      if (isMeaningfulExtractedValue(joined)) {
        secOut[fKey as AnnualReportFieldKey] = joined;
        matchedCount += 1;
      }
    }
    if (Object.keys(secOut).length > 0) {
      sections[secId as AnnualReportSectionId] = secOut;
    }
  }

  return { sections, localGoals: [], matchedCount };
}

export function mergeExternalReportSections(
  primary: ExternalReportParsedSections,
  fallback: ExternalReportParsedSections
): ExternalReportParsedSections {
  const merged: ExternalReportParsedSections = {};

  for (const sec of ANNUAL_REPORT_10_SECTIONS) {
    const pSec = primary[sec.id] || {};
    const fSec = fallback[sec.id] || {};
    const out: Partial<Record<AnnualReportFieldKey, string>> = {};

    for (const field of ANNUAL_REPORT_8_FIELDS) {
      const pVal = pSec[field.key]?.trim() || '';
      const fVal = fSec[field.key]?.trim() || '';
      if (isMeaningfulExtractedValue(pVal)) {
        out[field.key] = pVal;
      } else if (isMeaningfulExtractedValue(fVal)) {
        out[field.key] = fVal;
      }
    }

    if (Object.keys(out).length > 0) {
      merged[sec.id] = out;
    }
  }

  return merged;
}

export function summarizeExternalReportCoverage(
  sections: ExternalReportParsedSections,
  currentReport?: AnnualSchoolReportDoc
): ExternalReportCoverageSummary {
  const totalFields = ANNUAL_REPORT_10_SECTIONS.length * ANNUAL_REPORT_8_FIELDS.length;
  const perSection: ExternalReportSectionCoverage[] = [];
  const flatFilledItems: ExternalReportFlatItem[] = [];
  let filledCount = 0;
  let coveredSectionsCount = 0;

  for (const sec of ANNUAL_REPORT_10_SECTIONS) {
    const secData = sections[sec.id] || {};
    const filledFields: ExternalReportFlatItem[] = [];
    const emptyFields: {
      fieldKey: AnnualReportFieldKey;
      fieldLabel: string;
      keyPath: ExternalReportFieldPath;
    }[] = [];

    for (const field of ANNUAL_REPORT_8_FIELDS) {
      const keyPath: ExternalReportFieldPath = `${sec.id}.${field.key}`;
      const val = (secData[field.key] || '').trim();
      if (isMeaningfulExtractedValue(val)) {
        const existingValue = currentReport?.sections?.[sec.id]?.fields?.[field.key]?.value?.trim() || '';
        const hasExistingValue =
          existingValue.length > 0 && !isBareZeroPlaceholder(existingValue);
        const item: ExternalReportFlatItem = {
          keyPath,
          sectionId: sec.id,
          sectionOrder: sec.number,
          sectionTitle: sec.title,
          fieldKey: field.key,
          fieldLabel: field.label,
          extractedValue: val,
          existingValue,
          hasExistingValue,
        };
        filledFields.push(item);
        flatFilledItems.push(item);
        filledCount += 1;
      } else {
        emptyFields.push({
          fieldKey: field.key,
          fieldLabel: field.label,
          keyPath,
        });
      }
    }

    if (filledFields.length > 0) {
      coveredSectionsCount += 1;
    }

    perSection.push({
      sectionId: sec.id,
      order: sec.number,
      title: sec.title,
      filledFields,
      emptyFields,
    });
  }

  return {
    totalFields,
    filledCount,
    emptyCount: totalFields - filledCount,
    coveredSectionsCount,
    perSection,
    flatFilledItems,
  };
}

export function applyExternalReportToDoc(
  report: AnnualSchoolReportDoc,
  sections: ExternalReportParsedSections,
  options: {
    mode: 'fill_empty' | 'overwrite';
    selectedKeys?: Set<string>;
    editedValues?: Record<string, string>;
    localGoals?: ExternalReportParsedGoal[];
    includeLocalGoals?: boolean;
  }
): {
  nextReport: AnnualSchoolReportDoc;
  appliedCount: number;
  skippedExistingCount: number;
  goalsAddedCount: number;
} {
  let appliedCount = 0;
  let skippedExistingCount = 0;
  const nextSections = { ...report.sections };

  for (const sec of ANNUAL_REPORT_10_SECTIONS) {
    const incomingSec = sections[sec.id];
    if (!incomingSec) continue;

    const currentSec = nextSections[sec.id];
    const nextFields = { ...currentSec.fields };
    let secChanged = false;

    for (const field of ANNUAL_REPORT_8_FIELDS) {
      const keyPath: ExternalReportFieldPath = `${sec.id}.${field.key}`;
      if (options.selectedKeys && !options.selectedKeys.has(keyPath)) continue;

      const rawVal =
        options.editedValues && options.editedValues[keyPath] !== undefined
          ? options.editedValues[keyPath]
          : incomingSec[field.key];
      const nextVal = String(rawVal || '').trim().slice(0, MAX_FIELD_VALUE_LENGTH);
      if (!isMeaningfulExtractedValue(nextVal)) continue;

      const existingField = nextFields[field.key];
      const hasExisting =
        existingField.value.trim().length > 0 && !isBareZeroPlaceholder(existingField.value);

      if (hasExisting && options.mode === 'fill_empty') {
        skippedExistingCount += 1;
        continue;
      }

      nextFields[field.key] = {
        ...existingField,
        value: nextVal,
        status: 'measured',
      };
      appliedCount += 1;
      secChanged = true;
    }

    if (secChanged) {
      nextSections[sec.id] = {
        ...currentSec,
        fields: nextFields,
      };
    }
  }

  let nextGoals = report.localGoals;
  let goalsAddedCount = 0;

  if (options.includeLocalGoals && Array.isArray(options.localGoals) && options.localGoals.length > 0) {
    const existingTitles = new Set(
      report.localGoals.map((g) => normalizeTrForMatch(g.title))
    );
    const additions: LocalDevelopmentGoal[] = [];
    for (const g of options.localGoals) {
      if (report.localGoals.length + additions.length >= MAX_LOCAL_DEVELOPMENT_GOALS) break;
      const normTitle = normalizeTrForMatch(g.title);
      if (!normTitle || existingTitles.has(normTitle)) continue;
      existingTitles.add(normTitle);
      additions.push({
        id: `goal_imp_${Date.now()}_${additions.length + 1}`,
        title: g.title,
        indicator: g.indicator || '',
        baseline: g.baseline || '',
        baselineStatus: g.baseline ? 'measured' : 'pending_data',
        target: g.target || '',
        relatedSectionId: g.relatedSectionId || 'sec_2_akademik',
        responsible: g.responsible || '',
        status: 'planned',
      });
    }
    if (additions.length > 0) {
      nextGoals = [...report.localGoals, ...additions];
      goalsAddedCount = additions.length;
    }
  }

  return {
    nextReport: {
      ...report,
      sections: nextSections,
      localGoals: nextGoals,
    },
    appliedCount,
    skippedExistingCount,
    goalsAddedCount,
  };
}
