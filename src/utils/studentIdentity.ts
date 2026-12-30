import { extractStudentNoAndName, isSameStudent, normStudentIdentityStr } from '../lib/utils';

export interface StudentIdentityInput {
  studentId?: string | null;
  studentNo?: string | null;
  studentName?: string | null;
  className?: string | null;
}

export interface StudentIdentityMatchResult<T> {
  key: string;
  record: T;
}

const normalizeClassForIdentity = (cls?: string | null): string => {
  const cleaned = String(cls || '')
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/[\s_\\/-]/g, '')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c');
  if (!cleaned || cleaned === 'genel' || cleaned === 'tumu') return '';
  return cleaned;
};

const sanitizeKeyToken = (raw?: string | null): string => {
  return String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
};

/**
 * Legacy name-based key used by older records created before unique studentId storage.
 */
export function getLegacyStudentKey(studentName?: string | null): string {
  const norm = normStudentIdentityStr(String(studentName || ''));
  if (norm) return norm;
  return String(studentName || 'student')
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/gi, '_')
    .replace(/^_+|_+$/g, '') || 'student';
}

/**
 * Resolves a deterministic, collision-safe key for a student.
 * Priority:
 *   1. Unique Firestore `studentId` (`uid_<id>`)
 *   2. School number `studentNo` + normalized name (`no_<no>_<name>`)
 *   3. Legacy normalized name (fallback for records without id/no)
 */
export function resolveStudentKey(input: StudentIdentityInput): string {
  const idToken = sanitizeKeyToken(input.studentId);
  if (idToken) {
    return `uid_${idToken}`;
  }

  const parsed = extractStudentNoAndName(String(input.studentName || ''));
  const rawNo = String(input.studentNo || parsed.no || '').trim();
  const pureNameNorm = normStudentIdentityStr(parsed.name || String(input.studentName || ''));
  const cleanNo = sanitizeKeyToken(rawNo);
  if (cleanNo) {
    return pureNameNorm ? `no_${cleanNo}_${pureNameNorm}` : `no_${cleanNo}`;
  }

  return getLegacyStudentKey(input.studentName);
}

/**
 * Attempts to resolve a student's unique Firestore user ID (`user.id`) and student number
 * from the school's `users` array. Avoids colliding same-named students in different classes.
 */
export function resolveStudentUserFromList(
  users: any[] | null | undefined,
  identity: StudentIdentityInput
): { studentId: string; studentNo: string; matchedUser: any | null } {
  const parsed = extractStudentNoAndName(String(identity.studentName || ''));
  const fallbackNo = String(identity.studentNo || parsed.no || '').trim();
  const fallbackId = String(identity.studentId || '').trim();

  if (!Array.isArray(users) || users.length === 0) {
    return { studentId: fallbackId, studentNo: fallbackNo, matchedUser: null };
  }

  const students = users.filter((u) => u && (u.role === 'student' || u.role === 'öğrenci'));

  if (fallbackId) {
    const byId = students.find((u) => String(u.id || '').trim() === fallbackId);
    if (byId) {
      return {
        studentId: String(byId.id),
        studentNo: String(byId.studentNo || byId.okulNo || byId.schoolNo || fallbackNo || '').trim(),
        matchedUser: byId
      };
    }
  }

  const targetClsNorm = normalizeClassForIdentity(identity.className);
  const targetName = String(identity.studentName || '').trim();

  // Match by school number first (unique per school in practice)
  if (fallbackNo) {
    const byNo = students.filter((u) => {
      const uNo = String(u.studentNo || u.okulNo || u.schoolNo || extractStudentNoAndName(u.name || '').no || '').trim();
      return uNo && uNo === fallbackNo;
    });
    if (byNo.length === 1) {
      const u = byNo[0];
      return {
        studentId: String(u.id || fallbackId || '').trim(),
        studentNo: fallbackNo,
        matchedUser: u
      };
    }
    if (byNo.length > 1 && targetName) {
      const exactMatch = byNo.find((u) => isSameStudent(u.name || u.fullName || '', targetName));
      if (exactMatch) {
        return {
          studentId: String(exactMatch.id || fallbackId || '').trim(),
          studentNo: fallbackNo,
          matchedUser: exactMatch
        };
      }
    }
  }

  // Fallback: match by name + class
  if (targetName) {
    const nameMatches = students.filter((u) => isSameStudent(u.name || u.fullName || '', targetName));
    if (targetClsNorm) {
      const classMatched = nameMatches.filter((u) => {
        const uClsNorm = normalizeClassForIdentity(u.classLevel || u.className || '');
        return uClsNorm && uClsNorm === targetClsNorm;
      });
      if (classMatched.length === 1) {
        const u = classMatched[0];
        return {
          studentId: String(u.id || fallbackId || '').trim(),
          studentNo: String(u.studentNo || u.okulNo || u.schoolNo || fallbackNo || '').trim(),
          matchedUser: u
        };
      }
    }
    if (nameMatches.length === 1) {
      const u = nameMatches[0];
      return {
        studentId: String(u.id || fallbackId || '').trim(),
        studentNo: String(u.studentNo || u.okulNo || u.schoolNo || fallbackNo || '').trim(),
        matchedUser: u
      };
    }
  }

  return { studentId: fallbackId, studentNo: fallbackNo, matchedUser: null };
}

/**
 * Checks whether an existing stored record corresponds to the given student identity.
 * Prioritizes unique `studentId`, then `studentNo`, and falls back to `isSameStudent`
 * (name + optional class check) for legacy records without IDs.
 */
export function matchesStudentRecord(
  record: any,
  identity: StudentIdentityInput,
  recordKey?: string
): boolean {
  if (!record || typeof record !== 'object') return false;

  const targetId = String(identity.studentId || '').trim();
  const recId = String(record.studentId || record.studentUserId || '').trim();

  // Strict ID comparison whenever both records carry unique IDs
  if (targetId && recId) {
    return targetId === recId;
  }

  const parsedTarget = extractStudentNoAndName(String(identity.studentName || ''));
  const targetNo = String(identity.studentNo || parsedTarget.no || '').trim();
  const recNameRaw = String(record.studentName || record.fullName || '').trim();
  const parsedRec = extractStudentNoAndName(recNameRaw);
  const recNo = String(record.studentNo || record.studentNumber || parsedRec.no || '').trim();

  if (targetNo && recNo && targetNo !== recNo) {
    return false;
  }

  const targetClsNorm = normalizeClassForIdentity(identity.className);
  const recClsNorm = normalizeClassForIdentity(record.className || record.classLevel || '');

  // When both have class info and disagree, reject name-only fallback to prevent cross-class collisions
  if (targetClsNorm && recClsNorm && targetClsNorm !== recClsNorm) {
    return false;
  }

  const targetName = String(identity.studentName || '').trim();
  if (targetName && recNameRaw && isSameStudent(recNameRaw, targetName)) {
    return true;
  }

  // Fallback against legacy document key if record omitted studentName
  if (targetName && recordKey && !recNameRaw && isSameStudent(recordKey, targetName)) {
    return true;
  }

  // Allow matching when one side has the same unique school number and the other side lacks name mismatch
  if (targetNo && recNo && targetNo === recNo) {
    if (!targetName || !recNameRaw) return true;
    const tPure = normStudentIdentityStr(parsedTarget.name);
    const rPure = normStudentIdentityStr(parsedRec.name);
    if (tPure && rPure && tPure === rPure) return true;
  }

  return false;
}

/**
 * Finds a student's record inside a map keyed by doc ID / profile key.
 * Priority:
 *   1. Exact `resolveStudentKey` hit (if compatible with identity)
 *   2. Exact `studentId` scan across all records
 *   3. Exact legacy name-key hit (only if compatible — never leaks another student's ID'd record)
 *   4. Full scan using `matchesStudentRecord` (name + optional class / studentNo)
 */
export function findStudentRecord<T extends Record<string, any>>(
  recordsMap: Record<string, T> | null | undefined,
  identity: StudentIdentityInput
): StudentIdentityMatchResult<T> | null {
  if (!recordsMap || typeof recordsMap !== 'object') return null;

  const targetId = String(identity.studentId || '').trim();

  // 1. Direct unique-key hit
  const resolvedKey = resolveStudentKey(identity);
  if (resolvedKey && recordsMap[resolvedKey]) {
    const candidate = recordsMap[resolvedKey];
    if (!targetId || !candidate.studentId || String(candidate.studentId).trim() === targetId) {
      return { key: resolvedKey, record: candidate };
    }
  }

  // 2. Scan for exact unique studentId match (catches legacy keys that were already backfilled with studentId)
  if (targetId) {
    for (const [k, rec] of Object.entries(recordsMap)) {
      if (!rec) continue;
      const recId = String(rec.studentId || rec.studentUserId || '').trim();
      if (recId && recId === targetId) {
        return { key: k, record: rec };
      }
    }
  }

  // 3. Direct legacy name-based key hit (only when record does not belong to a different studentId)
  if (identity.studentName) {
    const legacyKey = getLegacyStudentKey(identity.studentName);
    if (legacyKey && recordsMap[legacyKey] && matchesStudentRecord(recordsMap[legacyKey], identity, legacyKey)) {
      return { key: legacyKey, record: recordsMap[legacyKey] };
    }
  }

  // 4. General scan via matchesStudentRecord
  for (const [k, rec] of Object.entries(recordsMap)) {
    if (rec && matchesStudentRecord(rec, identity, k)) {
      return { key: k, record: rec };
    }
  }

  return null;
}

/**
 * Returns backward-compatible identity fields so newly written records carry
 * both unique `studentId` and legacy `studentName` (+ optional `studentNo`, `className`).
 */
export function buildStudentIdentityFields(input: StudentIdentityInput): {
  studentId?: string;
  studentName: string;
  studentNo?: string;
  className?: string;
} {
  const parsed = extractStudentNoAndName(String(input.studentName || ''));
  const studentId = String(input.studentId || '').trim();
  const studentName = String(input.studentName || '').trim();
  const studentNo = String(input.studentNo || parsed.no || '').trim();
  const className = String(input.className || '').trim();

  const out: {
    studentId?: string;
    studentName: string;
    studentNo?: string;
    className?: string;
  } = { studentName };

  if (studentId) out.studentId = studentId;
  if (studentNo) out.studentNo = studentNo;
  if (className) out.className = className;

  return out;
}

/**
 * Demo Data Security Lock:
 * Returns true ONLY when:
 *   - Super Admin explicitly enabled demo data on this school (`school.allowDemoData === true`), OR
 *   - The school/institution name contains "Deneme" or "Demo" (Turkish-aware case-insensitive).
 */
export function canSchoolUseDemoData(school: any): boolean {
  if (!school || typeof school !== 'object') return false;
  if (school.allowDemoData === true) return true;
  const rawName = String(school.name || '').trim();
  if (!rawName) return false;
  const lower = rawName.toLocaleLowerCase('tr-TR');
  return /(^|[\s\-_/()])(deneme|demo)([\s\-_/()]|$)/i.test(lower) || lower.includes('deneme') || lower.includes('demo');
}
