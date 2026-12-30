import { extractStudentNoAndName, isSameStudent, normStudentIdentityStr } from '../lib/utils';

export interface StoredTaskEvaluation {
  status: 'YAPTI' | 'YAPMADI' | 'YAPAMADI' | null;
  score: number | null;
  evaluator?: string | null;
  date?: string | null;
  reason?: string | null;
  remedialProblem?: string | null;
  remedialTask?: string | null;
  successDescription?: string | null;
}

const KNOWN_CATEGORY_ALIASES: Record<string, string> = {
  'VERIMLI ZAMAN KULLANMA': 'VERIMLI ZAMAN KULLANIMI',
  'VERIMLI ZAMAN YONETIMI': 'VERIMLI ZAMAN KULLANIMI',
};

/**
 * Normalizes a Değerler Eğitimi category title across Unicode NFC/NFD forms,
 * Turkish dotted/dotless İ/I variations, and extra whitespace.
 */
export const normalizeEvalCategoryKey = (category: unknown): string => {
  const cleaned = String(category || '')
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleUpperCase('tr-TR')
    .replace(/İ/g, 'I')
    .replace(/I\u0307/g, 'I')
    .replace(/Ğ/g, 'G')
    .replace(/Ü/g, 'U')
    .replace(/Ş/g, 'S')
    .replace(/Ö/g, 'O')
    .replace(/Ç/g, 'C');
  return KNOWN_CATEGORY_ALIASES[cleaned] || cleaned;
};

/**
 * Produces a Firestore-safe document ID while preserving existing student roster keys.
 */
export const getEvaluationDocId = (studentName: string): string => {
  const trimmed = String(studentName || '').trim();
  if (!trimmed) return '';
  return trimmed.replace(/\//g, '-');
};

const isPlainObject = (v: unknown): v is Record<string, any> =>
  Boolean(v && typeof v === 'object' && !Array.isArray(v));

/**
 * Converts a category map (either plain object `{ "0": ... }` or legacy array `[...]`)
 * into a clean string-indexed object map.
 */
const normalizeCategoryTaskMap = (raw: unknown): Record<string, any> => {
  if (!raw) return {};
  const result: Record<string, any> = {};
  if (Array.isArray(raw)) {
    raw.forEach((item, idx) => {
      if (item && typeof item === 'object') {
        result[String(idx)] = item;
      }
    });
    return result;
  }
  if (isPlainObject(raw)) {
    Object.entries(raw).forEach(([k, v]) => {
      if (v !== undefined && v !== null && typeof v === 'object') {
        result[String(k)] = v;
      }
    });
  }
  return result;
};

const hasMeaningfulTaskEval = (ev: any): boolean => {
  if (!ev || typeof ev !== 'object') return false;
  return Boolean(
    (ev.status !== undefined && ev.status !== null && ev.status !== '') ||
      (ev.score !== undefined && ev.score !== null && ev.score !== '')
  );
};

const parseIsoMs = (iso: unknown): number => {
  if (!iso || typeof iso !== 'string') return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
};

/**
 * Deep-merges two single-student evaluation records (`category -> taskIdx -> eval`).
 * Never allows a partial/legacy record to wipe sibling categories or newer task edits.
 */
export const deepMergeStudentEvaluation = (
  base: Record<string, any> | null | undefined,
  incoming: Record<string, any> | null | undefined,
  options?: { preferIncoming?: boolean }
): Record<string, any> => {
  const preferIncoming = options?.preferIncoming !== false;
  const result: Record<string, any> = {};

  const applyRecord = (rec: Record<string, any> | null | undefined, isIncoming: boolean) => {
    if (!isPlainObject(rec)) return;
    Object.entries(rec).forEach(([catKey, catVal]) => {
      if (!catVal || typeof catVal !== 'object') return;
      const incomingMap = normalizeCategoryTaskMap(catVal);
      if (!result[catKey]) {
        result[catKey] = { ...incomingMap };
        return;
      }
      const existingMap = { ...result[catKey] };
      Object.entries(incomingMap).forEach(([tKey, tVal]) => {
        const prevVal = existingMap[tKey];
        if (!prevVal) {
          existingMap[tKey] = tVal;
          return;
        }
        if (isIncoming && preferIncoming) {
          existingMap[tKey] = tVal;
          return;
        }
        // When not unconditionally preferring incoming (e.g., merging fallback / legacy docs):
        // keep whichever entry is meaningful and newer.
        const prevMeaningful = hasMeaningfulTaskEval(prevVal);
        const nextMeaningful = hasMeaningfulTaskEval(tVal);
        if (!prevMeaningful && nextMeaningful) {
          existingMap[tKey] = tVal;
        } else if (prevMeaningful && nextMeaningful) {
          if (parseIsoMs(tVal.date) > parseIsoMs(prevVal.date)) {
            existingMap[tKey] = tVal;
          }
        }
      });
      result[catKey] = existingMap;
    });
  };

  applyRecord(base, false);
  applyRecord(incoming, true);
  return result;
};

const isCompatibleStudentEvalKey = (candidateKey: string, targetStudent: string): boolean => {
  if (isSameStudent(candidateKey, targetStudent)) return true;
  const cand = extractStudentNoAndName(candidateKey);
  const target = extractStudentNoAndName(targetStudent);
  const candPure = normStudentIdentityStr(cand.name);
  const targetPure = normStudentIdentityStr(target.name);
  if (!candPure || !targetPure || candPure !== targetPure) return false;
  // Reject if both have distinct explicit student numbers; allow if one side lacks a number prefix
  if (cand.no && target.no && cand.no !== target.no) return false;
  return true;
};

/**
 * Resolves a student's complete evaluation record across exact key, sanitized doc ID,
 * and compatible aliases (e.g. `"245 - MEDİNE NUR TAN"` vs `"MEDİNE NUR TAN"`).
 */
export const getStudentEvaluationRecord = (
  evaluations: Record<string, any> | null | undefined,
  studentName: string | null | undefined
): Record<string, any> => {
  if (!isPlainObject(evaluations) || !studentName) return {};
  const exactDocId = getEvaluationDocId(studentName);
  let merged: Record<string, any> = {};

  // First merge any compatible alias keys (lowest precedence)
  Object.entries(evaluations).forEach(([key, val]) => {
    if (!isPlainObject(val)) return;
    if (key === studentName || key === exactDocId) return;
    if (isCompatibleStudentEvalKey(key, studentName)) {
      merged = deepMergeStudentEvaluation(merged, val, { preferIncoming: false });
    }
  });

  // Then apply sanitized docId and exact studentName (highest precedence)
  if (exactDocId && exactDocId !== studentName && isPlainObject(evaluations[exactDocId])) {
    merged = deepMergeStudentEvaluation(merged, evaluations[exactDocId], { preferIncoming: true });
  }
  if (isPlainObject(evaluations[studentName])) {
    merged = deepMergeStudentEvaluation(merged, evaluations[studentName], { preferIncoming: true });
  }

  return merged;
};

/**
 * Resolves all task evaluations for a given category, handling NFC/NFD Turkish İ/I,
 * whitespace, or known legacy category title variants.
 */
export const getCategoryEvaluations = (
  studentEvals: Record<string, any> | null | undefined,
  category: string
): Record<string, any> => {
  if (!isPlainObject(studentEvals) || !category) return {};
  const targetNorm = normalizeEvalCategoryKey(category);
  let merged: Record<string, any> = {};

  // Merge any normalized-alias category keys first
  Object.entries(studentEvals).forEach(([k, v]) => {
    if (k === category) return;
    if (normalizeEvalCategoryKey(k) === targetNorm) {
      const normalizedMap = normalizeCategoryTaskMap(v);
      Object.entries(normalizedMap).forEach(([tKey, tVal]) => {
        if (!merged[tKey] || (!hasMeaningfulTaskEval(merged[tKey]) && hasMeaningfulTaskEval(tVal))) {
          merged[tKey] = tVal;
        }
      });
    }
  });

  // Exact category key takes highest precedence
  if (studentEvals[category]) {
    const exactMap = normalizeCategoryTaskMap(studentEvals[category]);
    Object.entries(exactMap).forEach(([tKey, tVal]) => {
      merged[tKey] = tVal;
    });
  }

  return merged;
};

/**
 * Reads a single task evaluation safely across numeric/string index keys and normalized category aliases.
 */
export const getTaskEvaluation = (
  evaluationsOrStudentRecord: Record<string, any> | null | undefined,
  category: string,
  taskIdx: number,
  studentName?: string
): StoredTaskEvaluation => {
  const studentRecord = studentName
    ? getStudentEvaluationRecord(evaluationsOrStudentRecord, studentName)
    : evaluationsOrStudentRecord || {};
  const catMap = getCategoryEvaluations(studentRecord, category);
  const raw = catMap[String(taskIdx)] ?? catMap[taskIdx];
  if (!raw || typeof raw !== 'object') {
    return { status: null, score: null };
  }
  return {
    status: raw.status ?? null,
    score: raw.score ?? null,
    evaluator: raw.evaluator ?? null,
    date: raw.date ?? null,
    reason: raw.reason ?? null,
    remedialProblem: raw.remedialProblem ?? null,
    remedialTask: raw.remedialTask ?? null,
    successDescription: raw.successDescription ?? null,
  };
};

export interface BuildTaskEvalMutationParams {
  prevStudentRecord: Record<string, any> | null | undefined;
  category: string;
  taskIdx: number;
  field: 'status' | 'score' | 'reason' | 'remedialProblem' | 'remedialTask' | string;
  value: any;
  evaluatorName: string;
  nowIso?: string;
  successDescriptions?: Record<string | number, string>;
  remedialProblems?: Record<string | number, string>;
  remedialTasks?: Record<string | number, string>;
  uncompletedReasons?: Record<string | number, string>;
}

const resolveTextForLevel = (
  map: Record<string | number, string> | undefined,
  score: number | null
): string | null => {
  if (!map || score === null || score === undefined) return null;
  const val = map[score] ?? map[String(score)];
  return typeof val === 'string' && val.trim() ? val.trim() : null;
};

/**
 * Pure, synchronous mutation builder for ARİF Değerlendirme tasks.
 * Computes both the next in-memory student record and a minimal, undefined-free
 * Firestore merge patch (`{ [category]: { [String(taskIdx)]: nextTaskEval } }`).
 */
export const buildTaskEvaluationMutation = ({
  prevStudentRecord,
  category,
  taskIdx,
  field,
  value,
  evaluatorName,
  nowIso = new Date().toISOString(),
  successDescriptions,
  remedialProblems,
  remedialTasks,
  uncompletedReasons,
}: BuildTaskEvalMutationParams): {
  nextStudentRecord: Record<string, any>;
  nextTaskEval: StoredTaskEvaluation;
  firestorePatch: Record<string, Record<string, StoredTaskEvaluation>>;
} => {
  const safeStudent: Record<string, any> = isPlainObject(prevStudentRecord)
    ? { ...prevStudentRecord }
    : {};
  const existingCatMap = getCategoryEvaluations(safeStudent, category);
  const idxKey = String(taskIdx);
  const prevTaskRaw = existingCatMap[idxKey];
  const currentTaskEval: StoredTaskEvaluation = {
    status: prevTaskRaw?.status ?? null,
    score: prevTaskRaw?.score ?? null,
    evaluator: prevTaskRaw?.evaluator ?? null,
    date: prevTaskRaw?.date ?? null,
    reason: prevTaskRaw?.reason ?? null,
    remedialProblem: prevTaskRaw?.remedialProblem ?? null,
    remedialTask: prevTaskRaw?.remedialTask ?? null,
    successDescription: prevTaskRaw?.successDescription ?? null,
  };

  const safeEvaluator = String(evaluatorName || '').trim() || 'Öğretmen';
  let nextTaskEval: StoredTaskEvaluation;

  if (field === 'status' && (value === null || value === undefined || value === '')) {
    // Clearing status resets the entire task evaluation cleanly
    nextTaskEval = {
      status: null,
      score: null,
      evaluator: null,
      date: null,
      reason: null,
      remedialProblem: null,
      remedialTask: null,
      successDescription: null,
    };
  } else if (field === 'score' && (value === null || value === undefined || value === '')) {
    nextTaskEval = {
      ...currentTaskEval,
      score: null,
      reason: null,
      remedialProblem: null,
      remedialTask: null,
      successDescription: null,
      evaluator: currentTaskEval.evaluator || safeEvaluator,
      date: nowIso,
    };
  } else {
    nextTaskEval = {
      ...currentTaskEval,
      [field]: value ?? null,
    };

    if (field === 'status') {
      nextTaskEval.evaluator = safeEvaluator;
      nextTaskEval.date = nowIso;
    } else if (field === 'score') {
      if (!nextTaskEval.status) {
        nextTaskEval.status = 'YAPTI';
      }
      nextTaskEval.evaluator = safeEvaluator;
      nextTaskEval.date = nowIso;
    } else if (field === 'reason' || field === 'remedialProblem' || field === 'remedialTask') {
      nextTaskEval.evaluator = safeEvaluator;
      nextTaskEval.date = nowIso;
    }

    // Keep resolved rubric descriptions in sync with status + score (without overwriting explicit custom text)
    if (field === 'status' || field === 'score') {
      const numericScore =
        nextTaskEval.score !== null && nextTaskEval.score !== undefined
          ? Number(nextTaskEval.score)
          : null;
      const validScore = numericScore !== null && Number.isFinite(numericScore) ? numericScore : null;
      nextTaskEval.score = validScore;

      if (nextTaskEval.status === 'YAPTI') {
        nextTaskEval.successDescription = resolveTextForLevel(successDescriptions, validScore);
        nextTaskEval.reason = null;
        nextTaskEval.remedialProblem = null;
        nextTaskEval.remedialTask = null;
      } else if (nextTaskEval.status === 'YAPMADI') {
        nextTaskEval.reason = resolveTextForLevel(uncompletedReasons, validScore);
        nextTaskEval.successDescription = null;
        nextTaskEval.remedialProblem = null;
        nextTaskEval.remedialTask = null;
      } else if (nextTaskEval.status === 'YAPAMADI') {
        nextTaskEval.remedialProblem = resolveTextForLevel(remedialProblems, validScore);
        nextTaskEval.remedialTask = resolveTextForLevel(remedialTasks, validScore);
        nextTaskEval.successDescription = null;
        nextTaskEval.reason = null;
      }
    }
  }

  // Guarantee zero `undefined` values for Firestore
  const sanitizedTaskEval: StoredTaskEvaluation = {
    status: nextTaskEval.status ?? null,
    score: nextTaskEval.score ?? null,
    evaluator: nextTaskEval.evaluator ?? null,
    date: nextTaskEval.date ?? null,
    reason: nextTaskEval.reason ?? null,
    remedialProblem: nextTaskEval.remedialProblem ?? null,
    remedialTask: nextTaskEval.remedialTask ?? null,
    successDescription: nextTaskEval.successDescription ?? null,
  };

  const nextCatMap = {
    ...existingCatMap,
    [idxKey]: sanitizedTaskEval,
  };

  safeStudent[category] = nextCatMap;

  return {
    nextStudentRecord: safeStudent,
    nextTaskEval: sanitizedTaskEval,
    firestorePatch: {
      [category]: {
        [idxKey]: sanitizedTaskEval,
      },
    },
  };
};
