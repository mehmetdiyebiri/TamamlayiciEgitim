import React, { useEffect, useState, useCallback } from 'react';
import {
  Award,
  BookOpen,
  Brain,
  Calendar,
  Compass,
  FileText,
  Globe,
  Heart,
  NotebookPen,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  Zap,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  computeHolisticPerformance,
  HolisticAccent,
  HolisticMetricItem,
  HolisticPerformanceResult,
} from '../../utils/holisticPerformance';

interface HolisticPerformanceCardProps {
  state: any;
  studentName: string;
  className?: string;
  studentUser?: any;
  overrideDevCardData?: any;
  overrideBehaviorLog?: any[];
  /** Compact mode for PortfolioPanel's right sidebar; full mode for Student ProfilePanel */
  compact?: boolean;
  /** Optional heading override */
  title?: string;
  subtitle?: string;
}

const ACCENT_STYLES: Record<
  HolisticAccent,
  { bar: string; iconBg: string; iconText: string; badge: string }
> = {
  blue: {
    bar: 'bg-blue-500',
    iconBg: 'bg-blue-50',
    iconText: 'text-blue-600',
    badge: 'bg-blue-50 text-blue-700 border-blue-200/70',
  },
  indigo: {
    bar: 'bg-indigo-500',
    iconBg: 'bg-indigo-50',
    iconText: 'text-indigo-600',
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200/70',
  },
  emerald: {
    bar: 'bg-emerald-500',
    iconBg: 'bg-emerald-50',
    iconText: 'text-emerald-600',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
  },
  teal: {
    bar: 'bg-teal-500',
    iconBg: 'bg-teal-50',
    iconText: 'text-teal-600',
    badge: 'bg-teal-50 text-teal-700 border-teal-200/70',
  },
  amber: {
    bar: 'bg-amber-500',
    iconBg: 'bg-amber-50',
    iconText: 'text-amber-600',
    badge: 'bg-amber-50 text-amber-700 border-amber-200/70',
  },
  orange: {
    bar: 'bg-orange-500',
    iconBg: 'bg-orange-50',
    iconText: 'text-orange-600',
    badge: 'bg-orange-50 text-orange-700 border-orange-200/70',
  },
  purple: {
    bar: 'bg-purple-500',
    iconBg: 'bg-purple-50',
    iconText: 'text-purple-600',
    badge: 'bg-purple-50 text-purple-700 border-purple-200/70',
  },
  violet: {
    bar: 'bg-violet-500',
    iconBg: 'bg-violet-50',
    iconText: 'text-violet-600',
    badge: 'bg-violet-50 text-violet-700 border-violet-200/70',
  },
  rose: {
    bar: 'bg-rose-500',
    iconBg: 'bg-rose-50',
    iconText: 'text-rose-600',
    badge: 'bg-rose-50 text-rose-700 border-rose-200/70',
  },
  sky: {
    bar: 'bg-sky-500',
    iconBg: 'bg-sky-50',
    iconText: 'text-sky-600',
    badge: 'bg-sky-50 text-sky-700 border-sky-200/70',
  },
  cyan: {
    bar: 'bg-cyan-500',
    iconBg: 'bg-cyan-50',
    iconText: 'text-cyan-600',
    badge: 'bg-cyan-50 text-cyan-700 border-cyan-200/70',
  },
  slate: {
    bar: 'bg-slate-500',
    iconBg: 'bg-slate-100',
    iconText: 'text-slate-600',
    badge: 'bg-slate-100 text-slate-700 border-slate-200/70',
  },
};

const getItemIcon = (id: HolisticMetricItem['id']) => {
  const cls = 'w-3.5 h-3.5 shrink-0';
  switch (id) {
    case 'degerler':
      return <Heart className={cls} />;
    case 'gelisim_karti':
      return <Award className={cls} />;
    case 'davranis':
      return <ShieldCheck className={cls} />;
    case 'dijital_defter':
      return <NotebookPen className={cls} />;
    case 'kelimelik':
      return <Sparkles className={cls} />;
    case 'odevler':
      return <FileText className={cls} />;
    case 'mit':
      return <Brain className={cls} />;
    case 'genel_kultur':
      return <Globe className={cls} />;
    case 'makale_okulu':
      return <BookOpen className={cls} />;
    case 'hizli_okuma':
      return <Zap className={cls} />;
    case 'pusula_plan':
      return <Calendar className={cls} />;
    case 'sosyal_kulup':
      return <Users className={cls} />;
    default:
      return <Compass className={cls} />;
  }
};

const formatScore = (val: number): string => {
  if (Math.abs(val - Math.round(val)) < 0.005) {
    return String(Math.round(val));
  }
  return val.toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
};

export const HolisticPerformanceCard: React.FC<HolisticPerformanceCardProps> = ({
  state,
  studentName,
  className,
  studentUser,
  overrideDevCardData,
  overrideBehaviorLog,
  compact = false,
  title = '100 Puanlık Bütüncül Performans',
  subtitle = 'Tüm platform modülleri tamamlama göstergesi',
}) => {
  const [result, setResult] = useState<HolisticPerformanceResult | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [expandedSubIds, setExpandedSubIds] = useState<Record<string, boolean>>({
    makale_okulu: true,
    mit: false,
  });

  const loadPerformance = useCallback(async () => {
    if (!studentName) {
      setResult(null);
      return;
    }
    setLoading(true);
    try {
      const computed = await computeHolisticPerformance({
        state,
        studentName,
        className,
        studentUser,
        overrideDevCardData,
        overrideBehaviorLog,
      });
      setResult(computed);
    } catch (err) {
      console.error('[HolisticPerformanceCard] compute failed:', err);
    } finally {
      setLoading(false);
    }
  }, [
    studentName,
    className,
    studentUser,
    overrideDevCardData,
    overrideBehaviorLog,
    state?.activeSchoolId,
    state?.evaluations,
    state?.assignments,
    state?.hwProgress,
    state?.gkAssignments,
    state?.gkProgress,
    state?.socialClubs,
    state?.schoolPortfolios,
  ]);

  useEffect(() => {
    loadPerformance();
  }, [loadPerformance]);

  if (!studentName) {
    return null;
  }

  const totalScore = result?.totalScore ?? 0;
  const pct = result?.completionPercent ?? 0;

  const statusTone =
    pct >= 80
      ? { label: 'Çok İyi İlerleme', bg: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
      : pct >= 50
        ? { label: 'İstikrarlı Gelişim', bg: 'bg-blue-50 text-blue-700 border-blue-200' }
        : pct > 0
          ? { label: 'Gelişime Açık', bg: 'bg-amber-50 text-amber-700 border-amber-200' }
          : { label: 'Başlangıç Aşaması', bg: 'bg-gray-100 text-gray-600 border-gray-200' };

  const toggleSub = (id: string) => {
    setExpandedSubIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-4">
      {/* Top 100-Point Master Summary Card */}
      <div className="rounded-2xl border border-indigo-100/80 bg-gradient-to-br from-indigo-50/70 via-white to-emerald-50/40 p-4 sm:p-5 space-y-3.5 shadow-2xs">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs shrink-0">
                <Trophy size={16} />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-black text-gray-900 leading-tight truncate">{title}</h3>
                <p className="text-[11px] font-medium text-gray-500 truncate">{subtitle}</p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={loadPerformance}
            disabled={loading}
            className="p-2 rounded-xl bg-white/80 hover:bg-white border border-gray-200/80 text-gray-500 hover:text-indigo-600 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
            title="Performans verilerini yenile"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>

        {/* Score + Percentage Row */}
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div className="flex items-baseline gap-1.5 tabular-nums">
            <span className="text-3xl font-black text-gray-900 tracking-tight">
              {formatScore(totalScore)}
            </span>
            <span className="text-sm font-bold text-gray-400">/ 100 Puan</span>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border ${statusTone.bg}`}
            >
              {statusTone.label}
            </span>
            <span className="text-sm font-black text-indigo-700 bg-indigo-50 border border-indigo-200/80 px-2.5 py-1 rounded-lg tabular-nums">
              %{pct}
            </span>
          </div>
        </div>

        {/* Master Progress Bar */}
        <div className="space-y-1">
          <div className="h-2.5 w-full bg-gray-200/80 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-600 via-indigo-500 to-emerald-500 transition-all duration-500"
              style={{ width: `${Math.min(100, Math.max(0, totalScore))}%` }}
            />
          </div>
          <div className="flex justify-between text-[10px] font-semibold text-gray-400 tabular-nums">
            <span>%0</span>
            <span>12 Modül · Toplam %100 Tamamlama Oranı</span>
            <span>%100</span>
          </div>
        </div>
      </div>

      {/* 12 Module Rows */}
      {loading && !result ? (
        <div className="space-y-2.5 py-2">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-14 rounded-xl bg-gray-100/80 animate-pulse border border-gray-100"
            />
          ))}
        </div>
      ) : (
        <div className={compact ? 'space-y-2' : 'grid grid-cols-1 md:grid-cols-2 gap-3'}>
          {(result?.items || []).map((item) => {
            const tone = ACCENT_STYLES[item.accent] || ACCENT_STYLES.slate;
            const hasSub = Array.isArray(item.subMetrics) && item.subMetrics.length > 0;
            const isExpanded = Boolean(expandedSubIds[item.id]);

            return (
              <div
                key={item.id}
                className="rounded-xl border border-gray-100 bg-white hover:border-gray-200 transition-colors p-3 space-y-2 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${tone.iconBg} ${tone.iconText}`}
                    >
                      {getItemIcon(item.id)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] font-black text-gray-400 tabular-nums">
                          {item.order}.
                        </span>
                        <span className="text-xs font-bold text-gray-800 leading-tight">
                          {item.label}
                        </span>
                        <span
                          className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded border ${tone.badge}`}
                        >
                          {item.projectTag}
                        </span>
                      </div>
                      <p className="text-[11px] font-medium text-gray-500 mt-0.5 leading-snug">
                        {item.detail}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <div className="text-right tabular-nums">
                      <div className="text-xs font-black text-gray-900">
                        {formatScore(item.score)}
                        <span className="text-[10px] font-bold text-gray-400">/{item.maxScore}</span>
                      </div>
                      <div className="text-[10px] font-bold text-gray-400">%{item.percent}</div>
                    </div>
                    {hasSub && (
                      <button
                        type="button"
                        onClick={() => toggleSub(item.id)}
                        className="p-1 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
                        title={isExpanded ? 'Alt kırılımı gizle' : 'Alt kırılımı göster'}
                      >
                        {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                      </button>
                    )}
                  </div>
                </div>

                {/* Module Progress Bar */}
                <div className="h-1.5 w-full bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${tone.bar}`}
                    style={{ width: `${Math.min(100, Math.max(0, item.percent))}%` }}
                  />
                </div>

                {/* Sub-metrics breakdown (Makale Okulu 7+7+6 & MİT 10+10) */}
                {hasSub && isExpanded && (
                  <div className="pt-2 mt-1 border-t border-gray-100 space-y-1.5">
                    {item.subMetrics!.map((sub) => {
                      const subPct = sub.maxScore > 0 ? Math.round((sub.score / sub.maxScore) * 100) : 0;
                      return (
                        <div key={sub.label} className="space-y-1">
                          <div className="flex items-center justify-between text-[10px] gap-2">
                            <span className="font-semibold text-gray-600 truncate">
                              {sub.label}{' '}
                              <span className="text-gray-400 font-medium">({sub.detail})</span>
                            </span>
                            <span className="font-bold text-gray-700 shrink-0 tabular-nums">
                              {formatScore(sub.score)}/{sub.maxScore}p
                            </span>
                          </div>
                          <div className="h-1 w-full bg-gray-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full opacity-80 ${tone.bar}`}
                              style={{ width: `${Math.min(100, Math.max(0, subPct))}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
