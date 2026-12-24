export type PdfFieldType = 'bosluk' | 'eslestirme' | 'coktanSecmeli';

export interface PdfMatchingPair {
  id: string;
  left: string;
  right: string;
}

export interface PdfInteractiveField {
  id: string;
  order: number;
  pageNumber: number; // 1-based page number
  type: PdfFieldType;
  label: string;
  // For 'bosluk' (fill-in-the-blank)
  correctAnswer?: string;
  // For 'coktanSecmeli' (multiple choice key)
  options?: string[]; // e.g. ['A', 'B', 'C', 'D'] or ['A', 'B', 'C', 'D', 'E']
  correctOption?: string;
  // For 'eslestirme' (matching)
  pairs?: PdfMatchingPair[];
  // Optional pin location on the PDF page (0 - 100 percentages)
  pinX?: number;
  pinY?: number;
}

/**
 * Student answer value per field:
 * - 'bosluk': string
 * - 'coktanSecmeli': string (selected option label e.g. 'A')
 * - 'eslestirme': Record<string, string> mapping pair.id -> chosen right value
 */
export type PdfStudentAnswerValue = string | Record<string, string>;

export type PdfStudentAnswersMap = Record<string, PdfStudentAnswerValue>;

export interface PdfFieldGradeDetail {
  fieldId: string;
  order: number;
  label: string;
  type: PdfFieldType;
  pageNumber: number;
  answered: boolean;
  hasKey: boolean;
  isCorrect: boolean | null; // null if teacher left answer key blank (manual review)
  studentDisplay: string;
  expectedDisplay: string;
  subCorrect?: number;
  subTotal?: number;
}

export interface PdfGradingResult {
  totalFields: number;
  answeredFields: number;
  gradableCount: number; // Total gradable units (for matching, each pair is 1 unit; otherwise 1 unit)
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  accuracyPercent: number;
  details: PdfFieldGradeDetail[];
}

export const normalizeTrAnswer = (val: string | null | undefined): string =>
  String(val || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('tr-TR');

/**
 * Evaluates a student's answers against the teacher's interactive PDF fields.
 * Supports alternative blank answers separated by "/" or ";" (e.g. "elma / apple").
 */
export const evaluatePdfAnswers = (
  fields: PdfInteractiveField[] = [],
  answers: PdfStudentAnswersMap = {}
): PdfGradingResult => {
  const details: PdfFieldGradeDetail[] = [];
  let answeredFields = 0;
  let gradableCount = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;

  const sortedFields = [...fields].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  sortedFields.forEach((field, idx) => {
    const rawAns = answers?.[field.id];
    const orderNum = field.order || idx + 1;

    if (field.type === 'coktanSecmeli') {
      const selected = typeof rawAns === 'string' ? rawAns.trim() : '';
      const expected = String(field.correctOption || '').trim();
      const answered = selected.length > 0;
      const hasKey = expected.length > 0;
      if (answered) answeredFields++;

      let isCorrect: boolean | null = null;
      if (hasKey) {
        gradableCount++;
        if (!answered) {
          unansweredCount++;
          isCorrect = false;
        } else if (normalizeTrAnswer(selected) === normalizeTrAnswer(expected)) {
          correctCount++;
          isCorrect = true;
        } else {
          incorrectCount++;
          isCorrect = false;
        }
      }

      details.push({
        fieldId: field.id,
        order: orderNum,
        label: field.label || `Soru ${orderNum}`,
        type: field.type,
        pageNumber: field.pageNumber || 1,
        answered,
        hasKey,
        isCorrect,
        studentDisplay: selected || 'Boş',
        expectedDisplay: expected || 'Anahtar yok',
      });
      return;
    }

    if (field.type === 'bosluk') {
      const textVal = typeof rawAns === 'string' ? rawAns.trim() : '';
      const expectedRaw = String(field.correctAnswer || '').trim();
      const answered = textVal.length > 0;
      const hasKey = expectedRaw.length > 0;
      if (answered) answeredFields++;

      let isCorrect: boolean | null = null;
      if (hasKey) {
        gradableCount++;
        const acceptedList = expectedRaw
          .split(/[\/;|]+/)
          .map((s) => normalizeTrAnswer(s))
          .filter(Boolean);
        if (!answered) {
          unansweredCount++;
          isCorrect = false;
        } else if (acceptedList.includes(normalizeTrAnswer(textVal))) {
          correctCount++;
          isCorrect = true;
        } else {
          incorrectCount++;
          isCorrect = false;
        }
      }

      details.push({
        fieldId: field.id,
        order: orderNum,
        label: field.label || `Boşluk ${orderNum}`,
        type: field.type,
        pageNumber: field.pageNumber || 1,
        answered,
        hasKey,
        isCorrect,
        studentDisplay: textVal || 'Boş',
        expectedDisplay: expectedRaw || 'Öğretmen incelemesi',
      });
      return;
    }

    // 'eslestirme'
    const pairs = Array.isArray(field.pairs) ? field.pairs.filter((p) => p.left?.trim() && p.right?.trim()) : [];
    const ansObj: Record<string, string> =
      rawAns && typeof rawAns === 'object' && !Array.isArray(rawAns) ? (rawAns as Record<string, string>) : {};
    const matchedPairsCount = pairs.filter((p) => String(ansObj[p.id] || '').trim().length > 0).length;
    const answered = pairs.length > 0 && matchedPairsCount === pairs.length;
    if (matchedPairsCount > 0) answeredFields++;

    let pairCorrect = 0;
    pairs.forEach((p) => {
      gradableCount++;
      const chosen = String(ansObj[p.id] || '').trim();
      if (!chosen) {
        unansweredCount++;
      } else if (normalizeTrAnswer(chosen) === normalizeTrAnswer(p.right)) {
        pairCorrect++;
        correctCount++;
      } else {
        incorrectCount++;
      }
    });

    const studentPairsText = pairs
      .map((p) => `${p.left} → ${ansObj[p.id] || '?'}`)
      .join(' | ');
    const expectedPairsText = pairs
      .map((p) => `${p.left} → ${p.right}`)
      .join(' | ');

    details.push({
      fieldId: field.id,
      order: orderNum,
      label: field.label || `Eşleştirme ${orderNum}`,
      type: field.type,
      pageNumber: field.pageNumber || 1,
      answered,
      hasKey: pairs.length > 0,
      isCorrect: pairs.length > 0 ? pairCorrect === pairs.length : null,
      studentDisplay: studentPairsText || 'Boş',
      expectedDisplay: expectedPairsText || 'Anahtar yok',
      subCorrect: pairCorrect,
      subTotal: pairs.length,
    });
  });

  const accuracyPercent =
    gradableCount > 0 ? Math.min(100, Math.round((correctCount / gradableCount) * 100)) : 0;

  return {
    totalFields: sortedFields.length,
    answeredFields,
    gradableCount,
    correctCount,
    incorrectCount,
    unansweredCount,
    accuracyPercent,
    details,
  };
};
