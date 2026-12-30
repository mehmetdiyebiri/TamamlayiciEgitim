import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  GraduationCap,
  Layers,
  Package,
  Plus,
  Search,
  Users,
} from 'lucide-react';
import { ZumreNeedsAnalysis } from '../../../types/okulGelisimPhase2';

interface ZumreNeedsTabProps {
  academicYear: string;
  analysis: ZumreNeedsAnalysis;
  isAdmin: boolean;
  onCreateStrategyFromNeed?: (preset: {
    title: string;
    sorunNedir: string;
    hangiGruplariEtkiliyor: string;
  }) => void;
}

export const ZumreNeedsTab: React.FC<ZumreNeedsTabProps> = ({
  academicYear,
  analysis,
  isAdmin,
  onCreateStrategyFromNeed,
}) => {
  const [branchSearch, setBranchSearch] = useState('');
  const [selectedBranch, setSelectedBranch] = useState<string>('all');

  const filteredBranches = useMemo(() => {
    const q = branchSearch.trim().toLocaleLowerCase('tr-TR');
    return analysis.branches.filter((b) => {
      if (selectedBranch !== 'all' && b.branchName !== selectedBranch) return false;
      if (!q) return true;
      const hay = [
        b.branchName,
        ...b.teachingNeeds,
        ...b.learningOutcomeGaps,
        ...b.materialAndTrainingNeeds,
        ...b.projectOpportunities,
      ]
        .join(' ')
        .toLocaleLowerCase('tr-TR');
      return hay.includes(q);
    });
  }, [analysis.branches, branchSearch, selectedBranch]);

  return (
    <div className="space-y-6">
      {/* Header & Summary Strip */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Zümre Gelişim Panosu &amp; Okul İhtiyaç Analizi ({academicYear})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Öğretmen ve zümre yıllık raporlarından otomatik derlenen ortak öğretim ihtiyaçları,
              kazanım eksiklikleri, materyal/hizmet içi eğitim talepleri ve disiplinler arası proje
              fırsatları
            </p>
          </div>
          <div className="text-xs text-slate-600 tabular-nums">
            <strong className="text-slate-900">{analysis.branchCount}</strong> branş/zümre ·{' '}
            <strong className="text-slate-900">{analysis.submittedOrApprovedReports}</strong> onaylı/gönderilen
            (toplam {analysis.totalReports} rapor)
          </div>
        </div>

        {/* 4 Thematic Summary Columns */}
        {analysis.totalReports === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center space-y-1.5">
            <Users size={26} className="mx-auto text-slate-400" />
            <div className="text-sm font-semibold text-slate-700">
              Henüz analiz edilecek öğretmen veya zümre raporu bulunmuyor
            </div>
            <p className="text-xs text-slate-500 max-w-lg mx-auto">
              &quot;Öğretmen / Zümre Raporları&quot; sekmesinden raporlar doldurulup gönderildikçe
              branş bazlı ihtiyaç haritası ve disiplinler arası proje fırsatları burada otomatik
              oluşur.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            {/* 1. Ortak Öğretim İhtiyaçları */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                <BookOpen size={15} className="text-blue-600 shrink-0" />
                Ortak Öğretim &amp; Telafi İhtiyaçları ({analysis.commonTeachingNeeds.length})
              </div>
              {analysis.commonTeachingNeeds.length === 0 ? (
                <p className="text-xs text-slate-500">Kayıtlı öğretim/telafi ihtiyacı bulunmuyor.</p>
              ) : (
                <ul className="space-y-2 max-h-52 overflow-y-auto pr-1 text-xs">
                  {analysis.commonTeachingNeeds.map((item, idx) => (
                    <li key={idx} className="bg-white rounded-lg border border-slate-200/80 p-2.5">
                      <span className="font-bold text-blue-800">{item.branch}: </span>
                      <span className="text-slate-700">{item.text}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* 2. Kazanım Eksiklikleri */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                <GraduationCap size={15} className="text-amber-600 shrink-0" />
                Kazanım Eksiklikleri &amp; Ölçme Analizi ({analysis.learningOutcomeGaps.length})
              </div>
              {analysis.learningOutcomeGaps.length === 0 ? (
                <p className="text-xs text-slate-500">Kayıtlı kazanım analizi bulunmuyor.</p>
              ) : (
                <ul className="space-y-2 max-h-52 overflow-y-auto pr-1 text-xs">
                  {analysis.learningOutcomeGaps.map((item, idx) => (
                    <li key={idx} className="bg-white rounded-lg border border-slate-200/80 p-2.5">
                      <span className="font-bold text-amber-800">{item.branch}: </span>
                      <span className="text-slate-700">{item.text}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* 3. Materyal & Hizmet İçi Eğitim İhtiyaçları */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                <Package size={15} className="text-indigo-600 shrink-0" />
                Materyal &amp; Hizmet İçi Eğitim İhtiyaçları (
                {analysis.materialAndTrainingNeeds.length})
              </div>
              {analysis.materialAndTrainingNeeds.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Materyal veya hizmet içi eğitim talebi belirtilmemiş.
                </p>
              ) : (
                <ul className="space-y-2 max-h-52 overflow-y-auto pr-1 text-xs">
                  {analysis.materialAndTrainingNeeds.map((item, idx) => (
                    <li key={idx} className="bg-white rounded-lg border border-slate-200/80 p-2.5">
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <span className="font-bold text-indigo-800">{item.branch}</span>
                        <span className="text-[10px] font-semibold text-slate-500">
                          {item.category === 'materyal'
                            ? 'Materyal / Donanım'
                            : item.category === 'hizmet_ici'
                            ? 'Hizmet İçi Eğitim'
                            : 'Öneri'}
                        </span>
                      </div>
                      <span className="text-slate-700">{item.text}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* 4. Disiplinler Arası Proje Fırsatları */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                <Layers size={15} className="text-teal-600 shrink-0" />
                Disiplinler Arası Proje Fırsatları ({analysis.interdisciplinaryOpportunities.length})
              </div>
              {analysis.interdisciplinaryOpportunities.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Birden fazla zümrenin ortak temada buluştuğu proje fırsatları raporlar arttıkça
                  otomatik eşleştirilir.
                </p>
              ) : (
                <div className="space-y-2 max-h-52 overflow-y-auto pr-1 text-xs">
                  {analysis.interdisciplinaryOpportunities.map((opp) => (
                    <div
                      key={opp.id}
                      className="bg-white rounded-lg border border-teal-200/80 p-2.5 space-y-1"
                    >
                      <div className="font-bold text-teal-900">{opp.theme}</div>
                      <div className="text-[11px] font-semibold text-teal-700">
                        Ortak Zümreler: {opp.branches.join(', ')}
                      </div>
                      {opp.evidenceExcerpts.map((ex, i) => (
                        <p key={i} className="text-[11px] text-slate-600 line-clamp-2">
                          {ex}
                        </p>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Per-Branch Detailed Breakdown */}
      {analysis.branches.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-slate-900">Branş / Zümre Bazlı İhtiyaç Tablosu</h3>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search
                  size={14}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={branchSearch}
                  onChange={(e) => setBranchSearch(e.target.value)}
                  placeholder="Branş veya ihtiyaç ara..."
                  className="rounded-lg border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs outline-none focus:border-blue-500"
                />
              </div>
              <select
                value={selectedBranch}
                onChange={(e) => setSelectedBranch(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
              >
                <option value="all">Tüm Branşlar</option>
                {analysis.branches.map((b) => (
                  <option key={b.branchName} value={b.branchName}>
                    {b.branchName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="divide-y divide-slate-200">
            {filteredBranches.map((branch) => (
              <div key={branch.branchName} className="p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">{branch.branchName}</h4>
                    <div className="text-[11px] text-slate-500">
                      {branch.reportCount} rapor · Katkı verenler: {branch.reporters.join(', ')}
                    </div>
                  </div>
                  {isAdmin && onCreateStrategyFromNeed && (
                    <button
                      type="button"
                      onClick={() =>
                        onCreateStrategyFromNeed({
                          title: `${branch.branchName} Zümre İhtiyaç Eylemi`,
                          sorunNedir:
                            branch.learningOutcomeGaps[0] ||
                            branch.materialAndTrainingNeeds[0] ||
                            branch.teachingNeeds[0] ||
                            '',
                          hangiGruplariEtkiliyor: `${branch.branchName} zümresi ve ilgili sınıflar`,
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-blue-700 hover:bg-blue-50 cursor-pointer whitespace-nowrap"
                    >
                      <Plus size={13} /> Stratejik Eylem Oluştur
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div className="rounded-lg border border-slate-200/80 bg-slate-50/40 p-3 space-y-1">
                    <div className="font-bold text-slate-800">Öğretim &amp; Destek</div>
                    {branch.teachingNeeds.length > 0 ? (
                      branch.teachingNeeds.map((t, i) => (
                        <p key={i} className="text-slate-600 line-clamp-3">
                          • {t}
                        </p>
                      ))
                    ) : (
                      <span className="text-slate-400">Belirtilmedi</span>
                    )}
                  </div>
                  <div className="rounded-lg border border-slate-200/80 bg-slate-50/40 p-3 space-y-1">
                    <div className="font-bold text-slate-800">Kazanım Eksiklikleri</div>
                    {branch.learningOutcomeGaps.length > 0 ? (
                      branch.learningOutcomeGaps.map((t, i) => (
                        <p key={i} className="text-slate-600 line-clamp-3">
                          • {t}
                        </p>
                      ))
                    ) : (
                      <span className="text-slate-400">Belirtilmedi</span>
                    )}
                  </div>
                  <div className="rounded-lg border border-slate-200/80 bg-slate-50/40 p-3 space-y-1">
                    <div className="font-bold text-slate-800">Materyal / Hizmet İçi</div>
                    {branch.materialAndTrainingNeeds.length > 0 ? (
                      branch.materialAndTrainingNeeds.map((t, i) => (
                        <p key={i} className="text-slate-600 line-clamp-3">
                          • {t}
                        </p>
                      ))
                    ) : (
                      <span className="text-slate-400">Belirtilmedi</span>
                    )}
                  </div>
                  <div className="rounded-lg border border-slate-200/80 bg-slate-50/40 p-3 space-y-1">
                    <div className="font-bold text-slate-800">Proje &amp; Etkinlik</div>
                    {branch.projectOpportunities.length > 0 ? (
                      branch.projectOpportunities.map((t, i) => (
                        <p key={i} className="text-slate-600 line-clamp-3">
                          • {t}
                        </p>
                      ))
                    ) : (
                      <span className="text-slate-400">Belirtilmedi</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
