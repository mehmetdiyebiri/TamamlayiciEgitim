import { collection, deleteDoc, doc, limit, onSnapshot, query, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { trackFirestoreDelete } from './firebaseUsageTracker';
import {
  CourseInviteAlertInfo,
  EzberKardesligiCallNote,
  EzberKardesligiStatus,
  FiveYearSlotKey,
  FiveYearSlotStatus,
  FiveYearTrackingMap,
  HafizGraduateRecord,
  HafizPairingRecord,
} from '../types/rahleHafizTakip';

const LOCAL_STORAGE_PREFIX = 'rahle_hafiz_takip_';
const PAIRINGS_LOCAL_STORAGE_PREFIX = 'rahle_hafiz_eslestirme_';
export const FIVE_YEAR_KEYS: FiveYearSlotKey[] = ['1', '2', '3', '4', '5'];

export const EDUCATION_STATUS_OPTIONS: string[] = [
  'İmam Hatip Lisesi (İHL)',
  'İlahiyat Fakültesi',
  'Üniversite (Diğer Bölüm)',
  'Lise (Diğer)',
  "Kur'an Kursu / Aşere-Takrib",
  'Hafızlık Tekrar / İhtisas',
  'Çalışıyor / Mezun',
  'Diğer',
];

export const FIVE_YEAR_STATUS_META: Record<
  FiveYearSlotStatus,
  { label: string; shortLabel: string; badgeClass: string; dotClass: string }
> = {
  bekliyor: {
    label: 'Henüz Girilmedi',
    shortLabel: 'Bekliyor',
    badgeClass: 'bg-slate-50 text-slate-500 border-slate-200',
    dotClass: 'bg-slate-300',
  },
  hafizligi_koruyor: {
    label: 'Hafızlığını Koruyor',
    shortLabel: 'Koruyor',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dotClass: 'bg-emerald-500',
  },
  tekrar_gerekiyor: {
    label: 'Tekrar Gerekiyor',
    shortLabel: 'Tekrar',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    dotClass: 'bg-amber-500',
  },
  kursa_davet_edildi: {
    label: 'Kursa Davet Edildi',
    shortLabel: 'Davet Edildi',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    dotClass: 'bg-rose-500',
  },
  iletisim_kurulamadi: {
    label: 'İletişim Kurulamadı',
    shortLabel: 'Ulaşılamadı',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-300',
    dotClass: 'bg-slate-500',
  },
};

export function createEmptyFiveYearTracking(): FiveYearTrackingMap {
  return {
    '1': { status: 'bekliyor' },
    '2': { status: 'bekliyor' },
    '3': { status: 'bekliyor' },
    '4': { status: 'bekliyor' },
    '5': { status: 'bekliyor' },
  };
}

export function normalizeFiveYearTracking(
  raw?: Partial<FiveYearTrackingMap> | null
): FiveYearTrackingMap {
  const base = createEmptyFiveYearTracking();
  if (!raw || typeof raw !== 'object') return base;
  FIVE_YEAR_KEYS.forEach((k) => {
    const slot = raw[k];
    if (slot && typeof slot === 'object') {
      base[k] = {
        status: (slot.status as FiveYearSlotStatus) || 'bekliyor',
        ...(slot.updatedAt ? { updatedAt: String(slot.updatedAt) } : {}),
        ...(slot.note ? { note: String(slot.note) } : {}),
      };
    }
  });
  return base;
}

export function getRahleHafizTakipCollectionName(schoolId: string): string {
  const safe = schoolId || 'default';
  return safe === 'default' ? 'rahle_hafiz_takip' : `rahle_hafiz_takip_${safe}`;
}

function stripUndefinedDeep<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

function parseLocalDateOnly(dateStr: string): Date | null {
  if (!dateStr) return null;
  const match = String(dateStr).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!year || month < 1 || month > 12 || day < 1 || day > 31) return null;
  return new Date(year, month - 1, day, 0, 0, 0, 0);
}

/**
 * Evaluates the automatic "Kursa Davet Et" warning rule:
 * Triggered when `hafizlikRelevance === 'ilgili_degil'` AND at least 365 days
 * have elapsed since `departureDate`.
 */
export function evaluateCourseInviteAlert(
  record: Pick<HafizGraduateRecord, 'departureDate' | 'hafizlikRelevance'>,
  referenceDate: Date = new Date(),
  options?: { inviteAlertDays?: number; totalTrackingYears?: number }
): CourseInviteAlertInfo {
  const inviteDaysThreshold = Math.max(30, Math.round(options?.inviteAlertDays ?? 365));
  const totalYearsThreshold = Math.max(1, Math.round(options?.totalTrackingYears ?? 5));
  const depDate = parseLocalDateOnly(record.departureDate);
  if (!depDate) {
    return {
      shouldInvite: false,
      daysSinceDeparture: 0,
      yearsElapsed: 0,
      monthsElapsed: 0,
      currentTrackingYear: 1,
      elapsedLabel: 'Tarih girilmedi',
    };
  }

  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    0,
    0,
    0,
    0
  );
  const diffMs = today.getTime() - depDate.getTime();
  const daysSinceDeparture = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
  const yearsElapsed = Math.floor(daysSinceDeparture / 365);
  const remainingDaysAfterYears = daysSinceDeparture % 365;
  const monthsElapsed = Math.floor(remainingDaysAfterYears / 30);

  let elapsedLabel = '';
  if (daysSinceDeparture === 0) {
    elapsedLabel = 'Bugün ayrıldı';
  } else if (yearsElapsed >= 1) {
    elapsedLabel =
      monthsElapsed > 0
        ? `${yearsElapsed} yıl ${monthsElapsed} ay geçti`
        : `${yearsElapsed} yıl geçti`;
  } else if (monthsElapsed >= 1) {
    elapsedLabel = `${monthsElapsed} ay geçti`;
  } else {
    elapsedLabel = `${daysSinceDeparture} gün geçti`;
  }

  const currentTrackingYear = (
    daysSinceDeparture >= 365 * totalYearsThreshold
      ? 6
      : Math.min(5, Math.floor(daysSinceDeparture / 365) + 1)
  ) as 1 | 2 | 3 | 4 | 5 | 6;

  const shouldInvite =
    record.hafizlikRelevance === 'ilgili_degil' && daysSinceDeparture >= inviteDaysThreshold;

  return {
    shouldInvite,
    daysSinceDeparture,
    yearsElapsed,
    monthsElapsed,
    currentTrackingYear,
    elapsedLabel,
  };
}

export function subscribeSchoolHafizGraduates(
  schoolId: string,
  callback: (records: HafizGraduateRecord[]) => void
): () => void {
  const safeSchool = schoolId || 'default';
  try {
    const raw = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}${safeSchool}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) callback(parsed);
    }
  } catch {
    // ignore storage errors
  }

  const qRef = query(collection(db, getRahleHafizTakipCollectionName(safeSchool)), limit(500));
  return onSnapshot(
    qRef,
    (snap) => {
      const list: HafizGraduateRecord[] = [];
      snap.forEach((d) => {
        const data = d.data() as Partial<HafizGraduateRecord>;
        if (!data || !data.studentName) return;
        list.push({
          id: d.id,
          studentName: String(data.studentName).trim(),
          departureDate: String(data.departureDate || ''),
          educationStatus: String(data.educationStatus || ''),
          institutionName: data.institutionName ? String(data.institutionName) : '',
          hafizlikRelevance: data.hafizlikRelevance === 'ilgili_degil' ? 'ilgili_degil' : 'ilgili',
          phoneNumber: String(data.phoneNumber || ''),
          yearlyTracking: normalizeFiveYearTracking(data.yearlyTracking),
          interviewDone: Boolean(data.interviewDone),
          interviewDate: data.interviewDate ? String(data.interviewDate) : '',
          interviewNote: data.interviewNote ? String(data.interviewNote) : '',
          createdBy: String(data.createdBy || 'Hoca'),
          createdAt: String(data.createdAt || ''),
          updatedAt: String(data.updatedAt || ''),
        });
      });

      list.sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
      try {
        localStorage.setItem(`${LOCAL_STORAGE_PREFIX}${safeSchool}`, JSON.stringify(list));
      } catch {
        // ignore storage quota
      }
      callback(list);
    },
    (err) => {
      console.error('[RahleHafizTakip] Firestore listener error:', err);
    }
  );
}

export async function saveHafizGraduateRecord(
  schoolId: string,
  record: HafizGraduateRecord
): Promise<void> {
  const safeSchool = schoolId || 'default';
  const clean = stripUndefinedDeep({
    ...record,
    studentName: record.studentName.trim().slice(0, 120),
    educationStatus: record.educationStatus.trim().slice(0, 120),
    institutionName: (record.institutionName || '').trim().slice(0, 160),
    phoneNumber: record.phoneNumber.trim().slice(0, 40),
    interviewNote: (record.interviewNote || '').trim().slice(0, 1000),
    yearlyTracking: normalizeFiveYearTracking(record.yearlyTracking),
    updatedAt: new Date().toISOString(),
  });
  await setDoc(doc(db, getRahleHafizTakipCollectionName(safeSchool), clean.id), clean);
}

export async function deleteHafizGraduateRecord(
  schoolId: string,
  recordId: string
): Promise<void> {
  const safeSchool = schoolId || 'default';
  await deleteDoc(doc(db, getRahleHafizTakipCollectionName(safeSchool), recordId));
  trackFirestoreDelete(1);
}

// ============================================================================
// MEZUN HAFIZ EŞLEŞTİR (EZBER KARDEŞLİĞİ) — FIRESTORE SERVICE & HELPERS
// ============================================================================

export const EZBER_KARDESLIGI_STATUS_ORDER: EzberKardesligiStatus[] = [
  'olustu',
  'takip_ediliyor',
  'iletisim_yok',
  'olusturulamadi',
];

export const EZBER_KARDESLIGI_STATUS_META: Record<
  EzberKardesligiStatus,
  {
    label: string;
    shortLabel: string;
    description: string;
    badgeClass: string;
    activeButtonClass: string;
    idleButtonClass: string;
    cardBorderClass: string;
    dotClass: string;
  }
> = {
  olustu: {
    label: 'Ezber Kardeşliği Oluştu',
    shortLabel: 'Oluştu',
    description: 'İki mezun hafız birbirine düzenli ezber okuyup dinlemeye başladı.',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    activeButtonClass: 'bg-emerald-600 border-emerald-600 text-white shadow-xs',
    idleButtonClass: 'bg-white border-slate-200 text-slate-600 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-800',
    cardBorderClass: 'border-emerald-200 ring-1 ring-emerald-100',
    dotClass: 'bg-emerald-500',
  },
  takip_ediliyor: {
    label: 'Takip Ediliyor',
    shortLabel: 'Takip Ediliyor',
    description: 'Onay verilene kadar teşvik ve iletişim süreci devam ediyor.',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    activeButtonClass: 'bg-sky-600 border-sky-600 text-white shadow-xs',
    idleButtonClass: 'bg-white border-slate-200 text-slate-600 hover:bg-sky-50 hover:border-sky-300 hover:text-sky-800',
    cardBorderClass: 'border-sky-200/90',
    dotClass: 'bg-sky-500',
  },
  iletisim_yok: {
    label: 'İletişim Yok',
    shortLabel: 'İletişim Yok',
    description: 'Taraflardan birine veya ikisine henüz ulaşılamadı.',
    badgeClass: 'bg-orange-50 text-orange-800 border-orange-200',
    activeButtonClass: 'bg-orange-500 border-orange-500 text-white shadow-xs',
    idleButtonClass: 'bg-white border-slate-200 text-slate-600 hover:bg-orange-50 hover:border-orange-300 hover:text-orange-800',
    cardBorderClass: 'border-orange-200/90',
    dotClass: 'bg-orange-500',
  },
  olusturulamadi: {
    label: 'Süreç Oluşturulamadı',
    shortLabel: 'Oluşturulamadı',
    description: 'Zaman uyumsuzluğu veya başka sebeple eşleşme gerçekleşemedi.',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    activeButtonClass: 'bg-rose-600 border-rose-600 text-white shadow-xs',
    idleButtonClass: 'bg-white border-slate-200 text-slate-600 hover:bg-rose-50 hover:border-rose-300 hover:text-rose-800',
    cardBorderClass: 'border-rose-200/90',
    dotClass: 'bg-rose-500',
  },
};

export function normalizeEzberKardesligiStatus(raw: unknown): EzberKardesligiStatus {
  if (
    raw === 'olustu' ||
    raw === 'takip_ediliyor' ||
    raw === 'iletisim_yok' ||
    raw === 'olusturulamadi'
  ) {
    return raw;
  }
  return 'takip_ediliyor';
}

export function normalizePairingCallNotes(raw: unknown): EzberKardesligiCallNote[] {
  if (!Array.isArray(raw)) return [];
  const valid: EzberKardesligiCallNote[] = [];
  raw.forEach((item: any, idx) => {
    if (!item || typeof item !== 'object') return;
    const noteText = String(item.note || '').trim();
    if (!noteText) return;
    valid.push({
      id: String(item.id || `note-${idx}-${Date.now()}`),
      date: String(item.date || '').slice(0, 20),
      note: noteText.slice(0, 600),
      author: String(item.author || 'Hoca').trim().slice(0, 100),
      ...(item.statusAfter ? { statusAfter: normalizeEzberKardesligiStatus(item.statusAfter) } : {}),
      createdAt: String(item.createdAt || ''),
    });
  });
  return valid
    .sort((a, b) =>
      String(b.date || b.createdAt || '').localeCompare(String(a.date || a.createdAt || ''))
    )
    .slice(0, 60);
}

export function buildUpdatedPairingWithCallNote(
  record: HafizPairingRecord,
  input: {
    date: string;
    note: string;
    author: string;
    nextStatus?: EzberKardesligiStatus;
    nowIso?: string;
  }
): HafizPairingRecord {
  const nowIso = input.nowIso || new Date().toISOString();
  const cleanNote = String(input.note || '').trim().slice(0, 600);
  const nextStatus = input.nextStatus ? normalizeEzberKardesligiStatus(input.nextStatus) : record.status;
  const newEntry: EzberKardesligiCallNote = {
    id: `call-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    date: String(input.date || nowIso.slice(0, 10)).slice(0, 20),
    note: cleanNote,
    author: String(input.author || 'Hoca').trim().slice(0, 100) || 'Hoca',
    statusAfter: nextStatus,
    createdAt: nowIso,
  };
  const nextNotes = cleanNote
    ? normalizePairingCallNotes([newEntry, ...(record.callNotes || [])])
    : normalizePairingCallNotes(record.callNotes || []);

  return {
    ...record,
    status: nextStatus,
    callNotes: nextNotes,
    updatedAt: nowIso,
  };
}

export function getRahleHafizPairingsCollectionName(schoolId: string): string {
  const safe = schoolId || 'default';
  return safe === 'default' ? 'rahle_hafiz_eslestirme' : `rahle_hafiz_eslestirme_${safe}`;
}

export function subscribeSchoolHafizPairings(
  schoolId: string,
  callback: (records: HafizPairingRecord[]) => void
): () => void {
  const safeSchool = schoolId || 'default';
  try {
    const raw = localStorage.getItem(`${PAIRINGS_LOCAL_STORAGE_PREFIX}${safeSchool}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) callback(parsed);
    }
  } catch {
    // ignore storage errors
  }

  const qRef = query(collection(db, getRahleHafizPairingsCollectionName(safeSchool)), limit(500));
  return onSnapshot(
    qRef,
    (snap) => {
      const list: HafizPairingRecord[] = [];
      snap.forEach((d) => {
        const data = d.data() as Partial<HafizPairingRecord>;
        if (!data || !data.hafiz1Name || !data.hafiz2Name) return;
        list.push({
          id: d.id,
          ...(data.hafiz1Id ? { hafiz1Id: String(data.hafiz1Id) } : {}),
          hafiz1Name: String(data.hafiz1Name).trim(),
          ...(data.hafiz1Phone ? { hafiz1Phone: String(data.hafiz1Phone).trim() } : {}),
          ...(data.hafiz2Id ? { hafiz2Id: String(data.hafiz2Id) } : {}),
          hafiz2Name: String(data.hafiz2Name).trim(),
          ...(data.hafiz2Phone ? { hafiz2Phone: String(data.hafiz2Phone).trim() } : {}),
          pairedDate: String(data.pairedDate || ''),
          responsibleTeacher: String(data.responsibleTeacher || 'Hoca').trim(),
          status: normalizeEzberKardesligiStatus(data.status),
          initialNote: data.initialNote ? String(data.initialNote) : '',
          callNotes: normalizePairingCallNotes(data.callNotes),
          createdBy: String(data.createdBy || 'Hoca'),
          createdAt: String(data.createdAt || ''),
          updatedAt: String(data.updatedAt || ''),
        });
      });

      list.sort((a, b) =>
        String(b.updatedAt || b.pairedDate || b.createdAt || '').localeCompare(
          String(a.updatedAt || a.pairedDate || a.createdAt || '')
        )
      );
      try {
        localStorage.setItem(`${PAIRINGS_LOCAL_STORAGE_PREFIX}${safeSchool}`, JSON.stringify(list));
      } catch {
        // ignore storage quota
      }
      callback(list);
    },
    (err) => {
      console.error('[RahleHafizPairings] Firestore listener error:', err);
    }
  );
}

export async function saveHafizPairingRecord(
  schoolId: string,
  record: HafizPairingRecord
): Promise<void> {
  const safeSchool = schoolId || 'default';
  const clean = stripUndefinedDeep({
    ...record,
    hafiz1Name: record.hafiz1Name.trim().slice(0, 120),
    hafiz1Phone: (record.hafiz1Phone || '').trim().slice(0, 40),
    hafiz2Name: record.hafiz2Name.trim().slice(0, 120),
    hafiz2Phone: (record.hafiz2Phone || '').trim().slice(0, 40),
    pairedDate: String(record.pairedDate || '').slice(0, 20),
    responsibleTeacher: (record.responsibleTeacher || 'Hoca').trim().slice(0, 120),
    status: normalizeEzberKardesligiStatus(record.status),
    initialNote: (record.initialNote || '').trim().slice(0, 1000),
    callNotes: normalizePairingCallNotes(record.callNotes),
    updatedAt: new Date().toISOString(),
  });
  await setDoc(doc(db, getRahleHafizPairingsCollectionName(safeSchool), clean.id), clean);
}

export async function deleteHafizPairingRecord(
  schoolId: string,
  recordId: string
): Promise<void> {
  const safeSchool = schoolId || 'default';
  await deleteDoc(doc(db, getRahleHafizPairingsCollectionName(safeSchool), recordId));
  trackFirestoreDelete(1);
}

