import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Database,
  Flame,
  HardDrive,
  History,
  RefreshCw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  backfillUsageHistoryFromFirebase,
  buildTodayQuotaMetrics,
  buildUsageHistorySeries,
  calibrateDailyUsage,
  DailyFirebaseUsageDoc,
  DailyFirebaseUsageRow,
  estimateDatabaseStorageMb,
  fetchFirebaseUsageHistory,
  flushFirebaseUsage,
  formatDisplayDateTr,
  formatShortDateTr,
  formatTrDecimal,
  formatTrInt,
  formatTrPercent,
  getPendingUsageSnapshot,
  getQuotaTone,
  QuotaTone,
  SPARK_QUOTA_LIMITS,
  subscribeFirebaseUsageHistory,
  subscribePendingUsage,
  toDateKey,
  UsageRangeDays,
} from '../utils/firebaseUsageTracker';

interface FirebaseSparkQuotaSectionProps {
  currentUser?: any;
  schools?: any[];
  schoolStats?: Record<string, any>;
}

type ChartMetricKey = 'peak' | 'reads' | 'writes' | 'deletes';

const TONE_CLASSES: Record<
  QuotaTone,
  {
    bar: string;
    text: string;
    statusLabel: string;
  }
> = {
  emerald: {
    bar: 'bg-emerald-500',
    text: 'text-emerald-700',
    statusLabel: 'Normal',
  },
  amber: {
    bar: 'bg-amber-500',
    text: 'text-amber-700',
    statusLabel: 'Dikkat',
  },
  rose: {
    bar: 'bg-rose-500',
    text: 'text-rose-700',
    statusLabel: 'Kritik',
  },
};

const BAR_FILL_HEX: Record<QuotaTone, string> = {
  emerald: '#10b981',
  amber: '#f59e0b',
  rose: '#f43f5e',
};

export const FirebaseSparkQuotaSection: React.FC<FirebaseSparkQuotaSectionProps> = ({
  currentUser,
  schools = [],
  schoolStats = {},
}) => {
  const [records, setRecords] = useState<DailyFirebaseUsageDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [backfilling, setBackfilling] = useState(false);
  const [backfillProgress, setBackfillProgress] = useState('');
  const [rangeDays, setRangeDays] = useState<UsageRangeDays>(30);
  const [chartMetric, setChartMetric] = useState<ChartMetricKey>('peak');
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);

  const [showCalibration, setShowCalibration] = useState(false);
  const [calDate, setCalDate] = useState(() => toDateKey());
  const [calReads, setCalReads] = useState('');
  const [calWrites, setCalWrites] = useState('');
  const [calDeletes, setCalDeletes] = useState('');
  const [calStorageMb, setCalStorageMb] = useState('');
  const [calNote, setCalNote] = useState('');
  const [savingCalibration, setSavingCalibration] = useState(false);
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const autoBackfillTriggeredRef = useRef(false);

  const actorName = String(currentUser?.name || currentUser?.username || 'Süper Yönetici');
  const todayKey = toDateKey();

  const runRetroactiveBackfill = useCallback(
    async (baseRecords: DailyFirebaseUsageDoc[], isAuto = false) => {
      setBackfilling(true);
      setErrorMsg('');
      if (!isAuto) setNotice('');
      setBackfillProgress('Firebase kayıtları taranıyor...');
      try {
        const res = await backfillUsageHistoryFromFirebase({
          schools,
          existingRecords: baseRecords,
          days: 90,
          onProgress: (msg) => setBackfillProgress(msg),
        });
        setRecords(res.records);
        if (typeof window !== 'undefined') {
          try {
            window.sessionStorage.setItem('maarif_fb_quota_autobackfill_v1', 'done');
          } catch {
            // ignore storage errors
          }
        }
        if (res.scannedEvents > 0) {
          setNotice(
            `Firebase taraması tamamlandı: ${formatTrInt(res.scannedEvents)} gerçek kayıt analiz edilerek son 90 günde ${res.filledDays} gün dolduruldu.`
          );
        } else if (!isAuto) {
          setNotice('Son 90 gün içinde ek Firebase aktivite kaydı bulunamadı.');
        }
      } catch (err: any) {
        console.warn('Retroactive Firebase backfill failed:', err);
        setErrorMsg(err?.message || 'Geriye dönük Firebase taraması sırasında hata oluştu.');
      } finally {
        setBackfilling(false);
        setBackfillProgress('');
      }
    },
    [schools]
  );

  const loadUsageHistory = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setErrorMsg('');
    try {
      if (isRefresh) {
        await flushFirebaseUsage(true);
      }
      const list = await fetchFirebaseUsageHistory(90);
      setRecords(list);
    } catch (err) {
      console.warn('Firebase usage history load failed:', err);
      setErrorMsg('Firebase kota geçmişi alınamadı; yerel oturum sayacı gösteriliyor.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const [pendingSnapshot, setPendingSnapshot] = useState(() => getPendingUsageSnapshot());

  // Live subscription to local pending usage buffer (instant updates on every read/write/delete)
  useEffect(() => {
    return subscribePendingUsage((nextSnap) => {
      setPendingSnapshot(nextSnap);
    });
  }, []);

  // Real-time Firestore listener on `platform_usage_daily` (last 90 days)
  useEffect(() => {
    setLoading(true);
    setErrorMsg('');
    const unsub = subscribeFirebaseUsageHistory(
      90,
      (liveList) => {
        setRecords(liveList);
        setLoading(false);
      },
      () => {
        setLoading(false);
      }
    );
    return () => {
      unsub();
    };
  }, []);

  // Automatically backfill historical days once when past days have no records yet in Firestore
  useEffect(() => {
    if (loading || backfilling || autoBackfillTriggeredRef.current) return;
    if (!schools || schools.length === 0) return;

    const hasPastActivity = records.some(
      (r) => r.date !== todayKey && r.reads + r.writes + r.deletes > 0
    );
    if (hasPastActivity) {
      autoBackfillTriggeredRef.current = true;
      return;
    }

    const alreadyRanThisSession =
      typeof window !== 'undefined' &&
      window.sessionStorage.getItem('maarif_fb_quota_autobackfill_v1') === 'done';
    if (alreadyRanThisSession) {
      autoBackfillTriggeredRef.current = true;
      return;
    }

    autoBackfillTriggeredRef.current = true;
    void runRetroactiveBackfill(records, true);
  }, [loading, backfilling, schools, records, todayKey, runRetroactiveBackfill]);

  const full90Series = useMemo(
    () =>
      buildUsageHistorySeries({
        records,
        days: 90,
        referenceDateKey: todayKey,
        pendingToday: pendingSnapshot,
      }),
    [records, todayKey, pendingSnapshot]
  );

  const visibleSeries = useMemo(
    () => full90Series.slice(0, rangeDays),
    [full90Series, rangeDays]
  );

  const chartSeriesChrono = useMemo(
    () => [...visibleSeries].reverse(),
    [visibleSeries]
  );

  const fallbackStorageMb = useMemo(
    () => estimateDatabaseStorageMb(schools, schoolStats),
    [schools, schoolStats]
  );

  const latestCalibratedStorageMb = useMemo(() => {
    const found = full90Series.find((r) => r.estimatedStorageMb !== null);
    return found ? found.estimatedStorageMb : null;
  }, [full90Series]);

  const todayRow = full90Series[0] || null;

  const todayMetrics = useMemo(
    () =>
      buildTodayQuotaMetrics({
        todayRow,
        fallbackStorageMb,
        latestCalibratedStorageMb,
      }),
    [todayRow, fallbackStorageMb, latestCalibratedStorageMb]
  );

  const openCalibrationForm = () => {
    const existing = full90Series.find((r) => r.date === todayKey) || todayRow;
    setCalDate(todayKey);
    setCalReads(String(existing?.reads ?? 0));
    setCalWrites(String(existing?.writes ?? 0));
    setCalDeletes(String(existing?.deletes ?? 0));
    const currentStorage =
      existing?.estimatedStorageMb ?? latestCalibratedStorageMb ?? fallbackStorageMb;
    setCalStorageMb(String(currentStorage));
    setCalNote('');
    setNotice('');
    setErrorMsg('');
    setShowCalibration((v) => !v);
  };

  const handleDateChangeInCalibration = (nextDate: string) => {
    setCalDate(nextDate);
    const existing = full90Series.find((r) => r.date === nextDate);
    if (existing) {
      setCalReads(String(existing.reads));
      setCalWrites(String(existing.writes));
      setCalDeletes(String(existing.deletes));
      if (existing.estimatedStorageMb !== null) {
        setCalStorageMb(String(existing.estimatedStorageMb));
      }
    }
  };

  const handleSaveCalibration = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCalibration(true);
    setErrorMsg('');
    setNotice('');
    try {
      const storageParsed =
        calStorageMb.trim() !== '' ? Number(calStorageMb.replace(',', '.')) : null;
      const saved = await calibrateDailyUsage({
        date: calDate,
        reads: Number(calReads || 0),
        writes: Number(calWrites || 0),
        deletes: Number(calDeletes || 0),
        estimatedStorageMb:
          storageParsed !== null && Number.isFinite(storageParsed) ? storageParsed : null,
        actorName,
        note: calNote.trim() || undefined,
      });
      setRecords((prev) => {
        const filtered = prev.filter((item) => item.date !== saved.date);
        return [saved, ...filtered];
      });
      setShowCalibration(false);
      setNotice(`${formatDisplayDateTr(saved.date)} tarihli kota değerleri kalibre edildi.`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Kalibrasyon kaydedilirken hata oluştu.');
    } finally {
      setSavingCalibration(false);
    }
  };

  const getChartPercentForRow = (row: DailyFirebaseUsageRow): number => {
    if (chartMetric === 'reads') return row.readPercent;
    if (chartMetric === 'writes') return row.writePercent;
    if (chartMetric === 'deletes') return row.deletePercent;
    return row.peakPercent;
  };

  const activeHoveredRow = useMemo(() => {
    if (!hoveredDate) return visibleSeries[0] || null;
    return visibleSeries.find((r) => r.date === hoveredDate) || visibleSeries[0] || null;
  }, [hoveredDate, visibleSeries]);

  const periodTotals = useMemo(() => {
    let reads = 0;
    let writes = 0;
    let deletes = 0;
    let maxPeak = 0;
    visibleSeries.forEach((row) => {
      reads += row.reads;
      writes += row.writes;
      deletes += row.deletes;
      if (row.peakPercent > maxPeak) maxPeak = row.peakPercent;
    });
    return { reads, writes, deletes, maxPeak };
  }, [visibleSeries]);

  const pendingTotal =
    pendingSnapshot.reads + pendingSnapshot.writes + pendingSnapshot.deletes;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
      {/* Section Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-700">
            <Flame size={15} className="text-amber-500" />
            <span>Firebase Ücretsiz Plan (Spark) Kota Kullanımı</span>
            <span className="text-slate-300">·</span>
            <span className="text-slate-500 tabular-nums">{formatDisplayDateTr(todayKey)}</span>
          </div>
          <h3 className="text-base sm:text-lg font-black text-slate-900 mt-0.5">
            Günlük Spark Limitleri ve Son 90 Gün Kullanım Takibi
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Canlı işlemler bellekte biriktirilip <span className="font-mono text-slate-600">platform_usage_daily</span> koleksiyonuna yazılır; geçmiş günler Firebase işlem, hata, Rahle, ödev ve yedek kayıtlarından geriye dönük doldurulur ve Firebase Console ile kalibre edilebilir.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {pendingTotal > 0 && (
            <span className="text-[11px] font-medium text-slate-500 tabular-nums mr-1">
              Tamponda {formatTrInt(pendingTotal)} işlem
            </span>
          )}
          <button
            type="button"
            disabled={backfilling || loading}
            onClick={() => void runRetroactiveBackfill(records, false)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 disabled:opacity-50 text-xs font-bold text-blue-700 transition-colors cursor-pointer"
          >
            <History size={14} className={backfilling ? 'animate-spin' : ''} />
            <span>{backfilling ? 'Firebase Taranıyor...' : "Firebase'den Tara"}</span>
          </button>
          <button
            type="button"
            onClick={openCalibrationForm}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
              showCalibration
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
            }`}
          >
            <SlidersHorizontal size={14} />
            <span>Manuel Kalibrasyon</span>
          </button>
          <button
            type="button"
            disabled={refreshing || backfilling}
            onClick={() => void loadUsageHistory(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-bold text-slate-700 transition-colors cursor-pointer"
          >
            <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
            <span>Eşitle &amp; Yenile</span>
          </button>
        </div>
      </div>

      {/* Live Backfill Progress Banner */}
      {backfilling && backfillProgress && (
        <div className="flex items-center gap-2 rounded-xl bg-blue-50 border border-blue-200 px-3.5 py-2.5 text-xs font-semibold text-blue-800">
          <RefreshCw size={14} className="animate-spin shrink-0 text-blue-600" />
          <span>{backfillProgress}</span>
        </div>
      )}

      {/* Feedback banners */}
      {notice && (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
          <span className="flex items-center gap-1.5">
            <Check size={14} />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
            aria-label="Bildirimi kapat"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs font-semibold text-amber-800">
          {errorMsg}
        </div>
      )}

      {/* Manual Calibration Inline Form */}
      {showCalibration && (
        <form
          onSubmit={handleSaveCalibration}
          className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3 animate-in fade-in"
        >
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-bold text-slate-900">
                Firebase Console Resmi Değerleriyle Manuel Kalibrasyon
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Firebase Console → Firestore → Usage ekranındaki günlük rakamları girerek yerel takip
                verisini eşitleyebilirsiniz.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCalibration(false)}
              className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label="Kalibrasyon formunu kapat"
            >
              <X size={15} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Tarih</label>
              <input
                type="date"
                value={calDate}
                max={todayKey}
                onChange={(e) => handleDateChangeInCalibration(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800 tabular-nums outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Okuma (Limit: 50.000)
              </label>
              <input
                type="number"
                min={0}
                value={calReads}
                onChange={(e) => setCalReads(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800 tabular-nums outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Yazma (Limit: 20.000)
              </label>
              <input
                type="number"
                min={0}
                value={calWrites}
                onChange={(e) => setCalWrites(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800 tabular-nums outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Silme (Limit: 20.000)
              </label>
              <input
                type="number"
                min={0}
                value={calDeletes}
                onChange={(e) => setCalDeletes(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800 tabular-nums outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Depolama MB (Limit: 1.024)
              </label>
              <input
                type="number"
                min={0}
                step="0.1"
                value={calStorageMb}
                onChange={(e) => setCalStorageMb(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800 tabular-nums outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
            <input
              type="text"
              value={calNote}
              onChange={(e) => setCalNote(e.target.value)}
              placeholder="İsteğe bağlı kalibrasyon notu (örn. Firebase Console 18:00 kontrolü)..."
              maxLength={140}
              className="flex-1 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 outline-none focus:border-blue-500"
            />
            <div className="flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowCalibration(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                disabled={savingCalibration}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                {savingCalibration ? 'Kaydediliyor...' : 'Kalibrasyonu Kaydet'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* 4 Today Spark Quota Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {todayMetrics.map((metric) => {
          const toneStyle = TONE_CLASSES[metric.tone];
          const clampedWidth = Math.min(100, Math.max(0, metric.percent));
          const usedDisplay =
            metric.key === 'storage'
              ? `${formatTrDecimal(metric.used, 1)} MB`
              : formatTrInt(metric.used);
          const limitDisplay =
            metric.key === 'storage'
              ? `${formatTrInt(metric.limit)} MB`
              : formatTrInt(metric.limit);

          return (
            <div
              key={metric.key}
              className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 flex flex-col justify-between gap-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
                  {metric.key === 'storage' ? (
                    <HardDrive size={14} className="text-slate-400 shrink-0" />
                  ) : (
                    <Database size={14} className="text-slate-400 shrink-0" />
                  )}
                  <span className="truncate">{metric.label}</span>
                </span>
                <span className={`text-xs font-black tabular-nums ${toneStyle.text}`}>
                  {formatTrPercent(metric.percent)}
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-2 tabular-nums">
                <div className="text-lg font-black text-slate-900">
                  {usedDisplay}{' '}
                  <span className="text-xs font-semibold text-slate-400">/ {limitDisplay}</span>
                </div>
                <span className={`text-[11px] font-semibold ${toneStyle.text}`}>
                  {toneStyle.statusLabel}
                </span>
              </div>

              <div className="w-full h-2 rounded-full bg-slate-200/80 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${toneStyle.bar}`}
                  style={{ width: `${clampedWidth}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>&lt;%60 Yeşil · %60–85 Kehribar · &gt;%85 Kırmızı</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* 90-Day History Controls + Chart + Table */}
      <div className="pt-2 border-t border-slate-100 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-slate-900">
              Geriye Dönük Kota Kullanım Geçmişi
            </h4>
            <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
              Seçili dönem toplamı: Okuma {formatTrInt(periodTotals.reads)} · Yazma{' '}
              {formatTrInt(periodTotals.writes)} · Silme {formatTrInt(periodTotals.deletes)} · En
              Yüksek Günlük Oran {formatTrPercent(periodTotals.maxPeak)}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Metric selector for chart */}
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
              {[
                { key: 'peak' as const, label: 'En Yüksek %' },
                { key: 'reads' as const, label: 'Okuma' },
                { key: 'writes' as const, label: 'Yazma' },
                { key: 'deletes' as const, label: 'Silme' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setChartMetric(opt.key)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    chartMetric === opt.key
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Range Filter: 7 / 30 / 90 days */}
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
              {([7, 30, 90] as UsageRangeDays[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setRangeDays(d)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    rangeDays === d
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Son {d} Gün
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Interactive 90-Day Quota Bar Chart */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 space-y-2.5">
          {activeHoveredRow && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 tabular-nums">
              <div className="font-bold text-slate-900">
                {formatDisplayDateTr(activeHoveredRow.date)}
                {activeHoveredRow.calibrated && (
                  <span className="ml-2 text-blue-700 font-semibold">· Kalibre Edildi</span>
                )}
                {!activeHoveredRow.calibrated && activeHoveredRow.reconstructed && (
                  <span className="ml-2 text-slate-500 font-medium">
                    · Firebase Tarama
                    {activeHoveredRow.reconstructedEvents
                      ? ` (${formatTrInt(activeHoveredRow.reconstructedEvents)} kayıt)`
                      : ''}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span>
                  Okuma:{' '}
                  <strong className={TONE_CLASSES[getQuotaTone(activeHoveredRow.readPercent)].text}>
                    {formatTrInt(activeHoveredRow.reads)} / 50.000 (
                    {formatTrPercent(activeHoveredRow.readPercent)})
                  </strong>
                </span>
                <span>
                  Yazma:{' '}
                  <strong className={TONE_CLASSES[getQuotaTone(activeHoveredRow.writePercent)].text}>
                    {formatTrInt(activeHoveredRow.writes)} / 20.000 (
                    {formatTrPercent(activeHoveredRow.writePercent)})
                  </strong>
                </span>
                <span>
                  Silme:{' '}
                  <strong
                    className={TONE_CLASSES[getQuotaTone(activeHoveredRow.deletePercent)].text}
                  >
                    {formatTrInt(activeHoveredRow.deletes)} / 20.000 (
                    {formatTrPercent(activeHoveredRow.deletePercent)})
                  </strong>
                </span>
              </div>
            </div>
          )}

          {loading ? (
            <div className="h-36 flex items-center justify-center text-xs text-slate-400">
              Kullanım grafiği hazırlanıyor...
            </div>
          ) : (
            <div className="w-full overflow-x-auto">
              <svg
                viewBox="0 0 900 150"
                className="w-full h-36 min-w-[540px]"
                role="img"
                aria-label={`Son ${rangeDays} günlük Firebase Spark kota kullanım grafiği`}
              >
                {/* Horizontal guide lines: 100%, 85% (red), 60% (amber), 0% */}
                <line x1="36" y1="14" x2="892" y2="14" stroke="#e2e8f0" strokeWidth="1" />
                <text x="30" y="17" textAnchor="end" fontSize="9" fill="#94a3b8">
                  100%
                </text>

                <line
                  x1="36"
                  y1="32"
                  x2="892"
                  y2="32"
                  stroke="#fda4af"
                  strokeWidth="1"
                  strokeDasharray="4 3"
                />
                <text x="30" y="35" textAnchor="end" fontSize="9" fill="#e11d48">
                  85%
                </text>

                <line
                  x1="36"
                  y1="62"
                  x2="892"
                  y2="62"
                  stroke="#fcd34d"
                  strokeWidth="1"
                  strokeDasharray="4 3"
                />
                <text x="30" y="65" textAnchor="end" fontSize="9" fill="#d97706">
                  60%
                </text>

                <line x1="36" y1="134" x2="892" y2="134" stroke="#cbd5e1" strokeWidth="1" />
                <text x="30" y="137" textAnchor="end" fontSize="9" fill="#94a3b8">
                  0%
                </text>

                {/* Daily Bars */}
                {chartSeriesChrono.map((row, idx) => {
                  const pct = getChartPercentForRow(row);
                  const clamped = Math.min(100, Math.max(0, pct));
                  const plotWidth = 852;
                  const slot = plotWidth / Math.max(1, chartSeriesChrono.length);
                  const barW = Math.max(3, Math.min(28, slot * 0.68));
                  const x = 38 + idx * slot + (slot - barW) / 2;
                  const barH = clamped > 0 ? Math.max(3, (clamped / 100) * 120) : 2;
                  const y = 134 - barH;
                  const tone = getQuotaTone(pct);
                  const isHovered = hoveredDate === row.date;
                  const showTick =
                    chartSeriesChrono.length <= 7 ||
                    idx === 0 ||
                    idx === chartSeriesChrono.length - 1 ||
                    idx % Math.ceil(chartSeriesChrono.length / 6) === 0;

                  return (
                    <g
                      key={row.date}
                      onMouseEnter={() => setHoveredDate(row.date)}
                      onFocus={() => setHoveredDate(row.date)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={38 + idx * slot}
                        y={12}
                        width={slot}
                        height={124}
                        fill={isHovered ? 'rgba(59,130,246,0.06)' : 'transparent'}
                      />
                      <rect
                        x={x}
                        y={y}
                        width={barW}
                        height={barH}
                        rx={Math.min(3, barW / 2)}
                        fill={clamped > 0 ? BAR_FILL_HEX[tone] : '#e2e8f0'}
                        opacity={isHovered ? 1 : 0.88}
                      />
                      {showTick && (
                        <text
                          x={x + barW / 2}
                          y={147}
                          textAnchor="middle"
                          fontSize="9"
                          fill="#64748b"
                        >
                          {formatShortDateTr(row.date)}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </div>

        {/* Day-by-Day Table */}
        <div className="rounded-xl border border-slate-200 overflow-hidden">
          <div className="max-h-[340px] overflow-y-auto overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2.5 px-3.5 font-bold whitespace-nowrap">Tarih</th>
                  <th className="py-2.5 px-3.5 font-bold text-right whitespace-nowrap">
                    Okuma (xxxx / 50.000 · %)
                  </th>
                  <th className="py-2.5 px-3.5 font-bold text-right whitespace-nowrap">
                    Yazma (xxxx / 20.000 · %)
                  </th>
                  <th className="py-2.5 px-3.5 font-bold text-right whitespace-nowrap">
                    Silme (xxxx / 20.000 · %)
                  </th>
                  <th className="py-2.5 px-3.5 font-bold text-right whitespace-nowrap">Durum</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {visibleSeries.map((row) => {
                  const readTone = TONE_CLASSES[getQuotaTone(row.readPercent)];
                  const writeTone = TONE_CLASSES[getQuotaTone(row.writePercent)];
                  const deleteTone = TONE_CLASSES[getQuotaTone(row.deletePercent)];
                  const peakTone = TONE_CLASSES[getQuotaTone(row.peakPercent)];

                  return (
                    <tr
                      key={row.date}
                      onMouseEnter={() => setHoveredDate(row.date)}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        row.date === todayKey ? 'bg-blue-50/30' : ''
                      }`}
                    >
                      <td className="py-2.5 px-3.5 font-semibold text-slate-900 whitespace-nowrap">
                        {formatDisplayDateTr(row.date)}
                        {row.date === todayKey && (
                          <span className="ml-1.5 text-[11px] font-bold text-blue-600">· Bugün</span>
                        )}
                        {row.calibrated && (
                          <span className="ml-1.5 text-[11px] font-medium text-blue-700">
                            · Kalibre
                          </span>
                        )}
                        {!row.calibrated && row.reconstructed && (
                          <span
                            className="ml-1.5 text-[11px] font-medium text-slate-500"
                            title={
                              row.reconstructedSources?.length
                                ? `Kaynaklar: ${row.reconstructedSources.join(', ')}`
                                : 'Firebase geçmiş kayıtlarından hesaplandı'
                            }
                          >
                            · Firebase Tarama
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                        <span className="font-semibold text-slate-800">
                          {formatTrInt(row.reads)}
                        </span>
                        <span className="text-slate-400">
                          {' '}
                          / {formatTrInt(SPARK_QUOTA_LIMITS.dailyReads)}
                        </span>
                        <span className={`ml-2 font-bold ${readTone.text}`}>
                          {formatTrPercent(row.readPercent)}
                        </span>
                      </td>
                      <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                        <span className="font-semibold text-slate-800">
                          {formatTrInt(row.writes)}
                        </span>
                        <span className="text-slate-400">
                          {' '}
                          / {formatTrInt(SPARK_QUOTA_LIMITS.dailyWrites)}
                        </span>
                        <span className={`ml-2 font-bold ${writeTone.text}`}>
                          {formatTrPercent(row.writePercent)}
                        </span>
                      </td>
                      <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                        <span className="font-semibold text-slate-800">
                          {formatTrInt(row.deletes)}
                        </span>
                        <span className="text-slate-400">
                          {' '}
                          / {formatTrInt(SPARK_QUOTA_LIMITS.dailyDeletes)}
                        </span>
                        <span className={`ml-2 font-bold ${deleteTone.text}`}>
                          {formatTrPercent(row.deletePercent)}
                        </span>
                      </td>
                      <td
                        className={`py-2.5 px-3.5 text-right font-bold whitespace-nowrap ${peakTone.text}`}
                      >
                        {peakTone.statusLabel}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
};
