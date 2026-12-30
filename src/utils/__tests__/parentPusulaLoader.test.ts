import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  decodePusulaProfilesPayload,
  extractSingleStudentPusulaProfile,
} from '../parentPusulaLoader';

describe('parentPusulaLoader (profilesChunks & student matching)', () => {
  it('profilesChunks ve overflowDocCount parçalı Firestore yapısını eksiksiz birleştirir', () => {
    const rawProfiles = {
      '6-A_MEDİNE NUR TAN': {
        studentName: 'MEDİNE NUR TAN',
        className: '6-A',
        targetSchool: 'Fen Lisesi',
        exams: [
          {
            id: 'ex1',
            name: 'Türkiye Geneli Deneme 1',
            date: '2026-12-10',
            type: 'LGS',
            scores: { Türkçe: 16.5, Matematik: 14.0 },
            totalNet: 68.5,
            score: 382.4,
          },
        ],
        weeklyPlan: [],
        coachingNotes: [],
      },
    };
    const serialized = JSON.stringify(rawProfiles);
    const half = Math.ceil(serialized.length / 2);

    const decoded = decodePusulaProfilesPayload(
      {
        profilesChunks: [serialized.slice(0, half)],
        overflowDocCount: 1,
        deletedExams: [],
      },
      [{ profilesChunks: [serialized.slice(half)] }]
    );

    const student = extractSingleStudentPusulaProfile(decoded.profiles, {
      studentName: 'MEDİNE NUR TAN',
      className: '6-A',
    });

    assert.ok(student);
    assert.equal(student.exams.length, 1);
    assert.equal(student.exams[0].name, 'Türkiye Geneli Deneme 1');
    assert.equal(student.exams[0].totalNet, 68.5);
    assert.equal(student.targetSchool, 'Fen Lisesi');
  });

  it('profilesJson ve eski profiles formatlarını geriye dönük okur', () => {
    const legacyJson = decodePusulaProfilesPayload({
      profilesJson: JSON.stringify({
        '6A_104 - MEDİNE NUR TAN': {
          studentName: '104 - MEDİNE NUR TAN',
          className: '6A',
          exams: [{ id: 'ex2', name: 'Kurumsal 2', date: '2026-11-20', type: 'LGS', scores: {}, totalNet: 55 }],
          weeklyPlan: [],
          coachingNotes: [],
        },
      }),
    });
    const student = extractSingleStudentPusulaProfile(legacyJson.profiles, {
      studentName: 'Medine Nur Tan',
      className: '6-A',
    });
    assert.ok(student);
    assert.equal(student.exams.length, 1);
    assert.equal(student.exams[0].totalNet, 55);
  });

  it('silinmiş (deletedExams) sınavları eler ve aynı öğrencinin takma anahtarlarını birleştirir', () => {
    const merged = extractSingleStudentPusulaProfile(
      {
        '6-A_MEDİNE NUR TAN': {
          studentName: 'MEDİNE NUR TAN',
          className: '6-A',
          weeklyQuestionGoal: 750,
          currentCategory: '6. Sınıf',
          curriculumProgress: {},
          testResults: [],
          exams: [
            { id: 'del1', name: 'Silinecek Deneme', date: '2026-10-01', type: 'LGS', scores: {}, totalNet: 30 },
            { id: 'ok1', name: 'Deneme 3', date: '2026-12-01', type: 'LGS', scores: { Türkçe: 15 }, totalNet: 60 },
          ],
          weeklyPlan: [],
          coachingNotes: [],
        },
        '6A_245 - MEDİNE NUR TAN': {
          studentName: '245 - MEDİNE NUR TAN',
          className: '6A',
          weeklyQuestionGoal: 750,
          currentCategory: '6. Sınıf',
          curriculumProgress: {},
          testResults: [],
          exams: [
            { id: 'ok2', name: 'Deneme 4', date: '2026-12-18', type: 'LGS', scores: { Türkçe: 18 }, totalNet: 72 },
          ],
          weeklyPlan: [{ id: 'p1', day: 'Pazartesi', subject: 'Matematik', type: 'study', completed: true }],
          coachingNotes: [],
        },
      },
      {
        studentName: 'MEDİNE NUR TAN',
        className: '6-A',
      },
      [{ name: 'Silinecek Deneme', date: '2026-10-01' }]
    );

    assert.ok(merged);
    assert.equal(merged.exams.length, 2);
    assert.equal(merged.weeklyPlan.length, 1);
    assert.equal(
      merged.exams.some((e) => e.name === 'Silinecek Deneme'),
      false
    );
  });
});
