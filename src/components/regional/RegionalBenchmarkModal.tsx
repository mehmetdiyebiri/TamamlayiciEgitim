import React, { useEffect, useState } from 'react';
import { RotateCcw, Save, SlidersHorizontal, X } from 'lucide-react';
import { ModalBackdrop } from '../ui/Modals';
import { InfoTooltip } from '../ui/InfoTooltip';
import {
  DEFAULT_REGIONAL_BENCHMARKS,
  RegionalBenchmarks,
  sanitizeRegionalBenchmarks,
} from '../../services/regionalAnalyticsService';

interface RegionalBenchmarkModalProps {
  open: boolean;
  orgTitle: string;
  benchmarks: RegionalBenchmarks;
  isSaving?: boolean;
  onClose: () => void;
  onSave: (next: RegionalBenchmarks) => Promise<void> | void;
}

export const RegionalBenchmarkModal: React.FC<RegionalBenchmarkModalProps> = ({
  open,
  orgTitle,
  benchmarks,
  isSaving = false,
  onClose,
  onSave,
}) => {
  const [draft, setDraft] = useState<RegionalBenchmarks>(benchmarks);

  useEffect(() => {
    if (open) {
      setDraft(benchmarks);
    }
  }, [open, benchmarks]);

  if (!open) return null;

  const handleFieldChange = (field: keyof Omit<RegionalBenchmarks, 'updatedAt'>, raw: string) => {
    const parsed = raw === '' ? 0 : Number(raw);
    setDraft((prev) => ({
      ...prev,
      [field]: Number.isFinite(parsed) ? parsed : prev[field],
    }));
  };

  const handleResetDefaults = () => {
    setDraft({ ...DEFAULT_REGIONAL_BENCHMARKS });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sanitizeRegionalBenchmarks(draft);
    await onSave(clean);
  };

  return (
    <ModalBackdrop
      onClose={onClose}
      className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 print:hidden"
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200 shadow-xl p-6 max-w-lg w-full max-h-[90dvh] overflow-y-auto space-y-5"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
              <SlidersHorizontal size={18} />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="text-base font-black text-slate-900">İl / İlçe Hedef Eşikleri</h3>
                <InfoTooltip
                  text="Belirlediğiniz hedef eşikleri okul karşılaştırma ve modül tablolarındaki yeşil/kehribar vurgular ile Hedef Altı Okullar filtresini anlık olarak günceller."
                  align="left"
                />
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {orgTitle} için karar-destek KPI referans eşiklerini belirleyin.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1 rounded-lg cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5 bg-slate-50/70 border border-slate-200/80 rounded-xl p-3.5">
            <label className="text-[11px] font-black text-blue-700 uppercase tracking-wider block">
              Ödev Tamamlama Hedefi (%)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={10}
                max={100}
                step={1}
                value={draft.homeworkRate}
                onChange={(e) => handleFieldChange('homeworkRate', e.target.value)}
                className="w-full bg-white border border-slate-200 px-3 py-2 rounded-lg text-sm font-black font-mono tabular-nums text-slate-900 outline-none focus:border-slate-900"
              />
              <span className="text-xs font-bold text-slate-400 shrink-0">%</span>
            </div>
            <p className="text-[11px] text-slate-500">ARİF ödev oranı bu değerin üzerindeyse yeşil vurgulanır.</p>
          </div>

          <div className="space-y-1.5 bg-slate-50/70 border border-slate-200/80 rounded-xl p-3.5">
            <label className="text-[11px] font-black text-emerald-700 uppercase tracking-wider block">
              Hızlı Okuma Hedefi (WPM)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={50}
                max={500}
                step={5}
                value={draft.hizliOkumaWpm}
                onChange={(e) => handleFieldChange('hizliOkumaWpm', e.target.value)}
                className="w-full bg-white border border-slate-200 px-3 py-2 rounded-lg text-sm font-black font-mono tabular-nums text-slate-900 outline-none focus:border-slate-900"
              />
              <span className="text-xs font-bold text-slate-400 shrink-0">K/dk</span>
            </div>
            <p className="text-[11px] text-slate-500">ALİM hızlı okuma ortalaması için dakika başına kelime hedefi.</p>
          </div>

          <div className="space-y-1.5 bg-slate-50/70 border border-slate-200/80 rounded-xl p-3.5">
            <label className="text-[11px] font-black text-emerald-700 uppercase tracking-wider block">
              BEP Tamamlama Hedefi (%)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={10}
                max={100}
                step={1}
                value={draft.bepCompletionRate}
                onChange={(e) => handleFieldChange('bepCompletionRate', e.target.value)}
                className="w-full bg-white border border-slate-200 px-3 py-2 rounded-lg text-sm font-black font-mono tabular-nums text-slate-900 outline-none focus:border-slate-900"
              />
              <span className="text-xs font-bold text-slate-400 shrink-0">%</span>
            </div>
            <p className="text-[11px] text-slate-500">ALİM BEP kısa dönemli hedef gerçekleşme eşiği.</p>
          </div>

          <div className="space-y-1.5 bg-slate-50/70 border border-slate-200/80 rounded-xl p-3.5">
            <label className="text-[11px] font-black text-rose-700 uppercase tracking-wider block">
              Devamsızlık Üst Eşiği (%)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0.5}
                max={50}
                step={0.5}
                value={draft.absenteeismMaxRate}
                onChange={(e) => handleFieldChange('absenteeismMaxRate', e.target.value)}
                className="w-full bg-white border border-slate-200 px-3 py-2 rounded-lg text-sm font-black font-mono tabular-nums text-slate-900 outline-none focus:border-slate-900"
              />
              <span className="text-xs font-bold text-slate-400 shrink-0">%</span>
            </div>
            <p className="text-[11px] text-slate-500">Sürekli devamsızlık oranı bu eşiği aşarsa uyarı vurgusu alır.</p>
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 text-[11px] text-slate-600 flex items-center justify-between gap-2">
          <span>
            Veri girişi olmayan okullar hedef altı olarak işaretlenmez; yalnızca gerçek kayıtlar değerlendirilir.
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-600 transition-colors cursor-pointer"
          >
            <RotateCcw size={13} />
            <span>Varsayılanlara Dön</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Save size={14} />
              <span>{isSaving ? 'Kaydediliyor...' : 'Hedefleri Kaydet'}</span>
            </button>
          </div>
        </div>
      </form>
    </ModalBackdrop>
  );
};
