import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  TALEBE_DIMENSIONS,
  TALEBE_TASKS,
  computeDimensionSummary,
  calculateTalebeMetrics,
  getTalebeLevelByScore,
  formatTrScore,
  type TalebeScaleScore,
  type TalebeTaskId,
} from '../../data/talebeProfiliData';
import {
  getTalebeProfiliCollectionName,
  getTalebeStudentDocId,
  createEmptyTalebeRecord,
  findTalebeRecord,
} from '../talebeProfiliService';

function buildUniformTaskScores(score: TalebeScaleScore): Partial<Record<TalebeTaskId, TalebeScaleScore>> {
  const map: Partial<Record<TalebeTaskId, TalebeScaleScore>> = {};
  for (const task of TALEBE_TASKS) {
    map[task.id] = score;
  }
  return map;
}

describe('talebeProfiliService & B1-B6 360° hesaplama motoru', () => {
  it('B1-B6 boyut ağırlıkları toplamı tam olarak 1.00 (%100) olmalıdır', () => {
    const totalWeight = TALEBE_DIMENSIONS.reduce((sum, d) => sum + d.weight, 0);
    const totalPercent = TALEBE_DIMENSIONS.reduce((sum, d) => sum + d.weightPercent, 0);
    assert.ok(Math.abs(totalWeight - 1.0) < 1e-9);
    assert.equal(totalPercent, 100);
    assert.equal(TALEBE_DIMENSIONS.length, 6);
  });

  it('B1-B6 ağırlıkları doğru hesaplanır (B1:0.20, B2:0.15, B3:0.20, B4:0.15, B5:0.20, B6:0.10)', () => {
    const scores: Partial<Record<TalebeTaskId, TalebeScaleScore>> = {
      // B1 = 3.00 * 0.20 = 0.60
      G1: 3, G2: 3,
      // B2 = 2.00 * 0.15 = 0.30
      G3: 2, G4: 2,
      // B3 = 1.00 * 0.20 = 0.20
      G5: 1, G6: 1, G7: 1,
      // B4 = 3.00 * 0.15 = 0.45
      G8: 3,
      // B5 = 2.00 * 0.20 = 0.40
      G9: 2, G10: 2, G11: 2, G12: 2,
      // B6 = 1.00 * 0.10 = 0.10
      G13: 1, G14: 1, G15: 1,
    };
    const res = computeDimensionSummary(scores);
    assert.equal(res.ratedCount, 15);
    assert.equal(res.dimensions.B1, 3);
    assert.equal(res.dimensions.B2, 2);
    assert.equal(res.dimensions.B3, 1);
    assert.equal(res.dimensions.B4, 3);
    assert.equal(res.dimensions.B5, 2);
    assert.equal(res.dimensions.B6, 1);
    // 0.60 + 0.30 + 0.20 + 0.45 + 0.40 + 0.10 = 2.05
    assert.equal(res.weightedAvg, 2.05);
  });

  it('kısmi görev değerlendirmesinde aktif boyut ağırlıklarına göre normalize edilir', () => {
    // Only B1 (0.20) = 3 and B6 (0.10) = 1
    // (3*0.20 + 1*0.10) / (0.20 + 0.10) = 0.70 / 0.30 = 2.3333 -> 2.33
    const res = computeDimensionSummary({ G1: 3, G15: 1 });
    assert.equal(res.ratedCount, 2);
    assert.equal(res.dimensions.B1, 3);
    assert.equal(res.dimensions.B6, 1);
    assert.equal(res.dimensions.B2, null);
    assert.equal(res.weightedAvg, 2.33);
  });

  it('360° paydaş formülü: Öğretmen %50 + Veli %30 + Öğrenci %20 olarak hesaplanır', () => {
    const record = createEmptyTalebeRecord('Ahmet Yılmaz', '6-A', 'stu_1');
    record.teacherTaskScores = buildUniformTaskScores(3); // 3.00
    record.parentScore = 2.0;
    record.studentTaskScores = buildUniformTaskScores(1); // 1.00

    const metrics = calculateTalebeMetrics(record);
    assert.equal(metrics.teacherAvg, 3);
    assert.equal(metrics.parentScoreEffective, 2);
    assert.equal(metrics.parentUsedFallback, false);
    assert.equal(metrics.studentScoreEffective, 1);
    assert.equal(metrics.studentUsedFallback, false);
    // 3*0.50 + 2*0.30 + 1*0.20 = 1.50 + 0.60 + 0.20 = 2.30
    assert.equal(metrics.weightedScore, 2.3);
    assert.equal(metrics.level.id, 'gelismekte');
  });

  it('veli veya öğrenci puanı eksikse öğretmen ortalaması yedek (fallback) olarak kullanılır', () => {
    const record = createEmptyTalebeRecord('Ayşe Kaya', '7-B', 'stu_2');
    record.teacherTaskScores = buildUniformTaskScores(2);
    record.parentScore = null;
    record.studentTaskScores = {};

    const metrics = calculateTalebeMetrics(record);
    assert.equal(metrics.teacherAvg, 2);
    assert.equal(metrics.parentUsedFallback, true);
    assert.equal(metrics.studentUsedFallback, true);
    assert.equal(metrics.parentScoreEffective, 2);
    assert.equal(metrics.studentScoreEffective, 2);
    assert.equal(metrics.weightedScore, 2);
  });

  it('öğretmen değerlendirmesi yoksa ağırlıklı puan null ve seviye "yok" olur', () => {
    const record = createEmptyTalebeRecord('Zeynep Demir', '5-A', 'stu_3');
    record.parentScore = 3;
    const metrics = calculateTalebeMetrics(record);
    assert.equal(metrics.teacherAvg, null);
    assert.equal(metrics.weightedScore, null);
    assert.equal(metrics.level.id, 'yok');
  });

  it('seviye eşikleri doğru sınıflandırılır ve Türkçe format çalışır', () => {
    assert.equal(getTalebeLevelByScore(3.0).id, 'halis');
    assert.equal(getTalebeLevelByScore(2.5).id, 'halis');
    assert.equal(getTalebeLevelByScore(2.49).id, 'gelismekte');
    assert.equal(getTalebeLevelByScore(1.75).id, 'gelismekte');
    assert.equal(getTalebeLevelByScore(1.74).id, 'baslangic');
    assert.equal(getTalebeLevelByScore(1.0).id, 'baslangic');
    assert.equal(getTalebeLevelByScore(null).id, 'yok');
    assert.equal(formatTrScore(2.35), '2,35');
    assert.equal(formatTrScore(null), '—');
  });

  it('koleksiyon adı, benzersiz doküman kimliği ve öğrenci eşleştirme yardımcıları çalışır', () => {
    assert.equal(getTalebeProfiliCollectionName('default'), 'talebe_profili');
    assert.equal(getTalebeProfiliCollectionName('okul42'), 'talebe_profili_okul42');

    const docId = getTalebeStudentDocId('Mehmet Ali', 'uid-99', '6-A');
    assert.ok(docId.includes('uid-99') || docId.includes('uid_99'));

    const recA = createEmptyTalebeRecord('Ali Veli', '5-A', 'id_1');
    const recB = createEmptyTalebeRecord('Ali Veli', '6-B', 'id_2');
    const map = { [recA.studentKey]: recA, [recB.studentKey]: recB };

    assert.equal(findTalebeRecord(map, 'Ali Veli', 'id_2', '6-B')?.className, '6-B');
    assert.equal(findTalebeRecord(map, 'Ali Veli', 'id_1', '5-A')?.className, '5-A');
    assert.equal(findTalebeRecord(map, 'Bulunmayan Öğrenci', 'id_999', '8-A'), null);
  });
});
