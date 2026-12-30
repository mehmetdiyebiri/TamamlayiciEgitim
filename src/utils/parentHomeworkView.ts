import { doesAssignmentApplyToStudent, isSameStudent, normStudentIdentityStr } from '../lib/utils';
import { evaluatePdfAnswers, type PdfInteractiveField } from '../types/pdfHomework';

export type ParentHomeworkStatus = 'completed' | 'in_progress' | 'overdue' | 'pending';
export type ParentHomeworkKind = 'homework' | 'kelime' | 'pdf' | 'gk';

export interface ParentHomeworkStudentRef {
  id?: string;
  name: string;
  username?: string;
  classLevel: string;
  aliases?: string[];
  createdAt?: string;
}

export interface ParentHomeworkRow {
  id: string;
  kind: ParentHomeworkKind;
  kindLabel: string;
  title: string;
  subject?: string;
  description?: string;
  createdAt?: string;
  dueDate?: string;
  completedAt?: string;
  sortTimestamp: number;
  status: ParentHomeworkStatus;
  statusLabel: string;
  isDone: boolean;
  totalQuestions: number;
  completedCount: number;
  completionPercent: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  attemptsCount: number;
  correctPercent: number | null;
  incorrectPercent: number | null;
  unansweredPercent: number | null;
  hasInteractiveKey: boolean;
  studentNote?: string;
}

export interface ParentHomeworkSummary {
  total: number;
  completed: number;
  inProgress: number;
  overdue: number;
  pending: number;
  notDone: number;
  completionRate: number | null;
  totalCorrect: number;
  totalIncorrect: number;
  totalAttempts: number;
  overallCorrectPercent: number | null;
  overallIncorrectPercent: number | null;
}

const normalizeClassToken = (cls: unknown): string =>
  String(cls || '')
    .replace(/[\s_\\/-]/g, '')
    .toLowerCase();

const toLocalIsoDate = (d: Date = new Date()): string => {
  const tzOffsetMs = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tzOffsetMs).toISOString().split('T')[0];
};

const parseTimestamp = (raw?: string): number => {
  if (!raw) return 0;
  const s = String(raw).trim();
  if (!s) return 0;
  // Date-only YYYY-MM-DD -> noon local to avoid UTC day shift
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const t = new Date(`${s}T12:00:00`).getTime();
    return Number.isNaN(t) ? 0 : t;
  }
  const t = new Date(s).getTime();
  return Number.isNaN(t) ? 0 : t;
};

export const isKelimeAssignment = (a: any): boolean => {
  if (!a) return false;
  if (a.type === 'kelime' || a.type === 'kelimelik') return true;
  if (!a.type && (Array.isArray(a.words) && a.words.length > 0)) return true;
  if (!a.type && Array.isArray(a.questions) && a.questions[0]?.word) return true;
  return false;
};

const buildStudentAliases = (student: ParentHomeworkStudentRef): string[] => {
  const out = new Set<string>();
  const push = (val?: string) => {
    const clean = String(val || '').trim();
    if (clean) out.add(clean);
  };
  push(student.id);
  push(student.username);
  push(student.name);
  (student.aliases || []).forEach(push);
  return Array.from(out);
};

const getNormalizedStudentNameSet = (student: ParentHomeworkStudentRef): Set<string> => {
  const set = new Set<string>();
  const push = (val?: string) => {
    const norm = normStudentIdentityStr(val || '');
    if (norm) set.add(norm);
  };
  push(student.name);
  push(student.username);
  (student.aliases || []).forEach(push);
  return set;
};

/**
 * Checks whether an assignment applies strictly to this student (never falls back to returning all school assignments).
 */
export const doesAssignmentBelongToStudent = (
  assignment: any,
  student: ParentHomeworkStudentRef,
  prog?: any
): boolean => {
  if (!assignment || !student?.name) return false;

  // Standard schema: `classes: string[]` (+ optional targetType/targetStudent)
  if (Array.isArray(assignment.classes) && assignment.classes.length > 0) {
    const studentForMatch = {
      id: student.id,
      name: student.name,
      username: student.username || '',
      classLevel: student.classLevel,
      createdAt: student.createdAt,
    };
    if (doesAssignmentApplyToStudent(assignment, studentForMatch, prog)) {
      return true;
    }
    // Check additional aliases when targetType is 'student'
    if (assignment.targetType === 'student' && assignment.targetStudent && student.aliases?.length) {
      const targetNorm = normalizeClassToken(assignment.targetStudent);
      const classOk = assignment.classes.some(
        (c: string) => normalizeClassToken(c) === normalizeClassToken(student.classLevel)
      );
      if (classOk) {
        return student.aliases.some(
          (alias) =>
            normalizeClassToken(alias) === targetNorm || isSameStudent(alias, assignment.targetStudent)
        );
      }
    }
    return false;
  }

  // Legacy / alternate schema fallback (strict — never treats missing target as "all students")
  const childClsNorm = normalizeClassToken(student.classLevel);
  const childNameNorms = getNormalizedStudentNameSet(student);

  if (assignment.targetType === 'student' || assignment.targetStudent) {
    const targetRaw = String(assignment.targetStudent || '').trim();
    if (!targetRaw) return false;
    const targetNorm = normalizeClassToken(targetRaw);
    if (student.id && String(student.id) === targetRaw) return true;
    if (student.username && normalizeClassToken(student.username) === targetNorm) return true;
    if (isSameStudent(student.name, targetRaw)) return true;
    return (student.aliases || []).some(
      (a) => normalizeClassToken(a) === targetNorm || isSameStudent(a, targetRaw)
    );
  }

  if (Array.isArray(assignment.targetStudents) && assignment.targetStudents.length > 0) {
    return assignment.targetStudents.some((s: string) => {
      const n = normStudentIdentityStr(s);
      return (n && childNameNorms.has(n)) || isSameStudent(s, student.name);
    });
  }

  if (Array.isArray(assignment.targetClasses) && assignment.targetClasses.length > 0) {
    return Boolean(
      childClsNorm &&
        assignment.targetClasses.some((c: string) => {
          const tc = normalizeClassToken(c);
          return tc === childClsNorm || tc === 'tumu' || tc === 'tümü' || tc === 'all';
        })
    );
  }

  const singleClsRaw = assignment.className || assignment.targetClass || assignment.classLevel || '';
  const singleClsNorm = normalizeClassToken(singleClsRaw);
  if (singleClsNorm === 'tumu' || singleClsNorm === 'tümü' || singleClsNorm === 'all') {
    return true;
  }
  if (singleClsNorm && childClsNorm && singleClsNorm === childClsNorm) {
    return true;
  }

  // If the student explicitly has a progress record for this assignment, keep it visible
  return Boolean(prog);
};

export const findStudentHomeworkProgress = (
  assignmentId: string,
  hwProgress: Record<string, any> | any[] | null | undefined,
  student: ParentHomeworkStudentRef
): any | null => {
  if (!assignmentId || !hwProgress || !student) return null;
  const aliases = buildStudentAliases(student);
  const progressMap = !Array.isArray(hwProgress) && typeof hwProgress === 'object' ? hwProgress : null;
  const progressList = Array.isArray(hwProgress)
    ? hwProgress
    : progressMap
      ? Object.values(progressMap)
      : [];

  if (progressMap) {
    for (const alias of aliases) {
      const direct = progressMap[`${alias}_${assignmentId}`];
      if (direct) return direct;
    }
  }

  const normalizedAliases = new Set(aliases.map((a) => normalizeClassToken(a)).filter(Boolean));
  for (const p of progressList) {
    if (!p || typeof p !== 'object') continue;
    const pHwId = String(p.homeworkId || p.assignmentId || '').trim();
    if (pHwId !== String(assignmentId)) continue;
    const pUserId = String(p.userId || p.studentId || '').trim();
    if (pUserId && normalizedAliases.has(normalizeClassToken(pUserId))) return p;
    const pUserName = String(p.userName || p.studentName || '').trim();
    if (pUserName && isSameStudent(pUserName, student.name)) return p;
  }
  return null;
};

const getKindAndLabel = (assignment: any): { kind: ParentHomeworkKind; label: string } => {
  if (assignment?.type === 'pdf') return { kind: 'pdf', label: 'PDF Ödev' };
  if (isKelimeAssignment(assignment)) return { kind: 'kelime', label: 'Kelimelik' };
  if (assignment?.type === 'dogruYanlis') return { kind: 'homework', label: 'Doğru / Yanlış' };
  if (assignment?.type === 'bosluk') return { kind: 'homework', label: 'Boşluk Doldurma' };
  if (assignment?.type === 'coktanSecmeli') return { kind: 'homework', label: 'Çoktan Seçmeli' };
  return { kind: 'homework', label: 'Ödev' };
};

const getStatusLabel = (status: ParentHomeworkStatus): string => {
  switch (status) {
    case 'completed':
      return 'Yapıldı';
    case 'in_progress':
      return 'Devam Ediyor';
    case 'overdue':
      return 'Yapılmadı';
    case 'pending':
    default:
      return 'Bekliyor';
  }
};

export interface BuildParentHomeworkOptions {
  assignments: any[];
  hwProgress: Record<string, any> | any[] | null | undefined;
  gkAssignments?: any[];
  gkProgress?: Record<string, any> | any[] | null | undefined;
  student: ParentHomeworkStudentRef;
  sortOrder?: 'desc' | 'asc';
  todayIso?: string;
}

/**
 * Builds the strictly student-isolated, chronologically ordered homework list & summary metrics
 * for the Parent Portal view.
 */
export const buildParentHomeworkData = ({
  assignments,
  hwProgress,
  gkAssignments = [],
  gkProgress = {},
  student,
  sortOrder = 'desc',
  todayIso = toLocalIsoDate(),
}: BuildParentHomeworkOptions): {
  rows: ParentHomeworkRow[];
  summary: ParentHomeworkSummary;
} => {
  const rows: ParentHomeworkRow[] = [];
  const safeAssignments = Array.isArray(assignments) ? assignments : [];

  for (const asgn of safeAssignments) {
    if (!asgn || !asgn.id) continue;
    const prog = findStudentHomeworkProgress(String(asgn.id), hwProgress, student);
    if (!doesAssignmentBelongToStudent(asgn, student, prog)) continue;

    const { kind, label: kindLabel } = getKindAndLabel(asgn);
    const isPdf = kind === 'pdf';
    const isCompleted = Boolean(prog?.completed);
    const dueDateStr = asgn.dueDate ? String(asgn.dueDate).split('T')[0] : '';
    const isExpired = Boolean(dueDateStr && dueDateStr < todayIso);

    let totalQuestions = 0;
    let completedCount = 0;
    let completionPercent = 0;
    let correctCount = 0;
    let incorrectCount = 0;
    let unansweredCount = 0;
    let attemptsCount = 0;
    let correctPercent: number | null = null;
    let incorrectPercent: number | null = null;
    let unansweredPercent: number | null = null;
    let hasInteractiveKey = true;

    if (isPdf) {
      const pdfFields: PdfInteractiveField[] = Array.isArray(asgn.pdfFields)
        ? asgn.pdfFields
        : Array.isArray(asgn.questions)
          ? asgn.questions
          : [];
      const hasAnswersObj = Boolean(prog?.pdfAnswers && Object.keys(prog.pdfAnswers).length > 0);
      const pdfGrading = hasAnswersObj ? evaluatePdfAnswers(pdfFields, prog.pdfAnswers) : null;

      if (pdfFields.length === 0) {
        hasInteractiveKey = false;
        totalQuestions = 0;
        completedCount = isCompleted ? 1 : 0;
        completionPercent = isCompleted ? 100 : 0;
      } else if (pdfGrading) {
        const gradable = pdfGrading.gradableCount;
        hasInteractiveKey = gradable > 0;
        totalQuestions = gradable > 0 ? gradable : pdfFields.length;
        completedCount = isCompleted
          ? pdfFields.length
          : Math.min(pdfFields.length, Number(prog?.answeredCount ?? pdfGrading.answeredFields));
        completionPercent = Math.min(100, Math.round((completedCount / pdfFields.length) * 100));

        if (gradable > 0) {
          correctCount = pdfGrading.correctCount;
          incorrectCount = pdfGrading.incorrectCount;
          unansweredCount = pdfGrading.unansweredCount;
          attemptsCount = correctCount + incorrectCount;
          correctPercent = Math.min(100, Math.round((correctCount / gradable) * 100));
          incorrectPercent = Math.min(100, Math.round((incorrectCount / gradable) * 100));
          unansweredPercent = Math.max(0, 100 - correctPercent - incorrectPercent);
        } else {
          correctCount = 0;
          incorrectCount = 0;
          unansweredCount = Math.max(0, pdfFields.length - pdfGrading.answeredFields);
        }
      } else {
        const summaryFallback = prog?.pdfScoreSummary;
        totalQuestions = Number(summaryFallback?.gradableCount || pdfFields.length || prog?.totalItems || 0);
        hasInteractiveKey = Number(summaryFallback?.gradableCount || 0) > 0;
        if (summaryFallback && hasInteractiveKey) {
          correctCount = Number(summaryFallback.correctCount || 0);
          incorrectCount = Number(summaryFallback.incorrectCount || 0);
          unansweredCount = Number(summaryFallback.unansweredCount || 0);
          attemptsCount = correctCount + incorrectCount;
          correctPercent = Math.min(100, Math.round((correctCount / totalQuestions) * 100));
          incorrectPercent = Math.min(100, Math.round((incorrectCount / totalQuestions) * 100));
          unansweredPercent = Math.max(0, 100 - correctPercent - incorrectPercent);
        }
        completedCount = isCompleted ? pdfFields.length : Number(prog?.answeredCount || 0);
        completionPercent =
          pdfFields.length > 0
            ? Math.min(100, Math.round((completedCount / pdfFields.length) * 100))
            : isCompleted
              ? 100
              : 0;
      }
    } else {
      const qLen = Array.isArray(asgn.questions)
        ? asgn.questions.length
        : Array.isArray(asgn.words)
          ? asgn.words.length
          : Number(prog?.totalItems || 0);
      totalQuestions = qLen;
      correctCount = Math.max(0, Number(prog?.correctCount || 0));
      incorrectCount = Math.max(0, Number(prog?.incorrectCount || 0));
      attemptsCount = correctCount + incorrectCount;

      const remainingLen = Array.isArray(prog?.remainingIndices)
        ? prog.remainingIndices.length
        : isCompleted
          ? 0
          : totalQuestions;
      completedCount = Math.max(0, totalQuestions - remainingLen);
      completionPercent =
        totalQuestions > 0
          ? Math.min(100, Math.round((completedCount / totalQuestions) * 100))
          : isCompleted
            ? 100
            : 0;
      unansweredCount = isCompleted ? 0 : Math.max(0, totalQuestions - completedCount);

      if (attemptsCount > 0) {
        correctPercent = Math.min(100, Math.round((correctCount / attemptsCount) * 100));
        incorrectPercent = Math.max(0, 100 - correctPercent);
        unansweredPercent = 0;
      } else if (isCompleted && totalQuestions > 0) {
        correctPercent = 100;
        incorrectPercent = 0;
        unansweredPercent = 0;
      }
    }

    const hasStarted = Boolean(
      prog &&
        (isCompleted ||
          correctCount > 0 ||
          incorrectCount > 0 ||
          (prog.pdfAnswers && Object.keys(prog.pdfAnswers).length > 0) ||
          Boolean(prog.studentNote) ||
          (totalQuestions > 0 && completedCount > 0))
    );

    const status: ParentHomeworkStatus = isCompleted
      ? 'completed'
      : hasStarted
        ? 'in_progress'
        : isExpired
          ? 'overdue'
          : 'pending';

    const sortTimestamp =
      parseTimestamp(asgn.createdAt) ||
      parseTimestamp(asgn.dueDate) ||
      parseTimestamp(prog?.updatedAt) ||
      0;

    rows.push({
      id: String(asgn.id),
      kind,
      kindLabel,
      title: String(asgn.title || asgn.subject || kindLabel).trim(),
      subject: asgn.subject ? String(asgn.subject).trim() : undefined,
      description: asgn.description ? String(asgn.description).trim() : undefined,
      createdAt: asgn.createdAt ? String(asgn.createdAt) : undefined,
      dueDate: asgn.dueDate ? String(asgn.dueDate) : undefined,
      completedAt: hasStarted && prog?.updatedAt ? String(prog.updatedAt) : undefined,
      sortTimestamp,
      status,
      statusLabel: getStatusLabel(status),
      isDone: isCompleted,
      totalQuestions,
      completedCount,
      completionPercent: isCompleted ? 100 : completionPercent,
      correctCount,
      incorrectCount,
      unansweredCount,
      attemptsCount,
      correctPercent,
      incorrectPercent,
      unansweredPercent,
      hasInteractiveKey,
      studentNote: prog?.studentNote ? String(prog.studentNote).trim() : undefined,
    });
  }

  // Also include Genel Kültür tests assigned specifically to this student/class
  const safeGkAssignments = Array.isArray(gkAssignments) ? gkAssignments : [];
  const gkProgMap =
    gkProgress && typeof gkProgress === 'object' && !Array.isArray(gkProgress) ? gkProgress : null;
  const gkProgList = Array.isArray(gkProgress)
    ? gkProgress
    : gkProgMap
      ? Object.values(gkProgMap)
      : [];
  const studentAliases = buildStudentAliases(student);
  const normAliasSet = new Set(studentAliases.map((a) => normalizeClassToken(a)).filter(Boolean));
  const childClsNorm = normalizeClassToken(student.classLevel);

  for (const gk of safeGkAssignments) {
    if (!gk || !gk.id) continue;
    let applies = false;
    if (gk.targetType === 'class' && gk.targetClass) {
      applies = Boolean(childClsNorm && normalizeClassToken(gk.targetClass) === childClsNorm);
    } else if (gk.targetType === 'student' && gk.targetStudent) {
      const targetNorm = normalizeClassToken(gk.targetStudent);
      applies =
        normAliasSet.has(targetNorm) || isSameStudent(String(gk.targetStudent), student.name);
    }
    if (!applies) continue;

    let gkProg: any = null;
    if (gkProgMap && gk.testId) {
      for (const alias of studentAliases) {
        if (gkProgMap[`${alias}_${gk.testId}`]) {
          gkProg = gkProgMap[`${alias}_${gk.testId}`];
          break;
        }
      }
    }
    if (!gkProg) {
      gkProg =
        gkProgList.find((p: any) => {
          if (!p) return false;
          const matchTest =
            (gk.testId && String(p.testId || '') === String(gk.testId)) ||
            String(p.assignmentId || '') === String(gk.id);
          if (!matchTest) return false;
          const pStuId = String(p.studentId || p.userId || '').trim();
          if (pStuId && normAliasSet.has(normalizeClassToken(pStuId))) return true;
          const pStuName = String(p.studentName || p.userName || '').trim();
          return Boolean(pStuName && isSameStudent(pStuName, student.name));
        }) || null;
    }

    const isDone = Boolean(gkProg);
    const dueDateStr = gk.dueDate ? String(gk.dueDate).split('T')[0] : '';
    const isExpired = Boolean(dueDateStr && dueDateStr < todayIso);
    const rawScore = isDone && Number.isFinite(Number(gkProg.score)) ? Math.round(Number(gkProg.score)) : null;
    const totalQ = Number(gkProg?.totalQuestions || gk.questionCount || 0);
    const correctCount =
      isDone && totalQ > 0 && rawScore !== null
        ? Math.round((rawScore / 100) * totalQ)
        : 0;
    const incorrectCount =
      isDone && totalQ > 0 && rawScore !== null
        ? Math.max(0, totalQ - correctCount)
        : 0;

    const status: ParentHomeworkStatus = isDone ? 'completed' : isExpired ? 'overdue' : 'pending';
    const sortTimestamp =
      parseTimestamp(gk.createdAt) ||
      parseTimestamp(gk.dueDate) ||
      parseTimestamp(gkProg?.completedAt) ||
      0;

    rows.push({
      id: `gk_${gk.id}`,
      kind: 'gk',
      kindLabel: 'Genel Kültür',
      title: String(gk.testTitle || gk.title || 'Genel Kültür Testi').trim(),
      subject: 'Genel Kültür',
      createdAt: gk.createdAt ? String(gk.createdAt) : undefined,
      dueDate: gk.dueDate ? String(gk.dueDate) : undefined,
      completedAt: gkProg?.completedAt ? String(gkProg.completedAt) : undefined,
      sortTimestamp,
      status,
      statusLabel: getStatusLabel(status),
      isDone,
      totalQuestions: totalQ,
      completedCount: isDone ? totalQ || 1 : 0,
      completionPercent: isDone ? 100 : 0,
      correctCount,
      incorrectCount,
      unansweredCount: 0,
      attemptsCount: totalQ > 0 && isDone ? totalQ : 0,
      correctPercent: rawScore,
      incorrectPercent: rawScore !== null ? Math.max(0, 100 - rawScore) : null,
      unansweredPercent: rawScore !== null ? 0 : null,
      hasInteractiveKey: true,
    });
  }

  // Chronological sort
  rows.sort((a, b) => {
    if (a.sortTimestamp !== b.sortTimestamp) {
      return sortOrder === 'asc' ? a.sortTimestamp - b.sortTimestamp : b.sortTimestamp - a.sortTimestamp;
    }
    return a.title.localeCompare(b.title, 'tr');
  });

  // Aggregate summary
  let completed = 0;
  let inProgress = 0;
  let overdue = 0;
  let pending = 0;
  let totalCorrect = 0;
  let totalIncorrect = 0;
  let totalAttempts = 0;
  const accuracySamples: number[] = [];

  for (const r of rows) {
    if (r.status === 'completed') completed += 1;
    else if (r.status === 'in_progress') inProgress += 1;
    else if (r.status === 'overdue') overdue += 1;
    else pending += 1;

    if (r.attemptsCount > 0) {
      totalCorrect += r.correctCount;
      totalIncorrect += r.incorrectCount;
      totalAttempts += r.attemptsCount;
    } else if (r.correctPercent !== null && (r.isDone || r.status === 'in_progress')) {
      accuracySamples.push(r.correctPercent);
    }
  }

  const total = rows.length;
  const notDone = total - completed;
  const completionRate = total > 0 ? Math.round((completed / total) * 100) : null;

  let overallCorrectPercent: number | null = null;
  let overallIncorrectPercent: number | null = null;
  if (totalAttempts > 0) {
    overallCorrectPercent = Math.min(100, Math.round((totalCorrect / totalAttempts) * 100));
    overallIncorrectPercent = Math.max(0, 100 - overallCorrectPercent);
  } else if (accuracySamples.length > 0) {
    overallCorrectPercent = Math.round(
      accuracySamples.reduce((acc, v) => acc + v, 0) / accuracySamples.length
    );
    overallIncorrectPercent = Math.max(0, 100 - overallCorrectPercent);
  }

  return {
    rows,
    summary: {
      total,
      completed,
      inProgress,
      overdue,
      pending,
      notDone,
      completionRate,
      totalCorrect,
      totalIncorrect,
      totalAttempts,
      overallCorrectPercent,
      overallIncorrectPercent,
    },
  };
};
