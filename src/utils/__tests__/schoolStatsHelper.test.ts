import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeRegionalAggregateStats,
  computeSingleSchoolStats,
  doesRosterEntryMatchStudent,
  extractSchoolClassesMap,
  removeStudentFromClassesMap,
} from '../schoolStatsHelper';

describe('schoolStatsHelper', () => {
  it('extractSchoolClassesMap ignores reserved metadata keys, non-string object arrays, and normalizes legacy underscore keys', () => {
    const { classesMap, legacyUnderscoreKeys } = extractSchoolClassesMap({
      classOrder: ['5-A', '6-A'],
      studentGenders: { 'Ali Veli': 'E' },
      vicePrincipals: ['Müdür Yrd.'],
      tasks: [{ id: 1, title: 'Görev' }],
      customMetaArray: [{ id: 'x' }],
      _5A: ['10 - Ayşe Kaya'],
      '6-A': ['12 - Hewar Çetintaş', '59 - Suder Altıokka'],
    });

    assert.deepEqual(Object.keys(classesMap).sort(), ['5A', '6-A']);
    assert.deepEqual(classesMap['5A'], ['10 - Ayşe Kaya']);
    assert.deepEqual(classesMap['6-A'], ['12 - Hewar Çetintaş', '59 - Suder Altıokka']);
    assert.equal(legacyUnderscoreKeys.length, 1);
    assert.equal(legacyUnderscoreKeys[0].rawKey, '_5A');
    assert.equal(legacyUnderscoreKeys[0].cleanKey, '5A');
  });

  it('computeSingleSchoolStats excludes Nakil Gidenler and orphan student users whose class was deleted', () => {
    // Reproduces the exact İzzet Baysal ATL bug:
    // School has no active classes (only empty or Nakil Gidenler), yet an orphan "Deneme Öğrenci" user doc remains
    const emptySchoolStats = computeSingleSchoolStats({
      schoolData: {
        classOrder: [],
        'Nakil Gidenler': ['Eski Öğrenci'],
        vicePrincipals: [],
      },
      teacherConfig: { teachers: [] },
      users: [
        { id: 'admin1', role: 'admin', name: 'Okul Müdürü' },
        { id: 'stu1', role: 'student', name: 'Deneme Öğrenci', classLevel: '9-A' },
      ],
    });

    assert.equal(emptySchoolStats.classCount, 0);
    assert.equal(emptySchoolStats.studentCount, 0);
    assert.equal(emptySchoolStats.teacherCount, 0);

    // Active school with real classes, students, and Rahle-only students
    const activeStats = computeSingleSchoolStats({
      schoolData: {
        '6-A': ['12 - Hewar Çetintaş', '59 - Suder Altıokka'],
        '6-B': ['25 - Saba Yerlikaya'],
        rahleOnlyStudents: ['Hafız Adayı'],
        'Nakil Gidenler': ['Giden Öğrenci'],
      },
      teacherConfig: { teachers: ['Öğrt 1', 'Öğrt 2'] },
      users: [
        { id: 't1', role: 'teacher', name: 'Öğrt 1' },
        { id: 's1', role: 'student', name: 'Hewar Çetintaş', classLevel: '6-A' },
        { id: 's2', role: 'student', name: 'Suder Altıokka', classLevel: '6-A' },
        { id: 's3', role: 'student', name: 'Saba Yerlikaya', classLevel: '6-B' },
        { id: 's4', role: 'student', name: 'Hafız Adayı', isRahleOnly: true },
      ],
    });

    assert.equal(activeStats.classCount, 2);
    assert.equal(activeStats.studentCount, 4);
    assert.equal(activeStats.teacherCount, 2);
  });

  it('computeRegionalAggregateStats rolls up school counts cleanly into ilce and il totals', () => {
    const schools = [
      { id: 'bolu', name: 'BOLU', type: 'il' },
      { id: 'goynuk', name: 'GÖYNÜK', type: 'ilce', parentId: 'bolu' },
      { id: 'ok1', name: 'Ekinciler Ortaokulu', type: 'okul', parentId: 'bolu', districtId: 'goynuk' },
      { id: 'ok2', name: 'İzzet Baysal ATL', type: 'okul', parentId: 'bolu' },
    ];
    const agg = computeRegionalAggregateStats(schools, {
      ok1: { studentCount: 50, teacherCount: 3, classCount: 4 },
      ok2: { studentCount: 0, teacherCount: 0, classCount: 0 },
    });

    assert.deepEqual(agg.goynuk, { schoolCount: 1, studentCount: 50, teacherCount: 3, classCount: 4 });
    assert.deepEqual(agg.bolu, { schoolCount: 2, studentCount: 50, teacherCount: 3, classCount: 4 });
  });

  it('removeStudentFromClassesMap removes number-prefixed and formatted roster entries even when class key format differs or user doc is missing', () => {
    const classesMap = {
      '6-A': ['12 - Hewar Çetintaş', '59 - Suder Altıokka', '25 - Saba Yerlikaya'],
      '6-B': ['12 - Hewar Çetintaş', '76 - Aksa Pepele'],
    };

    // Case 1: explicit class "6A" matches "6-A" and removes "12 - Hewar Çetintaş" via plain name "Hewar Çetintaş" without touching 6-B
    const res1 = removeStudentFromClassesMap({
      classesMap,
      candidateNames: ['Hewar Çetintaş'],
      explicitClassName: '6A',
    });

    assert.deepEqual(res1.changedClassKeys, ['6-A']);
    assert.deepEqual(res1.removedEntries, ['12 - Hewar Çetintaş']);
    assert.deepEqual(res1.nextClasses['6-A'], ['59 - Suder Altıokka', '25 - Saba Yerlikaya']);
    assert.deepEqual(res1.nextClasses['6-B'], ['12 - Hewar Çetintaş', '76 - Aksa Pepele']);

    // Case 2: roster-only entry (user already deleted earlier) with full number-prefixed string
    assert.equal(doesRosterEntryMatchStudent('12 - Hewar Çetintaş', ['12 Hewar Çetintaş']), true);
    const res2 = removeStudentFromClassesMap({
      classesMap: { '6-A': ['12 - Hewar Çetintaş', '59 - Suder Altıokka'] },
      candidateNames: ['12 - Hewar Çetintaş'],
      explicitClassName: '6-A',
    });
    assert.deepEqual(res2.nextClasses['6-A'], ['59 - Suder Altıokka']);
  });
});
