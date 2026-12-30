import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTaskEvaluationMutation,
  deepMergeStudentEvaluation,
  getCategoryEvaluations,
  getStudentEvaluationRecord,
  getTaskEvaluation,
  normalizeEvalCategoryKey,
} from '../evaluationHelpers';

describe('evaluationHelpers (ARİF Değerlendirme & VERİMLİ ZAMAN KULLANIMI kalıcı kayıt)', () => {
  it('VERİMLİ ZAMAN KULLANIMI görev durumu, 1-5 puanı, sebep ve telafi görevini senkron ve undefined olmadan üretir', () => {
    const cat = 'VERİMLİ ZAMAN KULLANIMI';

    // 1) YAPAMADI + seviye 2 (Sorun + Telafi Görevi)
    const step1 = buildTaskEvaluationMutation({
      prevStudentRecord: {
        'İLETİŞİM': { '0': { status: 'YAPTI', score: 5 } },
      },
      category: cat,
      taskIdx: 0,
      field: 'status',
      value: 'YAPAMADI',
      evaluatorName: 'Ayşe Öğretmen',
      nowIso: '2026-12-27T10:00:00.000Z',
    });

    const step2 = buildTaskEvaluationMutation({
      prevStudentRecord: step1.nextStudentRecord,
      category: cat,
      taskIdx: 0,
      field: 'score',
      value: 2,
      evaluatorName: 'Ayşe Öğretmen',
      nowIso: '2026-12-27T10:00:05.000Z',
      remedialProblems: { 2: 'Planlama yaparken öncelik belirlemede zorlanıyor.' },
      remedialTasks: { 2: 'Günlük 3 maddelik mini plan tablosu hazırlasın.' },
    });

    assert.equal(step2.nextTaskEval.status, 'YAPAMADI');
    assert.equal(step2.nextTaskEval.score, 2);
    assert.equal(step2.nextTaskEval.remedialProblem, 'Planlama yaparken öncelik belirlemede zorlanıyor.');
    assert.equal(step2.nextTaskEval.remedialTask, 'Günlük 3 maddelik mini plan tablosu hazırlasın.');
    assert.equal(step2.nextTaskEval.reason, null);
    // Sibling category İLETİŞİM stays completely intact
    assert.equal(step2.nextStudentRecord['İLETİŞİM']['0'].status, 'YAPTI');
    // Firestore patch contains only target category + taskIdx, with zero undefined values
    assert.deepEqual(Object.keys(step2.firestorePatch), [cat]);
    Object.values(step2.firestorePatch[cat]['0']).forEach((v) => {
      assert.notEqual(v, undefined);
    });

    // 2) YAPMADI + seviye 3 (Sebep)
    const step3 = buildTaskEvaluationMutation({
      prevStudentRecord: step2.nextStudentRecord,
      category: cat,
      taskIdx: 1,
      field: 'status',
      value: 'YAPMADI',
      evaluatorName: 'Ayşe Öğretmen',
    });
    const step4 = buildTaskEvaluationMutation({
      prevStudentRecord: step3.nextStudentRecord,
      category: cat,
      taskIdx: 1,
      field: 'score',
      value: 3,
      evaluatorName: 'Ayşe Öğretmen',
      uncompletedReasons: { 3: 'Evde takip ve hatırlatıcı eksikliği.' },
    });

    assert.equal(step4.nextTaskEval.status, 'YAPMADI');
    assert.equal(step4.nextTaskEval.score, 3);
    assert.equal(step4.nextTaskEval.reason, 'Evde takip ve hatırlatıcı eksikliği.');
    assert.equal(step4.nextTaskEval.remedialTask, null);

    // 3) Doğrudan puan tıklandığında tek atomik adımda status='YAPTI' + score atanır
    const step5 = buildTaskEvaluationMutation({
      prevStudentRecord: step4.nextStudentRecord,
      category: cat,
      taskIdx: 2,
      field: 'score',
      value: 5,
      evaluatorName: 'Ayşe Öğretmen',
      successDescriptions: { 5: 'Görevi zamanında ve örnek düzeyde tamamladı.' },
    });
    assert.equal(step5.nextTaskEval.status, 'YAPTI');
    assert.equal(step5.nextTaskEval.score, 5);
    assert.equal(step5.nextTaskEval.successDescription, 'Görevi zamanında ve örnek düzeyde tamamladı.');

    // 4) Durumu sıfırlayınca puan, sebep ve telafi tamamen temizlenir
    const step6 = buildTaskEvaluationMutation({
      prevStudentRecord: step5.nextStudentRecord,
      category: cat,
      taskIdx: 0,
      field: 'status',
      value: null,
      evaluatorName: 'Ayşe Öğretmen',
    });
    assert.equal(step6.nextTaskEval.status, null);
    assert.equal(step6.nextTaskEval.score, null);
    assert.equal(step6.nextTaskEval.remedialTask, null);
  });

  it('Unicode NFD/NFC Türkçe İ farklarını, eski kategori varyantlarını ve numaralı öğrenci anahtarlarını doğru birleştirir', () => {
    const nfdCategory = 'VERI\u0307MLI\u0307 ZAMAN KULLANIMI'; // NFD dotted I
    const nfcCategory = 'VERİMLİ ZAMAN KULLANIMI';
    assert.equal(normalizeEvalCategoryKey(nfdCategory), normalizeEvalCategoryKey(nfcCategory));
    assert.equal(
      normalizeEvalCategoryKey('VERİMLİ ZAMAN KULLANMA'),
      normalizeEvalCategoryKey(nfcCategory)
    );

    const evaluations = {
      '245 - MEDİNE NUR TAN': {
        [nfdCategory]: {
          '0': { status: 'YAPTI', score: 4, evaluator: 'Öğretmen A' },
        },
      },
      'MEDİNE NUR TAN': {
        'İLETİŞİM': {
          '0': { status: 'YAPTI', score: 5, evaluator: 'Öğretmen B' },
        },
      },
    };

    const merged = getStudentEvaluationRecord(evaluations, 'MEDİNE NUR TAN');
    const zamanMap = getCategoryEvaluations(merged, nfcCategory);
    assert.equal(zamanMap['0'].status, 'YAPTI');
    assert.equal(zamanMap['0'].score, 4);

    const task0 = getTaskEvaluation(evaluations, nfcCategory, 0, 'MEDİNE NUR TAN');
    assert.equal(task0.status, 'YAPTI');
    assert.equal(task0.score, 4);
  });

  it('deepMergeStudentEvaluation kısmi veya eski kayıtların diğer kategorileri ezmesini engeller', () => {
    const current = {
      'İLETİŞİM': { '0': { status: 'YAPTI', score: 5, date: '2026-12-27T11:00:00.000Z' } },
      'VERİMLİ ZAMAN KULLANIMI': {
        '0': { status: 'YAPAMADI', score: 2, date: '2026-12-27T11:05:00.000Z' },
      },
    };
    const legacyPartial = {
      'İLETİŞİM': { '0': { status: 'YAPMADI', score: 1, date: '2026-01-01T08:00:00.000Z' } },
      'SORUMLULUK': { '0': { status: 'YAPTI', score: 4, date: '2026-01-01T08:00:00.000Z' } },
    };

    const merged = deepMergeStudentEvaluation(current, legacyPartial, { preferIncoming: false });
    // Newer İLETİŞİM and VERİMLİ ZAMAN KULLANIMI are preserved; missing SORUMLULUK is filled from legacy
    assert.equal(merged['İLETİŞİM']['0'].status, 'YAPTI');
    assert.equal(merged['VERİMLİ ZAMAN KULLANIMI']['0'].status, 'YAPAMADI');
    assert.equal(merged['SORUMLULUK']['0'].status, 'YAPTI');
  });
});
