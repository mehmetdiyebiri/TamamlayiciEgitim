import React, { useMemo, useState } from 'react';
import { CheckCircle2, Lock, Plus, RotateCcw, Save, ShieldCheck, Sliders } from 'lucide-react';
import {
  buildDefaultWeightsMap,
  OKDS_AREAS,
  OKDS_CRITERIA,
  OkdsCriteriaVersion,
  OkdsCriterionCode,
} from '../../../data/arifOkdsCriteria';
import { createCalibratedCriteriaVersion } from '../../../utils/arifOkdsService';

interface OkdsCalibrationTabProps {
  versions: OkdsCriteriaVersion[];
  canManageCalibration: boolean;
  isSaving: boolean;
  actorName: string;
  onPublishNewVersion: (nextVersions: OkdsCriteriaVersion[]) => Promise<void>;
  onActivateVersion: (versionId: string) => Promise<void>;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const OkdsCalibrationTab: React.FC<OkdsCalibrationTabProps> = ({
  versions,
  canManageCalibration,
  isSaving,
  actorName,
  onPublishNewVersion,
  onActivateVersion,
  onToast,
}) => {
  const activeVersion = useMemo(
    () => versions.find((v) => v.isActive) || versions[0],
    [versions]
  );

  const [isCreating, setIsCreating] = useState(false);
  const [versionLabel, setVersionLabel] = useState('');
  const [changeSummary, setChangeSummary] = useState('');
  const [draftWeights, setDraftWeights] = useState<Record<OkdsCriterionCode, number>>(() => ({
    ...buildDefaultWeightsMap(),
    ...(activeVersion?.weights || {}),
  }));

  const totals = useMemo(() => {
    let core = 0;
    let support = 0;
    const byArea: Record<string, number> = { A: 0, B: 0, C: 0, D: 0, E: 0 };
    OKDS_CRITERIA.forEach((c) => {
      const w = Number(draftWeights[c.code]) || 0;
      byArea[c.area] = Math.round(((byArea[c.area] || 0) + w) * 10) / 10;
      if (c.isSupportProfile) support += w;
      else core += w;
    });
    return {
      core: Math.round(core * 10) / 10,
      support: Math.round(support * 10) / 10,
      byArea,
    };
  }, [draftWeights]);

  const handleOpenNewVersion = () => {
    setVersionLabel(`v1.${versions.length} (${new Date().getFullYear()} Kalibrasyonu)`);
    setChangeSummary('');
    setDraftWeights({
      ...buildDefaultWeightsMap(),
      ...(activeVersion?.weights || {}),
    });
    setIsCreating(true);
  };

  const handleResetStandard = () => {
    setDraftWeights(buildDefaultWeightsMap());
  };

  const handlePublish = async () => {
    const { version, error } = createCalibratedCriteriaVersion({
      existingVersions: versions,
      versionLabel,
      changeSummary,
      weights: draftWeights,
      actorName,
    });
    if (error) {
      onToast(error, 'error');
      return;
    }

    // Mark all older versions inactive while keeping them 100% intact for historical records
    const updatedList: OkdsCriteriaVersion[] = [
      ...versions.map((v) => ({ ...v, isActive: false })),
      version,
    ];
    await onPublishNewVersion(updatedList);
    setIsCreating(false);
  };

  return (
    <div className="space-y-6">
      {/* Header & Integrity Rules */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Sliders size={17} className="text-blue-600" />
              Kriter Ağırlık Kalibrasyonu ve Sürüm Yönetimi
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Yetkili yöneticiler yeni değerlendirme dönemleri için 400 puanlık ana alan ve 60 puanlık
              destek profili ağırlıklarını yeni sürüm olarak yayımlayabilir.
            </p>
          </div>
          {canManageCalibration && !isCreating && (
            <button
              type="button"
              onClick={handleOpenNewVersion}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
            >
              <Plus size={14} /> Yeni Kalibrasyon Sürümü Oluştur
            </button>
          )}
        </div>

        <div className="rounded-lg border border-blue-200/80 bg-blue-50/40 px-4 py-3 flex items-start gap-2.5 text-xs text-slate-700">
          <ShieldCheck size={16} className="text-blue-600 shrink-0 mt-0.5" />
          <div>
            <strong className="text-slate-900">Sürüm Bütünlüğü Kuralı:</strong> Yeni sürüm yayımlandığında
            önceki sürümlerle yapılan değerlendirmelerin puanları ve ağırlık anlık görüntüleri kesinlikle
            değiştirilmez. İlçe listelerinde farklı kriter sürümlerindeki okullar doğrudan sıralanmaz.
          </div>
        </div>
      </div>

      {/* Create New Version Editor */}
      {isCreating && canManageCalibration && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Yeni Kriter Sürümü Kalibrasyonu</h3>
              <p className="text-xs text-slate-500">
                4 Ana Alan (A+B+C+D) toplamı tam 400 puan, E Güçlük Profili toplamı tam 60 puan olmalıdır.
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs tabular-nums">
              <span
                className={`font-bold ${
                  Math.abs(totals.core - 400) < 0.01 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                Ana Alanlar (A–D): {totals.core} / 400
              </span>
              <span className="text-slate-300">·</span>
              <span
                className={`font-bold ${
                  Math.abs(totals.support - 60) < 0.01 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                E Destek Profili: {totals.support} / 60
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Sürüm Etiketi *</label>
              <input
                type="text"
                value={versionLabel}
                onChange={(e) => setVersionLabel(e.target.value)}
                placeholder="Örn: v1.1 (2026-2027 İlçe Kalibrasyonu)"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Kalibrasyon Gerekçesi / Değişiklik Özeti
              </label>
              <input
                type="text"
                value={changeSummary}
                onChange={(e) => setChangeSummary(e.target.value)}
                placeholder="Örn: Okuma kültürü ve rehberlik ağırlıkları güncellendi"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="space-y-4">
            {OKDS_AREAS.map((area) => {
              const areaCriteria = OKDS_CRITERIA.filter((c) => c.area === area.key);
              return (
                <div key={area.key} className="rounded-lg border border-slate-200 overflow-hidden">
                  <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-900">{area.title}</span>
                    <span className="font-bold text-slate-700 tabular-nums">
                      Alan Toplamı: {totals.byArea[area.key]} puan
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 p-3.5">
                    {areaCriteria.map((c) => (
                      <div
                        key={c.code}
                        className="flex items-center justify-between gap-2 rounded-md border border-slate-200/80 bg-white px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <span className="font-mono font-bold text-slate-900 mr-1.5">{c.code}</span>
                          <span className="text-slate-700 truncate">{c.title}</span>
                        </div>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          step={0.5}
                          value={draftWeights[c.code]}
                          onChange={(e) =>
                            setDraftWeights((prev) => ({
                              ...prev,
                              [c.code]: Number(e.target.value),
                            }))
                          }
                          className="w-20 rounded-md border border-slate-200 px-2 py-1 text-right text-xs font-bold text-slate-900 tabular-nums outline-none focus:border-blue-500"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={handleResetStandard}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <RotateCcw size={13} /> Standart Ağırlıklara Dön (400 + 60)
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={handlePublish}
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                <Save size={14} /> {isSaving ? 'Yayımlanıyor...' : 'Yeni Sürümü Yayımla ve Etkinleştir'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Historical & Active Versions Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">
            Kayıtlı Kriter Sürümleri ({versions.length})
          </h3>
          <span className="text-xs text-slate-500">Eski sürümler salt-okunur arşivlenir</span>
        </div>

        <div className="divide-y divide-slate-200">
          {[...versions].reverse().map((v) => {
            const areaSums = OKDS_AREAS.map((a) => {
              const sum = OKDS_CRITERIA.filter((c) => c.area === a.key).reduce(
                (acc, c) => acc + (v.weights?.[c.code] ?? c.defaultMaxPoints),
                0
              );
              return `${a.key}:${sum}`;
            }).join(' · ');

            return (
              <div
                key={v.versionId}
                className="px-5 py-4 flex flex-wrap items-center justify-between gap-4 text-xs"
              >
                <div className="space-y-1 min-w-[260px] flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900 text-sm">{v.versionLabel}</span>
                    {v.isActive ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                        <CheckCircle2 size={13} /> Aktif Sürüm
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-500">
                        <Lock size={12} /> Arşiv Sürümü
                      </span>
                    )}
                  </div>
                  <p className="text-slate-600">{v.changeSummary}</p>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    Alan Dağılımı: {areaSums} · Ana Toplam: {v.coreMaxTotal} · Güçlük Profili:{' '}
                    {v.supportMaxTotal} · Oluşturan: {v.createdBy} ({v.createdAt.slice(0, 10)})
                  </div>
                </div>

                {canManageCalibration && !v.isActive && (
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => onActivateVersion(v.versionId)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
                  >
                    Yeni Değerlendirmeler İçin Aktif Yap
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
