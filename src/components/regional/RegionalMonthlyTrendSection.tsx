import React, { useState } from 'react';
import { TrendingUp, Calendar } from 'lucide-react';
import {
  MonthlyTrendPoint,
  MetricDelta,
  RegionalKpiDeltas,
} from '../../services/regionalAnalyticsService';

interface RegionalMonthlyTrendSectionProps {
  points: MonthlyTrendPoint[];
  deltas: RegionalKpiDeltas;
  scopeLabel: string;
  periodLabel: string;
}

interface TrendSeriesConfig {
  id: 'homework' | 'lgsNet' | 'wpm' | 'rahleJuz';
  moduleLabel: string;
  title: string;
  stroke: string;
  fillStart: string;
  accentText: string;
  unitSuffix: string;
  delta: MetricDelta;
  getValue: (p: MonthlyTrendPoint) => number | null;
  getCountLabel: (p: MonthlyTrendPoint) => string;
  formatValue: (v: number) => string;
  yMaxHint?: number;
}

const DeltaPill: React.FC<{ delta: MetricDelta }> = ({ delta }) => {
  if (!delta.hasComparison || delta.direction === 'none') {
    return (
      <span
        title={delta.comparisonLabel}
        className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 border border-slate-200 text-[10px] font-semibold whitespace-nowrap"
      >
        Önceki veri yok
      </span>
    );
  }
  const cls =
    delta.direction === 'up'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : delta.direction === 'down'
      ? 'bg-rose-50 text-rose-700 border-rose-200'
      : 'bg-slate-100 text-slate-600 border-slate-200';
  return (
    <span
      title={delta.comparisonLabel}
      className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-mono tabular-nums font-bold whitespace-nowrap ${cls}`}
    >
      {delta.formatted}
    </span>
  );
};

const MiniTrendCard: React.FC<{
  config: TrendSeriesConfig;
  points: MonthlyTrendPoint[];
}> = ({ config, points }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const validEntries = points
    .map((p, idx) => ({ idx, p, val: config.getValue(p) }))
    .filter((item): item is { idx: number; p: MonthlyTrendPoint; val: number } => item.val !== null);

  const hasData = validEntries.length > 0;
  const latest = hasData ? validEntries[validEntries.length - 1] : null;
  const activeEntry =
    hoveredIdx !== null && config.getValue(points[hoveredIdx]) !== null
      ? { idx: hoveredIdx, p: points[hoveredIdx], val: config.getValue(points[hoveredIdx])! }
      : latest;

  // SVG Geometry (crisp viewBox)
  const W = 420;
  const H = 136;
  const padL = 34;
  const padR = 14;
  const padT = 14;
  const padB = 26;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;

  const rawMax = hasData ? Math.max(...validEntries.map((e) => e.val)) : 100;
  const rawMin = hasData ? Math.min(...validEntries.map((e) => e.val)) : 0;
  const yMin = 0;
  const yMax = config.yMaxHint
    ? Math.max(config.yMaxHint, Math.ceil(rawMax * 1.15))
    : Math.max(rawMax * 1.2, rawMin + 5, 10);

  const getX = (idx: number) => {
    if (points.length <= 1) return padL + chartW / 2;
    return padL + (idx / (points.length - 1)) * chartW;
  };
  const getY = (val: number) => {
    const ratio = (val - yMin) / Math.max(0.0001, yMax - yMin);
    return padT + chartH - Math.max(0, Math.min(1, ratio)) * chartH;
  };

  // Build continuous line segments across consecutive valid points
  const segments: { x: number; y: number; idx: number; val: number; p: MonthlyTrendPoint }[][] = [];
  let currentSeg: { x: number; y: number; idx: number; val: number; p: MonthlyTrendPoint }[] = [];
  points.forEach((p, idx) => {
    const val = config.getValue(p);
    if (val !== null) {
      currentSeg.push({ x: getX(idx), y: getY(val), idx, val, p });
    } else if (currentSeg.length > 0) {
      segments.push(currentSeg);
      currentSeg = [];
    }
  });
  if (currentSeg.length > 0) segments.push(currentSeg);

  const gradId = `trendGrad_${config.id}`;
  const gridTicks = [0, 0.5, 1].map((r) => ({
    y: padT + chartH * (1 - r),
    val: yMin + (yMax - yMin) * r,
  }));

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col justify-between">
      {/* Card Header */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="min-w-0">
          <div className={`text-[10px] font-bold uppercase tracking-wider ${config.accentText}`}>
            {config.moduleLabel}
          </div>
          <h3 className="text-xs font-black text-slate-900 truncate mt-0.5">{config.title}</h3>
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0">
          <DeltaPill delta={config.delta} />
        </div>
      </div>

      {/* Active / Latest Metric Value Readout */}
      <div className="flex items-baseline justify-between gap-2 mb-2">
        {activeEntry ? (
          <>
            <div className="text-lg font-black text-slate-900 font-mono tabular-nums">
              {config.formatValue(activeEntry.val)}
              {config.unitSuffix && (
                <span className="text-xs font-semibold text-slate-500 ml-1">{config.unitSuffix}</span>
              )}
            </div>
            <div className="text-[11px] text-slate-500 font-mono tabular-nums truncate">
              {activeEntry.p.label} · {config.getCountLabel(activeEntry.p)}
            </div>
          </>
        ) : (
          <>
            <div className="text-lg font-black text-slate-400 font-mono tabular-nums">0</div>
            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 border border-slate-200 text-[10px] font-bold">
              Veri Girişi Yok
            </span>
          </>
        )}
      </div>

      {/* Crisp Responsive SVG Chart */}
      <div className="w-full">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-[136px] overflow-visible select-none"
          role="img"
          aria-label={`${config.title} aylık gelişim grafiği`}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={config.fillStart} stopOpacity="0.22" />
              <stop offset="100%" stopColor={config.fillStart} stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid Lines + Y-Axis Labels */}
          {gridTicks.map((t, i) => (
            <g key={i}>
              <line
                x1={padL}
                y1={t.y}
                x2={W - padR}
                y2={t.y}
                stroke="#e2e8f0"
                strokeWidth="1"
                strokeDasharray={i === 0 ? undefined : '3 3'}
              />
              <text
                x={padL - 6}
                y={t.y + 3}
                textAnchor="end"
                fontSize="9"
                fill="#94a3b8"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              >
                {t.val >= 100 ? Math.round(t.val) : Number(t.val.toFixed(0))}
              </text>
            </g>
          ))}

          {/* Area & Line Segments */}
          {hasData &&
            segments.map((seg, sIdx) => {
              if (seg.length === 1) {
                const pt = seg[0];
                return (
                  <line
                    key={`single-${sIdx}`}
                    x1={pt.x}
                    y1={padT + chartH}
                    x2={pt.x}
                    y2={pt.y}
                    stroke={config.stroke}
                    strokeOpacity="0.25"
                    strokeWidth="2"
                    strokeDasharray="3 3"
                  />
                );
              }
              const linePath = seg
                .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
                .join(' ');
              const areaPath = `${linePath} L ${seg[seg.length - 1].x.toFixed(1)} ${(padT + chartH).toFixed(1)} L ${seg[0].x.toFixed(1)} ${(padT + chartH).toFixed(1)} Z`;
              return (
                <g key={`seg-${sIdx}`}>
                  <path d={areaPath} fill={`url(#${gradId})`} />
                  <path
                    d={linePath}
                    fill="none"
                    stroke={config.stroke}
                    strokeWidth="2.25"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              );
            })}

          {/* Empty State Helper Text inside SVG */}
          {!hasData && (
            <text
              x={padL + chartW / 2}
              y={padT + chartH / 2 + 2}
              textAnchor="middle"
              fontSize="10.5"
              fill="#94a3b8"
              fontWeight="600"
            >
              Seçili dönemde aylık kayıt bulunmuyor
            </text>
          )}

          {/* Data Points & Hover Hit Targets */}
          {points.map((p, idx) => {
            const x = getX(idx);
            const val = config.getValue(p);
            const isActive = activeEntry?.idx === idx;
            return (
              <g
                key={p.monthKey}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                {/* Invisible wider hit column for smooth hovering */}
                <rect
                  x={x - chartW / Math.max(points.length * 2, 2)}
                  y={padT}
                  width={chartW / Math.max(points.length, 1)}
                  height={chartH + padB}
                  fill="transparent"
                />

                {val !== null && (
                  <>
                    {isActive && (
                      <line
                        x1={x}
                        y1={padT}
                        x2={x}
                        y2={padT + chartH}
                        stroke={config.stroke}
                        strokeOpacity="0.22"
                        strokeWidth="1"
                      />
                    )}
                    <circle
                      cx={x}
                      cy={getY(val)}
                      r={isActive ? 4.5 : 3.2}
                      fill="#ffffff"
                      stroke={config.stroke}
                      strokeWidth={isActive ? 2.5 : 2}
                    />
                  </>
                )}

                {/* X-Axis Month Label */}
                <text
                  x={x}
                  y={H - 6}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight={isActive ? '700' : '600'}
                  fill={isActive ? '#0f172a' : '#64748b'}
                >
                  {p.shortLabel}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

export const RegionalMonthlyTrendSection: React.FC<RegionalMonthlyTrendSectionProps> = ({
  points,
  deltas,
  scopeLabel,
  periodLabel,
}) => {
  const series: TrendSeriesConfig[] = [
    {
      id: 'homework',
      moduleLabel: 'ARİF · ÖDEV TAKİBİ',
      title: 'Ödev Tamamlama Oranı (%)',
      stroke: '#2563eb',
      fillStart: '#3b82f6',
      accentText: 'text-blue-600',
      unitSuffix: '',
      delta: deltas.homeworkRate,
      getValue: (p) => p.homeworkRate,
      getCountLabel: (p) => `${p.homeworkCount} kayıt`,
      formatValue: (v) => `%${v.toFixed(1)}`,
      yMaxHint: 100,
    },
    {
      id: 'lgsNet',
      moduleLabel: 'PUSULA · DENEME ANALİZİ',
      title: 'Deneme Net Ortalaması',
      stroke: '#9333ea',
      fillStart: '#a855f7',
      accentText: 'text-purple-600',
      unitSuffix: 'net',
      delta: deltas.lgsNet,
      getValue: (p) => p.lgsAvgNet,
      getCountLabel: (p) => `${p.lgsExamCount} deneme`,
      formatValue: (v) => v.toFixed(1),
      yMaxHint: 90,
    },
    {
      id: 'wpm',
      moduleLabel: 'ALİM · HIZLI OKUMA',
      title: 'Hızlı Okuma Ortalaması (WPM)',
      stroke: '#059669',
      fillStart: '#10b981',
      accentText: 'text-emerald-600',
      unitSuffix: 'K/dk',
      delta: deltas.hizliWpm,
      getValue: (p) => p.hizliOkumaWpm,
      getCountLabel: (p) => `${p.hizliSessionCount} ölçüm`,
      formatValue: (v) => `${Math.round(v)}`,
    },
    {
      id: 'rahleJuz',
      moduleLabel: 'RAHLE · HAFIZLIK',
      title: 'Rahle Aylık Cüz İlerlemesi',
      stroke: '#d97706',
      fillStart: '#f59e0b',
      accentText: 'text-amber-600',
      unitSuffix: 'cüz',
      delta: deltas.rahleJuz,
      getValue: (p) => p.rahleJuzProgress,
      getCountLabel: (p) => `${p.rahleLessonCount} ders`,
      formatValue: (v) => v.toFixed(1),
    },
  ];

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
            <TrendingUp size={13} className="text-slate-700" />
            <span>Aylık Gelişim (Trend) · {scopeLabel}</span>
          </div>
          <h2 className="text-sm font-black text-slate-900 mt-0.5">
            Modüller Bazında Aylık Performans Seyri
          </h2>
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-[11px] font-semibold text-slate-600">
          <Calendar size={12} className="text-slate-400" />
          <span>{periodLabel}</span>
          <span className="text-slate-300">·</span>
          <span className="text-slate-500">Değişim: {deltas.comparisonLabel}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {series.map((cfg) => (
          <MiniTrendCard key={cfg.id} config={cfg} points={points} />
        ))}
      </div>
    </section>
  );
};
