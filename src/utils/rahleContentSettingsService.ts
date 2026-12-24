import { doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { getCachedDoc, invalidateFirestoreCache } from './firestoreCache';
import { SURE_DUA_CURRICULUM } from './sureDuaData';
import { RAHLE_60_HADITHS } from '../data/rahleHadisData';
import {
  DINI_QUIZ_CATEGORIES,
  DINI_QUIZ_CATEGORY_META,
  RAHLE_DINI_QUIZ_QUESTIONS,
} from '../data/rahleDiniQuizData';
import { RAHLE_ARABIC_PRESET_SETS } from '../data/rahleArabicPresets';
import { MOTIVATION_TIERS, type MotivationTitleId } from './rahleMotivation';
import type { SureDuaCurriculumItem } from '../types/rahle';
import type {
  DiniQuizCategory,
  DiniQuizPlayMode,
  DiniQuizQuestion,
  HadisItem,
} from '../types/rahleExtras';
import type { ArabicStudySet } from '../types/rahleArabic';

// ============================================================================
// RAHLE İÇERİK HAVUZU & TAKİP EŞİKLERİ — OKUL BAZLI KONFİGÜRASYON SERVİSİ
// Firestore Yolu: system_{schoolId} / rahle_content_settings (default -> system)
// ============================================================================

export interface RahleSureDuaSettings {
  customItems: SureDuaCurriculumItem[];
  orderOverrides: Record<string, number>;
  tierOverrides: Record<string, 'standart' | 'istege_bagli'>;
  labelOverrides: Record<string, string>;
}

export interface RahleHadisSettings {
  overrides: Record<string, Partial<Omit<HadisItem, 'id'>>>;
  customItems: HadisItem[];
}

export interface RahleCustomQuizCategory {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
}

export interface RahleDiniQuizCustomQuestion
  extends Omit<DiniQuizQuestion, 'category'> {
  category: string; // Built-in DiniQuizCategory or custom category id
}

export interface RahleDiniQuizSettings {
  customCategories: RahleCustomQuizCategory[];
  questionOverrides: Record<string, Partial<Omit<RahleDiniQuizCustomQuestion, 'id'>>>;
  customQuestions: RahleDiniQuizCustomQuestion[];
}

export interface RahleArabicPresetsSettings {
  customSets: ArabicStudySet[];
}

export interface RahleThresholdSettings {
  // Haftalık ders eşikleri
  highRiskMaxLessons: number; // varsayılan 2 (≤2 Yüksek Risk)
  mediumRiskMaxLessons: number; // varsayılan 4 (3–4 Orta Risk)
  goodMaxLessons: number; // varsayılan 6 (5–6 İyi, >6 Çok İyi)
  // Haslama uyarı kuralı
  haslamaWeakTurnsThreshold: number; // varsayılan 3 dönüş üst üste
  haslamaMaxScorePoint: number; // varsayılan 2 puan (≤2)
  // Dönüş hatim süresi eşikleri
  turnIdealDays: number; // varsayılan ≤45 gün yeşil
  turnRiskDays: number; // varsayılan >60 gün kırmızı (45–60 sarı)
  // Aylık Lig puan eşikleri
  yildizMin: number; // varsayılan 45
  bedirMin: number; // varsayılan 85
  // Cüz motivasyon ünvan isimleri
  motivationTitles: Record<MotivationTitleId, string>;
}

export interface RahleHafizTakipSettings {
  inviteAlertDays: number; // varsayılan 365 gün (1 yıl)
  totalTrackingYears: number; // varsayılan 5 yıl
}

export interface RahleContentSettings {
  sureDua: RahleSureDuaSettings;
  hadis: RahleHadisSettings;
  diniQuiz: RahleDiniQuizSettings;
  arabicPresets: RahleArabicPresetsSettings;
  thresholds: RahleThresholdSettings;
  hafizTakip: RahleHafizTakipSettings;
  updatedAt?: string;
  updatedBy?: string;
}

export const DEFAULT_MOTIVATION_TITLES: Record<MotivationTitleId, string> = {
  filizlenen: MOTIVATION_TIERS[0]?.title || 'Filizlenen',
  kararli: MOTIVATION_TIERS[1]?.title || 'Kararlı',
  kosucu: MOTIVATION_TIERS[2]?.title || 'Koşucu',
  muhafiz: MOTIVATION_TIERS[3]?.title || 'Muhafız',
  yaklasan: MOTIVATION_TIERS[4]?.title || 'Yaklaşan',
  zirve: MOTIVATION_TIERS[5]?.title || 'Zirve',
};

export const MOTIVATION_TITLE_KEYS: MotivationTitleId[] = [
  'filizlenen',
  'kararli',
  'kosucu',
  'muhafiz',
  'yaklasan',
  'zirve',
];

export const DEFAULT_RAHLE_THRESHOLDS: RahleThresholdSettings = {
  highRiskMaxLessons: 2,
  mediumRiskMaxLessons: 4,
  goodMaxLessons: 6,
  haslamaWeakTurnsThreshold: 3,
  haslamaMaxScorePoint: 2,
  turnIdealDays: 45,
  turnRiskDays: 60,
  yildizMin: 45,
  bedirMin: 85,
  motivationTitles: { ...DEFAULT_MOTIVATION_TITLES },
};

export const DEFAULT_HAFIZ_TAKIP_SETTINGS: RahleHafizTakipSettings = {
  inviteAlertDays: 365,
  totalTrackingYears: 5,
};

export function createDefaultRahleContentSettings(): RahleContentSettings {
  return {
    sureDua: {
      customItems: [],
      orderOverrides: {},
      tierOverrides: {},
      labelOverrides: {},
    },
    hadis: {
      overrides: {},
      customItems: [],
    },
    diniQuiz: {
      customCategories: [],
      questionOverrides: {},
      customQuestions: [],
    },
    arabicPresets: {
      customSets: [],
    },
    thresholds: {
      ...DEFAULT_RAHLE_THRESHOLDS,
      motivationTitles: { ...DEFAULT_MOTIVATION_TITLES },
    },
    hafizTakip: { ...DEFAULT_HAFIZ_TAKIP_SETTINGS },
  };
}

function clampNum(val: unknown, min: number, max: number, fallback: number, round = true): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  const clamped = Math.max(min, Math.min(max, n));
  return round ? Math.round(clamped) : Math.round(clamped * 100) / 100;
}

export function mergeRahleContentSettings(
  raw?: Partial<RahleContentSettings> | null
): RahleContentSettings {
  const base = createDefaultRahleContentSettings();
  if (!raw || typeof raw !== 'object') return base;

  // 1. Sure / Dua
  if (raw.sureDua && typeof raw.sureDua === 'object') {
    const sd = raw.sureDua;
    if (Array.isArray(sd.customItems)) {
      base.sureDua.customItems = sd.customItems
        .filter((it) => it && String(it.id || '').trim() && String(it.label || '').trim())
        .map((it, idx) => ({
          id: String(it.id).trim(),
          label: String(it.label).trim(),
          shortLabel: String(it.shortLabel || it.label).trim(),
          sheetGroup: it.sheetGroup === 2 ? 2 : 1,
          category:
            it.category === 'dua' ||
            it.category === 'kisa_sure' ||
            it.category === 'asr_ayet' ||
            it.category === 'uzun_sure'
              ? it.category
              : 'kisa_sure',
          tier: it.tier === 'istege_bagli' ? 'istege_bagli' : 'standart',
          order: clampNum(it.order, 1, 999, SURE_DUA_CURRICULUM.length + idx + 1),
        }));
    }
    if (sd.orderOverrides && typeof sd.orderOverrides === 'object') {
      Object.entries(sd.orderOverrides).forEach(([k, v]) => {
        const n = Number(v);
        if (k && Number.isFinite(n) && n >= 1) base.sureDua.orderOverrides[k] = Math.round(n);
      });
    }
    if (sd.tierOverrides && typeof sd.tierOverrides === 'object') {
      Object.entries(sd.tierOverrides).forEach(([k, v]) => {
        if (k && (v === 'standart' || v === 'istege_bagli')) base.sureDua.tierOverrides[k] = v;
      });
    }
    if (sd.labelOverrides && typeof sd.labelOverrides === 'object') {
      Object.entries(sd.labelOverrides).forEach(([k, v]) => {
        const val = String(v || '').trim();
        if (k && val) base.sureDua.labelOverrides[k] = val;
      });
    }
  }

  // 2. Hadis
  if (raw.hadis && typeof raw.hadis === 'object') {
    const h = raw.hadis;
    if (h.overrides && typeof h.overrides === 'object') {
      Object.entries(h.overrides).forEach(([k, v]) => {
        if (k && v && typeof v === 'object') {
          base.hadis.overrides[k] = { ...v };
        }
      });
    }
    if (Array.isArray(h.customItems)) {
      base.hadis.customItems = h.customItems
        .filter((it) => it && String(it.id || '').trim() && String(it.title || '').trim() && String(it.turkish || '').trim())
        .map((it, idx) => ({
          id: String(it.id).trim(),
          number: clampNum(it.number, 1, 999, RAHLE_60_HADITHS.length + idx + 1),
          title: String(it.title).trim(),
          category: it.category || 'ahlak_edep',
          narrator: String(it.narrator || '').trim(),
          source: String(it.source || 'Kurs Özel').trim(),
          arabic: String(it.arabic || '').trim(),
          turkish: String(it.turkish || '').trim(),
          studyNote: String(it.studyNote || '').trim(),
          shortKeyPhrase: String(it.shortKeyPhrase || it.title).trim(),
        }));
    }
  }

  // 3. Dini Genel Kültür
  if (raw.diniQuiz && typeof raw.diniQuiz === 'object') {
    const dq = raw.diniQuiz;
    if (Array.isArray(dq.customCategories)) {
      base.diniQuiz.customCategories = dq.customCategories
        .filter((c) => c && String(c.id || '').trim() && String(c.label || '').trim())
        .map((c) => ({
          id: String(c.id).trim(),
          label: String(c.label).trim(),
          shortLabel: String(c.shortLabel || c.label).trim(),
          description: String(c.description || '').trim(),
        }));
    }
    if (dq.questionOverrides && typeof dq.questionOverrides === 'object') {
      Object.entries(dq.questionOverrides).forEach(([k, v]) => {
        if (k && v && typeof v === 'object') {
          base.diniQuiz.questionOverrides[k] = { ...v };
        }
      });
    }
    if (Array.isArray(dq.customQuestions)) {
      base.diniQuiz.customQuestions = dq.customQuestions
        .filter((q) => q && String(q.id || '').trim() && String(q.question || '').trim() && Array.isArray(q.options) && q.options.length === 4)
        .map((q) => ({
          id: String(q.id).trim(),
          category: String(q.category || 'siyer').trim(),
          difficulty: q.difficulty === 'kolay' || q.difficulty === 'ileri' ? q.difficulty : 'orta',
          question: String(q.question).trim(),
          options: [
            String(q.options[0] || '').trim(),
            String(q.options[1] || '').trim(),
            String(q.options[2] || '').trim(),
            String(q.options[3] || '').trim(),
          ] as [string, string, string, string],
          correctIndex: clampNum(q.correctIndex, 0, 3, 0),
          explanation: String(q.explanation || '').trim(),
          reference: String(q.reference || 'Kurs Soru Bankası').trim(),
        }));
    }
  }

  // 4. Arapça Hazır Paketler
  if (raw.arabicPresets && typeof raw.arabicPresets === 'object') {
    if (Array.isArray(raw.arabicPresets.customSets)) {
      base.arabicPresets.customSets = raw.arabicPresets.customSets
        .filter((s) => s && String(s.id || '').trim() && String(s.title || '').trim())
        .map((s) => ({
          ...s,
          id: String(s.id).trim(),
          title: String(s.title).trim(),
          description: String(s.description || '').trim(),
          targetType: s.targetType || 'all',
          targetClasses: Array.isArray(s.targetClasses) ? s.targetClasses : [],
          isPreset: true,
          createdBy: String(s.createdBy || 'Kurs Yönetimi').trim(),
          createdAt: String(s.createdAt || new Date().toISOString()),
          items: Array.isArray(s.items)
            ? s.items.filter((it) => it && String(it.arabic || '').trim() && String(it.turkish || '').trim())
            : [],
        }));
    }
  }

  // 5. Eşikler & Motivasyon Ünvanları
  if (raw.thresholds && typeof raw.thresholds === 'object') {
    const t = raw.thresholds;
    const highRisk = clampNum(t.highRiskMaxLessons, 0, 10, 2);
    const medRisk = clampNum(t.mediumRiskMaxLessons, highRisk + 1, 15, Math.max(highRisk + 1, 4));
    const goodMax = clampNum(t.goodMaxLessons, medRisk + 1, 25, Math.max(medRisk + 1, 6));
    const turnIdeal = clampNum(t.turnIdealDays, 15, 120, 45);
    const turnRisk = clampNum(t.turnRiskDays, turnIdeal + 5, 180, Math.max(turnIdeal + 5, 60));
    const yildizMin = clampNum(t.yildizMin, 10, 200, 45);
    const bedirMin = clampNum(t.bedirMin, yildizMin + 10, 400, Math.max(yildizMin + 10, 85));

    base.thresholds = {
      highRiskMaxLessons: highRisk,
      mediumRiskMaxLessons: medRisk,
      goodMaxLessons: goodMax,
      haslamaWeakTurnsThreshold: clampNum(t.haslamaWeakTurnsThreshold, 2, 10, 3),
      haslamaMaxScorePoint: clampNum(t.haslamaMaxScorePoint, 1, 3, 2, false),
      turnIdealDays: turnIdeal,
      turnRiskDays: turnRisk,
      yildizMin,
      bedirMin,
      motivationTitles: { ...DEFAULT_MOTIVATION_TITLES },
    };

    if (t.motivationTitles && typeof t.motivationTitles === 'object') {
      MOTIVATION_TITLE_KEYS.forEach((k) => {
        const val = String(t.motivationTitles?.[k] || '').trim();
        if (val) base.thresholds.motivationTitles[k] = val;
      });
    }
  }

  // 6. Hafız Takip (Mezun)
  if (raw.hafizTakip && typeof raw.hafizTakip === 'object') {
    base.hafizTakip = {
      inviteAlertDays: clampNum(raw.hafizTakip.inviteAlertDays, 30, 1825, 365),
      totalTrackingYears: clampNum(raw.hafizTakip.totalTrackingYears, 1, 15, 5),
    };
  }

  if (raw.updatedAt) base.updatedAt = String(raw.updatedAt);
  if (raw.updatedBy) base.updatedBy = String(raw.updatedBy);
  return base;
}

// ============================================================================
// BİRLEŞTİRİCİ YARDIMCILAR (MEVCUT VARSAYILANLAR + KURSA ÖZEL AYARLAR)
// ============================================================================

export function buildMergedSureDuaCurriculum(
  settings?: RahleSureDuaSettings | null
): SureDuaCurriculumItem[] {
  const orderOverrides = settings?.orderOverrides || {};
  const tierOverrides = settings?.tierOverrides || {};
  const labelOverrides = settings?.labelOverrides || {};
  const customItems = Array.isArray(settings?.customItems) ? settings!.customItems : [];

  const baseMapped = SURE_DUA_CURRICULUM.map((item) => {
    const newLabel = labelOverrides[item.id];
    return {
      ...item,
      label: newLabel || item.label,
      shortLabel: newLabel ? newLabel.replace(/^\d+\.\s*/, '') : item.shortLabel,
      tier: tierOverrides[item.id] || item.tier,
      order: orderOverrides[item.id] ?? item.order,
    };
  });

  const existingIds = new Set(baseMapped.map((i) => i.id));
  const merged = [...baseMapped];
  customItems.forEach((ci) => {
    if (!existingIds.has(ci.id)) {
      merged.push({
        ...ci,
        label: labelOverrides[ci.id] || ci.label,
        shortLabel: labelOverrides[ci.id] || ci.shortLabel || ci.label,
        tier: tierOverrides[ci.id] || ci.tier,
        order: orderOverrides[ci.id] ?? ci.order,
      });
    }
  });

  return merged.sort((a, b) => a.order - b.order);
}

export function buildMergedHadiths(
  settings?: RahleHadisSettings | null
): HadisItem[] {
  const overrides = settings?.overrides || {};
  const customItems = Array.isArray(settings?.customItems) ? settings!.customItems : [];

  const baseMapped = RAHLE_60_HADITHS.map((h) => {
    const ov = overrides[h.id];
    if (!ov) return h;
    return {
      ...h,
      ...ov,
      id: h.id,
    };
  });

  const existingIds = new Set(baseMapped.map((h) => h.id));
  const merged = [...baseMapped];
  customItems.forEach((ch) => {
    if (!existingIds.has(ch.id)) merged.push(ch);
  });

  return merged.sort((a, b) => a.number - b.number);
}

export interface MergedDiniQuizCategoryMeta {
  label: string;
  shortLabel: string;
  description: string;
  badgeClass: string;
  accentBg: string;
  accentText: string;
}

export function buildMergedDiniQuizCategories(
  settings?: RahleDiniQuizSettings | null
): {
  categories: string[];
  meta: Record<string, MergedDiniQuizCategoryMeta>;
} {
  const meta: Record<string, MergedDiniQuizCategoryMeta> = {
    ...(DINI_QUIZ_CATEGORY_META as Record<DiniQuizPlayMode, MergedDiniQuizCategoryMeta>),
  };
  const categories: string[] = [...(DINI_QUIZ_CATEGORIES as string[])];

  (settings?.customCategories || []).forEach((cc) => {
    if (!cc?.id || categories.includes(cc.id)) return;
    categories.push(cc.id);
    meta[cc.id] = {
      label: cc.label,
      shortLabel: cc.shortLabel || cc.label,
      description: cc.description || 'Kursa özel dini genel kültür kategorisi',
      badgeClass: 'bg-teal-50 text-teal-800 border-teal-200',
      accentBg: 'bg-teal-600',
      accentText: 'text-teal-700',
    };
  });

  return { categories, meta };
}

export function buildMergedDiniQuizQuestions(
  settings?: RahleDiniQuizSettings | null
): RahleDiniQuizCustomQuestion[] {
  const overrides = settings?.questionOverrides || {};
  const customQuestions = Array.isArray(settings?.customQuestions) ? settings!.customQuestions : [];

  const baseMapped: RahleDiniQuizCustomQuestion[] = RAHLE_DINI_QUIZ_QUESTIONS.map((q) => {
    const ov = overrides[q.id];
    if (!ov) return q;
    return {
      ...q,
      ...ov,
      id: q.id,
      options: (ov.options && ov.options.length === 4 ? ov.options : q.options) as [
        string,
        string,
        string,
        string
      ],
    };
  });

  const existingIds = new Set(baseMapped.map((q) => q.id));
  const merged = [...baseMapped];
  customQuestions.forEach((cq) => {
    if (!existingIds.has(cq.id)) merged.push(cq);
  });

  return merged;
}

export function buildMergedArabicPresets(
  settings?: RahleArabicPresetsSettings | null
): ArabicStudySet[] {
  const customSets = Array.isArray(settings?.customSets) ? settings!.customSets : [];
  if (customSets.length === 0) return RAHLE_ARABIC_PRESET_SETS;
  return [...customSets, ...RAHLE_ARABIC_PRESET_SETS];
}

export function resolveRahleRiskParams(
  contentSettings?: Partial<RahleContentSettings> | null,
  fallback?: {
    highRiskMaxLessons?: number;
    mediumRiskMaxLessons?: number;
    goodMaxLessons?: number;
    turnIdealDays?: number;
    turnRiskDays?: number;
    haslamaWeakTurnsThreshold?: number;
    haslamaMaxScorePoint?: number;
  } | null
) {
  const hasCustom = Boolean(contentSettings?.updatedAt);
  const src = hasCustom ? contentSettings?.thresholds : fallback || contentSettings?.thresholds;
  return {
    highRiskMaxLessons: src?.highRiskMaxLessons ?? DEFAULT_RAHLE_THRESHOLDS.highRiskMaxLessons,
    mediumRiskMaxLessons: src?.mediumRiskMaxLessons ?? DEFAULT_RAHLE_THRESHOLDS.mediumRiskMaxLessons,
    goodMaxLessons: src?.goodMaxLessons ?? DEFAULT_RAHLE_THRESHOLDS.goodMaxLessons,
    turnIdealDays: src?.turnIdealDays ?? DEFAULT_RAHLE_THRESHOLDS.turnIdealDays,
    turnRiskDays: src?.turnRiskDays ?? DEFAULT_RAHLE_THRESHOLDS.turnRiskDays,
    haslamaWeakTurnsThreshold:
      src?.haslamaWeakTurnsThreshold ?? DEFAULT_RAHLE_THRESHOLDS.haslamaWeakTurnsThreshold,
    haslamaMaxScorePoint:
      contentSettings?.thresholds?.haslamaMaxScorePoint ??
      fallback?.haslamaMaxScorePoint ??
      DEFAULT_RAHLE_THRESHOLDS.haslamaMaxScorePoint,
  };
}

export function resolveRahleLeagueThresholds(
  contentSettings?: Partial<RahleContentSettings> | null,
  fallback?: { yildizMin?: number; bedirMin?: number } | null
) {
  const hasCustom = Boolean(contentSettings?.updatedAt);
  const src = hasCustom ? contentSettings?.thresholds : fallback || contentSettings?.thresholds;
  return {
    yildizMin: src?.yildizMin ?? DEFAULT_RAHLE_THRESHOLDS.yildizMin,
    bedirMin: src?.bedirMin ?? DEFAULT_RAHLE_THRESHOLDS.bedirMin,
  };
}

export function getRahleHafizTakipParams(
  contentSettings?: Partial<RahleContentSettings> | null
): RahleHafizTakipSettings {
  return {
    inviteAlertDays:
      contentSettings?.hafizTakip?.inviteAlertDays ?? DEFAULT_HAFIZ_TAKIP_SETTINGS.inviteAlertDays,
    totalTrackingYears:
      contentSettings?.hafizTakip?.totalTrackingYears ??
      DEFAULT_HAFIZ_TAKIP_SETTINGS.totalTrackingYears,
  };
}

// ============================================================================
// FIRESTORE ERİŞİM KATMANI
// ============================================================================

export function getRahleContentSettingsCollectionName(schoolId: string): string {
  const safe = String(schoolId || 'default').trim() || 'default';
  return safe === 'default' ? 'system' : `system_${safe}`;
}

export const RAHLE_CONTENT_SETTINGS_DOC_ID = 'rahle_content_settings';

export async function fetchRahleContentSettings(schoolId: string): Promise<RahleContentSettings> {
  const colName = getRahleContentSettingsCollectionName(schoolId);
  const cacheKey = `${colName}/${RAHLE_CONTENT_SETTINGS_DOC_ID}`;
  try {
    const { exists, data } = await getCachedDoc<Partial<RahleContentSettings>>(
      cacheKey,
      doc(db, colName, RAHLE_CONTENT_SETTINGS_DOC_ID)
    );
    if (exists && data) {
      return mergeRahleContentSettings(data);
    }
  } catch (err) {
    console.warn('[RahleContentSettings] fetch failed, using defaults:', err);
  }
  return createDefaultRahleContentSettings();
}

export async function fetchRahleContentSettingsFresh(
  schoolId: string
): Promise<RahleContentSettings> {
  const colName = getRahleContentSettingsCollectionName(schoolId);
  try {
    const snap = await getDoc(doc(db, colName, RAHLE_CONTENT_SETTINGS_DOC_ID));
    if (snap.exists()) {
      return mergeRahleContentSettings(snap.data() as Partial<RahleContentSettings>);
    }
  } catch (err) {
    console.warn('[RahleContentSettings] fresh fetch failed, using defaults:', err);
  }
  return createDefaultRahleContentSettings();
}

export function subscribeRahleContentSettings(
  schoolId: string,
  onData: (settings: RahleContentSettings) => void
): () => void {
  const colName = getRahleContentSettingsCollectionName(schoolId);
  return onSnapshot(
    doc(db, colName, RAHLE_CONTENT_SETTINGS_DOC_ID),
    (snap) => {
      if (snap.exists()) {
        onData(mergeRahleContentSettings(snap.data() as Partial<RahleContentSettings>));
      } else {
        onData(createDefaultRahleContentSettings());
      }
    },
    (err) => {
      console.warn('[RahleContentSettings] listener warning:', err);
    }
  );
}

export async function saveRahleContentSettings(
  schoolId: string,
  settings: RahleContentSettings,
  updatedBy?: string
): Promise<RahleContentSettings> {
  const colName = getRahleContentSettingsCollectionName(schoolId);
  const normalized = mergeRahleContentSettings({
    ...settings,
    updatedAt: new Date().toISOString(),
    updatedBy: updatedBy || settings.updatedBy || 'Yönetici',
  });
  const cleanPayload = JSON.parse(JSON.stringify(normalized));
  await setDoc(doc(db, colName, RAHLE_CONTENT_SETTINGS_DOC_ID), cleanPayload, { merge: true });
  invalidateFirestoreCache(`${colName}/${RAHLE_CONTENT_SETTINGS_DOC_ID}`);
  return normalized;
}
