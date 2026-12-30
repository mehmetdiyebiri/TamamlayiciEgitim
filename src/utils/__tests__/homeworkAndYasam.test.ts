import test from 'node:test';
import assert from 'node:assert/strict';
import {
  doesAssignmentApplyToStudent,
  doesTargetStudentMatch,
  normalizeHomeworkClassKey
} from '../../lib/utils';
import {
  YASAM_COMPETENCIES,
  canRoleEvaluateYasamCategory,
  generateMicroGoalFromObservation,
  getYasamCategoryEvaluatorRole,
  getYasamGoalSourceLabel,
  getYasamGoalSourceRole,
  mergeYasamObservationsByRole,
  type CompetencyObservationRecord
} from '../../data/yasamBecerileriData';

test('normalizeHomeworkClassKey folds Turkish characters and separators consistently', () => {
  assert.equal(normalizeHomeworkClassKey('6-B'), '6b');
  assert.equal(normalizeHomeworkClassKey('6_B'), '6b');
  assert.equal(normalizeHomeworkClassKey('_6-B'), '6b');
  assert.equal(normalizeHomeworkClassKey('6 B'), '6b');
  assert.equal(normalizeHomeworkClassKey('7-Ş'), '7s');
  assert.equal(normalizeHomeworkClassKey('8-İ'), '8i');
});

test('doesAssignmentApplyToStudent matches PDF class assignments across class format mismatches and targetClass fallback', () => {
  const pdfWithUnderscore = {
    id: 'hw_pdf_1',
    type: 'pdf',
    title: '6. Sınıf Deneme PDF',
    targetType: 'class',
    classes: ['6_B'],
    createdAt: '2026-10-10T10:00:00.000Z'
  };
  const pdfWithOnlyTargetClass = {
    id: 'hw_pdf_2',
    type: 'pdf',
    title: 'Sadece targetClass PDF',
    targetType: 'class',
    targetClass: '6-B',
    createdAt: '2026-10-10T10:00:00.000Z'
  };
  const studentDash = {
    id: 'stu_1',
    name: 'Ali Kaya',
    username: 'alikaya12',
    classLevel: '6-B',
    createdAt: '2026-09-01T00:00:00.000Z'
  };
  const studentMissingClassLevel = {
    id: 'stu_2',
    name: 'Ali Kaya',
    username: 'alikaya12',
    classLevel: ''
  };
  const classesMap = {
    '6_B': ['12 - Ali Kaya', '15 - Ayşe Demir'],
    '7_A': ['20 - Mehmet Yılmaz']
  };

  assert.equal(doesAssignmentApplyToStudent(pdfWithUnderscore, studentDash, undefined, classesMap), true);
  assert.equal(doesAssignmentApplyToStudent(pdfWithOnlyTargetClass, studentDash, undefined, classesMap), true);
  assert.equal(doesAssignmentApplyToStudent(pdfWithUnderscore, studentMissingClassLevel, undefined, classesMap), true);

  const otherClassStudent = {
    id: 'stu_3',
    name: 'Mehmet Yılmaz',
    username: 'mehmet20',
    classLevel: '7-A'
  };
  assert.equal(doesAssignmentApplyToStudent(pdfWithUnderscore, otherClassStudent, undefined, classesMap), false);
});

test('doesTargetStudentMatch & individual PDF assignment match numbered roster names and targetStudentId', () => {
  const individualPdf = {
    id: 'hw_pdf_stu',
    type: 'pdf',
    title: 'Bireysel PDF Ödevi',
    targetType: 'student',
    targetStudent: '12 - Ali Kaya',
    targetStudentId: 'stu_ali_12',
    classes: ['6-B']
  };

  const studentUnnumbered = {
    id: 'stu_ali_12',
    name: 'Ali Kaya',
    username: 'alikaya12',
    classLevel: '6_B'
  };
  const studentUnnumberedNoIdMatch = {
    id: 'other_id',
    name: 'Ali Kaya',
    username: 'alikaya12',
    classLevel: '6-B'
  };
  const differentNumberedStudent = {
    id: 'stu_ali_99',
    name: '99 - Ali Kaya',
    username: 'alikaya99',
    classLevel: '6-B'
  };

  assert.equal(doesTargetStudentMatch('12 - Ali Kaya', studentUnnumbered, 'stu_ali_12'), true);
  assert.equal(doesTargetStudentMatch('12 - Ali Kaya', studentUnnumberedNoIdMatch), true);
  assert.equal(doesTargetStudentMatch('12 - Ali Kaya', differentNumberedStudent), false);

  assert.equal(doesAssignmentApplyToStudent(individualPdf, studentUnnumbered), true);
  assert.equal(doesAssignmentApplyToStudent(individualPdf, studentUnnumberedNoIdMatch), true);
  assert.equal(doesAssignmentApplyToStudent(individualPdf, differentNumberedStudent), false);
});

test('doesAssignmentApplyToStudent preserves assignments where student has saved PDF draft progress', () => {
  const pdfHw = {
    id: 'hw_pdf_draft',
    type: 'pdf',
    targetType: 'class',
    classes: ['6-A']
  };
  const movedStudent = {
    id: 'stu_moved',
    name: 'Zeynep Ak',
    classLevel: '6-B'
  };
  const draftProgress = {
    completed: false,
    answeredCount: 3,
    pdfAnswers: { '1': 'A', '2': 'B', '3': 'C' }
  };

  assert.equal(doesAssignmentApplyToStudent(pdfHw, movedStudent, draftProgress), true);
});

test('Yaşam Becerileri role split enforces Parent (2 categories) vs Class Advisor (3 categories)', () => {
  assert.equal(getYasamCategoryEvaluatorRole('aile_hayatim'), 'parent');
  assert.equal(getYasamCategoryEvaluatorRole('kisisel_bakim'), 'parent');
  assert.equal(getYasamCategoryEvaluatorRole('iletisim_sosyal'), 'advisor');
  assert.equal(getYasamCategoryEvaluatorRole('yaraticilik_girisimcilik'), 'advisor');
  assert.equal(getYasamCategoryEvaluatorRole('surdurulebilir_yasam'), 'advisor');

  assert.equal(canRoleEvaluateYasamCategory('parent', 'aile_hayatim'), true);
  assert.equal(canRoleEvaluateYasamCategory('parent', 'kisisel_bakim'), true);
  assert.equal(canRoleEvaluateYasamCategory('parent', 'iletisim_sosyal'), false);
  assert.equal(canRoleEvaluateYasamCategory('parent', 'yaraticilik_girisimcilik'), false);
  assert.equal(canRoleEvaluateYasamCategory('parent', 'surdurulebilir_yasam'), false);

  assert.equal(canRoleEvaluateYasamCategory('advisor', 'aile_hayatim'), false);
  assert.equal(canRoleEvaluateYasamCategory('advisor', 'kisisel_bakim'), false);
  assert.equal(canRoleEvaluateYasamCategory('advisor', 'iletisim_sosyal'), true);
  assert.equal(canRoleEvaluateYasamCategory('advisor', 'yaraticilik_girisimcilik'), true);
  assert.equal(canRoleEvaluateYasamCategory('advisor', 'surdurulebilir_yasam'), true);
});

test('mergeYasamObservationsByRole prevents Parent and Class Advisor writes from overwriting each other', () => {
  const makeObs = (competencyId: string, status: CompetencyObservationRecord['currentStatus'], note: string): CompetencyObservationRecord => ({
    competencyId,
    currentStatus: status,
    observationDate: '2026-12-29',
    parentNote: note,
    studentView: '',
    history: [],
    updatedAt: '2026-12-29T10:00:00.000Z'
  });

  const existing: Record<string, CompetencyObservationRecord> = {
    ah_1: makeObs('ah_1', 'bagimsiz', 'Veli notu'),
    is_1: makeObs('is_1', 'birlikte', 'Rehber öğretmen notu')
  };

  // Parent tries to write ah_1 (allowed) and tampered is_1 (must be ignored!)
  const afterParentSave = mergeYasamObservationsByRole(
    existing,
    {
      ah_1: makeObs('ah_1', 'hatirlatmayla', 'Güncel veli notu'),
      is_1: makeObs('is_1', 'henuz_yapamiyor', 'Yetkisiz veli denemesi')
    },
    'parent'
  );

  assert.equal(afterParentSave.ah_1.currentStatus, 'hatirlatmayla');
  assert.equal(afterParentSave.ah_1.parentNote, 'Güncel veli notu');
  assert.equal(afterParentSave.is_1.currentStatus, 'birlikte');
  assert.equal(afterParentSave.is_1.parentNote, 'Rehber öğretmen notu');

  // Advisor tries to write is_1 (allowed) and tampered ah_1 (must be ignored!)
  const afterAdvisorSave = mergeYasamObservationsByRole(
    afterParentSave,
    {
      ah_1: makeObs('ah_1', 'gozlemlemedim', 'Yetkisiz öğretmen denemesi'),
      is_1: makeObs('is_1', 'bagimsiz', 'Güncel rehber öğretmen notu')
    },
    'advisor'
  );

  assert.equal(afterAdvisorSave.ah_1.currentStatus, 'hatirlatmayla');
  assert.equal(afterAdvisorSave.ah_1.parentNote, 'Güncel veli notu');
  assert.equal(afterAdvisorSave.is_1.currentStatus, 'bagimsiz');
  assert.equal(afterAdvisorSave.is_1.parentNote, 'Güncel rehber öğretmen notu');
});

test('generateMicroGoalFromObservation stamps assignedByRole matching category owner', () => {
  const parentComp = YASAM_COMPETENCIES.find((c) => c.id === 'ah_1')!;
  const advisorComp = YASAM_COMPETENCIES.find((c) => c.id === 'is_1')!;

  const parentGoal = generateMicroGoalFromObservation(parentComp, 'birlikte', '2026-12-29');
  const advisorGoal = generateMicroGoalFromObservation(advisorComp, 'hatirlatmayla', '2026-12-29');

  assert.equal(parentGoal.assignedByRole, 'parent');
  assert.equal(getYasamGoalSourceRole(parentGoal), 'parent');
  assert.equal(getYasamGoalSourceLabel(parentGoal), 'Veli Görevi');

  assert.equal(advisorGoal.assignedByRole, 'advisor');
  assert.equal(getYasamGoalSourceRole(advisorGoal), 'advisor');
  assert.equal(getYasamGoalSourceLabel(advisorGoal), 'Şube Rehber Öğretmeni Görevi');
});
