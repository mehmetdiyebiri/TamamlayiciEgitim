import test from 'node:test';
import assert from 'node:assert/strict';
import { buildParentHomeworkData } from '../parentHomeworkView';

const sampleAssignments = [
  {
    id: 'hw_6a_1',
    title: '6-A Matematik Testi',
    type: 'coktanSecmeli',
    classes: ['6-A'],
    dueDate: '2026-12-20',
    createdAt: '2026-12-10T09:00:00Z',
    questions: [{ q: '1' }, { q: '2' }, { q: '3' }, { q: '4' }],
  },
  {
    id: 'hw_6a_2',
    title: '6-A Kelimelik Paketi',
    type: 'kelime',
    classes: ['6-A'],
    dueDate: '2026-12-28',
    createdAt: '2026-12-22T09:00:00Z',
    questions: [{ word: 'a' }, { word: 'b' }, { word: 'c' }, { word: 'd' }, { word: 'e' }],
  },
  {
    id: 'hw_6a_only_veli',
    title: 'Özel Çalışma - Veli',
    type: 'bosluk',
    classes: ['6-A'],
    targetType: 'student',
    targetStudent: '105 - Veli Kaya',
    dueDate: '2026-12-26',
    createdAt: '2026-12-21T09:00:00Z',
    questions: [{ q: '1' }, { q: '2' }],
  },
  {
    id: 'hw_7b_1',
    title: '7-B Fen Ödevi',
    type: 'coktanSecmeli',
    classes: ['7-B'],
    dueDate: '2026-12-29',
    createdAt: '2026-12-23T09:00:00Z',
    questions: [{ q: '1' }, { q: '2' }],
  },
  {
    id: 'hw_pdf_6a',
    title: '6-A PDF Değerlendirme',
    type: 'pdf',
    classes: ['6-A'],
    dueDate: '2026-12-25',
    createdAt: '2026-12-18T09:00:00Z',
    pdfFields: [
      { id: 'f1', type: 'coktanSecmeli', pageNumber: 1, order: 1, correctOption: 'A' },
      { id: 'f2', type: 'coktanSecmeli', pageNumber: 1, order: 2, correctOption: 'B' },
      { id: 'f3', type: 'coktanSecmeli', pageNumber: 1, order: 3, correctOption: 'C' },
      { id: 'f4', type: 'coktanSecmeli', pageNumber: 1, order: 4, correctOption: 'D' },
    ],
  },
  {
    id: 'hw_orphan_no_target',
    title: 'Hedefsiz Kayıt',
    type: 'coktanSecmeli',
    createdAt: '2026-12-19T09:00:00Z',
    questions: [{ q: '1' }],
  },
];

const sampleProgress = {
  stu_ali_hw_6a_1: {
    userId: 'stu_ali',
    userName: '101 - Ali Demir',
    homeworkId: 'hw_6a_1',
    completed: true,
    remainingIndices: [],
    correctCount: 3,
    incorrectCount: 1,
    updatedAt: '2026-12-15T14:00:00Z',
  },
  stu_ali_hw_6a_2: {
    userId: 'stu_ali',
    userName: '101 - Ali Demir',
    homeworkId: 'hw_6a_2',
    completed: false,
    remainingIndices: [2, 3, 4],
    correctCount: 2,
    incorrectCount: 0,
    updatedAt: '2026-12-23T10:00:00Z',
  },
  stu_ali_hw_pdf_6a: {
    userId: 'stu_ali',
    userName: '101 - Ali Demir',
    homeworkId: 'hw_pdf_6a',
    completed: true,
    pdfAnswers: { f1: 'A', f2: 'B', f3: 'X', f4: '' },
    updatedAt: '2026-12-20T16:00:00Z',
  },
  stu_veli_hw_6a_1: {
    userId: 'stu_veli',
    userName: '105 - Veli Kaya',
    homeworkId: 'hw_6a_1',
    completed: false,
    remainingIndices: [0, 1, 2, 3],
    correctCount: 0,
    incorrectCount: 0,
  },
};

test('isolates assignments strictly per student and class', () => {
  const ali = buildParentHomeworkData({
    assignments: sampleAssignments,
    hwProgress: sampleProgress,
    student: { id: 'stu_ali', name: '101 - Ali Demir', classLevel: '6-A' },
    todayIso: '2026-12-24',
  });
  assert.deepEqual(
    ali.rows.map((r) => r.id),
    ['hw_6a_2', 'hw_pdf_6a', 'hw_6a_1']
  );

  const veli = buildParentHomeworkData({
    assignments: sampleAssignments,
    hwProgress: sampleProgress,
    student: { id: 'stu_veli', name: '105 - Veli Kaya', classLevel: '6-A' },
    todayIso: '2026-12-24',
  });
  assert.deepEqual(
    veli.rows.map((r) => r.id),
    ['hw_6a_2', 'hw_6a_only_veli', 'hw_pdf_6a', 'hw_6a_1']
  );
  // Veli must NOT see Ali's completion status or scores
  const veliMath = veli.rows.find((r) => r.id === 'hw_6a_1')!;
  assert.equal(veliMath.status, 'overdue');
  assert.equal(veliMath.correctCount, 0);
  assert.equal(veliMath.correctPercent, null);

  const ayse = buildParentHomeworkData({
    assignments: sampleAssignments,
    hwProgress: sampleProgress,
    student: { id: 'stu_ayse', name: '201 - Ayşe Yılmaz', classLevel: '7-B' },
    todayIso: '2026-12-24',
  });
  assert.deepEqual(
    ayse.rows.map((r) => r.id),
    ['hw_7b_1']
  );
});

test('computes accurate correct, incorrect, and unanswered percentages including PDF', () => {
  const ali = buildParentHomeworkData({
    assignments: sampleAssignments,
    hwProgress: sampleProgress,
    student: { id: 'stu_ali', name: '101 - Ali Demir', classLevel: '6-A' },
    todayIso: '2026-12-24',
  });

  const math = ali.rows.find((r) => r.id === 'hw_6a_1')!;
  assert.equal(math.status, 'completed');
  assert.equal(math.correctPercent, 75);
  assert.equal(math.incorrectPercent, 25);

  const kelime = ali.rows.find((r) => r.id === 'hw_6a_2')!;
  assert.equal(kelime.status, 'in_progress');
  assert.equal(kelime.completionPercent, 40);
  assert.equal(kelime.correctPercent, 100);
  assert.equal(kelime.incorrectPercent, 0);

  const pdf = ali.rows.find((r) => r.id === 'hw_pdf_6a')!;
  assert.equal(pdf.status, 'completed');
  assert.equal(pdf.correctCount, 2);
  assert.equal(pdf.incorrectCount, 1);
  assert.equal(pdf.unansweredCount, 1);
  assert.equal(pdf.correctPercent, 50);
  assert.equal(pdf.incorrectPercent, 25);
  assert.equal(pdf.unansweredPercent, 25);

  // Summary across Ali's assignments
  assert.equal(ali.summary.total, 3);
  assert.equal(ali.summary.completed, 2);
  assert.equal(ali.summary.inProgress, 1);
  assert.equal(ali.summary.totalCorrect, 7);
  assert.equal(ali.summary.totalIncorrect, 2);
  assert.equal(ali.summary.overallCorrectPercent, 78);
  assert.equal(ali.summary.overallIncorrectPercent, 22);
});

test('supports ascending chronological sorting and Genel Kültür tests', () => {
  const res = buildParentHomeworkData({
    assignments: sampleAssignments,
    hwProgress: sampleProgress,
    gkAssignments: [
      {
        id: 'gk1',
        testId: 't1',
        testTitle: 'Tarih Genel Kültür',
        targetType: 'class',
        targetClass: '6-A',
        createdAt: '2026-12-01T08:00:00Z',
        questionCount: 10,
      },
    ],
    gkProgress: {
      stu_ali_t1: {
        studentId: 'stu_ali',
        studentName: '101 - Ali Demir',
        testId: 't1',
        score: 80,
        completedAt: '2026-12-02T12:00:00Z',
      },
    },
    student: { id: 'stu_ali', name: '101 - Ali Demir', classLevel: '6-A' },
    sortOrder: 'asc',
    todayIso: '2026-12-24',
  });

  assert.deepEqual(
    res.rows.map((r) => r.id),
    ['gk_gk1', 'hw_6a_1', 'hw_pdf_6a', 'hw_6a_2']
  );
  assert.equal(res.rows[0].correctPercent, 80);
  assert.equal(res.rows[0].incorrectPercent, 20);
  assert.equal(res.rows[0].status, 'completed');
});
