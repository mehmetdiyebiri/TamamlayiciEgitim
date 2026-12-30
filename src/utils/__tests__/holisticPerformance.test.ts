import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateHolisticScoresFromDatasets } from '../holisticPerformance';

const EXPECTED_MODULE_MAX: Record<string, number> = {
  degerler: 8,
  gelisim_karti: 5,
  davranis: 5,
  dijital_defter: 5,
  kelimelik: 5,
  odevler: 5,
  mit: 20,
  genel_kultur: 10,
  makale_okulu: 20,
  hizli_okuma: 10,
  pusula_plan: 4,
  sosyal_kulup: 3,
};

describe('holisticPerformance (12 modül, toplam 100 puan)', () => {
  it('boş veri ile 12 modül döner, toplam maksimum 100 ve öğrenci puanı 0 olur', () => {
    const res = calculateHolisticScoresFromDatasets({
      state: {},
      studentName: 'Ali Yılmaz',
      resolvedClass: '6-A',
      studentUserId: 'stu_1',
    });

    assert.equal(res.items.length, 12);
    assert.equal(res.maxScore, 100);
    assert.equal(res.totalScore, 0);
    assert.equal(res.completionPercent, 0);

    const sumMax = res.items.reduce((sum, item) => sum + item.maxScore, 0);
    assert.equal(sumMax, 100);

    for (const item of res.items) {
      assert.equal(item.maxScore, EXPECTED_MODULE_MAX[item.id]);
      assert.equal(item.score, 0);
    }
  });

  it('tüm 12 modül tam ve aşırı girdiyle 100 puana kilitlenir (üst sınır koruması)', () => {
    const categories = ['D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'D10'];
    const tasks = Object.fromEntries(categories.map((c) => [c, [{ title: 'T1' }]]));
    const evalsForStudent = Object.fromEntries(
      categories.map((c) => [c, { 0: { status: 'YAPTI' } }])
    );

    const res = calculateHolisticScoresFromDatasets({
      state: {
        categories,
        tasks,
        evaluations: { 'Ali Yılmaz': evalsForStudent },
        devCardConfig: { levels: [], rubrics: [], titles: [{ threshold: 100 }] },
        assignments: [
          { id: 'kel_1', type: 'kelime', classes: ['6-A'] },
          { id: 'hw_1', type: 'homework', classes: ['6-A'] },
        ],
        hwProgress: {
          stu_1_kel_1: { completed: true },
          stu_1_hw_1: { completed: true },
        },
        gkAssignments: [
          { id: 'gk_1', testId: 't1', targetType: 'class', targetClass: '6-A' },
        ],
        gkProgress: {
          stu_1_t1: { studentId: 'stu_1', testId: 't1' },
        },
      },
      studentName: 'Ali Yılmaz',
      resolvedClass: '6-A',
      studentUserId: 'stu_1',
      devAndBehavior: {
        activities: [{ score: 250 }],
        behaviorLogs: [{ cardId: 'green', score: 80 }],
      },
      digitalNotebook: { savedCount: 10, userMsgCount: 20 },
      makaleSubmissions: Array.from({ length: 25 }, (_, i) => ({
        studentId: 'stu_1',
        studentName: 'Ali Yılmaz',
        articleId: `art_${i}`,
      })),
      sozelSolvedCount: 30,
      edebiyatStore: {
        customWorks: [],
        updatedAt: '',
        students: {
          stu_1: {
            studentId: 'stu_1',
            studentName: 'Ali Yılmaz',
            works: Object.fromEntries(
              Array.from({ length: 22 }, (_, i) => [`w_${i}`, { memorized: true }])
            ),
            creativeWorks: [],
          } as any,
        },
      },
      speedMetrics: { isCourse21Completed: true, completedDaysCount: 25, hasAnyRealData: true, term2Wpm: 240 },
      pusulaProfile: {
        studentName: 'Ali Yılmaz',
        className: '6-A',
        weeklyPlan: [
          { id: 'p1', completed: true },
          { id: 'p2', completed: true },
        ],
      } as any,
      mitDiagReports: [{ studentName: 'Ali Yılmaz' }],
      mitMentalResults: Array.from({ length: 20 }, () => ({ studentName: 'Ali Yılmaz' })),
      mitStudySessions: Array.from({ length: 15 }, (_, i) => ({
        studentName: 'Ali Yılmaz',
        topic: `Konu ${i}`,
        totalQuestions: 5,
      })),
      socialClubs: [
        {
          id: 'c1',
          members: [{ id: 'stu_1', name: 'Ali Yılmaz' }],
          tasks: [{ studentId: 'stu_1', studentName: 'Ali Yılmaz', completed: true }],
        },
      ],
      localStudyBadgeCount: 12,
    });

    assert.equal(res.totalScore, 100);
    assert.equal(res.completionPercent, 100);
    for (const item of res.items) {
      assert.equal(item.score, item.maxScore, `${item.id} beklenen üst sınıra ulaşmadı`);
      assert.equal(item.percent, 100);
    }
  });

  it('negatif davranış puanı 0 altına düşmez ve kısmi ilerleme oranları doğru hesaplanır', () => {
    const res = calculateHolisticScoresFromDatasets({
      state: {
        categories: ['D1'],
        tasks: { D1: [{ title: 'T1' }, { title: 'T2' }] },
        evaluations: {
          'Ayşe Demir': {
            D1: { 0: { status: 'YAPTI' } }, // 1 işlem gören görev => 0.33 puan
          },
        },
        assignments: [
          { id: 'hw_1', type: 'homework', classes: ['7-B'] },
          { id: 'hw_2', type: 'homework', classes: ['7-B'] },
        ],
        hwProgress: {
          stu_2_hw_1: { completed: true }, // 1/2 = 2.50 / 5
        },
      },
      studentName: 'Ayşe Demir',
      resolvedClass: '7-B',
      studentUserId: 'stu_2',
      devAndBehavior: {
        activities: [{ score: 50 }], // 50/100 * 5 = 2.50
        behaviorLogs: [{ cardId: 'red', score: -15 }], // negatif => 0
      },
      digitalNotebook: { savedCount: 2, userMsgCount: 4 }, // 2 + floor(4/2)*0.5 = 3.00
      speedMetrics: { isCourse21Completed: false, completedDaysCount: 10.5, hasAnyRealData: true }, // 10.5/21 * 10 = 5.00
      socialClubs: [
        {
          id: 'c1',
          tasks: [
            { studentId: 'stu_2', completed: true },
            { studentId: 'stu_2', completed: false },
            { studentId: 'stu_2', completed: false },
          ], // 1/3 * 3 = 1.00
        },
      ],
    });

    const byId = Object.fromEntries(res.items.map((i) => [i.id, i]));
    assert.equal(byId.degerler.score, 0.33);
    assert.equal(byId.gelisim_karti.score, 2.5);
    assert.equal(byId.davranis.score, 0);
    assert.equal(byId.dijital_defter.score, 3);
    assert.equal(byId.odevler.score, 2.5);
    assert.equal(byId.hizli_okuma.score, 5);
    assert.equal(byId.sosyal_kulup.score, 1);

    const expectedTotal = 0.33 + 2.5 + 0 + 3 + 2.5 + 5 + 1;
    assert.ok(Math.abs(res.totalScore - expectedTotal) < 0.01);
    assert.ok(res.totalScore >= 0 && res.totalScore <= 100);
  });
});
