import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { syncRahleProfileFromEntries } from './rahleData';
import { trackFirestoreDelete, trackFirestoreWrite } from './firebaseUsageTracker';

export type TrashModuleName =
  | 'Yazılı Analiz'
  | 'Denemeler'
  | 'Ödevler'
  | 'Kulüpler'
  | 'Rahle';

export type TrashRestoreStrategy =
  | 'doc_set'
  | 'social_club_task'
  | 'pusula_student_exam'
  | 'pusula_global_exam'
  | 'rahle_daily_entry';

export interface TrashRelatedPayload {
  collection: string;
  docId: string;
  data: any;
}

export interface TrashBinItem {
  id: string;
  schoolId: string;
  originalCollection: string;
  originalDocId: string;
  moduleName: TrashModuleName;
  title: string;
  subtitle?: string;
  deletedBy: string;
  deletedAt: string;
  restoreStrategy: TrashRestoreStrategy;
  payload: any;
  payloadOverflowParts?: number;
  relatedPayloads?: TrashRelatedPayload[];
}

export interface MoveToTrashParams {
  schoolId: string;
  originalCollection: string;
  originalDocId: string;
  moduleName: TrashModuleName;
  title: string;
  subtitle?: string;
  deletedBy: string;
  restoreStrategy: TrashRestoreStrategy;
  payload: any;
  relatedPayloads?: TrashRelatedPayload[];
}

export const TRASH_RESTORED_EVENT = 'app:trash-restored';

export const getTrashCollectionName = (schoolId?: string): string => {
  const clean = (schoolId || 'default').trim() || 'default';
  return clean === 'default' ? 'deleted_items' : `deleted_items_${clean}`;
};

const getTrashCacheKey = (schoolId?: string) =>
  `arif_trash_bin_cache_${(schoolId || 'default').trim() || 'default'}`;

// Firestore rejects nested undefined fields; normalize cleanly before writing
export const sanitizeTrashPayload = (val: any): any => {
  if (val === undefined) return null;
  if (val === null) return null;
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'object' && typeof val.toDate === 'function') {
    try {
      return val.toDate().toISOString();
    } catch {
      return new Date().toISOString();
    }
  }
  if (Array.isArray(val)) return val.map(sanitizeTrashPayload);
  if (typeof val === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) {
        out[k] = sanitizeTrashPayload(v);
      }
    }
    return out;
  }
  return val;
};

const readTrashCache = (schoolId?: string): TrashBinItem[] => {
  try {
    const raw = localStorage.getItem(getTrashCacheKey(schoolId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeTrashCache = (schoolId: string, items: TrashBinItem[]) => {
  try {
    // Cache lightweight copy (avoid blowing localStorage quota with huge payloads)
    const trimmed = items.slice(0, 100);
    localStorage.setItem(getTrashCacheKey(schoolId), JSON.stringify(trimmed));
  } catch {
    // Ignore localStorage quota failures
  }
};

const normStr = (s: string): string =>
  String(s || '')
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/\s+/g, ' ');

const normExamKey = (s: string): string =>
  normStr(s).replace(/[^a-z0-9çğıöşü]/gi, '');

/**
 * Moves a record into the school's Soft Delete / Trash Bin collection in Firestore.
 * Automatically shards oversized payloads (>450KB JSON) across overflow docs so Firestore's 1 MiB limit is never breached.
 */
export async function moveToTrashBin(params: MoveToTrashParams): Promise<TrashBinItem> {
  const schoolId = (params.schoolId || 'default').trim() || 'default';
  const colName = getTrashCollectionName(schoolId);
  const nowIso = new Date().toISOString();
  const trashId = `trash_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const cleanPayload = sanitizeTrashPayload(params.payload);
  const cleanRelated = Array.isArray(params.relatedPayloads)
    ? params.relatedPayloads.map((r) => ({
        collection: r.collection,
        docId: r.docId,
        data: sanitizeTrashPayload(r.data)
      }))
    : undefined;

  const serializedPayload = JSON.stringify(cleanPayload ?? null);
  const MAX_INLINE_CHARS = 420000;
  let storedPayload: any = cleanPayload;
  let payloadOverflowParts = 0;

  if (serializedPayload.length > MAX_INLINE_CHARS) {
    const chunkSize = 250000;
    const chunks: string[] = [];
    for (let i = 0; i < serializedPayload.length; i += chunkSize) {
      chunks.push(serializedPayload.slice(i, i + chunkSize));
    }
    payloadOverflowParts = chunks.length;
    await Promise.all(
      chunks.map((chunk, idx) =>
        setDoc(doc(db, colName, `${trashId}_part_${idx + 1}`), {
          parentTrashId: trashId,
          partIndex: idx + 1,
          chunk,
          createdAt: nowIso
        })
      )
    );
    storedPayload = { __overflowSharded: true, parts: payloadOverflowParts };
  }

  const trashDoc: TrashBinItem = {
    id: trashId,
    schoolId,
    originalCollection: params.originalCollection,
    originalDocId: params.originalDocId,
    moduleName: params.moduleName,
    title: params.title?.trim() || 'İsimsiz Kayıt',
    ...(params.subtitle ? { subtitle: params.subtitle } : {}),
    deletedBy: params.deletedBy?.trim() || 'Kullanıcı',
    deletedAt: nowIso,
    restoreStrategy: params.restoreStrategy,
    payload: storedPayload,
    ...(payloadOverflowParts > 0 ? { payloadOverflowParts } : {}),
    ...(cleanRelated && cleanRelated.length > 0 ? { relatedPayloads: cleanRelated } : {})
  };

  await setDoc(doc(db, colName, trashId), trashDoc);
  trackFirestoreWrite(1 + payloadOverflowParts);

  // Return hydrated item with full in-memory payload so immediate "Geri Al" toast works even without re-reading shards
  return {
    ...trashDoc,
    payload: cleanPayload
  };
}

/**
 * Resolves full payload if it was sharded into overflow documents.
 */
async function resolveItemPayload(item: TrashBinItem): Promise<any> {
  if (
    item.payload &&
    typeof item.payload === 'object' &&
    item.payload.__overflowSharded &&
    Number(item.payloadOverflowParts || item.payload.parts) > 0
  ) {
    const colName = getTrashCollectionName(item.schoolId);
    const totalParts = Number(item.payloadOverflowParts || item.payload.parts);
    const snaps = await Promise.all(
      Array.from({ length: totalParts }, (_, idx) =>
        getDoc(doc(db, colName, `${item.id}_part_${idx + 1}`))
      )
    );
    const joined = snaps.map((s) => (s.exists() ? String(s.data()?.chunk || '') : '')).join('');
    return JSON.parse(joined);
  }
  return item.payload;
}

/**
 * Helper to load, mutate, and re-persist the sharded `pusula_coaching/{schoolId}` document.
 */
async function mutatePusulaCoachingDoc(
  schoolId: string,
  mutator: (
    profiles: Record<string, any>,
    deletedExams: Array<{ name: string; date?: string; deletedAt?: string }>
  ) => {
    profiles: Record<string, any>;
    deletedExams: Array<{ name: string; date?: string; deletedAt?: string }>;
  }
): Promise<Record<string, any>> {
  const schoolDocId = (schoolId || 'default').trim() || 'default';
  const mainRef = doc(db, 'pusula_coaching', schoolDocId);
  const mainSnap = await getDoc(mainRef);

  let profiles: Record<string, any> = {};
  let deletedExams: Array<{ name: string; date?: string; deletedAt?: string }> = [];
  let legacyPurgeDone = true;
  let prevOverflowCount = 0;

  if (mainSnap.exists()) {
    const data = mainSnap.data() || {};
    deletedExams = Array.isArray(data.deletedExams) ? data.deletedExams : [];
    legacyPurgeDone = Boolean(data.legacyPurge20261126Done ?? true);
    prevOverflowCount = Number(data.overflowDocCount || 0);

    let allChunks: string[] = Array.isArray(data.profilesChunks) ? [...data.profilesChunks] : [];
    if (prevOverflowCount > 0) {
      const partSnaps = await Promise.all(
        Array.from({ length: prevOverflowCount }, (_, idx) =>
          getDoc(doc(db, 'pusula_coaching', `${schoolDocId}_part_${idx + 1}`))
        )
      );
      partSnaps.forEach((pSnap) => {
        if (pSnap.exists()) {
          const pChunks = pSnap.data()?.profilesChunks;
          if (Array.isArray(pChunks)) {
            allChunks = allChunks.concat(pChunks);
          }
        }
      });
    }

    if (allChunks.length > 0) {
      try {
        profiles = JSON.parse(allChunks.join(''));
      } catch (err) {
        console.error('Pusula coaching JSON parse error during restore:', err);
      }
    } else if (data.profiles && typeof data.profiles === 'object') {
      profiles = data.profiles;
    }
  } else {
    // Fallback to localStorage if cloud doc doesn't exist yet
    try {
      const localRaw = localStorage.getItem(`pusula_profiles_${schoolDocId}`);
      if (localRaw) profiles = JSON.parse(localRaw) || {};
    } catch {
      profiles = {};
    }
  }

  const result = mutator(profiles, deletedExams);
  const nextProfiles = result.profiles || {};
  const nextDeletedExams = result.deletedExams || [];

  const serialized = JSON.stringify(nextProfiles);
  const chunkSize = 150000;
  const chunks: string[] = [];
  for (let i = 0; i < serialized.length; i += chunkSize) {
    chunks.push(serialized.slice(i, i + chunkSize));
  }
  const mainChunks = chunks.slice(0, 2);
  const extraChunks = chunks.slice(2);
  const chunksPerExtraDoc = 2;
  const overflowDocCount = Math.ceil(extraChunks.length / chunksPerExtraDoc);
  const nowIso = new Date().toISOString();

  if (overflowDocCount > 0) {
    const partWrites: Array<Promise<void>> = [];
    for (let pIdx = 0; pIdx < overflowDocCount; pIdx++) {
      const partSlice = extraChunks.slice(
        pIdx * chunksPerExtraDoc,
        (pIdx + 1) * chunksPerExtraDoc
      );
      partWrites.push(
        setDoc(doc(db, 'pusula_coaching', `${schoolDocId}_part_${pIdx + 1}`), {
          profilesChunks: partSlice,
          updatedAt: nowIso
        })
      );
    }
    await Promise.all(partWrites);
  }

  await setDoc(mainRef, {
    profilesChunks: mainChunks,
    overflowDocCount,
    deletedExams: nextDeletedExams,
    legacyPurge20261126Done: legacyPurgeDone,
    updatedAt: nowIso
  });

  if (prevOverflowCount > overflowDocCount) {
    const staleDeletes: Array<Promise<void>> = [];
    for (let staleIdx = overflowDocCount + 1; staleIdx <= prevOverflowCount; staleIdx++) {
      staleDeletes.push(
        deleteDoc(doc(db, 'pusula_coaching', `${schoolDocId}_part_${staleIdx}`)).catch(() => {})
      );
    }
    await Promise.all(staleDeletes);
  }

  // Keep localStorage cache synchronized as well
  try {
    localStorage.setItem(`pusula_profiles_${schoolDocId}`, serialized);
    localStorage.setItem(
      `pusula_meta_${schoolDocId}`,
      JSON.stringify({ deletedExams: nextDeletedExams, legacyPurgeDone })
    );
  } catch {
    // ignore quota errors
  }

  return nextProfiles;
}

/**
 * Deletes overflow part documents of a trash bin entry (if any).
 */
async function deleteTrashOverflowParts(item: TrashBinItem): Promise<void> {
  const parts = Number(
    item.payloadOverflowParts ||
      (item.payload && typeof item.payload === 'object' ? item.payload.parts : 0) ||
      0
  );
  if (parts <= 0) return;
  const colName = getTrashCollectionName(item.schoolId);
  await Promise.all(
    Array.from({ length: parts }, (_, idx) =>
      deleteDoc(doc(db, colName, `${item.id}_part_${idx + 1}`)).catch(() => {})
    )
  );
}

/**
 * Restores a soft-deleted record back to its exact original Firestore collection/path
 * and removes it from the Trash Bin.
 */
export async function restoreFromTrashBin(item: TrashBinItem): Promise<void> {
  const payload = await resolveItemPayload(item);
  const schoolId = (item.schoolId || 'default').trim() || 'default';

  if (item.restoreStrategy === 'doc_set') {
    await setDoc(
      doc(db, item.originalCollection, item.originalDocId),
      sanitizeTrashPayload(payload)
    );
    if (Array.isArray(item.relatedPayloads) && item.relatedPayloads.length > 0) {
      await Promise.all(
        item.relatedPayloads.map((rel) =>
          setDoc(doc(db, rel.collection, rel.docId), sanitizeTrashPayload(rel.data))
        )
      );
    }
  } else if (item.restoreStrategy === 'social_club_task') {
    const clubRef = doc(db, item.originalCollection, item.originalDocId);
    const snap = await getDoc(clubRef);
    if (!snap.exists()) {
      throw new Error('Bu görevin bağlı olduğu kulüp artık mevcut değil. Önce kulübü geri yükleyin.');
    }
    const existingTasks: any[] = Array.isArray(snap.data()?.tasks) ? snap.data().tasks : [];
    const taskToRestore = payload?.task || payload;
    const alreadyExists = existingTasks.some((t) => t?.id && t.id === taskToRestore?.id);
    const nextTasks = alreadyExists ? existingTasks : [...existingTasks, taskToRestore];
    await updateDoc(clubRef, { tasks: sanitizeTrashPayload(nextTasks) });
  } else if (item.restoreStrategy === 'pusula_student_exam') {
    const examsToRestore: any[] = Array.isArray(payload?.removedExams) && payload.removedExams.length > 0
      ? payload.removedExams
      : payload?.exam
        ? [payload.exam]
        : [];
    const targetStudentKey = String(payload?.studentKey || item.originalDocId || '');
    const targetStudentName = String(payload?.studentName || '');
    const targetClassName = String(payload?.className || '');

    await mutatePusulaCoachingDoc(schoolId, (profiles, deletedExams) => {
      const nextProfiles = { ...profiles };
      let matchedKey =
        targetStudentKey && nextProfiles[targetStudentKey] ? targetStudentKey : '';

      if (!matchedKey && targetStudentName) {
        const targetNorm = normStr(targetStudentName);
        matchedKey =
          Object.keys(nextProfiles).find((k) => {
            const p = nextProfiles[k];
            return p && normStr(p.studentName || '') === targetNorm;
          }) || `${targetClassName || 'Genel'}_${targetStudentName}`;
      }

      const existingProf = nextProfiles[matchedKey] || {
        studentName: targetStudentName,
        className: targetClassName || 'Genel',
        exams: [],
        weeklyPlan: [],
        coachingNotes: [],
        curriculumProgress: {}
      };
      const existingExams: any[] = Array.isArray(existingProf.exams) ? [...existingProf.exams] : [];
      examsToRestore.forEach((ex) => {
        if (!ex) return;
        const dup = existingExams.some(
          (e) =>
            (ex.id && e?.id === ex.id) ||
            (normExamKey(e?.name || '') === normExamKey(ex.name || '') &&
              (e?.date || '') === (ex.date || ''))
        );
        if (!dup) existingExams.push(ex);
      });

      nextProfiles[matchedKey] = {
        ...existingProf,
        exams: existingExams
      };

      const restoredKeys = new Set(examsToRestore.map((e) => normExamKey(e?.name || '')).filter(Boolean));
      const nextDeleted = deletedExams.filter(
        (t) => !restoredKeys.has(normExamKey(t?.name || ''))
      );

      return { profiles: nextProfiles, deletedExams: nextDeleted };
    });
  } else if (item.restoreStrategy === 'pusula_global_exam') {
    const snapshots: Array<{
      studentKey: string;
      studentName: string;
      className: string;
      removedExams: any[];
      removedNotes?: any[];
      removedPlanItems?: any[];
    }> = Array.isArray(payload?.snapshots) ? payload.snapshots : [];

    await mutatePusulaCoachingDoc(schoolId, (profiles, deletedExams) => {
      const nextProfiles = { ...profiles };
      const restoredExamKeys = new Set<string>();
      if (payload?.examName) {
        restoredExamKeys.add(normExamKey(payload.examName));
      }

      snapshots.forEach((snap) => {
        if (!snap?.studentKey) return;
        const existingProf = nextProfiles[snap.studentKey] || {
          studentName: snap.studentName,
          className: snap.className || 'Genel',
          exams: [],
          weeklyPlan: [],
          coachingNotes: [],
          curriculumProgress: {}
        };

        const mergedExams = Array.isArray(existingProf.exams) ? [...existingProf.exams] : [];
        (snap.removedExams || []).forEach((ex) => {
          if (!ex) return;
          if (ex.name) restoredExamKeys.add(normExamKey(ex.name));
          const exists = mergedExams.some((e) => ex.id && e?.id === ex.id);
          if (!exists) mergedExams.push(ex);
        });

        const mergedNotes = Array.isArray(existingProf.coachingNotes)
          ? [...existingProf.coachingNotes]
          : [];
        (snap.removedNotes || []).forEach((n) => {
          if (!n) return;
          const exists = mergedNotes.some((x) => n.id && x?.id === n.id);
          if (!exists) mergedNotes.push(n);
        });

        const mergedPlan = Array.isArray(existingProf.weeklyPlan)
          ? [...existingProf.weeklyPlan]
          : [];
        (snap.removedPlanItems || []).forEach((p) => {
          if (!p) return;
          const exists = mergedPlan.some((x) => p.id && x?.id === p.id);
          if (!exists) mergedPlan.push(p);
        });

        nextProfiles[snap.studentKey] = {
          ...existingProf,
          exams: mergedExams,
          coachingNotes: mergedNotes,
          weeklyPlan: mergedPlan
        };
      });

      const nextDeleted = deletedExams.filter(
        (t) => !restoredExamKeys.has(normExamKey(t?.name || ''))
      );
      return { profiles: nextProfiles, deletedExams: nextDeleted };
    });
  } else if (item.restoreStrategy === 'rahle_daily_entry') {
    const perStudentColName = payload?.perStudentColName || item.originalCollection;
    const studentDocId = payload?.studentDocId || item.originalDocId;
    const dateStr = String(payload?.date || '');
    const entry = payload?.entry;
    const studentName = String(payload?.studentName || '');
    const className = String(payload?.className || 'Hafızlık Havuzu');

    if (!dateStr || !entry) {
      throw new Error('Geri yüklenecek Rahle ders kaydı eksik.');
    }

    const stuRef = doc(db, perStudentColName, studentDocId);
    const stuSnap = await getDoc(stuRef);
    const baseProfile: any = stuSnap.exists()
      ? stuSnap.data()
      : {
          studentName,
          className,
          durum: 'Hafızlığa Devam',
          kacinciDonuste: 1,
          kacSayfaylaGidiyor: 1,
          donusHistory: [],
          dailyEntries: {}
        };

    const nextEntries = {
      ...(baseProfile.dailyEntries || {}),
      [dateStr]: sanitizeTrashPayload(entry)
    };
    const syncedProfile = sanitizeTrashPayload(
      syncRahleProfileFromEntries({
        ...baseProfile,
        studentName: baseProfile.studentName || studentName,
        className: baseProfile.className || className,
        dailyEntries: nextEntries
      })
    );

    const nowIso = new Date().toISOString();
    await setDoc(stuRef, {
      ...syncedProfile,
      updatedAt: nowIso
    });

    // Best-effort sync to legacy rahle_hafizlik/{schoolId} doc & localStorage cache
    try {
      const legacyRef = doc(db, 'rahle_hafizlik', schoolId);
      const legacySnap = await getDoc(legacyRef);
      const legacyProfiles: Record<string, any> = legacySnap.exists()
        ? { ...(legacySnap.data()?.profiles || {}) }
        : {};
      const key = `${syncedProfile.className || className}_${syncedProfile.studentName || studentName}`;
      legacyProfiles[key] = syncedProfile;
      await setDoc(legacyRef, { profiles: legacyProfiles, updatedAt: nowIso });
      try {
        localStorage.setItem(`rahle_profiles_${schoolId}`, JSON.stringify(legacyProfiles));
      } catch {
        // ignore
      }
    } catch {
      // ignore legacy sync warnings; per-student doc is primary
    }
  }

  // Delete the trash bin record + any overflow shards
  const trashCol = getTrashCollectionName(schoolId);
  await deleteTrashOverflowParts(item);
  await deleteDoc(doc(db, trashCol, item.id));
  trackFirestoreWrite(1);
  trackFirestoreDelete(1 + Number(item.payloadOverflowParts || 0));

  // Notify any open module so local caches update immediately
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(TRASH_RESTORED_EVENT, {
        detail: { ...item, payload }
      })
    );
  }
}

/**
 * Permanently deletes a record from the Trash Bin (Admin-only action in UI).
 * Also cleans up any deferred PDF homework bytes if an assignment is permanently removed.
 */
export async function permanentlyDeleteFromTrash(item: TrashBinItem): Promise<void> {
  const schoolId = (item.schoolId || 'default').trim() || 'default';
  const trashCol = getTrashCollectionName(schoolId);

  if (item.moduleName === 'Ödevler' && item.payload?.pdfFileId) {
    try {
      const { deletePdfHomeworkBytesFromFirestore } = await import('./pdfHomeworkStore');
      await deletePdfHomeworkBytesFromFirestore(schoolId, item.payload.pdfFileId);
    } catch {
      // best-effort cleanup
    }
  }

  await deleteTrashOverflowParts(item);
  await deleteDoc(doc(db, trashCol, item.id));
  trackFirestoreDelete(1 + Number(item.payloadOverflowParts || 0));
}

/**
 * Subscribes in real time to the school's Trash Bin items ordered newest first.
 */
export function subscribeTrashBin(
  schoolId: string,
  onItems: (items: TrashBinItem[]) => void,
  onError?: (err: any) => void
): () => void {
  const cleanSchoolId = (schoolId || 'default').trim() || 'default';
  const colName = getTrashCollectionName(cleanSchoolId);

  // Immediately deliver cached items for snappy rendering
  const cached = readTrashCache(cleanSchoolId);
  if (cached.length > 0) {
    onItems(cached);
  }

  const q = query(
    collection(db, colName),
    orderBy('deletedAt', 'desc'),
    limit(250)
  );

  return onSnapshot(
    q,
    (snap) => {
      const list: TrashBinItem[] = [];
      snap.forEach((docSnap) => {
        const data = docSnap.data() as any;
        // Skip internal overflow shard documents
        if (data?.parentTrashId) return;
        list.push({
          ...data,
          id: docSnap.id
        } as TrashBinItem);
      });
      writeTrashCache(cleanSchoolId, list);
      onItems(list);
    },
    (err) => {
      console.error('Trash bin snapshot error:', err);
      onError?.(err);
    }
  );
}
