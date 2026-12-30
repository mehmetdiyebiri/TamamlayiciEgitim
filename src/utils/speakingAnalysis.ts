export type SpeechLangKey = 'tr' | 'en' | 'ar';

export interface SpeechLangRecord {
  term1Duration: string;
  term1TotalWords: string;
  term1UniqueWords: string;
  term2Duration: string;
  term2TotalWords: string;
  term2UniqueWords: string;
}

export interface SpeechSkillsMap {
  tr: SpeechLangRecord;
  en: SpeechLangRecord;
  ar: SpeechLangRecord;
}

export const EMPTY_SPEECH_LANG_RECORD: SpeechLangRecord = {
  term1Duration: '',
  term1TotalWords: '',
  term1UniqueWords: '',
  term2Duration: '',
  term2TotalWords: '',
  term2UniqueWords: '',
};

export const SPEECH_LANG_LABELS: Record<SpeechLangKey, string> = {
  tr: 'Türkçe',
  en: 'İngilizce',
  ar: 'Arapça',
};

export interface TermSpeechMetrics {
  durationSec: number;
  totalWords: number;
  uniqueWords: number;
  fluencyWpm: number | null;
  diversityPct: number | null;
  hasAnyValue: boolean;
  isComplete: boolean;
}

export interface ClassSpeechTermAverage {
  sampleSize: number;
  avgDurationSec: number;
  avgTotalWords: number;
  avgUniqueWords: number;
  avgFluencyWpm: number | null;
  avgDiversityPct: number | null;
}

export interface SpeechDeltaMetric {
  label: string;
  term1Display: string;
  term2Display: string;
  diffPercent: number | null;
  diffPoints?: number | null;
  direction: 'up' | 'down' | 'flat';
}

export interface SpeechVerbalAnalysisResult {
  mode: 'empty' | 'term1_only' | 'term2_only' | 'comparison';
  langKey: SpeechLangKey;
  langLabel: string;
  term1: TermSpeechMetrics;
  term2: TermSpeechMetrics;
  classAvgTerm1: ClassSpeechTermAverage | null;
  classAvgTerm2: ClassSpeechTermAverage | null;
  verdictLabel: string;
  verdictTone: 'emerald' | 'blue' | 'amber' | 'rose' | 'slate';
  summaryText: string;
  deltas: SpeechDeltaMetric[];
}

const cleanNonEmpty = (val: unknown): string => {
  if (val === undefined || val === null) return '';
  const str = String(val).trim();
  return str;
};

const pickFirstNonEmpty = (...values: unknown[]): string => {
  for (const v of values) {
    const cleaned = cleanNonEmpty(v);
    if (cleaned !== '') return cleaned;
  }
  return '';
};

/**
 * Extracts a single language's speech record from any portfolio document,
 * supporting dedicated top-level keys (`speechSkillsTr`, `speechSkillsEn`, `speechSkillsAr`),
 * nested `speechSkills.{lang}`, and legacy Turkish flat keys (`term1SpeechDuration` etc.).
 */
export function extractLangSpeechFromDoc(doc: any, lang: SpeechLangKey): SpeechLangRecord {
  if (!doc || typeof doc !== 'object') return { ...EMPTY_SPEECH_LANG_RECORD };

  const dedicatedKey =
    lang === 'tr' ? 'speechSkillsTr' : lang === 'en' ? 'speechSkillsEn' : 'speechSkillsAr';
  const dedicated = doc[dedicatedKey] && typeof doc[dedicatedKey] === 'object' ? doc[dedicatedKey] : {};
  const nested =
    doc.speechSkills && typeof doc.speechSkills === 'object' && doc.speechSkills[lang] && typeof doc.speechSkills[lang] === 'object'
      ? doc.speechSkills[lang]
      : {};

  if (lang === 'tr') {
    return {
      term1Duration: pickFirstNonEmpty(dedicated.term1Duration, nested.term1Duration, doc.term1SpeechDuration),
      term1TotalWords: pickFirstNonEmpty(dedicated.term1TotalWords, nested.term1TotalWords, doc.term1SpeechTotalWords),
      term1UniqueWords: pickFirstNonEmpty(dedicated.term1UniqueWords, nested.term1UniqueWords, doc.term1SpeechUniqueWords),
      term2Duration: pickFirstNonEmpty(dedicated.term2Duration, nested.term2Duration, doc.term2SpeechDuration),
      term2TotalWords: pickFirstNonEmpty(dedicated.term2TotalWords, nested.term2TotalWords, doc.term2SpeechTotalWords),
      term2UniqueWords: pickFirstNonEmpty(dedicated.term2UniqueWords, nested.term2UniqueWords, doc.term2SpeechUniqueWords),
    };
  }

  return {
    term1Duration: pickFirstNonEmpty(dedicated.term1Duration, nested.term1Duration),
    term1TotalWords: pickFirstNonEmpty(dedicated.term1TotalWords, nested.term1TotalWords),
    term1UniqueWords: pickFirstNonEmpty(dedicated.term1UniqueWords, nested.term1UniqueWords),
    term2Duration: pickFirstNonEmpty(dedicated.term2Duration, nested.term2Duration),
    term2TotalWords: pickFirstNonEmpty(dedicated.term2TotalWords, nested.term2TotalWords),
    term2UniqueWords: pickFirstNonEmpty(dedicated.term2UniqueWords, nested.term2UniqueWords),
  };
}

/**
 * Deeply merges speech skills across multiple portfolio documents sorted oldest -> newest.
 * A newer non-empty value overrides an older value, while empty strings NEVER wipe out saved values.
 */
export function deepMergeSpeechSkillsFromDocs(sortedDocs: any[]): SpeechSkillsMap {
  const result: SpeechSkillsMap = {
    tr: { ...EMPTY_SPEECH_LANG_RECORD },
    en: { ...EMPTY_SPEECH_LANG_RECORD },
    ar: { ...EMPTY_SPEECH_LANG_RECORD },
  };

  const fields: (keyof SpeechLangRecord)[] = [
    'term1Duration',
    'term1TotalWords',
    'term1UniqueWords',
    'term2Duration',
    'term2TotalWords',
    'term2UniqueWords',
  ];

  const langs: SpeechLangKey[] = ['tr', 'en', 'ar'];

  for (const docItem of sortedDocs || []) {
    for (const lang of langs) {
      const extracted = extractLangSpeechFromDoc(docItem, lang);
      for (const field of fields) {
        if (extracted[field] !== '') {
          result[lang][field] = extracted[field];
        }
      }
    }
  }

  return result;
}

export function hasAnySpeechData(rec?: Partial<SpeechLangRecord> | null): boolean {
  if (!rec) return false;
  return Boolean(
    cleanNonEmpty(rec.term1Duration) ||
      cleanNonEmpty(rec.term1TotalWords) ||
      cleanNonEmpty(rec.term1UniqueWords) ||
      cleanNonEmpty(rec.term2Duration) ||
      cleanNonEmpty(rec.term2TotalWords) ||
      cleanNonEmpty(rec.term2UniqueWords)
  );
}

const toPositiveNum = (v: unknown): number => {
  if (v === undefined || v === null || v === '') return 0;
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

export function computeTermMetrics(
  durationRaw: unknown,
  totalWordsRaw: unknown,
  uniqueWordsRaw: unknown
): TermSpeechMetrics {
  const durationSec = toPositiveNum(durationRaw);
  const totalWords = toPositiveNum(totalWordsRaw);
  const uniqueWords = toPositiveNum(uniqueWordsRaw);

  const fluencyWpm =
    durationSec > 0 && totalWords > 0 ? Math.round((totalWords / durationSec) * 60) : null;
  const diversityPct =
    totalWords > 0 && uniqueWords > 0
      ? Math.min(100, Math.round((Math.min(uniqueWords, totalWords) / totalWords) * 100))
      : null;

  return {
    durationSec,
    totalWords,
    uniqueWords,
    fluencyWpm,
    diversityPct,
    hasAnyValue: durationSec > 0 || totalWords > 0 || uniqueWords > 0,
    isComplete: durationSec > 0 && totalWords > 0,
  };
}

export function computeClassTermAverage(
  classRecords: SpeechLangRecord[],
  term: 'term1' | 'term2'
): ClassSpeechTermAverage | null {
  const validMetrics = (classRecords || [])
    .map((rec) =>
      term === 'term1'
        ? computeTermMetrics(rec.term1Duration, rec.term1TotalWords, rec.term1UniqueWords)
        : computeTermMetrics(rec.term2Duration, rec.term2TotalWords, rec.term2UniqueWords)
    )
    .filter((m) => m.isComplete);

  if (validMetrics.length === 0) return null;

  const count = validMetrics.length;
  const sumDuration = validMetrics.reduce((s, m) => s + m.durationSec, 0);
  const sumTotal = validMetrics.reduce((s, m) => s + m.totalWords, 0);
  const sumUnique = validMetrics.reduce((s, m) => s + m.uniqueWords, 0);

  const fluencyList = validMetrics.map((m) => m.fluencyWpm).filter((v): v is number => v !== null);
  const diversityList = validMetrics.map((m) => m.diversityPct).filter((v): v is number => v !== null);

  return {
    sampleSize: count,
    avgDurationSec: Math.round(sumDuration / count),
    avgTotalWords: Math.round(sumTotal / count),
    avgUniqueWords: Math.round(sumUnique / count),
    avgFluencyWpm:
      fluencyList.length > 0
        ? Math.round(fluencyList.reduce((s, v) => s + v, 0) / fluencyList.length)
        : null,
    avgDiversityPct:
      diversityList.length > 0
        ? Math.round(diversityList.reduce((s, v) => s + v, 0) / diversityList.length)
        : null,
  };
}

const calcPercentChange = (from: number, to: number): number | null => {
  if (from <= 0 || to <= 0) return null;
  return Math.round(((to - from) / from) * 100);
};

const formatSignedPercent = (pct: number): string => {
  if (pct > 0) return `+%${pct}`;
  if (pct < 0) return `-%${Math.abs(pct)}`;
  return '%0';
};

const getThresholds = (lang: SpeechLangKey) => {
  if (lang === 'tr') {
    return {
      fluencyHigh: 105,
      fluencyMid: 70,
      diversityHigh: 65,
      diversityMid: 48,
    };
  }
  return {
    fluencyHigh: 45,
    fluencyMid: 25,
    diversityHigh: 62,
    diversityMid: 45,
  };
};

const buildSingleTermAnalysis = (
  langKey: SpeechLangKey,
  langLabel: string,
  termLabel: '1. dönem' | '2. dönem',
  metrics: TermSpeechMetrics,
  classAvg: ClassSpeechTermAverage | null
): {
  verdictLabel: string;
  verdictTone: SpeechVerbalAnalysisResult['verdictTone'];
  summaryText: string;
} => {
  const th = getThresholds(langKey);

  if (!metrics.isComplete) {
    return {
      verdictLabel: 'Eksik Veri',
      verdictTone: 'slate',
      summaryText: `${langLabel} ${termLabel} otomatik analizinin hesaplanabilmesi için konuşma süresi (sn) ve toplam kelime sayısı alanlarının birlikte girilmesi gerekmektedir.`,
    };
  }

  const wpm = metrics.fluencyWpm ?? 0;
  const div = metrics.diversityPct;

  const fluencyTier = wpm >= th.fluencyHigh ? 'high' : wpm >= th.fluencyMid ? 'mid' : 'low';
  const diversityTier =
    div === null ? 'none' : div >= th.diversityHigh ? 'high' : div >= th.diversityMid ? 'mid' : 'low';

  // Sentence 1: Quantitative summary
  const diversityClause =
    div !== null
      ? ` ve %${div} kelime çeşitliliği (${metrics.uniqueWords} farklı kelime)`
      : metrics.uniqueWords > 0
      ? ` (${metrics.uniqueWords} farklı kelime)`
      : '';
  const s1 = `${langLabel} ${termLabel} değerlendirmesinde ${metrics.durationSec} saniyede toplam ${metrics.totalWords} kelime (${wpm} kelime/dk akıcılık)${diversityClause} üretmiştir.`;

  // Sentence 2: Pedagogical evaluation of fluency + lexical diversity
  let s2 = '';
  let verdictLabel = 'Dengeli Düzey';
  let verdictTone: SpeechVerbalAnalysisResult['verdictTone'] = 'blue';

  if (fluencyTier === 'high' && (diversityTier === 'high' || diversityTier === 'mid')) {
    verdictLabel = 'Üst Düzey Akıcılık';
    verdictTone = 'emerald';
    s2 =
      diversityTier === 'high'
        ? 'Konuşma akıcılığı yüksek, sözcük dağarcığı zengin ve tekrardan uzak bir ifade becerisi sergilemektedir.'
        : 'Konuşma akıcılığı güçlü ve akıcıdır; sözcük çeşitliliği ise dengeli bir seviyededir.';
  } else if (fluencyTier === 'high' && diversityTier === 'low') {
    verdictLabel = 'Akıcı · Tekrarlı';
    verdictTone = 'blue';
    s2 = 'Konuşma hızı ve akıcılığı yüksek olmakla birlikte kelime tekrarı eğilimi gözlenmektedir; yeni kavram ve eş anlamlı sözcüklerle ifade çeşitliliği güçlendirilebilir.';
  } else if (fluencyTier === 'mid' && diversityTier === 'high') {
    verdictLabel = 'Zengin Sözcük Dağarcığı';
    verdictTone = 'emerald';
    s2 = 'Akıcılığı yaş ve sınıf düzeyine uygun ilerlerken farklı kelime seçimi belirgin biçimde zengindir; düzenli konuşma pratiğiyle hızı daha da artabilir.';
  } else if (fluencyTier === 'mid' && (diversityTier === 'mid' || diversityTier === 'none')) {
    verdictLabel = 'Yeterli · Dengeli';
    verdictTone = 'blue';
    s2 = 'Konuşma akıcılığı ve kelime çeşitliliği dengeli ve gelişime açık bir düzeydedir; düzenli sözlü anlatım etkinlikleriyle akıcılık pekiştirilebilir.';
  } else if (fluencyTier === 'mid' && diversityTier === 'low') {
    verdictLabel = 'Gelişime Açık';
    verdictTone = 'amber';
    s2 = 'Konuşma akıcılığı orta düzeyde olmasına karşın benzer kelimelerin tekrarı dikkat çekmektedir; tematik kelime dağarcığı çalışmaları faydalı olacaktır.';
  } else if (fluencyTier === 'low' && diversityTier === 'high') {
    verdictLabel = 'Temkinli · Zengin';
    verdictTone = 'amber';
    s2 = 'Farklı ve özgün kelimeler seçebilmesine rağmen konuşma temposu yavaştır; yüksek sesle okuma ve kısa süreli doğaçlama konuşma pratikleriyle akıcılık desteklenmelidir.';
  } else {
    verdictLabel = 'Destek Önerilir';
    verdictTone = 'rose';
    s2 = 'Konuşma akıcılığı ve kelime üretimi hedef düzeyin altındadır; öğrencinin özgüvenini artıracak kısa diyaloglar ve düzenli sözlü ifade pratikleri planlanması önerilir.';
  }

  // Sentence 3: Class average comparison (if at least 2 students in class have data)
  let s3 = '';
  if (classAvg && classAvg.sampleSize >= 2 && classAvg.avgFluencyWpm && classAvg.avgFluencyWpm > 0) {
    const fluencyDiff = calcPercentChange(classAvg.avgFluencyWpm, wpm) ?? 0;
    const divDiff =
      div !== null && classAvg.avgDiversityPct !== null ? div - classAvg.avgDiversityPct : null;

    let fluencyRelText = 'sınıf ortalamasına paralel';
    if (fluencyDiff >= 8) {
      fluencyRelText = `sınıf ortalamasının %${fluencyDiff} üzerinde`;
    } else if (fluencyDiff <= -8) {
      fluencyRelText = `sınıf ortalamasının %${Math.abs(fluencyDiff)} altında`;
    }

    let divRelText = '';
    if (divDiff !== null) {
      if (divDiff >= 5) {
        divRelText = `, kelime çeşitliliğinde ise ortalamanın +${divDiff} puan üzerinde`;
      } else if (divDiff <= -5) {
        divRelText = `, kelime çeşitliliğinde ise ortalamanın ${Math.abs(divDiff)} puan gerisinde`;
      } else {
        divRelText = ', kelime çeşitliliğinde ortalamayla dengeli';
      }
    }

    const avgSummary =
      classAvg.avgDiversityPct !== null
        ? `${classAvg.avgFluencyWpm} kel/dk, %${classAvg.avgDiversityPct} çeşitlilik`
        : `${classAvg.avgFluencyWpm} kel/dk`;

    s3 = ` Sınıf ortalamasına (${avgSummary}; ${classAvg.sampleSize} öğrenci) kıyasla akıcılıkta ${fluencyRelText}${divRelText} bir performans göstermektedir.`;

    // Refine tone slightly if significantly above/below class average
    if (fluencyDiff >= 15 && verdictTone === 'blue') {
      verdictTone = 'emerald';
      verdictLabel = 'Sınıf Ort. Üzerinde';
    } else if (fluencyDiff <= -20 && verdictTone === 'blue') {
      verdictTone = 'amber';
      verdictLabel = 'Desteklenmeli';
    }
  } else if (termLabel === '2. dönem') {
    s3 = ' 1. dönem verisi girildiğinde dönemler arası gelişim kıyaslaması otomatik olarak hesaplanacaktır.';
  }

  return {
    verdictLabel,
    verdictTone,
    summaryText: `${s1} ${s2}${s3}`,
  };
};

export function analyzeStudentSpeechSkills(params: {
  langKey: SpeechLangKey;
  record: SpeechLangRecord;
  classRecords?: SpeechLangRecord[];
}): SpeechVerbalAnalysisResult {
  const { langKey, record, classRecords = [] } = params;
  const langLabel = SPEECH_LANG_LABELS[langKey];

  const term1 = computeTermMetrics(record.term1Duration, record.term1TotalWords, record.term1UniqueWords);
  const term2 = computeTermMetrics(record.term2Duration, record.term2TotalWords, record.term2UniqueWords);

  const classAvgTerm1 = computeClassTermAverage(classRecords, 'term1');
  const classAvgTerm2 = computeClassTermAverage(classRecords, 'term2');

  if (!term1.hasAnyValue && !term2.hasAnyValue) {
    return {
      mode: 'empty',
      langKey,
      langLabel,
      term1,
      term2,
      classAvgTerm1,
      classAvgTerm2,
      verdictLabel: 'Veri Bekleniyor',
      verdictTone: 'slate',
      summaryText: `${langLabel} için konuşma süresi, toplam kelime ve farklı kelime sayıları girildiğinde otomatik sözel değerlendirme ve dönem kıyaslaması burada oluşturulacaktır.`,
      deltas: [],
    };
  }

  // Only Term 1 entered
  if (term1.hasAnyValue && !term2.hasAnyValue) {
    const single = buildSingleTermAnalysis(langKey, langLabel, '1. dönem', term1, classAvgTerm1);
    return {
      mode: 'term1_only',
      langKey,
      langLabel,
      term1,
      term2,
      classAvgTerm1,
      classAvgTerm2,
      ...single,
      deltas: [],
    };
  }

  // Only Term 2 entered
  if (!term1.hasAnyValue && term2.hasAnyValue) {
    const single = buildSingleTermAnalysis(langKey, langLabel, '2. dönem', term2, classAvgTerm2);
    return {
      mode: 'term2_only',
      langKey,
      langLabel,
      term1,
      term2,
      classAvgTerm1,
      classAvgTerm2,
      ...single,
      deltas: [],
    };
  }

  // Both Term 1 and Term 2 have values -> Comparison mode!
  const deltas: SpeechDeltaMetric[] = [];

  const fluencyPct =
    term1.fluencyWpm && term2.fluencyWpm ? calcPercentChange(term1.fluencyWpm, term2.fluencyWpm) : null;
  if (term1.fluencyWpm !== null && term2.fluencyWpm !== null) {
    deltas.push({
      label: 'Akıcılık',
      term1Display: `${term1.fluencyWpm} kel/dk`,
      term2Display: `${term2.fluencyWpm} kel/dk`,
      diffPercent: fluencyPct,
      direction: fluencyPct === null || Math.abs(fluencyPct) < 3 ? 'flat' : fluencyPct > 0 ? 'up' : 'down',
    });
  }

  const totalWordsPct = calcPercentChange(term1.totalWords, term2.totalWords);
  if (term1.totalWords > 0 && term2.totalWords > 0) {
    deltas.push({
      label: 'Toplam Kelime',
      term1Display: `${term1.totalWords}`,
      term2Display: `${term2.totalWords}`,
      diffPercent: totalWordsPct,
      direction:
        totalWordsPct === null || Math.abs(totalWordsPct) < 3 ? 'flat' : totalWordsPct > 0 ? 'up' : 'down',
    });
  }

  const uniqueWordsPct = calcPercentChange(term1.uniqueWords, term2.uniqueWords);
  if (term1.uniqueWords > 0 && term2.uniqueWords > 0) {
    deltas.push({
      label: 'Farklı Kelime',
      term1Display: `${term1.uniqueWords}`,
      term2Display: `${term2.uniqueWords}`,
      diffPercent: uniqueWordsPct,
      direction:
        uniqueWordsPct === null || Math.abs(uniqueWordsPct) < 3 ? 'flat' : uniqueWordsPct > 0 ? 'up' : 'down',
    });
  }

  const diversityPoints =
    term1.diversityPct !== null && term2.diversityPct !== null
      ? term2.diversityPct - term1.diversityPct
      : null;
  const diversityPctChange =
    term1.diversityPct && term2.diversityPct
      ? calcPercentChange(term1.diversityPct, term2.diversityPct)
      : null;
  if (term1.diversityPct !== null && term2.diversityPct !== null) {
    deltas.push({
      label: 'Kelime Çeşitliliği',
      term1Display: `%${term1.diversityPct}`,
      term2Display: `%${term2.diversityPct}`,
      diffPercent: diversityPctChange,
      diffPoints: diversityPoints,
      direction:
        diversityPoints === null || Math.abs(diversityPoints) < 2
          ? 'flat'
          : diversityPoints > 0
          ? 'up'
          : 'down',
    });
  }

  if (!term1.isComplete || !term2.isComplete) {
    return {
      mode: 'comparison',
      langKey,
      langLabel,
      term1,
      term2,
      classAvgTerm1,
      classAvgTerm2,
      verdictLabel: 'Kısmi Kıyaslama',
      verdictTone: 'slate',
      summaryText: `${langLabel} 1. ve 2. dönem karşılaştırmasının eksiksiz yapılabilmesi için her iki dönemin konuşma süresi (sn) ve toplam kelime sayısı alanlarını tamamlayınız.`,
      deltas,
    };
  }

  // Composite score for overall direction
  const scoreComponents: number[] = [];
  if (fluencyPct !== null) scoreComponents.push(fluencyPct * 0.5);
  if (uniqueWordsPct !== null) scoreComponents.push(uniqueWordsPct * 0.3);
  if (totalWordsPct !== null) scoreComponents.push(totalWordsPct * 0.2);
  const compositeChange =
    scoreComponents.length > 0 ? Math.round(scoreComponents.reduce((a, b) => a + b, 0)) : 0;

  let verdictLabel = 'Dengeli Seyir';
  let verdictTone: SpeechVerbalAnalysisResult['verdictTone'] = 'blue';
  let headline = '';
  let guidance = '';

  if (compositeChange >= 18) {
    verdictLabel = 'Güçlü Gelişim';
    verdictTone = 'emerald';
    headline = `${langLabel} konuşma becerilerinde 1. dönemden 2. döneme belirgin ve güçlü bir gelişim kaydedilmiştir.`;
  } else if (compositeChange >= 6) {
    verdictLabel = 'Olumlu Gelişim';
    verdictTone = 'emerald';
    headline = `${langLabel} konuşma performansında 1. döneme kıyasla olumlu bir ilerleme görülmektedir.`;
  } else if (compositeChange <= -10) {
    verdictLabel = 'Gerileme · Destek Gerekli';
    verdictTone = 'rose';
    headline = `${langLabel} konuşma becerilerinde 1. döneme kıyasla 2. dönemde belirgin bir gerileme gözlenmektedir.`;
  } else if (compositeChange <= -4) {
    verdictLabel = 'Hafif Düşüş';
    verdictTone = 'amber';
    headline = `${langLabel} konuşma performansında 1. döneme göre kısmi bir düşüş dikkat çekmektedir.`;
  } else {
    verdictLabel = 'İstikrarlı Seyir';
    verdictTone = 'blue';
    headline = `${langLabel} konuşma becerilerinde 1. dönem ile 2. dönem arasında dengeli ve istikrarlı bir seyir izlenmektedir.`;
  }

  // Metric comparison detail sentence
  const detailParts: string[] = [];
  if (term1.fluencyWpm !== null && term2.fluencyWpm !== null && fluencyPct !== null) {
    const dirVerb = fluencyPct > 0 ? 'artış' : fluencyPct < 0 ? 'azalış' : 'değişim';
    detailParts.push(
      `dakikadaki akıcılık ${term1.fluencyWpm} kelime/dk'dan ${term2.fluencyWpm} kelime/dk'ya (${formatSignedPercent(fluencyPct)} ${dirVerb})`
    );
  }
  if (totalWordsPct !== null) {
    detailParts.push(
      `toplam kelime sayısı ${term1.totalWords}'den ${term2.totalWords}'e (${formatSignedPercent(totalWordsPct)})`
    );
  }
  if (uniqueWordsPct !== null) {
    detailParts.push(
      `farklı kelime sayısı ${term1.uniqueWords}'den ${term2.uniqueWords}'e (${formatSignedPercent(uniqueWordsPct)})`
    );
  }

  const detailSentence =
    detailParts.length > 0 ? ` ${detailParts.join('; ')} değişim göstermiştir.` : '';

  let diversitySentence = '';
  if (term1.diversityPct !== null && term2.diversityPct !== null && diversityPoints !== null) {
    if (diversityPoints >= 4) {
      diversitySentence = ` Kelime çeşitliliği oranı %${term1.diversityPct}'ten %${term2.diversityPct}'e (+${diversityPoints} puan) yükselerek sözcük zenginliğinin arttığını göstermektedir.`;
    } else if (diversityPoints <= -4) {
      diversitySentence = ` Kelime çeşitliliği oranı %${term1.diversityPct}'ten %${term2.diversityPct}'e (${diversityPoints} puan) gerilemiştir; ifade sırasında kelime tekrarına dikkat edilmelidir.`;
    } else {
      diversitySentence = ` Kelime çeşitliliği oranı %${term1.diversityPct} → %${term2.diversityPct} ile korunmuştur.`;
    }
  }

  // Class average comparison for Term 2 if available
  let classSentence = '';
  if (classAvgTerm2 && classAvgTerm2.sampleSize >= 2 && classAvgTerm2.avgFluencyWpm && term2.fluencyWpm) {
    const diffClass = calcPercentChange(classAvgTerm2.avgFluencyWpm, term2.fluencyWpm) ?? 0;
    if (diffClass >= 8) {
      classSentence = ` 2. dönem akıcılığı sınıf ortalamasının (${classAvgTerm2.avgFluencyWpm} kel/dk) %${diffClass} üzerindedir.`;
    } else if (diffClass <= -8) {
      classSentence = ` 2. dönem akıcılığı sınıf ortalamasının (${classAvgTerm2.avgFluencyWpm} kel/dk) %${Math.abs(diffClass)} altındadır.`;
    } else {
      classSentence = ` 2. dönem akıcılığı sınıf ortalamasıyla (${classAvgTerm2.avgFluencyWpm} kel/dk) paraleldir.`;
    }
  }

  // Tailored pedagogical recommendation
  if (fluencyPct !== null && fluencyPct > 8 && diversityPoints !== null && diversityPoints <= -5) {
    guidance = ' Akıcılık artarken kelime tekrarı eğilimi oluştuğundan farklı temalarda yeni kavramlarla konuşma egzersizleri önerilir.';
  } else if (compositeChange >= 10) {
    guidance = ' Mevcut gelişim ivmesinin korunması için sunum ve grup tartışması gibi ileri sözlü etkinliklere yönlendirilmesi yararlı olacaktır.';
  } else if (compositeChange <= -6) {
    guidance = ' Öğrencinin sözlü ifade özgüvenini tazeleyecek düzenli kısa konuşma ve diyalog pratikleriyle desteklenmesi önerilir.';
  } else {
    guidance = ' Yeni kelimelerle zenginleştirilmiş düzenli sözlü anlatım pratikleriyle bir üst düzeye taşınabilir.';
  }

  return {
    mode: 'comparison',
    langKey,
    langLabel,
    term1,
    term2,
    classAvgTerm1,
    classAvgTerm2,
    verdictLabel,
    verdictTone,
    summaryText: `${headline}${detailSentence}${diversitySentence}${classSentence}${guidance}`,
    deltas,
  };
}
