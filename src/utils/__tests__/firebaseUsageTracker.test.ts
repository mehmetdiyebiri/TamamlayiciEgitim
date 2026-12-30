import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTodayQuotaMetrics,
  buildUsageHistorySeries,
  computeQuotaPercent,
  DailyActivityBuckets,
  estimateDatabaseStorageMb,
  estimateOpsForAuditAction,
  extractDateKeyFromValue,
  formatTrInt,
  formatTrPercent,
  getQuotaTone,
  mergeReconstructedUsageWithExisting,
  shiftDateKey,
  SPARK_QUOTA_LIMITS,
  subscribePendingUsage,
  trackFirestoreDelete,
} from '../firebaseUsageTracker';

describe('firebaseUsageTracker (Spark Quota & 90-Day History)', () => {
  it('enforces exact Firebase Spark free plan limits and color threshold rules (<60% green, 60-85% amber, >85% red)', () => {
    assert.equal(SPARK_QUOTA_LIMITS.dailyReads, 50_000);
    assert.equal(SPARK_QUOTA_LIMITS.dailyWrites, 20_000);
    assert.equal(SPARK_QUOTA_LIMITS.dailyDeletes, 20_000);
    assert.equal(SPARK_QUOTA_LIMITS.storageMb, 1_024);

    assert.equal(getQuotaTone(0), 'emerald');
    assert.equal(getQuotaTone(59.9), 'emerald');
    assert.equal(getQuotaTone(60), 'amber');
    assert.equal(getQuotaTone(85), 'amber');
    assert.equal(getQuotaTone(85.1), 'rose');
    assert.equal(getQuotaTone(100), 'rose');
  });

  it('calculates percentages and Turkish number formatting accurately', () => {
    assert.equal(computeQuotaPercent(12_500, 50_000), 25);
    assert.equal(computeQuotaPercent(12_345, 50_000), 24.7);
    assert.equal(formatTrInt(50_000), '50.000');
    assert.equal(formatTrPercent(24.7), '%24,7');
  });

  it('builds continuous 7/30/90-day history series and merges pending today buffer', () => {
    const refDate = '2026-12-28';
    const yesterday = shiftDateKey(refDate, -1);

    const series90 = buildUsageHistorySeries({
      records: [
        { date: refDate, reads: 10_000, writes: 4_000, deletes: 200, calibrated: false },
        { date: yesterday, reads: 35_000, writes: 18_000, deletes: 1_000, calibrated: true },
      ],
      days: 90,
      referenceDateKey: refDate,
      pendingToday: { date: refDate, reads: 500, writes: 100, deletes: 10 },
    });

    assert.equal(series90.length, 90);
    assert.equal(series90[0].date, refDate);
    assert.equal(series90[0].reads, 10_500);
    assert.equal(series90[0].writes, 4_100);
    assert.equal(series90[0].deletes, 210);
    assert.equal(series90[0].readPercent, 21);

    assert.equal(series90[1].date, yesterday);
    assert.equal(series90[1].calibrated, true);
    assert.equal(series90[1].readPercent, 70);
    assert.equal(series90[1].writePercent, 90);
    assert.equal(series90[1].peakPercent, 90);
    assert.equal(getQuotaTone(series90[1].peakPercent), 'rose');

    // Day with no record defaults cleanly to 0
    assert.equal(series90[2].reads, 0);
    assert.equal(series90[2].peakPercent, 0);
  });

  it('builds 4 today quota cards preferring calibrated storage over fallback estimate', () => {
    const fallbackMb = estimateDatabaseStorageMb(
      [{ id: 's1' }, { id: 's2' }],
      { s1: { studentCount: 300, teacherCount: 25, classCount: 12 } }
    );
    assert.ok(fallbackMb > 0);

    const series = buildUsageHistorySeries({
      records: [
        {
          date: '2026-12-28',
          reads: 32_000,
          writes: 18_000,
          deletes: 2_000,
          estimatedStorageMb: 256,
        },
      ],
      days: 7,
      referenceDateKey: '2026-12-28',
    });

    const metrics = buildTodayQuotaMetrics({
      todayRow: series[0],
      fallbackStorageMb: fallbackMb,
    });

    assert.equal(metrics.length, 4);
    assert.equal(metrics[0].tone, 'amber'); // 32000/50000 = 64%
    assert.equal(metrics[1].tone, 'rose'); // 18000/20000 = 90%
    assert.equal(metrics[2].tone, 'emerald'); // 2000/20000 = 10%
    assert.equal(metrics[3].used, 256);
    assert.equal(metrics[3].percent, 25);
    assert.equal(metrics[3].tone, 'emerald');
  });

  it('extracts YYYY-MM-DD keys from ISO, plain date, Turkish DD.MM.YYYY, and Firestore Timestamp values', () => {
    assert.equal(extractDateKeyFromValue('2026-12-24'), '2026-12-24');
    assert.equal(extractDateKeyFromValue('24.12.2026'), '2026-12-24');
    assert.equal(extractDateKeyFromValue('24.12.2026 18:47'), '2026-12-24');
    assert.equal(
      extractDateKeyFromValue({ toDate: () => new Date(2026, 11, 22, 10, 30) }),
      '2026-12-22'
    );
    assert.equal(extractDateKeyFromValue('invalid-date'), null);
    assert.equal(extractDateKeyFromValue(null), null);
  });

  it('estimates audit action ops and merges reconstructed history without overwriting calibrated days', () => {
    const loginStaff = estimateOpsForAuditAction('LOGIN', 'teacher');
    const delOp = estimateOpsForAuditAction('DELETE_BEHAVIOR', 'admin');
    assert.ok(loginStaff.reads >= 20 && loginStaff.writes === 1);
    assert.equal(delOp.deletes, 1);

    const buckets = new Map<string, DailyActivityBuckets>();
    buckets.set('2026-12-26', {
      auditReads: 400,
      auditWrites: 80,
      auditDeletes: 4,
      moduleReads: 200,
      moduleWrites: 40,
      moduleDeletes: 0,
      independentReads: 50,
      independentWrites: 10,
      independentDeletes: 6,
      eventCount: 55,
      sources: new Set(['audit_logs', 'error_logs', 'deleted_items']),
    });
    buckets.set('2026-12-25', {
      auditReads: 999,
      auditWrites: 999,
      auditDeletes: 99,
      moduleReads: 0,
      moduleWrites: 0,
      moduleDeletes: 0,
      independentReads: 0,
      independentWrites: 0,
      independentDeletes: 0,
      eventCount: 100,
      sources: new Set(['audit_logs']),
    });

    const { mergedRecords, changedDocs } = mergeReconstructedUsageWithExisting({
      buckets,
      existingRecords: [
        { date: '2026-12-25', reads: 1200, writes: 300, deletes: 5, calibrated: true },
      ],
      nowIso: '2026-12-29T00:00:00.000Z',
    });

    const calDay = mergedRecords.find((r) => r.date === '2026-12-25');
    assert.equal(calDay?.reads, 1200);
    assert.equal(calDay?.calibrated, true);

    const backfilledDay = mergedRecords.find((r) => r.date === '2026-12-26');
    assert.equal(backfilledDay?.reconstructed, true);
    assert.equal(backfilledDay?.reads, 400 + Math.round(200 * 0.35) + 50); // 520
    assert.equal(backfilledDay?.writes, 80 + Math.round(40 * 0.35) + 10); // 104
    assert.equal(backfilledDay?.deletes, 6); // max(4, 6) + 0
    assert.equal(changedDocs.length, 1);
    assert.equal(changedDocs[0].date, '2026-12-26');
  });

  it('notifies subscribers immediately on trackFirestoreDelete and recognizes all delete audit actions', () => {
    assert.equal(estimateOpsForAuditAction('DELETE_SCHOOL', 'superadmin').deletes, 1);
    assert.equal(estimateOpsForAuditAction('OGRENCI_SIL', 'admin').deletes, 1);
    assert.equal(estimateOpsForAuditAction('PURGE_TRASH', 'admin').deletes, 1);

    const observedDeletes: number[] = [];
    const unsub = subscribePendingUsage((snap) => {
      observedDeletes.push(snap.deletes);
    });
    const baseline = observedDeletes[observedDeletes.length - 1] || 0;
    trackFirestoreDelete(3);
    unsub();

    assert.ok(observedDeletes.length >= 2);
    assert.equal(observedDeletes[observedDeletes.length - 1], baseline + 3);
  });
});
