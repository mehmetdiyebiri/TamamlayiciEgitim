import { doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { getCachedDoc, invalidateFirestoreCache } from './firestoreCache';
import {
  TALEBE_DIMENSIONS,
  TALEBE_TASKS,
  type TalebeDimensionId,
  type TalebeTaskId,
} from '../data/talebeProfiliData';
import {
  MAX_ACTIVE_YASAM_GOALS,
  YASAM_CATEGORIES,
  YASAM_COMPETENCIES,
  type YasamCategoryId,
  type YasamCompetencyDef,
} from '../data/yasamBecerileriData';
import {
  SKILL_FIELDS,
  TEMIZ_SINIF_CRITERIA,
  TUTUM_CRITERIA,
  type SkillFieldKey,
  type TemizSinifCriterion,
  type TutumCriterion,
} from './veriGirisService';

// ============================================================================
// ARİF MODÜL AYARLARI — OKUL BAZLI KONFİGÜRASYON ŞEMASI & SERVİSİ
// Firestore Yolu: system_{schoolId} / arif_module_settings (default -> system)
// ============================================================================

export type HolisticModuleId =
  | 'degerler'
  | 'gelisim_karti'
  | 'davranis'
  | 'dijital_defter'
  | 'kelimelik'
  | 'odevler'
  | 'mit'
  | 'genel_kultur'
  | 'makale_okulu'
  | 'hizli_okuma'
  | 'pusula_plan'
  | 'sosyal_kulup';

export interface TalebeTaskOverride {
  id: TalebeTaskId;
  weekLabel: string;
  title: string;
  shortLabel: string;
}

export interface TalebeProfiliSettings {
  tasks: Record<TalebeTaskId, TalebeTaskOverride>;
  dimensionWeights: Record<TalebeDimensionId, number>; // Toplam 100 (%)
  stakeholderWeights: {
    teacher: number; // varsayılan 50 (%)
    parent: number; // varsayılan 30 (%)
    student: number; // varsayılan 20 (%)
  };
  thresholds: {
    halisMin: number; // varsayılan 2.50
    gelismekteMin: number; // varsayılan 1.75
  };
}

export interface CustomYasamCompetency {
  id: string;
  categoryId: YasamCategoryId;
  title: string;
  summary: string;
  durationMinutes: string;
  safetyNote?: string;
}

export interface YasamCompetencyOverride {
  title?: string;
  summary?: string;
  durationMinutes?: string;
}

export interface YasamBecerileriSettings {
  disabledCategoryIds: YasamCategoryId[];
  disabledCompetencyIds: string[];
  competencyOverrides: Record<string, YasamCompetencyOverride>;
  customCompetencies: CustomYasamCompetency[];
  maxActiveGoals: number; // varsayılan 3
  reviewReminderDays: number; // varsayılan 7
}

export interface VeriGirisSkillFieldOverride {
  key: SkillFieldKey;
  label: string;
  placeholder: string;
}

export interface VeriGirisSettings {
  temizSinifCriteria: TemizSinifCriterion[];
  temizSinifRubric: {
    1: string;
    2: string;
    3: string;
  };
  tutumCriteria: TutumCriterion[];
  tutumRubric: {
    1: string;
    2: string;
    3: string;
    4: string;
    5: string;
  };
  skillFields: VeriGirisSkillFieldOverride[];
  interestOptions: string[];
  weeklyTargetPages: number; // varsayılan 50
}

export interface GuidanceClubSettings {
  disabledGuidanceFormIds: string[];
  defaultClubTaskPoints: number;
}

export interface ArifModuleSettings {
  talebeProfili: TalebeProfiliSettings;
  yasamBecerileri: YasamBecerileriSettings;
  veriGiris: VeriGirisSettings;
  holisticWeights: Record<HolisticModuleId, number>;
  guidanceAndClubs: GuidanceClubSettings;
  updatedAt?: string;
  updatedBy?: string;
}

export const DEFAULT_HOLISTIC_WEIGHTS: Record<HolisticModuleId, number> = {
  degerler: 8,
  gelisim_karti: 5,
  davranis: 5,
  dijital_defter: 5,
  kelimelik: 5,
  odevler: 5,
  mit: 20,
  genel_kultur: 10,
  makale_okulu: 20,
  hizli_okuma: 10,
  pusula_plan: 4,
  sosyal_kulup: 3,
};

export interface HolisticModuleMeta {
  id: HolisticModuleId;
  order: number;
  label: string;
  projectTag: 'ARİF' | 'ALİM' | 'PUSULA';
  projectKey: 'arif' | 'alim' | 'pusula';
  defaultWeight: number;
}

export const HOLISTIC_MODULE_META_LIST: HolisticModuleMeta[] = [
  { id: 'degerler', order: 1, label: 'Değerler Eğitimi', projectTag: 'ARİF', projectKey: 'arif', defaultWeight: 8 },
  { id: 'gelisim_karti', order: 2, label: 'Gelişim Kartı', projectTag: 'ARİF', projectKey: 'arif', defaultWeight: 5 },
  { id: 'davranis', order: 3, label: 'Davranış Notu', projectTag: 'ARİF', projectKey: 'arif', defaultWeight: 5 },
  { id: 'dijital_defter', order: 4, label: 'Dijital Defter', projectTag: 'ARİF', projectKey: 'arif', defaultWeight: 5 },
  { id: 'kelimelik', order: 5, label: 'Kelimelik', projectTag: 'ALİM', projectKey: 'alim', defaultWeight: 5 },
  { id: 'odevler', order: 6, label: 'Ödevler', projectTag: 'ALİM', projectKey: 'alim', defaultWeight: 5 },
  { id: 'mit', order: 7, label: 'MİT Modülü', projectTag: 'ALİM', projectKey: 'alim', defaultWeight: 20 },
  { id: 'genel_kultur', order: 8, label: 'Genel Kültür', projectTag: 'ARİF', projectKey: 'arif', defaultWeight: 10 },
  { id: 'makale_okulu', order: 9, label: 'Makale Okulu', projectTag: 'ALİM', projectKey: 'alim', defaultWeight: 20 },
  { id: 'hizli_okuma', order: 10, label: 'Hızlı Okuma', projectTag: 'ALİM', projectKey: 'alim', defaultWeight: 10 },
  { id: 'pusula_plan', order: 11, label: 'Pusula Haftalık Çalışma Planı', projectTag: 'PUSULA', projectKey: 'pusula', defaultWeight: 4 },
  { id: 'sosyal_kulup', order: 12, label: 'Grup Çalışmaları / Sosyal Kulüp', projectTag: 'ARİF', projectKey: 'arif', defaultWeight: 3 },
];

export const DEFAULT_INTEREST_OPTIONS: string[] = [
  'Robotik & Kodlama',
  'Kitap & Yazarlık',
  'Futbol / Basketbol',
  'Müzik & Enstrüman',
  'Resim & Tasarım',
  'Satranç & Zekâ Oyunları',
  'Fen & Uzay',
  'Tiyatro & Hitabet',
  'Doğa & İzcilik',
  'Geleneksel Sanatlar',
];

export function createDefaultArifModuleSettings(): ArifModuleSettings {
  const defaultTasks = {} as Record<TalebeTaskId, TalebeTaskOverride>;
  TALEBE_TASKS.forEach((t) => {
    defaultTasks[t.id] = {
      id: t.id,
      weekLabel: t.weekLabel,
      title: t.title,
      shortLabel: t.shortLabel,
    };
  });

  const defaultDimWeights = {} as Record<TalebeDimensionId, number>;
  TALEBE_DIMENSIONS.forEach((d) => {
    defaultDimWeights[d.id] = d.weightPercent;
  });

  return {
    talebeProfili: {
      tasks: defaultTasks,
      dimensionWeights: defaultDimWeights,
      stakeholderWeights: {
        teacher: 50,
        parent: 30,
        student: 20,
      },
      thresholds: {
        halisMin: 2.5,
        gelismekteMin: 1.75,
      },
    },
    yasamBecerileri: {
      disabledCategoryIds: [],
      disabledCompetencyIds: [],
      competencyOverrides: {},
      customCompetencies: [],
      maxActiveGoals: MAX_ACTIVE_YASAM_GOALS,
      reviewReminderDays: 7,
    },
    veriGiris: {
      temizSinifCriteria: TEMIZ_SINIF_CRITERIA.map((c) => ({ ...c })),
      temizSinifRubric: {
        1: 'Geliştirilmeli',
        2: 'İyi',
        3: 'Çok İyi',
      },
      tutumCriteria: TUTUM_CRITERIA.map((c) => ({ ...c })),
      tutumRubric: {
        1: 'Çok Zayıf',
        2: 'Zayıf',
        3: 'Orta',
        4: 'İyi',
        5: 'Çok İyi',
      },
      skillFields: SKILL_FIELDS.map((f) => ({ ...f })),
      interestOptions: [...DEFAULT_INTEREST_OPTIONS],
      weeklyTargetPages: 50,
    },
    holisticWeights: { ...DEFAULT_HOLISTIC_WEIGHTS },
    guidanceAndClubs: {
      disabledGuidanceFormIds: [],
      defaultClubTaskPoints: 10,
    },
  };
}

export function mergeArifModuleSettings(raw?: Partial<ArifModuleSettings> | null): ArifModuleSettings {
  const base = createDefaultArifModuleSettings();
  if (!raw || typeof raw !== 'object') return base;

  // 1. Talebe Profili
  if (raw.talebeProfili) {
    const tp = raw.talebeProfili;
    if (tp.tasks && typeof tp.tasks === 'object') {
      TALEBE_TASKS.forEach((def) => {
        const ov = tp.tasks?.[def.id];
        if (ov) {
          base.talebeProfili.tasks[def.id] = {
            id: def.id,
            weekLabel: String(ov.weekLabel || def.weekLabel).trim() || def.weekLabel,
            title: String(ov.title || def.title).trim() || def.title,
            shortLabel: String(ov.shortLabel || def.shortLabel).trim() || def.shortLabel,
          };
        }
      });
    }
    if (tp.dimensionWeights && typeof tp.dimensionWeights === 'object') {
      const nextDims = { ...base.talebeProfili.dimensionWeights };
      TALEBE_DIMENSIONS.forEach((d) => {
        const val = Number(tp.dimensionWeights?.[d.id]);
        if (Number.isFinite(val) && val >= 0 && val <= 100) {
          nextDims[d.id] = Math.round(val);
        }
      });
      const dimSum = Object.values(nextDims).reduce((s, v) => s + v, 0);
      if (dimSum === 100) {
        base.talebeProfili.dimensionWeights = nextDims;
      }
    }
    if (tp.stakeholderWeights && typeof tp.stakeholderWeights === 'object') {
      const t = Number(tp.stakeholderWeights.teacher);
      const p = Number(tp.stakeholderWeights.parent);
      const s = Number(tp.stakeholderWeights.student);
      if (
        Number.isFinite(t) &&
        Number.isFinite(p) &&
        Number.isFinite(s) &&
        t >= 0 &&
        p >= 0 &&
        s >= 0 &&
        Math.round(t + p + s) === 100
      ) {
        base.talebeProfili.stakeholderWeights = {
          teacher: Math.round(t),
          parent: Math.round(p),
          student: Math.round(s),
        };
      }
    }
    if (tp.thresholds && typeof tp.thresholds === 'object') {
      const h = Number(tp.thresholds.halisMin);
      const g = Number(tp.thresholds.gelismekteMin);
      if (Number.isFinite(h) && Number.isFinite(g) && g >= 1 && h <= 3 && g < h) {
        base.talebeProfili.thresholds = {
          halisMin: Math.round(h * 100) / 100,
          gelismekteMin: Math.round(g * 100) / 100,
        };
      }
    }
  }

  // 2. Yaşam Becerileri
  if (raw.yasamBecerileri) {
    const yb = raw.yasamBecerileri;
    if (Array.isArray(yb.disabledCategoryIds)) {
      base.yasamBecerileri.disabledCategoryIds = yb.disabledCategoryIds.filter((id) =>
        YASAM_CATEGORIES.some((c) => c.id === id)
      );
    }
    if (Array.isArray(yb.disabledCompetencyIds)) {
      base.yasamBecerileri.disabledCompetencyIds = Array.from(
        new Set(yb.disabledCompetencyIds.map((x) => String(x || '').trim()).filter(Boolean))
      );
    }
    if (yb.competencyOverrides && typeof yb.competencyOverrides === 'object') {
      base.yasamBecerileri.competencyOverrides = { ...yb.competencyOverrides };
    }
    if (Array.isArray(yb.customCompetencies)) {
      base.yasamBecerileri.customCompetencies = yb.customCompetencies
        .filter((c) => c && c.id && c.title && YASAM_CATEGORIES.some((cat) => cat.id === c.categoryId))
        .map((c) => ({
          id: String(c.id),
          categoryId: c.categoryId,
          title: String(c.title).trim(),
          summary: String(c.summary || '').trim(),
          durationMinutes: String(c.durationMinutes || '5–10 dk').trim(),
          ...(c.safetyNote ? { safetyNote: String(c.safetyNote).trim() } : {}),
        }));
    }
    const maxGoals = Number(yb.maxActiveGoals);
    if (Number.isFinite(maxGoals) && maxGoals >= 1 && maxGoals <= 10) {
      base.yasamBecerileri.maxActiveGoals = Math.round(maxGoals);
    }
    const reviewDays = Number(yb.reviewReminderDays);
    if (Number.isFinite(reviewDays) && reviewDays >= 1 && reviewDays <= 60) {
      base.yasamBecerileri.reviewReminderDays = Math.round(reviewDays);
    }
  }

  // 3. Veri Giriş
  if (raw.veriGiris) {
    const vg = raw.veriGiris;
    if (Array.isArray(vg.temizSinifCriteria) && vg.temizSinifCriteria.length > 0) {
      base.veriGiris.temizSinifCriteria = vg.temizSinifCriteria
        .filter((c) => c && c.id && String(c.label || '').trim())
        .map((c) => ({
          id: String(c.id),
          label: String(c.label).trim(),
          ...(c.isFooterCriterion ? { isFooterCriterion: true } : {}),
        }));
    }
    if (vg.temizSinifRubric && typeof vg.temizSinifRubric === 'object') {
      base.veriGiris.temizSinifRubric = {
        1: String(vg.temizSinifRubric[1] || base.veriGiris.temizSinifRubric[1]).trim(),
        2: String(vg.temizSinifRubric[2] || base.veriGiris.temizSinifRubric[2]).trim(),
        3: String(vg.temizSinifRubric[3] || base.veriGiris.temizSinifRubric[3]).trim(),
      };
    }
    if (Array.isArray(vg.tutumCriteria) && vg.tutumCriteria.length > 0) {
      base.veriGiris.tutumCriteria = vg.tutumCriteria
        .filter((c) => c && c.id && String(c.label || '').trim())
        .map((c) => ({
          id: String(c.id),
          label: String(c.label).trim(),
          shortLabel: String(c.shortLabel || c.label).trim(),
        }));
    }
    if (vg.tutumRubric && typeof vg.tutumRubric === 'object') {
      base.veriGiris.tutumRubric = {
        1: String(vg.tutumRubric[1] || base.veriGiris.tutumRubric[1]).trim(),
        2: String(vg.tutumRubric[2] || base.veriGiris.tutumRubric[2]).trim(),
        3: String(vg.tutumRubric[3] || base.veriGiris.tutumRubric[3]).trim(),
        4: String(vg.tutumRubric[4] || base.veriGiris.tutumRubric[4]).trim(),
        5: String(vg.tutumRubric[5] || base.veriGiris.tutumRubric[5]).trim(),
      };
    }
    if (Array.isArray(vg.skillFields) && vg.skillFields.length > 0) {
      const validKeys = new Set<SkillFieldKey>(['muzik', 'resim', 'spor', 'elBecerisi']);
      const mergedSkills = SKILL_FIELDS.map((def) => {
        const hit = vg.skillFields?.find((f) => f && f.key === def.key && validKeys.has(f.key));
        return hit
          ? {
              key: def.key,
              label: String(hit.label || def.label).trim() || def.label,
              placeholder: String(hit.placeholder || def.placeholder).trim() || def.placeholder,
            }
          : { ...def };
      });
      base.veriGiris.skillFields = mergedSkills;
    }
    if (Array.isArray(vg.interestOptions) && vg.interestOptions.length > 0) {
      base.veriGiris.interestOptions = Array.from(
        new Set(vg.interestOptions.map((s) => String(s || '').trim()).filter(Boolean))
      );
    }
    const targetPages = Number(vg.weeklyTargetPages);
    if (Number.isFinite(targetPages) && targetPages >= 5 && targetPages <= 1000) {
      base.veriGiris.weeklyTargetPages = Math.round(targetPages);
    }
  }

  // 4. Holistic 100-Point Weights
  if (raw.holisticWeights && typeof raw.holisticWeights === 'object') {
    const candidate = { ...base.holisticWeights };
    HOLISTIC_MODULE_META_LIST.forEach((m) => {
      const v = Number(raw.holisticWeights?.[m.id]);
      if (Number.isFinite(v) && v >= 0 && v <= 100) {
        candidate[m.id] = Math.round(v * 10) / 10;
      }
    });
    const sum = Math.round(Object.values(candidate).reduce((a, b) => a + b, 0) * 10) / 10;
    if (Math.abs(sum - 100) < 0.05) {
      base.holisticWeights = candidate;
    }
  }

  // 5. Guidance & Clubs
  if (raw.guidanceAndClubs && typeof raw.guidanceAndClubs === 'object') {
    if (Array.isArray(raw.guidanceAndClubs.disabledGuidanceFormIds)) {
      base.guidanceAndClubs.disabledGuidanceFormIds = Array.from(
        new Set(raw.guidanceAndClubs.disabledGuidanceFormIds.map((x) => String(x || '').trim()).filter(Boolean))
      );
    }
    const defPts = Number(raw.guidanceAndClubs.defaultClubTaskPoints);
    if (Number.isFinite(defPts) && defPts >= 0 && defPts <= 1000) {
      base.guidanceAndClubs.defaultClubTaskPoints = Math.round(defPts);
    }
  }

  if (raw.updatedAt) base.updatedAt = String(raw.updatedAt);
  if (raw.updatedBy) base.updatedBy = String(raw.updatedBy);

  return base;
}

// ============================================================================
// ÇÖZÜMLEYİCİ YARDIMCILAR (YAŞAM BECERİLERİ, HOLİSTİK AĞIRLIK DENGELEME)
// ============================================================================

export function buildAutoMicroStepsForCustomCompetency(title: string) {
  const clean = title.trim() || 'hedef beceri';
  const lower = clean.toLocaleLowerCase('tr-TR');
  return {
    surdurme: [
      `Bugün "${lower}" alışkanlığını kendi başına sürdür (5–10 dk).`,
      'Tamamladığında günlük çizelgende "Yaptım" olarak işaretle.',
    ],
    kisa_tekrar: [
      `Kendine sabit bir zaman belirle ve "${lower}" becerisini kısa bir tekrarla uygula (5–10 dk).`,
      'Kısa bir hatırlatıcı not bırakarak yarın da tekrar et.',
    ],
    rehberli: [
      `Bir yetişkinle birlikte "${lower}" adımını 10–15 dakika uygulayın.`,
      'Son adımı kendi başına tamamlayıp nasıl hissettiğini paylaş.',
    ],
    kucuk_adim_baslangic: [
      `Büyük hedef yerine "${lower}" için en kolay ilk adımla başla (5–10 dk).`,
      'Zorlandığın yerde destek iste; önemli olan denemek ve sürdürmektir.',
    ],
    once_gozlem: [
      `Bu hafta müdahale etmeden öğrencinin "${lower}" konusundaki doğal yaklaşımını gözlemle.`,
      'Gözlem sonrası öğrenciyle konuşarak gözlem durumunu güncelle.',
    ],
  };
}

export function resolveActiveYasamCategories(settings?: YasamBecerileriSettings | null) {
  const disabledCats = new Set(settings?.disabledCategoryIds || []);
  const activeCompetencies = resolveActiveYasamCompetencies(settings);
  return YASAM_CATEGORIES.filter((cat) => !disabledCats.has(cat.id)).map((cat) => {
    const count = activeCompetencies.filter((c) => c.categoryId === cat.id).length;
    return {
      ...cat,
      shortTitle: `${cat.title.split(' ')[0]} (${count})`,
    };
  });
}

export function resolveAllYasamCompetenciesWithOverrides(
  settings?: YasamBecerileriSettings | null
): Array<YasamCompetencyDef & { isCustom?: boolean; isEnabled: boolean }> {
  const disabledCats = new Set(settings?.disabledCategoryIds || []);
  const disabledComps = new Set(settings?.disabledCompetencyIds || []);
  const overrides = settings?.competencyOverrides || {};

  const baseList: Array<YasamCompetencyDef & { isCustom?: boolean; isEnabled: boolean }> =
    YASAM_COMPETENCIES.map((c) => {
      const ov = overrides[c.id];
      return {
        ...c,
        title: ov?.title?.trim() || c.title,
        summary: ov?.summary?.trim() || c.summary,
        durationMinutes: ov?.durationMinutes?.trim() || c.durationMinutes,
        isCustom: false,
        isEnabled: !disabledCats.has(c.categoryId) && !disabledComps.has(c.id),
      };
    });

  const customList: Array<YasamCompetencyDef & { isCustom?: boolean; isEnabled: boolean }> = (
    settings?.customCompetencies || []
  ).map((cc, idx) => ({
    id: cc.id,
    categoryId: cc.categoryId,
    orderNo: YASAM_COMPETENCIES.length + idx + 1,
    title: cc.title,
    summary: cc.summary || 'Okul tarafından eklenen yaşam becerisi yeterliliği.',
    durationMinutes: cc.durationMinutes || '5–10 dk',
    ...(cc.safetyNote ? { safetyNote: cc.safetyNote } : {}),
    microSteps: buildAutoMicroStepsForCustomCompetency(cc.title),
    isCustom: true,
    isEnabled: !disabledCats.has(cc.categoryId) && !disabledComps.has(cc.id),
  }));

  return [...baseList, ...customList];
}

export function resolveActiveYasamCompetencies(
  settings?: YasamBecerileriSettings | null
): YasamCompetencyDef[] {
  return resolveAllYasamCompetenciesWithOverrides(settings).filter((c) => c.isEnabled);
}

/**
 * Okulun aktif projelerine (arif / alim / pusula) göre 12 modülün ağırlıklarını
 * otomatik olarak tam 100 puana dengeler. Pasif projelerin modülleri 0 puan alır.
 */
export function rebalanceHolisticWeightsForActiveProjects(
  activeProjects: string[]
): Record<HolisticModuleId, number> {
  const activeSet = new Set(
    (Array.isArray(activeProjects) && activeProjects.length > 0
      ? activeProjects
      : ['arif', 'alim', 'pusula']
    ).map((p) => String(p).toLowerCase())
  );

  const activeItems = HOLISTIC_MODULE_META_LIST.filter((m) => activeSet.has(m.projectKey));
  if (activeItems.length === 0) {
    return { ...DEFAULT_HOLISTIC_WEIGHTS };
  }

  const baseSum = activeItems.reduce((acc, m) => acc + m.defaultWeight, 0);
  const result = {} as Record<HolisticModuleId, number>;
  HOLISTIC_MODULE_META_LIST.forEach((m) => {
    result[m.id] = 0;
  });

  if (baseSum <= 0) return { ...DEFAULT_HOLISTIC_WEIGHTS };

  let allocated = 0;
  const remainders: Array<{ id: HolisticModuleId; rem: number }> = [];
  activeItems.forEach((m) => {
    const exact = (m.defaultWeight / baseSum) * 100;
    const floored = Math.floor(exact);
    result[m.id] = floored;
    allocated += floored;
    remainders.push({ id: m.id, rem: exact - floored });
  });

  let leftover = 100 - allocated;
  remainders.sort((a, b) => b.rem - a.rem);
  for (let i = 0; i < remainders.length && leftover > 0; i++) {
    result[remainders[i].id] += 1;
    leftover -= 1;
  }

  return result;
}

// ============================================================================
// FIRESTORE ERİŞİM KATMANI
// ============================================================================

export function getArifSettingsCollectionName(schoolId: string): string {
  const safe = String(schoolId || 'default').trim() || 'default';
  return safe === 'default' ? 'system' : `system_${safe}`;
}

export const ARIF_MODULE_SETTINGS_DOC_ID = 'arif_module_settings';

export async function fetchArifModuleSettings(schoolId: string): Promise<ArifModuleSettings> {
  const colName = getArifSettingsCollectionName(schoolId);
  const cacheKey = `${colName}/${ARIF_MODULE_SETTINGS_DOC_ID}`;
  try {
    const { exists, data } = await getCachedDoc<Partial<ArifModuleSettings>>(
      cacheKey,
      doc(db, colName, ARIF_MODULE_SETTINGS_DOC_ID)
    );
    if (exists && data) {
      return mergeArifModuleSettings(data);
    }
  } catch (err) {
    console.warn('[ArifModuleSettings] fetch failed, using defaults:', err);
  }
  return createDefaultArifModuleSettings();
}

export async function fetchArifModuleSettingsFresh(schoolId: string): Promise<ArifModuleSettings> {
  const colName = getArifSettingsCollectionName(schoolId);
  try {
    const snap = await getDoc(doc(db, colName, ARIF_MODULE_SETTINGS_DOC_ID));
    if (snap.exists()) {
      return mergeArifModuleSettings(snap.data() as Partial<ArifModuleSettings>);
    }
  } catch (err) {
    console.warn('[ArifModuleSettings] fresh fetch failed, using defaults:', err);
  }
  return createDefaultArifModuleSettings();
}

export function subscribeArifModuleSettings(
  schoolId: string,
  onData: (settings: ArifModuleSettings) => void
): () => void {
  const colName = getArifSettingsCollectionName(schoolId);
  return onSnapshot(
    doc(db, colName, ARIF_MODULE_SETTINGS_DOC_ID),
    (snap) => {
      if (snap.exists()) {
        onData(mergeArifModuleSettings(snap.data() as Partial<ArifModuleSettings>));
      } else {
        onData(createDefaultArifModuleSettings());
      }
    },
    (err) => {
      console.warn('[ArifModuleSettings] listener warning:', err);
    }
  );
}

export async function saveArifModuleSettings(
  schoolId: string,
  settings: ArifModuleSettings,
  updatedBy?: string
): Promise<ArifModuleSettings> {
  const colName = getArifSettingsCollectionName(schoolId);
  const normalized = mergeArifModuleSettings({
    ...settings,
    updatedAt: new Date().toISOString(),
    updatedBy: updatedBy || settings.updatedBy || 'Yönetici',
  });
  const cleanPayload = JSON.parse(JSON.stringify(normalized));
  await setDoc(doc(db, colName, ARIF_MODULE_SETTINGS_DOC_ID), cleanPayload, { merge: true });
  invalidateFirestoreCache(`${colName}/${ARIF_MODULE_SETTINGS_DOC_ID}`);
  return normalized;
}
