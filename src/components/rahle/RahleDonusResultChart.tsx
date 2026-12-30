import React, { useMemo, useState } from 'react';
import { BarChart3, AlertTriangle, Award, CheckCircle2 } from 'lucide-react';
import { RahleStudentProfile } from '../../types/rahle';
import {
  buildDonusResultStats,
  evaluateDonusDurationRule,
  QUALITY_RATING_LIST
} from '../../utils/rahleAnalytics';

interface RahleDonusResultChartProps {
  profile: RahleStudentProfile;
  isStudent?: boolean;
  compact?: boolean;
  title?: string;
}

export const RahleDonusResultChart: React.FC<RahleDonusResultChartProps> = ({
  profile,
  isStudent = false,
  compact = false,
  title
}) => {
  const turnStats = useMemo(() => buildDonusResultStats(profile), [profile]);
  const evaluatedTurns = useMemo(
    () => turnStats.filter((t) => t.totalEvaluated > 0),
    [turnStats]
  );

  const defaultTurn = useMemo(() => {
    if (evaluatedTurns.length > 0) {
      return evaluatedTurns[evaluatedTurns.length - 1].donusNo;
    }
    return profile.kacinciDonuste || 1;
  }, [evaluatedTurns, profile.kacinciDonuste]);

  const [selectedTurnNo, setSelectedTurnNo] = useState<number | 'all'>(defaultTurn);

  // Keep selectedTurnNo valid when switching students
  const activeTurnData = useMemo(() => {
    if (selectedTurnNo === 'all') {
      const totals = evaluatedTurns.reduce(
        (acc, t) => ({
          zayifCount: acc.zayifCount + t.zayifCount,
          ortaCount: acc.ortaCount + t.ortaCount,
          iyiCount: acc.iyiCount + t.iyiCount,
          pekiyiCount: acc.pekiyiCount + t.pekiyiCount,
          totalEvaluated: acc.totalEvaluated + t.totalEvaluated,
          totalMistakes: acc.totalMistakes + t.totalMistakes,
          qualityWeighted: acc.qualityWeighted + t.avgQuality * t.totalEvaluated,
          riskySet: new Set([...acc.riskySet, ...t.riskyCuzNumbers])
        }),
        {
          zayifCount: 0,
          ortaCount: 0,
          iyiCount: 0,
          pekiyiCount: 0,
          totalEvaluated: 0,
          totalMistakes: 0,
          qualityWeighted: 0,
          riskySet: new Set<number>()
        }
      );

      return {
        donusNo: 0,
        label: 'Tüm Dönüşler Toplamı',
        zayifCount: totals.zayifCount,
        ortaCount: totals.ortaCount,
        iyiCount: totals.iyiCount,
        pekiyiCount: totals.pekiyiCount,
        totalEvaluated: totals.totalEvaluated,
        avgQuality:
          totals.totalEvaluated > 0
            ? Math.round((totals.qualityWeighted / totals.totalEvaluated) * 100) / 100
            : 0,
        totalMistakes: totals.totalMistakes,
        riskyCuzNumbers: Array.from(totals.riskySet).sort((a, b) => a - b),
        totalDays: 0,
        pagesPerTurn: profile.kacSayfaylaGidiyor || 1,
        status: 'devam_ediyor' as const
      };
    }

    const found =
      evaluatedTurns.find((t) => t.donusNo === selectedTurnNo) ||
      evaluatedTurns[evaluatedTurns.length - 1];

    if (!found) return null;

    return {
      ...found,
      label: `${found.donusNo}. Dönüş (${found.status === 'tamamlandi' ? 'Tamamlandı' : 'Devam Ediyor'})`
    };
  }, [evaluatedTurns, selectedTurnNo, profile.kacSayfaylaGidiyor]);

  const countsByPoint = activeTurnData
    ? {
        1: activeTurnData.zayifCount,
        2: activeTurnData.ortaCount,
        3: activeTurnData.iyiCount,
        4: activeTurnData.pekiyiCount
      }
    : { 1: 0, 2: 0, 3: 0, 4: 0 };

  const totalEval = activeTurnData?.totalEvaluated || 0;
  const durationRule =
    activeTurnData && activeTurnData.donusNo > 0 && activeTurnData.totalDays > 0
      ? evaluateDonusDurationRule(activeTurnData.totalDays, activeTurnData.pagesPerTurn)
      : null;

  return (
    <div className={`bg-white rounded-3xl border border-gray-200 shadow-xs ${compact ? 'p-4 sm:p-5' : 'p-5 sm:p-6'} space-y-4`}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wider flex items-center gap-1.5">
            <BarChart3 size={14} />
            <span>{title || (isStudent ? 'Dönüş & Hatim Değerlendirme Grafiğim' : 'Dönüş Sonuç Grafiği (1–4 Değerlendirme Dağılımı)')}</span>
          </span>
          <h3 className="text-base sm:text-lg font-black text-gray-900 mt-0.5">
            {activeTurnData ? activeTurnData.label : `${profile.kacinciDonuste || 1}. Dönüş Sonuç Özeti`}
          </h3>
        </div>

        {/* Turn Selector Pills */}
        {evaluatedTurns.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {evaluatedTurns.map((t) => {
              const isSelected = activeTurnData?.donusNo === t.donusNo && selectedTurnNo !== 'all';
              return (
                <button
                  key={t.donusNo}
                  type="button"
                  onClick={() => setSelectedTurnNo(t.donusNo)}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-black border transition-all cursor-pointer tabular-nums ${
                    isSelected
                      ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                      : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-amber-50 hover:text-amber-800'
                  }`}
                >
                  {t.donusNo}. Dönüş
                </button>
              );
            })}
            {evaluatedTurns.length > 1 && (
              <button
                type="button"
                onClick={() => setSelectedTurnNo('all')}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-black border transition-all cursor-pointer ${
                  selectedTurnNo === 'all'
                    ? 'bg-gray-900 text-white border-gray-900 shadow-xs'
                    : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                }`}
              >
                Tümü
              </button>
            )}
          </div>
        )}
      </div>

      {totalEval === 0 ? (
        <div className="rounded-2xl bg-gray-50 border border-dashed border-gray-200 p-6 text-center space-y-1">
          <p className="text-sm font-bold text-gray-700">
            Henüz 1–4 kalite değerlendirmesi yapılmış ders kaydı bulunmuyor.
          </p>
          <p className="text-xs text-gray-500">
            Günlük veya haftalık ders girişinde 1: Zayıf – 4: Pekiyi puanları işaretlendikçe dönüş sonuç grafiği otomatik oluşur.
          </p>
        </div>
      ) : (
        <>
          {/* Summary KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-2xl bg-amber-50/70 border border-amber-200 p-3">
              <div className="text-[10px] font-bold text-amber-800 uppercase">Ortalama Kalite</div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="text-xl font-black text-amber-900 tabular-nums">
                  {activeTurnData!.avgQuality.toFixed(2)}
                </span>
                <span className="text-xs font-bold text-amber-700">/ 4.00</span>
              </div>
            </div>

            <div className="rounded-2xl bg-gray-50 border border-gray-200 p-3">
              <div className="text-[10px] font-bold text-gray-500 uppercase">Değerlendirilen Ders</div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="text-xl font-black text-gray-900 tabular-nums">{totalEval}</span>
                <span className="text-xs font-semibold text-gray-500">ders</span>
              </div>
            </div>

            <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-3">
              <div className="text-[10px] font-bold text-emerald-700 uppercase">İyi & Pekiyi (3–4)</div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="text-xl font-black text-emerald-800 tabular-nums">
                  %{Math.round(((countsByPoint[3] + countsByPoint[4]) / totalEval) * 100)}
                </span>
                <span className="text-[11px] font-bold text-emerald-700 tabular-nums">
                  ({countsByPoint[3] + countsByPoint[4]} ders)
                </span>
              </div>
            </div>

            <div className="rounded-2xl bg-gray-50 border border-gray-200 p-3">
              <div className="text-[10px] font-bold text-gray-500 uppercase">
                {durationRule ? 'Dönüş Süresi' : isStudent ? 'Tekrar Fırsatı (1–2)' : 'Riskli Ders (1–2)'}
              </div>
              {durationRule ? (
                <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                  <span className="text-xl font-black text-gray-900 tabular-nums">
                    {activeTurnData!.totalDays}
                  </span>
                  <span className="text-xs font-semibold text-gray-500">gün</span>
                  <span className={`px-2 py-0.5 rounded-lg border text-[10px] font-black ${durationRule.badgeClass}`}>
                    {durationRule.shortLabel}
                  </span>
                </div>
              ) : (
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-xl font-black text-rose-700 tabular-nums">
                    {countsByPoint[1] + countsByPoint[2]}
                  </span>
                  <span className="text-xs font-semibold text-gray-500">ders</span>
                </div>
              )}
            </div>
          </div>

          {/* Stacked Proportion Bar */}
          <div className="space-y-1.5">
            <div className="w-full h-3.5 rounded-full bg-gray-100 overflow-hidden flex">
              {QUALITY_RATING_LIST.map((meta) => {
                const count = countsByPoint[meta.point];
                const pct = totalEval > 0 ? (count / totalEval) * 100 : 0;
                if (pct <= 0) return null;
                return (
                  <div
                    key={meta.point}
                    style={{ width: `${pct}%` }}
                    className={`${meta.barClass} h-full transition-all duration-500`}
                    title={`${meta.label}: ${count} ders (%${Math.round(pct)})`}
                  />
                );
              })}
            </div>
          </div>

          {/* 4-Level Detailed Distribution Bars */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {QUALITY_RATING_LIST.map((meta) => {
              const count = countsByPoint[meta.point];
              const pct = totalEval > 0 ? Math.round((count / totalEval) * 100) : 0;
              return (
                <div
                  key={meta.point}
                  className="rounded-2xl border border-gray-200 bg-gray-50/60 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`inline-flex items-center gap-1.5 text-xs font-black ${meta.textClass}`}>
                      <span className={`w-2.5 h-2.5 rounded-full ${meta.dotClass}`} />
                      {meta.label}
                    </span>
                    <span className="text-xs font-black text-gray-900 tabular-nums">
                      %{pct}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-gray-200/80 overflow-hidden">
                    <div
                      style={{ width: `${pct}%` }}
                      className={`h-full rounded-full ${meta.barClass} transition-all duration-500`}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-semibold text-gray-500 tabular-nums">
                    <span>{count} ders</span>
                    <span>
                      {meta.point <= 2
                        ? isStudent
                          ? 'Tekrar Önerisi'
                          : 'Riskli Cüz İşareti'
                        : 'Sağlam Ezber'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Risky Cüz Chips (Teacher) or Motivating Summary (Student) */}
          {!isStudent && activeTurnData && activeTurnData.riskyCuzNumbers.length > 0 && (
            <div className="rounded-2xl bg-rose-50/70 border border-rose-200 px-3.5 py-2.5 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-black text-rose-800">
                <AlertTriangle size={14} className="shrink-0" />
                Bu Dönüşte Riskli İşaretlenen Cüzler (1–2 Puan):
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {activeTurnData.riskyCuzNumbers.map((c) => (
                  <span
                    key={c}
                    className="px-2 py-0.5 rounded-lg bg-white border border-rose-300 text-rose-800 text-[11px] font-black tabular-nums"
                  >
                    {c}. Cüz
                  </span>
                ))}
              </div>
            </div>
          )}

          {isStudent && (
            <div className="rounded-2xl bg-amber-50/70 border border-amber-200 px-3.5 py-2.5 flex items-center gap-2 text-xs font-semibold text-amber-900">
              {activeTurnData!.avgQuality >= 3 ? (
                <>
                  <Award size={15} className="text-amber-600 shrink-0" />
                  <span>
                    Ders kaliten oldukça güçlü! İyi ve Pekiyi oranını koruyarak sonraki dönüşlere sağlam adımlarla geçebilirsin.
                  </span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={15} className="text-amber-600 shrink-0" />
                  <span>
                    Zorlandığın cüzleri kısa tekrarlarla pekiştirerek bir sonraki dönüşte çok daha akıcı okuyabilirsin.
                  </span>
                </>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
