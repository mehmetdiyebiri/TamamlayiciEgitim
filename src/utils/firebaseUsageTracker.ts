import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../lib/firebase';

export const FIREBASE_USAGE_COLLECTION = 'platform_usage_daily';

export const SPARK_QUOTA_LIMITS = {
  dailyReads: 50_000,
  dailyWrites: 20_000,
  dailyDeletes: 20_000,
  storageMb: 1_024,
} as const;

export type QuotaTone = 'emerald' | 'amber' | 'rose';
export type UsageRangeDays = 7 | 30 | 90;

export interface DailyFirebaseUsageDoc {
  date: string; // YYYY-MM-DD (UTC / local unified key)
  reads: number;
  writes: number;
  deletes: number;
  estimatedStorageMb?: number | null;
  calibrated?: boolean;
  calibratedAt?: string;
  calibratedBy?: string;
  calibrationNote?: string;
  reconstructed?: boolean;
  reconstructedAt?: string;
  reconstructedEvents?: number;
  reconstructedSources?: string[];
  updatedAt?: string;
}

export interface DailyFirebaseUsageRow {
  date: string;
  reads: number;
  writes: number;
  deletes: number;
  readPercent: number;
  writePercent: number;
  deletePercent: number;
  peakPercent: number;
  estimatedStorageMb: number | null;
  calibrated: boolean;
  calibrationNote?: string;
  reconstructed: boolean;
  reconstructedEvents?: number;
  reconstructedSources?: string[];
  updatedAt?: string;
}

export interface SparkQuotaMetricSummary {
  key: 'reads' | 'writes' | 'deletes' | 'storage';
  label: string;
  used: number;
  limit: number;
  unit?: string;
  percent: number;
  tone: QuotaTone;
}

const LOCAL_BUFFER_KEY = 'maarif_firebase_usage_pending_v1';
const FLUSH_OP_THRESHOLD = 25;
const FLUSH_MIN_INTERVAL_MS = 180_000; // 3 minutes between automatic flushes

interface PendingUsageBuffer {
  date: string;
  reads: number;
  writes: number;
  deletes: number;
}

let memoryBuffer: PendingUsageBuffer = {
  date: '',
  reads: 0,
  writes: 0,
  deletes: 0,
};
let lastFlushTimestamp = 0;
let flushInFlight: Promise<boolean> | null = null;
let lifecycleListenersBound = false;
let fastFlushTimer: ReturnType<typeof setTimeout> | null = null;
const pendingUsageListeners = new Set<(snapshot: PendingUsageBuffer) => void>();

const notifyPendingUsageListeners = () => {
  if (pendingUsageListeners.size === 0) return;
  const snap: PendingUsageBuffer = { ...memoryBuffer };
  pendingUsageListeners.forEach((listener) => {
    try {
      listener(snap);
    } catch {
      // ignore subscriber errors
    }
  });
};

export const subscribePendingUsage = (
  listener: (snapshot: PendingUsageBuffer) => void
): (() => void) => {
  ensureBufferInitialized();
  pendingUsageListeners.add(listener);
  try {
    listener({ ...memoryBuffer });
  } catch {
    // ignore initial callback errors
  }
  return () => {
    pendingUsageListeners.delete(listener);
  };
};

export const toDateKey = (date: Date = new Date()): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const parseDateKey = (key: string): Date => {
  const match = String(key || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return new Date();
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
};

export const shiftDateKey = (baseDateKey: string, deltaDays: number): string => {
  const d = parseDateKey(baseDateKey);
  d.setDate(d.getDate() + deltaDays);
  return toDateKey(d);
};

export const clampNonNegativeInt = (val: unknown): number => {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num);
};

export const computeQuotaPercent = (used: number, limitValue: number): number => {
  if (!Number.isFinite(limitValue) || limitValue <= 0) return 0;
  const safeUsed = Number.isFinite(used) && used > 0 ? used : 0;
  return Math.round((safeUsed / limitValue) * 1000) / 10;
};

/**
 * Color threshold rules:
 * - < 60%   => emerald (green)
 * - 60–85%  => amber
 * - > 85%   => rose (red)
 */
export const getQuotaTone = (percent: number): QuotaTone => {
  if (!Number.isFinite(percent) || percent < 60) return 'emerald';
  if (percent <= 85) return 'amber';
  return 'rose';
};

export const formatTrInt = (val: number): string => {
  const safe = Number.isFinite(val) ? Math.max(0, Math.round(val)) : 0;
  return safe.toLocaleString('tr-TR');
};

export const formatTrDecimal = (val: number, digits = 1): string => {
  const safe = Number.isFinite(val) ? Math.max(0, val) : 0;
  return safe.toLocaleString('tr-TR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
};

export const formatTrPercent = (percent: number): string => `%${formatTrDecimal(percent, 1)}`;

export const formatDisplayDateTr = (dateKey: string): string => {
  const d = parseDateKey(dateKey);
  try {
    return new Intl.DateTimeFormat('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(d);
  } catch {
    return dateKey;
  }
};

export const formatShortDateTr = (dateKey: string): string => {
  const d = parseDateKey(dateKey);
  try {
    return new Intl.DateTimeFormat('tr-TR', {
      day: '2-digit',
      month: 'short',
    }).format(d);
  } catch {
    return dateKey.slice(5);
  }
};

// =========================================================================
// IN-MEMORY BUFFER & SPARSE FLUSH (ZERO QUOTA WASTE)
// =========================================================================

const readLocalBuffer = (): PendingUsageBuffer | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LOCAL_BUFFER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.date !== 'string') return null;
    return {
      date: parsed.date,
      reads: clampNonNegativeInt(parsed.reads),
      writes: clampNonNegativeInt(parsed.writes),
      deletes: clampNonNegativeInt(parsed.deletes),
    };
  } catch {
    return null;
  }
};

const persistLocalBuffer = (buf: PendingUsageBuffer) => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_BUFFER_KEY, JSON.stringify(buf));
  } catch {
    // Ignore storage quota / private mode issues
  }
};

const ensureBufferInitialized = () => {
  const today = toDateKey();
  if (!memoryBuffer.date) {
    const stored = readLocalBuffer();
    if (stored && stored.date === today) {
      memoryBuffer = stored;
    } else {
      memoryBuffer = { date: today, reads: 0, writes: 0, deletes: 0 };
    }
  } else if (memoryBuffer.date !== today) {
    // Day rolled over: flush old day asynchronously and start fresh for today
    if (memoryBuffer.reads + memoryBuffer.writes + memoryBuffer.deletes > 0) {
      void flushFirebaseUsage(true);
    }
    memoryBuffer = { date: today, reads: 0, writes: 0, deletes: 0 };
    persistLocalBuffer(memoryBuffer);
  }

  if (!lifecycleListenersBound && typeof window !== 'undefined' && typeof document !== 'undefined') {
    lifecycleListenersBound = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        void flushFirebaseUsage(true);
      }
    });
    window.addEventListener('pagehide', () => {
      void flushFirebaseUsage(true);
    });
    window.addEventListener('storage', (evt) => {
      if (evt.key !== LOCAL_BUFFER_KEY) return;
      const stored = readLocalBuffer();
      if (stored && stored.date === toDateKey()) {
        memoryBuffer = stored;
        notifyPendingUsageListeners();
      }
    });
  }
};

export const getPendingUsageSnapshot = (): PendingUsageBuffer => {
  ensureBufferInitialized();
  return { ...memoryBuffer };
};

const maybeScheduleFlush = () => {
  const total = memoryBuffer.reads + memoryBuffer.writes + memoryBuffer.deletes;
  const elapsed = Date.now() - lastFlushTimestamp;
  if (total >= FLUSH_OP_THRESHOLD && elapsed >= FLUSH_MIN_INTERVAL_MS) {
    void flushFirebaseUsage(false);
  }
};

const scheduleFastDeleteFlush = () => {
  if (typeof window === 'undefined') return;
  if (fastFlushTimer !== null) {
    clearTimeout(fastFlushTimer);
  }
  fastFlushTimer = setTimeout(() => {
    fastFlushTimer = null;
    void flushFirebaseUsage(true);
  }, 1200);
};

export const trackFirestoreRead = (count = 1): void => {
  const n = clampNonNegativeInt(count);
  if (n <= 0) return;
  ensureBufferInitialized();
  memoryBuffer.reads += n;
  persistLocalBuffer(memoryBuffer);
  notifyPendingUsageListeners();
  maybeScheduleFlush();
};

export const trackFirestoreWrite = (count = 1): void => {
  const n = clampNonNegativeInt(count);
  if (n <= 0) return;
  ensureBufferInitialized();
  memoryBuffer.writes += n;
  persistLocalBuffer(memoryBuffer);
  notifyPendingUsageListeners();
  maybeScheduleFlush();
};

export const trackFirestoreDelete = (count = 1): void => {
  const n = clampNonNegativeInt(count);
  if (n <= 0) return;
  ensureBufferInitialized();
  memoryBuffer.deletes += n;
  persistLocalBuffer(memoryBuffer);
  notifyPendingUsageListeners();
  // Deletes are sparse and high-signal: coalesce bursts within 1.2s and persist immediately
  // so real-time delete counts show up right away across tabs and survive reloads.
  scheduleFastDeleteFlush();
};

/**
 * Sparsely flushes buffered in-memory counts into `platform_usage_daily/{YYYY-MM-DD}`
 * using atomic Firestore `increment(...)` so concurrent sessions merge cleanly with 1 write.
 */
export const flushFirebaseUsage = async (force = false): Promise<boolean> => {
  ensureBufferInitialized();
  const total = memoryBuffer.reads + memoryBuffer.writes + memoryBuffer.deletes;
  if (total === 0) return false;
  if (!force && total < FLUSH_OP_THRESHOLD && Date.now() - lastFlushTimestamp < FLUSH_MIN_INTERVAL_MS) {
    return false;
  }
  if (flushInFlight) return flushInFlight;

  const snapshot: PendingUsageBuffer = { ...memoryBuffer };
  // Optimistically clear buffer before async write so new ops during flush aren't lost
  memoryBuffer = { date: toDateKey(), reads: 0, writes: 0, deletes: 0 };
  persistLocalBuffer(memoryBuffer);
  notifyPendingUsageListeners();
  lastFlushTimestamp = Date.now();

  flushInFlight = (async () => {
    try {
      const ref = doc(db, FIREBASE_USAGE_COLLECTION, snapshot.date);
      await setDoc(
        ref,
        {
          date: snapshot.date,
          reads: increment(snapshot.reads),
          writes: increment(snapshot.writes + 1), // include this flush write itself
          deletes: increment(snapshot.deletes),
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      return true;
    } catch (err) {
      // Restore unsent deltas on failure so no count is dropped
      if (memoryBuffer.date === snapshot.date) {
        memoryBuffer.reads += snapshot.reads;
        memoryBuffer.writes += snapshot.writes;
        memoryBuffer.deletes += snapshot.deletes;
        persistLocalBuffer(memoryBuffer);
        notifyPendingUsageListeners();
      }
      console.warn('flushFirebaseUsage skipped:', err);
      return false;
    } finally {
      flushInFlight = null;
    }
  })();

  return flushInFlight;
};

// =========================================================================
// STORAGE ESTIMATION & HISTORY BUILDERS (PURE + TESTABLE)
// =========================================================================

/**
 * Estimates total Firestore storage footprint (MB) from platform school/student/teacher/class counts
 * when no manual storage calibration value is set.
 */
export const estimateDatabaseStorageMb = (
  schools: any[] = [],
  schoolStats: Record<string, any> = {}
): number => {
  const orgCount = Array.isArray(schools) ? schools.length : 0;
  let totalStudents = 0;
  let totalTeachers = 0;
  let totalClasses = 0;

  Object.values(schoolStats || {}).forEach((st: any) => {
    if (!st || typeof st !== 'object') return;
    totalStudents += clampNonNegativeInt(st.studentCount);
    totalTeachers += clampNonNegativeInt(st.teacherCount);
    totalClasses += clampNonNegativeInt(st.classCount);
  });

  // Conservative realistic Firestore document + index footprint estimate:
  // ~0.8 MB base platform metadata + ~0.45 MB/org + ~42 KB/student (evals, exams, rahle, portfolio)
  // + ~18 KB/teacher + ~14 KB/class
  const estimatedKb =
    800 +
    orgCount * 450 +
    totalStudents * 42 +
    totalTeachers * 18 +
    totalClasses * 14;
  return Math.round((estimatedKb / 1024) * 10) / 10;
};

/**
 * Builds a continuous day-by-day series (newest first) for the last `days` calendar days,
 * merging any pending in-memory counts into today's entry.
 */
export const buildUsageHistorySeries = (params: {
  records: DailyFirebaseUsageDoc[];
  days: UsageRangeDays;
  referenceDateKey?: string;
  pendingToday?: { date: string; reads: number; writes: number; deletes: number } | null;
}): DailyFirebaseUsageRow[] => {
  const { records, days, referenceDateKey = toDateKey(), pendingToday = null } = params;
  const byDate = new Map<string, DailyFirebaseUsageDoc>();
  records.forEach((rec) => {
    if (rec && rec.date) byDate.set(rec.date, rec);
  });

  const rows: DailyFirebaseUsageRow[] = [];
  for (let offset = 0; offset < days; offset++) {
    const key = shiftDateKey(referenceDateKey, -offset);
    const stored = byDate.get(key);
    const addPending = pendingToday && pendingToday.date === key;
    const reads = clampNonNegativeInt(stored?.reads) + (addPending ? clampNonNegativeInt(pendingToday.reads) : 0);
    const writes = clampNonNegativeInt(stored?.writes) + (addPending ? clampNonNegativeInt(pendingToday.writes) : 0);
    const deletes = clampNonNegativeInt(stored?.deletes) + (addPending ? clampNonNegativeInt(pendingToday.deletes) : 0);

    const readPercent = computeQuotaPercent(reads, SPARK_QUOTA_LIMITS.dailyReads);
    const writePercent = computeQuotaPercent(writes, SPARK_QUOTA_LIMITS.dailyWrites);
    const deletePercent = computeQuotaPercent(deletes, SPARK_QUOTA_LIMITS.dailyDeletes);
    const peakPercent = Math.max(readPercent, writePercent, deletePercent);

    rows.push({
      date: key,
      reads,
      writes,
      deletes,
      readPercent,
      writePercent,
      deletePercent,
      peakPercent,
      estimatedStorageMb:
        typeof stored?.estimatedStorageMb === 'number' && Number.isFinite(stored.estimatedStorageMb)
          ? Math.round(stored.estimatedStorageMb * 10) / 10
          : null,
      calibrated: Boolean(stored?.calibrated),
      calibrationNote: stored?.calibrationNote,
      reconstructed: Boolean(stored?.reconstructed),
      reconstructedEvents:
        typeof stored?.reconstructedEvents === 'number' ? stored.reconstructedEvents : undefined,
      reconstructedSources: Array.isArray(stored?.reconstructedSources)
        ? stored.reconstructedSources
        : undefined,
      updatedAt: stored?.updatedAt,
    });
  }

  return rows;
};

export const buildTodayQuotaMetrics = (params: {
  todayRow: DailyFirebaseUsageRow | null;
  fallbackStorageMb: number;
  latestCalibratedStorageMb?: number | null;
}): SparkQuotaMetricSummary[] => {
  const { todayRow, fallbackStorageMb, latestCalibratedStorageMb = null } = params;
  const reads = todayRow?.reads ?? 0;
  const writes = todayRow?.writes ?? 0;
  const deletes = todayRow?.deletes ?? 0;
  const storageUsed =
    todayRow?.estimatedStorageMb !== null && todayRow?.estimatedStorageMb !== undefined
      ? todayRow.estimatedStorageMb
      : latestCalibratedStorageMb !== null && latestCalibratedStorageMb !== undefined
      ? latestCalibratedStorageMb
      : fallbackStorageMb;

  const readPct = computeQuotaPercent(reads, SPARK_QUOTA_LIMITS.dailyReads);
  const writePct = computeQuotaPercent(writes, SPARK_QUOTA_LIMITS.dailyWrites);
  const deletePct = computeQuotaPercent(deletes, SPARK_QUOTA_LIMITS.dailyDeletes);
  const storagePct = computeQuotaPercent(storageUsed, SPARK_QUOTA_LIMITS.storageMb);

  return [
    {
      key: 'reads',
      label: 'Günlük Okuma (Reads)',
      used: reads,
      limit: SPARK_QUOTA_LIMITS.dailyReads,
      percent: readPct,
      tone: getQuotaTone(readPct),
    },
    {
      key: 'writes',
      label: 'Günlük Yazma (Writes)',
      used: writes,
      limit: SPARK_QUOTA_LIMITS.dailyWrites,
      percent: writePct,
      tone: getQuotaTone(writePct),
    },
    {
      key: 'deletes',
      label: 'Günlük Silme (Deletes)',
      used: deletes,
      limit: SPARK_QUOTA_LIMITS.dailyDeletes,
      percent: deletePct,
      tone: getQuotaTone(deletePct),
    },
    {
      key: 'storage',
      label: 'Tahmini Veritabanı Depolaması',
      used: Math.round(storageUsed * 10) / 10,
      limit: SPARK_QUOTA_LIMITS.storageMb,
      unit: 'MB',
      percent: storagePct,
      tone: getQuotaTone(storagePct),
    },
  ];
};

// =========================================================================
// RETROACTIVE FIREBASE HISTORY RECONSTRUCTION (PURE HELPERS + SCANNER)
// =========================================================================

export interface DailyActivityBuckets {
  auditReads: number;
  auditWrites: number;
  auditDeletes: number;
  moduleReads: number;
  moduleWrites: number;
  moduleDeletes: number;
  independentReads: number;
  independentWrites: number;
  independentDeletes: number;
  eventCount: number;
  sources: Set<string>;
}

export interface BackfillUsageResult {
  records: DailyFirebaseUsageDoc[];
  filledDays: number;
  updatedDocs: number;
  scannedEvents: number;
  sourcesUsed: string[];
}

const createEmptyBucket = (): DailyActivityBuckets => ({
  auditReads: 0,
  auditWrites: 0,
  auditDeletes: 0,
  moduleReads: 0,
  moduleWrites: 0,
  moduleDeletes: 0,
  independentReads: 0,
  independentWrites: 0,
  independentDeletes: 0,
  eventCount: 0,
  sources: new Set<string>(),
});

/**
 * Extracts a YYYY-MM-DD local date key from ISO strings, YYYY-MM-DD, DD.MM.YYYY,
 * Firestore Timestamp objects, or epoch milliseconds.
 */
export const extractDateKeyFromValue = (val: unknown): string | null => {
  if (val === null || val === undefined) return null;

  if (val instanceof Date) {
    return Number.isNaN(val.getTime()) ? null : toDateKey(val);
  }

  if (typeof val === 'number' && Number.isFinite(val)) {
    const ms = val > 10_000_000_000 ? val : val > 1_000_000_000 ? val * 1000 : 0;
    if (!ms) return null;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : toDateKey(d);
  }

  if (typeof val === 'object') {
    const obj = val as any;
    if (typeof obj.toDate === 'function') {
      try {
        const d = obj.toDate();
        return d instanceof Date && !Number.isNaN(d.getTime()) ? toDateKey(d) : null;
      } catch {
        return null;
      }
    }
    if (typeof obj.seconds === 'number' && Number.isFinite(obj.seconds)) {
      const d = new Date(obj.seconds * 1000);
      return Number.isNaN(d.getTime()) ? null : toDateKey(d);
    }
    return null;
  }

  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return null;

    // Plain YYYY-MM-DD
    const plainIso = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (plainIso) {
      return `${plainIso[1]}-${plainIso[2]}-${plainIso[3]}`;
    }

    // Turkish DD.MM.YYYY (optionally followed by time)
    const trDate = trimmed.match(/^(\d{2})\.(\d{2})\.(\d{4})(?:\s|$)/);
    if (trDate) {
      return `${trDate[3]}-${trDate[2]}-${trDate[1]}`;
    }

    // Full ISO timestamp (e.g. 2026-12-24T18:47:12.000Z) -> convert to local day key
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime()) && parsed.getFullYear() >= 2020 && parsed.getFullYear() <= 2100) {
      return toDateKey(parsed);
    }
  }

  return null;
};

/**
 * Estimates the realistic Firestore operations performed for a real audit log action.
 */
export const estimateOpsForAuditAction = (
  action?: string,
  actorRole?: string
): { reads: number; writes: number; deletes: number } => {
  const act = String(action || '').toUpperCase().trim();
  const role = String(actorRole || '').toLowerCase().trim();

  if (act === 'LOGIN') {
    const isStaff =
      role === 'admin' ||
      role === 'superadmin' ||
      role === 'teacher' ||
      role === 'öğretmen' ||
      role === 'yönetici' ||
      role === 'ilce_mem' ||
      role === 'il_mem';
    return { reads: isStaff ? 26 : 14, writes: 1, deletes: 0 };
  }
  if (act === 'LOGOUT') {
    return { reads: 1, writes: 1, deletes: 0 };
  }
  if (
    act.startsWith('DELETE') ||
    act.includes('DELETE') ||
    act.includes('REMOVE') ||
    act.includes('PURGE') ||
    act.includes('TRASH') ||
    act.endsWith('_SIL') ||
    act.startsWith('SIL_') ||
    act === 'SIL'
  ) {
    return { reads: 3, writes: 1, deletes: 1 };
  }
  if (act === 'CREATE_CLOUD_BACKUP' || act === 'CREATE_BACKUP' || act === 'RESTORE_BACKUP') {
    return { reads: 48, writes: 16, deletes: 0 };
  }
  if (act === 'SAVE_EXAM_ANALYSIS' || act === 'YAZILI_ANALIZ') {
    return { reads: 10, writes: 3, deletes: 0 };
  }
  if (
    act === 'SUBMIT_HOMEWORK' ||
    act === 'HOMEWORK_DONE' ||
    act === 'SOLVE_TEST' ||
    act === 'SUBMIT_GK_TEST' ||
    act === 'SPEED_READING' ||
    act === 'HIZLI_OKUMA' ||
    act === 'SUBMIT_GUIDANCE' ||
    act === 'FILL_FORM'
  ) {
    return { reads: 7, writes: 2, deletes: 0 };
  }
  if (
    act === 'SAVE_EVALUATION' ||
    act === 'EVALUATE_TASK' ||
    act === 'UPDATE_PORTFOLIO' ||
    act === 'SAVE_PORTFOLIO'
  ) {
    return { reads: 5, writes: 2, deletes: 0 };
  }
  if (
    act === 'ADD_BEHAVIOR' ||
    act === 'ADD_DEVCARD' ||
    act === 'SCORE_DEVCARD' ||
    act === 'ADD_ACTIVITY' ||
    act === 'ADD_TEACHER_PERF'
  ) {
    return { reads: 4, writes: 2, deletes: 0 };
  }
  return { reads: 4, writes: 1, deletes: 0 };
};

/**
 * Combines bucketed Firebase activity with existing `platform_usage_daily` docs without
 * double-counting overlapping audit/module sources and without ever overwriting
 * manually calibrated days.
 */
export const mergeReconstructedUsageWithExisting = (params: {
  buckets: Map<string, DailyActivityBuckets>;
  existingRecords: DailyFirebaseUsageDoc[];
  nowIso?: string;
}): {
  mergedRecords: DailyFirebaseUsageDoc[];
  changedDocs: DailyFirebaseUsageDoc[];
} => {
  const { buckets, existingRecords, nowIso = new Date().toISOString() } = params;
  const existingByDate = new Map<string, DailyFirebaseUsageDoc>();
  existingRecords.forEach((rec) => {
    if (rec?.date) existingByDate.set(rec.date, rec);
  });

  const allDates = new Set<string>([
    ...Array.from(existingByDate.keys()),
    ...Array.from(buckets.keys()),
  ]);

  const mergedRecords: DailyFirebaseUsageDoc[] = [];
  const changedDocs: DailyFirebaseUsageDoc[] = [];

  Array.from(allDates)
    .sort((a, b) => b.localeCompare(a))
    .forEach((dateKey) => {
      const existing = existingByDate.get(dateKey);
      const bucket = buckets.get(dateKey);

      if (existing?.calibrated) {
        mergedRecords.push(existing);
        return;
      }

      if (!bucket || bucket.eventCount === 0) {
        if (existing) mergedRecords.push(existing);
        return;
      }

      // Blend overlapping audit + module signals conservatively so we don't inflate recent days,
      // while still capturing full module activity on older days (>30d) where audit logs were pruned.
      const recReads =
        Math.max(bucket.auditReads, bucket.moduleReads) +
        Math.round(Math.min(bucket.auditReads, bucket.moduleReads) * 0.35) +
        bucket.independentReads;
      const recWrites =
        Math.max(bucket.auditWrites, bucket.moduleWrites) +
        Math.round(Math.min(bucket.auditWrites, bucket.moduleWrites) * 0.35) +
        bucket.independentWrites;
      const recDeletes =
        Math.max(bucket.auditDeletes, bucket.independentDeletes) + bucket.moduleDeletes;

      const prevReads = clampNonNegativeInt(existing?.reads);
      const prevWrites = clampNonNegativeInt(existing?.writes);
      const prevDeletes = clampNonNegativeInt(existing?.deletes);

      const nextReads = Math.max(prevReads, recReads);
      const nextWrites = Math.max(prevWrites, recWrites);
      const nextDeletes = Math.max(prevDeletes, recDeletes);

      const didIncrease =
        nextReads > prevReads || nextWrites > prevWrites || nextDeletes > prevDeletes;

      const nextDoc: DailyFirebaseUsageDoc = {
        ...(existing || {}),
        date: dateKey,
        reads: nextReads,
        writes: nextWrites,
        deletes: nextDeletes,
        calibrated: false,
        reconstructed: didIncrease ? true : Boolean(existing?.reconstructed),
        reconstructedAt: didIncrease ? nowIso : existing?.reconstructedAt,
        reconstructedEvents: Math.max(
          clampNonNegativeInt(existing?.reconstructedEvents),
          bucket.eventCount
        ),
        reconstructedSources: Array.from(bucket.sources).sort(),
        updatedAt: didIncrease ? nowIso : existing?.updatedAt || nowIso,
      };

      mergedRecords.push(nextDoc);
      if (didIncrease && nextReads + nextWrites + nextDeletes > 0) {
        changedDocs.push(nextDoc);
      }
    });

  return { mergedRecords, changedDocs };
};

// =========================================================================
// FIRESTORE READ / CALIBRATION / RETROACTIVE BACKFILL OPERATIONS
// =========================================================================

/**
 * Fetches up to the last `days` (max 90) daily usage documents in a single bounded query.
 */
export const fetchFirebaseUsageHistory = async (
  days: UsageRangeDays = 90
): Promise<DailyFirebaseUsageDoc[]> => {
  const todayKey = toDateKey();
  const startKey = shiftDateKey(todayKey, -(days - 1));
  const colRef = collection(db, FIREBASE_USAGE_COLLECTION);

  try {
    const q = query(
      colRef,
      where('date', '>=', startKey),
      orderBy('date', 'desc'),
      limit(days + 5)
    );
    const snap = await getDocs(q);
    const out: DailyFirebaseUsageDoc[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data() as Partial<DailyFirebaseUsageDoc>;
      const date = typeof data?.date === 'string' ? data.date : docSnap.id;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
      out.push({
        date,
        reads: clampNonNegativeInt(data?.reads),
        writes: clampNonNegativeInt(data?.writes),
        deletes: clampNonNegativeInt(data?.deletes),
        estimatedStorageMb:
          typeof data?.estimatedStorageMb === 'number' && Number.isFinite(data.estimatedStorageMb)
            ? data.estimatedStorageMb
            : null,
        calibrated: Boolean(data?.calibrated),
        calibratedAt: data?.calibratedAt,
        calibratedBy: data?.calibratedBy,
        calibrationNote: data?.calibrationNote,
        reconstructed: Boolean(data?.reconstructed),
        reconstructedAt: data?.reconstructedAt,
        reconstructedEvents:
          typeof data?.reconstructedEvents === 'number' ? data.reconstructedEvents : undefined,
        reconstructedSources: Array.isArray(data?.reconstructedSources)
          ? data.reconstructedSources
          : undefined,
        updatedAt: data?.updatedAt,
      });
    });
    // Record our own read in the sparse in-memory buffer (no immediate write!)
    trackFirestoreRead(Math.max(1, out.length));
    return out;
  } catch (err) {
    // Fallback: read today's document directly if index/query isn't ready
    try {
      const todaySnap = await getDoc(doc(db, FIREBASE_USAGE_COLLECTION, todayKey));
      if (todaySnap.exists()) {
        const data = todaySnap.data() as Partial<DailyFirebaseUsageDoc>;
        return [
          {
            date: todayKey,
            reads: clampNonNegativeInt(data?.reads),
            writes: clampNonNegativeInt(data?.writes),
            deletes: clampNonNegativeInt(data?.deletes),
            estimatedStorageMb:
              typeof data?.estimatedStorageMb === 'number' ? data.estimatedStorageMb : null,
            calibrated: Boolean(data?.calibrated),
            calibratedAt: data?.calibratedAt,
            calibratedBy: data?.calibratedBy,
            calibrationNote: data?.calibrationNote,
            reconstructed: Boolean(data?.reconstructed),
            reconstructedAt: data?.reconstructedAt,
            reconstructedEvents:
              typeof data?.reconstructedEvents === 'number' ? data.reconstructedEvents : undefined,
            reconstructedSources: Array.isArray(data?.reconstructedSources)
              ? data.reconstructedSources
              : undefined,
            updatedAt: data?.updatedAt,
          },
        ];
      }
    } catch {
      // ignore fallback error
    }
    console.warn('fetchFirebaseUsageHistory warning:', err);
    return [];
  }
};

const parseUsageDocSnapshot = (
  docId: string,
  data: Partial<DailyFirebaseUsageDoc> | undefined
): DailyFirebaseUsageDoc | null => {
  if (!data) return null;
  const date = typeof data?.date === 'string' ? data.date : docId;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  return {
    date,
    reads: clampNonNegativeInt(data?.reads),
    writes: clampNonNegativeInt(data?.writes),
    deletes: clampNonNegativeInt(data?.deletes),
    estimatedStorageMb:
      typeof data?.estimatedStorageMb === 'number' && Number.isFinite(data.estimatedStorageMb)
        ? data.estimatedStorageMb
        : null,
    calibrated: Boolean(data?.calibrated),
    calibratedAt: data?.calibratedAt,
    calibratedBy: data?.calibratedBy,
    calibrationNote: data?.calibrationNote,
    reconstructed: Boolean(data?.reconstructed),
    reconstructedAt: data?.reconstructedAt,
    reconstructedEvents:
      typeof data?.reconstructedEvents === 'number' ? data.reconstructedEvents : undefined,
    reconstructedSources: Array.isArray(data?.reconstructedSources)
      ? data.reconstructedSources
      : undefined,
    updatedAt: data?.updatedAt,
  };
};

/**
 * Real-time subscription to `platform_usage_daily` for the last `days` calendar days.
 * Keeps Reads / Writes / Deletes live-synced across all open tabs and admin actions.
 */
export const subscribeFirebaseUsageHistory = (
  days: UsageRangeDays = 90,
  onUpdate: (records: DailyFirebaseUsageDoc[]) => void,
  onError?: (err: unknown) => void
): (() => void) => {
  const todayKey = toDateKey();
  const startKey = shiftDateKey(todayKey, -(days - 1));
  const colRef = collection(db, FIREBASE_USAGE_COLLECTION);

  let fallbackUnsub: (() => void) | null = null;
  let primaryUnsub: (() => void) | null = null;
  let disposed = false;

  try {
    const q = query(
      colRef,
      where('date', '>=', startKey),
      orderBy('date', 'desc'),
      limit(days + 5)
    );
    primaryUnsub = onSnapshot(
      q,
      (snap) => {
        if (disposed) return;
        const out: DailyFirebaseUsageDoc[] = [];
        snap.forEach((docSnap) => {
          const parsed = parseUsageDocSnapshot(
            docSnap.id,
            docSnap.data() as Partial<DailyFirebaseUsageDoc>
          );
          if (parsed) out.push(parsed);
        });
        onUpdate(out);
      },
      (err) => {
        if (disposed) return;
        console.warn('subscribeFirebaseUsageHistory query fallback:', err);
        onError?.(err);
        // Fallback: listen to today's document directly
        if (!fallbackUnsub) {
          fallbackUnsub = onSnapshot(
            doc(db, FIREBASE_USAGE_COLLECTION, todayKey),
            (todaySnap) => {
              if (disposed) return;
              if (todaySnap.exists()) {
                const parsed = parseUsageDocSnapshot(
                  todayKey,
                  todaySnap.data() as Partial<DailyFirebaseUsageDoc>
                );
                if (parsed) onUpdate([parsed]);
              }
            },
            () => {}
          );
        }
      }
    );
  } catch (err) {
    onError?.(err);
  }

  return () => {
    disposed = true;
    try {
      primaryUnsub?.();
    } catch {}
    try {
      fallbackUnsub?.();
    } catch {}
  };
};

/**
 * Scans real timestamped Firestore collections across the platform (audit_logs, error_logs,
 * deleted_items, rahle_hafizlik, behaviorLog, homework_progress, assignments, guidance_responses,
 * sinav_analizleri, gk_progress, hizli_okuma_records, evaluations, platform_changelog,
 * system_global_backups, support_tickets, materials_sharing, documents_sharing, makale_submissions,
 * mit_study_sessions, mit_mental_math_results) over the last `days` calendar days, reconstructs
 * daily Read/Write/Delete activity, and persists changed non-calibrated days to `platform_usage_daily`.
 */
export const backfillUsageHistoryFromFirebase = async (params: {
  schools: any[];
  existingRecords: DailyFirebaseUsageDoc[];
  days?: UsageRangeDays;
  onProgress?: (msg: string) => void;
}): Promise<BackfillUsageResult> => {
  const { schools = [], existingRecords = [], days = 90, onProgress } = params;
  const todayKey = toDateKey();
  const startKey = shiftDateKey(todayKey, -(days - 1));
  const cutoffIso = parseDateKey(startKey).toISOString();

  const buckets = new Map<string, DailyActivityBuckets>();
  const globalSourcesUsed = new Set<string>();
  let totalScannedEvents = 0;

  const isInWindow = (dateKey: string | null): dateKey is string =>
    Boolean(dateKey && dateKey >= startKey && dateKey <= todayKey);

  const ensureBucket = (dateKey: string): DailyActivityBuckets => {
    let b = buckets.get(dateKey);
    if (!b) {
      b = createEmptyBucket();
      buckets.set(dateKey, b);
    }
    return b;
  };

  const addBucketOps = (
    dateKey: string | null,
    kind: 'audit' | 'module' | 'independent',
    ops: { reads: number; writes: number; deletes?: number },
    sourceLabel: string
  ) => {
    if (!isInWindow(dateKey)) return;
    const b = ensureBucket(dateKey);
    const r = clampNonNegativeInt(ops.reads);
    const w = clampNonNegativeInt(ops.writes);
    const d = clampNonNegativeInt(ops.deletes ?? 0);
    if (kind === 'audit') {
      b.auditReads += r;
      b.auditWrites += w;
      b.auditDeletes += d;
    } else if (kind === 'module') {
      b.moduleReads += r;
      b.moduleWrites += w;
      b.moduleDeletes += d;
    } else {
      b.independentReads += r;
      b.independentWrites += w;
      b.independentDeletes += d;
    }
    b.eventCount += 1;
    b.sources.add(sourceLabel);
    globalSourcesUsed.add(sourceLabel);
    totalScannedEvents += 1;
  };

  const extractFirstDate = (data: Record<string, any> | undefined | null, fields: string[]) => {
    if (!data || typeof data !== 'object') return null;
    for (const f of fields) {
      const k = extractDateKeyFromValue(data[f]);
      if (isInWindow(k)) return k;
    }
    return null;
  };

  const safeGetDocs = async (colName: string, dateField?: string, maxLimit = 400) => {
    try {
      if (dateField) {
        const q = query(
          collection(db, colName),
          where(dateField, '>=', cutoffIso),
          orderBy(dateField, 'desc'),
          limit(maxLimit)
        );
        const snap = await getDocs(q);
        return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, any>) }));
      }
      const snap = await getDocs(query(collection(db, colName), limit(maxLimit)));
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, any>) }));
    } catch {
      // Fallback without where/orderBy if index is missing or field types are mixed
      try {
        const snap = await getDocs(query(collection(db, colName), limit(Math.min(maxLimit, 350))));
        return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, any>) }));
      } catch {
        return [] as Array<Record<string, any>>;
      }
    }
  };

  // 1. Global platform collections (parallel, strictly bounded)
  onProgress?.('Genel Firebase koleksiyonları taranıyor (hata kayıtları, yedekler, paylaşımlar)...');
  await Promise.all([
    safeGetDocs('error_logs', 'createdAt', 1200).then((docs) => {
      docs.forEach((d) => {
        const dk = extractFirstDate(d, ['createdAt', 'timestamp', 'date']);
        addBucketOps(dk, 'independent', { reads: 5, writes: 1, deletes: 0 }, 'error_logs');
      });
    }),
    safeGetDocs('platform_changelog', undefined, 300).then((docs) => {
      docs.forEach((d) => {
        const dk = extractFirstDate(d, ['publishedAt', 'createdAt', 'updatedAt', 'date']);
        addBucketOps(dk, 'independent', { reads: 3, writes: 1, deletes: 0 }, 'platform_changelog');
      });
    }),
    safeGetDocs('system_global_backups', undefined, 120).then((docs) => {
      docs.forEach((d) => {
        const dk = extractFirstDate(d, ['createdAt', 'timestamp', 'date']);
        addBucketOps(dk, 'independent', { reads: 320, writes: 24, deletes: 0 }, 'system_global_backups');
      });
    }),
    safeGetDocs('support_tickets', undefined, 300).then((docs) => {
      docs.forEach((d) => {
        const dk = extractFirstDate(d, ['updatedAt', 'createdAt', 'timestamp', 'date']);
        addBucketOps(dk, 'module', { reads: 6, writes: 2, deletes: 0 }, 'support_tickets');
      });
    }),
    safeGetDocs('materials_sharing', undefined, 250).then((docs) => {
      docs.forEach((d) => {
        const dk = extractFirstDate(d, ['createdAt', 'updatedAt', 'date']);
        addBucketOps(dk, 'module', { reads: 5, writes: 1, deletes: 0 }, 'materials_sharing');
      });
    }),
    safeGetDocs('documents_sharing', undefined, 250).then((docs) => {
      docs.forEach((d) => {
        const dk = extractFirstDate(d, ['uploadedAt', 'createdAt', 'updatedAt', 'date']);
        addBucketOps(dk, 'module', { reads: 5, writes: 1, deletes: 0 }, 'documents_sharing');
      });
    }),
    safeGetDocs('makale_submissions', undefined, 300).then((docs) => {
      docs.forEach((d) => {
        const dk = extractFirstDate(d, ['submittedAt', 'updatedAt', 'createdAt', 'date']);
        addBucketOps(dk, 'module', { reads: 6, writes: 2, deletes: 0 }, 'makale_submissions');
      });
    }),
    safeGetDocs('mit_study_sessions', undefined, 350).then((docs) => {
      docs.forEach((d) => {
        const dk = extractFirstDate(d, ['date', 'createdAt', 'timestamp', 'completedAt']);
        addBucketOps(dk, 'module', { reads: 5, writes: 1, deletes: 0 }, 'mit_study_sessions');
      });
    }),
    safeGetDocs('mit_mental_math_results', undefined, 350).then((docs) => {
      docs.forEach((d) => {
        const dk = extractFirstDate(d, ['date', 'createdAt', 'timestamp']);
        addBucketOps(dk, 'module', { reads: 4, writes: 1, deletes: 0 }, 'mit_mental_math_results');
      });
    }),
  ]);

  // 2. Per-school collections + superadmin/default audit & trash logs (parallel batches of 3)
  const schoolIds: string[] = Array.from(
    new Set([
      ...(schools || [])
        .map((s: any) => String(s?.id || '').trim())
        .filter(Boolean),
      'superadmin',
      'default',
    ])
  ).slice(0, 30);

  for (let i = 0; i < schoolIds.length; i += 3) {
    const batchIds = schoolIds.slice(i, i + 3);
    onProgress?.(
      `Kurum kayıtları taranıyor (${Math.min(i + batchIds.length, schoolIds.length)}/${schoolIds.length})...`
    );

    await Promise.all(
      batchIds.map(async (schoolId) => {
        const isDefault = schoolId === 'default';
        const isSuperAdminScope = schoolId === 'superadmin';
        const suffix = isDefault ? '' : `_${schoolId}`;
        const sysCol = isDefault ? 'system' : `system_${schoolId}`;

        const baseTasks: Promise<any>[] = [
          // A. Audit Logs (richest per-day source for logins, saves, deletes)
          safeGetDocs(`audit_logs_${schoolId}`, 'timestamp', 1500).then((docs) => {
            docs.forEach((d) => {
              const dk = extractFirstDate(d, ['timestamp', 'createdAt', 'date']);
              if (!isInWindow(dk)) return;
              const baseOps = estimateOpsForAuditAction(d.action, d.actor?.role);
              const explicitDeleted = clampNonNegativeInt(
                d.deletedCount ?? d.newValue?.deletedCount ?? d.meta?.deletedCount ?? 0
              );
              const ops = {
                reads: baseOps.reads,
                writes: baseOps.writes,
                deletes: Math.max(baseOps.deletes, explicitDeleted),
              };
              addBucketOps(dk, 'audit', ops, 'audit_logs');
            });
          }),

          // B. Trash / Soft Deletes (exact delete counts)
          safeGetDocs(isDefault ? 'deleted_items' : `deleted_items_${schoolId}`, 'deletedAt', 300).then(
            (docs) => {
              docs.forEach((d) => {
                if (d.parentTrashId) return;
                const dk = extractFirstDate(d, ['deletedAt', 'createdAt']);
                const extraParts = clampNonNegativeInt(d.payloadOverflowParts);
                addBucketOps(
                  dk,
                  'independent',
                  { reads: 3, writes: 1, deletes: 1 + extraParts },
                  'deleted_items'
                );
              });
            }
          ),
        ];

        if (isSuperAdminScope) {
          await Promise.all(baseTasks);
          return;
        }

        await Promise.all([
          ...baseTasks,

          // C. Rahle Hafızlık dailyEntries (keyed by YYYY-MM-DD — spans full 90 days!)
          (async () => {
            const seenStudentDays = new Set<string>();
            const perStudentDocs = await safeGetDocs(`rahle_hafizlik_${schoolId}`, undefined, 250);
            perStudentDocs.forEach((d) => {
              const entries = d.dailyEntries;
              if (entries && typeof entries === 'object') {
                Object.keys(entries).forEach((entryDate) => {
                  const dk = extractDateKeyFromValue(entryDate);
                  if (!isInWindow(dk)) return;
                  const sig = `${d.id}|${dk}`;
                  if (seenStudentDays.has(sig)) return;
                  seenStudentDays.add(sig);
                  addBucketOps(dk, 'module', { reads: 6, writes: 2, deletes: 0 }, 'rahle_hafizlik');
                });
              }
            });
            try {
              const legacySnap = await getDoc(doc(db, 'rahle_hafizlik', schoolId));
              if (legacySnap.exists()) {
                const profiles = (legacySnap.data() as any)?.profiles || {};
                Object.entries(profiles).forEach(([stuKey, prof]: [string, any]) => {
                  const entries = prof?.dailyEntries;
                  if (entries && typeof entries === 'object') {
                    Object.keys(entries).forEach((entryDate) => {
                      const dk = extractDateKeyFromValue(entryDate);
                      if (!isInWindow(dk)) return;
                      const sig = `${stuKey}|${dk}`;
                      if (seenStudentDays.has(sig)) return;
                      seenStudentDays.add(sig);
                      addBucketOps(dk, 'module', { reads: 6, writes: 2, deletes: 0 }, 'rahle_hafizlik');
                    });
                  }
                });
              }
            } catch {
              // ignore legacy doc missing
            }
          })(),

          // D. Behavior logs inside system_{schoolId}/behaviorLog
          (async () => {
            try {
              const bSnap = await getDoc(doc(db, sysCol, 'behaviorLog'));
              if (bSnap.exists()) {
                const logs = (bSnap.data() as any)?.logs;
                if (Array.isArray(logs)) {
                  logs.forEach((item: any) => {
                    const dk = extractFirstDate(item, ['timestamp', 'createdAt', 'date']);
                    addBucketOps(dk, 'module', { reads: 4, writes: 2, deletes: 0 }, 'behavior_logs');
                  });
                }
              }
            } catch {
              // ignore missing doc
            }
          })(),

          // E. Homework progress & assignments
          safeGetDocs(`homework_progress${suffix}`, undefined, 400).then((docs) => {
            docs.forEach((d) => {
              const dk = extractFirstDate(d, ['updatedAt', 'completedAt', 'submittedAt', 'createdAt', 'date']);
              addBucketOps(dk, 'module', { reads: 6, writes: 2, deletes: 0 }, 'homework_progress');
            });
          }),
          safeGetDocs(`assignments${suffix}`, undefined, 200).then((docs) => {
            docs.forEach((d) => {
              const dk = extractFirstDate(d, ['createdAt', 'updatedAt', 'date']);
              addBucketOps(dk, 'module', { reads: 8, writes: 2, deletes: 0 }, 'assignments');
            });
          }),

          // F. Guidance responses, Written Exams, Genel Kültür & Hızlı Okuma
          safeGetDocs(`guidance_responses${suffix}`, undefined, 250).then((docs) => {
            docs.forEach((d) => {
              const dk = extractFirstDate(d, ['createdAt', 'submittedAt', 'timestamp', 'date']);
              addBucketOps(dk, 'module', { reads: 6, writes: 2, deletes: 0 }, 'guidance_responses');
            });
          }),
          safeGetDocs(`sinav_analizleri${suffix}`, undefined, 150).then((docs) => {
            docs.forEach((d) => {
              const dk = extractFirstDate(d, ['updatedAt', 'createdAt', 'date']);
              addBucketOps(dk, 'module', { reads: 12, writes: 4, deletes: 0 }, 'sinav_analizleri');
            });
          }),
          safeGetDocs(`gk_progress${suffix}`, undefined, 300).then((docs) => {
            docs.forEach((d) => {
              const dk = extractFirstDate(d, ['completedAt', 'updatedAt', 'createdAt', 'date']);
              addBucketOps(dk, 'module', { reads: 5, writes: 2, deletes: 0 }, 'gk_progress');
            });
          }),
          safeGetDocs(`hizli_okuma_records${suffix}`, undefined, 300).then((docs) => {
            docs.forEach((d) => {
              const dk = extractFirstDate(d, ['createdAt', 'timestamp', 'date']);
              addBucketOps(dk, 'module', { reads: 5, writes: 2, deletes: 0 }, 'hizli_okuma');
            });
          }),

          // G. Evaluations docs (check top-level updatedAt / savedAt)
          safeGetDocs(`evaluations${suffix}`, undefined, 350).then((docs) => {
            docs.forEach((d) => {
              const dk = extractFirstDate(d, ['updatedAt', 'savedAt', 'createdAt', 'date']);
              addBucketOps(dk, 'module', { reads: 5, writes: 2, deletes: 0 }, 'evaluations');
            });
          }),
        ]);
      })
    );
  }

  onProgress?.('Günlük kota geçmişi hesaplanıyor ve Firebase veritabanına işleniyor...');

  const { mergedRecords, changedDocs } = mergeReconstructedUsageWithExisting({
    buckets,
    existingRecords,
  });

  // Persist changed reconstructed days to `platform_usage_daily` in safe Firestore batches
  let writtenCount = 0;
  for (let i = 0; i < changedDocs.length; i += 400) {
    const chunk = changedDocs.slice(i, i + 400);
    try {
      const batch = writeBatch(db);
      chunk.forEach((docItem) => {
        const cleanPayload: Record<string, any> = {
          date: docItem.date,
          reads: docItem.reads,
          writes: docItem.writes,
          deletes: docItem.deletes,
          reconstructed: Boolean(docItem.reconstructed),
          reconstructedAt: docItem.reconstructedAt || new Date().toISOString(),
          reconstructedEvents: docItem.reconstructedEvents ?? 0,
          reconstructedSources: docItem.reconstructedSources ?? [],
          updatedAt: docItem.updatedAt || new Date().toISOString(),
        };
        batch.set(doc(db, FIREBASE_USAGE_COLLECTION, docItem.date), cleanPayload, { merge: true });
      });
      await batch.commit();
      writtenCount += chunk.length;
    } catch (err) {
      console.warn('backfillUsageHistoryFromFirebase batch commit warning:', err);
    }
  }

  const filledDays = mergedRecords.filter(
    (r) => r.date >= startKey && r.date <= todayKey && r.reads + r.writes + r.deletes > 0
  ).length;

  return {
    records: mergedRecords,
    filledDays,
    updatedDocs: writtenCount,
    scannedEvents: totalScannedEvents,
    sourcesUsed: Array.from(globalSourcesUsed).sort(),
  };
};

/**
 * Allows the Super Admin to manually calibrate any day's usage counts (and optional storage MB)
 * to match official Firebase Console numbers 1:1.
 */
export const calibrateDailyUsage = async (params: {
  date: string;
  reads: number;
  writes: number;
  deletes: number;
  estimatedStorageMb?: number | null;
  actorName: string;
  note?: string;
}): Promise<DailyFirebaseUsageDoc> => {
  const dateKey = /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : toDateKey();
  const now = new Date().toISOString();
  const payload: DailyFirebaseUsageDoc = {
    date: dateKey,
    reads: clampNonNegativeInt(params.reads),
    writes: clampNonNegativeInt(params.writes),
    deletes: clampNonNegativeInt(params.deletes),
    ...(typeof params.estimatedStorageMb === 'number' &&
    Number.isFinite(params.estimatedStorageMb) &&
    params.estimatedStorageMb >= 0
      ? { estimatedStorageMb: Math.round(params.estimatedStorageMb * 10) / 10 }
      : {}),
    calibrated: true,
    calibratedAt: now,
    calibratedBy: String(params.actorName || 'Süper Yönetici').trim(),
    calibrationNote: String(params.note || 'Firebase Console resmi değerleriyle kalibre edildi.').trim(),
    reconstructed: false,
    updatedAt: now,
  };

  await setDoc(doc(db, FIREBASE_USAGE_COLLECTION, dateKey), payload, { merge: true });

  // Reset matching pending buffer for that date so we don't double-count after calibration
  ensureBufferInitialized();
  if (memoryBuffer.date === dateKey) {
    memoryBuffer = { date: dateKey, reads: 0, writes: 0, deletes: 0 };
    persistLocalBuffer(memoryBuffer);
  }
  lastFlushTimestamp = Date.now();
  return payload;
};
