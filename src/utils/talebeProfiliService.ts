import { collection, doc, getDoc, limit, onSnapshot, query, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  TalebeScaleScore,
  TalebeStudentRecord,
  TalebeTaskId,
  computeDimensionSummary
} from '../data/talebeProfiliData';
import {
  buildStudentIdentityFields,
  findStudentRecord,
  getLegacyStudentKey,
  matchesStudentRecord,
  resolveStudentKey
} from './studentIdentity';

const LOCAL_PREFIX = 'arif_talebe_profili_';

export function getTalebeProfiliCollectionName(schoolId: string): string {
  const safe = schoolId || 'default';
  return safe === 'default' ? 'talebe_profili' : `talebe_profili_${safe}`;
}

export function getTalebeStudentDocId(
  studentName: string,
  studentId?: string,
  className?: string
): string {
  return resolveStudentKey({ studentId, studentName, className });
}

export function createEmptyTalebeRecord(
  studentName: string,
  className: string,
  studentId?: string
): TalebeStudentRecord {
  return {
    studentKey: getTalebeStudentDocId(studentName, studentId, className),
    studentName: studentName || 'Öğrenci',
    className: className || '',
    studentId: studentId || '',
    teacherTaskScores: {},
    parentScore: null,
    parentNote: '',
    teacherNote: '',
    studentTaskScores: {},
    studentSelfScore: null,
    studentNote: ''
  };
}

function normalizeRecord(raw: Partial<TalebeStudentRecord> | undefined, docId: string): TalebeStudentRecord {
  const name = raw?.studentName || docId;
  return {
    studentKey: raw?.studentKey || docId,
    studentName: name,
    className: raw?.className || '',
    studentId: raw?.studentId || '',
    teacherTaskScores: raw?.teacherTaskScores || {},
    parentScore: typeof raw?.parentScore === 'number' ? raw.parentScore : null,
    parentNote: raw?.parentNote || '',
    parentUpdatedBy: raw?.parentUpdatedBy || '',
    parentUpdatedAt: raw?.parentUpdatedAt || '',
    teacherNote: raw?.teacherNote || '',
    teacherUpdatedBy: raw?.teacherUpdatedBy || '',
    teacherUpdatedAt: raw?.teacherUpdatedAt || '',
    studentTaskScores: raw?.studentTaskScores || {},
    studentSelfScore: typeof raw?.studentSelfScore === 'number' ? raw.studentSelfScore : null,
    studentNote: raw?.studentNote || '',
    studentUpdatedAt: raw?.studentUpdatedAt || ''
  };
}

export function loadLocalTalebeMap(schoolId: string): Record<string, TalebeStudentRecord> {
  try {
    const raw = localStorage.getItem(`${LOCAL_PREFIX}${schoolId || 'default'}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Partial<TalebeStudentRecord>>;
    const out: Record<string, TalebeStudentRecord> = {};
    Object.entries(parsed || {}).forEach(([k, v]) => {
      out[k] = normalizeRecord(v, k);
    });
    return out;
  } catch {
    return {};
  }
}

function saveLocalTalebeMap(schoolId: string, map: Record<string, TalebeStudentRecord>): void {
  try {
    localStorage.setItem(`${LOCAL_PREFIX}${schoolId || 'default'}`, JSON.stringify(map));
  } catch {}
}

export function findTalebeRecord(
  recordsMap: Record<string, TalebeStudentRecord>,
  studentName: string,
  studentId?: string,
  className?: string
): TalebeStudentRecord | null {
  if (!recordsMap || (!studentName && !studentId)) return null;
  const hit = findStudentRecord(recordsMap, { studentId, studentName, className });
  return hit ? hit.record : null;
}

function resolveTargetTalebeDocId(
  localMap: Record<string, TalebeStudentRecord>,
  identity: { studentId?: string; studentName: string; className?: string },
  explicitDocKey?: string
): string {
  if (explicitDocKey) return explicitDocKey;
  const existing = findStudentRecord(localMap, identity);
  if (existing) return existing.key;
  return resolveStudentKey(identity);
}

export function subscribeSchoolTalebeRecords(
  schoolId: string,
  onData: (records: Record<string, TalebeStudentRecord>) => void
): () => void {
  const colName = getTalebeProfiliCollectionName(schoolId);
  const q = query(collection(db, colName), limit(500));

  return onSnapshot(
    q,
    (snap) => {
      const next: Record<string, TalebeStudentRecord> = {};
      snap.forEach((docSnap) => {
        next[docSnap.id] = normalizeRecord(docSnap.data() as Partial<TalebeStudentRecord>, docSnap.id);
      });
      saveLocalTalebeMap(schoolId, next);
      onData(next);
    },
    (err) => {
      console.error('TalebeProfili Firestore list error:', { colName, error: err?.message || err });
    }
  );
}

export function subscribeStudentTalebeRecord(
  schoolId: string,
  studentName: string,
  className: string,
  studentId: string | undefined,
  onData: (record: TalebeStudentRecord) => void
): () => void {
  const colName = getTalebeProfiliCollectionName(schoolId);
  const primaryDocId = getTalebeStudentDocId(studentName, studentId, className);
  const legacyDocId = getLegacyStudentKey(studentName);
  const docRef = doc(db, colName, primaryDocId);
  let active = true;

  const unsubscribePrimary = onSnapshot(
    docRef,
    async (snap) => {
      if (!active) return;
      if (snap.exists()) {
        const rec = normalizeRecord(snap.data() as Partial<TalebeStudentRecord>, primaryDocId);
        const localMap = loadLocalTalebeMap(schoolId);
        localMap[primaryDocId] = rec;
        saveLocalTalebeMap(schoolId, localMap);
        onData(rec);
        return;
      }

      // Backward-compatible fallback for legacy name-keyed records created before studentId keys
      if (legacyDocId && legacyDocId !== primaryDocId) {
        try {
          const legacySnap = await getDoc(doc(db, colName, legacyDocId));
          if (!active) return;
          if (legacySnap.exists()) {
            const legacyRaw = legacySnap.data() as Partial<TalebeStudentRecord>;
            if (matchesStudentRecord(legacyRaw, { studentId, studentName, className }, legacyDocId)) {
              const rec = normalizeRecord(legacyRaw, legacyDocId);
              const localMap = loadLocalTalebeMap(schoolId);
              localMap[legacyDocId] = rec;
              saveLocalTalebeMap(schoolId, localMap);
              onData(rec);
              return;
            }
          }
        } catch {
          // Ignore legacy read fallback errors and emit empty record
        }
      }

      onData(createEmptyTalebeRecord(studentName, className, studentId));
    },
    (err) => {
      console.error('TalebeProfili Firestore student listener error:', {
        path: `${colName}/${primaryDocId}`,
        error: err?.message || err
      });
    }
  );

  return () => {
    active = false;
    unsubscribePrimary();
  };
}

/**
 * Saves ONLY teacher-managed fields (teacherTaskScores, parentScore, teacherNote)
 * using merge:true so student self-evaluation fields are never overwritten.
 */
export async function saveTeacherTalebeEvaluation(
  schoolId: string,
  payload: {
    studentName: string;
    className: string;
    studentId?: string;
    existingDocKey?: string;
    teacherTaskScores: Partial<Record<TalebeTaskId, TalebeScaleScore>>;
    parentScore: number | null;
    teacherNote?: string;
    teacherUpdatedBy?: string;
  }
): Promise<boolean> {
  const colName = getTalebeProfiliCollectionName(schoolId);
  const localMap = loadLocalTalebeMap(schoolId);
  const docId = resolveTargetTalebeDocId(
    localMap,
    { studentId: payload.studentId, studentName: payload.studentName, className: payload.className },
    payload.existingDocKey
  );
  const nowIso = new Date().toISOString();

  // Strip undefined values cleanly
  const cleanTaskScores: Partial<Record<TalebeTaskId, TalebeScaleScore>> = {};
  Object.entries(payload.teacherTaskScores || {}).forEach(([k, v]) => {
    if (v === 1 || v === 2 || v === 3) {
      cleanTaskScores[k as TalebeTaskId] = v;
    }
  });

  const cleanParent =
    typeof payload.parentScore === 'number' && !Number.isNaN(payload.parentScore)
      ? Math.max(1, Math.min(3, Math.round(payload.parentScore * 100) / 100))
      : null;

  const identityFields = buildStudentIdentityFields({
    studentId: payload.studentId || localMap[docId]?.studentId,
    studentName: payload.studentName,
    className: payload.className
  });

  const docData = {
    studentKey: docId,
    ...identityFields,
    studentId: identityFields.studentId || '',
    className: payload.className,
    teacherTaskScores: cleanTaskScores,
    parentScore: cleanParent,
    teacherNote: (payload.teacherNote || '').slice(0, 600),
    teacherUpdatedBy: payload.teacherUpdatedBy || '',
    teacherUpdatedAt: nowIso
  };

  const prev =
    localMap[docId] || createEmptyTalebeRecord(payload.studentName, payload.className, docData.studentId);
  localMap[docId] = {
    ...prev,
    ...docData
  };
  saveLocalTalebeMap(schoolId, localMap);

  try {
    await setDoc(doc(db, colName, docId), docData, { merge: true });
    return true;
  } catch (err: any) {
    console.error('TalebeProfili teacher save error:', {
      path: `${colName}/${docId}`,
      error: err?.message || err
    });
    return false;
  }
}

/**
 * Saves ONLY student self-evaluation fields (studentTaskScores, studentSelfScore, studentNote)
 * using merge:true so teacher evaluation & parent score remain untouched.
 */
export async function saveStudentTalebeSelfEvaluation(
  schoolId: string,
  payload: {
    studentName: string;
    className: string;
    studentId?: string;
    existingDocKey?: string;
    studentTaskScores: Partial<Record<TalebeTaskId, TalebeScaleScore>>;
    studentNote?: string;
  }
): Promise<{ ok: boolean; computedSelfScore: number | null }> {
  const colName = getTalebeProfiliCollectionName(schoolId);
  const localMap = loadLocalTalebeMap(schoolId);
  const docId = resolveTargetTalebeDocId(
    localMap,
    { studentId: payload.studentId, studentName: payload.studentName, className: payload.className },
    payload.existingDocKey
  );
  const nowIso = new Date().toISOString();

  const cleanScores: Partial<Record<TalebeTaskId, TalebeScaleScore>> = {};
  Object.entries(payload.studentTaskScores || {}).forEach(([k, v]) => {
    if (v === 1 || v === 2 || v === 3) {
      cleanScores[k as TalebeTaskId] = v;
    }
  });

  const { weightedAvg } = computeDimensionSummary(cleanScores);
  const identityFields = buildStudentIdentityFields({
    studentId: payload.studentId || localMap[docId]?.studentId,
    studentName: payload.studentName,
    className: payload.className
  });

  const docData = {
    studentKey: docId,
    ...identityFields,
    studentId: identityFields.studentId || '',
    className: payload.className,
    studentTaskScores: cleanScores,
    studentSelfScore: weightedAvg,
    studentNote: (payload.studentNote || '').slice(0, 600),
    studentUpdatedAt: nowIso
  };

  const prev =
    localMap[docId] || createEmptyTalebeRecord(payload.studentName, payload.className, docData.studentId);
  localMap[docId] = {
    ...prev,
    ...docData
  };
  saveLocalTalebeMap(schoolId, localMap);

  try {
    await setDoc(doc(db, colName, docId), docData, { merge: true });
    return { ok: true, computedSelfScore: weightedAvg };
  } catch (err: any) {
    console.error('TalebeProfili student self-eval save error:', {
      path: `${colName}/${docId}`,
      error: err?.message || err
    });
    return { ok: false, computedSelfScore: weightedAvg };
  }
}

/**
 * Saves ONLY parent observation fields (`parentScore` [1..3], `parentNote`, `parentUpdatedBy`, `parentUpdatedAt`)
 * using merge:true so teacher scores and student self-evaluation remain completely untouched.
 * Automatically propagates to the teacher's 360° Talebe Profili table via Firestore real-time listener.
 */
export async function saveParentTalebeObservation(
  schoolId: string,
  payload: {
    studentName: string;
    className: string;
    studentId?: string;
    existingDocKey?: string;
    parentScore: number | null;
    parentNote?: string;
    parentUpdatedBy?: string;
  }
): Promise<boolean> {
  const colName = getTalebeProfiliCollectionName(schoolId);
  const localMap = loadLocalTalebeMap(schoolId);
  const docId = resolveTargetTalebeDocId(
    localMap,
    { studentId: payload.studentId, studentName: payload.studentName, className: payload.className },
    payload.existingDocKey
  );
  const nowIso = new Date().toISOString();

  const cleanParentScore =
    typeof payload.parentScore === 'number' && Number.isFinite(payload.parentScore)
      ? Math.max(1, Math.min(3, Math.round(payload.parentScore * 100) / 100))
      : null;

  const identityFields = buildStudentIdentityFields({
    studentId: payload.studentId || localMap[docId]?.studentId,
    studentName: payload.studentName,
    className: payload.className
  });

  const docData = {
    studentKey: docId,
    ...identityFields,
    studentId: identityFields.studentId || '',
    className: payload.className,
    parentScore: cleanParentScore,
    parentNote: String(payload.parentNote || '').trim().slice(0, 600),
    parentUpdatedBy: String(payload.parentUpdatedBy || 'Veli').trim().slice(0, 120),
    parentUpdatedAt: nowIso
  };

  const prev =
    localMap[docId] || createEmptyTalebeRecord(payload.studentName, payload.className, docData.studentId);
  localMap[docId] = {
    ...prev,
    ...docData
  };
  saveLocalTalebeMap(schoolId, localMap);

  try {
    await setDoc(doc(db, colName, docId), docData, { merge: true });
    return true;
  } catch (err: any) {
    console.error('TalebeProfili parent observation save error:', {
      path: `${colName}/${docId}`,
      error: err?.message || err
    });
    return false;
  }
}
