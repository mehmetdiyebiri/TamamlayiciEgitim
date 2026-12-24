import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBranchAcademicProcessScore,
  normalizeBranchKey,
  formatTrNumber,
} from '../pusulaBranchAcademicScore';
import type { PusulaStudentProfile } from '../../types/pusula';

function makeStudent(name: string, className: string, exams: PusulaStudentProfile['exams']): PusulaStudentProfile {
  return {
    studentName: name,
    className,
    exams,
  } as PusulaStudentProfile;
}

describe('pusulaBranchAcademicScore (1–3 otomatik akademik süreç puanı)', () => {
  it('veri yoksa varsayılan 2 puan ve no_data döner', () => {
    const empty = computeBranchAcademicProcessScore(null, '8-A');
    assert.equal(empty.hasExamData, false);
    assert.equal(empty.examCount, 0);
    assert.equal(empty.recommendedScore, 2);
    assert.equal(empty.trend, 'no_data');

    const mismatch = computeBranchAcademicProcessScore(
      {
        s1: makeStudent('Ali', '7-A', [
          { name: 'Deneme 1', date: '2026-10-01', totalNet: 60, score: 380, type: 'LGS', scores: {} } as any,
        ]),
      },
      '8-A'
    );
    assert.equal(mismatch.hasExamData, false);
    assert.equal(mismatch.recommendedScore, 2);
  });

  it('tek deneme varsa standart 2 puan ve first_exam döner', () => {
    const res = computeBranchAcademicProcessScore(
      {
        s1: makeStudent('Zeynep', '8-A', [
          { name: 'Kurum Deneme 1', date: '2026-10-10', totalNet: 65, score: 400, type: 'LGS', scores: {} } as any,
        ]),
      },
      '8_A'
    );
    assert.equal(res.hasExamData, true);
    assert.equal(res.examCount, 1);
    assert.equal(res.recommendedScore, 2);
    assert.equal(res.recommendedMode, 'ilk_deneme');
    assert.equal(res.trend, 'first_exam');
    assert.equal(res.netDelta, null);
  });

  it('şube net ortalaması yükseldiyse 3 puan (ortalama_ustu / up) döner', () => {
    const res = computeBranchAcademicProcessScore(
      {
        s1: makeStudent('Ahmet', '8-B', [
          { name: 'Deneme 1', date: '2026-10-01', totalNet: 50, score: 350, type: 'LGS', scores: {} } as any,
          { name: 'Deneme 2', date: '2026-11-01', totalNet: 58, score: 380, type: 'LGS', scores: {} } as any,
        ]),
        s2: makeStudent('Elif', '8-B', [
          { name: 'Deneme 1', date: '2026-10-01', totalNet: 60, score: 390, type: 'LGS', scores: {} } as any,
          { name: 'Deneme 2', date: '2026-11-01', totalNet: 66, score: 410, type: 'LGS', scores: {} } as any,
        ]),
      },
      '8-B'
    );
    assert.equal(res.recommendedScore, 3);
    assert.equal(res.recommendedMode, 'ortalama_ustu');
    assert.equal(res.trend, 'up');
    assert.equal(res.netDelta, 7);
    assert.equal(res.previousExam?.name, 'Deneme 1');
    assert.equal(res.latestExam?.name, 'Deneme 2');
  });

  it('şube net ortalaması düştüyse 1 puan (ortalama_alti / down) döner', () => {
    const res = computeBranchAcademicProcessScore(
      {
        s1: makeStudent('Mehmet', '8-C', [
          { name: 'Deneme 1', date: '01.10.2026', totalNet: 70, score: 420, type: 'LGS', scores: {} } as any,
          { name: 'Deneme 2', date: '01.11.2026', totalNet: 62, score: 390, type: 'LGS', scores: {} } as any,
        ]),
      },
      '8-C'
    );
    assert.equal(res.recommendedScore, 1);
    assert.equal(res.recommendedMode, 'ortalama_alti');
    assert.equal(res.trend, 'down');
    assert.equal(res.netDelta, -8);
  });

  it('çok küçük değişimde (nötr eşik içinde) 2 puan (neutral) döner ve çift kaydı tekilleştirir', () => {
    const res = computeBranchAcademicProcessScore(
      {
        k1: makeStudent('12 - Fatma Nur', '8-A', [
          { name: 'D1', date: '2026-10-01', totalNet: 60.0, score: 380.0, type: 'LGS', scores: {} } as any,
          { name: 'D2', date: '2026-11-01', totalNet: 60.02, score: 380.1, type: 'LGS', scores: {} } as any,
          // Branch test should be ignored when institutional full exams exist
          { name: 'Branş Türkçe', date: '2026-11-15', totalNet: 15, score: 250, type: 'Branş', scores: {} } as any,
        ]),
        // Duplicate key for same student should not double-count
        k2: makeStudent('Fatma Nur', '8_A', [
          { name: 'D1', date: '2026-10-01', totalNet: 60.0, score: 380.0, type: 'LGS', scores: {} } as any,
        ]),
      },
      '8-A'
    );
    assert.equal(res.examCount, 2);
    assert.equal(res.recommendedScore, 2);
    assert.equal(res.trend, 'neutral');
    assert.equal(res.latestExam?.studentCount, 1);
  });

  it('Türkçe şube normalizasyonu ve sayı formatı doğru çalışır', () => {
    assert.equal(normalizeBranchKey('8-Ş/İ'), '8si');
    assert.equal(formatTrNumber(42.5, 2), '42,50');
    assert.equal(formatTrNumber(undefined), '0,00');
  });
});
