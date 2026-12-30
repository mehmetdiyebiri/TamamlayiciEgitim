import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  History,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  OKDS_WORKFLOW_ROLE_LABELS,
  OKDS_WORKFLOW_STAGES,
  OkdsSchoolEvaluationDoc,
  OkdsWorkflowRole,
  OkdsWorkflowStage,
} from '../../../data/arifOkdsCriteria';
import {
  compute10StepVerificationProgress,
  getAllowedWorkflowTransitions,
  OkdsWorkflowTransitionOption,
  resolveWorkflowStage,
} from '../../../utils/arifOkdsService';
import { ModalBackdrop } from '../../ui/Modals';

interface OkdsWorkflowBarProps {
  evaluation: OkdsSchoolEvaluationDoc;
  isProvincial: boolean;
  isSaving: boolean;
  onExecuteTransition: (params: {
    targetStage: OkdsWorkflowStage;
    actorRole: OkdsWorkflowRole;
    rationale: string;
    appealOrRevisionNote?: string;
  }) => Promise<void> | void;
}

const PIPELINE_STAGES: OkdsWorkflowStage[] = [
  'school_draft',
  'school_approved',
  'district_review',
  'district_approved',
  'provincial_verified',
  'regional_audit',
];

export const OkdsWorkflowBar: React.FC<OkdsWorkflowBarProps> = ({
  evaluation,
  isProvincial,
  isSaving,
  onExecuteTransition,
}) => {
  const currentStage = resolveWorkflowStage(evaluation);
  const currentStageMeta = OKDS_WORKFLOW_STAGES[currentStage];
  const progress = useMemo(
    () => compute10StepVerificationProgress(evaluation),
    [evaluation]
  );
  const transitions = useMemo(
    () => getAllowedWorkflowTransitions(currentStage),
    [currentStage]
  );

  const [show10Steps, setShow10Steps] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [pendingOption, setPendingOption] = useState<OkdsWorkflowTransitionOption | null>(null);
  const [rationaleText, setRationaleText] = useState('');
  const [appealNoteText, setAppealNoteText] = useState('');
  const [selectedRole, setSelectedRole] = useState<OkdsWorkflowRole>(
    isProvincial ? 'il_komisyonu' : 'ilce_komisyonu'
  );

  const openTransitionDialog = (opt: OkdsWorkflowTransitionOption) => {
    setPendingOption(opt);
    setSelectedRole(opt.actorRole);
    setRationaleText('');
    setAppealNoteText('');
  };

  const handleConfirmTransition = async () => {
    if (!pendingOption) return;
    await onExecuteTransition({
      targetStage: pendingOption.targetStage,
      actorRole: selectedRole,
      rationale: rationaleText,
      appealOrRevisionNote: appealNoteText || undefined,
    });
    setPendingOption(null);
    setRationaleText('');
    setAppealNoteText('');
  };

  const workflowHistory = evaluation.workflowHistory || [];
  const currentOrder = currentStageMeta.order;
  const isRevisionRequested = currentStage === 'district_revision_requested';

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 md:p-5 space-y-4">
      {/* Header row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-bold text-slate-900 inline-flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-blue-600" />
              Resmi 10 Adımlı Doğrulama Akışı
            </span>
            <span aria-hidden="true">·</span>
            <span className={`font-bold ${currentStageMeta.textClass}`}>
              {currentStageMeta.label}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums font-semibold text-slate-700">
              {progress.completedCount} / 10 adım tamamlandı
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{workflowHistory.length} tarihçe kaydı</span>
          </div>
          <p className="text-xs text-slate-500">{currentStageMeta.description}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShow10Steps((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
          >
            <ClipboardList size={13} />
            10 Adım Kontrolü
            {show10Steps ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>

          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
          >
            <History size={13} />
            Değiştirilemez Tarihçe ({workflowHistory.length})
            {showHistory ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
        </div>
      </div>

      {/* 6-Stage Horizontal Pipeline Indicator */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {PIPELINE_STAGES.map((stageKey, idx) => {
          const meta = OKDS_WORKFLOW_STAGES[stageKey];
          const isCurrent = currentStage === stageKey;
          const isPassed = currentOrder > meta.order && !(isRevisionRequested && meta.order >= 4);
          return (
            <div
              key={stageKey}
              className={`rounded-lg border px-3 py-2 text-xs transition-colors ${
                isCurrent
                  ? 'border-blue-600 bg-blue-50/70 text-blue-950'
                  : isPassed
                  ? 'border-emerald-200 bg-emerald-50/40 text-emerald-950'
                  : 'border-slate-200 bg-slate-50/40 text-slate-500'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[11px] font-bold">
                <span className="tabular-nums">{idx + 1}. Aşama</span>
                {isPassed && <CheckCircle2 size={13} className="text-emerald-600 shrink-0" />}
              </div>
              <div className="font-semibold mt-0.5 truncate" title={meta.label}>
                {meta.shortLabel}
              </div>
              <div className="text-[10px] opacity-80 truncate">{meta.responsibleRoleLabel}</div>
            </div>
          );
        })}
      </div>

      {isRevisionRequested && (
        <div className="rounded-lg border border-amber-200 bg-amber-50/60 px-3.5 py-2.5 flex items-start gap-2 text-xs text-amber-950">
          <AlertTriangle size={15} className="text-amber-600 shrink-0 mt-0.5" />
          <div>
            <strong>Düzeltme / İtiraz Süreci Aktif:</strong> Dosya eksik kanıt veya yeniden
            değerlendirme için açılmıştır. Önceki komisyon kararları değiştirilemez tarihçede
            korunmaktadır.
          </div>
        </div>
      )}

      {/* Stage Transition Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
        <div className="text-[11px] text-slate-500">
          Her aşama geçişi tarih, komisyon/yetkili rolü, kilitli kriter sürümü, incelenen kanıt
          sayısı ve gerekçe ile kalıcı tarihçeye işlenir.
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {transitions.map((opt) => {
            const btnStyle =
              opt.tone === 'primary'
                ? 'bg-blue-600 text-white hover:bg-blue-700 border-blue-600'
                : opt.tone === 'indigo'
                ? 'bg-indigo-600 text-white hover:bg-indigo-700 border-indigo-600'
                : opt.tone === 'violet'
                ? 'bg-violet-700 text-white hover:bg-violet-800 border-violet-700'
                : opt.tone === 'amber'
                ? 'bg-amber-50 text-amber-900 hover:bg-amber-100 border-amber-300'
                : 'bg-white text-slate-800 hover:bg-slate-50 border-slate-300';

            return (
              <button
                key={opt.targetStage}
                type="button"
                disabled={isSaving}
                onClick={() => openTransitionDialog(opt)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap ${btnStyle}`}
              >
                {opt.isRevisionOrAppeal ? <RotateCcw size={13} /> : <ArrowRight size={13} />}
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Expandable 10-Step Official Verification Flow */}
      {show10Steps && (
        <div className="pt-3 border-t border-slate-200 space-y-2">
          <div className="text-xs font-bold text-slate-800">
            10 Adımlı Resmi Doğrulama Akışı (Okul → İlçe → İl → Bölge/Bakanlık)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {progress.steps.map((st) => (
              <div
                key={st.stepNumber}
                className={`rounded-lg border px-3 py-2 text-xs flex items-start justify-between gap-2 ${
                  st.state === 'completed'
                    ? 'border-emerald-200 bg-emerald-50/40'
                    : st.state === 'revision'
                    ? 'border-amber-300 bg-amber-50/60'
                    : st.state === 'active'
                    ? 'border-blue-300 bg-blue-50/50'
                    : 'border-slate-200 bg-slate-50/40'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="font-bold text-slate-900 tabular-nums">
                    {st.stepNumber}. {st.title}
                  </div>
                  <div className="text-[11px] text-slate-600">{st.summary}</div>
                  <div className="text-[11px] text-slate-500">{st.actorRoleLabel}</div>
                </div>
                <span
                  className={`text-[11px] font-bold shrink-0 ${
                    st.state === 'completed'
                      ? 'text-emerald-700'
                      : st.state === 'revision'
                      ? 'text-amber-800'
                      : st.state === 'active'
                      ? 'text-blue-700'
                      : 'text-slate-400'
                  }`}
                >
                  {st.state === 'completed'
                    ? 'Tamam'
                    : st.state === 'revision'
                    ? 'Düzeltme'
                    : st.state === 'active'
                    ? 'Aktif'
                    : 'Bekliyor'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Expandable Immutable Audit Trail */}
      {showHistory && (
        <div className="pt-3 border-t border-slate-200 space-y-2">
          <div className="text-xs font-bold text-slate-800">
            Değiştirilemez Aşama ve Doğrulama Tarihçesi
          </div>
          {workflowHistory.length === 0 ? (
            <p className="text-xs text-slate-500">Henüz kayıtlı aşama geçişi bulunmuyor.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3 font-semibold">Tarih</th>
                    <th className="py-2 px-2 font-semibold">Aşama Geçişi</th>
                    <th className="py-2 px-2 font-semibold">Yetkili &amp; Rol</th>
                    <th className="py-2 px-2 font-semibold">Sürüm &amp; Kanıt</th>
                    <th className="py-2 px-2 font-semibold text-right">Puan (400 / 60)</th>
                    <th className="py-2 pl-2 font-semibold">Gerekçe / İtiraz Notu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {[...workflowHistory].reverse().map((h) => (
                    <tr key={h.id}>
                      <td className="py-2 pr-3 text-slate-600 whitespace-nowrap">
                        {h.timestamp.slice(0, 16).replace('T', ' ')}
                      </td>
                      <td className="py-2 px-2 font-semibold text-slate-900">
                        Adım {h.stepNumber}: {OKDS_WORKFLOW_STAGES[h.fromStage]?.shortLabel} →{' '}
                        {OKDS_WORKFLOW_STAGES[h.toStage]?.shortLabel}
                      </td>
                      <td className="py-2 px-2 text-slate-700">
                        <div>{h.actorName}</div>
                        <div className="text-[11px] text-slate-500">{h.actorRoleLabel}</div>
                      </td>
                      <td className="py-2 px-2 text-slate-700">
                        <div>{h.criteriaVersionLabel}</div>
                        <div className="text-[11px] text-slate-500">
                          {h.reviewedCriteriaCount}/{h.totalCriteriaCount} kriter ·{' '}
                          {h.reviewedEvidenceDocCount} belge
                        </div>
                      </td>
                      <td className="py-2 px-2 text-right font-semibold text-slate-900 whitespace-nowrap">
                        {h.coreTotalSnapshot} / <span className="text-rose-700">{h.supportTotalSnapshot}</span>
                      </td>
                      <td className="py-2 pl-2 text-slate-700">
                        <div>{h.rationale}</div>
                        {h.appealOrRevisionNote && (
                          <div className="text-[11px] text-amber-800 mt-0.5">
                            İtiraz/Düzeltme: {h.appealOrRevisionNote}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Transition Confirmation Modal */}
      {pendingOption && (
        <ModalBackdrop onClose={() => setPendingOption(null)}>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">{pendingOption.label}</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {currentStageMeta.label} →{' '}
                  {OKDS_WORKFLOW_STAGES[pendingOption.targetStage].label} (Adım{' '}
                  {pendingOption.stepNumber})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingOption(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-slate-700 space-y-1">
                <div>
                  <strong>Kilitli Kriter Sürümü:</strong> {evaluation.criteriaVersionLabel}
                </div>
                <div className="tabular-nums">
                  <strong>Mevcut Puan Anlık Görüntüsü:</strong> {evaluation.totals.coreTotal}/
                  {evaluation.totals.coreMax} (400) · Güçlük Profili:{' '}
                  {evaluation.totals.supportTotal}/{evaluation.totals.supportMax} (Ayrı 60)
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  İşlemi Yapan Komisyon / Yetkili Rolü
                </label>
                <select
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value as OkdsWorkflowRole)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-blue-500"
                >
                  {(Object.keys(OKDS_WORKFLOW_ROLE_LABELS) as OkdsWorkflowRole[]).map((rk) => (
                    <option key={rk} value={rk}>
                      {OKDS_WORKFLOW_ROLE_LABELS[rk]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Resmi Aşama / Karar Gerekçesi {pendingOption.isRevisionOrAppeal ? '*' : ''}
                </label>
                <textarea
                  rows={3}
                  value={rationaleText}
                  onChange={(e) => setRationaleText(e.target.value)}
                  placeholder={
                    pendingOption.isRevisionOrAppeal
                      ? 'Hangi kriterlerde ek kanıt veya düzeltme istendiğini belirtiniz...'
                      : 'Komisyon karar gerekçesini veya doğrulama notunu yazınız...'
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-500"
                />
              </div>

              {pendingOption.isRevisionOrAppeal && (
                <div>
                  <label className="block font-bold text-amber-900 mb-1">
                    İtiraz / Düzeltme Takip Notu (Değiştirilemez Tarihçeye İşlenir)
                  </label>
                  <textarea
                    rows={2}
                    value={appealNoteText}
                    onChange={(e) => setAppealNoteText(e.target.value)}
                    placeholder="Örn: B5 kütüphane kayıtları ve C2 sergi tutanakları 5 iş günü içinde tamamlanacaktır."
                    className="w-full rounded-lg border border-amber-200 px-3 py-2 text-xs outline-none focus:border-amber-500"
                  />
                </div>
              )}
            </div>

            <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingOption(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleConfirmTransition}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                <CheckCircle2 size={14} /> Aşama Geçişini Kaydet
              </button>
            </div>
          </div>
        </ModalBackdrop>
      )}
    </div>
  );
};
