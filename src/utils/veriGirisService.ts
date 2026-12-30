import { doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  extractStudentNoAndName,
  formatClassLabel,
  isSameStudent,
  normStudentIdentityStr,
} from '../lib/utils';
import {
  findStudentRecord,
  resolveStudentKey,
  resolveStudentUserFromList,
} from './studentIdentity';
import {
  fetchSchoolRealHizliOkumaMap,
  resolvePortfolioSpeedReadingMetrics,
} from '../data/hizliOkumaService';
import { extractLangSpeechFromDoc } from './speakingAnalysis';

export type VeriGirisTabId =
  | 'temiz_sinif'
  | 'beceri'
  | 'tutum'
  | 'belge_ilgi'
  | 'okuma_konusma'
  | 'ogretmen_gorusleri'
  | 'rehberlik_anket'
  | 'haftalik_okuma';

export interface TeacherAttribution {
  name: string;
  branch: string;
  updatedAt: string; // ISO string
}

// ============================================================
// TABLO 1: TEMİZ SINIF TABLOSU (RUBRİK 1–3)
// ============================================================
export interface TemizSinifCriterion {
  id: string;
  label: string;
  isFooterCriterion?: boolean;
}

export const TEMIZ_SINIF_CRITERIA: TemizSinifCriterion[] = [
  { id: 'sira_duzeni', label: 'Sıraların Düzeni' },
  { id: 'pano_duzeni', label: 'Pano Düzeni' },
  { id: 'ogretmen_masasi', label: 'Öğretmen Masası Düzeni' },
  { id: 'sinif_dolabi', label: 'Sınıf Dolabının Düzeni' },
  { id: 'zemin_temizligi', label: 'Zemin Temizliği' },
  { id: 'cop_kutusu', label: 'Çöp Kutusu ve Etrafının Düzeni' },
  { id: 'havalandirma', label: 'Sınıfın Havalandırılması' },
  { id: 'yazi_tahtasi', label: 'Yazı Tahtası Temizliği' },
  {
    id: 'gorevliler',
    label: 'Görevlilerin görevini yerine getirmesi',
    isFooterCriterion: true,
  },
];

export type WeekdayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri';

export const TEMIZ_SINIF_WEEKDAYS: { key: WeekdayKey; short: string; label: string }[] = [
  { key: 'mon', short: 'P', label: 'Pazartesi' },
  { key: 'tue', short: 'S', label: 'Salı' },
  { key: 'wed', short: 'Ç', label: 'Çarşamba' },
  { key: 'thu', short: 'P', label: 'Perşembe' },
  { key: 'fri', short: 'C', label: 'Cuma' },
];

// scores[criterionId][classKey][weekdayKey] = 1 | 2 | 3
export type TemizSinifScores = Record<
  string,
  Record<string, Partial<Record<WeekdayKey, 1 | 2 | 3>>>
>;

export interface TemizSinifDoc {
  tableType: 'temiz_sinif';
  weekKey: string; // YYYY-MM-DD (Monday)
  scores: TemizSinifScores;
  updatedAt: string;
  updatedByName: string;
  updatedByBranch: string;
}

// ============================================================
// TABLO 2: BECERİ ALANLARI VE YETENEKLER TABLOSU
// ============================================================
export type SkillFieldKey = 'muzik' | 'resim' | 'spor' | 'elBecerisi';

export const SKILL_FIELDS: { key: SkillFieldKey; label: string; placeholder: string }[] = [
  { key: 'muzik', label: 'Müzik', placeholder: 'Örn. Flüt, koro, ritim...' },
  { key: 'resim', label: 'Resim', placeholder: 'Örn. Kara kalem, sulu boya...' },
  { key: 'spor', label: 'Spor', placeholder: 'Örn. Futbol, atletizm, yüzme...' },
  { key: 'elBecerisi', label: 'El Becerisi', placeholder: 'Örn. Maket, origami, ahşap...' },
];

export interface SkillCellEntry {
  note: string;
  level?: 1 | 2 | 3 | 4 | 5 | null;
}

export interface BeceriStudentRow {
  studentId?: string;
  studentNo?: string;
  studentName: string;
  muzik: SkillCellEntry;
  resim: SkillCellEntry;
  spor: SkillCellEntry;
  elBecerisi: SkillCellEntry;
  gorus: string;
  updatedAt?: string;
  updatedByName?: string;
  updatedByBranch?: string;
}

export interface BeceriDoc {
  tableType: 'beceri';
  className: string;
  rows: Record<string, BeceriStudentRow>; // keyed by normStudentKey
  updatedAt: string;
  updatedByName: string;
  updatedByBranch: string;
}

// ============================================================
// TABLO 3: DERS İÇİ TUTUM TABLOSU (RUBRİK 1–5) + NOT GİRİŞİ YAPAN
// ============================================================
export interface TutumCriterion {
  id: string;
  label: string;
  shortLabel: string;
}

export const TUTUM_CRITERIA: TutumCriterion[] = [
  { id: 'not_tutma', label: 'Not Tutma', shortLabel: 'Not Tutma' },
  {
    id: 'dersi_dinleme',
    label: 'Dersi Dinleme Anlama Çabası',
    shortLabel: 'Dinleme & Anlama',
  },
  { id: 'tekrar_yapma', label: 'Tekrar Yapma', shortLabel: 'Tekrar Yapma' },
  { id: 'soru_cozme', label: 'Soru Çözme', shortLabel: 'Soru Çözme' },
  { id: 'akran_calismasi', label: 'Akran Çalışması', shortLabel: 'Akran Çalışması' },
  {
    id: 'ek_kaynak',
    label: 'Ek Kaynaklardan Yararlanma',
    shortLabel: 'Ek Kaynak',
  },
  { id: 'pekistirme', label: 'Pekiştirme', shortLabel: 'Pekiştirme' },
  { id: 'basarma_cabasi', label: 'Başarma Çabası', shortLabel: 'Başarma Çabası' },
];

export interface TutumStudentRow {
  studentId?: string;
  studentNo?: string;
  studentName: string;
  scores: Record<string, 1 | 2 | 3 | 4 | 5>; // keyed by TutumCriterion.id
  updatedAt?: string;
  updatedByName?: string;
  updatedByBranch?: string;
}

export interface TutumDoc {
  tableType: 'tutum';
  className: string;
  rows: Record<string, TutumStudentRow>;
  updatedAt: string;
  updatedByName: string;
  updatedByBranch: string;
  contributors?: TeacherAttribution[];
}

// ============================================================
// TABLO 4: BELGE VE İLGİ TABLOSU
// ============================================================
export type BelgeType = '' | 'Takdir' | 'Teşekkür';

export const BELGE_OPTIONS: { value: BelgeType; label: string }[] = [
  { value: '', label: 'Boş' },
  { value: 'Takdir', label: 'Takdir' },
  { value: 'Teşekkür', label: 'Teşekkür' },
];

export interface BelgeIlgiStudentRow {
  studentId?: string;
  studentNo?: string;
  studentName: string;
  term1: BelgeType;
  term2: BelgeType;
  ilgiAlani1: string;
  ilgiAlani2: string;
  updatedAt?: string;
  updatedByName?: string;
  updatedByBranch?: string;
}

export interface BelgeIlgiDoc {
  tableType: 'belge_ilgi';
  className: string;
  rows: Record<string, BelgeIlgiStudentRow>;
  updatedAt: string;
  updatedByName: string;
  updatedByBranch: string;
}

// ============================================================
// TABLO 5: OKUMA HIZI VE KONUŞMA ANALİZ TABLOSU
// ============================================================
export interface OkumaKonusmaStudentRow {
  studentId?: string;
  studentNo?: string;
  studentName: string;
  wpm1Min: string; // 1 Dakikadaki Hız
  comprehensionPct: string; // Anlama (%)
  speechDurationSec: string; // Konuşma Süresi (sn)
  totalWords: string; // Toplam Kelime
  uniqueWords: string; // Farklı Kelime
  sentenceFluency: string; // Cümle Düzgünlük
  meaningIntegrity: string; // Anlam Bütünlük
  updatedAt?: string;
  updatedByName?: string;
  updatedByBranch?: string;
}

export interface OkumaKonusmaDoc {
  tableType: 'okuma_konusma';
  className: string;
  measurementDate: string; // Örn. "Aralık başı"
  rows: Record<string, OkumaKonusmaStudentRow>;
  updatedAt: string;
  updatedByName: string;
  updatedByBranch: string;
}

// ============================================================
// TABLO 6: ÖĞRETMEN GÖRÜŞLERİ TABLOSU
// ============================================================
export type KatilimDuzeyiType = '' | 'Çok Yüksek' | 'Yüksek' | 'Orta' | 'Düşük';

export const KATILIM_DUZEYI_OPTIONS: { value: KatilimDuzeyiType; label: string }[] = [
  { value: '', label: 'Seçiniz' },
  { value: 'Çok Yüksek', label: 'Çok Yüksek' },
  { value: 'Yüksek', label: 'Yüksek' },
  { value: 'Orta', label: 'Orta' },
  { value: 'Düşük', label: 'Düşük' },
];

export const OGRENME_STILI_OPTIONS: string[] = [
  'Görsel',
  'İşitsel',
  'Kinestetik',
  'Görsel / İşitsel',
  'Görsel / Kinestetik',
  'İşitsel / Kinestetik',
  'Okuma-Yazma',
];

export interface OgretmenGorusStudentRow {
  studentId?: string;
  studentNo?: string;
  studentName: string;
  ilgiAlani: string;
  basariliDers: string;
  sinifKatilim: KatilimDuzeyiType;
  sosyalGelisim: string;
  ogrenmeStili: string;
  gelisebilirAlani: string;
  ozguGucluk: string;
  onerilenEtkinlik: string;
  onerilenYontem: string;
  updatedAt?: string;
  updatedByName?: string;
  updatedByBranch?: string;
}

export interface OgretmenGorusleriDoc {
  tableType: 'ogretmen_gorusleri';
  className: string;
  rows: Record<string, OgretmenGorusStudentRow>;
  updatedAt: string;
  updatedByName: string;
  updatedByBranch: string;
}

// ============================================================
// TABLO 7: REHBERLİK ANKET SONUÇLARI SINIF LİSTE TABLOSU
// ============================================================
export type RehberlikAnketFieldKey =
  | 'akademikBenlik'
  | 'benlikTasarim'
  | 'burdonDikkat'
  | 'calismaDavranisi'
  | 'cokluZeka'
  | 'ogrenmeStili'
  | 'sinavKaygisi';

export const REHBERLIK_ANKET_COLUMNS: {
  key: RehberlikAnketFieldKey;
  label: string;
  placeholder: string;
}[] = [
  { key: 'akademikBenlik', label: 'Akademik Benlik', placeholder: 'Örn. Sayısal/Sözel %80...' },
  { key: 'benlikTasarim', label: 'Benlik Tasarım', placeholder: 'Örn. Olumlu (%78)...' },
  { key: 'burdonDikkat', label: 'Burdon Dikkat', placeholder: 'Örn. Yüksek (48D/1Y)...' },
  { key: 'calismaDavranisi', label: 'Çalışma Davranışı', placeholder: 'Örn. Planlı (%75)...' },
  { key: 'cokluZeka', label: 'Çoklu Zekâ', placeholder: 'Örn. Mantıksal, Görsel...' },
  { key: 'ogrenmeStili', label: 'Öğrenme Stili', placeholder: 'Örn. Görsel (%55)...' },
  { key: 'sinavKaygisi', label: 'Sınav Kaygısı', placeholder: 'Örn. Düşük / Orta...' },
];

export interface RehberlikAnketStudentRow {
  studentId?: string;
  studentNo?: string;
  studentName: string;
  akademikBenlik: string;
  benlikTasarim: string;
  burdonDikkat: string;
  calismaDavranisi: string;
  cokluZeka: string;
  ogrenmeStili: string;
  sinavKaygisi: string;
  updatedAt?: string;
  updatedByName?: string;
  updatedByBranch?: string;
}

export interface RehberlikAnketDoc {
  tableType: 'rehberlik_anket';
  className: string;
  rows: Record<string, RehberlikAnketStudentRow>;
  updatedAt: string;
  updatedByName: string;
  updatedByBranch: string;
}

// ============================================================
// TABLO 8: HAFTALIK OKUMA TAKİP ÇİZELGESİ
// ============================================================
export interface HaftalikOkumaStudentRow {
  studentId?: string;
  studentNo?: string;
  studentName: string;
  entries: Record<string, string>; // keyed by weekLabel (e.g. "9.10.2026") -> page number string or "G"
  updatedAt?: string;
  updatedByName?: string;
  updatedByBranch?: string;
}

export interface HaftalikOkumaDoc {
  tableType: 'haftalik_okuma';
  className: string;
  weeklyTargetPages: number;
  weeks: string[]; // ordered date column headers e.g. ["9.10.2026", "16.10.2026", ...]
  rows: Record<string, HaftalikOkumaStudentRow>;
  updatedAt: string;
  updatedByName: string;
  updatedByBranch: string;
}

export type AnyVeriGirisDoc =
  | TemizSinifDoc
  | BeceriDoc
  | TutumDoc
  | BelgeIlgiDoc
  | OkumaKonusmaDoc
  | OgretmenGorusleriDoc
  | RehberlikAnketDoc
  | HaftalikOkumaDoc;

// ============================================================
// DATE & KEY HELPERS
// ============================================================
const LOCAL_PREFIX = 'arif_veri_giris_v1_';

export function getVeriGirisCollectionName(schoolId: string): string {
  const safe = (schoolId || 'default').trim() || 'default';
  return safe === 'default' ? 'veri_giris_data' : `veri_giris_data_${safe}`;
}

export function sanitizeDocKeyPart(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || 'genel';
}

export function getStudentRowKey(
  rawStudentName: string,
  studentId?: string,
  studentNo?: string
): string {
  if (studentId) {
    return resolveStudentKey({ studentId, studentNo, studentName: rawStudentName });
  }
  const norm = normStudentIdentityStr(rawStudentName);
  if (norm) return norm;
  return sanitizeDocKeyPart(rawStudentName);
}

/**
 * Backward-compatible row lookup prioritizing unique `studentId`, then `studentNo`,
 * then legacy `getStudentRowKey(studentName)` / `isSameStudent`.
 */
export function findVeriGirisStudentRow<T extends { studentId?: string; studentNo?: string; studentName?: string }>(
  rows: Record<string, T> | null | undefined,
  identity: { studentId?: string; studentNo?: string; studentName: string; className?: string }
): { key: string; row: T } | null {
  if (!rows || typeof rows !== 'object') return null;
  const legacyKey = getStudentRowKey(identity.studentName);
  const directHit = findStudentRecord(rows, identity);
  if (directHit) return { key: directHit.key, row: directHit.record };
  if (legacyKey && rows[legacyKey]) return { key: legacyKey, row: rows[legacyKey] };
  return null;
}

/**
 * Stamps unique `studentId` and `studentNo` alongside `studentName` on every row
 * of a VeriGiris document prior to persistence (100% backward compatible with legacy docs).
 */
export function enrichVeriGirisDocWithStudentIds<T extends AnyVeriGirisDoc>(
  data: T,
  users?: any[] | null
): T {
  if (!data || data.tableType === 'temiz_sinif' || !('rows' in data) || !data.rows) {
    return data;
  }
  if (!Array.isArray(users) || users.length === 0) return data;

  const className = 'className' in data ? data.className : '';
  const nextRows: Record<string, any> = {};
  let changed = false;

  Object.entries(data.rows).forEach(([rowKey, row]: [string, any]) => {
    if (!row || typeof row !== 'object') {
      nextRows[rowKey] = row;
      return;
    }
    const resolved = resolveStudentUserFromList(users, {
      studentId: row.studentId,
      studentNo: row.studentNo,
      studentName: row.studentName,
      className,
    });
    const nextStudentId = resolved.studentId || row.studentId || undefined;
    const nextStudentNo = resolved.studentNo || row.studentNo || undefined;
    if (nextStudentId !== row.studentId || nextStudentNo !== row.studentNo) {
      changed = true;
      nextRows[rowKey] = {
        ...row,
        ...(nextStudentId ? { studentId: nextStudentId } : {}),
        ...(nextStudentNo ? { studentNo: nextStudentNo } : {}),
      };
    } else {
      nextRows[rowKey] = row;
    }
  });

  if (!changed) return data;
  return { ...data, rows: nextRows };
}

export function getVeriGirisDocId(tableType: VeriGirisTabId, scopeKey: string): string {
  return `${tableType}__${sanitizeDocKeyPart(scopeKey)}`;
}

export function getMondayOfDate(dateInput?: Date | string): string {
  const d = dateInput ? new Date(dateInput) : new Date();
  if (Number.isNaN(d.getTime())) {
    return getMondayOfDate(new Date());
  }
  const day = d.getDay(); // 0 = Sun, 1 = Mon ...
  const diff = day === 0 ? -6 : 1 - day;
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() + diff);
  const y = monday.getFullYear();
  const m = String(monday.getMonth() + 1).padStart(2, '0');
  const dd = String(monday.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

export function shiftWeekIso(mondayIso: string, deltaWeeks: number): string {
  const parts = mondayIso.split('-').map(Number);
  const base =
    parts.length === 3 && !parts.some(Number.isNaN)
      ? new Date(parts[0], parts[1] - 1, parts[2])
      : new Date();
  base.setDate(base.getDate() + deltaWeeks * 7);
  return getMondayOfDate(base);
}

export function formatWeekRangeTr(mondayIso: string): string {
  const parts = mondayIso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return mondayIso;
  const mon = new Date(parts[0], parts[1] - 1, parts[2]);
  const fri = new Date(parts[0], parts[1] - 1, parts[2] + 4);
  const fmt = new Intl.DateTimeFormat('tr-TR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const fmtShort = new Intl.DateTimeFormat('tr-TR', {
    day: '2-digit',
    month: 'short',
  });
  return `${fmtShort.format(mon)} – ${fmt.format(fri)}`;
}

export function formatDateTimeTr(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function resolveTeacherMeta(
  currentUser: any,
  usersList?: any[]
): { name: string; branch: string } {
  const matched = Array.isArray(usersList)
    ? usersList.find(
        (u: any) =>
          u &&
          ((currentUser?.id && String(u.id) === String(currentUser.id)) ||
            (currentUser?.username &&
              String(u.username || '').toLowerCase() ===
                String(currentUser.username || '').toLowerCase()))
      )
    : null;

  const source = matched || currentUser || {};
  const name =
    String(source.name || currentUser?.name || source.username || currentUser?.username || '').trim() ||
    'Öğretmen';

  const rawBranch = String(source.branch || currentUser?.branch || '').trim();
  const role = String(source.role || currentUser?.role || '').toLocaleLowerCase('tr-TR');
  const isAdmin = role === 'admin' || role === 'yönetici' || role === 'yonetici' || role === 'superadmin';
  const branch = rawBranch || (isAdmin ? 'Okul Yöneticisi' : 'Branş Belirtilmedi');

  return { name, branch };
}

export function mergeContributorsList(
  existing: TeacherAttribution[] | undefined,
  latest: TeacherAttribution
): TeacherAttribution[] {
  const list = Array.isArray(existing) ? [...existing] : [];
  const normKey = (t: TeacherAttribution) =>
    `${t.name.trim().toLocaleLowerCase('tr-TR')}__${t.branch.trim().toLocaleLowerCase('tr-TR')}`;
  const targetKey = normKey(latest);
  const filtered = list.filter((item) => item && normKey(item) !== targetKey);
  return [latest, ...filtered].slice(0, 20);
}

// ============================================================
// FIRESTORE + LOCALSTORAGE PERSISTENCE
// ============================================================
function stripUndefinedDeep<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

function getLocalStorageKey(schoolId: string, docId: string): string {
  return `${LOCAL_PREFIX}${schoolId || 'default'}__${docId}`;
}

export function loadLocalVeriGirisDoc<T extends AnyVeriGirisDoc>(
  schoolId: string,
  docId: string
): T | null {
  try {
    const raw = localStorage.getItem(getLocalStorageKey(schoolId, docId));
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function saveLocalVeriGirisDoc<T extends AnyVeriGirisDoc>(
  schoolId: string,
  docId: string,
  data: T
): void {
  try {
    localStorage.setItem(getLocalStorageKey(schoolId, docId), JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

export function subscribeVeriGirisDoc<T extends AnyVeriGirisDoc>(
  schoolId: string,
  docId: string,
  onData: (data: T | null) => void,
  onError?: (err: Error) => void
): () => void {
  const colName = getVeriGirisCollectionName(schoolId);
  const ref = doc(db, colName, docId);

  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        const data = snap.data() as T;
        saveLocalVeriGirisDoc(schoolId, docId, data);
        onData(data);
      } else {
        onData(null);
      }
    },
    (error) => {
      const localFallback = loadLocalVeriGirisDoc<T>(schoolId, docId);
      if (localFallback) {
        onData(localFallback);
      }
      if (onError) onError(error);
    }
  );
}

export async function saveVeriGirisDoc<T extends AnyVeriGirisDoc>(
  schoolId: string,
  docId: string,
  data: T
): Promise<void> {
  const cleaned = stripUndefinedDeep(data);
  saveLocalVeriGirisDoc(schoolId, docId, cleaned);
  const colName = getVeriGirisCollectionName(schoolId);
  const ref = doc(db, colName, docId);
  await setDoc(ref, cleaned, { merge: true });
}

// ============================================================
// COMPUTATION HELPERS
// ============================================================
export function computeTemizSinifBranchWeeklyTotal(
  scores: TemizSinifScores,
  classKey: string
): number {
  let total = 0;
  for (const crit of TEMIZ_SINIF_CRITERIA) {
    const classDays = scores?.[crit.id]?.[classKey];
    if (!classDays) continue;
    for (const wd of TEMIZ_SINIF_WEEKDAYS) {
      const v = classDays[wd.key];
      if (typeof v === 'number' && v >= 1 && v <= 3) {
        total += v;
      }
    }
  }
  return total;
}

export function computeTemizSinifBranchDayTotal(
  scores: TemizSinifScores,
  classKey: string,
  dayKey: WeekdayKey
): number {
  let total = 0;
  for (const crit of TEMIZ_SINIF_CRITERIA) {
    const v = scores?.[crit.id]?.[classKey]?.[dayKey];
    if (typeof v === 'number' && v >= 1 && v <= 3) {
      total += v;
    }
  }
  return total;
}

export interface BelgeTermStats {
  totalStudents: number;
  takdirCount: number;
  tesekkurCount: number;
  takdirPct: number;
  tesekkurPct: number;
}

export function computeBelgeStats(
  students: string[],
  rows: Record<string, BelgeIlgiStudentRow>,
  term: 'term1' | 'term2'
): BelgeTermStats {
  const totalStudents = students.length;
  let takdirCount = 0;
  let tesekkurCount = 0;
  for (const rawName of students) {
    const row = rows[getStudentRowKey(rawName)];
    const val = row?.[term] || '';
    if (val === 'Takdir') takdirCount += 1;
    else if (val === 'Teşekkür') tesekkurCount += 1;
  }
  const takdirPct = totalStudents > 0 ? (takdirCount / totalStudents) * 100 : 0;
  const tesekkurPct = totalStudents > 0 ? (tesekkurCount / totalStudents) * 100 : 0;
  return { totalStudents, takdirCount, tesekkurCount, takdirPct, tesekkurPct };
}

export function formatSkillCellDisplay(entry?: SkillCellEntry): string {
  if (!entry) return '';
  const note = String(entry.note || '').trim();
  const level = entry.level;
  if (note && level) return `${note} (${level}/5)`;
  if (note) return note;
  if (level) return `Düzey: ${level}/5`;
  return '';
}

// ============================================================
// EXCEL (.XLSX) EXPORTS (Dynamic import of 'xlsx')
// ============================================================
export async function exportTemizSinifExcel(params: {
  schoolName: string;
  weekKey: string;
  branchKeys: string[];
  scores: TemizSinifScores;
}): Promise<void> {
  const XLSX = await import('xlsx');
  const { schoolName, weekKey, branchKeys, scores } = params;
  const weekRange = formatWeekRangeTr(weekKey);

  const headerRow1: (string | number)[] = ['Kriter'];
  const headerRow2: (string | number)[] = ['(1–3 Puan)'];
  const merges: { s: { r: number; c: number }; e: { r: number; c: number } }[] = [];

  branchKeys.forEach((clsKey, idx) => {
    const startCol = 1 + idx * 5;
    headerRow1.push(formatClassLabel(clsKey), '', '', '', '');
    merges.push({ s: { r: 2, c: startCol }, e: { r: 2, c: startCol + 4 } });
    TEMIZ_SINIF_WEEKDAYS.forEach((wd) => headerRow2.push(wd.short));
  });

  const aoa: (string | number)[][] = [
    [`${schoolName || 'ARİF'} — Temiz Sınıf Tablosu (1–3 Rubrik)`],
    [`Hafta: ${weekRange} (${weekKey})`],
    headerRow1,
    headerRow2,
  ];

  TEMIZ_SINIF_CRITERIA.forEach((crit) => {
    const row: (string | number)[] = [crit.label];
    branchKeys.forEach((clsKey) => {
      TEMIZ_SINIF_WEEKDAYS.forEach((wd) => {
        const val = scores?.[crit.id]?.[clsKey]?.[wd.key];
        row.push(val ?? '');
      });
    });
    aoa.push(row);
  });

  // Daily totals row
  const dailyTotalRow: (string | number)[] = ['Günlük Toplam'];
  branchKeys.forEach((clsKey) => {
    TEMIZ_SINIF_WEEKDAYS.forEach((wd) => {
      dailyTotalRow.push(computeTemizSinifBranchDayTotal(scores, clsKey, wd.key));
    });
  });
  aoa.push(dailyTotalRow);

  // Weekly branch total row
  const weeklyRowIdx = aoa.length;
  const weeklyTotalRow: (string | number)[] = ['Haftalık Toplam Puan (Maks. 135)'];
  branchKeys.forEach((clsKey, idx) => {
    const startCol = 1 + idx * 5;
    weeklyTotalRow.push(computeTemizSinifBranchWeeklyTotal(scores, clsKey), '', '', '', '');
    merges.push({ s: { r: weeklyRowIdx, c: startCol }, e: { r: weeklyRowIdx, c: startCol + 4 } });
  });
  aoa.push(weeklyTotalRow);

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!merges'] = merges;
  ws['!cols'] = [{ wch: 36 }, ...branchKeys.flatMap(() => [{ wch: 5 }, { wch: 5 }, { wch: 5 }, { wch: 5 }, { wch: 5 }])];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Temiz Sınıf');
  XLSX.writeFile(wb, `Temiz_Sinif_Tablosu_${weekKey}.xlsx`);
}

export async function exportBeceriExcel(params: {
  schoolName: string;
  className: string;
  students: string[];
  rows: Record<string, BeceriStudentRow>;
}): Promise<void> {
  const XLSX = await import('xlsx');
  const { schoolName, className, students, rows } = params;
  const cleanClass = formatClassLabel(className);

  const aoa: (string | number)[][] = [
    [`${schoolName || 'ARİF'} — Beceri Alanları ve Yetenekler Tablosu (${cleanClass})`],
    [`Dışa Aktarım Tarihi: ${formatDateTimeTr(new Date().toISOString())}`],
    ['Numarası', 'Adı Soyadı', 'Müzik', 'Resim', 'Spor', 'El Becerisi', 'Görüş'],
  ];

  students.forEach((rawName) => {
    const { no, name } = extractStudentNoAndName(rawName);
    const row = rows[getStudentRowKey(rawName)];
    aoa.push([
      no || '—',
      name || rawName,
      formatSkillCellDisplay(row?.muzik),
      formatSkillCellDisplay(row?.resim),
      formatSkillCellDisplay(row?.spor),
      formatSkillCellDisplay(row?.elBecerisi),
      row?.gorus || '',
    ]);
  });

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [
    { wch: 11 },
    { wch: 26 },
    { wch: 24 },
    { wch: 24 },
    { wch: 24 },
    { wch: 24 },
    { wch: 34 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Beceri ve Yetenekler');
  XLSX.writeFile(wb, `Beceri_Yetenekler_${sanitizeDocKeyPart(cleanClass)}.xlsx`);
}

export async function exportTutumExcel(params: {
  schoolName: string;
  className: string;
  students: string[];
  rows: Record<string, TutumStudentRow>;
  docMeta: { updatedByName: string; updatedByBranch: string; updatedAt: string };
}): Promise<void> {
  const XLSX = await import('xlsx');
  const { schoolName, className, students, rows, docMeta } = params;
  const cleanClass = formatClassLabel(className);

  const aoa: (string | number)[][] = [
    [`${schoolName || 'ARİF'} — Ders İçi Tutum Tablosu (1–5 Rubrik) — ${cleanClass}`],
    [
      `Son Not Girişi Yapan: ${docMeta.updatedByName || '—'} | Branş: ${docMeta.updatedByBranch || '—'} | Güncelleme: ${formatDateTimeTr(docMeta.updatedAt)}`,
    ],
    [
      'Numarası',
      'Adı Soyadı',
      ...TUTUM_CRITERIA.map((c) => c.label),
      'Ortalama',
      'Not Girişi Yapan',
      'Branşı',
      'Son Güncelleme',
    ],
  ];

  students.forEach((rawName) => {
    const { no, name } = extractStudentNoAndName(rawName);
    const row = rows[getStudentRowKey(rawName)];
    const vals: (1 | 2 | 3 | 4 | 5 | '')[] = TUTUM_CRITERIA.map((c) => row?.scores?.[c.id] ?? '');
    const numericVals = vals.filter((v): v is 1 | 2 | 3 | 4 | 5 => typeof v === 'number');
    const avg =
      numericVals.length > 0
        ? Number((numericVals.reduce((a: number, b: number) => a + b, 0) / numericVals.length).toFixed(2))
        : '';

    aoa.push([
      no || '—',
      name || rawName,
      ...vals,
      avg,
      row?.updatedByName || '',
      row?.updatedByBranch || '',
      row?.updatedAt ? formatDateTimeTr(row.updatedAt) : '',
    ]);
  });

  aoa.push([]);
  aoa.push([
    'Not Girişi Yapan Öğretmen:',
    docMeta.updatedByName || '—',
    'Branşı:',
    docMeta.updatedByBranch || '—',
    'Son Güncelleme:',
    formatDateTimeTr(docMeta.updatedAt),
  ]);

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [
    { wch: 11 },
    { wch: 24 },
    ...TUTUM_CRITERIA.map(() => ({ wch: 16 })),
    { wch: 10 },
    { wch: 22 },
    { wch: 18 },
    { wch: 18 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Ders İçi Tutum');
  XLSX.writeFile(wb, `Ders_Ici_Tutum_${sanitizeDocKeyPart(cleanClass)}.xlsx`);
}

export async function exportBelgeIlgiExcel(params: {
  schoolName: string;
  className: string;
  students: string[];
  rows: Record<string, BelgeIlgiStudentRow>;
}): Promise<void> {
  const XLSX = await import('xlsx');
  const { schoolName, className, students, rows } = params;
  const cleanClass = formatClassLabel(className);
  const t1 = computeBelgeStats(students, rows, 'term1');
  const t2 = computeBelgeStats(students, rows, 'term2');

  const aoa: (string | number)[][] = [
    [`${schoolName || 'ARİF'} — Belge ve İlgi Tablosu (${cleanClass})`],
    [`Dışa Aktarım Tarihi: ${formatDateTimeTr(new Date().toISOString())}`],
    ['Numarası', 'Adı Soyadı', '1. Dönem', '2. Dönem', 'İlgi Alanı', '2. İlgi Alanı (Varsa)'],
  ];

  students.forEach((rawName) => {
    const { no, name } = extractStudentNoAndName(rawName);
    const row = rows[getStudentRowKey(rawName)];
    aoa.push([
      no || '—',
      name || rawName,
      row?.term1 || '',
      row?.term2 || '',
      row?.ilgiAlani1 || '',
      row?.ilgiAlani2 || '',
    ]);
  });

  aoa.push([]);
  aoa.push([
    '',
    'Takdir Oranı (%)',
    `%${t1.takdirPct.toFixed(1)} (${t1.takdirCount}/${t1.totalStudents})`,
    `%${t2.takdirPct.toFixed(1)} (${t2.takdirCount}/${t2.totalStudents})`,
    '',
    '',
  ]);
  aoa.push([
    '',
    'Teşekkür Oranı (%)',
    `%${t1.tesekkurPct.toFixed(1)} (${t1.tesekkurCount}/${t1.totalStudents})`,
    `%${t2.tesekkurPct.toFixed(1)} (${t2.tesekkurCount}/${t2.totalStudents})`,
    '',
    '',
  ]);

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [
    { wch: 11 },
    { wch: 26 },
    { wch: 20 },
    { wch: 20 },
    { wch: 26 },
    { wch: 26 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Belge ve İlgi');
  XLSX.writeFile(wb, `Belge_ve_Ilgi_${sanitizeDocKeyPart(cleanClass)}.xlsx`);
}

// ============================================================
// TABLO 5 HELPERS: HIZLI OKUMA + PORTFOLYO KONUŞMA SENKRONİZASYONU
// ============================================================
export async function syncOkumaKonusmaFromModules(params: {
  schoolId: string;
  students: string[];
  existingRows: Record<string, OkumaKonusmaStudentRow>;
  schoolPortfolios?: any[];
  overwriteExisting?: boolean;
  teacherMeta: { name: string; branch: string };
}): Promise<{
  mergedRows: Record<string, OkumaKonusmaStudentRow>;
  syncedCount: number;
  speedCount: number;
  speechCount: number;
}> {
  const {
    schoolId,
    students,
    existingRows,
    schoolPortfolios = [],
    overwriteExisting = false,
    teacherMeta,
  } = params;

  const hizliCache = await fetchSchoolRealHizliOkumaMap(schoolId);
  const nowIso = new Date().toISOString();
  const mergedRows: Record<string, OkumaKonusmaStudentRow> = { ...existingRows };

  let syncedCount = 0;
  let speedCount = 0;
  let speechCount = 0;

  students.forEach((rawName) => {
    const key = getStudentRowKey(rawName);
    const prev: OkumaKonusmaStudentRow = mergedRows[key] || {
      studentName: rawName,
      wpm1Min: '',
      comprehensionPct: '',
      speechDurationSec: '',
      totalWords: '',
      uniqueWords: '',
      sentenceFluency: '',
      meaningIntegrity: '',
    };

    const next: OkumaKonusmaStudentRow = { ...prev, studentName: rawName };
    let changed = false;

    // 1. Hızlı Okuma real speed & comprehension
    const speedMetrics = resolvePortfolioSpeedReadingMetrics(rawName, schoolId, hizliCache);
    if (speedMetrics.hasAnyRealData) {
      const latestWpm = speedMetrics.term2Wpm ?? speedMetrics.term1Wpm;
      const latestComp = speedMetrics.term2Comp ?? speedMetrics.term1Comp;
      let studentSpeedSynced = false;

      if (latestWpm !== null && (overwriteExisting || !String(next.wpm1Min || '').trim())) {
        next.wpm1Min = String(latestWpm);
        changed = true;
        studentSpeedSynced = true;
      }
      if (
        latestComp !== null &&
        (overwriteExisting || !String(next.comprehensionPct || '').trim())
      ) {
        next.comprehensionPct = String(latestComp);
        changed = true;
        studentSpeedSynced = true;
      }
      if (studentSpeedSynced) speedCount += 1;
    }

    // 2. Portfolyo konuşma verileri (Turkish speechSkills)
    const matchedPortfolio = (Array.isArray(schoolPortfolios) ? schoolPortfolios : []).find(
      (p: any) =>
        p &&
        ((p.fullName && isSameStudent(p.fullName, rawName)) ||
          (p.id && isSameStudent(p.id, rawName)))
    );

    if (matchedPortfolio) {
      const sp = extractLangSpeechFromDoc(matchedPortfolio, 'tr');
      const dur = sp.term2Duration || sp.term1Duration || '';
      const tot = sp.term2TotalWords || sp.term1TotalWords || '';
      const uniq = sp.term2UniqueWords || sp.term1UniqueWords || '';
      let studentSpeechSynced = false;

      if (dur && (overwriteExisting || !String(next.speechDurationSec || '').trim())) {
        next.speechDurationSec = dur;
        changed = true;
        studentSpeechSynced = true;
      }
      if (tot && (overwriteExisting || !String(next.totalWords || '').trim())) {
        next.totalWords = tot;
        changed = true;
        studentSpeechSynced = true;
      }
      if (uniq && (overwriteExisting || !String(next.uniqueWords || '').trim())) {
        next.uniqueWords = uniq;
        changed = true;
        studentSpeechSynced = true;
      }
      if (studentSpeechSynced) speechCount += 1;
    }

    if (changed) {
      next.updatedAt = nowIso;
      next.updatedByName = teacherMeta.name;
      next.updatedByBranch = teacherMeta.branch;
      mergedRows[key] = next;
      syncedCount += 1;
    }
  });

  return { mergedRows, syncedCount, speedCount, speechCount };
}

// ============================================================
// TABLO 7 HELPERS: REHBERLİK ANKET SONUÇLARI OTOMATİK ÖZET ÇEKİMİ
// ============================================================
function summarizeGuidanceAnswersForStudent(
  studentName: string,
  guidanceForms: any[]
): Partial<Record<RehberlikAnketFieldKey, string>> {
  const result: Partial<Record<RehberlikAnketFieldKey, string>> = {};
  if (!Array.isArray(guidanceForms) || guidanceForms.length === 0) return result;

  const studentResponses = guidanceForms.filter(
    (r: any) =>
      r &&
      r.role !== 'other' &&
      !String(r.studentId || '').startsWith('public_user_') &&
      isSameStudent(r.studentName || r.fullName || '', studentName)
  );

  if (studentResponses.length === 0) return result;

  const getLatest = (types: string[]) => {
    const matched = studentResponses.filter((r: any) => types.includes(String(r.formType || '')));
    if (matched.length === 0) return null;
    return matched.sort((a: any, b: any) =>
      String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
    )[0];
  };

  // 1. Akademik Benlik (ABKO)
  const abko = getLatest(['abko', 'akademik_benlik']);
  if (abko?.answers && typeof abko.answers === 'object') {
    const vals = Object.values(abko.answers);
    let scoreSum = 0;
    let count = 0;
    vals.forEach((v: any) => {
      const n = Number(v);
      if (!Number.isNaN(n) && n > 0) {
        scoreSum += n;
        count += 1;
      } else if (typeof v === 'string') {
        const low = v.toLocaleLowerCase('tr-TR');
        if (low.includes('her zaman') || low.includes('çok') || low.includes('tam')) {
          scoreSum += 4;
          count += 1;
        } else if (low.includes('sık') || low.includes('genellikle')) {
          scoreSum += 3;
          count += 1;
        } else if (low.includes('bazen') || low.includes('orta')) {
          scoreSum += 2;
          count += 1;
        } else if (low.includes('hiç') || low.includes('az')) {
          scoreSum += 1;
          count += 1;
        }
      }
    });
    if (count > 0) {
      const pct = Math.min(100, Math.round((scoreSum / (count * 4)) * 100));
      const label = pct >= 75 ? 'Yüksek' : pct >= 50 ? 'Orta' : 'Geliştirilmeli';
      result.akademikBenlik = `${label} (%${pct})`;
    } else {
      result.akademikBenlik = 'Tamamlandı';
    }
  }

  // 2. Benlik Tasarımı
  const benlik = getLatest(['benlik_tasarimi']);
  if (benlik?.answers && typeof benlik.answers === 'object') {
    let totalScore = 0;
    let maxScore = 0;
    Object.entries(benlik.answers).forEach(([k, val]) => {
      const idx = parseInt(k.replace('q_', ''), 10);
      if (Number.isNaN(idx)) return;
      let s = 2;
      if (val === 'Tam Benim Gibi') s = 4;
      else if (val === 'Biraz Benim Gibi') s = 3;
      else if (val === 'Kararsızım') s = 2;
      else if (val === 'Hayır') s = 1;
      else if (val === 'Asla') s = 0;
      const adjusted = [0, 1, 2, 8].includes(idx) ? 4 - s : s;
      totalScore += adjusted;
      maxScore += 4;
    });
    if (maxScore > 0) {
      const pct = Math.round((totalScore / maxScore) * 100);
      const level = pct >= 75 ? 'Yüksek' : pct >= 50 ? 'Orta' : 'Desteklenmeli';
      result.benlikTasarim = `${level} (%${pct})`;
    } else {
      result.benlikTasarim = 'Tamamlandı';
    }
  }

  // 3. Burdon Dikkat Testi
  const burdon = getLatest(['burdon_dikkat_testi', 'burdon']);
  if (burdon?.answers && typeof burdon.answers === 'object') {
    let correct = 0;
    let wrong = 0;
    Object.values(burdon.answers).forEach((val: any) => {
      if (typeof val === 'string') {
        const ch = val.toLowerCase();
        if (['a', 'b', 'd', 'g'].includes(ch)) correct += 1;
        else if (ch.trim()) wrong += 1;
      }
    });
    const level =
      correct > 45 && wrong < 4
        ? 'Mükemmel'
        : correct >= 25
        ? 'Orta Düzey'
        : 'Geliştirilmeli';
    result.burdonDikkat = `${level} (${correct}D / ${wrong}Y)`;
  }

  // 4. Çalışma Davranışı + Sınav Kaygısı (sub-scale)
  const calisma = getLatest(['calisma_davranisi', 'verimli_ders_calisma']);
  if (calisma?.answers && typeof calisma.answers === 'object') {
    let timeScore = 0,
      timeTotal = 0;
    let anxManage = 0,
      anxTotal = 0;
    let methodScore = 0,
      methodTotal = 0;
    let envScore = 0,
      envTotal = 0;

    Object.entries(calisma.answers).forEach(([k, val]) => {
      const idx = parseInt(k.replace('q_', ''), 10);
      if (Number.isNaN(idx)) return;
      const isTrue = val === 'Doğru' || val === true || val === 'true' || val === 0 || val === '0' || val === 'Evet';
      if ([7, 19, 20, 21, 23, 32, 45, 49, 73, 76].includes(idx)) {
        timeTotal++;
        if ([20, 22, 31, 45].includes(idx) ? isTrue : !isTrue) timeScore++;
      } else if ([8, 15, 42, 60, 64, 72].includes(idx)) {
        anxTotal++;
        if ([63].includes(idx) ? isTrue : !isTrue) anxManage++;
      } else if ([12, 13, 14, 17, 29, 30, 47, 51, 52, 53, 56, 62, 67, 71].includes(idx)) {
        methodTotal++;
        if (isTrue) methodScore++;
      } else if ([21, 38, 46, 50, 73].includes(idx)) {
        envTotal++;
        if (!isTrue) envScore++;
      }
    });

    const parts: number[] = [];
    if (timeTotal > 0) parts.push(Math.round((timeScore / timeTotal) * 100));
    if (methodTotal > 0) parts.push(Math.round((methodScore / methodTotal) * 100));
    if (envTotal > 0) parts.push(Math.round((envScore / envTotal) * 100));

    if (parts.length > 0) {
      const avg = Math.round(parts.reduce((a, b) => a + b, 0) / parts.length);
      const lvl = avg >= 75 ? 'İyi' : avg >= 50 ? 'Orta' : 'Desteklenmeli';
      result.calismaDavranisi = `${lvl} (%${avg})`;
    } else {
      result.calismaDavranisi = 'Tamamlandı';
    }

    if (anxTotal > 0) {
      const managePct = Math.round((anxManage / anxTotal) * 100);
      const anxietyLevel =
        managePct >= 75 ? 'Düşük Kaygı' : managePct >= 45 ? 'Orta Kaygı' : 'Yüksek Kaygı';
      result.sinavKaygisi = `${anxietyLevel} (Yönetim %${managePct})`;
    }
  }

  // Dedicated Sınav Kaygısı form if exists
  const kaygiForm = getLatest(['sinav_kaygisi', 'sinav_kaygisi_olcegi']);
  if (kaygiForm?.answers && typeof kaygiForm.answers === 'object') {
    const vals = Object.values(kaygiForm.answers);
    const yesCount = vals.filter(
      (v) => v === 'Doğru' || v === 'Evet' || v === true || v === 'true'
    ).length;
    if (vals.length > 0) {
      const pct = Math.round((yesCount / vals.length) * 100);
      const lvl = pct >= 60 ? 'Yüksek' : pct >= 35 ? 'Orta' : 'Düşük';
      result.sinavKaygisi = `${lvl} (%${pct})`;
    }
  }

  // 5. Çoklu Zekâ
  const zeka = getLatest(['coklu_zeka']);
  if (zeka?.answers && typeof zeka.answers === 'object') {
    let verbal = 0,
      logical = 0,
      visual = 0,
      musical = 0,
      physical = 0,
      naturalist = 0,
      social = 0,
      self = 0;
    Object.entries(zeka.answers).forEach(([k, val]) => {
      const idx = parseInt(k.replace('q_', ''), 10);
      if (Number.isNaN(idx)) return;
      const sc = parseInt(String(val), 10) || 0;
      if (idx <= 9) verbal += sc;
      else if (idx <= 19) logical += sc;
      else if (idx <= 29) visual += sc;
      else if (idx <= 39) musical += sc;
      else if (idx <= 56) physical += sc;
      else if (idx <= 66) naturalist += sc;
      else if (idx <= 76) social += sc;
      else if (idx <= 86) self += sc;
    });
    const ranked = [
      { name: 'Sözel', score: verbal },
      { name: 'Mantıksal', score: logical },
      { name: 'Görsel', score: visual },
      { name: 'Müziksel', score: musical },
      { name: 'Kinestetik', score: physical },
      { name: 'Doğacı', score: naturalist },
      { name: 'Sosyal', score: social },
      { name: 'İçsel', score: self },
    ].sort((a, b) => b.score - a.score);
    if (ranked[0].score > 0) {
      result.cokluZeka =
        ranked[1].score > 0
          ? `${ranked[0].name}, ${ranked[1].name}`
          : ranked[0].name;
    }
  }

  // 6. Öğrenme Stilleri
  const stil = getLatest(['ogrenme_stilleri']);
  if (stil?.answers && typeof stil.answers === 'object') {
    let v = 0,
      a = 0,
      k = 0;
    Object.entries(stil.answers).forEach(([key, val]) => {
      const isTrue =
        val === true ||
        val === 'true' ||
        val === 'Doğru' ||
        val === 1 ||
        val === '1' ||
        val === 'Evet';
      if (!isTrue) return;
      if (key.startsWith('v_')) v++;
      else if (key.startsWith('a_')) a++;
      else if (key.startsWith('k_')) k++;
      else if (key.startsWith('q_')) {
        const idx = parseInt(key.replace('q_', ''), 10);
        if (!Number.isNaN(idx)) {
          if (idx < 20) v++;
          else if (idx < 40) a++;
          else k++;
        }
      }
    });
    const tot = v + a + k;
    if (tot > 0) {
      const ranked = [
        { name: 'Görsel', pct: Math.round((v / tot) * 100) },
        { name: 'İşitsel', pct: Math.round((a / tot) * 100) },
        { name: 'Kinestetik', pct: Math.round((k / tot) * 100) },
      ].sort((x, y) => y.pct - x.pct);
      result.ogrenmeStili = `${ranked[0].name} (%${ranked[0].pct})`;
    }
  }

  return result;
}

export function syncRehberlikFromGuidanceForms(params: {
  students: string[];
  existingRows: Record<string, RehberlikAnketStudentRow>;
  guidanceForms: any[];
  overwriteExisting?: boolean;
  teacherMeta: { name: string; branch: string };
}): {
  mergedRows: Record<string, RehberlikAnketStudentRow>;
  syncedStudents: number;
  syncedCells: number;
} {
  const {
    students,
    existingRows,
    guidanceForms,
    overwriteExisting = false,
    teacherMeta,
  } = params;

  const nowIso = new Date().toISOString();
  const mergedRows: Record<string, RehberlikAnketStudentRow> = { ...existingRows };
  let syncedStudents = 0;
  let syncedCells = 0;

  students.forEach((rawName) => {
    const extracted = summarizeGuidanceAnswersForStudent(rawName, guidanceForms);
    const extractedEntries = Object.entries(extracted).filter(
      ([, v]) => typeof v === 'string' && v.trim().length > 0
    ) as [RehberlikAnketFieldKey, string][];

    if (extractedEntries.length === 0) return;

    const key = getStudentRowKey(rawName);
    const prev: RehberlikAnketStudentRow = mergedRows[key] || {
      studentName: rawName,
      akademikBenlik: '',
      benlikTasarim: '',
      burdonDikkat: '',
      calismaDavranisi: '',
      cokluZeka: '',
      ogrenmeStili: '',
      sinavKaygisi: '',
    };

    const next: RehberlikAnketStudentRow = { ...prev, studentName: rawName };
    let studentChanged = false;

    extractedEntries.forEach(([fieldKey, val]) => {
      if (overwriteExisting || !String(next[fieldKey] || '').trim()) {
        next[fieldKey] = val;
        studentChanged = true;
        syncedCells += 1;
      }
    });

    if (studentChanged) {
      next.updatedAt = nowIso;
      next.updatedByName = teacherMeta.name;
      next.updatedByBranch = teacherMeta.branch;
      mergedRows[key] = next;
      syncedStudents += 1;
    }
  });

  return { mergedRows, syncedStudents, syncedCells };
}

// ============================================================
// TABLO 8 HELPERS: HAFTALIK OKUMA TAKİP ÇİZELGESİ
// ============================================================
export function formatTrDotDate(date: Date): string {
  return `${date.getDate()}.${date.getMonth() + 1}.${date.getFullYear()}`;
}

export function isoToTrDotDate(iso: string): string {
  const parts = String(iso || '').split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return iso;
  return `${parts[2]}.${parts[1]}.${parts[0]}`;
}

export function parseTrDotDate(label: string): Date | null {
  const m = String(label || '').trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (!m) return null;
  const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  return Number.isNaN(d.getTime()) ? null : d;
}

export function getDefaultReadingWeeks(): string[] {
  const now = new Date();
  // Find most recent Friday (day 5)
  const day = now.getDay();
  const diffToFriday = (5 - day + 7) % 7;
  const upcomingFriday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + (diffToFriday === 0 ? 0 : diffToFriday - 7)
  );
  const weeks: string[] = [];
  for (let i = 3; i >= 0; i--) {
    const d = new Date(
      upcomingFriday.getFullYear(),
      upcomingFriday.getMonth(),
      upcomingFriday.getDate() - i * 7
    );
    weeks.push(formatTrDotDate(d));
  }
  return weeks;
}

export function getNextReadingWeekLabel(existingWeeks: string[]): string {
  if (existingWeeks.length === 0) {
    return formatTrDotDate(new Date());
  }
  const last = existingWeeks[existingWeeks.length - 1];
  const parsed = parseTrDotDate(last);
  if (parsed) {
    parsed.setDate(parsed.getDate() + 7);
    return formatTrDotDate(parsed);
  }
  return formatTrDotDate(new Date());
}

export interface ParsedReadingCell {
  raw: string;
  isEmpty: boolean;
  isAbsentG: boolean;
  pages: number | null;
  isBelowTarget: boolean;
  isOnTarget: boolean;
}

export function parseReadingCellValue(
  rawVal: string | undefined,
  targetPages: number
): ParsedReadingCell {
  const raw = String(rawVal ?? '').trim();
  if (!raw) {
    return {
      raw: '',
      isEmpty: true,
      isAbsentG: false,
      pages: null,
      isBelowTarget: false,
      isOnTarget: false,
    };
  }
  if (/^[gG]$/.test(raw)) {
    return {
      raw: 'G',
      isEmpty: false,
      isAbsentG: true,
      pages: null,
      isBelowTarget: true,
      isOnTarget: false,
    };
  }
  const num = Number(raw.replace(',', '.'));
  if (!Number.isNaN(num) && num >= 0) {
    const pages = Math.round(num);
    const isBelowTarget = targetPages > 0 && pages < targetPages;
    return {
      raw: String(pages),
      isEmpty: false,
      isAbsentG: false,
      pages,
      isBelowTarget,
      isOnTarget: !isBelowTarget,
    };
  }
  return {
    raw,
    isEmpty: false,
    isAbsentG: false,
    pages: null,
    isBelowTarget: false,
    isOnTarget: false,
  };
}

export interface HaftalikOkumaStats {
  weekAverages: Record<string, { avg: number | null; count: number; gCount: number; belowCount: number }>;
  classOverallAverage: number | null;
  totalPagesClass: number;
  totalNumericEntries: number;
  totalGCount: number;
  totalBelowTargetCount: number;
}

export function computeHaftalikOkumaStats(
  students: string[],
  weeks: string[],
  rows: Record<string, HaftalikOkumaStudentRow>,
  targetPages: number
): HaftalikOkumaStats {
  const weekAverages: HaftalikOkumaStats['weekAverages'] = {};
  let totalPagesClass = 0;
  let totalNumericEntries = 0;
  let totalGCount = 0;
  let totalBelowTargetCount = 0;

  weeks.forEach((wk) => {
    let sum = 0;
    let count = 0;
    let gCount = 0;
    let belowCount = 0;

    students.forEach((rawName) => {
      const row = rows[getStudentRowKey(rawName)];
      const parsed = parseReadingCellValue(row?.entries?.[wk], targetPages);
      if (parsed.isAbsentG) {
        gCount += 1;
        totalGCount += 1;
      } else if (parsed.pages !== null) {
        sum += parsed.pages;
        count += 1;
        totalPagesClass += parsed.pages;
        totalNumericEntries += 1;
        if (parsed.isBelowTarget) {
          belowCount += 1;
          totalBelowTargetCount += 1;
        }
      }
    });

    weekAverages[wk] = {
      avg: count > 0 ? Math.round((sum / count) * 10) / 10 : null,
      count,
      gCount,
      belowCount,
    };
  });

  const classOverallAverage =
    totalNumericEntries > 0
      ? Math.round((totalPagesClass / totalNumericEntries) * 10) / 10
      : null;

  return {
    weekAverages,
    classOverallAverage,
    totalPagesClass,
    totalNumericEntries,
    totalGCount,
    totalBelowTargetCount,
  };
}

export async function fetchStudentHaftalikOkumaDoc(
  schoolId: string,
  className: string,
  classesMap?: Record<string, string[]>
): Promise<HaftalikOkumaDoc | null> {
  if (!className) return null;

  // Resolve canonical class key matching school's `classes` map
  const normTarget = String(className).replace(/[\s_/-]+/g, '').toLocaleLowerCase('tr-TR');
  const candidateKeys = new Set<string>([className]);
  if (classesMap && typeof classesMap === 'object') {
    Object.keys(classesMap).forEach((k) => {
      if (String(k).replace(/[\s_/-]+/g, '').toLocaleLowerCase('tr-TR') === normTarget) {
        candidateKeys.add(k);
      }
    });
  }
  const cleanLabel = formatClassLabel(className);
  if (cleanLabel) candidateKeys.add(cleanLabel);

  const colName = getVeriGirisCollectionName(schoolId);

  for (const key of Array.from(candidateKeys)) {
    const docId = getVeriGirisDocId('haftalik_okuma', key);
    try {
      const snap = await getDoc(doc(db, colName, docId));
      if (snap.exists()) {
        const data = snap.data() as HaftalikOkumaDoc;
        saveLocalVeriGirisDoc(schoolId, docId, data);
        return data;
      }
    } catch {
      const local = loadLocalVeriGirisDoc<HaftalikOkumaDoc>(schoolId, docId);
      if (local) return local;
    }
  }

  for (const key of Array.from(candidateKeys)) {
    const docId = getVeriGirisDocId('haftalik_okuma', key);
    const local = loadLocalVeriGirisDoc<HaftalikOkumaDoc>(schoolId, docId);
    if (local) return local;
  }

  return null;
}

// ============================================================
// EXCEL EXPORTS FOR TABLES 5–8
// ============================================================
export async function exportOkumaKonusmaExcel(params: {
  schoolName: string;
  className: string;
  measurementDate: string;
  students: string[];
  rows: Record<string, OkumaKonusmaStudentRow>;
}): Promise<void> {
  const XLSX = await import('xlsx');
  const { schoolName, className, measurementDate, students, rows } = params;
  const cleanClass = formatClassLabel(className);

  const aoa: (string | number)[][] = [
    [`${schoolName || 'ARİF'} — Okuma Hızı ve Konuşma Analiz Tablosu (${cleanClass})`],
    [`Ölçüm Tarihi: ${measurementDate || '—'} | Dışa Aktarım: ${formatDateTimeTr(new Date().toISOString())}`],
    [
      'Numarası',
      'Adı Soyadı',
      '1 Dakikadaki Hız',
      'Anlama (%)',
      'Konuşma Süresi (sn)',
      'Toplam Kelime',
      'Farklı Kelime',
      'Cümle Düzgünlük',
      'Anlam Bütünlük',
    ],
  ];

  students.forEach((rawName) => {
    const { no, name } = extractStudentNoAndName(rawName);
    const row = rows[getStudentRowKey(rawName)];
    aoa.push([
      no || '—',
      name || rawName,
      row?.wpm1Min || '',
      row?.comprehensionPct || '',
      row?.speechDurationSec || '',
      row?.totalWords || '',
      row?.uniqueWords || '',
      row?.sentenceFluency || '',
      row?.meaningIntegrity || '',
    ]);
  });

  aoa.push([]);
  aoa.push(['Ölçüm Tarihi:', measurementDate || '—']);

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [
    { wch: 11 },
    { wch: 24 },
    { wch: 16 },
    { wch: 13 },
    { wch: 18 },
    { wch: 15 },
    { wch: 15 },
    { wch: 18 },
    { wch: 18 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Okuma ve Konuşma');
  XLSX.writeFile(wb, `Okuma_Konusma_Analiz_${sanitizeDocKeyPart(cleanClass)}.xlsx`);
}

export async function exportOgretmenGorusleriExcel(params: {
  schoolName: string;
  className: string;
  students: string[];
  rows: Record<string, OgretmenGorusStudentRow>;
}): Promise<void> {
  const XLSX = await import('xlsx');
  const { schoolName, className, students, rows } = params;
  const cleanClass = formatClassLabel(className);

  const aoa: (string | number)[][] = [
    [`${schoolName || 'ARİF'} — Öğretmen Görüşleri Tablosu (${cleanClass})`],
    [`Dışa Aktarım Tarihi: ${formatDateTimeTr(new Date().toISOString())}`],
    [
      'Numarası',
      'Adı Soyadı',
      'İlgi Alanı',
      'Başarılı Ders',
      'Sınıf Katılım Düzeyi',
      'Sosyal Gelişim',
      'Öğrenme Stili',
      'Gelişebilir Alanı',
      'Öğrenciye Özgü Güçlük',
      'Önerilen Etkinlik, Kulüp veya Ek Çalışma',
      'Eğitim-Öğretim Sürecini Artırmak İçin Önerilen Yöntem',
    ],
  ];

  students.forEach((rawName) => {
    const { no, name } = extractStudentNoAndName(rawName);
    const row = rows[getStudentRowKey(rawName)];
    aoa.push([
      no || '—',
      name || rawName,
      row?.ilgiAlani || '',
      row?.basariliDers || '',
      row?.sinifKatilim || '',
      row?.sosyalGelisim || '',
      row?.ogrenmeStili || '',
      row?.gelisebilirAlani || '',
      row?.ozguGucluk || '',
      row?.onerilenEtkinlik || '',
      row?.onerilenYontem || '',
    ]);
  });

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [
    { wch: 10 },
    { wch: 24 },
    { wch: 20 },
    { wch: 18 },
    { wch: 18 },
    { wch: 22 },
    { wch: 18 },
    { wch: 22 },
    { wch: 24 },
    { wch: 28 },
    { wch: 30 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Öğretmen Görüşleri');
  XLSX.writeFile(wb, `Ogretmen_Gorusleri_${sanitizeDocKeyPart(cleanClass)}.xlsx`);
}

export async function exportRehberlikAnketExcel(params: {
  schoolName: string;
  className: string;
  students: string[];
  rows: Record<string, RehberlikAnketStudentRow>;
}): Promise<void> {
  const XLSX = await import('xlsx');
  const { schoolName, className, students, rows } = params;
  const cleanClass = formatClassLabel(className);

  const aoa: (string | number)[][] = [
    [`${schoolName || 'ARİF'} — Rehberlik Anket Sonuçları Sınıf Liste Tablosu (${cleanClass})`],
    [`Dışa Aktarım Tarihi: ${formatDateTimeTr(new Date().toISOString())}`],
    ['Numarası', 'Adı Soyadı', ...REHBERLIK_ANKET_COLUMNS.map((c) => c.label)],
  ];

  students.forEach((rawName) => {
    const { no, name } = extractStudentNoAndName(rawName);
    const row = rows[getStudentRowKey(rawName)];
    aoa.push([
      no || '—',
      name || rawName,
      ...REHBERLIK_ANKET_COLUMNS.map((c) => row?.[c.key] || ''),
    ]);
  });

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [
    { wch: 11 },
    { wch: 24 },
    ...REHBERLIK_ANKET_COLUMNS.map(() => ({ wch: 22 })),
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Rehberlik Anket');
  XLSX.writeFile(wb, `Rehberlik_Anket_Sonuclari_${sanitizeDocKeyPart(cleanClass)}.xlsx`);
}

export async function exportHaftalikOkumaExcel(params: {
  schoolName: string;
  className: string;
  weeklyTargetPages: number;
  weeks: string[];
  students: string[];
  rows: Record<string, HaftalikOkumaStudentRow>;
}): Promise<void> {
  const XLSX = await import('xlsx');
  const { schoolName, className, weeklyTargetPages, weeks, students, rows } = params;
  const cleanClass = formatClassLabel(className);
  const stats = computeHaftalikOkumaStats(students, weeks, rows, weeklyTargetPages);

  const aoa: (string | number)[][] = [
    [`${schoolName || 'ARİF'} — Haftalık Okuma Takip Çizelgesi (${cleanClass})`],
    [
      `Haftalık Hedef: ${weeklyTargetPages} sayfa | Sınıf Genel Okuma Ortalaması: ${
        stats.classOverallAverage !== null ? `${stats.classOverallAverage} sayfa` : '—'
      }`,
    ],
    ['Numarası', 'Adı Soyadı', ...weeks, 'Toplam Sayfa', 'Öğrenci Ort.'],
  ];

  students.forEach((rawName) => {
    const { no, name } = extractStudentNoAndName(rawName);
    const row = rows[getStudentRowKey(rawName)];
    let sum = 0;
    let cnt = 0;
    const wkCells = weeks.map((wk) => {
      const parsed = parseReadingCellValue(row?.entries?.[wk], weeklyTargetPages);
      if (parsed.isAbsentG) return 'G';
      if (parsed.pages !== null) {
        sum += parsed.pages;
        cnt += 1;
        return parsed.pages;
      }
      return '';
    });
    const avg = cnt > 0 ? Math.round((sum / cnt) * 10) / 10 : '';
    aoa.push([no || '—', name || rawName, ...wkCells, cnt > 0 ? sum : '', avg]);
  });

  aoa.push([]);
  aoa.push([
    '',
    'Sınıf Haftalık / Genel Ortalama',
    ...weeks.map((wk) => stats.weekAverages[wk]?.avg ?? ''),
    stats.totalPagesClass,
    stats.classOverallAverage ?? '',
  ]);

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [
    { wch: 11 },
    { wch: 24 },
    ...weeks.map(() => ({ wch: 13 })),
    { wch: 14 },
    { wch: 14 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Haftalık Okuma');
  XLSX.writeFile(wb, `Haftalik_Okuma_Takip_${sanitizeDocKeyPart(cleanClass)}.xlsx`);
}

