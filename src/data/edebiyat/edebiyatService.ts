import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import {
  EdebiyatBadgeId,
  EdebiyatCreativeWork,
  EdebiyatRubricReview,
  EdebiyatSchoolStore,
  EdebiyatShowcaseItem,
  EdebiyatStudentRecord,
  EdebiyatStudentWorkProgress,
  EdebiyatWork,
} from '../../types/edebiyat';
import { EDEBIYAT_CREATIVE_GENRE_META, EDEBIYAT_GENRE_META } from './index';

const COLLECTION_NAME = 'edebiyat_school_data';
const UPDATE_EVENT = 'alim_edebiyat_store_updated';

function getStorageKey(schoolId: string): string {
  return `alim_edebiyat_store_${schoolId || 'default'}`;
}

export function createEmptyEdebiyatStore(): EdebiyatSchoolStore {
  return {
    customWorks: [],
    students: {},
    updatedAt: new Date().toISOString(),
  };
}

function sanitizeForFirestore<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => sanitizeForFirestore(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    Object.entries(value as Record<string, unknown>).forEach(([k, v]) => {
      if (v !== undefined) {
        clean[k] = sanitizeForFirestore(v);
      }
    });
    return clean as T;
  }
  return value;
}

function normalizeStore(raw: unknown): EdebiyatSchoolStore {
  if (!raw || typeof raw !== 'object') return createEmptyEdebiyatStore();
  const obj = raw as Partial<EdebiyatSchoolStore>;
  return {
    customWorks: Array.isArray(obj.customWorks) ? obj.customWorks : [],
    students: obj.students && typeof obj.students === 'object' ? obj.students : {},
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
  };
}

export function normalizeEdebiyatStudentKey(studentId?: string, studentName?: string): string {
  const base = String(studentId || studentName || 'ogrenci')
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/[^a-z0-9ğüşıöç]+/gi, '_')
    .replace(/^_+|_+$/g, '');
  return base || 'ogrenci';
}

export function loadLocalEdebiyatStore(schoolId: string): EdebiyatSchoolStore {
  try {
    const raw = localStorage.getItem(getStorageKey(schoolId));
    if (!raw) return createEmptyEdebiyatStore();
    return normalizeStore(JSON.parse(raw));
  } catch {
    return createEmptyEdebiyatStore();
  }
}

function saveLocalEdebiyatStore(schoolId: string, store: EdebiyatSchoolStore): void {
  try {
    localStorage.setItem(getStorageKey(schoolId), JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(UPDATE_EVENT, {
        detail: { schoolId: schoolId || 'default', store },
      })
    );
  }
}

async function persistEdebiyatStore(schoolId: string, store: EdebiyatSchoolStore): Promise<EdebiyatSchoolStore> {
  const nextStore: EdebiyatSchoolStore = {
    ...store,
    updatedAt: new Date().toISOString(),
  };
  saveLocalEdebiyatStore(schoolId, nextStore);

  try {
    const docRef = doc(db, COLLECTION_NAME, schoolId || 'default');
    await setDoc(docRef, sanitizeForFirestore(nextStore), { merge: false });
  } catch (err) {
    console.error('[EdebiyatService] Firestore save error:', err);
  }
  return nextStore;
}

export function subscribeEdebiyatStore(
  schoolId: string,
  callback: (store: EdebiyatSchoolStore) => void
): () => void {
  const safeSchool = schoolId || 'default';
  callback(loadLocalEdebiyatStore(safeSchool));

  const onLocalEvent = (event: Event) => {
    const detail = (event as CustomEvent<{ schoolId: string; store: EdebiyatSchoolStore }>).detail;
    if (detail && detail.schoolId === safeSchool && detail.store) {
      callback(normalizeStore(detail.store));
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener(UPDATE_EVENT, onLocalEvent);
  }

  let unsubFirestore: (() => void) | null = null;
  try {
    const docRef = doc(db, COLLECTION_NAME, safeSchool);
    unsubFirestore = onSnapshot(
      docRef,
      (snap) => {
        if (snap.exists()) {
          const remote = normalizeStore(snap.data());
          try {
            localStorage.setItem(getStorageKey(safeSchool), JSON.stringify(remote));
          } catch {
            // ignore
          }
          callback(remote);
        }
      },
      (error) => {
        console.warn('[EdebiyatService] Firestore subscription fallback to local:', error?.message);
      }
    );
  } catch (err) {
    console.warn('[EdebiyatService] Firestore init warning:', err);
  }

  return () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener(UPDATE_EVENT, onLocalEvent);
    }
    if (unsubFirestore) unsubFirestore();
  };
}

export interface StudentIdentityInput {
  studentId?: string;
  studentName: string;
  className: string;
}

function ensureStudentRecord(
  store: EdebiyatSchoolStore,
  identity: StudentIdentityInput
): { studentKey: string; record: EdebiyatStudentRecord } {
  const studentKey = normalizeEdebiyatStudentKey(identity.studentId, identity.studentName);
  const existing = store.students[studentKey];
  const now = new Date().toISOString();
  const record: EdebiyatStudentRecord = existing
    ? {
        ...existing,
        studentId: identity.studentId || existing.studentId,
        studentName: identity.studentName || existing.studentName,
        className: identity.className || existing.className,
        works: existing.works || {},
        creativeWorks: Array.isArray(existing.creativeWorks) ? existing.creativeWorks : [],
        updatedAt: now,
      }
    : {
        studentKey,
        studentId: identity.studentId,
        studentName: identity.studentName,
        className: identity.className,
        works: {},
        creativeWorks: [],
        updatedAt: now,
      };
  return { studentKey, record };
}

export async function upsertStudentWorkProgress(
  schoolId: string,
  currentStore: EdebiyatSchoolStore,
  identity: StudentIdentityInput,
  workId: string,
  patch: Partial<EdebiyatStudentWorkProgress>
): Promise<EdebiyatSchoolStore> {
  const { studentKey, record } = ensureStudentRecord(currentStore, identity);
  const prev = record.works[workId];
  const now = new Date().toISOString();
  const updatedProgress: EdebiyatStudentWorkProgress = {
    ...(prev || { workId, updatedAt: now }),
    ...patch,
    workId,
    updatedAt: now,
  };

  const nextStore: EdebiyatSchoolStore = {
    ...currentStore,
    students: {
      ...currentStore.students,
      [studentKey]: {
        ...record,
        works: {
          ...record.works,
          [workId]: updatedProgress,
        },
        updatedAt: now,
      },
    },
  };

  return persistEdebiyatStore(schoolId, nextStore);
}

export async function upsertStudentCreativeWork(
  schoolId: string,
  currentStore: EdebiyatSchoolStore,
  identity: StudentIdentityInput,
  creative: EdebiyatCreativeWork
): Promise<EdebiyatSchoolStore> {
  const { studentKey, record } = ensureStudentRecord(currentStore, identity);
  const existsIdx = record.creativeWorks.findIndex((c) => c.id === creative.id);
  const nextList =
    existsIdx >= 0
      ? record.creativeWorks.map((c, i) => (i === existsIdx ? creative : c))
      : [creative, ...record.creativeWorks];

  const nextStore: EdebiyatSchoolStore = {
    ...currentStore,
    students: {
      ...currentStore.students,
      [studentKey]: {
        ...record,
        creativeWorks: nextList,
        updatedAt: new Date().toISOString(),
      },
    },
  };

  return persistEdebiyatStore(schoolId, nextStore);
}

export async function deleteStudentCreativeWork(
  schoolId: string,
  currentStore: EdebiyatSchoolStore,
  studentKey: string,
  creativeId: string
): Promise<EdebiyatSchoolStore> {
  const record = currentStore.students[studentKey];
  if (!record) return currentStore;
  const nextStore: EdebiyatSchoolStore = {
    ...currentStore,
    students: {
      ...currentStore.students,
      [studentKey]: {
        ...record,
        creativeWorks: record.creativeWorks.filter((c) => c.id !== creativeId),
        updatedAt: new Date().toISOString(),
      },
    },
  };
  return persistEdebiyatStore(schoolId, nextStore);
}

export async function saveCustomEdebiyatWork(
  schoolId: string,
  currentStore: EdebiyatSchoolStore,
  work: EdebiyatWork
): Promise<EdebiyatSchoolStore> {
  const idx = currentStore.customWorks.findIndex((w) => w.id === work.id);
  const nextCustom =
    idx >= 0
      ? currentStore.customWorks.map((w, i) => (i === idx ? work : w))
      : [...currentStore.customWorks, work];

  const nextStore: EdebiyatSchoolStore = {
    ...currentStore,
    customWorks: nextCustom,
  };
  return persistEdebiyatStore(schoolId, nextStore);
}

export async function deleteCustomEdebiyatWork(
  schoolId: string,
  currentStore: EdebiyatSchoolStore,
  workId: string
): Promise<EdebiyatSchoolStore> {
  const nextStore: EdebiyatSchoolStore = {
    ...currentStore,
    customWorks: currentStore.customWorks.filter((w) => w.id !== workId),
  };
  return persistEdebiyatStore(schoolId, nextStore);
}

export async function saveTeacherScenarioReview(
  schoolId: string,
  currentStore: EdebiyatSchoolStore,
  studentKey: string,
  workId: string,
  review: EdebiyatRubricReview
): Promise<EdebiyatSchoolStore> {
  const record = currentStore.students[studentKey];
  if (!record || !record.works[workId]) return currentStore;

  const nextStore: EdebiyatSchoolStore = {
    ...currentStore,
    students: {
      ...currentStore.students,
      [studentKey]: {
        ...record,
        works: {
          ...record.works,
          [workId]: {
            ...record.works[workId],
            review,
            updatedAt: new Date().toISOString(),
          },
        },
        updatedAt: new Date().toISOString(),
      },
    },
  };
  return persistEdebiyatStore(schoolId, nextStore);
}

export async function saveTeacherCreativeReview(
  schoolId: string,
  currentStore: EdebiyatSchoolStore,
  studentKey: string,
  creativeId: string,
  review: EdebiyatRubricReview
): Promise<EdebiyatSchoolStore> {
  const record = currentStore.students[studentKey];
  if (!record) return currentStore;

  const nextStore: EdebiyatSchoolStore = {
    ...currentStore,
    students: {
      ...currentStore.students,
      [studentKey]: {
        ...record,
        creativeWorks: record.creativeWorks.map((cw) =>
          cw.id === creativeId ? { ...cw, review, updatedAt: new Date().toISOString() } : cw
        ),
        updatedAt: new Date().toISOString(),
      },
    },
  };
  return persistEdebiyatStore(schoolId, nextStore);
}

export function getStudentEarnedBadges(record?: EdebiyatStudentRecord): EdebiyatBadgeId[] {
  if (!record) return [];
  const badgeSet = new Set<EdebiyatBadgeId>();
  Object.values(record.works || {}).forEach((w) => {
    w.review?.badges?.forEach((b) => badgeSet.add(b));
  });
  (record.creativeWorks || []).forEach((cw) => {
    cw.review?.badges?.forEach((b) => badgeSet.add(b));
  });
  return Array.from(badgeSet);
}

export function buildShowcaseItems(
  store: EdebiyatSchoolStore,
  allWorks: EdebiyatWork[]
): EdebiyatShowcaseItem[] {
  const workMap = new Map<string, EdebiyatWork>();
  allWorks.forEach((w) => workMap.set(w.id, w));

  const items: EdebiyatShowcaseItem[] = [];

  Object.values(store.students || {}).forEach((student) => {
    Object.values(student.works || {}).forEach((wp) => {
      if (wp.scenarioText?.trim() && wp.review?.publishedToShowcase) {
        const work = workMap.get(wp.workId);
        items.push({
          id: `sc-${student.studentKey}-${wp.workId}`,
          type: 'scenario',
          studentName: student.studentName,
          className: student.className,
          grade: work?.grade || 5,
          title: work ? `${work.title} — Senaryo Yazımı` : 'Senaryo Yazımı',
          subtitle: work ? `${work.author} (${EDEBIYAT_GENRE_META[work.genre].label})` : 'Antoloji Eseri',
          content: wp.scenarioText.trim(),
          genreLabel: 'Senaryo Yazımı',
          review: wp.review,
          publishedAt: wp.review.reviewedAt || wp.updatedAt,
        });
      }
    });

    (student.creativeWorks || []).forEach((cw) => {
      if (cw.content?.trim() && cw.review?.publishedToShowcase) {
        const inspiredTitles = cw.inspiredByWorkIds
          .map((id) => workMap.get(id)?.title)
          .filter(Boolean)
          .slice(0, 3)
          .join(', ');

        items.push({
          id: `cw-${student.studentKey}-${cw.id}`,
          type: 'creative',
          studentName: student.studentName,
          className: student.className,
          grade: cw.grade,
          title: cw.title,
          subtitle: inspiredTitles ? `İlham Kaynağı: ${inspiredTitles}` : `${cw.grade}. Sınıf Modül Sonu Eseri`,
          content: cw.content.trim(),
          genreLabel: EDEBIYAT_CREATIVE_GENRE_META[cw.genre]?.label || 'Özgün Eser',
          review: cw.review,
          publishedAt: cw.review.reviewedAt || cw.updatedAt,
        });
      }
    });
  });

  return items.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
}
