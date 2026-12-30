import { extractStudentNoAndName, isSameStudent, normStudentIdentityStr } from '../lib/utils';

export const RESERVED_SCHOOL_DATA_KEYS = new Set<string>([
  'categories',
  'tasks',
  'successDescriptions',
  'remedialTasks',
  'remedialProblems',
  'uncompletedReasons',
  'classes',
  'devCardConfig',
  'teacherPerfConfig',
  'behaviorConfig',
  'arif_module_settings',
  'alim_module_settings',
  'pusula_module_settings',
  'rahle_content_settings',
  'branch_permissions',
  'classOrder',
  'hafizlikStudents',
  'rahleClasses',
  'rahleClassOrder',
  'rahleClassGenders',
  'rahleOnlyStudents',
  'studentGenders',
  'studentAttendanceStatuses',
  'classAdvisors',
  'schoolPrincipal',
  'vicePrincipals',
  'updatedAt',
  'lastUpdated',
  'createdAt',
]);

export const isTransferArchiveClassKey = (className: string): boolean => {
  const normalized = String(className || '')
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9]/g, '');
  return normalized === 'nakilgidenler';
};

export const normalizeClassNameKey = (className?: string | null): string => {
  return String(className || '')
    .trim()
    .replace(/^_+/, '')
    .toLocaleLowerCase('tr-TR')
    .replace(/[\s_\\/-]/g, '')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c');
};

/**
 * Extracts only real student-roster class arrays from `system_{schoolId}/schoolData`.
 * Shared identically by School Panel (`onSnapshot`) and SuperAdminPanel (`schoolStats`)
 * so both views always agree on class counts and class keys.
 */
export function extractSchoolClassesMap(
  data: Record<string, any> | null | undefined
): {
  classesMap: Record<string, string[]>;
  legacyUnderscoreKeys: Array<{ rawKey: string; cleanKey: string; students: string[] }>;
} {
  const classesMap: Record<string, string[]> = {};
  const legacyUnderscoreKeys: Array<{ rawKey: string; cleanKey: string; students: string[] }> = [];

  if (!data || typeof data !== 'object') {
    return { classesMap, legacyUnderscoreKeys };
  }

  Object.entries(data).forEach(([rawKey, val]) => {
    const trimmedKey = String(rawKey || '').trim();
    if (!trimmedKey) return;
    if (RESERVED_SCHOOL_DATA_KEYS.has(rawKey) || RESERVED_SCHOOL_DATA_KEYS.has(trimmedKey)) return;
    if (!Array.isArray(val)) return;

    // Guard against accidental metadata arrays containing non-string objects
    const hasNonStringObject = val.some(
      (item) => item !== null && item !== undefined && typeof item === 'object'
    );
    if (hasNonStringObject) return;

    const cleanList = val
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .map((item) => item.trim());

    if (rawKey.startsWith('_')) {
      const cleanKey = rawKey.replace(/^_+/, '').trim();
      if (!cleanKey || RESERVED_SCHOOL_DATA_KEYS.has(cleanKey)) return;
      legacyUnderscoreKeys.push({ rawKey, cleanKey, students: cleanList });
      classesMap[cleanKey] = Array.from(new Set([...(classesMap[cleanKey] || []), ...cleanList]));
    } else {
      classesMap[rawKey] = cleanList;
    }
  });

  return { classesMap, legacyUnderscoreKeys };
}

export interface ComputedSchoolStats {
  studentCount: number;
  teacherCount: number;
  classCount: number;
  schoolCount?: number;
}

/**
 * Computes accurate per-school statistics (`studentCount`, `teacherCount`, `classCount`)
 * from Firestore `schoolData`, `teacherConfig`, and `users` documents.
 */
export function computeSingleSchoolStats(params: {
  schoolData?: Record<string, any> | null;
  teacherConfig?: Record<string, any> | null;
  users?: Array<Record<string, any>> | null;
}): ComputedSchoolStats {
  const { schoolData, teacherConfig, users = [] } = params;
  const { classesMap } = extractSchoolClassesMap(schoolData);

  // Active classes exclude the transfer archive ("Nakil Gidenler")
  const activeClassEntries = Object.entries(classesMap).filter(
    ([clsKey]) => !isTransferArchiveClassKey(clsKey)
  );
  const activeClassNormSet = new Set(activeClassEntries.map(([clsKey]) => normalizeClassNameKey(clsKey)));

  // Also check Rahle-only classes if the institution is a Kur'an Kursu / Rahle school
  const rawRahleClasses =
    schoolData?.rahleClasses &&
    typeof schoolData.rahleClasses === 'object' &&
    !Array.isArray(schoolData.rahleClasses)
      ? (schoolData.rahleClasses as Record<string, any>)
      : {};
  const rahleClassEntries = Object.entries(rawRahleClasses).filter(
    ([k, arr]) => Boolean(String(k || '').trim()) && Array.isArray(arr)
  );

  const rosterSet = new Set<string>();
  activeClassEntries.forEach(([, students]) => {
    students.forEach((stu) => {
      const cleaned = stu.trim();
      if (cleaned) rosterSet.add(cleaned.toLocaleLowerCase('tr-TR'));
    });
  });

  // Include Rahle-only students when present
  const rahleOnlyList = Array.isArray(schoolData?.rahleOnlyStudents)
    ? schoolData.rahleOnlyStudents
    : [];
  rahleOnlyList.forEach((stu: any) => {
    if (typeof stu === 'string' && stu.trim()) {
      rosterSet.add(stu.trim().toLocaleLowerCase('tr-TR'));
    }
  });
  rahleClassEntries.forEach(([, arr]) => {
    (arr as any[]).forEach((stu) => {
      if (typeof stu === 'string' && stu.trim()) {
        rosterSet.add(stu.trim().toLocaleLowerCase('tr-TR'));
      }
    });
  });

  let activeStudentUsers = 0;
  let teacherUsersCount = 0;

  (users || []).forEach((u) => {
    if (!u || typeof u !== 'object') return;
    const role = String(u.role || '').trim().toLowerCase();
    if (role === 'teacher' || role === 'öğretmen') {
      teacherUsersCount += 1;
      return;
    }
    if (role === 'student' || role === 'öğrenci') {
      const uClsNorm = normalizeClassNameKey(u.classLevel);
      const isTransfer = isTransferArchiveClassKey(u.classLevel || '');
      if (isTransfer) return;
      // Count student user if:
      // - belongs to an existing active regular class, OR
      // - is a Rahle-only student, OR
      // - already matched in rosterSet
      if (
        activeClassNormSet.has(uClsNorm) ||
        Boolean(u.isRahleOnly) ||
        u.createdFrom === 'rahle' ||
        (typeof u.name === 'string' && rosterSet.has(u.name.trim().toLocaleLowerCase('tr-TR')))
      ) {
        activeStudentUsers += 1;
      }
    }
  });

  const teacherConfigCount = Array.isArray(teacherConfig?.teachers)
    ? teacherConfig.teachers.length
    : 0;

  const classCount =
    activeClassEntries.length > 0 ? activeClassEntries.length : rahleClassEntries.length;

  return {
    classCount,
    studentCount: Math.max(rosterSet.size, activeStudentUsers),
    teacherCount: Math.max(teacherUsersCount, teacherConfigCount),
  };
}

/**
 * Rolls up per-school stats into `ilce` and `il` aggregate stats cleanly.
 */
export function computeRegionalAggregateStats(
  schools: Array<Record<string, any>>,
  baseStats: Record<string, ComputedSchoolStats>
): Record<string, ComputedSchoolStats> {
  const result: Record<string, ComputedSchoolStats> = {};
  (schools || []).forEach((s) => {
    if (!s?.id) return;
    result[s.id] = baseStats[s.id]
      ? { ...baseStats[s.id] }
      : { studentCount: 0, teacherCount: 0, classCount: 0 };
  });

  (schools || []).forEach((school) => {
    if (!school?.id) return;
    if (school.type === 'ilce') {
      const districtSchools = schools.filter(
        (s) => (!s.type || s.type === 'okul') && s.districtId === school.id
      );
      result[school.id] = {
        schoolCount: districtSchools.length,
        studentCount: districtSchools.reduce((acc, s) => acc + (result[s.id]?.studentCount || 0), 0),
        teacherCount: districtSchools.reduce((acc, s) => acc + (result[s.id]?.teacherCount || 0), 0),
        classCount: districtSchools.reduce((acc, s) => acc + (result[s.id]?.classCount || 0), 0),
      };
    } else if (school.type === 'il') {
      const provinceSchools = schools.filter((s) => {
        if (s.type && s.type !== 'okul') return false;
        if (s.parentId === school.id) return true;
        const district = schools.find((d) => d.id === s.districtId);
        return Boolean(district && district.parentId === school.id);
      });
      result[school.id] = {
        schoolCount: provinceSchools.length,
        studentCount: provinceSchools.reduce((acc, s) => acc + (result[s.id]?.studentCount || 0), 0),
        teacherCount: provinceSchools.reduce((acc, s) => acc + (result[s.id]?.teacherCount || 0), 0),
        classCount: provinceSchools.reduce((acc, s) => acc + (result[s.id]?.classCount || 0), 0),
      };
    }
  });

  return result;
}

/**
 * Matches a student entry string (e.g. "12 - Hewar Çetintaş", "12 Hewar Çetintaş", or "Hewar Çetintaş")
 * against one or more candidate target names robustly.
 */
export function doesRosterEntryMatchStudent(
  entry: unknown,
  candidateNames: Array<string | null | undefined>
): boolean {
  if (typeof entry !== 'string' || !entry.trim()) return false;
  const entryTrim = entry.trim();
  const entryLower = entryTrim.toLocaleLowerCase('tr-TR');
  const entryParsed = extractStudentNoAndName(entryTrim);
  const entryPure = normStudentIdentityStr(entryParsed.name);

  for (const rawCandidate of candidateNames) {
    const candTrim = String(rawCandidate || '').trim();
    if (!candTrim) continue;
    if (entryTrim === candTrim) return true;
    if (entryLower === candTrim.toLocaleLowerCase('tr-TR')) return true;
    if (isSameStudent(entryTrim, candTrim)) return true;

    const candParsed = extractStudentNoAndName(candTrim);
    const candPure = normStudentIdentityStr(candParsed.name);
    if (entryPure && candPure && entryPure === candPure) {
      // Only reject if BOTH strings carry explicit school numbers and those numbers differ
      if (entryParsed.no && candParsed.no && entryParsed.no !== candParsed.no) {
        continue;
      }
      return true;
    }
  }
  return false;
}

/**
 * Removes a student from regular class arrays in `classesMap`.
 * When `explicitClassName` is provided, targets that class first (including normalized key matches
 * like "6A" <-> "6-A"); if not found there (or no class specified), removes from all matching classes.
 */
export function removeStudentFromClassesMap(params: {
  classesMap: Record<string, string[]>;
  candidateNames: Array<string | null | undefined>;
  explicitClassName?: string | null;
}): {
  nextClasses: Record<string, string[]>;
  changedClassKeys: string[];
  removedEntries: string[];
} {
  const { classesMap, candidateNames, explicitClassName } = params;
  const nextClasses: Record<string, string[]> = {};
  const changedClassKeys: string[] = [];
  const removedEntries: string[] = [];

  const targetClassNorm = normalizeClassNameKey(explicitClassName);
  const allEntries = Object.entries(classesMap || {});

  // First determine whether explicitClassName matches a specific key in classesMap
  const explicitMatchedKeys = targetClassNorm
    ? allEntries
        .filter(
          ([clsKey]) =>
            clsKey === explicitClassName || normalizeClassNameKey(clsKey) === targetClassNorm
        )
        .map(([clsKey]) => clsKey)
    : [];

  let removedInExplicit = false;
  const tempResult: Record<string, string[]> = {};

  allEntries.forEach(([clsKey, list]) => {
    const safeList = Array.isArray(list) ? list : [];
    const shouldCheckNow =
      explicitMatchedKeys.length === 0 || explicitMatchedKeys.includes(clsKey);

    if (!shouldCheckNow) {
      tempResult[clsKey] = safeList;
      return;
    }

    const kept: string[] = [];
    safeList.forEach((entry) => {
      if (doesRosterEntryMatchStudent(entry, candidateNames)) {
        removedEntries.push(entry);
        if (explicitMatchedKeys.includes(clsKey)) removedInExplicit = true;
      } else {
        kept.push(entry);
      }
    });

    if (kept.length !== safeList.length) {
      changedClassKeys.push(clsKey);
    }
    tempResult[clsKey] = kept;
  });

  // Fallback: if explicitClassName didn't contain the entry, scan all classes
  if (explicitMatchedKeys.length > 0 && !removedInExplicit) {
    allEntries.forEach(([clsKey, list]) => {
      const safeList = Array.isArray(list) ? list : [];
      const kept: string[] = [];
      safeList.forEach((entry) => {
        if (doesRosterEntryMatchStudent(entry, candidateNames)) {
          removedEntries.push(entry);
        } else {
          kept.push(entry);
        }
      });
      if (kept.length !== safeList.length && !changedClassKeys.includes(clsKey)) {
        changedClassKeys.push(clsKey);
      }
      nextClasses[clsKey] = kept;
    });
  } else {
    Object.assign(nextClasses, tempResult);
  }

  return { nextClasses, changedClassKeys, removedEntries };
}
