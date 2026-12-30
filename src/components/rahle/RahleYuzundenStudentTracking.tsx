import React, { useEffect, useMemo, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  Award,
  BookMarked,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  MessageSquareText,
  Sparkles,
  Timer,
  TrendingUp
} from 'lucide-react';
import { db } from '../../lib/firebase';
import { RahleStudentProfile, SureDuaBoardData, SureDuaStudentRecord } from '../../types/rahle';
import {
  buildYuzundenMonthlyTrackingSummary,
  calculateYuzundenHatimStats,
  PAGES_PER_HATIM,
  YuzundenTecvidStatus
} from '../../utils/rahleData';
import {
  calculateSureDuaStudentStats,
  createInitialSureDuaStudents,
  DUHA_NEBE_SURE_ID_SET,
  findMatchingSureDuaStudent,
  OPTIONAL_SURE_DUA_ITEMS,
  STANDARD_SURE_DUA_ITEMS
} from '../../utils/sureDuaData';
import { RahleTabId } from './RahleThreeColumnChrome';

interface RahleYuzundenStudentTrackingProps {
  profile: RahleStudentProfile;
  activeSchoolId?: string;
  onOpenTab?: (tab: RahleTabId) => void;
}

const MONTHS = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık'
];

const WEEKDAY_HEADERS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const FULL_DAY_NAMES = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

function formatDurationTurkish(seconds?: number): string {
  if (!seconds || seconds <= 0) return '-';
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  if (mins === 0) return `${secs} sn`;
  return secs > 0 ? `${mins} dk ${secs} sn` : `${mins} dk`;
}

function formatDateTr(iso?: string): string {
  if (!iso) return '-';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}.${parts[1]}.${parts[0]}`;
}

function getReadinessBadgeMeta(status?: string): { label: string; className: string } {
  switch (status) {
    case 'hazir':
      return {
        label: 'Hafızlığa Hazır',
        className: 'bg-emerald-50 text-emerald-800 border-emerald-200'
      };
    case 'yakin':
      return {
        label: 'Hazırlığa Çok Yakın',
        className: 'bg-sky-50 text-sky-800 border-sky-200'
      };
    case 'orta':
      return {
        label: 'Gelişim Aşamasında',
        className: 'bg-amber-50 text-amber-900 border-amber-200'
      };
    default:
      return {
        label: 'Temel Yüzünden Çalışması',
        className: 'bg-slate-100 text-slate-700 border-slate-200'
      };
  }
}

function getTecvidStatusMeta(status: YuzundenTecvidStatus): { label: string; badgeClass: string; dotClass: string } {
  if (status === 'uyguluyor') {
    return {
      label: 'Uyguluyor',
      badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      dotClass: 'bg-emerald-500'
    };
  }
  if (status === 'gelisiyor') {
    return {
      label: 'Geliştiriliyor',
      badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
      dotClass: 'bg-amber-500'
    };
  }
  return {
    label: 'Gözlem Bekliyor',
    badgeClass: 'bg-slate-50 text-slate-600 border-slate-200',
    dotClass: 'bg-slate-300'
  };
}

export const RahleYuzundenStudentTracking: React.FC<RahleYuzundenStudentTrackingProps> = ({
  profile,
  activeSchoolId = 'default',
  onOpenTab
}) => {
  const now = useMemo(() => new Date(), []);
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const schoolKey = activeSchoolId || 'default';
  const [sureDuaStudents, setSureDuaStudents] = useState<SureDuaStudentRecord[]>(() => {
    try {
      const cached = localStorage.getItem(`rahle_sure_dua_${schoolKey}`);
      if (cached) {
        const parsed = JSON.parse(cached) as SureDuaBoardData;
        if (Array.isArray(parsed?.students) && parsed.students.length > 0) {
          return parsed.students;
        }
      }
    } catch {
      // ignore localStorage parse errors
    }
    return createInitialSureDuaStudents();
  });

  useEffect(() => {
    const docRef = doc(db, 'rahle_sure_dua', schoolKey);
    const unsub = onSnapshot(
      docRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as SureDuaBoardData;
          if (Array.isArray(data?.students)) {
            setSureDuaStudents(data.students);
          }
        }
      },
      (err) => {
        console.warn('RahleYuzundenStudentTracking Sure & Dua dinleme hatası:', err);
      }
    );
    return () => unsub();
  }, [schoolKey]);

  const hatimStats = useMemo(
    () => calculateYuzundenHatimStats(profile.yuzundenDailyReadings, profile.yuzundenPriorHatims),
    [profile.yuzundenDailyReadings, profile.yuzundenPriorHatims]
  );

  const monthlySummary = useMemo(
    () => buildYuzundenMonthlyTrackingSummary(profile, selectedYear, selectedMonth),
    [profile, selectedYear, selectedMonth]
  );

  const studentEzberOverview = useMemo(() => {
    const matched = findMatchingSureDuaStudent(sureDuaStudents, profile.studentName);
    if (!matched) {
      return {
        stats: null,
        completedLabels: [] as string[],
        duhaNebeCompleted: 0
      };
    }
    const items = matched.items || {};
    const completedLabels = [
      ...STANDARD_SURE_DUA_ITEMS.filter((i) => Boolean(items[i.id]?.completed)).map((i) => i.label),
      ...OPTIONAL_SURE_DUA_ITEMS.filter((i) => Boolean(items[i.id]?.completed)).map((i) => i.label)
    ];
    const duhaNebeCompleted = Array.from(DUHA_NEBE_SURE_ID_SET).filter((id) => Boolean(items[id]?.completed)).length;
    return {
      stats: calculateSureDuaStudentStats(matched),
      completedLabels,
      duhaNebeCompleted
    };
  }, [sureDuaStudents, profile.studentName]);

  // Calendar grid leading blanks (Monday = 0 .. Sunday = 6)
  const leadingEmptyDays = useMemo(() => {
    const firstDow = new Date(selectedYear, selectedMonth - 1, 1).getDay();
    return (firstDow + 6) % 7;
  }, [selectedYear, selectedMonth]);

  const todayIso = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  const handlePrevMonth = () => {
    setSelectedDate(null);
    if (selectedMonth === 1) {
      setSelectedYear((y) => y - 1);
      setSelectedMonth(12);
    } else {
      setSelectedMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    setSelectedDate(null);
    if (selectedMonth === 12) {
      setSelectedYear((y) => y + 1);
      setSelectedMonth(1);
    } else {
      setSelectedMonth((m) => m + 1);
    }
  };

  const handleGoToday = () => {
    setSelectedDate(null);
    setSelectedYear(now.getFullYear());
    setSelectedMonth(now.getMonth() + 1);
  };

  const activeDayDetail = useMemo(() => {
    if (!selectedDate) return null;
    return monthlySummary.days.find((d) => d.date === selectedDate) || null;
  }, [monthlySummary.days, selectedDate]);

  const latestEval = monthlySummary.latestEvaluation;
  const appliedTecvidCount = monthlySummary.tecvidRules.filter((r) => r.status === 'uyguluyor').length;
  const totalEzberCount = studentEzberOverview.completedLabels.length;
  const standardCompleted = studentEzberOverview.stats?.standardCompleted ?? 0;

  return (
    <div className="space-y-6">
      {/* Header & Month Selector */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="h-1.5 w-full bg-gradient-to-r from-amber-500 via-emerald-500 to-sky-500" />
        <div className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-black">
                <BookOpen size={13} />
                Yüzünden / Hazırlık Ders Takibi
              </span>
              {profile.className && (
                <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold">
                  {profile.className.replace('_', '')}
                </span>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              {profile.studentName} — Aylık Yüzünden Takip Çizelgem
            </h2>
            <p className="text-xs text-slate-500 font-medium">
              Günlük okuduğun yüzünden sayfaları, ezberlediğin sure/duaları, tecvid gelişimini ve hoca değerlendirmelerini buradan takip edebilirsin.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center bg-slate-50 border border-slate-200 rounded-xl p-1">
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label="Önceki ay"
                className="p-1.5 rounded-lg hover:bg-white text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="px-3 text-xs font-black text-slate-800 min-w-[116px] text-center tabular-nums">
                {MONTHS[selectedMonth - 1]} {selectedYear}
              </span>
              <button
                type="button"
                onClick={handleNextMonth}
                aria-label="Sonraki ay"
                className="p-1.5 rounded-lg hover:bg-white text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <ChevronRight size={16} />
              </button>
            </div>

            <button
              type="button"
              onClick={handleGoToday}
              className="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 transition-colors cursor-pointer"
            >
              Bu Ay
            </button>

            {onOpenTab && (
              <button
                type="button"
                onClick={() => onOpenTab('prep')}
                className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 shadow-xs"
              >
                <Timer size={14} />
                <span>Sayfa Kaydı Ekle</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 4 Yüzünden KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wide text-slate-400">
              {MONTHS[selectedMonth - 1]} Okuması
            </span>
            <div className="w-8 h-8 rounded-xl bg-sky-50 text-sky-700 border border-sky-200/70 flex items-center justify-center">
              <CalendarDays size={16} />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 tabular-nums">
            {monthlySummary.monthTotalPages} <span className="text-sm font-bold text-slate-500">Sayfa</span>
          </div>
          <p className="text-[11px] font-semibold text-slate-500 tabular-nums">
            {monthlySummary.monthActiveDaysCount} aktif gün • Ort. {monthlySummary.monthAveragePagesPerActiveDay} syf/gün
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wide text-slate-400">
              Toplam Hatim &amp; Sayfa
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-700 border border-amber-200/70 flex items-center justify-center">
              <BookOpen size={16} />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 tabular-nums">
            {hatimStats.totalPagesRead} <span className="text-sm font-bold text-slate-500">Sayfa</span>
          </div>
          <p className="text-[11px] font-semibold text-amber-800 tabular-nums">
            {hatimStats.completedHatims} Hatim tamamlandı • {hatimStats.currentHatimNumber}. Hatim (%{hatimStats.currentHatimPct})
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wide text-slate-400">
              Sure &amp; Dua Ezberleri
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200/70 flex items-center justify-center">
              <Award size={16} />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 tabular-nums">
            {totalEzberCount} <span className="text-sm font-bold text-slate-500">Tamamlandı</span>
          </div>
          <p className="text-[11px] font-semibold text-emerald-700 tabular-nums">
            Standart {standardCompleted}/{STANDARD_SURE_DUA_ITEMS.length} • Duha–Nebe {studentEzberOverview.duhaNebeCompleted}/15
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wide text-slate-400">
              Mahreç &amp; Tecvid
            </span>
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200/70 flex items-center justify-center">
              <Sparkles size={16} />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 tabular-nums">
            {latestEval ? `${latestEval.mahrecScore}/5 • ${latestEval.tecvidScore}/5` : 'Bekleniyor'}
          </div>
          <p className="text-[11px] font-semibold text-slate-500 tabular-nums">
            {latestEval
              ? `1 syf: ${formatDurationTurkish(latestEval.durationSeconds)} • ${appliedTecvidCount}/6 kural oturmuş`
              : 'Hoca ilk ölçümü eklediğinde görünür'}
          </p>
        </div>
      </div>

      {/* Monthly Daily Reading Calendar & Active Days Table */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
          <div>
            <h3 className="text-base font-black text-slate-900">
              {MONTHS[selectedMonth - 1]} {selectedYear} — Günlük Yüzünden Okuma Çizelgesi
            </h3>
            <p className="text-xs text-slate-500 font-medium">
              Okuma yapılan günlere tıklayarak sayfa sayısını ve hoca notunu görebilirsin.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Sayfa Okundu
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-50 text-sky-800 border border-sky-200">
              <span className="w-2 h-2 rounded-full bg-sky-500" />
              Hoca Dinledi (YO)
            </span>
          </div>
        </div>

        {/* 7-Column Calendar Grid */}
        <div className="space-y-2">
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {WEEKDAY_HEADERS.map((day) => (
              <div
                key={day}
                className="text-center text-[11px] font-black uppercase tracking-wider text-slate-400 py-1"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {Array.from({ length: leadingEmptyDays }).map((_, idx) => (
              <div key={`empty-${idx}`} className="h-16 sm:h-20 rounded-xl bg-slate-50/50 border border-transparent" />
            ))}

            {monthlySummary.days.map((day) => {
              const isToday = day.date === todayIso;
              const isSelected = day.date === selectedDate;
              const hasActivity = day.pagesRead > 0 || day.hasYuzuneLesson;
              const isAbsent =
                day.attendanceStatus === 'gelmedi' ||
                day.attendanceStatus === 'hasta' ||
                day.attendanceStatus === 'izinli';

              return (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => setSelectedDate(isSelected ? null : day.date)}
                  className={`h-16 sm:h-20 rounded-xl border p-1.5 sm:p-2 flex flex-col justify-between text-left transition-all cursor-pointer ${
                    isSelected
                      ? 'border-amber-500 ring-2 ring-amber-500/20 bg-amber-50/60'
                      : hasActivity
                      ? day.pagesRead > 0
                        ? 'border-emerald-200 bg-emerald-50/50 hover:bg-emerald-50'
                        : 'border-sky-200 bg-sky-50/50 hover:bg-sky-50'
                      : isAbsent
                      ? 'border-rose-200/70 bg-rose-50/30 hover:bg-rose-50/60'
                      : 'border-slate-200/70 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 w-full">
                    <span
                      className={`text-[11px] sm:text-xs font-black tabular-nums ${
                        isToday
                          ? 'px-1.5 py-0.5 rounded-md bg-amber-600 text-white'
                          : hasActivity
                          ? 'text-slate-900'
                          : 'text-slate-500'
                      }`}
                    >
                      {day.dayNumber}
                    </span>
                    {day.hasYuzuneLesson && (
                      <span className="text-[9px] font-black px-1 py-0.5 rounded bg-sky-100 text-sky-800 border border-sky-200">
                        YO
                      </span>
                    )}
                  </div>

                  <div className="w-full">
                    {day.pagesRead > 0 ? (
                      <div className="text-[10px] sm:text-[11px] font-black text-emerald-800 tabular-nums truncate">
                        {day.pagesRead} syf
                      </div>
                    ) : day.hasYuzuneLesson ? (
                      <div className="text-[10px] font-bold text-sky-700 truncate">Yüzüne</div>
                    ) : isAbsent ? (
                      <div className="text-[10px] font-bold text-rose-600 truncate">
                        {day.attendanceStatus === 'izinli'
                          ? 'İzinli'
                          : day.attendanceStatus === 'hasta'
                          ? 'Hasta'
                          : 'Gelmedi'}
                      </div>
                    ) : (
                      <div className="text-[10px] text-slate-300">—</div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day Quick Detail */}
        {activeDayDetail && (
          <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-black text-amber-950">
                {formatDateTr(activeDayDetail.date)} ({FULL_DAY_NAMES[activeDayDetail.dayOfWeek]})
              </div>
              <div className="text-xs text-slate-700 font-semibold">
                {activeDayDetail.pagesRead > 0
                  ? `${activeDayDetail.pagesRead} sayfa yüzünden okuma kaydedildi.`
                  : activeDayDetail.hasYuzuneLesson
                  ? 'Hoca ile yüzünden ders yapıldı.'
                  : 'Bu gün için okuma kaydı bulunmuyor.'}
              </div>
              {activeDayDetail.notes.length > 0 && (
                <div className="text-xs text-slate-600 italic">
                  Not: {activeDayDetail.notes.join(' • ')}
                </div>
              )}
            </div>
            {onOpenTab && (
              <button
                type="button"
                onClick={() => onOpenTab('prep')}
                className="px-3.5 py-2 rounded-xl bg-white border border-amber-300 text-amber-900 hover:bg-amber-100 text-xs font-bold shrink-0 cursor-pointer"
              >
                Okuma Takibine Git
              </button>
            )}
          </div>
        )}

        {/* Chronological Active Reading List for the Selected Month */}
        {monthlySummary.activeDays.length > 0 ? (
          <div className="pt-2 border-t border-slate-100 space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-500">
                {MONTHS[selectedMonth - 1]} Ayı Okuma Kayıtları ({monthlySummary.activeDays.length} Gün)
              </h4>
              <span className="text-xs font-black text-emerald-700 tabular-nums">
                Toplam {monthlySummary.monthTotalPages} Sayfa
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {[...monthlySummary.activeDays].reverse().map((day) => (
                <div
                  key={day.date}
                  className="p-3 rounded-xl bg-slate-50/80 border border-slate-200/70 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-black text-slate-900 tabular-nums">
                      {formatDateTr(day.date)} • {FULL_DAY_NAMES[day.dayOfWeek]}
                    </div>
                    {day.notes.length > 0 ? (
                      <p className="text-[11px] text-slate-600 line-clamp-2">{day.notes.join(' — ')}</p>
                    ) : (
                      <p className="text-[11px] text-slate-400">
                        {day.hasYuzuneLesson ? 'Hoca eşliğinde yüzünden okuma' : 'Günlük yüzünden okuma kaydı'}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {day.pagesRead > 0 && (
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-black tabular-nums">
                        {day.pagesRead} syf
                      </span>
                    )}
                    {day.hasYuzuneLesson && (
                      <span className="px-2 py-1 rounded-lg bg-sky-50 text-sky-800 border border-sky-200 text-[10px] font-black">
                        YO
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="py-6 px-4 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center space-y-2">
            <p className="text-xs font-bold text-slate-600">
              {MONTHS[selectedMonth - 1]} {selectedYear} için henüz yüzünden okuma kaydı bulunmuyor.
            </p>
            <p className="text-[11px] text-slate-500">
              Günlük okuduğun sayfaları &ldquo;Yüzünden Hazırlık&rdquo; sekmesinden ekleyerek hatim ilerlemeni takip edebilirsin.
            </p>
          </div>
        )}
      </div>

      {/* Two-Column: Sure & Dua Ezberleri + Uygulanan Tecvid Kuralları */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Completed Surahs & Duas */}
        <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-xs flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
                  <BookMarked size={18} />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Tamamlanan Sure &amp; Dualar</h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Ezberlediğin namaz sureleri, dualar ve Duha–Nebe aralığı
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-black tabular-nums shrink-0">
                {totalEzberCount} Adet
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-emerald-50/50 border border-emerald-200/70">
                <div className="text-[10px] font-bold uppercase text-emerald-700">Standart Sure &amp; Dua</div>
                <div className="text-lg font-black text-emerald-950 tabular-nums mt-0.5">
                  {standardCompleted} / {STANDARD_SURE_DUA_ITEMS.length}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-amber-50/50 border border-amber-200/70">
                <div className="text-[10px] font-bold uppercase text-amber-800">Duha – Nebe Sureleri</div>
                <div className="text-lg font-black text-amber-950 tabular-nums mt-0.5">
                  {studentEzberOverview.duhaNebeCompleted} / 15
                </div>
              </div>
            </div>

            {studentEzberOverview.completedLabels.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto pr-1">
                {studentEzberOverview.completedLabels.map((lbl) => (
                  <span
                    key={lbl}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold"
                  >
                    <CheckCircle2 size={12} className="text-emerald-600 shrink-0" />
                    <span>{lbl}</span>
                  </span>
                ))}
              </div>
            ) : (
              <div className="py-6 px-4 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center text-xs text-slate-500 font-medium">
                Henüz tamamlanan Sure &amp; Dua ezber kaydı bulunmuyor.
              </div>
            )}
          </div>

          {onOpenTab && (
            <button
              type="button"
              onClick={() => onOpenTab('suredua')}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>Sure &amp; Dua Listemi Aç</span>
              <ChevronRight size={14} />
            </button>
          )}
        </div>

        {/* Applied Tecvid Rules */}
        <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-xs flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center shrink-0">
                  <Sparkles size={18} />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Uygulanan Tecvid Kuralları</h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Mahreç, med, sakin nun ve akıcılık gelişim takibi
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-xl bg-amber-50 text-amber-900 border border-amber-200 text-xs font-black tabular-nums shrink-0">
                {appliedTecvidCount}/{monthlySummary.tecvidRules.length}
              </span>
            </div>

            <div className="space-y-2.5">
              {monthlySummary.tecvidRules.map((rule) => {
                const meta = getTecvidStatusMeta(rule.status);
                return (
                  <div
                    key={rule.id}
                    className="p-3 rounded-xl bg-slate-50/80 border border-slate-200/70 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${meta.dotClass}`} />
                        <span className="text-xs font-black text-slate-900 truncate">{rule.title}</span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-black shrink-0 ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed pl-4">{rule.detail}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {onOpenTab && (
            <button
              type="button"
              onClick={() => onOpenTab('kuranplatform')}
              className="w-full py-2.5 px-4 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>Kur&apos;an Öğrenme &amp; Tecvid Çalış</span>
              <ChevronRight size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Teacher Observations & Mahreç-Tecvid Progress History */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center justify-center shrink-0">
              <TrendingUp size={18} />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900">Hoca Gözlem &amp; Mahreç–Tecvid İlerlemesi</h3>
              <p className="text-xs text-slate-500 font-medium">
                Yüzünden hız, mahreç ve tecvid ölçümlerin ile hocanın geri bildirimleri
              </p>
            </div>
          </div>

          {monthlySummary.evaluationsSorted.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold tabular-nums">
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                Ort. Mahreç: {monthlySummary.averageMahrecScore}/5
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                Ort. Tecvid: {monthlySummary.averageTecvidScore}/5
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                Ort. Süre: {formatDurationTurkish(monthlySummary.averageDurationSeconds)}
              </span>
            </div>
          )}
        </div>

        {monthlySummary.evaluationsSorted.length > 0 ? (
          <div className="space-y-3">
            {monthlySummary.evaluationsSorted.map((rec) => {
              const readiness = getReadinessBadgeMeta(rec.readinessStatus);
              return (
                <div
                  key={rec.id}
                  className="p-4 rounded-2xl bg-slate-50/70 border border-slate-200/80 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-slate-900 tabular-nums">
                        {formatDateTr(rec.date)}
                      </span>
                      {rec.monthPeriod && (
                        <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-bold text-slate-600">
                          {rec.monthPeriod}
                        </span>
                      )}
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-black ${readiness.className}`}>
                      {readiness.label}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    <div className="p-2.5 rounded-xl bg-white border border-slate-200/70">
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">1 Sayfa Süresi</span>
                      <span className="font-black text-slate-900 tabular-nums">
                        {formatDurationTurkish(rec.durationSeconds)}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white border border-slate-200/70">
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">Mahreç</span>
                      <span className="font-black text-emerald-700 tabular-nums">{rec.mahrecScore} / 5</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white border border-slate-200/70">
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">Tecvid</span>
                      <span className="font-black text-amber-800 tabular-nums">{rec.tecvidScore} / 5</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white border border-slate-200/70">
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">Hazırlık Endeksi</span>
                      <span className="font-black text-indigo-700 tabular-nums">{rec.indexScore} / 100</span>
                    </div>
                  </div>

                  {(rec.teacherNotes || rec.feedback) && (
                    <div className="flex items-start gap-2 p-3 rounded-xl bg-white border border-slate-200/70 text-xs text-slate-700">
                      <MessageSquareText size={15} className="text-amber-600 shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        {rec.teacherNotes && <p className="font-semibold text-slate-800">{rec.teacherNotes}</p>}
                        {rec.feedback && rec.feedback !== rec.teacherNotes && (
                          <p className="text-slate-600">{rec.feedback}</p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : monthlySummary.teacherObservationNotes.length > 0 ? (
          <div className="space-y-2.5">
            {monthlySummary.teacherObservationNotes.slice(0, 6).map((note, idx) => (
              <div
                key={`${note.date}-${idx}`}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-start gap-3"
              >
                <Clock size={15} className="text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="text-[11px] font-black text-slate-500 tabular-nums">
                    {formatDateTr(note.date)} • Günlük Ders Gözlemi
                  </div>
                  <p className="text-xs font-semibold text-slate-800">{note.text}</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-8 px-4 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center space-y-1.5">
            <p className="text-xs font-bold text-slate-600">
              Henüz hoca mahreç / tecvid ölçüm kaydı girilmemiş.
            </p>
            <p className="text-[11px] text-slate-500">
              Hocan yüzünden okuma hızı, mahreç ve tecvid değerlendirmesi eklediğinde ilerleme grafiğin burada görünecek.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
