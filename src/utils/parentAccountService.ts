import { addDoc, collection, deleteDoc, doc, updateDoc, writeBatch } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { isSameStudent, normStudentIdentityStr } from '../lib/utils';
import { trackFirestoreDelete } from './firebaseUsageTracker';

export interface ParentAccountDoc {
  id: string;
  name: string;
  username: string;
  password: string;
  role: 'parent';
  schoolId: string;
  linkedStudentId: string;
  linkedStudentName: string;
  linkedClass: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface StudentLinkInput {
  studentId?: string;
  studentName: string;
  className: string;
  studentUsername?: string;
}

export const isParentRole = (role?: string): boolean => {
  const r = String(role || '').trim().toLocaleLowerCase('tr-TR');
  return r === 'parent' || r === 'veli';
};

export const getUsersCollectionName = (schoolId?: string): string => {
  const clean = (schoolId || 'default').trim() || 'default';
  return clean === 'default' ? 'users' : `users_${clean}`;
};

const toAsciiSlug = (raw: string): string =>
  String(raw || '')
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 14);

const extractStudentNoAndCleanName = (rawName: string): { no: string; cleanName: string } => {
  const s = String(rawName || '').trim();
  const match = s.match(/^(\d+)\s*[-–.]\s*(.+)$/);
  if (match) {
    return { no: match[1].trim(), cleanName: match[2].trim() };
  }
  return { no: '', cleanName: s };
};

/**
 * Generates an easy-to-type 6-character alphanumeric access code (no ambiguous 0/O/1/I/l).
 */
export const generateParentAccessCode = (): string => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  const randomValues =
    typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function'
      ? crypto.getRandomValues(new Uint32Array(6))
      : null;
  for (let i = 0; i < 6; i++) {
    const idx = randomValues
      ? randomValues[i] % chars.length
      : Math.floor(Math.random() * chars.length);
    code += chars[idx];
  }
  return code;
};

/**
 * Generates a unique parent username (e.g., `veli_142` or `veli_ahmetyilmaz`) guaranteed not to collide with existing users.
 */
export const buildUniqueParentUsername = (
  input: StudentLinkInput,
  existingUsernames: Set<string>
): string => {
  const { no, cleanName } = extractStudentNoAndCleanName(input.studentName);
  const baseToken =
    (no && /^\d+$/.test(no) ? no : '') ||
    (input.studentUsername && toAsciiSlug(input.studentUsername)) ||
    toAsciiSlug(cleanName) ||
    'ogrenci';

  let candidate = `veli_${baseToken}`;
  let suffix = 2;
  while (existingUsernames.has(candidate.toLowerCase())) {
    candidate = `veli_${baseToken}${suffix}`;
    suffix += 1;
  }
  existingUsernames.add(candidate.toLowerCase());
  return candidate;
};

/**
 * Finds an existing parent account linked to a specific student.
 */
export const findLinkedParentAccount = (
  users: any[],
  studentName: string,
  studentId?: string,
  className?: string
): ParentAccountDoc | null => {
  if (!Array.isArray(users) || !studentName) return null;
  const targetNorm = normStudentIdentityStr(studentName);

  for (const u of users) {
    if (!u || !isParentRole(u.role)) continue;
    if (studentId && u.linkedStudentId && u.linkedStudentId === studentId) {
      return u as ParentAccountDoc;
    }
    if (
      u.linkedStudentName &&
      (isSameStudent(u.linkedStudentName, studentName) ||
        (targetNorm && normStudentIdentityStr(u.linkedStudentName) === targetNorm))
    ) {
      if (!className || !u.linkedClass || u.linkedClass === className) {
        return u as ParentAccountDoc;
      }
    }
  }
  return null;
};

/**
 * Creates a single parent account linked to a student in Firestore `users_{schoolId}`.
 */
export async function createSingleParentAccount(
  schoolId: string,
  input: StudentLinkInput,
  existingUsers: any[]
): Promise<ParentAccountDoc> {
  const existing = findLinkedParentAccount(
    existingUsers,
    input.studentName,
    input.studentId,
    input.className
  );
  if (existing) return existing;

  const existingUsernames = new Set<string>(
    (existingUsers || [])
      .map((u) => String(u?.username || '').trim().toLowerCase())
      .filter(Boolean)
  );
  const { cleanName } = extractStudentNoAndCleanName(input.studentName);
  const username = buildUniqueParentUsername(input, existingUsernames);
  const password = generateParentAccessCode();
  const nowIso = new Date().toISOString();

  const payload = {
    name: `${cleanName} Velisi`,
    username,
    password,
    role: 'parent' as const,
    schoolId: schoolId || 'default',
    linkedStudentId: input.studentId || '',
    linkedStudentName: input.studentName,
    linkedClass: input.className || '',
    createdAt: nowIso
  };

  const colName = getUsersCollectionName(schoolId);
  const ref = await addDoc(collection(db, colName), payload);
  return { id: ref.id, ...payload };
}

/**
 * Bulk creates parent accounts for all students in the provided list that do not already have one.
 */
export async function bulkCreateParentAccounts(
  schoolId: string,
  students: StudentLinkInput[],
  existingUsers: any[]
): Promise<{ created: ParentAccountDoc[]; skippedCount: number }> {
  const existingUsernames = new Set<string>(
    (existingUsers || [])
      .map((u) => String(u?.username || '').trim().toLowerCase())
      .filter(Boolean)
  );

  const toCreate: Omit<ParentAccountDoc, 'id'>[] = [];
  let skippedCount = 0;
  const nowIso = new Date().toISOString();

  for (const st of students) {
    if (!st?.studentName?.trim()) continue;
    const already = findLinkedParentAccount(
      existingUsers,
      st.studentName,
      st.studentId,
      st.className
    );
    if (already) {
      skippedCount += 1;
      continue;
    }

    const { cleanName } = extractStudentNoAndCleanName(st.studentName);
    const username = buildUniqueParentUsername(st, existingUsernames);
    const password = generateParentAccessCode();
    toCreate.push({
      name: `${cleanName} Velisi`,
      username,
      password,
      role: 'parent',
      schoolId: schoolId || 'default',
      linkedStudentId: st.studentId || '',
      linkedStudentName: st.studentName,
      linkedClass: st.className || '',
      createdAt: nowIso
    });
  }

  const created: ParentAccountDoc[] = [];
  if (toCreate.length === 0) {
    return { created, skippedCount };
  }

  const colName = getUsersCollectionName(schoolId);
  // Firestore writeBatch limit is 500 ops; chunk safely at 400
  for (let i = 0; i < toCreate.length; i += 400) {
    const batch = writeBatch(db);
    const chunk = toCreate.slice(i, i + 400);
    chunk.forEach((docData) => {
      const ref = doc(collection(db, colName));
      batch.set(ref, docData);
      created.push({ id: ref.id, ...docData });
    });
    await batch.commit();
  }

  return { created, skippedCount };
}

/**
 * Regenerates the parent login code (password) for an existing parent account.
 */
export async function regenerateParentAccessCode(
  schoolId: string,
  parentId: string
): Promise<string> {
  const nextCode = generateParentAccessCode();
  const colName = getUsersCollectionName(schoolId);
  await updateDoc(doc(db, colName, parentId), {
    password: nextCode,
    updatedAt: new Date().toISOString()
  });
  return nextCode;
}

/**
 * Deletes a parent account from Firestore.
 */
export async function deleteParentAccount(
  schoolId: string,
  parentId: string
): Promise<void> {
  const colName = getUsersCollectionName(schoolId);
  await deleteDoc(doc(db, colName, parentId));
  trackFirestoreDelete(1);
}
