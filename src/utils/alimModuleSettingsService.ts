import { doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { getCachedDoc, invalidateFirestoreCache } from './firestoreCache';
import type { MakaleItem } from '../data/makaleTypes';
import type {
  EdebiyatGenre,
  EdebiyatGrade,
  EdebiyatTradition,
  EdebiyatWork,
} from '../types/edebiyat';

// ============================================================================
// ALİM MODÜL AYARLARI — OKUL BAZLI KONFİGÜRASYON ŞEMASI & SERVİSİ
// Firestore Yolu: system_{schoolId} / alim_module_settings (default -> system)
// ============================================================================

export type AlimGradeKey = '5' | '6' | '7' | '8';

export const ALIM_GRADE_KEYS: AlimGradeKey[] = ['5', '6', '7', '8'];

export interface AlimBadgeThreshold {
  id: string;
  title: string;
  threshold: number;
  emoji: string;
}

// 1. Kelimelik Ayarları
export interface CustomKelimelikWord {
  id: string;
  gradeLevel: AlimGradeKey | 'all';
  word: string;
  meaning: string;
  context?: string;
}

export interface KelimelikSettings {
  customWords: CustomKelimelikWord[];
  dailyTargetWords: number; // varsayılan 10
  badgeThresholds: AlimBadgeThreshold[];
}

// 2. Makale Okulu & Edebiyat Köşesi Ayarları
export interface GradeContentVisibility {
  makale: boolean;
  sozelMantik: boolean;
  edebiyat: boolean;
}

export interface CustomMakaleEntry {
  id: string;
  title: string;
  category: string;
  workshopId: 1 | 2;
  difficulty: 'Temel' | 'Orta' | 'İleri' | 'Akademik';
  duration: number;
  text: string;
  summary: string;
  mainIdea: string;
}

export interface CustomEdebiyatEntry {
  id: string;
  grade: EdebiyatGrade;
  title: string;
  author: string;
  era: string;
  genre: EdebiyatGenre;
  tradition: EdebiyatTradition;
  content: string;
  literaryNote: string;
  scenarioPrompt: string;
}

export interface MakaleEdebiyatSettings {
  makaleTargetCount: number; // varsayılan 20
  sozelMantikTargetCount: number; // varsayılan 20
  edebiyatTargetCount: number; // varsayılan 18
  gradeVisibility: Record<AlimGradeKey, GradeContentVisibility>;
  customArticles: CustomMakaleEntry[];
  customEdebiyatWorks: CustomEdebiyatEntry[];
}

// 3. Hızlı Okuma Ayarları
export interface HizliOkumaGradeTarget {
  targetWpm: number;
  targetCompPct: number;
}

export interface CustomSpeedReadingText {
  id: string;
  title: string;
  text: string;
  words: number;
}

export interface HizliOkumaSettings {
  courseDurationDays: number; // varsayılan 21
  dailyExerciseCount: number; // varsayılan 2
  gradeTargets: Record<AlimGradeKey, HizliOkumaGradeTarget>;
  customTexts: CustomSpeedReadingText[];
}

// 4. Ödev & Rozet Ayarları
export interface HomeworkBadgeSettings {
  badgeThresholds: AlimBadgeThreshold[];
  defaultDueDays: number; // varsayılan 7 (0 = süresiz)
  pdfMaxSizeMb: number; // varsayılan 15
  pdfMaxPages: number; // varsayılan 40
}

// 5. BEP Modülü Ayarları
export interface BepGoalTemplate {
  id: string;
  subject: string;
  longTermTitle: string;
  shortTermTitle: string;
  criteria: string;
  method: string;
  materials: string;
}

export interface BepBoardMemberDefault {
  id: string;
  title: string;
  name: string;
}

export interface BepModuleSettings {
  customSubjects: string[];
  goalTemplates: BepGoalTemplate[];
  defaultBoardMembers: BepBoardMemberDefault[];
  defaultPrincipalName: string;
  defaultCounselorName: string;
  defaultDecisionNote: string;
}

export interface AlimModuleSettings {
  kelimelik: KelimelikSettings;
  makaleEdebiyat: MakaleEdebiyatSettings;
  hizliOkuma: HizliOkumaSettings;
  homeworkBadges: HomeworkBadgeSettings;
  bep: BepModuleSettings;
  updatedAt?: string;
  updatedBy?: string;
}

export const DEFAULT_KELIMELIK_BADGES: AlimBadgeThreshold[] = [
  { id: 'kelime_ciragi', title: 'Kelime Çırağı', threshold: 25, emoji: '🌱' },
  { id: 'kelime_avcisi', title: 'Kelime Avcısı', threshold: 75, emoji: '🥉' },
  { id: 'kelime_bilgini', title: 'Kelime Bilgini', threshold: 150, emoji: '🥈' },
  { id: 'kelime_ustasi', title: 'Kelime Ustası', threshold: 300, emoji: '🥇' },
];

export const DEFAULT_HOMEWORK_BADGES: AlimBadgeThreshold[] = [
  { id: 'hw_bronze', title: 'Bronz Çalışkan', threshold: 5, emoji: '🥉' },
  { id: 'hw_silver', title: 'Gümüş Gayret', threshold: 15, emoji: '🥈' },
  { id: 'hw_gold', title: 'Altın İstikrar', threshold: 30, emoji: '🥇' },
  { id: 'hw_champion', title: 'Ödev Şampiyonu', threshold: 50, emoji: '🏆' },
];

export const DEFAULT_HIZLI_OKUMA_GRADE_TARGETS: Record<AlimGradeKey, HizliOkumaGradeTarget> = {
  '5': { targetWpm: 180, targetCompPct: 75 },
  '6': { targetWpm: 210, targetCompPct: 78 },
  '7': { targetWpm: 240, targetCompPct: 80 },
  '8': { targetWpm: 270, targetCompPct: 85 },
};

export const DEFAULT_BEP_SUBJECTS: string[] = [
  'Matematik',
  'Türkçe',
  'Hayat Bilgisi ve Günlük Yaşam Becerileri',
  'İletişim Becerileri',
  'Sosyal Beceriler',
  'Din Kültürü ve Ahlâk Bilgisi',
  'Sağlıklı Yaşam ve Güvenlik Becerileri',
  'Görsel Sanatlar',
  'Müzik',
  'Beden Eğitimi, Oyun ve Spor',
  'Kültürel ve Sosyal Etkinlikler',
];

export const DEFAULT_BEP_BOARD_MEMBERS: BepBoardMemberDefault[] = [
  { id: 'bm_principal', title: 'Okul Müdürü (BEP Birimi Başkanı)', name: '' },
  { id: 'bm_counselor', title: 'Rehber Öğretmen / Psikolojik Danışman', name: '' },
  { id: 'bm_class_teacher', title: 'Sınıf Rehber Öğretmeni', name: '' },
  { id: 'bm_branch_teacher', title: 'İlgili Ders Öğretmeni', name: '' },
];

export function countTurkishWords(text: string): number {
  const cleaned = String(text || '').trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function resolveAlimGradeFromClass(classLabel?: string | null): AlimGradeKey | null {
  const raw = String(classLabel || '').trim();
  const match = raw.match(/\b([5678])\b/) || raw.match(/^([5678])/);
  if (!match) return null;
  const g = match[1];
  return g === '5' || g === '6' || g === '7' || g === '8' ? g : null;
}

export function createDefaultAlimModuleSettings(): AlimModuleSettings {
  return {
    kelimelik: {
      customWords: [],
      dailyTargetWords: 10,
      badgeThresholds: DEFAULT_KELIMELIK_BADGES.map((b) => ({ ...b })),
    },
    makaleEdebiyat: {
      makaleTargetCount: 20,
      sozelMantikTargetCount: 20,
      edebiyatTargetCount: 18,
      gradeVisibility: {
        '5': { makale: true, sozelMantik: true, edebiyat: true },
        '6': { makale: true, sozelMantik: true, edebiyat: true },
        '7': { makale: true, sozelMantik: true, edebiyat: true },
        '8': { makale: true, sozelMantik: true, edebiyat: true },
      },
      customArticles: [],
      customEdebiyatWorks: [],
    },
    hizliOkuma: {
      courseDurationDays: 21,
      dailyExerciseCount: 2,
      gradeTargets: {
        '5': { ...DEFAULT_HIZLI_OKUMA_GRADE_TARGETS['5'] },
        '6': { ...DEFAULT_HIZLI_OKUMA_GRADE_TARGETS['6'] },
        '7': { ...DEFAULT_HIZLI_OKUMA_GRADE_TARGETS['7'] },
        '8': { ...DEFAULT_HIZLI_OKUMA_GRADE_TARGETS['8'] },
      },
      customTexts: [],
    },
    homeworkBadges: {
      badgeThresholds: DEFAULT_HOMEWORK_BADGES.map((b) => ({ ...b })),
      defaultDueDays: 7,
      pdfMaxSizeMb: 15,
      pdfMaxPages: 40,
    },
    bep: {
      customSubjects: [],
      goalTemplates: [],
      defaultBoardMembers: DEFAULT_BEP_BOARD_MEMBERS.map((m) => ({ ...m })),
      defaultPrincipalName: '',
      defaultCounselorName: '',
      defaultDecisionNote: '',
    },
  };
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function normalizeBadges(
  raw: unknown,
  fallback: AlimBadgeThreshold[]
): AlimBadgeThreshold[] {
  if (!Array.isArray(raw)) return fallback.map((b) => ({ ...b }));
  const cleaned = raw
    .filter((item) => item && String((item as any).title || '').trim())
    .map((item, idx) => {
      const b = item as Partial<AlimBadgeThreshold>;
      return {
        id: String(b.id || `badge_${idx + 1}`).trim(),
        title: String(b.title || '').trim(),
        threshold: clampInt(b.threshold, 1, 10000, fallback[idx]?.threshold ?? 10),
        emoji: String(b.emoji || '🏅').trim() || '🏅',
      };
    });
  return cleaned.length > 0 ? cleaned : fallback.map((b) => ({ ...b }));
}

export function mergeAlimModuleSettings(raw?: Partial<AlimModuleSettings> | null): AlimModuleSettings {
  const base = createDefaultAlimModuleSettings();
  if (!raw || typeof raw !== 'object') return base;

  // 1. Kelimelik
  if (raw.kelimelik && typeof raw.kelimelik === 'object') {
    const k = raw.kelimelik;
    base.kelimelik.dailyTargetWords = clampInt(k.dailyTargetWords, 1, 200, base.kelimelik.dailyTargetWords);
    base.kelimelik.badgeThresholds = normalizeBadges(k.badgeThresholds, DEFAULT_KELIMELIK_BADGES);
    if (Array.isArray(k.customWords)) {
      base.kelimelik.customWords = k.customWords
        .filter((w) => w && String(w.word || '').trim() && String(w.meaning || '').trim())
        .map((w, idx) => {
          const gl = String(w.gradeLevel || 'all');
          const safeGrade: AlimGradeKey | 'all' =
            gl === '5' || gl === '6' || gl === '7' || gl === '8' ? gl : 'all';
          return {
            id: String(w.id || `kw_${idx + 1}`).trim(),
            gradeLevel: safeGrade,
            word: String(w.word).trim(),
            meaning: String(w.meaning).trim(),
            context: String(w.context || '').trim() || undefined,
          };
        });
    }
  }

  // 2. Makale Okulu & Edebiyat Köşesi
  if (raw.makaleEdebiyat && typeof raw.makaleEdebiyat === 'object') {
    const me = raw.makaleEdebiyat;
    base.makaleEdebiyat.makaleTargetCount = clampInt(me.makaleTargetCount, 1, 100, 20);
    base.makaleEdebiyat.sozelMantikTargetCount = clampInt(me.sozelMantikTargetCount, 1, 100, 20);
    base.makaleEdebiyat.edebiyatTargetCount = clampInt(me.edebiyatTargetCount, 1, 100, 18);

    if (me.gradeVisibility && typeof me.gradeVisibility === 'object') {
      ALIM_GRADE_KEYS.forEach((g) => {
        const gv = me.gradeVisibility?.[g];
        if (gv && typeof gv === 'object') {
          base.makaleEdebiyat.gradeVisibility[g] = {
            makale: gv.makale !== false,
            sozelMantik: gv.sozelMantik !== false,
            edebiyat: gv.edebiyat !== false,
          };
        }
      });
    }

    if (Array.isArray(me.customArticles)) {
      const validDiff = new Set(['Temel', 'Orta', 'İleri', 'Akademik']);
      base.makaleEdebiyat.customArticles = me.customArticles
        .filter((a) => a && String(a.title || '').trim() && String(a.text || '').trim())
        .map((a, idx) => ({
          id: String(a.id || `art_${idx + 1}`).trim(),
          title: String(a.title).trim(),
          category: String(a.category || 'Okul Özel Seçki').trim() || 'Okul Özel Seçki',
          workshopId: a.workshopId === 2 ? 2 : 1,
          difficulty: (validDiff.has(a.difficulty) ? a.difficulty : 'Orta') as CustomMakaleEntry['difficulty'],
          duration: clampInt(a.duration, 2, 60, 10),
          text: String(a.text).trim(),
          summary: String(a.summary || '').trim(),
          mainIdea: String(a.mainIdea || '').trim(),
        }));
    }

    if (Array.isArray(me.customEdebiyatWorks)) {
      const validGenres = new Set<EdebiyatGenre>(['siir', 'kitap_alintisi', 'retorik', 'vecize']);
      base.makaleEdebiyat.customEdebiyatWorks = me.customEdebiyatWorks
        .filter((w) => w && String(w.title || '').trim() && String(w.content || '').trim())
        .map((w, idx) => {
          const g = Number(w.grade);
          const safeGrade: EdebiyatGrade = g === 6 || g === 7 || g === 8 ? g : 5;
          return {
            id: String(w.id || `edeb_${idx + 1}`).trim(),
            grade: safeGrade,
            title: String(w.title).trim(),
            author: String(w.author || 'Anonim').trim() || 'Anonim',
            era: String(w.era || 'Günümüz').trim() || 'Günümüz',
            genre: (validGenres.has(w.genre) ? w.genre : 'kitap_alintisi') as EdebiyatGenre,
            tradition: (w.tradition === 'dunya' ? 'dunya' : 'turk_islam') as EdebiyatTradition,
            content: String(w.content).trim(),
            literaryNote: String(w.literaryNote || '').trim(),
            scenarioPrompt: String(w.scenarioPrompt || '').trim(),
          };
        });
    }
  }

  // 3. Hızlı Okuma
  if (raw.hizliOkuma && typeof raw.hizliOkuma === 'object') {
    const ho = raw.hizliOkuma;
    base.hizliOkuma.courseDurationDays = clampInt(ho.courseDurationDays, 7, 90, 21);
    base.hizliOkuma.dailyExerciseCount = clampInt(ho.dailyExerciseCount, 1, 10, 2);

    if (ho.gradeTargets && typeof ho.gradeTargets === 'object') {
      ALIM_GRADE_KEYS.forEach((g) => {
        const gt = ho.gradeTargets?.[g];
        if (gt && typeof gt === 'object') {
          base.hizliOkuma.gradeTargets[g] = {
            targetWpm: clampInt(gt.targetWpm, 60, 1000, DEFAULT_HIZLI_OKUMA_GRADE_TARGETS[g].targetWpm),
            targetCompPct: clampInt(gt.targetCompPct, 30, 100, DEFAULT_HIZLI_OKUMA_GRADE_TARGETS[g].targetCompPct),
          };
        }
      });
    }

    if (Array.isArray(ho.customTexts)) {
      base.hizliOkuma.customTexts = ho.customTexts
        .filter((t) => t && String(t.title || '').trim() && String(t.text || '').trim())
        .map((t, idx) => {
          const text = String(t.text).trim();
          const computedWords = countTurkishWords(text);
          return {
            id: String(t.id || `sr_${idx + 1}`).trim(),
            title: String(t.title).trim(),
            text,
            words: computedWords > 0 ? computedWords : clampInt(t.words, 10, 5000, 150),
          };
        });
    }
  }

  // 4. Ödev & Rozet
  if (raw.homeworkBadges && typeof raw.homeworkBadges === 'object') {
    const hb = raw.homeworkBadges;
    base.homeworkBadges.badgeThresholds = normalizeBadges(hb.badgeThresholds, DEFAULT_HOMEWORK_BADGES);
    base.homeworkBadges.defaultDueDays = clampInt(hb.defaultDueDays, 0, 180, 7);
    base.homeworkBadges.pdfMaxSizeMb = clampInt(hb.pdfMaxSizeMb, 1, 50, 15);
    base.homeworkBadges.pdfMaxPages = clampInt(hb.pdfMaxPages, 1, 200, 40);
  }

  // 5. BEP Modülü
  if (raw.bep && typeof raw.bep === 'object') {
    const b = raw.bep;
    if (Array.isArray(b.customSubjects)) {
      base.bep.customSubjects = Array.from(
        new Set(b.customSubjects.map((s) => String(s || '').trim()).filter(Boolean))
      );
    }
    if (Array.isArray(b.goalTemplates)) {
      base.bep.goalTemplates = b.goalTemplates
        .filter((g) => g && String(g.subject || '').trim() && String(g.longTermTitle || '').trim())
        .map((g, idx) => ({
          id: String(g.id || `gt_${idx + 1}`).trim(),
          subject: String(g.subject).trim(),
          longTermTitle: String(g.longTermTitle).trim(),
          shortTermTitle: String(g.shortTermTitle || '').trim(),
          criteria: String(g.criteria || '%80 doğrulukla gerçekleştirir.').trim(),
          method: String(g.method || 'Model olma, doğrudan öğretim').trim(),
          materials: String(g.materials || 'Çalışma kâğıtları, görsel kartlar').trim(),
        }));
    }
    if (Array.isArray(b.defaultBoardMembers)) {
      base.bep.defaultBoardMembers = b.defaultBoardMembers
        .filter((m) => m && String(m.title || '').trim())
        .map((m, idx) => ({
          id: String(m.id || `bm_${idx + 1}`).trim(),
          title: String(m.title).trim(),
          name: String(m.name || '').trim(),
        }));
    }
    base.bep.defaultPrincipalName = String(b.defaultPrincipalName || '').trim();
    base.bep.defaultCounselorName = String(b.defaultCounselorName || '').trim();
    base.bep.defaultDecisionNote = String(b.defaultDecisionNote || '').trim();
  }

  if (raw.updatedAt) base.updatedAt = String(raw.updatedAt);
  if (raw.updatedBy) base.updatedBy = String(raw.updatedBy);

  return base;
}

// ============================================================================
// DÖNÜŞTÜRÜCÜ YARDIMCILAR (MAKALE OKULU & EDEBİYAT KÖŞESİ)
// ============================================================================

export function toCustomMakaleItem(entry: CustomMakaleEntry, index: number): MakaleItem {
  const numericId = 9000 + index + 1;
  const articleNumber = 20 + index + 1;
  const summaryText = entry.summary || `${entry.title} başlıklı okul özel makalesinin ana hatları.`;
  const mainIdeaText = entry.mainIdea || 'Metinde yazarın temel iletisini kendi cümlelerinle özetle.';
  return {
    id: numericId,
    workshopId: entry.workshopId === 2 ? 2 : 1,
    workshopTitle:
      entry.workshopId === 2
        ? '2. Atölye • 7-8. Sınıf (Okul Özel)'
        : '1. Atölye • 5-6. Sınıf (Okul Özel)',
    articleNumber,
    title: entry.title,
    category: entry.category || 'Okul Özel Seçki',
    duration: entry.duration || 10,
    difficulty: entry.difficulty || 'Orta',
    skills: ['Okuduğunu Anlama', 'Ana Fikir', 'Özetleme'],
    text: entry.text,
    idealAnswer: mainIdeaText,
    workspace: {
      konuDedektifi: '',
      hizliOzet: '',
      yazarinAmaci: '',
      soruUretimi: ['', ''],
      anaDusunce: '',
      cikarimYapma: '',
      yardimciDusunceler: ['', ''],
      boslukDoldurma: '',
      anlatimBicimi: '',
      dusunceyiGelistirme: '',
    },
    solution: {
      konuDedektifi: entry.title,
      hizliOzet: summaryText,
      yazarinAmaci: 'Okuyucuda konu hakkında bilinç ve analitik bakış açısı oluşturmak.',
      soruUretimi: [
        `Bu metinde öne çıkan temel düşünce nedir?`,
        `${entry.title} konusunun günlük hayata yansıması nasıl açıklanabilir?`,
      ],
      anaDusunce: mainIdeaText,
      cikarimYapma: summaryText,
      yardimciDusunceler: [
        'Okul öğretmenleri tarafından seçki olarak eklenmiştir.',
        'Metin içindeki anahtar kavramlara odaklanarak değerlendirme yapın.',
      ],
      boslukDoldurma: entry.title,
      anlatimBicimi: 'Açıklayıcı / Öğretici',
      dusunceyiGelistirme: 'Tanımlama ve Örnekleme',
      neuralWarning: 'Metindeki başlık ve son cümle arasındaki anlam bütünlüğünü kontrol et.',
      cognitiveTime: `${entry.duration || 10} dk`,
    },
    quizQuestion: {
      stem: `"${entry.title}" başlıklı metinde asıl vurgulanmak istenen düşünce aşağıdakilerden hangisidir?`,
      options: [
        { letter: 'A', text: mainIdeaText, isCorrect: true, type: 'Ana Düşünce' },
        { letter: 'B', text: 'Metinde yalnızca geçmiş olayların kronolojik sıralaması verilmiştir.', isCorrect: false, type: 'Çeldirici' },
        { letter: 'C', text: 'Konunun günlük yaşamla herhangi bir ilgisi bulunmamaktadır.', isCorrect: false, type: 'Çeldirici' },
        { letter: 'D', text: 'Yazar yalnızca kişisel anılarına yer vermiştir.', isCorrect: false, type: 'Çeldirici' },
      ],
      explanation: `Metnin temel iletisi: ${mainIdeaText}`,
    },
  };
}

export function toCustomEdebiyatWork(entry: CustomEdebiyatEntry, index: number): EdebiyatWork {
  return {
    id: `custom_school_${entry.id || index + 1}`,
    grade: entry.grade,
    orderInGrade: 19 + index,
    difficulty: 2,
    genre: entry.genre,
    tradition: entry.tradition,
    title: entry.title,
    author: entry.author || 'Anonim',
    era: entry.era || 'Günümüz',
    content: entry.content,
    literaryNote: entry.literaryNote || 'Okul zümresi tarafından bu sınıf düzeyine özel olarak eklendi.',
    glossary: [],
    scenarioPrompt:
      entry.scenarioPrompt ||
      `"${entry.title}" eserinden aldığın ilhamla günlük yaşamdan kısa bir örnek paragraf yaz.`,
    isCustom: true,
    createdBy: 'Okul Yönetimi',
  };
}

export function computeDefaultDueDateIso(defaultDueDays?: number | null): string {
  const days = Number(defaultDueDays);
  if (!Number.isFinite(days) || days <= 0) return '';
  const d = new Date();
  d.setDate(d.getDate() + Math.round(days));
  return d.toISOString().split('T')[0];
}

// ============================================================================
// FIRESTORE ERİŞİM KATMANI
// ============================================================================

export function getAlimSettingsCollectionName(schoolId: string): string {
  const safe = String(schoolId || 'default').trim() || 'default';
  return safe === 'default' ? 'system' : `system_${safe}`;
}

export const ALIM_MODULE_SETTINGS_DOC_ID = 'alim_module_settings';

export async function fetchAlimModuleSettings(schoolId: string): Promise<AlimModuleSettings> {
  const colName = getAlimSettingsCollectionName(schoolId);
  const cacheKey = `${colName}/${ALIM_MODULE_SETTINGS_DOC_ID}`;
  try {
    const { exists, data } = await getCachedDoc<Partial<AlimModuleSettings>>(
      cacheKey,
      doc(db, colName, ALIM_MODULE_SETTINGS_DOC_ID)
    );
    if (exists && data) {
      return mergeAlimModuleSettings(data);
    }
  } catch (err) {
    console.warn('[AlimModuleSettings] fetch failed, using defaults:', err);
  }
  return createDefaultAlimModuleSettings();
}

export async function fetchAlimModuleSettingsFresh(schoolId: string): Promise<AlimModuleSettings> {
  const colName = getAlimSettingsCollectionName(schoolId);
  try {
    const snap = await getDoc(doc(db, colName, ALIM_MODULE_SETTINGS_DOC_ID));
    if (snap.exists()) {
      return mergeAlimModuleSettings(snap.data() as Partial<AlimModuleSettings>);
    }
  } catch (err) {
    console.warn('[AlimModuleSettings] fresh fetch failed, using defaults:', err);
  }
  return createDefaultAlimModuleSettings();
}

export function subscribeAlimModuleSettings(
  schoolId: string,
  onData: (settings: AlimModuleSettings) => void
): () => void {
  const colName = getAlimSettingsCollectionName(schoolId);
  return onSnapshot(
    doc(db, colName, ALIM_MODULE_SETTINGS_DOC_ID),
    (snap) => {
      if (snap.exists()) {
        onData(mergeAlimModuleSettings(snap.data() as Partial<AlimModuleSettings>));
      } else {
        onData(createDefaultAlimModuleSettings());
      }
    },
    (err) => {
      console.warn('[AlimModuleSettings] listener warning:', err);
    }
  );
}

export async function saveAlimModuleSettings(
  schoolId: string,
  settings: AlimModuleSettings,
  updatedBy?: string
): Promise<AlimModuleSettings> {
  const colName = getAlimSettingsCollectionName(schoolId);
  const normalized = mergeAlimModuleSettings({
    ...settings,
    updatedAt: new Date().toISOString(),
    updatedBy: updatedBy || settings.updatedBy || 'Yönetici',
  });
  const cleanPayload = JSON.parse(JSON.stringify(normalized));
  await setDoc(doc(db, colName, ALIM_MODULE_SETTINGS_DOC_ID), cleanPayload, { merge: true });
  invalidateFirestoreCache(`${colName}/${ALIM_MODULE_SETTINGS_DOC_ID}`);
  return normalized;
}
