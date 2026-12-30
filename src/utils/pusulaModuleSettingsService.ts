import { doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { getCachedDoc, invalidateFirestoreCache } from './firestoreCache';
import { PUSULA_ALL_CURRICULUMS, PUSULA_RESOURCE_POOL } from '../data/pusulaCurriculum';

// ============================================================================
// PUSULA MODÜL AYARLARI — OKUL BAZLI KONFİGÜRASYON ŞEMASI & SERVİSİ
// Firestore Yolu: system_{schoolId} / pusula_module_settings (default -> system)
// ============================================================================

export type PusulaGradeKey = '5' | '6' | '7' | '8' | '9' | '10' | '11' | '12';
export const PUSULA_GRADE_KEYS: PusulaGradeKey[] = ['5', '6', '7', '8', '9', '10', '11', '12'];

export type PusulaResourceLevel = 'Kolay' | 'Orta' | 'Zor';
export const PUSULA_RESOURCE_LEVELS: PusulaResourceLevel[] = ['Kolay', 'Orta', 'Zor'];

export type PusulaPoolCategory = 'Ortaokul' | 'Lise' | 'KPSS' | 'AGS';
export const PUSULA_POOL_CATEGORIES: PusulaPoolCategory[] = ['Ortaokul', 'Lise', 'KPSS', 'AGS'];

export interface PusulaCustomTopic {
  id: string;
  category: string; // e.g. '5. Sınıf', 'LGS', '9. Sınıf', 'YKS', 'KPSS', 'AGS'
  subject: string;
  name: string;
  group?: string;
}

export interface PusulaCustomResource {
  id: string;
  poolCategory: PusulaPoolCategory;
  subject: string;
  level: PusulaResourceLevel;
  bookName: string;
}

export interface PusulaCurriculumSettings {
  customTopics: PusulaCustomTopic[];
  topicRenames: Record<string, string>; // key: `${category}::${subject}::${originalName}`
  customResources: PusulaCustomResource[];
}

export interface PusulaExamSettings {
  lowScoreWarningThreshold: number; // varsayılan 220 puan
  inputOutputCount: number; // varsayılan 2 (ilk 2 / son 2 deneme)
  academicScoreNetEps: number; // varsayılan 0.05 net eşiği
  academicScorePointEps: number; // varsayılan 0.25 puan eşiği
  pdfHeaderTitle: string;
  pdfHeaderSubtitle: string;
  defaultPrincipalName: string;
  defaultVicePrincipalName: string;
}

export interface PusulaPlanScoreThresholds {
  excellentMinPct: number; // varsayılan %90 (3.6 - 4.0)
  goodMinPct: number; // varsayılan %75 (3.0 - 3.59)
  developingMinPct: number; // varsayılan %50 (2.0 - 2.99)
}

export interface PusulaCoachingSettings {
  weeklyQuestionTargets: Record<PusulaGradeKey, number>;
  planScoreThresholds: PusulaPlanScoreThresholds;
  coachingTopicTemplates: string[];
}

export interface PusulaModuleSettings {
  curriculum: PusulaCurriculumSettings;
  exams: PusulaExamSettings;
  coaching: PusulaCoachingSettings;
  updatedAt?: string;
  updatedBy?: string;
}

export const DEFAULT_WEEKLY_QUESTION_TARGETS: Record<PusulaGradeKey, number> = {
  '5': 250,
  '6': 300,
  '7': 400,
  '8': 750,
  '9': 350,
  '10': 400,
  '11': 500,
  '12': 800,
};

export const DEFAULT_COACHING_TOPIC_TEMPLATES: string[] = [
  'Haftalık Hedef Belirleme & Plan Kontrolü',
  'Deneme Sınavı Net ve Yanlış Analizi',
  'Paragraf ve Problem Rutini Takibi',
  'Zaman Yönetimi ve Sınav Stratejisi',
  'Sınav Kaygısı ve Motivasyon Görüşmesi',
  'Veli Bilgilendirme & Ev Çalışma Düzeni',
];

export const DEFAULT_PLAN_SCORE_THRESHOLDS: PusulaPlanScoreThresholds = {
  excellentMinPct: 90,
  goodMinPct: 75,
  developingMinPct: 50,
};

export const PUSULA_CURRICULUM_CATEGORIES = Object.keys(PUSULA_ALL_CURRICULUMS);

export function makeTopicRenameKey(category: string, subject: string, originalName: string): string {
  return `${category}::${subject}::${originalName}`;
}

export function resolvePusulaGradeFromClass(classLabel?: string | null): PusulaGradeKey | null {
  const raw = String(classLabel || '').trim();
  const match = raw.match(/\b(1[0-2]|[5-9])\b/) || raw.match(/^(1[0-2]|[5-9])/);
  if (!match) return null;
  const g = match[1];
  return (PUSULA_GRADE_KEYS as string[]).includes(g) ? (g as PusulaGradeKey) : null;
}

export function createDefaultPusulaModuleSettings(): PusulaModuleSettings {
  return {
    curriculum: {
      customTopics: [],
      topicRenames: {},
      customResources: [],
    },
    exams: {
      lowScoreWarningThreshold: 220,
      inputOutputCount: 2,
      academicScoreNetEps: 0.05,
      academicScorePointEps: 0.25,
      pdfHeaderTitle: '',
      pdfHeaderSubtitle: '',
      defaultPrincipalName: '',
      defaultVicePrincipalName: '',
    },
    coaching: {
      weeklyQuestionTargets: { ...DEFAULT_WEEKLY_QUESTION_TARGETS },
      planScoreThresholds: { ...DEFAULT_PLAN_SCORE_THRESHOLDS },
      coachingTopicTemplates: [...DEFAULT_COACHING_TOPIC_TEMPLATES],
    },
  };
}

function clampNum(val: unknown, min: number, max: number, fallback: number, round = false): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  const clamped = Math.max(min, Math.min(max, n));
  return round ? Math.round(clamped) : Math.round(clamped * 100) / 100;
}

export function mergePusulaModuleSettings(
  raw?: Partial<PusulaModuleSettings> | null
): PusulaModuleSettings {
  const base = createDefaultPusulaModuleSettings();
  if (!raw || typeof raw !== 'object') return base;

  // 1. Curriculum & Resource Pool
  if (raw.curriculum && typeof raw.curriculum === 'object') {
    const c = raw.curriculum;
    if (Array.isArray(c.customTopics)) {
      base.curriculum.customTopics = c.customTopics
        .filter((t) => t && String(t.category || '').trim() && String(t.subject || '').trim() && String(t.name || '').trim())
        .map((t, idx) => ({
          id: String(t.id || `pt_${idx + 1}`).trim(),
          category: String(t.category).trim(),
          subject: String(t.subject).trim(),
          name: String(t.name).trim(),
          group: String(t.group || 'Okul Özel').trim() || 'Okul Özel',
        }));
    }
    if (c.topicRenames && typeof c.topicRenames === 'object') {
      const cleaned: Record<string, string> = {};
      Object.entries(c.topicRenames).forEach(([k, v]) => {
        const val = String(v || '').trim();
        if (k && val) cleaned[k] = val;
      });
      base.curriculum.topicRenames = cleaned;
    }
    if (Array.isArray(c.customResources)) {
      const validCats = new Set<PusulaPoolCategory>(PUSULA_POOL_CATEGORIES);
      const validLevels = new Set<PusulaResourceLevel>(PUSULA_RESOURCE_LEVELS);
      base.curriculum.customResources = c.customResources
        .filter((r) => r && String(r.subject || '').trim() && String(r.bookName || '').trim())
        .map((r, idx) => ({
          id: String(r.id || `pr_${idx + 1}`).trim(),
          poolCategory: validCats.has(r.poolCategory) ? r.poolCategory : 'Ortaokul',
          subject: String(r.subject).trim(),
          level: validLevels.has(r.level) ? r.level : 'Orta',
          bookName: String(r.bookName).trim(),
        }));
    }
  }

  // 2. Exams & Analysis
  if (raw.exams && typeof raw.exams === 'object') {
    const e = raw.exams;
    base.exams.lowScoreWarningThreshold = clampNum(e.lowScoreWarningThreshold, 100, 450, 220, true);
    base.exams.inputOutputCount = clampNum(e.inputOutputCount, 1, 10, 2, true);
    base.exams.academicScoreNetEps = clampNum(e.academicScoreNetEps, 0, 10, 0.05, false);
    base.exams.academicScorePointEps = clampNum(e.academicScorePointEps, 0, 50, 0.25, false);
    base.exams.pdfHeaderTitle = String(e.pdfHeaderTitle || '').trim();
    base.exams.pdfHeaderSubtitle = String(e.pdfHeaderSubtitle || '').trim();
    base.exams.defaultPrincipalName = String(e.defaultPrincipalName || '').trim();
    base.exams.defaultVicePrincipalName = String(e.defaultVicePrincipalName || '').trim();
  }

  // 3. Weekly Plan & Coaching
  if (raw.coaching && typeof raw.coaching === 'object') {
    const co = raw.coaching;
    if (co.weeklyQuestionTargets && typeof co.weeklyQuestionTargets === 'object') {
      PUSULA_GRADE_KEYS.forEach((g) => {
        base.coaching.weeklyQuestionTargets[g] = clampNum(
          co.weeklyQuestionTargets?.[g],
          20,
          5000,
          DEFAULT_WEEKLY_QUESTION_TARGETS[g],
          true
        );
      });
    }
    if (co.planScoreThresholds && typeof co.planScoreThresholds === 'object') {
      const ex = clampNum(co.planScoreThresholds.excellentMinPct, 50, 100, 90, true);
      const gd = clampNum(co.planScoreThresholds.goodMinPct, 30, ex, 75, true);
      const dv = clampNum(co.planScoreThresholds.developingMinPct, 10, gd, 50, true);
      base.coaching.planScoreThresholds = {
        excellentMinPct: ex,
        goodMinPct: gd,
        developingMinPct: dv,
      };
    }
    if (Array.isArray(co.coachingTopicTemplates) && co.coachingTopicTemplates.length > 0) {
      base.coaching.coachingTopicTemplates = Array.from(
        new Set(co.coachingTopicTemplates.map((s) => String(s || '').trim()).filter(Boolean))
      );
    }
  }

  if (raw.updatedAt) base.updatedAt = String(raw.updatedAt);
  if (raw.updatedBy) base.updatedBy = String(raw.updatedBy);

  return base;
}

// ============================================================================
// ÇÖZÜMLEYİCİ YARDIMCILAR (MÜFREDAT & KAYNAK HAVUZU BİRLEŞTİRME)
// ============================================================================

export function buildMergedPusulaCurriculums(
  settings?: PusulaCurriculumSettings | null
): typeof PUSULA_ALL_CURRICULUMS {
  const renames = settings?.topicRenames || {};
  const customTopics = Array.isArray(settings?.customTopics) ? settings!.customTopics : [];

  const result: typeof PUSULA_ALL_CURRICULUMS = {};

  Object.entries(PUSULA_ALL_CURRICULUMS).forEach(([cat, subjects]) => {
    result[cat] = {};
    Object.entries(subjects).forEach(([subj, data]) => {
      result[cat][subj] = {
        resources: [...(data.resources || [])],
        topics: (data.topics || []).map((t) => {
          const renameKey = makeTopicRenameKey(cat, subj, t.name);
          const renamed = renames[renameKey];
          return {
            ...t,
            name: renamed || t.name,
          };
        }),
      };
    });
  });

  customTopics.forEach((ct) => {
    if (!result[ct.category]) result[ct.category] = {};
    if (!result[ct.category][ct.subject]) {
      result[ct.category][ct.subject] = { resources: [], topics: [] };
    }
    const existingNames = new Set(
      result[ct.category][ct.subject].topics.map((t) => t.name.toLocaleLowerCase('tr-TR'))
    );
    if (!existingNames.has(ct.name.toLocaleLowerCase('tr-TR'))) {
      result[ct.category][ct.subject].topics.push({
        name: ct.name,
        group: ct.group || 'Okul Özel',
        seen: false,
        resources: {},
        planned: {},
      });
    }
  });

  return result;
}

export function buildMergedPusulaResourcePool(
  settings?: PusulaCurriculumSettings | null
): typeof PUSULA_RESOURCE_POOL {
  const customResources = Array.isArray(settings?.customResources) ? settings!.customResources : [];
  if (customResources.length === 0) return PUSULA_RESOURCE_POOL;

  const result: typeof PUSULA_RESOURCE_POOL = {};
  Object.entries(PUSULA_RESOURCE_POOL).forEach(([cat, subjects]) => {
    result[cat] = {};
    Object.entries(subjects).forEach(([subj, levels]) => {
      result[cat][subj] = {};
      Object.entries(levels).forEach(([lvl, books]) => {
        result[cat][subj][lvl] = [...books];
      });
    });
  });

  customResources.forEach((cr) => {
    if (!result[cr.poolCategory]) result[cr.poolCategory] = {};
    if (!result[cr.poolCategory][cr.subject]) result[cr.poolCategory][cr.subject] = {};
    if (!result[cr.poolCategory][cr.subject][cr.level]) {
      result[cr.poolCategory][cr.subject][cr.level] = [];
    }
    const list = result[cr.poolCategory][cr.subject][cr.level];
    if (!list.some((b) => b.toLocaleLowerCase('tr-TR') === cr.bookName.toLocaleLowerCase('tr-TR'))) {
      list.push(cr.bookName);
    }
  });

  return result;
}

export function getPlanScoreLabelFromPercent(
  percent: number,
  thresholds?: Partial<PusulaPlanScoreThresholds> | null
): { label: string; colorClass: string } {
  const ex = thresholds?.excellentMinPct ?? DEFAULT_PLAN_SCORE_THRESHOLDS.excellentMinPct;
  const gd = thresholds?.goodMinPct ?? DEFAULT_PLAN_SCORE_THRESHOLDS.goodMinPct;
  const dv = thresholds?.developingMinPct ?? DEFAULT_PLAN_SCORE_THRESHOLDS.developingMinPct;
  if (percent >= ex) return { label: 'Çok İyi', colorClass: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
  if (percent >= gd) return { label: 'İyi', colorClass: 'bg-blue-100 text-blue-800 border-blue-200' };
  if (percent >= dv) return { label: 'Gelişmekte', colorClass: 'bg-amber-100 text-amber-800 border-amber-200' };
  return { label: 'Destek Gerekli', colorClass: 'bg-rose-100 text-rose-800 border-rose-200' };
}

// ============================================================================
// FIRESTORE ERİŞİM KATMANI
// ============================================================================

export function getPusulaSettingsCollectionName(schoolId: string): string {
  const safe = String(schoolId || 'default').trim() || 'default';
  return safe === 'default' ? 'system' : `system_${safe}`;
}

export const PUSULA_MODULE_SETTINGS_DOC_ID = 'pusula_module_settings';

export async function fetchPusulaModuleSettings(schoolId: string): Promise<PusulaModuleSettings> {
  const colName = getPusulaSettingsCollectionName(schoolId);
  const cacheKey = `${colName}/${PUSULA_MODULE_SETTINGS_DOC_ID}`;
  try {
    const { exists, data } = await getCachedDoc<Partial<PusulaModuleSettings>>(
      cacheKey,
      doc(db, colName, PUSULA_MODULE_SETTINGS_DOC_ID)
    );
    if (exists && data) {
      return mergePusulaModuleSettings(data);
    }
  } catch (err) {
    console.warn('[PusulaModuleSettings] fetch failed, using defaults:', err);
  }
  return createDefaultPusulaModuleSettings();
}

export async function fetchPusulaModuleSettingsFresh(schoolId: string): Promise<PusulaModuleSettings> {
  const colName = getPusulaSettingsCollectionName(schoolId);
  try {
    const snap = await getDoc(doc(db, colName, PUSULA_MODULE_SETTINGS_DOC_ID));
    if (snap.exists()) {
      return mergePusulaModuleSettings(snap.data() as Partial<PusulaModuleSettings>);
    }
  } catch (err) {
    console.warn('[PusulaModuleSettings] fresh fetch failed, using defaults:', err);
  }
  return createDefaultPusulaModuleSettings();
}

export function subscribePusulaModuleSettings(
  schoolId: string,
  onData: (settings: PusulaModuleSettings) => void
): () => void {
  const colName = getPusulaSettingsCollectionName(schoolId);
  return onSnapshot(
    doc(db, colName, PUSULA_MODULE_SETTINGS_DOC_ID),
    (snap) => {
      if (snap.exists()) {
        onData(mergePusulaModuleSettings(snap.data() as Partial<PusulaModuleSettings>));
      } else {
        onData(createDefaultPusulaModuleSettings());
      }
    },
    (err) => {
      console.warn('[PusulaModuleSettings] listener warning:', err);
    }
  );
}

export async function savePusulaModuleSettings(
  schoolId: string,
  settings: PusulaModuleSettings,
  updatedBy?: string
): Promise<PusulaModuleSettings> {
  const colName = getPusulaSettingsCollectionName(schoolId);
  const normalized = mergePusulaModuleSettings({
    ...settings,
    updatedAt: new Date().toISOString(),
    updatedBy: updatedBy || settings.updatedBy || 'Yönetici',
  });
  const cleanPayload = JSON.parse(JSON.stringify(normalized));
  await setDoc(doc(db, colName, PUSULA_MODULE_SETTINGS_DOC_ID), cleanPayload, { merge: true });
  invalidateFirestoreCache(`${colName}/${PUSULA_MODULE_SETTINGS_DOC_ID}`);
  return normalized;
}
