import { doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { getCachedDoc, invalidateFirestoreCache } from './firestoreCache';
import {
  BranchPermissionsConfig,
  createDefaultBranchPermissionMatrix,
  createEmptyBranchPermissionsConfig,
} from './accessControl';

export type { BranchPermissionsConfig };
export { createEmptyBranchPermissionsConfig };

export const BRANCH_PERMISSIONS_DOC_ID = 'branch_permissions';

export function getBranchPermissionsCollectionName(schoolId: string): string {
  const safe = String(schoolId || 'default').trim() || 'default';
  return safe === 'default' ? 'system' : `system_${safe}`;
}

export function mergeBranchPermissionsConfig(
  raw?: Partial<BranchPermissionsConfig> | null
): BranchPermissionsConfig {
  const baseMatrix = createDefaultBranchPermissionMatrix();
  const mergedMatrix: Record<string, Record<string, boolean>> = {};

  Object.entries(baseMatrix).forEach(([rowKey, cols]) => {
    const incomingRow = raw?.matrix?.[rowKey];
    mergedMatrix[rowKey] = {
      ...cols,
      ...(incomingRow && typeof incomingRow === 'object' ? incomingRow : {}),
    };
  });

  // Preserve any extra custom row keys if stored later
  if (raw?.matrix && typeof raw.matrix === 'object') {
    Object.entries(raw.matrix).forEach(([rowKey, cols]) => {
      if (!mergedMatrix[rowKey] && cols && typeof cols === 'object') {
        mergedMatrix[rowKey] = { ...cols };
      }
    });
  }

  const sanitizedExtras: Record<string, string[]> = {};
  if (raw?.userExtras && typeof raw.userExtras === 'object') {
    Object.entries(raw.userExtras).forEach(([userKey, perms]) => {
      if (!userKey || !Array.isArray(perms)) return;
      const clean = Array.from(
        new Set(perms.filter((p): p is string => typeof p === 'string' && p.includes(':')))
      );
      if (clean.length > 0) {
        sanitizedExtras[userKey] = clean;
      }
    });
  }

  const hasSavedMatrixOrExtras = Boolean(
    raw?.updatedAt ||
      Object.keys(sanitizedExtras).length > 0 ||
      raw?.enabled === true
  );

  return {
    enabled: raw?.enabled !== undefined ? Boolean(raw.enabled) : hasSavedMatrixOrExtras,
    matrix: mergedMatrix,
    userExtras: sanitizedExtras,
    updatedAt: raw?.updatedAt,
    updatedBy: raw?.updatedBy,
  };
}

export async function fetchBranchPermissions(schoolId: string): Promise<BranchPermissionsConfig> {
  const colName = getBranchPermissionsCollectionName(schoolId);
  const cacheKey = `${colName}/${BRANCH_PERMISSIONS_DOC_ID}`;
  try {
    const { exists, data } = await getCachedDoc<Partial<BranchPermissionsConfig>>(
      cacheKey,
      doc(db, colName, BRANCH_PERMISSIONS_DOC_ID)
    );
    if (exists && data) {
      return mergeBranchPermissionsConfig(data);
    }
  } catch (err) {
    console.warn('[BranchPermissions] fetch failed, using defaults:', err);
  }
  return createEmptyBranchPermissionsConfig();
}

export async function fetchBranchPermissionsFresh(
  schoolId: string
): Promise<BranchPermissionsConfig> {
  const colName = getBranchPermissionsCollectionName(schoolId);
  try {
    const snap = await getDoc(doc(db, colName, BRANCH_PERMISSIONS_DOC_ID));
    if (snap.exists()) {
      return mergeBranchPermissionsConfig(snap.data() as Partial<BranchPermissionsConfig>);
    }
  } catch (err) {
    console.warn('[BranchPermissions] fresh fetch failed, using defaults:', err);
  }
  return createEmptyBranchPermissionsConfig();
}

export function subscribeBranchPermissions(
  schoolId: string,
  onData: (config: BranchPermissionsConfig) => void
): () => void {
  const colName = getBranchPermissionsCollectionName(schoolId);
  return onSnapshot(
    doc(db, colName, BRANCH_PERMISSIONS_DOC_ID),
    (snap) => {
      if (snap.exists()) {
        onData(mergeBranchPermissionsConfig(snap.data() as Partial<BranchPermissionsConfig>));
      } else {
        onData(createEmptyBranchPermissionsConfig());
      }
    },
    (err) => {
      console.warn('[BranchPermissions] real-time listener warning:', err);
    }
  );
}

export async function saveBranchPermissions(
  schoolId: string,
  config: BranchPermissionsConfig,
  updatedBy?: string
): Promise<BranchPermissionsConfig> {
  const colName = getBranchPermissionsCollectionName(schoolId);
  const sanitized = mergeBranchPermissionsConfig({
    ...config,
    enabled: config.enabled !== false,
    updatedAt: new Date().toISOString(),
    updatedBy: updatedBy || config.updatedBy || 'Okul Yöneticisi',
  });
  const payload = JSON.parse(JSON.stringify(sanitized));
  await setDoc(doc(db, colName, BRANCH_PERMISSIONS_DOC_ID), payload, { merge: false });
  invalidateFirestoreCache(`${colName}/${BRANCH_PERMISSIONS_DOC_ID}`);
  return sanitized;
}

export async function resetBranchPermissionsToDefaults(
  schoolId: string,
  updatedBy?: string
): Promise<BranchPermissionsConfig> {
  const colName = getBranchPermissionsCollectionName(schoolId);
  const defaults: BranchPermissionsConfig = {
    enabled: false,
    matrix: createDefaultBranchPermissionMatrix(),
    userExtras: {},
    updatedAt: new Date().toISOString(),
    updatedBy: updatedBy || 'Okul Yöneticisi',
  };
  await setDoc(doc(db, colName, BRANCH_PERMISSIONS_DOC_ID), JSON.parse(JSON.stringify(defaults)), {
    merge: false,
  });
  invalidateFirestoreCache(`${colName}/${BRANCH_PERMISSIONS_DOC_ID}`);
  return defaults;
}
