import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildYuzundenMonthlyTrackingSummary,
  createDefaultRahleProfile,
  evaluateYuzundenTecvidRules,
  isStudentInYuzundenStage
} from '../rahleData';

test('isStudentInYuzundenStage detects fresh / Yüzünden-only students vs active hafızlık students', () => {
  const freshProfile = createDefaultRahleProfile('Ahmet Yılmaz', '5A');
  assert.equal(isStudentInYuzundenStage(freshProfile), true);

  // Student with Yüzünden daily readings & yuzune_okudu entries is STILL in Yüzünden stage
  const yuzundenActive = {
    ...freshProfile,
    yuzundenDailyReadings: [
      { id: 'r1', date: '2026-04-01', pagesRead: 5, note: '2. cüzden devam', createdAt: '2026-04-01' },
      { id: 'r2', date: '2026-04-02', pagesRead: 4, createdAt: '2026-04-02' }
    ],
    dailyEntries: {
      '2026-04-02': {
        date: '2026-04-02',
        status: 'yuzune_okudu' as const,
        yuzunePageCount: 4,
        teacherNote: 'Med kuralları güzeldi'
      }
    }
  };
  assert.equal(isStudentInYuzundenStage(yuzundenActive), true);

  // Student with explicit hafizlikBaslamaTarihi -> Hafızlık stage
  const withStartDate = { ...freshProfile, hafizlikBaslamaTarihi: '2026-02-01' };
  assert.equal(isStudentInYuzundenStage(withStartDate), false);

  // Student with an okudu lesson -> Hafızlık stage
  const withOkudu = {
    ...freshProfile,
    dailyEntries: {
      '2026-04-03': {
        date: '2026-04-03',
        status: 'okudu' as const,
        cuzNo: 1,
        pageNo: 20,
        pageCount: 1
      }
    }
  };
  assert.equal(isStudentInYuzundenStage(withOkudu), false);

  // Student on turn 2 -> Hafızlık stage
  const turnTwo = { ...freshProfile, kacinciDonuste: 2 };
  assert.equal(isStudentInYuzundenStage(turnTwo), false);

  // Graduated hafız -> Hafızlık stage
  const mezun = { ...freshProfile, status: 'mezun' as const };
  assert.equal(isStudentInYuzundenStage(mezun), false);
});

test('buildYuzundenMonthlyTrackingSummary merges tracker readings and teacher yuzune_okudu without double-counting', () => {
  const base = createDefaultRahleProfile('Zeynep Kaya', '6B');
  const profile = {
    ...base,
    yuzundenDailyReadings: [
      { id: 'r1', date: '2026-04-05', pagesRead: 3, note: 'Sabah okuması', createdAt: '2026-04-05' },
      { id: 'r2', date: '2026-04-05', pagesRead: 2, note: 'Akşam okuması', createdAt: '2026-04-05' },
      { id: 'r3', date: '2026-04-10', pagesRead: 4, createdAt: '2026-04-10' },
      { id: 'r4', date: '2026-03-28', pagesRead: 10, createdAt: '2026-03-28' } // different month
    ],
    dailyEntries: {
      '2026-04-05': {
        date: '2026-04-05',
        status: 'yuzune_okudu' as const,
        yuzunePageCount: 4, // tracker has 5, so max(5, 4) = 5 (no double-count)
        teacherNote: 'İhfa geçişlerine dikkat edelim'
      },
      '2026-04-12': {
        date: '2026-04-12',
        status: 'yuzune_okudu' as const,
        yuzunePageCount: 6,
        teacherNote: 'Akıcı okuyuş'
      }
    },
    yuzundenRecords: [
      {
        id: 'y1',
        date: '2026-04-08',
        monthPeriod: 'Nisan 2026',
        durationSeconds: 115,
        mahrecScore: 4,
        tecvidScore: 4,
        indexScore: 82,
        speedPoints: 34,
        mahrecPoints: 24,
        tecvidPoints: 24,
        readinessStatus: 'yakin' as const,
        estimatedTimeToReady: '1 Ay',
        feedback: 'Mahreç ve med kuralları gayet iyi.',
        teacherNotes: 'Kalkale ve med dengesi güzel',
        createdAt: '2026-04-08'
      }
    ]
  };

  const summary = buildYuzundenMonthlyTrackingSummary(profile, 2026, 4);
  assert.equal(summary.days.length, 30);
  // Day 5: max(5,4)=5; Day 10: 4; Day 12: 6 => 15 pages total across 3 active days
  assert.equal(summary.monthTotalPages, 15);
  assert.equal(summary.monthActiveDaysCount, 3);
  assert.equal(summary.monthAveragePagesPerActiveDay, 5);
  assert.equal(summary.monthYuzuneLessonDays, 2);
  assert.equal(summary.latestEvaluation?.id, 'y1');
  assert.equal(summary.averageMahrecScore, 4);
  assert.equal(summary.averageTecvidScore, 4);

  const day5 = summary.days.find((d) => d.date === '2026-04-05');
  assert.ok(day5);
  assert.equal(day5.pagesRead, 5);
  assert.equal(day5.hasYuzuneLesson, true);
  assert.equal(day5.notes.length, 3);

  // With mahrec=4, tecvid=4, duration=115s => all 6 core tecvid rules should be 'uyguluyor'
  assert.equal(summary.tecvidRules.length, 6);
  assert.equal(summary.tecvidRules.every((r) => r.status === 'uyguluyor'), true);
});

test('evaluateYuzundenTecvidRules handles empty evaluations and highlights teacher notes', () => {
  const rulesEmpty = evaluateYuzundenTecvidRules([], [
    { date: '2026-04-02', text: 'Med uzatmalarına dikkat' }
  ]);
  const medRule = rulesEmpty.find((r) => r.id === 'med');
  const kalkaleRule = rulesEmpty.find((r) => r.id === 'kalkale');
  assert.equal(medRule?.status, 'gelisiyor');
  assert.equal(kalkaleRule?.status, 'bekliyor');
});
