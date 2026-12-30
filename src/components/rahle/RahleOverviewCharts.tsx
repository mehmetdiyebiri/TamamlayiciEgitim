import React, { useState } from 'react';
import {
  Building2,
  UserCheck,
  Users,
  CalendarDays,
  Sparkles,
  BarChart3,
  ChevronRight
} from 'lucide-react';
import { RahleTabId } from './RahleThreeColumnChrome';
import { RahleManagerSection } from './RahleCourseManagerPanel';

export interface RahleGroupChartItem {
  groupName: string;
  teacherName: string;
  studentCount: number;
  avgMemorizedPct: number;
  avgWeeklyLessons: number;
  highRiskCount: number;
}

interface RahleOverviewChartsProps {
  totalStudents: number;
  activeStudentsCount: number;
  totalTeachers: number;
  activeTeachersCount: number;
  dailyCompletionPct: number;
  todayCompletedCount: number;
  groupStats: RahleGroupChartItem[];
  onNavigateTab: (tab: RahleTabId, managerSection?: RahleManagerSection) => void;
  onFocusStudentsDirectory: () => void;
  onSelectGroupFilter?: (groupName: string) => void;
  activeGroupFilter?: string | null;
}

interface DonutGaugeProps {
  label: string;
  subtitle: string;
  percentage: number;
  strokeColor: string;
  trackColor: string;
  textColorClass: string;
}

const DonutGauge: React.FC<DonutGaugeProps> = ({
  label,
  subtitle,
  percentage,
  strokeColor,
  trackColor,
  textColorClass
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(percentage)));
  const size = 96;
  const strokeWidth = 9;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs flex flex-col items-center text-center gap-2.5">
      <div className="relative w-24 h-24 flex items-center justify-center">
        <svg width={size} height={size} className="-rotate-90" aria-label={`${label}: %${clamped}`}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={trackColor}
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-all duration-700"
          />
        </svg>
        <div className={`absolute inset-0 flex items-center justify-center text-xl font-black tabular-nums ${textColorClass}`}>
          %{clamped}
        </div>
      </div>
      <div className="space-y-0.5">
        <div className="text-xs font-black text-slate-900">{label}</div>
        <div className="text-[11px] font-semibold text-slate-500 tabular-nums">{subtitle}</div>
      </div>
    </div>
  );
};

export const RahleOverviewCharts: React.FC<RahleOverviewChartsProps> = ({
  totalStudents,
  activeStudentsCount,
  totalTeachers,
  activeTeachersCount,
  dailyCompletionPct,
  todayCompletedCount,
  groupStats,
  onNavigateTab,
  onFocusStudentsDirectory,
  onSelectGroupFilter,
  activeGroupFilter
}) => {
  const [chartMetric, setChartMetric] = useState<'ezber' | 'weekly'>('ezber');

  const studentActivityPct =
    totalStudents > 0 ? Math.round((activeStudentsCount / totalStudents) * 100) : 0;
  const teacherActivityPct =
    totalTeachers > 0 ? Math.round((activeTeachersCount / totalTeachers) * 100) : 0;

  const quickTiles = [
    {
      id: 'kurs_profili',
      label: 'Kurs Profili',
      sub: 'Logo & kimlik',
      icon: <Building2 size={18} />,
      iconClass: 'bg-amber-50 text-amber-700 border-amber-200/80',
      onClick: () => onNavigateTab('rahle_admin', 'identity')
    },
    {
      id: 'ogreticiler',
      label: 'Öğreticiler',
      sub: `${totalTeachers} öğretici`,
      icon: <UserCheck size={18} />,
      iconClass: 'bg-teal-50 text-teal-700 border-teal-200/80',
      onClick: () => onNavigateTab('rahle_admin', 'groups')
    },
    {
      id: 'ogrenciler',
      label: 'Öğrenciler',
      sub: `${totalStudents} hafızlık`,
      icon: <Users size={18} />,
      iconClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
      onClick: onFocusStudentsDirectory
    },
    {
      id: 'ders_takibi',
      label: 'Ders Takip',
      sub: 'Günlük / aylık / dönüş',
      icon: <CalendarDays size={18} />,
      iconClass: 'bg-amber-50 text-amber-700 border-amber-200/80',
      onClick: () => onNavigateTab('monthly')
    },
    {
      id: 'deneme_cuzu',
      label: 'Deneme Cüzü',
      sub: 'Hazırlık ölçümü',
      icon: <Sparkles size={18} />,
      iconClass: 'bg-teal-50 text-teal-700 border-teal-200/80',
      onClick: () => onNavigateTab('deneme')
    },
    {
      id: 'istatistikler',
      label: 'İstatistikler',
      sub: 'Lig & raporlar',
      icon: <BarChart3 size={18} />,
      iconClass: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
      onClick: () => onNavigateTab('ligler')
    }
  ];

  const maxWeeklyVal = Math.max(
    7,
    ...groupStats.map((g) => Math.ceil(g.avgWeeklyLessons || 0))
  );

  return (
    <div className="space-y-4">
      {/* 1. Quick-Access Shortcut Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5">
        {quickTiles.map((tile) => (
          <button
            key={tile.id}
            type="button"
            onClick={tile.onClick}
            className="group bg-white rounded-2xl border border-slate-200/80 hover:border-amber-300 p-3.5 text-left transition-all shadow-2xs hover:shadow-sm cursor-pointer flex flex-col justify-between gap-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div
                className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-transform group-hover:scale-105 ${tile.iconClass}`}
              >
                {tile.icon}
              </div>
              <ChevronRight
                size={14}
                className="text-slate-300 group-hover:text-amber-600 transition-colors shrink-0"
              />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-black text-slate-900 truncate">{tile.label}</div>
              <div className="text-[11px] font-semibold text-slate-500 truncate tabular-nums">
                {tile.sub}
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* 2. Three Circular Donut Charts */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <DonutGauge
          label="Öğrenci Aktifliği"
          subtitle={`${activeStudentsCount} / ${totalStudents} öğrenci aktif`}
          percentage={studentActivityPct}
          strokeColor="#0d9488"
          trackColor="#e2e8f0"
          textColorClass="text-teal-700"
        />
        <DonutGauge
          label="Öğretici Aktifliği"
          subtitle={`${activeTeachersCount} / ${totalTeachers} öğretici aktif`}
          percentage={teacherActivityPct}
          strokeColor="#d97706"
          trackColor="#e2e8f0"
          textColorClass="text-amber-700"
        />
        <DonutGauge
          label="Günlük Ders Tamamlama"
          subtitle={`Bugün ${todayCompletedCount} / ${totalStudents} ders`}
          percentage={dailyCompletionPct}
          strokeColor="#059669"
          trackColor="#e2e8f0"
          textColorClass="text-emerald-700"
        />
      </div>

      {/* 3. Group / Class-Based Bar Chart */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-black text-slate-900">Grup &amp; Sınıf Performans Grafiği</h3>
            <p className="text-xs text-slate-500">
              Hafızlık gruplarının ortalama ezber ilerlemesi ve haftalık ders temposu
            </p>
          </div>
          <div className="inline-flex items-center rounded-xl bg-slate-100 p-1 border border-slate-200/70">
            <button
              type="button"
              onClick={() => setChartMetric('ezber')}
              className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                chartMetric === 'ezber'
                  ? 'bg-white text-amber-800 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Ezber (%)
            </button>
            <button
              type="button"
              onClick={() => setChartMetric('weekly')}
              className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                chartMetric === 'weekly'
                  ? 'bg-white text-teal-800 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Haftalık Ort. Ders
            </button>
          </div>
        </div>

        {groupStats.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
            Grup grafiği için henüz tanımlı hafızlık grubu veya öğrenci verisi bulunmuyor.
          </div>
        ) : (
          <div className="space-y-3">
            {groupStats.slice(0, 8).map((g) => {
              const barPct =
                chartMetric === 'ezber'
                  ? Math.max(4, Math.min(100, g.avgMemorizedPct))
                  : Math.max(4, Math.min(100, Math.round((g.avgWeeklyLessons / maxWeeklyVal) * 100)));
              const isSelected = activeGroupFilter === g.groupName;

              return (
                <button
                  key={g.groupName}
                  type="button"
                  onClick={() => onSelectGroupFilter?.(g.groupName)}
                  className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer space-y-1.5 ${
                    isSelected
                      ? 'bg-amber-50/60 border-amber-300'
                      : 'bg-slate-50/50 hover:bg-slate-50 border-slate-200/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-black text-slate-900 truncate">{g.groupName}</span>
                      {g.teacherName && (
                        <span className="text-[11px] font-semibold text-slate-500 truncate hidden sm:inline">
                          • {g.teacherName}
                        </span>
                      )}
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600 tabular-nums shrink-0">
                        {g.studentCount} kişi
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 tabular-nums">
                      {g.highRiskCount > 0 && (
                        <span className="text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded">
                          {g.highRiskCount} risk
                        </span>
                      )}
                      <span
                        className={`font-black ${
                          chartMetric === 'ezber' ? 'text-amber-800' : 'text-teal-700'
                        }`}
                      >
                        {chartMetric === 'ezber'
                          ? `%${g.avgMemorizedPct}`
                          : `${g.avgWeeklyLessons.toFixed(1)} ders`}
                      </span>
                    </div>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-slate-200/70 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        chartMetric === 'ezber'
                          ? 'bg-gradient-to-r from-amber-500 to-amber-600'
                          : 'bg-gradient-to-r from-teal-500 to-emerald-500'
                      }`}
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
