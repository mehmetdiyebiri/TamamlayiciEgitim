export interface RecentStudentEntry {
  student: string;
  className: string;
  visitedAt: number;
}

export const RECENT_STUDENTS_EVENT = 'maarif_recent_students_updated';
const MAX_RECENT_STUDENTS = 5;

const getStorageKey = (schoolId?: string | null) =>
  `maarif_recent_students_${schoolId || 'default'}`;

export function resolveStudentClassFromMap(
  student: string,
  classes?: Record<string, string[]>,
  preferredClass?: string | null
): string | null {
  if (!student || !classes) return preferredClass || null;
  if (preferredClass && Array.isArray(classes[preferredClass]) && classes[preferredClass].includes(student)) {
    return preferredClass;
  }
  for (const [clsKey, list] of Object.entries(classes)) {
    if (Array.isArray(list) && list.includes(student)) {
      return clsKey;
    }
  }
  return null;
}

export function getRecentStudents(
  schoolId?: string | null,
  classes?: Record<string, string[]>
): RecentStudentEntry[] {
  try {
    const raw = localStorage.getItem(getStorageKey(schoolId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const valid: RecentStudentEntry[] = [];
    const seen = new Set<string>();

    for (const item of parsed) {
      if (!item || typeof item.student !== 'string' || !item.student.trim()) continue;
      const studentName = item.student.trim();
      if (seen.has(studentName)) continue;

      if (classes && Object.keys(classes).length > 0) {
        const resolvedClass = resolveStudentClassFromMap(studentName, classes, item.className);
        if (!resolvedClass) continue;
        seen.add(studentName);
        valid.push({
          student: studentName,
          className: resolvedClass,
          visitedAt: typeof item.visitedAt === 'number' ? item.visitedAt : Date.now(),
        });
      } else {
        seen.add(studentName);
        valid.push({
          student: studentName,
          className: typeof item.className === 'string' ? item.className : '',
          visitedAt: typeof item.visitedAt === 'number' ? item.visitedAt : Date.now(),
        });
      }

      if (valid.length >= MAX_RECENT_STUDENTS) break;
    }

    return valid;
  } catch {
    return [];
  }
}

export function recordRecentStudent(
  schoolId: string | null | undefined,
  className: string | null | undefined,
  student: string | null | undefined
): RecentStudentEntry[] {
  const cleanStudent = (student || '').trim();
  const cleanClass = (className || '').trim();
  if (!cleanStudent) return getRecentStudents(schoolId);

  try {
    const existing = getRecentStudents(schoolId);
    const next: RecentStudentEntry[] = [
      { student: cleanStudent, className: cleanClass, visitedAt: Date.now() },
      ...existing.filter((item) => item.student !== cleanStudent),
    ].slice(0, MAX_RECENT_STUDENTS);

    localStorage.setItem(getStorageKey(schoolId), JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(RECENT_STUDENTS_EVENT, { detail: { schoolId } }));
    return next;
  } catch {
    return [];
  }
}
