import React, { useMemo, useState } from 'react';
import {
  Building2,
  FileText,
  Landmark,
  Layers,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from 'lucide-react';
import {
  OKDS_WORKFLOW_STAGES,
  OkdsSchoolEvaluationDoc,
  OkdsStrategyActionItem,
  OkdsStrategyTier,
  OkdsThreeTierStrategyOutput,
} from '../../../data/arifOkdsCriteria';
import {
  buildOkds15SectionReportData,
  generateThreeTierStrategyOutputs,
} from '../../../utils/arifOkdsService';
import {
  exportOkds15SectionReportExcel,
  exportOkds15SectionReportPdf,
} from '../../../utils/arifOkdsReportExport';
import { SchoolRealMetrics } from '../../../services/regionalAnalyticsService';
import { ExcelExportButton, PdfExportButton } from '../../ui/ActionExportButton';

interface OkdsStrategyAndReportTabProps {
  evaluation: OkdsSchoolEvaluationDoc;
  authorityOrgTitle: string;
  schoolMetrics: SchoolRealMetrics | null;
  previousEvaluation: OkdsSchoolEvaluationDoc | null;
  districtEvaluations: OkdsSchoolEvaluationDoc[];
  isSaving: boolean;
  onUpdateEvaluationMeta: (updater: (prev: OkdsSchoolEvaluationDoc) => OkdsSchoolEvaluationDoc) => void;
  onSaveEvaluation: () => Promise<void> | void;
  onToast?: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const TIER_META: Record<
  OkdsStrategyTier,
  {
    key: keyof Omit<OkdsThreeTierStrategyOutput, 'generatedAt'>;
    label: string;
    subtitle: string;
    emptyText: string;
  }
> = {
  school_development: {
    key: 'schoolDevelopmentProposals',
    label: '1. Okul Gelişim Önerisi',
    subtitle: 'Okulun kendi kaynak ve kurullarıyla yürüteceği öncelikli gelişim eylemleri.',
    emptyText: 'Okul düzeyinde açık gelişim önerisi henüz oluşturulmadı.',
  },
  district_support: {
    key: 'districtSupportProposals',
    label: '2. İlçe Destek Önerisi',
    subtitle: 'Birden fazla okulda ortak tespit edilen ihtiyaçlar ve ilçe düzeyinde destek eylemleri.',
    emptyText: 'İlçe düzeyinde ortak destek önerisi henüz tespit edilmedi.',
  },
  provincial_support: {
    key: 'provincialSupportRequests',
    label: '3. İl Desteği Talebi',
    subtitle: 'İlçe kapasitesini aşan yapısal güçlükler, B7/D4 acil olayları ve il yatırım talepleri.',
    emptyText: 'İlçe kapasitesini aşan İl Desteği Talebi tespit edilmedi.',
  },
};

export const OkdsStrategyAndReportTab: React.FC<OkdsStrategyAndReportTabProps> = ({
  evaluation,
  authorityOrgTitle,
  schoolMetrics,
  previousEvaluation,
  districtEvaluations,
  isSaving,
  onUpdateEvaluationMeta,
  onSaveEvaluation,
  onToast,
}) => {
  const [activeTier, setActiveTier] = useState<OkdsStrategyTier>('school_development');
  const [subMode, setSubMode] = useState<'strategy' | 'report15'>('strategy');

  const strategyOutput = useMemo<OkdsThreeTierStrategyOutput>(
    () =>
      evaluation.strategyOutputs ||
      generateThreeTierStrategyOutputs({
        evaluation,
        districtEvaluations,
        schoolMetrics,
      }),
    [evaluation, districtEvaluations, schoolMetrics]
  );

  const reportData = useMemo(
    () =>
      buildOkds15SectionReportData({
        evaluation: { ...evaluation, strategyOutputs: strategyOutput },
        authorityOrgTitle,
        schoolMetrics,
        previousEvaluation,
        districtEvaluations,
      }),
    [evaluation, strategyOutput, authorityOrgTitle, schoolMetrics, previousEvaluation, districtEvaluations]
  );

  const handleRegenerateStrategy = () => {
    const fresh = generateThreeTierStrategyOutputs({
      evaluation,
      districtEvaluations,
      schoolMetrics,
    });
    onUpdateEvaluationMeta((prev) => ({
      ...prev,
      strategyOutputs: fresh,
    }));
    onToast?.('3 kademeli strateji çıktısı güncel değerlendirme ve ilçe verilerinden yeniden üretildi.', 'success');
  };

  const updateTierItems = (
    tier: OkdsStrategyTier,
    updater: (items: OkdsStrategyActionItem[]) => OkdsStrategyActionItem[]
  ) => {
    const fieldKey = TIER_META[tier].key;
    onUpdateEvaluationMeta((prev) => {
      const current = prev.strategyOutputs || strategyOutput;
      return {
        ...prev,
        strategyOutputs: {
          ...current,
          [fieldKey]: updater(current[fieldKey] || []),
        },
      };
    });
  };

  const handleAddManualAction = (tier: OkdsStrategyTier) => {
    const todayPlus3m = new Date();
    todayPlus3m.setMonth(todayPlus3m.getMonth() + 3);
    const newItem: OkdsStrategyActionItem = {
      id: `strat_manual_${tier}_${Date.now()}`,
      tier,
      title: 'Yeni Strateji / Destek Eylemi',
      criterionCodes: [],
      affectedSchoolNames: [evaluation.schoolName],
      priority: 'orta',
      problem: '',
      evidence: '',
      expectedOutcome: '',
      resourceNeed: '',
      responsible:
        tier === 'school_development'
          ? 'Okul Müdürlüğü'
          : tier === 'district_support'
          ? `${evaluation.districtName} İlçe MEM`
          : 'İl Milli Eğitim Müdürlüğü',
      monitoringDate: todayPlus3m.toISOString().slice(0, 10),
      autoGenerated: false,
    };
    updateTierItems(tier, (items) => [newItem, ...items]);
  };

  const handleExportPdf = async () => {
    try {
      const fileName = await exportOkds15SectionReportPdf(reportData);
      onToast?.(`15 bölümlü resmi A4 PDF raporu indirildi (${fileName}).`, 'success');
    } catch (err) {
      console.error(err);
      onToast?.('15 bölümlü PDF raporu oluşturulurken hata oluştu.', 'error');
    }
  };

  const handleExportExcel = async () => {
    try {
      const fileName = await exportOkds15SectionReportExcel(reportData);
      onToast?.(`15 bölümlü çok sekmeli Excel raporu indirildi (${fileName}).`, 'success');
    } catch (err) {
      console.error(err);
      onToast?.('15 bölümlü Excel raporu oluşturulurken hata oluştu.', 'error');
    }
  };

  const activeTierItems = strategyOutput[TIER_META[activeTier].key] || [];

  return (
    <div className="space-y-5">
      {/* Top Action & Mode Switch Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 md:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => setSubMode('strategy')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              subMode === 'strategy'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers size={14} /> 3 Kademeli Otomatik Strateji (
            {strategyOutput.schoolDevelopmentProposals.length +
              strategyOutput.districtSupportProposals.length +
              strategyOutput.provincialSupportRequests.length}
            )
          </button>
          <button
            type="button"
            onClick={() => setSubMode('report15')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              subMode === 'report15'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText size={14} /> 15 Bölümlü Resmi Rapor Önizleme
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRegenerateStrategy}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw size={14} /> Stratejiyi Yeniden Üret
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={onSaveEvaluation}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Save size={14} /> {isSaving ? 'Kaydediliyor...' : 'Kaydet'}
          </button>
          <ExcelExportButton
            onClick={handleExportExcel}
            label="15 Bölümlü Excel İndir"
            title="15 bölümlü ARİF-OKDS raporunu çok sekmeli Excel (.xlsx) olarak indir"
          />
          <PdfExportButton
            onClick={handleExportPdf}
            label="15 Bölümlü A4 PDF İndir"
            title="15 bölümlü ARİF-OKDS resmi sonuç raporunu A4 PDF olarak indir"
          />
        </div>
      </div>

      {/* MODE A: 3-TIER AUTOMATIC STRATEGY WORKSPACE */}
      {subMode === 'strategy' && (
        <div className="space-y-4">
          {/* 3-Tier Summary Strip */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {(
              ['school_development', 'district_support', 'provincial_support'] as OkdsStrategyTier[]
            ).map((tierKey) => {
              const meta = TIER_META[tierKey];
              const count = (strategyOutput[meta.key] || []).length;
              const active = activeTier === tierKey;
              return (
                <button
                  key={tierKey}
                  type="button"
                  onClick={() => setActiveTier(tierKey)}
                  className={`text-left rounded-xl border p-4 transition-colors cursor-pointer space-y-1 ${
                    active
                      ? 'border-blue-600 bg-blue-50/40'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 inline-flex items-center gap-1.5">
                      {tierKey === 'school_development' ? (
                        <Building2 size={14} className="text-blue-600" />
                      ) : tierKey === 'district_support' ? (
                        <Layers size={14} className="text-amber-600" />
                      ) : (
                        <Landmark size={14} className="text-rose-600" />
                      )}
                      {meta.label}
                    </span>
                    <span className="text-sm font-bold text-slate-900 tabular-nums">{count}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-snug">{meta.subtitle}</p>
                </button>
              );
            })}
          </div>

          {/* Active Tier Action Editor */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {TIER_META[activeTier].label} ({activeTierItems.length})
                </h3>
                <p className="text-xs text-slate-500">{TIER_META[activeTier].subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => handleAddManualAction(activeTier)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-xs font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer"
              >
                <Plus size={13} /> Eylem Ekle
              </button>
            </div>

            {activeTierItems.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
                {TIER_META[activeTier].emptyText}
              </div>
            ) : (
              <div className="space-y-4">
                {activeTierItems.map((item, idx) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 p-4 space-y-3 bg-slate-50/40"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex-1 min-w-[220px]">
                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) =>
                            updateTierItems(activeTier, (list) =>
                              list.map((x) =>
                                x.id === item.id ? { ...x, title: e.target.value } : x
                              )
                            )
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-900 outline-none focus:border-blue-500"
                        />
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-slate-500">
                        <span>
                          #{idx + 1} · {item.autoGenerated ? 'Otomatik üretildi' : 'Manuel eklendi'}
                        </span>
                        {item.affectedSchoolNames.length > 1 && (
                          <span className="font-bold text-amber-800">
                            {item.affectedSchoolNames.length} okulda ortak ihtiyaç
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            updateTierItems(activeTier, (list) =>
                              list.filter((x) => x.id !== item.id)
                            )
                          }
                          className="text-rose-600 hover:text-rose-800 cursor-pointer"
                          title="Eylemi kaldır"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          Sorun
                        </label>
                        <textarea
                          rows={2}
                          value={item.problem}
                          onChange={(e) =>
                            updateTierItems(activeTier, (list) =>
                              list.map((x) =>
                                x.id === item.id ? { ...x, problem: e.target.value } : x
                              )
                            )
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          Kanıt
                        </label>
                        <textarea
                          rows={2}
                          value={item.evidence}
                          onChange={(e) =>
                            updateTierItems(activeTier, (list) =>
                              list.map((x) =>
                                x.id === item.id ? { ...x, evidence: e.target.value } : x
                              )
                            )
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          Beklenen Sonuç
                        </label>
                        <textarea
                          rows={2}
                          value={item.expectedOutcome}
                          onChange={(e) =>
                            updateTierItems(activeTier, (list) =>
                              list.map((x) =>
                                x.id === item.id ? { ...x, expectedOutcome: e.target.value } : x
                              )
                            )
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          Kaynak İhtiyacı
                        </label>
                        <input
                          type="text"
                          value={item.resourceNeed}
                          onChange={(e) =>
                            updateTierItems(activeTier, (list) =>
                              list.map((x) =>
                                x.id === item.id ? { ...x, resourceNeed: e.target.value } : x
                              )
                            )
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          Sorumlu
                        </label>
                        <input
                          type="text"
                          value={item.responsible}
                          onChange={(e) =>
                            updateTierItems(activeTier, (list) =>
                              list.map((x) =>
                                x.id === item.id ? { ...x, responsible: e.target.value } : x
                              )
                            )
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          İzleme Tarihi
                        </label>
                        <input
                          type="date"
                          value={item.monitoringDate}
                          onChange={(e) =>
                            updateTierItems(activeTier, (list) =>
                              list.map((x) =>
                                x.id === item.id ? { ...x, monitoringDate: e.target.value } : x
                              )
                            )
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs tabular-nums outline-none focus:border-blue-500"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODE B: 15-SECTION OFFICIAL REPORT PREVIEW */}
      {subMode === 'report15' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 md:p-8 space-y-6 text-xs">
          {/* Official Header */}
          <div className="border-b border-slate-200 pb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold text-blue-700">
                ARİF-OKDS / İLÇE OKUL KURUMSAL DEĞERLENDİRME RAPORU
              </div>
              <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                {reportData.section1Profile.schoolName} — 15 Bölümlü Resmi Sonuç Dosyası
              </h2>
              <div className="text-slate-500 mt-1">
                {reportData.section1Profile.districtName} · {reportData.section2Period.academicYear} ·{' '}
                {reportData.section2Period.criteriaVersionLabel} ·{' '}
                {reportData.section2Period.workflowStageLabel}
              </div>
            </div>
            <div className="text-right tabular-nums text-slate-600">
              <div>Karar Tarihi: {reportData.section3Commission.decisionDate}</div>
              <div>Doğrulama: {reportData.section2Period.completedStepsCount} / 10 Adım</div>
            </div>
          </div>

          {/* 1, 2, 3 */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <section className="space-y-1.5 border border-slate-200 rounded-lg p-3.5">
              <h3 className="font-bold text-slate-900">1. Okul Kimlik / Profili</h3>
              <div>Okul: <strong>{reportData.section1Profile.schoolName}</strong></div>
              <div>Tür / Kademe: {reportData.section1Profile.schoolLevelLabel}</div>
              <div>Müdür: {reportData.section1Profile.principalName}</div>
              <div className="tabular-nums">
                Nüfus:{' '}
                {reportData.section1Profile.studentCount !== null
                  ? `${reportData.section1Profile.studentCount} öğrenci · ${reportData.section1Profile.teacherCount} öğretmen · ${reportData.section1Profile.classCount} şube`
                  : 'Ölçülmedi'}
              </div>
              <div>Veri Doluluğu: {reportData.section1Profile.dataCompletenessRate !== null ? `%${reportData.section1Profile.dataCompletenessRate}` : 'Ölçülmedi'}</div>
            </section>

            <section className="space-y-1.5 border border-slate-200 rounded-lg p-3.5">
              <h3 className="font-bold text-slate-900">2. Değerlendirme Dönemi</h3>
              <div>Dönem: <strong>{reportData.section2Period.academicYear}</strong></div>
              <div>Aşama: <strong className="text-blue-700">{reportData.section2Period.workflowStageLabel}</strong></div>
              <div>Kriter Sürümü: {reportData.section2Period.criteriaVersionLabel}</div>
              <div className="tabular-nums">10 Adımlı Akış: {reportData.section2Period.completedStepsCount} / 10</div>
            </section>

            <section className="space-y-1.5 border border-slate-200 rounded-lg p-3.5">
              <h3 className="font-bold text-slate-900">3. Komisyon ve Karar Tarihi</h3>
              <div>Makam: {reportData.section3Commission.authorityOrgTitle}</div>
              <div>Komisyon: {reportData.section3Commission.commissionMembers}</div>
              <div className="tabular-nums">Karar Tarihi: {reportData.section3Commission.decisionDate}</div>
              <div>Son İşlem: {reportData.section3Commission.finalizedBy}</div>
            </section>
          </div>

          {/* 4. Area Scores + Separate 60 Difficulty Profile */}
          <section className="space-y-2">
            <h3 className="text-sm font-bold text-slate-900">
              4. A / B / C / D Alan Puanları ve Ayrı 60 Puanlık Güçlük Profili
            </h3>
            <p className="text-slate-600">{reportData.section4AreaScores.nonRankingNotice}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 tabular-nums">
              {reportData.section4AreaScores.areas.map((a) => (
                <div
                  key={a.key}
                  className={`rounded-lg border p-3 ${
                    a.isSupportProfile
                      ? 'border-rose-200 bg-rose-50/50 text-rose-950'
                      : 'border-slate-200 bg-slate-50/50 text-slate-900'
                  }`}
                >
                  <div className="text-[11px] font-bold">{a.key} Alanı</div>
                  <div className="text-base font-bold mt-1">
                    {a.score} / {a.max}
                  </div>
                  <div className="text-[11px] opacity-80">
                    %{a.percent} · {a.isSupportProfile ? 'Ayrı 60p (Eklenmez)' : 'Kurumsal'}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 5. Criteria Details */}
          <section className="space-y-2">
            <h3 className="text-sm font-bold text-slate-900">
              5. Kriter Bazlı Değerlendirme ve Kanıtlar (22 Kurumsal Kriter)
            </h3>
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="py-2 px-3">Kod</th>
                    <th className="py-2 px-3">Kriter</th>
                    <th className="py-2 px-3 text-right">Düzey / Puan</th>
                    <th className="py-2 px-3">Kanıt &amp; Karar</th>
                    <th className="py-2 px-3">Gerekçe</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {reportData.section5CriteriaDetails.map((c) => (
                    <tr key={c.code}>
                      <td className="py-2 px-3 font-bold text-slate-900">{c.code}</td>
                      <td className="py-2 px-3 font-medium text-slate-800">{c.title}</td>
                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        {c.level !== null ? `${c.level}/4 · ${c.score}/${c.maxPoints}p` : 'Seçilmedi'}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        {c.evidenceStatusLabel} ({c.evidenceDocTitles.length} belge) · {c.decisionLabel}
                      </td>
                      <td className="py-2 px-3 text-slate-600">
                        {c.commissionRationale || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 6 & 7 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="space-y-2 border border-rose-200 bg-rose-50/30 rounded-lg p-4">
              <h3 className="text-sm font-bold text-rose-950">
                6. Okulun Güçlük Koşulları (Ayrı 60 Puanlık Profil: {reportData.section6DifficultyProfile.total}/
                {reportData.section6DifficultyProfile.max})
              </h3>
              <p className="text-[11px] text-rose-900">{reportData.section6DifficultyProfile.separationRuleNote}</p>
              <div className="space-y-1.5 tabular-nums">
                {reportData.section6DifficultyProfile.items.map((item) => (
                  <div key={item.code} className="flex justify-between gap-2 border-b border-rose-200/60 pb-1">
                    <span className="font-semibold text-rose-950">
                      {item.code} · {item.title}
                    </span>
                    <span className="font-bold text-rose-800 whitespace-nowrap">
                      {item.level !== null ? `${item.level}/4 (${item.score}/${item.maxPoints}p)` : 'Seçilmedi'}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-2 border border-slate-200 rounded-lg p-4">
              <h3 className="text-sm font-bold text-slate-900">7. Önceki Yıllarla Karşılaştırma</h3>
              {reportData.section7YearComparison.sameVersionWarning && (
                <div className="text-amber-800 bg-amber-50 border border-amber-200 rounded p-2">
                  {reportData.section7YearComparison.sameVersionWarning}
                </div>
              )}
              <div className="tabular-nums space-y-1">
                <div>
                  Kurumsal Toplam (400):{' '}
                  <strong>
                    {reportData.section7YearComparison.previousCoreTotal ?? 'Veri Yok'} →{' '}
                    {reportData.section7YearComparison.currentCoreTotal}
                  </strong>
                  {reportData.section7YearComparison.coreDelta !== null && (
                    <span>
                      {' '}
                      ({reportData.section7YearComparison.coreDelta >= 0 ? '+' : ''}
                      {reportData.section7YearComparison.coreDelta})
                    </span>
                  )}
                </div>
                <div>
                  Güçlük Profili (Ayrı 60):{' '}
                  <strong>
                    {reportData.section7YearComparison.previousSupportTotal ?? 'Veri Yok'} →{' '}
                    {reportData.section7YearComparison.currentSupportTotal}
                  </strong>
                </div>
              </div>
              <div className="text-[11px] text-slate-600 pt-1">
                {reportData.section7YearComparison.criterionDeltas.filter((d) => d.delta !== null).length > 0
                  ? `${
                      reportData.section7YearComparison.criterionDeltas.filter((d) => d.delta !== null)
                        .length
                    } kriterde yıllık karşılaştırma mevcut (${
                      reportData.section7YearComparison.criterionDeltas.filter((d) => d.largeDeviation)
                        .length
                    } büyük sapma).`
                  : 'Önceki yıl kaydı bulunmadığından bu dönem temel yıl olarak alınmıştır.'}
              </div>
            </section>
          </div>

          {/* 8, 9, 10 */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <section className="space-y-1.5 border border-slate-200 rounded-lg p-3.5">
              <h3 className="font-bold text-emerald-900">
                8. Güçlü Kurumsal Uygulamalar ({reportData.section8StrongPractices.length})
              </h3>
              {reportData.section8StrongPractices.length === 0 ? (
                <p className="text-slate-500">Henüz Düzey 3–4 kriteri yok.</p>
              ) : (
                reportData.section8StrongPractices.slice(0, 6).map((s) => (
                  <div key={s.code} className="border-b border-slate-100 pb-1">
                    <strong>{s.code}</strong> ({s.level}/4): {s.title}
                  </div>
                ))
              )}
            </section>

            <section className="space-y-1.5 border border-slate-200 rounded-lg p-3.5">
              <h3 className="font-bold text-amber-900">
                9. Gelişime Açık Alanlar ({reportData.section9DevelopmentAreas.length})
              </h3>
              {reportData.section9DevelopmentAreas.length === 0 ? (
                <p className="text-slate-500">Gelişime açık alan tespit edilmedi.</p>
              ) : (
                reportData.section9DevelopmentAreas.slice(0, 6).map((d) => (
                  <div key={d.code} className="border-b border-slate-100 pb-1">
                    <strong>{d.code}</strong> ({d.level ?? '—'}/4): {d.issueSummary}
                  </div>
                ))
              )}
            </section>

            <section className="space-y-1.5 border border-slate-200 rounded-lg p-3.5">
              <h3 className="font-bold text-rose-900">
                10. Öncelikli Destek İhtiyaçları ({reportData.section10PrioritySupports.length})
              </h3>
              {reportData.section10PrioritySupports.length === 0 ? (
                <p className="text-slate-500">Öncelikli destek kaydı yok.</p>
              ) : (
                reportData.section10PrioritySupports.slice(0, 6).map((p, idx) => (
                  <div key={`${p.code}_${idx}`} className="border-b border-slate-100 pb-1">
                    <strong>{p.code}</strong>: {p.title}
                  </div>
                ))
              )}
            </section>
          </div>

          {/* 11, 12, 13 */}
          <div className="space-y-4">
            <section className="space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900">
                11. Önerilen Stratejik Hedefler ({reportData.section11StrategicTargets.length}) &amp; 12.
                Eylem Planları ve İzleme Göstergeleri ({reportData.section12ActionPlans.length})
              </h3>
              <p className="text-slate-500">
                Yukarıdaki &quot;3 Kademeli Otomatik Strateji&quot; görünümünden tüm hedefleri ve 6
                zorunlu eylem sütununu düzenleyebilirsiniz; yapılan güncellemeler PDF ve Excel
                çıktılarına anlık yansır.
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-sm font-bold text-rose-900">
                13. İl Desteği Gerektiren Konular ({reportData.section13ProvincialSupportRequests.length})
              </h3>
              {reportData.section13ProvincialSupportRequests.length === 0 ? (
                <p className="text-slate-500">İlçe kapasitesini aşan İl Desteği Talebi bulunmuyor.</p>
              ) : (
                <div className="space-y-2">
                  {reportData.section13ProvincialSupportRequests.map((req) => (
                    <div key={req.id} className="rounded-lg border border-rose-200 bg-rose-50/40 p-3">
                      <div className="font-bold text-rose-950">{req.title}</div>
                      <div className="text-rose-900 mt-0.5">
                        <strong>Sorun:</strong> {req.problem} · <strong>Kaynak:</strong>{' '}
                        {req.resourceNeed} · <strong>İzleme:</strong> {req.monitoringDate}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* 14. Commission Reasoned Decision (editable) */}
          <section className="space-y-2 border-t border-slate-200 pt-4">
            <h3 className="text-sm font-bold text-slate-900">14. Komisyon Gerekçeli Kararı</h3>
            <textarea
              rows={3}
              value={evaluation.commissionReasonedDecision || ''}
              onChange={(e) =>
                onUpdateEvaluationMeta((prev) => ({
                  ...prev,
                  commissionReasonedDecision: e.target.value,
                }))
              }
              placeholder={reportData.section14ReasonedDecision.decisionText}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-500"
            />
            <div className="text-[11px] text-slate-500">
              7 Zorunlu Kontrol: {reportData.section14ReasonedDecision.controlSummary}
            </div>
          </section>

          {/* 15. Provincial Verification Transfer Dossier */}
          <section className="space-y-2 border-t border-slate-200 pt-4">
            <h3 className="text-sm font-bold text-slate-900">
              15. İl Komisyonuna Aktarılacak Doğrulama Dosyası
            </h3>
            <div className="flex flex-wrap items-center gap-3 text-slate-600 tabular-nums">
              <span>
                Kriter Sürümü: <strong>{reportData.section15ProvincialTransferDossier.criteriaVersionLabel}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                İncelenen Kanıt:{' '}
                <strong>
                  {reportData.section15ProvincialTransferDossier.reviewedCriteriaCount}/
                  {reportData.section15ProvincialTransferDossier.totalCriteriaCount} kriter (
                  {reportData.section15ProvincialTransferDossier.totalEvidenceDocsCount} belge)
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                İş Akışı Kaydı: <strong>{reportData.section15ProvincialTransferDossier.workflowHistory.length}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Kriter Revizyon Kaydı: <strong>{reportData.section15ProvincialTransferDossier.criterionRevisionCount}</strong>
              </span>
            </div>
            {reportData.section15ProvincialTransferDossier.workflowHistory.length > 0 && (
              <div className="space-y-1 pt-1">
                {[...reportData.section15ProvincialTransferDossier.workflowHistory]
                  .reverse()
                  .slice(0, 6)
                  .map((h) => (
                    <div
                      key={h.id}
                      className="rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-1.5 flex flex-wrap justify-between gap-2 tabular-nums"
                    >
                      <span>
                        <strong>Adım {h.stepNumber}:</strong>{' '}
                        {OKDS_WORKFLOW_STAGES[h.toStage]?.label || h.toStage} · {h.actorName} (
                        {h.actorRoleLabel})
                      </span>
                      <span className="text-slate-500">
                        {h.timestamp.slice(0, 16).replace('T', ' ')} · {h.coreTotalSnapshot}/400 ·{' '}
                        {h.supportTotalSnapshot}/60
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
