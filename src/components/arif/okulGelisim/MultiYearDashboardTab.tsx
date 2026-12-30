import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Edit3,
  LineChart as LineChartIcon,
  Minus,
  Save,
  Target,
  X,
} from 'lucide-react';
import {
  DATA_STATUS_META,
  DataAvailabilityStatus,
} from '../../../types/okulGelisim';
import {
  MULTI_YEAR_7_INDICATORS,
  MultiYearAnalysisSummary,
  MultiYearIndicatorKey,
  MultiYearIndicatorsDoc,
  YearlyIndicatorMetric,
} from '../../../types/okulGelisimPhase2';
import { createEmptyYearIndicatorsRow } from '../../../utils/okulGelisimPhase2Service';
import { ModalBackdrop } from '../../ui/Modals';

interface MultiYearDashboardTabProps {
  analysis: MultiYearAnalysisSummary;
  indicatorsDoc: MultiYearIndicatorsDoc;
  isAdmin: boolean;
  isSaving: boolean;
  onSaveIndicators: (
    nextYears: Record<string, Record<MultiYearIndicatorKey, YearlyIndicatorMetric>>
  ) => Promise<void>;
  onCreateStrategyFromProblem?: (preset: {
    title: string;
    sorunNedir: string;
    neZamandirDevamEdiyor: string;
    olasiNedenler: string;
  }) => void;
}

const DATA_STATUS_OPTIONS: DataAvailabilityStatus[] = [
  'measured',
  'not_measured',
  'not_applicable',
  'pending_data',
];

export const MultiYearDashboardTab: React.FC<MultiYearDashboardTabProps> = ({
  analysis,
  indicatorsDoc,
  isAdmin,
  isSaving,
  onSaveIndicators,
  onCreateStrategyFromProblem,
}) => {
  const [selectedIndicatorKey, setSelectedIndicatorKey] =
    useState<MultiYearIndicatorKey>('akademikGelisim');
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editYear, setEditYear] = useState<string>(
    analysis.yearsOrder[analysis.yearsOrder.length - 1] || '2025-2026'
  );
  const [draftRow, setDraftRow] = useState<Record<MultiYearIndicatorKey, YearlyIndicatorMetric>>(
    () => createEmptyYearIndicatorsRow()
  );

  const selectedSeries = useMemo(
    () =>
      analysis.series.find((s) => s.indicator.key === selectedIndicatorKey) || analysis.series[0],
    [analysis.series, selectedIndicatorKey]
  );

  const openEditorForYear = (year: string) => {
    setEditYear(year);
    const existing = indicatorsDoc.years?.[year];
    const base = createEmptyYearIndicatorsRow();
    if (existing) {
      MULTI_YEAR_7_INDICATORS.forEach((ind) => {
        if (existing[ind.key]) {
          base[ind.key] = { ...base[ind.key], ...existing[ind.key] };
        }
      });
    }
    setDraftRow(base);
    setEditModalOpen(true);
  };

  const handleSaveYearRow = async () => {
    const nextYears = {
      ...(indicatorsDoc.years || {}),
      [editYear]: draftRow,
    };
    await onSaveIndicators(nextYears);
    setEditModalOpen(false);
  };

  // SVG chart geometry for selected indicator
  const chartData = useMemo(() => {
    if (!selectedSeries) return null;
    const pts = selectedSeries.points;
    const measuredVals = pts
      .filter((p) => p.status === 'measured' && p.value !== null)
      .map((p) => p.value as number);
    const maxVal = measuredVals.length > 0 ? Math.max(...measuredVals) : 100;
    const minVal = measuredVals.length > 0 ? Math.min(...measuredVals) : 0;
    const pad = maxVal === minVal ? Math.max(10, Math.abs(maxVal) * 0.2) : (maxVal - minVal) * 0.2;
    const yMax = Math.ceil(maxVal + pad);
    const yMin = Math.max(0, Math.floor(minVal - pad));
    const range = Math.max(1, yMax - yMin);

    const width = 680;
    const height = 220;
    const padL = 52;
    const padR = 28;
    const padT = 22;
    const padB = 38;
    const innerW = width - padL - padR;
    const innerH = height - padT - padB;

    const coords = pts.map((p, idx) => {
      const x =
        pts.length === 1
          ? padL + innerW / 2
          : padL + (idx / (pts.length - 1)) * innerW;
      const y =
        p.status === 'measured' && p.value !== null
          ? padT + innerH - ((p.value - yMin) / range) * innerH
          : null;
      return { ...p, x, y };
    });

    // Connect only consecutive measured points so unmeasured years show a clean gap (never drop to 0)
    const segments: Array<{ x1: number; y1: number; x2: number; y2: number; dashed: boolean }> = [];
    let lastMeasuredCoord: { x: number; y: number; idx: number } | null = null;
    coords.forEach((c, idx) => {
      if (c.y !== null) {
        if (lastMeasuredCoord) {
          segments.push({
            x1: lastMeasuredCoord.x,
            y1: lastMeasuredCoord.y,
            x2: c.x,
            y2: c.y,
            dashed: idx - lastMeasuredCoord.idx > 1,
          });
        }
        lastMeasuredCoord = { x: c.x, y: c.y, idx };
      }
    });

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
      y: padT + innerH - t * innerH,
      label: Math.round((yMin + t * range) * 10) / 10,
    }));

    return { width, height, padL, padR, padT, padB, coords, segments, yTicks, hasData: measuredVals.length > 0 };
  }, [selectedSeries]);

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Yıllara Göre Okul Gelişim Panosu ({analysis.yearsOrder[0]} –{' '}
            {analysis.yearsOrder[analysis.yearsOrder.length - 1]})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Son {analysis.yearsOrder.length} eğitim-öğretim yılının 7 ana göstergedeki trendi,
            tekrarlayan sorunlar, güçlü uygulamalar ve hedef gerçekleşme analizi
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() =>
              openEditorForYear(
                analysis.yearsOrder[analysis.yearsOrder.length - 1] || '2025-2026'
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer whitespace-nowrap"
          >
            <Edit3 size={14} /> Yıllık Gösterge Verisi Gir / Güncelle
          </button>
        )}
      </div>

      {/* 7-Indicator Trend Chart + Selector */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
              <LineChartIcon size={14} className="text-blue-600" />
              7 Ana Gösterge Trend Grafiği
            </div>
            <h3 className="text-base font-bold text-slate-900 mt-0.5">
              {selectedSeries?.indicator.order}. {selectedSeries?.indicator.label}
            </h3>
            <p className="text-xs text-slate-500">{selectedSeries?.indicator.subtitle}</p>
          </div>

          {selectedSeries && (
            <div className="text-right tabular-nums">
              <div className="text-xs text-slate-500">Son Ölçülen Değer</div>
              <div className="text-lg font-bold text-slate-900 flex items-center justify-end gap-1.5">
                {selectedSeries.latestMeasured && selectedSeries.latestMeasured.value !== null ? (
                  <>
                    <span>
                      {selectedSeries.latestMeasured.value}{' '}
                      <span className="text-xs font-medium text-slate-500">
                        {selectedSeries.latestMeasured.unitLabel}
                      </span>
                    </span>
                    {selectedSeries.delta !== null && (
                      <span
                        className={`inline-flex items-center text-xs font-bold ${
                          selectedSeries.delta > 0
                            ? 'text-emerald-600'
                            : selectedSeries.delta < 0
                            ? 'text-rose-600'
                            : 'text-slate-500'
                        }`}
                      >
                        {selectedSeries.delta > 0 ? (
                          <ArrowUpRight size={14} />
                        ) : selectedSeries.delta < 0 ? (
                          <ArrowDownRight size={14} />
                        ) : (
                          <Minus size={13} />
                        )}
                        {selectedSeries.delta > 0 ? `+${selectedSeries.delta}` : selectedSeries.delta}
                      </span>
                    )}
                  </>
                ) : (
                  <span className="text-sm font-semibold text-slate-500">Ölçüm Bekleniyor</span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Interactive Indicator Switcher Buttons */}
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
          {MULTI_YEAR_7_INDICATORS.map((ind) => {
            const active = ind.key === selectedIndicatorKey;
            return (
              <button
                key={ind.key}
                type="button"
                onClick={() => setSelectedIndicatorKey(ind.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {ind.order}. {ind.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Crisp Responsive SVG Chart */}
        {chartData && (
          <div className="w-full overflow-x-auto">
            {!chartData.hasData ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 py-10 px-4 text-center space-y-2">
                <div className="text-sm font-semibold text-slate-700">
                  Bu gösterge için henüz ölçülmüş yıllık veri girilmemiş
                </div>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Veri bütünlüğü kuralı gereği ölçülmemiş yıllar 0 olarak çizilmez. Yıllık gösterge
                  verilerini girdiğinizde çok yıllık gelişim eğrisi burada otomatik oluşur.
                </p>
              </div>
            ) : (
              <svg
                viewBox={`0 0 ${chartData.width} ${chartData.height}`}
                className="w-full min-w-[540px] max-h-[240px]"
                role="img"
                aria-label={`${selectedSeries?.indicator.label} yıllara göre gelişim grafiği`}
              >
                {/* Horizontal Gridlines */}
                {chartData.yTicks.map((tick, i) => (
                  <g key={i}>
                    <line
                      x1={chartData.padL}
                      y1={tick.y}
                      x2={chartData.width - chartData.padR}
                      y2={tick.y}
                      stroke="#e2e8f0"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={chartData.padL - 8}
                      y={tick.y + 4}
                      textAnchor="end"
                      fontSize="11"
                      fill="#64748b"
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {tick.label}
                    </text>
                  </g>
                ))}

                {/* Connecting Segments */}
                {chartData.segments.map((seg, i) => (
                  <line
                    key={i}
                    x1={seg.x1}
                    y1={seg.y1}
                    x2={seg.x2}
                    y2={seg.y2}
                    stroke={selectedSeries?.indicator.colorHex || '#2563eb'}
                    strokeWidth="2.5"
                    strokeDasharray={seg.dashed ? '6 4' : undefined}
                    strokeLinecap="round"
                  />
                ))}

                {/* Year X-Axis & Points */}
                {chartData.coords.map((c) => (
                  <g key={c.year}>
                    <text
                      x={c.x}
                      y={chartData.height - 12}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="600"
                      fill="#334155"
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {c.year}
                    </text>
                    {c.y !== null ? (
                      <>
                        <circle
                          cx={c.x}
                          cy={c.y}
                          r="5.5"
                          fill="#ffffff"
                          stroke={selectedSeries?.indicator.colorHex || '#2563eb'}
                          strokeWidth="2.5"
                        />
                        <text
                          x={c.x}
                          y={c.y - 11}
                          textAnchor="middle"
                          fontSize="11"
                          fontWeight="700"
                          fill="#0f172a"
                          style={{ fontVariantNumeric: 'tabular-nums' }}
                        >
                          {c.value}
                        </text>
                      </>
                    ) : (
                      <text
                        x={c.x}
                        y={chartData.height - 34}
                        textAnchor="middle"
                        fontSize="10"
                        fill="#94a3b8"
                      >
                        {DATA_STATUS_META[c.status]?.shortLabel || 'Bekleniyor'}
                      </text>
                    )}
                  </g>
                ))}
              </svg>
            )}
          </div>
        )}
      </div>

      {/* 7-Indicator Multi-Year Comparison Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              7 Ana Gösterge — Çok Yıllı Karşılaştırma Tablosu
            </h3>
            <p className="text-[11px] text-slate-500">
              Ölçüm olmayan yıllar 0 olarak değil, Ölçülmedi / Uygulanamaz / Veri Bekleniyor olarak
              gösterilir
            </p>
          </div>
          {isAdmin && (
            <div className="flex flex-wrap items-center gap-1.5">
              {analysis.yearsOrder.map((y) => (
                <button
                  key={y}
                  type="button"
                  onClick={() => openEditorForYear(y)}
                  className="px-2.5 py-1 rounded-md border border-slate-200 bg-white text-[11px] font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-700 cursor-pointer tabular-nums"
                >
                  {y} Düzenle
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-bold min-w-[230px]">Gösterge</th>
                {analysis.yearsOrder.map((y) => (
                  <th key={y} className="px-3 py-3 font-bold text-right tabular-nums whitespace-nowrap">
                    {y}
                  </th>
                ))}
                <th className="px-4 py-3 font-bold text-right whitespace-nowrap">Eğilim</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {analysis.series.map((s) => (
                <tr
                  key={s.indicator.key}
                  onClick={() => setSelectedIndicatorKey(s.indicator.key)}
                  className={`cursor-pointer transition-colors ${
                    s.indicator.key === selectedIndicatorKey
                      ? 'bg-blue-50/50'
                      : 'hover:bg-slate-50'
                  }`}
                >
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">
                      {s.indicator.order}. {s.indicator.label}
                    </div>
                    <div className="text-[11px] text-slate-400">{s.indicator.defaultUnit}</div>
                  </td>
                  {s.points.map((p) => (
                    <td
                      key={p.year}
                      className="px-3 py-3 text-right tabular-nums whitespace-nowrap"
                    >
                      {p.status === 'measured' && p.value !== null ? (
                        <span className="font-bold text-slate-900">{p.value}</span>
                      ) : (
                        <span className="text-[11px] text-slate-400">
                          {DATA_STATUS_META[p.status]?.shortLabel || 'Bekleniyor'}
                        </span>
                      )}
                    </td>
                  ))}
                  <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap font-semibold">
                    {s.trend === 'up' && s.delta !== null ? (
                      <span className="text-emerald-700">+{s.delta} (Artış)</span>
                    ) : s.trend === 'down' && s.delta !== null ? (
                      <span className="text-rose-700">{s.delta} (Düşüş)</span>
                    ) : s.trend === 'stable' ? (
                      <span className="text-slate-600">Sabit</span>
                    ) : (
                      <span className="text-slate-400 font-normal">Karşılaştırma Yok</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Automatic 3-Column Institutional Synthesis: Recurring Problems, Strong Practices, Unmet Goals */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Recurring Problems */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <AlertTriangle size={16} className="text-rose-600 shrink-0" />
            Tekrarlayan Sorunlar ({analysis.recurringProblems.length})
          </div>
          {analysis.recurringProblems.length === 0 ? (
            <p className="text-xs text-slate-500">
              Yıllık Okul Raporlarındaki &quot;Karşılaşılan sorunlar&quot; alanları dolduruldukça
              tekrarlayan sorun kümeleri burada otomatik özetlenir.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {analysis.recurringProblems.map((rp) => {
                const latest = rp.excerpts[rp.excerpts.length - 1];
                return (
                  <div
                    key={rp.id}
                    className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-slate-900">{rp.sectionTitle}</span>
                      <span
                        className={`text-[11px] font-semibold tabular-nums shrink-0 ${
                          rp.yearsObserved.length >= 2 ? 'text-rose-700' : 'text-slate-500'
                        }`}
                      >
                        {rp.yearsObserved.length >= 2
                          ? `${rp.yearsObserved.length} yıl tekrar`
                          : rp.yearsObserved[0]}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 line-clamp-3">{latest?.text}</p>
                    {latest?.rootCause && (
                      <p className="text-[11px] text-slate-500">
                        <strong>Muhtemel Neden:</strong> {latest.rootCause}
                      </p>
                    )}
                    {isAdmin && onCreateStrategyFromProblem && (
                      <button
                        type="button"
                        onClick={() =>
                          onCreateStrategyFromProblem({
                            title: `${rp.themeLabel} İyileştirme Eylemi`,
                            sorunNedir: latest?.text || '',
                            neZamandirDevamEdiyor: rp.yearsObserved.join(', '),
                            olasiNedenler: latest?.rootCause || '',
                          })
                        }
                        className="text-[11px] font-semibold text-blue-700 hover:text-blue-900 cursor-pointer pt-0.5"
                      >
                        + Stratejik Eylem Planına Dönüştür
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Strong Practices */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
            Güçlü Uygulamalar ({analysis.strongPractices.length})
          </div>
          {analysis.strongPractices.length === 0 ? (
            <p className="text-xs text-slate-500">
              Yıllık Okul Raporlarındaki &quot;Elde edilen sonuç&quot; alanları dolduruldukça
              sürdürülmesi gereken güçlü uygulamalar burada otomatik listelenir.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {analysis.strongPractices.map((sp) => (
                <div
                  key={sp.id}
                  className="rounded-lg border border-emerald-200/80 bg-emerald-50/40 p-3 space-y-1"
                >
                  <div className="flex items-center justify-between text-[11px] text-emerald-900 font-semibold">
                    <span>{sp.sectionTitle}</span>
                    <span className="tabular-nums">{sp.year}</span>
                  </div>
                  <p className="text-xs text-slate-700 line-clamp-3">{sp.text}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Unmet Goals & Probable Reasons */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Target size={16} className="text-amber-600 shrink-0" />
            Gerçekleşmeyen / Devam Eden Hedefler ({analysis.unmetGoals.length})
          </div>
          {analysis.unmetGoals.length === 0 ? (
            <p className="text-xs text-slate-500">
              Tamamlanmamış veya kısmen gerçekleşmiş yerel gelişim hedefi bulunmuyor.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {analysis.unmetGoals.map((ug) => (
                <div
                  key={ug.id}
                  className="rounded-lg border border-amber-200/80 bg-amber-50/40 p-3 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-amber-950 font-semibold">
                    <span className="truncate">{ug.sectionTitle}</span>
                    <span className="tabular-nums shrink-0">{ug.year}</span>
                  </div>
                  <div className="text-xs font-bold text-slate-900">{ug.goal.title}</div>
                  <p className="text-[11px] text-slate-600">
                    <strong>Muhtemel Neden:</strong> {ug.possibleReason}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Edit Multi-Year Indicators Modal */}
      {editModalOpen && (
        <ModalBackdrop onClose={() => setEditModalOpen(false)}>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Yıllık 7 Ana Gösterge Verisi — {editYear}
                </h3>
                <p className="text-xs text-slate-500">
                  Veri yoksa 0 yazmayınız; Ölçülmedi / Uygulanamaz / Veri Bekleniyor seçiniz
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-3.5 text-xs">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                <label className="font-semibold text-slate-700">Dönem Seçin:</label>
                <select
                  value={editYear}
                  onChange={(e) => openEditorForYear(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-bold text-slate-900 tabular-nums"
                >
                  {analysis.yearsOrder.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>

              {MULTI_YEAR_7_INDICATORS.map((ind) => {
                const metric = draftRow[ind.key];
                return (
                  <div
                    key={ind.key}
                    className="rounded-xl border border-slate-200 p-3.5 space-y-2 bg-white"
                  >
                    <div className="font-bold text-slate-900">
                      {ind.order}. {ind.label}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <select
                        value={metric.status}
                        onChange={(e) => {
                          const nextStatus = e.target.value as DataAvailabilityStatus;
                          setDraftRow((prev) => ({
                            ...prev,
                            [ind.key]: {
                              ...prev[ind.key],
                              status: nextStatus,
                              value: nextStatus === 'measured' ? prev[ind.key].value : null,
                            },
                          }));
                        }}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 font-semibold text-slate-700"
                      >
                        {DATA_STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {DATA_STATUS_META[st].label}
                          </option>
                        ))}
                      </select>

                      <input
                        type="number"
                        step="0.1"
                        disabled={metric.status !== 'measured'}
                        value={metric.value === null ? '' : String(metric.value)}
                        onChange={(e) => {
                          const raw = e.target.value;
                          const num = raw === '' ? null : Number(raw);
                          setDraftRow((prev) => ({
                            ...prev,
                            [ind.key]: {
                              ...prev[ind.key],
                              value: num !== null && Number.isFinite(num) ? num : null,
                              status: num !== null && Number.isFinite(num) ? 'measured' : prev[ind.key].status,
                            },
                          }));
                        }}
                        placeholder={
                          metric.status === 'measured' ? `Sayısal değer (${ind.defaultUnit})` : '—'
                        }
                        className="rounded-lg border border-slate-200 px-3 py-2 text-slate-900 tabular-nums disabled:bg-slate-50 disabled:text-slate-400"
                      />

                      <input
                        type="text"
                        value={metric.unitLabel || ind.defaultUnit}
                        onChange={(e) =>
                          setDraftRow((prev) => ({
                            ...prev,
                            [ind.key]: { ...prev[ind.key], unitLabel: e.target.value },
                          }))
                        }
                        placeholder="Birim (Örn: %, Puan, Kitap)"
                        className="rounded-lg border border-slate-200 px-3 py-2 text-slate-700"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleSaveYearRow}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                <Save size={14} /> {editYear} Göstergelerini Kaydet
              </button>
            </div>
          </div>
        </ModalBackdrop>
      )}
    </div>
  );
};
