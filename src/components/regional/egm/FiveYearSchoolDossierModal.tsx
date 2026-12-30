import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FolderKanban,
  Plus,
  Save,
  ShieldCheck,
  Target,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  loadSchoolFiveYearDossier,
  ProvidedSupportRecord,
  saveSchoolFiveYearDossierManualData,
  SchoolFiveYearDossier,
} from '../../../utils/educationDevelopmentCenterService';
import { ModalBackdrop } from '../../ui/Modals';

interface FiveYearSchoolDossierModalProps {
  school: {
    id: string;
    name?: string;
    districtName?: string;
    provinceName?: string;
    schoolLevel?: string;
    schoolType?: string;
  } | null;
  authorityIds: string[];
  currentAcademicYear: string;
  actorRoleLabel: string;
  canEdit?: boolean;
  /** Enforce KVKK PII scrubbing for Provincial / Ministry views */
  sanitizeText?: boolean;
  onClose: () => void;
  onToast?: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const PROVIDER_LABELS: Record<ProvidedSupportRecord['provider'], string> = {
  ilce: 'İlçe MEM',
  il: 'İl MEM',
  bakanlik: 'Bakanlık / Bölge',
};

const SUPPORT_STATUS_LABELS: Record<ProvidedSupportRecord['status'], string> = {
  planlandi: 'Planlandı',
  uygulaniyor: 'Uygulanıyor',
  tamamlandi: 'Tamamlandı',
};

export const FiveYearSchoolDossierModal: React.FC<FiveYearSchoolDossierModalProps> = ({
  school,
  authorityIds,
  currentAcademicYear,
  actorRoleLabel,
  canEdit = true,
  sanitizeText = true,
  onClose,
  onToast,
}) => {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dossier, setDossier] = useState<SchoolFiveYearDossier | null>(null);

  const [providedSupports, setProvidedSupports] = useState<ProvidedSupportRecord[]>([]);
  const [top3, setTop3] = useState<[string, string, string]>(['', '', '']);
  const [memoryNote, setMemoryNote] = useState('');

  // Inline new support form
  const [showAddSupport, setShowAddSupport] = useState(false);
  const [newSupport, setNewSupport] = useState<{
    academicYear: string;
    date: string;
    provider: ProvidedSupportRecord['provider'];
    category: string;
    description: string;
    postSupportChange: string;
    status: ProvidedSupportRecord['status'];
  }>({
    academicYear: currentAcademicYear,
    date: new Date().toISOString().slice(0, 10),
    provider: 'ilce',
    category: 'Akademik / Zümre Desteği',
    description: '',
    postSupportChange: '',
    status: 'uygulaniyor',
  });

  useEffect(() => {
    if (!school) return;
    let active = true;
    setLoading(true);
    loadSchoolFiveYearDossier({
      school,
      authorityIds,
      currentAcademicYear,
      sanitizeText,
    })
      .then((loaded) => {
        if (!active) return;
        setDossier(loaded);
        setProvidedSupports(loaded.providedSupports);
        setTop3(loaded.nextYearTop3Priorities);
        setMemoryNote(loaded.institutionalMemoryNote);
      })
      .catch((err) => {
        console.error('loadSchoolFiveYearDossier error:', err);
        onToast?.('5 yıllık okul takip dosyası yüklenirken hata oluştu.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [school?.id, currentAcademicYear, sanitizeText, authorityIds.join('|')]);

  if (!school) return null;

  const handleAddSupport = () => {
    if (!newSupport.description.trim()) {
      onToast?.('Lütfen sağlanan destek açıklamasını girin.', 'info');
      return;
    }
    const item: ProvidedSupportRecord = {
      id: `sup_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      academicYear: newSupport.academicYear || currentAcademicYear,
      date: newSupport.date || new Date().toISOString().slice(0, 10),
      provider: newSupport.provider,
      category: newSupport.category.trim() || 'Kurumsal Destek',
      description: newSupport.description.trim(),
      postSupportChange: newSupport.postSupportChange.trim(),
      status: newSupport.status,
    };
    setProvidedSupports((prev) => [item, ...prev]);
    setNewSupport((prev) => ({
      ...prev,
      description: '',
      postSupportChange: '',
    }));
    setShowAddSupport(false);
  };

  const handleDeleteSupport = (id: string) => {
    setProvidedSupports((prev) => prev.filter((s) => s.id !== id));
  };

  const handleSaveManualData = async () => {
    setSaving(true);
    try {
      await saveSchoolFiveYearDossierManualData(
        school.id,
        {
          providedSupports,
          nextYearTop3Priorities: top3,
          institutionalMemoryNote: memoryNote,
          updatedByRole: actorRoleLabel,
        },
        actorRoleLabel
      );
      onToast?.(
        '5 yıllık ARİF Gelişim ve Destek Takip Dosyası kurum hafızasına kaydedildi.',
        'success'
      );
    } catch (err) {
      console.error('saveSchoolFiveYearDossierManualData error:', err);
      onToast?.('Takip dosyası kaydedilemedi.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalBackdrop onClose={onClose} className="p-3 sm:p-5">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 bg-white">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-blue-700">
              <FolderKanban size={15} />
              <span>5 Yıllık ARİF Gelişim ve Destek Takip Dosyası</span>
              <span className="text-slate-300">·</span>
              <span className="text-slate-600">{dossier?.schoolType || school.schoolLevel || 'Okul'}</span>
              <span className="text-slate-300">·</span>
              <span className="text-slate-600">{dossier?.districtName || school.districtName || 'Merkez'}</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 mt-1 truncate">
              {school.name || school.id}
            </h2>
            <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
              <Archive size={13} className="text-emerald-600 shrink-0" />
              <span>
                Kurum kimliğine bağlı kalıcı hafıza: Okul müdürü değişse dahi 5 yıllık ilerleme,
                komisyon kararları ve destek sonuçları bu dosyada korunur.
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {canEdit && (
              <button
                type="button"
                onClick={handleSaveManualData}
                disabled={saving || loading}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Save size={14} />
                <span>{saving ? 'Kaydediliyor...' : 'Dosyayı Kaydet'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Kapat"
              className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6 bg-[#F8FAFC]">
          {loading || !dossier ? (
            <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
              5 yıllık kurumsal takip dosyası derleniyor...
            </div>
          ) : (
            <>
              {/* 1. Son 5 Yıl İlerleme Tablosu */}
              <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      <TrendingUp size={15} className="text-blue-600" />
                      Son 5 Yıllık Kurumsal Gelişim ve Güçlük Profili İzlemi
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {dossier.postSupportChangeSummary}
                    </p>
                  </div>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {dossier.academicYears[dossier.academicYears.length - 1]} – {dossier.academicYears[0]}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                        <th className="py-2.5 px-3 font-semibold">Eğitim Yılı</th>
                        <th className="py-2.5 px-3 font-semibold">Doğrulama Aşaması</th>
                        <th className="py-2.5 px-3 font-semibold text-right">A (105)</th>
                        <th className="py-2.5 px-3 font-semibold text-right">B (175)</th>
                        <th className="py-2.5 px-3 font-semibold text-right">C (80)</th>
                        <th className="py-2.5 px-3 font-semibold text-right">D (40)</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Kurumsal (400)</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Güçlük (Ayrı 60)</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Yıllık Rapor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {dossier.yearlySnapshots.map((snap) => (
                        <tr key={snap.academicYear} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-3 font-bold text-slate-900">
                            {snap.academicYear}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700">
                            {snap.workflowStageLabel}
                            {snap.hasSpecialSafetyOrPrivacyFlag && (
                              <span className="ml-2 text-rose-600 font-semibold">· Özel Kayıt</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-700">
                            {snap.areaA ?? '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-700">
                            {snap.areaB ?? '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-700">
                            {snap.areaC ?? '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-700">
                            {snap.areaD ?? '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-blue-700">
                            {snap.coreTotal !== null ? `${snap.coreTotal} / ${snap.coreMax}` : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-amber-700">
                            {snap.difficultyTotal !== null
                              ? `${snap.difficultyTotal} / ${snap.difficultyMax}`
                              : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-700">
                            {snap.annualReportCompletionPct !== null
                              ? `%${snap.annualReportCompletionPct}`
                              : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* 2. Çözdüğü vs Çözemediği Tekrarlayan Sorunlar */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <section className="bg-white rounded-xl border border-slate-200 p-4">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5 mb-3">
                    <CheckCircle2 size={15} className="text-emerald-600" />
                    Çözülen Tekrarlayan Sorunlar ({dossier.resolvedRecurringProblems.length})
                  </h3>
                  {dossier.resolvedRecurringProblems.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      Çok yıllı veride kapanan/çözülen tekrarlayan sorun kaydı henüz oluşmadı.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {dossier.resolvedRecurringProblems.map((item, idx) => (
                        <li key={idx} className="py-2.5 first:pt-0 last:pb-0">
                          <div className="text-xs font-bold text-emerald-800">{item.title}</div>
                          <div className="text-xs text-slate-600 mt-0.5">{item.trajectoryNote}</div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="bg-white rounded-xl border border-slate-200 p-4">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5 mb-3">
                    <AlertTriangle size={15} className="text-amber-600" />
                    Devam Eden / Çözülemeyen Sorunlar ({dossier.unresolvedRecurringProblems.length})
                  </h3>
                  {dossier.unresolvedRecurringProblems.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      Tekrarlayan kritik eksiklik tespit edilmedi.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {dossier.unresolvedRecurringProblems.map((item, idx) => (
                        <li key={idx} className="py-2.5 first:pt-0 last:pb-0">
                          <div className="text-xs font-bold text-amber-800">{item.title}</div>
                          <div className="text-xs text-slate-600 mt-0.5">{item.trajectoryNote}</div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>

              {/* 3. Gelecek Yıl İçin En Önemli 3 Gelişim Önceliği */}
              <section className="bg-white rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      <Target size={15} className="text-blue-600" />
                      Gelecek Yıl İçin En Önemli 3 Gelişim Önceliği
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Okul yönetimi değişse bile gelecek eğitim-öğretim yılı başında doğrudan takip edilecek 3 öncelik.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {[0, 1, 2].map((idx) => (
                    <div key={idx}>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {idx + 1}. Gelişim Önceliği
                      </label>
                      <textarea
                        rows={3}
                        disabled={!canEdit}
                        value={top3[idx]}
                        onChange={(e) => {
                          const next: [string, string, string] = [...top3] as [string, string, string];
                          next[idx] = e.target.value;
                          setTop3(next);
                        }}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-slate-900 px-3 py-2 text-xs text-slate-800 outline-none disabled:opacity-80"
                      />
                    </div>
                  ))}
                </div>
              </section>

              {/* 4. Sağlanan Destekler ve Destek Sonrası Değişim */}
              <section className="bg-white rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      <ShieldCheck size={15} className="text-indigo-600" />
                      Sağlanan Destekler ve Destek Sonrası Değişim ({providedSupports.length})
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      İlçe MEM, İl MEM veya Bakanlıkça sağlanan kaynak, eğitim, bakım ve rehberlik desteklerinin etki izlemi.
                    </p>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => setShowAddSupport((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer"
                    >
                      <Plus size={14} />
                      <span>Destek Kaydı Ekle</span>
                    </button>
                  )}
                </div>

                {showAddSupport && canEdit && (
                  <div className="mb-4 p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Eğitim Yılı
                        </label>
                        <input
                          type="text"
                          value={newSupport.academicYear}
                          onChange={(e) =>
                            setNewSupport((p) => ({ ...p, academicYear: e.target.value }))
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Sağlayan Makam
                        </label>
                        <select
                          value={newSupport.provider}
                          onChange={(e) =>
                            setNewSupport((p) => ({
                              ...p,
                              provider: e.target.value as ProvidedSupportRecord['provider'],
                            }))
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                        >
                          <option value="ilce">İlçe MEM</option>
                          <option value="il">İl MEM</option>
                          <option value="bakanlik">Bakanlık / Bölge</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Destek Kategorisi
                        </label>
                        <input
                          type="text"
                          value={newSupport.category}
                          onChange={(e) =>
                            setNewSupport((p) => ({ ...p, category: e.target.value }))
                          }
                          placeholder="Örn. Donatım, Hizmet İçi Eğitim"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Durum
                        </label>
                        <select
                          value={newSupport.status}
                          onChange={(e) =>
                            setNewSupport((p) => ({
                              ...p,
                              status: e.target.value as ProvidedSupportRecord['status'],
                            }))
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                        >
                          <option value="planlandi">Planlandı</option>
                          <option value="uygulaniyor">Uygulanıyor</option>
                          <option value="tamamlandi">Tamamlandı</option>
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Sağlanan Destek Özeti
                        </label>
                        <textarea
                          rows={2}
                          value={newSupport.description}
                          onChange={(e) =>
                            setNewSupport((p) => ({ ...p, description: e.target.value }))
                          }
                          placeholder="Kişisel veri içermeden sağlanan destek/müdahale özeti..."
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Destek Sonrası Gözlemlenen Değişim
                        </label>
                        <textarea
                          rows={2}
                          value={newSupport.postSupportChange}
                          onChange={(e) =>
                            setNewSupport((p) => ({ ...p, postSupportChange: e.target.value }))
                          }
                          placeholder="Destek sonrasında puan, uygulama veya göstergelerdeki somut değişim..."
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowAddSupport(false)}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-200/70 cursor-pointer"
                      >
                        Vazgeç
                      </button>
                      <button
                        type="button"
                        onClick={handleAddSupport}
                        className="px-3.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
                      >
                        Listeye Ekle
                      </button>
                    </div>
                  </div>
                )}

                {providedSupports.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Bu okul için henüz kaydedilmiş destek/müdahale geçmişi bulunmuyor.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {providedSupports.map((sup) => (
                      <div key={sup.id} className="py-3 flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="text-xs text-slate-500">
                            <span className="font-bold text-slate-900">{sup.category}</span>
                            <span> · {PROVIDER_LABELS[sup.provider]}</span>
                            <span> · {sup.academicYear} ({sup.date})</span>
                            <span> · {SUPPORT_STATUS_LABELS[sup.status]}</span>
                          </div>
                          <p className="text-xs text-slate-800">{sup.description}</p>
                          {sup.postSupportChange && (
                            <p className="text-xs text-emerald-700 font-medium">
                              Destek Sonrası Değişim: {sup.postSupportChange}
                            </p>
                          )}
                        </div>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => handleDeleteSupport(sup.id)}
                            aria-label="Destek kaydını sil"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* 5. Komisyon Kararları Geçmişi & Kurumsal Devir Notu */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <section className="bg-white rounded-xl border border-slate-200 p-4">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5 mb-3">
                    <ClipboardCheck size={15} className="text-slate-700" />
                    Komisyon Kararları Geçmişi ({dossier.commissionDecisions.length})
                  </h3>
                  {dossier.commissionDecisions.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      Henüz komisyon karar tarihçesi oluşmadı.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
                      {dossier.commissionDecisions.map((dec, idx) => (
                        <div key={idx} className="py-2.5 first:pt-0 last:pb-0">
                          <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                            <Clock size={12} />
                            <span className="font-bold text-slate-800">{dec.academicYear}</span>
                            <span>· {dec.date}</span>
                            <span>· {dec.stageLabel}</span>
                            <span>· {dec.roleLabel}</span>
                            <span>· {dec.criteriaVersionLabel}</span>
                          </div>
                          <p className="text-xs text-slate-700 mt-1">{dec.summary}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="bg-white rounded-xl border border-slate-200 p-4">
                  <h3 className="text-sm font-bold text-slate-900 mb-1">
                    Kurumsal Hafıza & Yönetim Devir Notu
                  </h3>
                  <p className="text-xs text-slate-500 mb-2.5">
                    Okul yöneticisi değişikliklerinde kurumsal sürekliliği koruyacak özet not (kişisel veri yazmayınız).
                  </p>
                  <textarea
                    rows={6}
                    disabled={!canEdit}
                    value={memoryNote}
                    onChange={(e) => setMemoryNote(e.target.value)}
                    placeholder="Örn. Devam eden donatım talebi, RAM iş birliği protokolü veya zümre iyileştirme süreci özeti..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-slate-900 px-3 py-2 text-xs text-slate-800 outline-none disabled:opacity-80"
                  />
                </section>
              </div>
            </>
          )}
        </div>
      </div>
    </ModalBackdrop>
  );
};
