import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Crown,
  Moon,
  Search,
  Sparkles,
  Star,
  Trophy,
  Users,
  Calendar,
  ArrowUpRight,
  Info
} from 'lucide-react';
import { RahleStudentProfile } from '../../types/rahle';
import { findStudentRahleProfile } from '../../utils/rahleData';
import {
  CustomLeagueThresholds,
  evaluateStudentMonthlyLeague,
  getLeaguesWithThresholds,
  getStudentMotivationProfile,
  MonthlyLeagueEvaluation,
  RahleLeagueId,
  StudentMotivationProfile,
  TURKISH_MONTH_NAMES
} from '../../utils/rahleMotivation';

interface RahleMonthlyLeaguesPanelProps {
  profiles: Record<string, RahleStudentProfile>;
  classes: Record<string, string[]>;
  rahleClasses?: Record<string, string[]>;
  selectedClass: string | null;
  leagueThresholds?: CustomLeagueThresholds;
  onSelectClass?: (className: string) => void;
  onSelectStudent?: (studentName: string) => void;
  onOpenDashboard?: () => void;
}

interface LeagueStudentEntry {
  studentName: string;
  className: string;
  profile: RahleStudentProfile;
  leagueEval: MonthlyLeagueEvaluation;
  motivation: StudentMotivationProfile;
}

const LeagueIcon: React.FC<{ leagueId: RahleLeagueId; size?: number; className?: string }> = ({
  leagueId,
  size = 18,
  className = ''
}) => {
  if (leagueId === 'bedir') return <Crown size={size} className={className} />;
  if (leagueId === 'yildiz') return <Star size={size} className={className} />;
  return <Moon size={size} className={className} />;
};

export const RahleMonthlyLeaguesPanel: React.FC<RahleMonthlyLeaguesPanelProps> = ({
  profiles,
  classes = {},
  rahleClasses = {},
  selectedClass,
  leagueThresholds,
  onSelectClass,
  onSelectStudent,
  onOpenDashboard
}) => {
  const leagueDefs = useMemo(
    () => getLeaguesWithThresholds(leagueThresholds),
    [leagueThresholds]
  );
  const now = useMemo(() => new Date(), []);
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
  const [classFilter, setClassFilter] = useState<string>(
    selectedClass && selectedClass !== 'Hafızlık Havuzu' ? selectedClass : 'ALL'
  );
  const [leagueFilter, setLeagueFilter] = useState<'all' | RahleLeagueId>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const handleShiftMonth = (delta: number) => {
    const d = new Date(selectedYear, selectedMonth - 1 + delta, 1);
    setSelectedYear(d.getFullYear());
    setSelectedMonth(d.getMonth() + 1);
  };

  const handleResetCurrentMonth = () => {
    setSelectedYear(now.getFullYear());
    setSelectedMonth(now.getMonth() + 1);
  };

  const monthLabel = `${TURKISH_MONTH_NAMES[selectedMonth - 1] || ''} ${selectedYear}`;
  const isCurrentMonth =
    selectedYear === now.getFullYear() && selectedMonth === now.getMonth() + 1;

  // Build deduplicated student list across Rahle classes + Hafızlık Havuzu
  const allEntries = useMemo<LeagueStudentEntry[]>(() => {
    const seen = new Set<string>();
    const list: LeagueStudentEntry[] = [];

    const getAssignedClass = (stuName: string): string | null => {
      for (const [rCls, members] of Object.entries(rahleClasses)) {
        if (classes[rCls] !== undefined && Array.isArray(members) && members.includes(stuName)) {
          return rCls;
        }
      }
      return null;
    };

    const orderedClasses = [
      ...Object.entries(classes).filter(([c]) => c !== 'Hafızlık Havuzu'),
      ...Object.entries(classes).filter(([c]) => c === 'Hafızlık Havuzu')
    ];

    orderedClasses.forEach(([cls, members]) => {
      (members || []).forEach((studentName) => {
        if (!studentName || seen.has(studentName)) return;
        seen.add(studentName);
        const assignedCls = getAssignedClass(studentName) || (cls !== 'Hafızlık Havuzu' ? cls : 'Hafızlık Havuzu');
        const profile = findStudentRahleProfile(profiles, assignedCls, studentName);
        const leagueEval = evaluateStudentMonthlyLeague(profile, selectedYear, selectedMonth, leagueThresholds);
        const motivation = getStudentMotivationProfile(profile);

        list.push({
          studentName,
          className: assignedCls,
          profile,
          leagueEval,
          motivation
        });
      });
    });

    return list.sort((a, b) => {
      if (b.leagueEval.monthlyPoints !== a.leagueEval.monthlyPoints) {
        return b.leagueEval.monthlyPoints - a.leagueEval.monthlyPoints;
      }
      if (b.leagueEval.lessonsCount !== a.leagueEval.lessonsCount) {
        return b.leagueEval.lessonsCount - a.leagueEval.lessonsCount;
      }
      return a.studentName.localeCompare(b.studentName, 'tr');
    });
  }, [classes, rahleClasses, profiles, selectedYear, selectedMonth, leagueThresholds]);

  const classFiltered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return allEntries.filter((entry) => {
      const matchClass =
        classFilter === 'ALL' ||
        entry.className === classFilter ||
        (classes[classFilter] || []).includes(entry.studentName);
      const matchSearch =
        !q ||
        entry.studentName.toLowerCase().includes(q) ||
        entry.className.toLowerCase().includes(q) ||
        entry.motivation.tier.title.toLowerCase().includes(q);
      return matchClass && matchSearch;
    });
  }, [allEntries, classFilter, searchTerm, classes]);

  const groupedByLeague = useMemo(() => {
    const bedir = classFiltered.filter((e) => e.leagueEval.league.id === 'bedir');
    const yildiz = classFiltered.filter((e) => e.leagueEval.league.id === 'yildiz');
    const hilal = classFiltered.filter((e) => e.leagueEval.league.id === 'hilal');
    return { bedir, yildiz, hilal };
  }, [classFiltered]);

  const availableClasses = useMemo(
    () => Object.keys(classes).filter((c) => c !== 'Hafızlık Havuzu'),
    [classes]
  );

  const handleOpenStudent = (entry: LeagueStudentEntry) => {
    onSelectClass?.(entry.className);
    onSelectStudent?.(entry.studentName);
    onOpenDashboard?.();
  };

  const leagueOrder: RahleLeagueId[] = ['bedir', 'yildiz', 'hilal'];
  const visibleLeagues: RahleLeagueId[] =
    leagueFilter === 'all' ? leagueOrder : [leagueFilter];

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-200 shadow-xs flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 text-xs font-bold tracking-wide text-amber-900 border border-amber-200">
            <Trophy size={14} className="text-amber-700" />
            <span>RAHLE • AYLIK LİG SİSTEMİ</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-gray-900">
            Aylık Ligler (Hilal • Yıldız • Bedir)
          </h1>
          <p className="text-sm font-medium text-gray-500 max-w-2xl">
            Öğrenciler seçili aydaki ders sayısı, 1–4 kalite değerlendirmesi ve dönüş tamamlama performansına göre her ay otomatik olarak liglere yerleştirilir.
          </p>
        </div>

        {/* Month Switcher */}
        <div className="flex flex-wrap items-center gap-2 self-end lg:self-center shrink-0">
          <button
            type="button"
            onClick={() => handleShiftMonth(-1)}
            aria-label="Önceki Ay"
            className="w-10 h-10 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-600 hover:text-gray-900 flex items-center justify-center transition-colors cursor-pointer"
            title="Önceki Ay"
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </button>

          <div className="px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 font-black text-sm flex items-center gap-2 min-w-[165px] justify-center">
            <Calendar size={15} className="text-amber-700" aria-hidden="true" />
            <span>{monthLabel}</span>
          </div>

          <button
            type="button"
            onClick={() => handleShiftMonth(1)}
            aria-label="Sonraki Ay"
            className="w-10 h-10 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-600 hover:text-gray-900 flex items-center justify-center transition-colors cursor-pointer"
            title="Sonraki Ay"
          >
            <ChevronRight size={18} aria-hidden="true" />
          </button>

          {!isCurrentMonth && (
            <button
              type="button"
              onClick={handleResetCurrentMonth}
              className="px-3.5 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold transition-colors cursor-pointer"
            >
              Bu Ay
            </button>
          )}
        </div>
      </div>

      {/* 3 League Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {leagueOrder.map((leagueId) => {
          const meta = leagueDefs[leagueId];
          const members = groupedByLeague[leagueId];
          const isSelected = leagueFilter === leagueId;
          const avgPoints =
            members.length > 0
              ? Math.round(
                  members.reduce((s, m) => s + m.leagueEval.monthlyPoints, 0) / members.length
                )
              : 0;
          const avgLessons =
            members.length > 0
              ? Math.round(
                  (members.reduce((s, m) => s + m.leagueEval.lessonsCount, 0) / members.length) *
                    10
                ) / 10
              : 0;

          return (
            <button
              key={leagueId}
              type="button"
              onClick={() => setLeagueFilter(isSelected ? 'all' : leagueId)}
              className={`text-left rounded-3xl border p-5 transition-all cursor-pointer space-y-3 shadow-2xs ${
                isSelected
                  ? 'bg-white border-amber-500 ring-2 ring-amber-500/20 shadow-md'
                  : 'bg-white border-gray-200 hover:border-amber-300 hover:shadow-sm'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${meta.badgeClass}`}
                  >
                    <LeagueIcon leagueId={leagueId} size={20} />
                  </div>
                  <div>
                    <h2 className="text-lg font-black text-gray-900">{meta.name}</h2>
                    <p className="text-[11px] font-semibold text-gray-500">{meta.subtitle}</p>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-xl border text-[11px] font-black tabular-nums ${meta.badgeClass}`}
                >
                  {meta.maxPointsLabel}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-gray-100">
                <div className="rounded-xl bg-gray-50 p-2.5">
                  <div className="text-[10px] font-bold text-gray-500 uppercase">Öğrenci</div>
                  <div className="text-lg font-black text-gray-900 tabular-nums">{members.length}</div>
                </div>
                <div className="rounded-xl bg-gray-50 p-2.5">
                  <div className="text-[10px] font-bold text-gray-500 uppercase">Ort. Ders</div>
                  <div className="text-lg font-black text-gray-900 tabular-nums">{avgLessons}</div>
                </div>
                <div className="rounded-xl bg-gray-50 p-2.5">
                  <div className="text-[10px] font-bold text-gray-500 uppercase">Ort. Puan</div>
                  <div className="text-lg font-black text-gray-900 tabular-nums">{avgPoints}</div>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Filters Row */}
      <div className="bg-white rounded-2xl p-4 border border-gray-200 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search size={16} className="absolute left-3.5 top-3 text-gray-400" />
          <input
            type="text"
            placeholder="Öğrenci, sınıf veya ünvan ara..."
            aria-label="Öğrenci, sınıf veya ünvan ara"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-800 outline-none focus:border-amber-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setClassFilter('ALL')}
            className={`px-3 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
              classFilter === 'ALL'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            Tüm Sınıflar ({allEntries.length})
          </button>
          {availableClasses.map((cls) => (
            <button
              key={cls}
              type="button"
              onClick={() => setClassFilter(cls)}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                classFilter === cls
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {cls.replace('_', '')}
            </button>
          ))}
          {leagueFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setLeagueFilter('all')}
              className="px-3 py-2 rounded-xl text-xs font-black bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100 cursor-pointer"
            >
              Tüm Ligleri Göster
            </button>
          )}
        </div>
      </div>

      {/* League Boards */}
      {classFiltered.length === 0 ? (
        <div className="bg-white rounded-3xl border border-gray-200 p-12 text-center space-y-2">
          <Users size={28} className="mx-auto text-gray-300" />
          <p className="text-sm font-black text-gray-700">
            Seçili kriterlere uygun hafızlık öğrencisi bulunamadı.
          </p>
          <p className="text-xs text-gray-500">
            Farklı bir sınıf, ay veya arama filtresi deneyebilirsiniz.
          </p>
        </div>
      ) : (
        <div className={`grid grid-cols-1 ${leagueFilter === 'all' ? 'xl:grid-cols-3' : ''} gap-5`}>
          {visibleLeagues.map((leagueId) => {
            const meta = leagueDefs[leagueId];
            const members = groupedByLeague[leagueId];

            return (
              <div
                key={leagueId}
                className="bg-white rounded-3xl border border-gray-200 shadow-xs overflow-hidden flex flex-col"
              >
                <div className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${meta.cardHeaderClass}`}>
                  <div className="flex items-center gap-2.5">
                    <div className={`w-9 h-9 rounded-xl border flex items-center justify-center bg-white ${meta.badgeClass}`}>
                      <LeagueIcon leagueId={leagueId} size={18} />
                    </div>
                    <div>
                      <h3 className="font-black text-base text-gray-900">{meta.name}</h3>
                      <p className="text-[11px] font-semibold text-gray-600">{meta.maxPointsLabel}</p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-xl bg-white/90 border border-gray-200 text-xs font-black text-gray-800 tabular-nums">
                    {members.length} Öğrenci
                  </span>
                </div>

                <div className="p-4 space-y-2.5 flex-1">
                  {members.length === 0 ? (
                    <div className="rounded-2xl bg-gray-50 border border-dashed border-gray-200 p-6 text-center text-xs font-semibold text-gray-500">
                      {monthLabel} döneminde bu ligde henüz öğrenci bulunmuyor.
                    </div>
                  ) : (
                    members.map((entry, idx) => (
                      <div
                        key={entry.studentName}
                        onClick={() => handleOpenStudent(entry)}
                        className="group rounded-2xl border border-gray-100 hover:border-amber-300 bg-gray-50/50 hover:bg-amber-50/30 p-3.5 transition-all cursor-pointer space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-7 h-7 rounded-xl text-xs font-black flex items-center justify-center shrink-0 tabular-nums ${
                                idx === 0 && leagueId === 'bedir'
                                  ? 'bg-amber-500 text-white'
                                  : idx < 3
                                  ? 'bg-amber-100 text-amber-900 border border-amber-200'
                                  : 'bg-white text-gray-600 border border-gray-200'
                              }`}
                            >
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <div className="font-black text-sm text-gray-900 group-hover:text-amber-800 truncate flex items-center gap-1">
                                <span className="truncate">{entry.studentName}</span>
                                <ArrowUpRight size={13} className="text-gray-400 group-hover:text-amber-700 shrink-0" />
                              </div>
                              <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                                <span className="text-[10px] font-bold text-gray-500">
                                  {entry.className.replace('_', '')}
                                </span>
                                <span className="text-gray-300">•</span>
                                <span
                                  className={`px-1.5 py-0.2 rounded-md border text-[10px] font-black ${entry.motivation.tier.softPillClass}`}
                                >
                                  {entry.motivation.tier.title} ({entry.motivation.completedCuz}/30 Cüz)
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <div className="text-base font-black text-gray-900 tabular-nums leading-none">
                              {entry.leagueEval.monthlyPoints}
                            </div>
                            <div className="text-[10px] font-bold text-gray-400">puan</div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-gray-200/60 text-[11px] font-bold text-gray-600 tabular-nums">
                          <span>{entry.leagueEval.lessonsCount} Ders</span>
                          <span>{entry.leagueEval.pagesRead} Sayfa</span>
                          <span>
                            Kalite:{' '}
                            <strong className="text-gray-900">
                              {entry.leagueEval.avgQuality > 0
                                ? `${entry.leagueEval.avgQuality.toFixed(1)}/4`
                                : '-'}
                            </strong>
                          </span>
                          {entry.leagueEval.completedTurnsInMonth > 0 && (
                            <span className="px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-black">
                              +{entry.leagueEval.completedTurnsInMonth} Dönüş
                            </span>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Scoring Transparency Card */}
      <div className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
            <Info size={16} />
          </div>
          <div className="space-y-0.5">
            <div className="font-black text-gray-900">Aylık Lig Yerleştirme Ölçütü (Her Ay Otomatik Güncellenir)</div>
            <p className="text-gray-600 font-medium">
              Her ders <strong>4 puan</strong>, aylık 1–4 kalite ortalaması en fazla <strong>20 puan</strong>, ay içinde tamamlanan dönüş <strong>+15 puan</strong> (45 gün içinde ideal dönüş <strong>+5 puan</strong>) kazandırır.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0 tabular-nums">
          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-black text-[11px] ${leagueDefs.hilal.badgeClass}`}>
            <LeagueIcon leagueId="hilal" size={12} />
            <span>Hilal: {leagueDefs.hilal.maxPointsLabel}</span>
          </span>
          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-black text-[11px] ${leagueDefs.yildiz.badgeClass}`}>
            <LeagueIcon leagueId="yildiz" size={12} />
            <span>Yıldız: {leagueDefs.yildiz.maxPointsLabel}</span>
          </span>
          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-black text-[11px] ${leagueDefs.bedir.badgeClass}`}>
            <LeagueIcon leagueId="bedir" size={12} />
            <span>Bedir: {leagueDefs.bedir.maxPointsLabel}</span>
          </span>
        </div>
      </div>
    </div>
  );
};
