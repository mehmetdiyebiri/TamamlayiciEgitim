import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateWeeklyLessonStatus,
  evaluateHaslamaWarning,
  evaluateDonusDurationRule,
  getQualityPoint,
  getWeekLessonCount,
  getPriorRiskyCuzWarning,
} from '../rahleAnalytics';
import type { RahleDailyEntry, RahleStudentProfile } from '../../types/rahle';

function makeEntry(overrides: Partial<RahleDailyEntry> & Pick<RahleDailyEntry, 'date' | 'status'>): RahleDailyEntry {
  return {
    id: `entry_${overrides.date}`,
    donusNo: 1,
    createdAt: `${overrides.date}T09:00:00.000Z`,
    ...overrides,
  };
}

function makeProfile(dailyEntries: Record<string, RahleDailyEntry>, overrides?: Partial<RahleStudentProfile>): RahleStudentProfile {
  return {
    studentName: 'Test Hafız',
    className: 'Hafızlık-A',
    currentDonus: 1,
    pagesPerTurn: 1,
    hafizlikStartDate: '2026-01-01',
    dailyEntries,
    donusHistory: [],
    ...overrides,
  } as RahleStudentProfile;
}

describe('rahleAnalytics', () => {
  it('haftalık ders durumu eşikleri ve yapıcı öğrenci etiketleri doğru çalışır', () => {
    const high0 = evaluateWeeklyLessonStatus(0);
    const high2 = evaluateWeeklyLessonStatus(2);
    assert.equal(high0.level, 'yuksek_risk');
    assert.equal(high2.level, 'yuksek_risk');
    assert.equal(high2.label, 'Yüksek Risk');
    assert.equal(high2.studentLabel, 'Birlikte Güçlendirelim');
    assert.ok(!high2.studentLabel.toLocaleLowerCase('tr-TR').includes('risk'));
    assert.ok(!high2.studentLabel.toLocaleLowerCase('tr-TR').includes('kırmızı'));

    const med3 = evaluateWeeklyLessonStatus(3);
    const med4 = evaluateWeeklyLessonStatus(4);
    assert.equal(med3.level, 'orta_risk');
    assert.equal(med4.level, 'orta_risk');
    assert.equal(med4.label, 'Orta Risk');
    assert.ok(!med4.studentLabel.toLocaleLowerCase('tr-TR').includes('risk'));

    const good5 = evaluateWeeklyLessonStatus(5);
    const good6 = evaluateWeeklyLessonStatus(6);
    assert.equal(good5.level, 'iyi');
    assert.equal(good6.level, 'iyi');
    assert.equal(good6.label, 'İyi');

    const great7 = evaluateWeeklyLessonStatus(7);
    assert.equal(great7.level, 'cok_iyi');
    assert.equal(great7.label, 'Çok İyi');
  });

  it('özel haftalık eşik parametreleri ve negatif girdi koruması çalışır', () => {
    const neg = evaluateWeeklyLessonStatus(-5);
    assert.equal(neg.lessonCount, 0);
    assert.equal(neg.level, 'yuksek_risk');

    const custom = evaluateWeeklyLessonStatus(5, {
      highRiskMaxLessons: 3,
      mediumRiskMaxLessons: 5,
      goodMaxLessons: 8,
    });
    assert.equal(custom.level, 'orta_risk');
    assert.equal(custom.rangeText, '4–5 Ders');
  });

  it('belirli bir haftadaki çoklu ders sayısını (extraLessons dahil) doğru toplar', () => {
    const profile = makeProfile({
      '2026-04-06': makeEntry({ date: '2026-04-06', status: 'okudu', donusNo: 1, cuzNo: 1, pageNo: 1 }),
      '2026-04-07': makeEntry({
        date: '2026-04-07',
        status: 'okudu',
        donusNo: 1,
        cuzNo: 2,
        pageNo: 1,
        extraLessons: [
          { id: 'ex_1', cuzNo: 3, pageNo: 1, donusNo: 1, pageCount: 1, score: 85 },
        ],
      }),
      '2026-04-08': makeEntry({ date: '2026-04-08', status: 'izinli' }),
    });

    const week = getWeekLessonCount(profile, '2026-04-08');
    assert.equal(week.lessonCount, 3);
    assert.equal(week.status.level, 'orta_risk');
  });

  it('3 dönüş haslama kuralı: üst üste 3 zayıf/orta dönüş ve düşmeyen hata uyarır', () => {
    const profile = makeProfile({
      '2026-01-05': makeEntry({ date: '2026-01-05', status: 'okudu', donusNo: 1, cuzNo: 5, pageNo: 1, scoreLevel: 'orta', mistakeCount: 3 }),
      '2026-02-20': makeEntry({ date: '2026-02-20', status: 'okudu', donusNo: 2, cuzNo: 5, pageNo: 1, scoreLevel: 'zayif', mistakeCount: 4 }),
      '2026-04-10': makeEntry({ date: '2026-04-10', status: 'okudu', donusNo: 3, cuzNo: 5, pageNo: 1, scoreLevel: 'orta', mistakeCount: 3 }),
    });

    const res = evaluateHaslamaWarning(profile);
    assert.equal(res.shouldHaslama, true);
    assert.deepEqual(res.affectedTurns, [1, 2, 3]);
    assert.equal(res.message, 'Yeni ham almayıp haslama yap');
  });

  it('3 dönüş haslama kuralı: hata ortalaması düşüş eğilimindeyse uyarı vermez', () => {
    const profile = makeProfile({
      '2026-01-05': makeEntry({ date: '2026-01-05', status: 'okudu', donusNo: 1, cuzNo: 5, pageNo: 1, scoreLevel: 'zayif', mistakeCount: 5 }),
      '2026-02-20': makeEntry({ date: '2026-02-20', status: 'okudu', donusNo: 2, cuzNo: 5, pageNo: 1, scoreLevel: 'orta', mistakeCount: 3 }),
      '2026-04-10': makeEntry({ date: '2026-04-10', status: 'okudu', donusNo: 3, cuzNo: 5, pageNo: 1, scoreLevel: 'orta', mistakeCount: 2 }),
    });

    const res = evaluateHaslamaWarning(profile);
    assert.equal(res.shouldHaslama, false);
  });

  it('dönüş süresi 45–60 gün kuralları ve 1 ham kritik bayrağı doğru çalışır', () => {
    const ideal = evaluateDonusDurationRule(45, 1);
    assert.equal(ideal.status, 'ideal');
    assert.equal(ideal.isOneHamCritical, false);

    const dikkat = evaluateDonusDurationRule(46, 2);
    assert.equal(dikkat.status, 'dikkat');
    assert.equal(evaluateDonusDurationRule(60, 2).status, 'dikkat');

    const risk1Ham = evaluateDonusDurationRule(61, 1);
    assert.equal(risk1Ham.status, 'riskli');
    assert.equal(risk1Ham.isOneHamCritical, true);
    assert.ok(!risk1Ham.studentBadgeLabel.toLocaleLowerCase('tr-TR').includes('risk'));

    const risk2Ham = evaluateDonusDurationRule(70, 2);
    assert.equal(risk2Ham.status, 'riskli');
    assert.equal(risk2Ham.isOneHamCritical, false);
  });

  it('önceki dönüşte riskli cüz uyarısı ve kalite puanı dönüşümü çalışır', () => {
    assert.equal(getQualityPoint(50), 1);
    assert.equal(getQualityPoint(70), 2);
    assert.equal(getQualityPoint(85), 3);
    assert.equal(getQualityPoint(95), 4);
    assert.equal(getQualityPoint(undefined, undefined, 'kaldi'), 1);

    const profile = makeProfile({
      '2026-01-10': makeEntry({ date: '2026-01-10', status: 'okudu', donusNo: 1, cuzNo: 12, pageNo: 1, scoreLevel: 'zayif', mistakeCount: 4, mistakeNotes: 'Tecvid tekrarı' }),
      '2026-03-01': makeEntry({ date: '2026-03-01', status: 'okudu', donusNo: 2, cuzNo: 12, pageNo: 1, scoreLevel: 'iyi', mistakeCount: 1 }),
    });

    const warn = getPriorRiskyCuzWarning(profile, 12, 2, '2026-03-01');
    assert.ok(warn);
    assert.equal(warn.isRiskyInPreviousTurn, true);
    assert.deepEqual(warn.previousTurns, [1]);
    assert.equal(warn.worstPastQuality, 1);
    assert.equal(warn.totalPastMistakes, 4);
    assert.equal(getPriorRiskyCuzWarning(profile, 12, 1), null);
  });
});
