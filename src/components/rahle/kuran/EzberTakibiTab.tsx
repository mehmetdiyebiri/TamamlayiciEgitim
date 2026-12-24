import React, { useEffect, useMemo, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  BookCheck,
  CalendarDays,
  CheckCircle2,
  Minus,
  Plus,
  RotateCcw,
  Target
} from 'lucide-react';
import { db } from '../../../lib/firebase';
import {
  RahleStudentProfile,
  SureDuaBoardData,
  SureDuaStudentRecord
} from '../../../types/rahle';
import { calculateHafizlikStats, getStatusBadge } from '../../../utils/rahleData';
import {
  SURE_DUA_CURRICULUM,
  calculateSureDuaStudentStats,
  findMatchingSureDuaStudent
} from '../../../utils/sureDuaData';
import {
  KuranPlatformStudentState,
  getTodayDateStr
} from '../../../utils/rahleKuranPlatformService';
import { MotivationThemeClasses } from '../../../utils/rahleMotivation';

interface EzberTakibiTabProps {
  profile: RahleStudentProfile;
  schoolId: string;
  platformState: KuranPlatformStudentState;
  onUpdateState: (updater: (prev: KuranPlatformStudentState) => KuranPlatformStudentState) => void;
  theme?: MotivationThemeClasses | null;
}

export const EzberTakibiTab: React.FC<EzberTakibiTabProps> = ({
  profile,
  schoolId,
  platformState,
  onUpdateState,
  theme
}) => {
  const schoolKey = schoolId || 'default';
  const todayStr = getTodayDateStr();

  // Auto-sync Sure/Dua progress from Firestore + localStorage
  const [sureDuaStudent, setSureDuaStudent] = useState<SureDuaStudentRecord | null>(() => {
    try {
      const cached = localStorage.getItem(`rahle_sure_dua_${schoolKey}`);
      if (cached) {
        const parsed = JSON.parse(cached) as SureDuaBoardData;
        if (Array.isArray(parsed?.students)) {
          return findMatchingSureDuaStudent(parsed.students, profile.studentName) || null;
        }
      }
    } catch {}
    return null;
  });

  useEffect(() => {
    const ref = doc(db, 'rahle_sure_dua', schoolKey);
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data() as SureDuaBoardData;
        if (Array.isArray(data?.students)) {
          const found = findMatchingSureDuaStudent(data.students, profile.studentName) || null;
          setSureDuaStudent(found);
        }
      },
      () => {}
    );
    return () => unsub();
  }, [schoolKey, profile.studentName]);

  const hafizlikStats = useMemo(() => calculateHafizlikStats(profile), [profile]);
  const completedCuzCount = Math.floor(hafizlikStats.totalMemorizedPages / 20);

  const sureDuaStats = useMemo(() => {
    if (!sureDuaStudent) return null;
    return calculateSureDuaStudentStats(sureDuaStudent);
  }, [sureDuaStudent]);

  const remainingSureDuaItems = useMemo(() => {
    if (!sureDuaStudent) return SURE_DUA_CURRICULUM.slice(0, 8);
    return SURE_DUA_CURRICULUM.filter((item) => !sureDuaStudent.items?.[item.id]?.completed).slice(0, 8);
  }, [sureDuaStudent]);

  // Recent 7 days from Rahle dailyEntries
  const recentDailyEntries = useMemo(() => {
    const entries = Object.values(profile.dailyEntries || {})
      .filter((e) => e && e.date)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 7);
    return entries;
  }, [profile.dailyEntries]);

  // Active study item in Repeat Counter
  const latestCuzEntry = recentDailyEntries.find((e) => e.cuzNo && e.pageNo);
  const defaultCuzStudyLabel = latestCuzEntry
    ? `${latestCuzEntry.cuzNo}. Cüz · Sayfa ${latestCuzEntry.pageNo}`
    : `${Math.min(30, completedCuzCount + 1)}. Cüz · Yeni Ezber`;

  const [selectedLabel, setSelectedLabel] = useState<string>(
    platformState.activeStudyLabel || defaultCuzStudyLabel
  );

  const todayRepeatCount = platformState.repeatCountsByDate?.[todayStr] || 0;
  const dailyGoal = Math.max(5, platformState.dailyRepeatGoal || 20);
  const goalPct = Math.min(100, Math.round((todayRepeatCount / dailyGoal) * 100));

  const activeItemCounter = platformState.itemRepeatCounters?.[selectedLabel]?.currentCount || 0;

  const adjustRepeats = (delta: number) => {
    onUpdateState((prev) => {
      const prevToday = prev.repeatCountsByDate?.[todayStr] || 0;
      const nextToday = Math.max(0, prevToday + delta);
      const prevItem = prev.itemRepeatCounters?.[selectedLabel];
      const nextItemCount = Math.max(0, (prevItem?.currentCount || 0) + delta);
      return {
        ...prev,
        activeStudyLabel: selectedLabel,
        repeatCountsByDate: {
          ...(prev.repeatCountsByDate || {}),
          [todayStr]: nextToday
        },
        itemRepeatCounters: {
          ...(prev.itemRepeatCounters || {}),
          [selectedLabel]: {
            id: selectedLabel,
            label: selectedLabel,
            targetCount: prev.dailyRepeatGoal || 20,
            currentCount: nextItemCount,
            updatedAt: new Date().toISOString()
          }
        }
      };
    });
  };

  const resetActiveItemRepeats = () => {
    onUpdateState((prev) => ({
      ...prev,
      activeStudyLabel: selectedLabel,
      itemRepeatCounters: {
        ...(prev.itemRepeatCounters || {}),
        [selectedLabel]: {
          id: selectedLabel,
          label: selectedLabel,
          targetCount: prev.dailyRepeatGoal || 20,
          currentCount: 0,
          updatedAt: new Date().toISOString()
        }
      }
    }));
  };

  const updateDailyGoal = (goal: number) => {
    onUpdateState((prev) => ({
      ...prev,
      dailyRepeatGoal: goal
    }));
  };

  // Last 7 days personal repeat chart
  const last7DaysRepeats = useMemo(() => {
    const out: { dateStr: string; dayLabel: string; count: number; isToday: boolean }[] = [];
    const dayNames = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const ds = `${y}-${m}-${day}`;
      out.push({
        dateStr: ds,
        dayLabel: dayNames[d.getDay()],
        count: platformState.repeatCountsByDate?.[ds] || 0,
        isToday: ds === todayStr
      });
    }
    return out;
  }, [platformState.repeatCountsByDate, todayStr]);

  const maxWeekRepeat = Math.max(dailyGoal, ...last7DaysRepeats.map((x) => x.count), 10);

  // SVG Ring Math
  const ringRadius = 64;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - goalPct / 100);
  const strokeHex = theme?.donutStrokeHex || '#d97706';
  const primaryBtn = theme?.primaryButtonClass || 'bg-amber-600 hover:bg-amber-700 text-white';
  const accentText = theme?.textAccentClass || 'text-amber-700';

  return (
    <div className="space-y-6">
      {/* Top Synchronized Rahle KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-2xs space-y-1">
          <div className="text-xs font-semibold text-gray-500">Rahle Ezber İlerlemesi</div>
          <div className="text-2xl font-extrabold text-gray-900 tabular-nums">
            {hafizlikStats.totalMemorizedPages}
            <span className="text-sm font-bold text-gray-400"> / 600 sf</span>
          </div>
          <div className={`text-xs font-bold tabular-nums ${accentText}`}>
            {completedCuzCount}/30 Cüz · %{hafizlikStats.percentage}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-2xs space-y-1">
          <div className="text-xs font-semibold text-gray-500">Ham &amp; Has Sayfalar</div>
          <div className="text-2xl font-extrabold text-gray-900 tabular-nums">
            {hafizlikStats.totalHas}
            <span className="text-sm font-bold text-emerald-600"> Has</span>
            <span className="text-gray-300 mx-1.5">·</span>
            {hafizlikStats.totalHam}
            <span className="text-sm font-bold text-blue-600"> Ham</span>
          </div>
          <div className="text-xs text-gray-500 font-medium tabular-nums">
            {hafizlikStats.effectiveDonus}. Dönüş · {hafizlikStats.effectivePagesPerTurn} Sayfa Usulü
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-2xs space-y-1">
          <div className="text-xs font-semibold text-gray-500">Sure &amp; Dua Durumu</div>
          <div className="text-2xl font-extrabold text-gray-900 tabular-nums">
            {sureDuaStats ? `${sureDuaStats.standardCompleted}/${sureDuaStats.standardTotal}` : 'Senkron'}
          </div>
          <div className="text-xs text-gray-500 font-medium tabular-nums">
            {sureDuaStats
              ? `%${sureDuaStats.standardPct} tamamlandı`
              : `${SURE_DUA_CURRICULUM.length} müfredat maddesi hazır`}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-2xs space-y-1">
          <div className="text-xs font-semibold text-gray-500">Bugünkü Kişisel Tekrar</div>
          <div className="text-2xl font-extrabold text-gray-900 tabular-nums">
            {todayRepeatCount}
            <span className="text-sm font-bold text-gray-400"> / {dailyGoal}</span>
          </div>
          <div className={`text-xs font-bold tabular-nums ${goalPct >= 100 ? 'text-emerald-700' : accentText}`}>
            {goalPct >= 100 ? 'Günlük hedef tamamlandı' : `Hedefe ${Math.max(0, dailyGoal - todayRepeatCount)} tekrar kaldı`}
          </div>
        </div>
      </div>

      {/* Main Split: Tactile Personal Repeat Counter (Left) + Auto-Synced Rahle & Sure/Dua Feed (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Tactile Repeat Counter & Personal Goal */}
        <div className="lg:col-span-6 bg-white rounded-3xl border border-gray-200 p-6 shadow-2xs space-y-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-gray-900 flex items-center gap-2">
                <Target size={18} className={accentText} />
                <span>Kişisel Ezber &amp; Tekrar Sayacı</span>
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Çalıştığın sayfa veya sureyi seç, her okuyuşta sayacı artır ve günlük hedefini tamamla.
              </p>
            </div>
          </div>

          {/* Active Study Target Selector */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-gray-700 block">
              Aktif Tekrar Konusu
            </label>
            <div className="flex flex-wrap gap-2">
              {[defaultCuzStudyLabel, ...remainingSureDuaItems.slice(0, 4).map((i) => i.label)].map(
                (label) => {
                  const isActive = selectedLabel === label;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setSelectedLabel(label)}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-gray-900 text-white border-gray-900'
                          : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                      }`}
                    >
                      {label}
                    </button>
                  );
                }
              )}
            </div>
          </div>

          {/* Circular Progress Ring + Counter Controls */}
          <div className="rounded-3xl bg-slate-50 border border-gray-200/80 p-6 flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="relative w-40 h-40 shrink-0 flex items-center justify-center">
              <svg className="w-40 h-40 -rotate-90" viewBox="0 0 160 160">
                <circle
                  cx="80"
                  cy="80"
                  r={ringRadius}
                  fill="none"
                  stroke="#e2e8f0"
                  strokeWidth="12"
                />
                <circle
                  cx="80"
                  cy="80"
                  r={ringRadius}
                  fill="none"
                  stroke={goalPct >= 100 ? '#059669' : strokeHex}
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-300"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-3xl font-black text-gray-900 tabular-nums leading-none">
                  {activeItemCounter}
                </span>
                <span className="text-[11px] font-bold text-gray-500 mt-1">
                  Bu Konu
                </span>
                <span className="text-[11px] font-extrabold text-gray-700 tabular-nums mt-0.5">
                  %{goalPct} Günlük
                </span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-4">
              <div>
                <div className="text-xs font-semibold text-gray-500">Şu an çalışılıyor</div>
                <div className="text-base font-extrabold text-gray-900 mt-0.5 truncate">
                  {selectedLabel}
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => adjustRepeats(1)}
                  className={`flex-1 py-3.5 px-5 rounded-2xl text-sm font-extrabold transition-all cursor-pointer inline-flex items-center justify-center gap-2 shadow-xs ${primaryBtn}`}
                >
                  <Plus size={18} />
                  <span>+1 Tekrar</span>
                </button>
                <button
                  type="button"
                  onClick={() => adjustRepeats(5)}
                  className="py-3.5 px-4 rounded-2xl bg-white hover:bg-gray-100 border border-gray-200 text-sm font-extrabold text-gray-800 transition-colors cursor-pointer tabular-nums"
                >
                  +5
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => adjustRepeats(-1)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white hover:bg-gray-100 border border-gray-200 text-xs font-bold text-gray-600 cursor-pointer"
                >
                  <Minus size={13} />
                  <span>Geri Al</span>
                </button>
                <button
                  type="button"
                  onClick={resetActiveItemRepeats}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white hover:bg-gray-100 border border-gray-200 text-xs font-bold text-gray-600 cursor-pointer"
                >
                  <RotateCcw size={13} />
                  <span>Konu Sayacını Sıfırla</span>
                </button>
              </div>
            </div>
          </div>

          {/* Daily Goal Presets + 7-Day Activity Strip */}
          <div className="space-y-4 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-gray-700">Günlük Tekrar Hedefin:</span>
              <div className="inline-flex items-center gap-1 p-1 bg-gray-100 rounded-xl">
                {[10, 15, 20, 30, 40].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => updateDailyGoal(val)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                      dailyGoal === val
                        ? 'bg-white text-gray-900 shadow-2xs'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    {val}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-gray-100">
              <div className="text-xs font-bold text-gray-500 mb-3">Son 7 Gün Tekrar Ritmi</div>
              <div className="grid grid-cols-7 gap-2 items-end h-24">
                {last7DaysRepeats.map((d) => {
                  const pct = Math.max(8, Math.round((d.count / maxWeekRepeat) * 100));
                  return (
                    <div key={d.dateStr} className="flex flex-col items-center gap-1.5 h-full justify-end">
                      <span className="text-[10px] font-bold text-gray-500 tabular-nums">
                        {d.count}
                      </span>
                      <div className="w-full max-w-[28px] bg-gray-100 rounded-lg h-14 flex items-end overflow-hidden">
                        <div
                          className={`w-full rounded-lg transition-all duration-300 ${
                            d.count >= dailyGoal
                              ? 'bg-emerald-500'
                              : d.isToday
                              ? theme?.progressBarClass || 'bg-amber-500'
                              : 'bg-slate-400'
                          }`}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span
                        className={`text-[10px] font-bold ${
                          d.isToday ? 'text-gray-900' : 'text-gray-400'
                        }`}
                      >
                        {d.dayLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Auto-Synced Rahle Daily Lessons & Sure/Dua Checklist */}
        <div className="lg:col-span-6 space-y-6">
          {/* Recent Rahle Daily Entries */}
          <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-2xs space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-extrabold text-gray-900 flex items-center gap-2">
                <CalendarDays size={18} className={accentText} />
                <span>Rahle Son Günlük Ders Kayıtların</span>
              </h3>
              <span className="text-xs font-semibold text-gray-500">Otomatik Senkron</span>
            </div>

            {recentDailyEntries.length === 0 ? (
              <div className="rounded-2xl bg-slate-50 border border-gray-200 p-5 text-xs text-gray-600">
                Henüz Rahle günlük ders kaydı girilmemiş. Hocan günlük dersini girdiğinde cüz ve sayfa bilgilerin burada otomatik görünür.
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {recentDailyEntries.map((entry) => {
                  const statusBadge = getStatusBadge(entry.status);
                  const entryLabel =
                    entry.cuzNo && entry.pageNo
                      ? `${entry.cuzNo}. Cüz · Sayfa ${entry.pageNo}`
                      : 'Genel Ders Kaydı';
                  return (
                    <div
                      key={entry.id || entry.date}
                      className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-gray-900 tabular-nums">
                          {entryLabel}
                        </div>
                        <div className="text-xs text-gray-500 tabular-nums">
                          {entry.date} · {entry.donusNo || 1}. Dönüş
                          {entry.pageCount ? ` · ${entry.pageCount} sayfa` : ''}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold ${statusBadge.bg}`}>
                          {statusBadge.label}
                        </span>
                        {entry.cuzNo && entry.pageNo && (
                          <button
                            type="button"
                            onClick={() => setSelectedLabel(entryLabel)}
                            className="px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-[11px] font-bold text-gray-700 cursor-pointer"
                          >
                            Tekrar Et
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Synchronized Sure & Dua Curriculum */}
          <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-2xs space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-extrabold text-gray-900 flex items-center gap-2">
                <BookCheck size={18} className={accentText} />
                <span>Sure &amp; Dua Takibi (Sıradakiler)</span>
              </h3>
              {sureDuaStats && (
                <span className="text-xs font-bold text-emerald-700 tabular-nums">
                  {sureDuaStats.standardCompleted}/{sureDuaStats.standardTotal} Tamam
                </span>
              )}
            </div>

            {sureDuaStats && (
              <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-600 rounded-full transition-all"
                  style={{ width: `${sureDuaStats.standardPct}%` }}
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {remainingSureDuaItems.map((item) => {
                const count = platformState.itemRepeatCounters?.[item.label]?.currentCount || 0;
                const isSelected = selectedLabel === item.label;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedLabel(item.label)}
                    className={`text-left px-3.5 py-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                      isSelected
                        ? 'bg-gray-900 text-white border-gray-900'
                        : 'bg-slate-50/70 border-gray-200 hover:bg-gray-100 text-gray-900'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{item.label}</div>
                      <div className={`text-[11px] mt-0.5 tabular-nums ${isSelected ? 'text-gray-300' : 'text-gray-500'}`}>
                        {count > 0 ? `${count} tekrar yapıldı` : 'Tekrar için seç'}
                      </div>
                    </div>
                    <CheckCircle2
                      size={15}
                      className={isSelected ? 'text-emerald-400 shrink-0' : 'text-gray-300 shrink-0'}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
