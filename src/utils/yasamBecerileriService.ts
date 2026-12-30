import { collection, doc, getDoc, limit, onSnapshot, query, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  CompetencyObservationRecord,
  MAX_ACTIVE_YASAM_GOALS,
  StudentDailyCheckIn,
  StudentDailyCheckStatus,
  YasamActiveGoal,
  YasamCategoryId,
  YasamEvaluatorRole,
  YasamStudentRecord,
  mergeYasamObservationsByRole
} from '../data/yasamBecerileriData';
import {
  buildStudentIdentityFields,
  findStudentRecord,
  getLegacyStudentKey,
  matchesStudentRecord,
  resolveStudentKey
} from './studentIdentity';

const LOCAL_PREFIX = 'arif_yasam_becerileri_';

export function getYasamBecerileriCollectionName(schoolId: string): string {
  const safe = schoolId || 'default';
  return safe === 'default' ? 'yasam_becerileri' : `yasam_becerileri_${safe}`;
}

export function getYasamStudentDocId(
  studentName: string,
  studentId?: string,
  className?: string
): string {
  return resolveStudentKey({ studentId, studentName, className });
}

export function createEmptyYasamStudentRecord(
  studentName: string,
  className: string,
  studentId?: string
): YasamStudentRecord {
  return {
    studentKey: getYasamStudentDocId(studentName, studentId, className),
    studentName: studentName || 'Öğrenci',
    className: className || '',
    studentId: studentId || '',
    observations: {},
    activeGoals: [],
    completedGoals: [],
    studentCheckIns: {},
    updatedAt: ''
  };
}

function normalizeRecord(raw: Partial<YasamStudentRecord> | undefined, docId: string): YasamStudentRecord {
  return {
    studentKey: raw?.studentKey || docId,
    studentName: raw?.studentName || docId,
    className: raw?.className || '',
    studentId: raw?.studentId || '',
    observations: raw?.observations || {},
    activeGoals: Array.isArray(raw?.activeGoals) ? raw.activeGoals.slice(0, 10) : [],
    completedGoals: Array.isArray(raw?.completedGoals) ? raw.completedGoals : [],
    studentCheckIns: raw?.studentCheckIns || {},
    updatedAt: raw?.updatedAt || ''
  };
}

function stripUndefinedDeep<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

export function loadLocalYasamMap(schoolId: string): Record<string, YasamStudentRecord> {
  try {
    const raw = localStorage.getItem(`${LOCAL_PREFIX}${schoolId || 'default'}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Partial<YasamStudentRecord>>;
    const out: Record<string, YasamStudentRecord> = {};
    Object.entries(parsed || {}).forEach(([k, v]) => {
      out[k] = normalizeRecord(v, k);
    });
    return out;
  } catch {
    return {};
  }
}

function saveLocalYasamMap(schoolId: string, map: Record<string, YasamStudentRecord>): void {
  try {
    localStorage.setItem(`${LOCAL_PREFIX}${schoolId || 'default'}`, JSON.stringify(map));
  } catch {}
}

export function findYasamStudentRecord(
  map: Record<string, YasamStudentRecord>,
  studentName: string,
  studentId?: string,
  className?: string
): YasamStudentRecord | null {
  if (!map || (!studentName && !studentId)) return null;
  const hit = findStudentRecord(map, { studentId, studentName, className });
  return hit ? hit.record : null;
}

function resolveTargetYasamDocId(
  localMap: Record<string, YasamStudentRecord>,
  identity: { studentId?: string; studentName: string; className?: string },
  explicitDocKey?: string
): string {
  if (explicitDocKey) return explicitDocKey;
  const existing = findStudentRecord(localMap, identity);
  if (existing) return existing.key;
  return resolveStudentKey(identity);
}

export function subscribeSchoolYasamRecords(
  schoolId: string,
  onData: (records: Record<string, YasamStudentRecord>) => void
): () => void {
  const colName = getYasamBecerileriCollectionName(schoolId);
  const q = query(collection(db, colName), limit(500));

  return onSnapshot(
    q,
    (snap) => {
      const next: Record<string, YasamStudentRecord> = {};
      snap.forEach((docSnap) => {
        next[docSnap.id] = normalizeRecord(docSnap.data() as Partial<YasamStudentRecord>, docSnap.id);
      });
      saveLocalYasamMap(schoolId, next);
      onData(next);
    },
    (err) => {
      console.error('YasamBecerileri school listener error:', { colName, error: err?.message || err });
    }
  );
}

export function subscribeStudentYasamRecord(
  schoolId: string,
  studentName: string,
  className: string,
  studentId: string | undefined,
  onData: (record: YasamStudentRecord) => void
): () => void {
  const colName = getYasamBecerileriCollectionName(schoolId);
  const primaryDocId = getYasamStudentDocId(studentName, studentId, className);
  const legacyDocId = getLegacyStudentKey(studentName);
  const docRef = doc(db, colName, primaryDocId);
  let active = true;

  const unsubscribePrimary = onSnapshot(
    docRef,
    async (snap) => {
      if (!active) return;
      if (snap.exists()) {
        const rec = normalizeRecord(snap.data() as Partial<YasamStudentRecord>, primaryDocId);
        const localMap = loadLocalYasamMap(schoolId);
        localMap[primaryDocId] = rec;
        saveLocalYasamMap(schoolId, localMap);
        onData(rec);
        return;
      }

      // Backward-compatible fallback for legacy name-keyed records created before studentId keys
      if (legacyDocId && legacyDocId !== primaryDocId) {
        try {
          const legacySnap = await getDoc(doc(db, colName, legacyDocId));
          if (!active) return;
          if (legacySnap.exists()) {
            const legacyRaw = legacySnap.data() as Partial<YasamStudentRecord>;
            if (matchesStudentRecord(legacyRaw, { studentId, studentName, className }, legacyDocId)) {
              const rec = normalizeRecord(legacyRaw, legacyDocId);
              const localMap = loadLocalYasamMap(schoolId);
              localMap[legacyDocId] = rec;
              saveLocalYasamMap(schoolId, localMap);
              onData(rec);
              return;
            }
          }
        } catch {
          // Ignore legacy read fallback errors
        }
      }

      onData(createEmptyYasamStudentRecord(studentName, className, studentId));
    },
    (err) => {
      console.error('YasamBecerileri student listener error:', {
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
 * Saves parent/guidance observations, activeGoals (max 3), and completedGoals.
 * Uses merge:true without touching `studentCheckIns` so student daily entries are preserved.
 */
export async function saveParentGuidanceYasamData(
  schoolId: string,
  payload: {
    studentName: string;
    className: string;
    studentId?: string;
    existingDocKey?: string;
    observations: Record<string, CompetencyObservationRecord>;
    activeGoals: YasamActiveGoal[];
    completedGoals: YasamActiveGoal[];
    maxActiveGoals?: number;
    editorRole?: YasamEvaluatorRole;
    customCompetencies?: Array<{ id: string; categoryId: YasamCategoryId }>;
  }
): Promise<boolean> {
  const colName = getYasamBecerileriCollectionName(schoolId);
  const localMap = loadLocalYasamMap(schoolId);
  const docId = resolveTargetYasamDocId(
    localMap,
    { studentId: payload.studentId, studentName: payload.studentName, className: payload.className },
    payload.existingDocKey
  );
  const nowIso = new Date().toISOString();
  const prev =
    localMap[docId] || createEmptyYasamStudentRecord(payload.studentName, payload.className, payload.studentId);
  const identityFields = buildStudentIdentityFields({
    studentId: payload.studentId || prev.studentId,
    studentName: payload.studentName,
    className: payload.className
  });
  const limitGoals =
    typeof payload.maxActiveGoals === 'number' && payload.maxActiveGoals >= 1 && payload.maxActiveGoals <= 10
      ? Math.round(payload.maxActiveGoals)
      : MAX_ACTIVE_YASAM_GOALS;

  const mergedObservations = payload.editorRole
    ? mergeYasamObservationsByRole(
        prev.observations,
        payload.observations,
        payload.editorRole,
        payload.customCompetencies
      )
    : payload.observations || {};

  const safeData = stripUndefinedDeep({
    studentKey: docId,
    ...identityFields,
    studentId: identityFields.studentId || '',
    className: payload.className,
    observations: mergedObservations,
    activeGoals: (payload.activeGoals || []).slice(0, limitGoals),
    completedGoals: (payload.completedGoals || []).slice(0, 40),
    updatedAt: nowIso
  });

  localMap[docId] = {
    ...prev,
    ...safeData
  };
  saveLocalYasamMap(schoolId, localMap);

  try {
    await setDoc(doc(db, colName, docId), safeData, { merge: true });
    return true;
  } catch (err: any) {
    console.error('YasamBecerileri parent/guidance save error:', {
      path: `${colName}/${docId}`,
      error: err?.message || err
    });
    return false;
  }
}

/**
 * Saves ONLY a student's daily check-in (`studentCheckIns`) via merge:true
 * so parent/guidance observations and active goals are never overwritten.
 */
export async function saveStudentYasamDailyCheckIn(
  schoolId: string,
  payload: {
    studentName: string;
    className: string;
    studentId?: string;
    existingDocKey?: string;
    goalId: string;
    dateStr: string;
    status: StudentDailyCheckStatus;
    feedback?: string;
    existingCheckIns: Record<string, Record<string, StudentDailyCheckIn>>;
  }
): Promise<boolean> {
  const colName = getYasamBecerileriCollectionName(schoolId);
  const localMap = loadLocalYasamMap(schoolId);
  const docId = resolveTargetYasamDocId(
    localMap,
    { studentId: payload.studentId, studentName: payload.studentName, className: payload.className },
    payload.existingDocKey
  );
  const nowIso = new Date().toISOString();

  const nextCheckIns: Record<string, Record<string, StudentDailyCheckIn>> = {
    ...(payload.existingCheckIns || {}),
    [payload.goalId]: {
      ...(payload.existingCheckIns?.[payload.goalId] || {}),
      [payload.dateStr]: {
        date: payload.dateStr,
        status: payload.status,
        feedback: (payload.feedback || '').slice(0, 300),
        updatedAt: nowIso
      }
    }
  };

  const identityFields = buildStudentIdentityFields({
    studentId: payload.studentId || localMap[docId]?.studentId,
    studentName: payload.studentName,
    className: payload.className
  });

  const docPatch = stripUndefinedDeep({
    studentKey: docId,
    ...identityFields,
    studentId: identityFields.studentId || '',
    className: payload.className,
    studentCheckIns: nextCheckIns,
    updatedAt: nowIso
  });

  const prev =
    localMap[docId] || createEmptyYasamStudentRecord(payload.studentName, payload.className, docPatch.studentId);
  localMap[docId] = {
    ...prev,
    ...docPatch
  };
  saveLocalYasamMap(schoolId, localMap);

  try {
    await setDoc(doc(db, colName, docId), docPatch, { merge: true });
    return true;
  } catch (err: any) {
    console.error('YasamBecerileri student daily check-in save error:', {
      path: `${colName}/${docId}`,
      error: err?.message || err
    });
    return false;
  }
}
