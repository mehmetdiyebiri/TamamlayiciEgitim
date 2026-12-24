import React, { useEffect, useMemo, useState } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  HeartHandshake,
  Plus,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  Sparkles,
  Table2,
  Trash2,
  Users,
  Wand2,
} from 'lucide-react';
import { db } from '../../lib/firebase';
import { INITIAL_GUIDANCE_FORMS_CONFIG } from '../../lib/guidanceForms';
import { INITIAL_SURVEY_FORMS_CONFIG } from '../../lib/surveyForms';
import {
  TALEBE_DIMENSIONS,
  TALEBE_MODULES,
  TALEBE_TASKS,
  resolveTalebeLevels,
  type TalebeDimensionId,
  type TalebeTaskId,
} from '../../data/talebeProfiliData';
import {
  YASAM_CATEGORIES,
  YASAM_COMPETENCIES,
  type YasamCategoryId,
} from '../../data/yasamBecerileriData';
import {
  DEFAULT_HOLISTIC_WEIGHTS,
  HOLISTIC_MODULE_META_LIST,
  createDefaultArifModuleSettings,
  fetchArifModuleSettingsFresh,
  mergeArifModuleSettings,
  rebalanceHolisticWeightsForActiveProjects,
  saveArifModuleSettings,
  type ArifModuleSettings as ArifModuleSettingsType,
  type HolisticModuleId,
} from '../../utils/arifModuleSettingsService';
import { SaveStatusBadge, type FormSaveStatus } from '../ui/SaveStatusBadge';

type SettingsSectionId = 'talebe' | 'yasam' | 'veri_giris' | 'holistic' | 'guidance_clubs';

interface ArifModuleSettingsProps {
  state: any;
  actions: any;
}

export const ArifModuleSettings: React.FC<ArifModuleSettingsProps> = ({ state, actions }) => {
  const {
    activeSchoolId = 'default',
    currentUser,
    users = [],
    schools = [],
    socialClubs = [],
    guidanceFormConfigs = [],
    arifModuleSettings,
  } = state;

  const [activeSection, setActiveSection] = useState<SettingsSectionId>('talebe');
  const [draft, setDraft] = useState<ArifModuleSettingsType>(() =>
    mergeArifModuleSettings(arifModuleSettings)
  );
  const [saveStatus, setSaveStatus] = useState<FormSaveStatus>('saved');
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [loadingRemote, setLoadingRemote] = useState(false);

  // Section 2 (Yaşam Becerileri) UI states
  const [selectedYasamCategory, setSelectedYasamCategory] = useState<YasamCategoryId>('aile_hayatim');
  const [newCompTitle, setNewCompTitle] = useState('');
  const [newCompSummary, setNewCompSummary] = useState('');
  const [newCompDuration, setNewCompDuration] = useState('5–10 dk');

  // Section 3 (Veri Giriş) UI states
  const [newTemizLabel, setNewTemizLabel] = useState('');
  const [newInterestOption, setNewInterestOption] = useState('');

  // Section 5 (Rehberlik & Kulüpler) UI states
  const [guidanceSearch, setGuidanceSearch] = useState('');
  const [clubEdits, setClubEdits] = useState<
    Record<string, { advisorTeacherId: string; advisorTeacherName: string; defaultTaskPoints: number }>
  >({});
  const [clubDirtyIds, setClubDirtyIds] = useState<string[]>([]);
  const [savingClubs, setSavingClubs] = useState(false);

  const currentSchool = useMemo(
    () => (schools || []).find((s: any) => s.id === activeSchoolId) || null,
    [schools, activeSchoolId]
  );

  const schoolActiveProjects: string[] = useMemo(() => {
    if (Array.isArray(currentSchool?.activeProjects) && currentSchool.activeProjects.length > 0) {
      return currentSchool.activeProjects.map((p: string) => String(p).toLowerCase());
    }
    return ['arif', 'alim', 'pusula', 'rahle'];
  }, [currentSchool?.activeProjects]);

  const schoolTeachers = useMemo(() => {
    return (users || [])
      .filter((u: any) => {
        const role = String(u?.role || '').toLowerCase();
        return role === 'teacher' || role === 'öğretmen' || role === 'admin' || role === 'yönetici';
      })
      .sort((a: any, b: any) =>
        String(a?.name || a?.username || '').localeCompare(String(b?.name || b?.username || ''), 'tr')
      );
  }, [users]);

  // Load fresh settings when school changes
  useEffect(() => {
    let active = true;
    setLoadingRemote(true);
    fetchArifModuleSettingsFresh(activeSchoolId)
      .then((loaded) => {
        if (!active) return;
        setDraft(loaded);
        actions?.setArifModuleSettings?.(loaded);
        setSaveStatus('saved');
      })
      .finally(() => {
        if (active) setLoadingRemote(false);
      });
    return () => {
      active = false;
    };
  }, [activeSchoolId]);

  // Sync social clubs snapshot into editable rows
  useEffect(() => {
    const nextMap: Record<
      string,
      { advisorTeacherId: string; advisorTeacherName: string; defaultTaskPoints: number }
    > = {};
    (socialClubs || []).forEach((club: any) => {
      if (!club?.id) return;
      nextMap[club.id] = {
        advisorTeacherId: String(club.advisorTeacherId || ''),
        advisorTeacherName: String(club.advisorTeacherName || ''),
        defaultTaskPoints:
          typeof club.defaultTaskPoints === 'number' && Number.isFinite(club.defaultTaskPoints)
            ? club.defaultTaskPoints
            : draft.guidanceAndClubs.defaultClubTaskPoints,
      };
    });
    setClubEdits(nextMap);
    setClubDirtyIds([]);
  }, [socialClubs]);

  const mutateDraft = (updater: (prev: ArifModuleSettingsType) => ArifModuleSettingsType) => {
    setDraft((prev) => updater(prev));
    setSaveStatus('unsaved');
    setStatusMessage(null);
  };

  // Validation sums
  const talebeDimSum = useMemo(
    () =>
      TALEBE_DIMENSIONS.reduce(
        (acc, d) => acc + (Number(draft.talebeProfili.dimensionWeights[d.id]) || 0),
        0
      ),
    [draft.talebeProfili.dimensionWeights]
  );

  const stakeholderSum = useMemo(() => {
    const sw = draft.talebeProfili.stakeholderWeights;
    return (Number(sw.teacher) || 0) + (Number(sw.parent) || 0) + (Number(sw.student) || 0);
  }, [draft.talebeProfili.stakeholderWeights]);

  const thresholdsValid = useMemo(() => {
    const { halisMin, gelismekteMin } = draft.talebeProfili.thresholds;
    return (
      Number.isFinite(halisMin) &&
      Number.isFinite(gelismekteMin) &&
      gelismekteMin >= 1 &&
      halisMin <= 3 &&
      gelismekteMin < halisMin
    );
  }, [draft.talebeProfili.thresholds]);

  const holisticSum = useMemo(
    () =>
      Math.round(
        HOLISTIC_MODULE_META_LIST.reduce(
          (acc, m) => acc + (Number(draft.holisticWeights[m.id]) || 0),
          0
        ) * 10
      ) / 10,
    [draft.holisticWeights]
  );

  const previewLevels = useMemo(
    () => resolveTalebeLevels(draft.talebeProfili.thresholds),
    [draft.talebeProfili.thresholds]
  );

  const validationError = useMemo(() => {
    if (Math.round(talebeDimSum) !== 100) {
      return `Talebe Profili 6 boyut ağırlığı toplamı %100 olmalıdır (şu an %${talebeDimSum}).`;
    }
    if (Math.round(stakeholderSum) !== 100) {
      return `Talebe Profili 360° paydaş oranları toplamı %100 olmalıdır (şu an %${stakeholderSum}).`;
    }
    if (!thresholdsValid) {
      return 'Talebe Profili düzey eşikleri 1,00–3,00 aralığında ve Gelişmekte eşiği Halis Talebe eşiğinden küçük olmalıdır.';
    }
    if (Math.abs(holisticSum - 100) > 0.05) {
      return `100 Puanlık Performans Göstergeleri toplamı 100 olmalıdır (şu an ${holisticSum} puan).`;
    }
    return null;
  }, [talebeDimSum, stakeholderSum, thresholdsValid, holisticSum]);

  const handleSaveAllSettings = async () => {
    if (validationError) {
      setStatusMessage({ type: 'error', text: validationError });
      setSaveStatus('error');
      return;
    }
    setSaveStatus('saving');
    setStatusMessage(null);
    try {
      const updatedBy = String(currentUser?.name || currentUser?.username || 'Okul Yöneticisi');
      const saved = await saveArifModuleSettings(activeSchoolId, draft, updatedBy);
      setDraft(saved);
      actions?.setArifModuleSettings?.(saved);
      setSaveStatus('saved');
      setStatusMessage({
        type: 'success',
        text: 'ARİF modül ayarları kaydedildi. Öğretmen ve öğrenci ekranları yeni ayarları anında kullanmaya başladı.',
      });
      actions?.addAuditLog?.(
        'UPDATE_ARIF_MODULE_SETTINGS',
        'system',
        'arif_module_settings',
        'ARİF Modül Ayarları',
        null,
        null,
        'medium',
        'ARİF modül kriter ve puan ayarları güncellendi.'
      );
    } catch (err) {
      console.error('ARİF settings save failed:', err);
      setSaveStatus('error');
      setStatusMessage({
        type: 'error',
        text: 'Ayarlar kaydedilirken bir hata oluştu. Lütfen tekrar deneyin.',
      });
    }
  };

  const handleResetActiveSection = () => {
    const defaults = createDefaultArifModuleSettings();
    mutateDraft((prev) => {
      if (activeSection === 'talebe') return { ...prev, talebeProfili: defaults.talebeProfili };
      if (activeSection === 'yasam') return { ...prev, yasamBecerileri: defaults.yasamBecerileri };
      if (activeSection === 'veri_giris') return { ...prev, veriGiris: defaults.veriGiris };
      if (activeSection === 'holistic') return { ...prev, holisticWeights: defaults.holisticWeights };
      return { ...prev, guidanceAndClubs: defaults.guidanceAndClubs };
    });
    setStatusMessage({
      type: 'info',
      text: 'Bu sekmenin değerleri varsayılanlara döndürüldü. Kalıcı olması için "Ayarları Kaydet" butonuna basın.',
    });
  };

  // Guidance + Survey catalog merged
  const allGuidanceAndSurveyForms = useMemo(() => {
    const map = new Map<string, { id: string; title: string; group: 'Rehberlik Envanteri' | 'Anket' | 'Özel Form' }>();
    INITIAL_GUIDANCE_FORMS_CONFIG.forEach((f: any) =>
      map.set(f.id, { id: f.id, title: f.title, group: 'Rehberlik Envanteri' })
    );
    INITIAL_SURVEY_FORMS_CONFIG.forEach((f: any) =>
      map.set(f.id, { id: f.id, title: f.title, group: 'Anket' })
    );
    (guidanceFormConfigs || []).forEach((f: any) => {
      if (f?.id) map.set(f.id, { id: f.id, title: f.title || f.id, group: 'Özel Form' });
    });
    return Array.from(map.values());
  }, [guidanceFormConfigs]);

  const filteredGuidanceForms = useMemo(() => {
    const q = guidanceSearch.trim().toLocaleLowerCase('tr-TR');
    if (!q) return allGuidanceAndSurveyForms;
    return allGuidanceAndSurveyForms.filter(
      (item) =>
        item.title.toLocaleLowerCase('tr-TR').includes(q) ||
        item.group.toLocaleLowerCase('tr-TR').includes(q)
    );
  }, [allGuidanceAndSurveyForms, guidanceSearch]);

  const handleSaveClubsBulk = async () => {
    if (clubDirtyIds.length === 0) return;
    setSavingClubs(true);
    setStatusMessage(null);
    try {
      const clubsCol = activeSchoolId === 'default' ? 'social_clubs' : `social_clubs_${activeSchoolId}`;
      await Promise.all(
        clubDirtyIds.map(async (clubId) => {
          const edit = clubEdits[clubId];
          if (!edit) return;
          await setDoc(
            doc(db, clubsCol, clubId),
            {
              advisorTeacherId: edit.advisorTeacherId || null,
              advisorTeacherName: edit.advisorTeacherName || null,
              defaultTaskPoints: Number(edit.defaultTaskPoints) || 0,
              updatedAt: new Date().toISOString(),
            },
            { merge: true }
          );
        })
      );
      setClubDirtyIds([]);
      setStatusMessage({
        type: 'success',
        text: `${clubDirtyIds.length} kulübün danışman öğretmen ve puan ayarları toplu olarak güncellendi.`,
      });
    } catch (err) {
      console.error('Bulk clubs save error:', err);
      setStatusMessage({
        type: 'error',
        text: 'Kulüp değişiklikleri kaydedilemedi. Lütfen tekrar deneyin.',
      });
    } finally {
      setSavingClubs(false);
    }
  };

  const sectionTabs: Array<{ id: SettingsSectionId; label: string; icon: any }> = [
    { id: 'talebe', label: 'Talebe Profili', icon: Compass },
    { id: 'yasam', label: 'Yaşam Becerileri', icon: HeartHandshake },
    { id: 'veri_giris', label: 'Veri Giriş Kriterleri', icon: Table2 },
    { id: 'holistic', label: '100 Puanlık Göstergeler', icon: Sparkles },
    { id: 'guidance_clubs', label: 'Rehberlik & Kulüpler', icon: Users },
  ];

  const inputClass =
    'w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 transition-all';

  return (
    <div className="space-y-6 animate-in fade-in font-inter">
      {/* Top Action Header */}
      <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <SlidersHorizontal size={18} />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
                ARİF Modül Ayarları
              </h2>
              <p className="text-xs text-slate-500">
                Talebe Profili, Yaşam Becerileri, Veri Giriş kriterleri, 100 puanlık ağırlıklar ile Rehberlik/Kulüp tercihlerini kurumunuza göre özelleştirin.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <SaveStatusBadge status={loadingRemote ? 'saving' : saveStatus} />
          <button
            type="button"
            onClick={handleResetActiveSection}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-bold transition-colors cursor-pointer"
          >
            <RotateCcw size={14} />
            Sekmeyi Varsayılana Dön
          </button>
          <button
            type="button"
            disabled={saveStatus === 'saving' || Boolean(validationError)}
            onClick={() => void handleSaveAllSettings()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold shadow-sm shadow-blue-200 transition-colors cursor-pointer"
          >
            <Save size={14} />
            Ayarları Kaydet
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {(statusMessage || validationError) && (
        <div
          className={`flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-xs font-bold ${
            validationError || statusMessage?.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : statusMessage?.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-blue-50 border-blue-200 text-blue-800'
          }`}
        >
          {validationError || statusMessage?.type === 'error' ? (
            <AlertCircle size={15} className="shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
          )}
          <span>{validationError || statusMessage?.text}</span>
        </div>
      )}

      {/* Sub-Navigation Pills */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {sectionTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                isActive
                  ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Icon size={15} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ================================================================== */}
      {/* 1. TALEBE PROFİLİ AYARLARI                                          */}
      {/* ================================================================== */}
      {activeSection === 'talebe' && (
        <div className="space-y-6">
          {/* Weights & Thresholds Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* 6 Dimension Weights */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">6 Boyut Ağırlıkları (B1–B6)</h3>
                  <p className="text-[11px] text-slate-500">Öğretmen ortalamasını oluşturan boyut yüzdeleri</p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-lg text-xs font-extrabold tabular-nums border ${
                    Math.round(talebeDimSum) === 100
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border-rose-200'
                  }`}
                >
                  Toplam: %{talebeDimSum}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {TALEBE_DIMENSIONS.map((dim) => (
                  <div
                    key={dim.id}
                    className="flex items-center justify-between gap-3 bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-800">{dim.shortTitle}</div>
                      <div className="text-[11px] text-slate-500 truncate">{dim.title}</div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={draft.talebeProfili.dimensionWeights[dim.id]}
                        onChange={(e) => {
                          const val = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                          mutateDraft((prev) => ({
                            ...prev,
                            talebeProfili: {
                              ...prev.talebeProfili,
                              dimensionWeights: {
                                ...prev.talebeProfili.dimensionWeights,
                                [dim.id as TalebeDimensionId]: val,
                              },
                            },
                          }));
                        }}
                        className="w-16 bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs font-bold text-right tabular-nums outline-none focus:border-blue-500"
                      />
                      <span className="text-xs font-bold text-slate-400">%</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 360 Stakeholder Ratios & Level Thresholds */}
            <div className="space-y-5">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900">360° Paydaş Oranları</h3>
                    <p className="text-[11px] text-slate-500">Varsayılan: Öğretmen %50 / Veli %30 / Öğrenci %20</p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-xs font-extrabold tabular-nums border ${
                      Math.round(stakeholderSum) === 100
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-rose-50 text-rose-700 border-rose-200'
                    }`}
                  >
                    Toplam: %{stakeholderSum}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  {(
                    [
                      { key: 'teacher', label: 'Öğretmen' },
                      { key: 'parent', label: 'Veli' },
                      { key: 'student', label: 'Öğrenci' },
                    ] as const
                  ).map((item) => (
                    <div key={item.key} className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 space-y-1.5">
                      <label className="block text-[11px] font-bold text-slate-600">{item.label} (%)</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={draft.talebeProfili.stakeholderWeights[item.key]}
                        onChange={(e) => {
                          const val = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                          mutateDraft((prev) => ({
                            ...prev,
                            talebeProfili: {
                              ...prev.talebeProfili,
                              stakeholderWeights: {
                                ...prev.talebeProfili.stakeholderWeights,
                                [item.key]: val,
                              },
                            },
                          }));
                        }}
                        className={`${inputClass} text-right font-bold tabular-nums`}
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">Düzey Eşikleri (1,00 – 3,00)</h3>
                  <p className="text-[11px] text-slate-500">
                    Varsayılan: Halis Talebe ≥ 2,50 • Gelişmekte ≥ 1,75
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-3 space-y-1.5">
                    <label className="block text-[11px] font-bold text-emerald-900">
                      Halis Talebe Alt Eşiği (≥)
                    </label>
                    <input
                      type="number"
                      step={0.05}
                      min={1.1}
                      max={3}
                      value={draft.talebeProfili.thresholds.halisMin}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        mutateDraft((prev) => ({
                          ...prev,
                          talebeProfili: {
                            ...prev.talebeProfili,
                            thresholds: {
                              ...prev.talebeProfili.thresholds,
                              halisMin: Number.isFinite(val) ? val : 2.5,
                            },
                          },
                        }));
                      }}
                      className={`${inputClass} font-bold tabular-nums`}
                    />
                    <div className="text-[11px] font-semibold text-emerald-700">
                      Aralık: {previewLevels.halis.rangeText}
                    </div>
                  </div>

                  <div className="bg-amber-50/60 border border-amber-200 rounded-xl p-3 space-y-1.5">
                    <label className="block text-[11px] font-bold text-amber-900">
                      Gelişmekte Alt Eşiği (≥)
                    </label>
                    <input
                      type="number"
                      step={0.05}
                      min={1}
                      max={2.95}
                      value={draft.talebeProfili.thresholds.gelismekteMin}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        mutateDraft((prev) => ({
                          ...prev,
                          talebeProfili: {
                            ...prev.talebeProfili,
                            thresholds: {
                              ...prev.talebeProfili.thresholds,
                              gelismekteMin: Number.isFinite(val) ? val : 1.75,
                            },
                          },
                        }));
                      }}
                      className={`${inputClass} font-bold tabular-nums`}
                    />
                    <div className="text-[11px] font-semibold text-amber-800">
                      Gelişmekte: {previewLevels.gelismekte.rangeText} • Başlangıç: {previewLevels.baslangic.rangeText}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 15 Tasks Editor (G1–G15) */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">15 Somut Görev Metinleri & Hafta Etiketleri (G1–G15)</h3>
              <p className="text-[11px] text-slate-500">
                Her görevin hafta etiketini, kısa başlığını ve tam açıklamasını kurumunuza göre uyarlayabilirsiniz.
              </p>
            </div>

            <div className="space-y-5">
              {TALEBE_MODULES.map((mod) => {
                const modTasks = TALEBE_TASKS.filter((t) => t.moduleId === mod.id);
                return (
                  <div key={mod.id} className="rounded-2xl border border-slate-200/80 overflow-hidden">
                    <div className={`px-4 py-2.5 border-b border-slate-200/70 flex items-center justify-between ${mod.headerBg}`}>
                      <span className="text-xs font-extrabold">{mod.title}</span>
                      <span className="text-[11px] font-bold opacity-80">{mod.weeksLabel}</span>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {modTasks.map((taskDef) => {
                        const cur = draft.talebeProfili.tasks[taskDef.id] || {
                          id: taskDef.id,
                          weekLabel: taskDef.weekLabel,
                          title: taskDef.title,
                          shortLabel: taskDef.shortLabel,
                        };
                        return (
                          <div
                            key={taskDef.id}
                            className="p-3.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-center bg-white hover:bg-slate-50/60"
                          >
                            <div className="md:col-span-2 flex items-center gap-2">
                              <span className="px-2 py-1 rounded-lg bg-slate-100 text-slate-800 text-xs font-black tabular-nums">
                                {taskDef.id}
                              </span>
                              <input
                                type="text"
                                value={cur.weekLabel}
                                onChange={(e) => {
                                  const v = e.target.value;
                                  mutateDraft((prev) => ({
                                    ...prev,
                                    talebeProfili: {
                                      ...prev.talebeProfili,
                                      tasks: {
                                        ...prev.talebeProfili.tasks,
                                        [taskDef.id as TalebeTaskId]: { ...cur, weekLabel: v },
                                      },
                                    },
                                  }));
                                }}
                                aria-label={`${taskDef.id} hafta etiketi`}
                                placeholder="H1"
                                className="w-20 bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs font-bold text-slate-700 outline-none focus:border-blue-500"
                              />
                            </div>
                            <div className="md:col-span-3">
                              <input
                                type="text"
                                value={cur.shortLabel}
                                onChange={(e) => {
                                  const v = e.target.value;
                                  mutateDraft((prev) => ({
                                    ...prev,
                                    talebeProfili: {
                                      ...prev.talebeProfili,
                                      tasks: {
                                        ...prev.talebeProfili.tasks,
                                        [taskDef.id as TalebeTaskId]: { ...cur, shortLabel: v },
                                      },
                                    },
                                  }));
                                }}
                                placeholder="Kısa başlık"
                                className={inputClass}
                              />
                            </div>
                            <div className="md:col-span-7">
                              <input
                                type="text"
                                value={cur.title}
                                onChange={(e) => {
                                  const v = e.target.value;
                                  mutateDraft((prev) => ({
                                    ...prev,
                                    talebeProfili: {
                                      ...prev.talebeProfili,
                                      tasks: {
                                        ...prev.talebeProfili.tasks,
                                        [taskDef.id as TalebeTaskId]: { ...cur, title: v },
                                      },
                                    },
                                  }));
                                }}
                                placeholder="Görev metni"
                                className={inputClass}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* 2. YAŞAM BECERİLERİ AYARLARI                                        */}
      {/* ================================================================== */}
      {activeSection === 'yasam' && (
        <div className="space-y-6">
          {/* Global Goal Rules */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Maksimum Aktif Hedef Sayısı</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Bir öğrenci için aynı anda seçilebilecek en fazla aktif yaşam becerisi hedefi (varsayılan: 3).
                </p>
              </div>
              <input
                type="number"
                min={1}
                max={10}
                value={draft.yasamBecerileri.maxActiveGoals}
                onChange={(e) => {
                  const val = Math.max(1, Math.min(10, Number(e.target.value) || 3));
                  mutateDraft((prev) => ({
                    ...prev,
                    yasamBecerileri: { ...prev.yasamBecerileri, maxActiveGoals: val },
                  }));
                }}
                className="w-20 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-extrabold text-center text-slate-900 tabular-nums outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Yeniden Gözlem Hatırlatma Süresi</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Hedef atandıktan kaç gün sonra yeniden gözlem hatırlatıcısı çıksın? (varsayılan: 7 gün).
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={draft.yasamBecerileri.reviewReminderDays}
                  onChange={(e) => {
                    const val = Math.max(1, Math.min(60, Number(e.target.value) || 7));
                    mutateDraft((prev) => ({
                      ...prev,
                      yasamBecerileri: { ...prev.yasamBecerileri, reviewReminderDays: val },
                    }));
                  }}
                  className="w-20 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-extrabold text-center text-slate-900 tabular-nums outline-none focus:border-blue-500 focus:bg-white"
                />
                <span className="text-xs font-bold text-slate-500">gün</span>
              </div>
            </div>
          </div>

          {/* 5 Categories Toggle + Competencies Editor */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">5 Kategori ve 28+ Yeterlilik Yönetimi</h3>
              <p className="text-[11px] text-slate-500">
                Kategorileri veya tekil yeterlilikleri aktif/pasif yapabilir, metinlerini güncelleyebilir veya okula özel yeni yeterlilik ekleyebilirsiniz.
              </p>
            </div>

            {/* Category Selector Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {YASAM_CATEGORIES.map((cat) => {
                const isCatDisabled = draft.yasamBecerileri.disabledCategoryIds.includes(cat.id);
                const isSelected = selectedYasamCategory === cat.id;
                const catCount =
                  YASAM_COMPETENCIES.filter((c) => c.categoryId === cat.id).length +
                  draft.yasamBecerileri.customCompetencies.filter((c) => c.categoryId === cat.id).length;
                return (
                  <div
                    key={cat.id}
                    className={`rounded-xl border p-3 transition-all ${
                      isSelected
                        ? 'border-blue-500 bg-blue-50/40 ring-2 ring-blue-500/15'
                        : 'border-slate-200 bg-slate-50/50 hover:border-slate-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedYasamCategory(cat.id)}
                      className="w-full text-left cursor-pointer"
                    >
                      <div className="text-xs font-extrabold text-slate-900 line-clamp-1">{cat.title}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{catCount} madde</div>
                    </button>
                    <div className="mt-2.5 pt-2 border-t border-slate-200/70 flex items-center justify-between">
                      <span className={`text-[10px] font-bold ${isCatDisabled ? 'text-slate-400' : 'text-emerald-700'}`}>
                        {isCatDisabled ? 'Pasif' : 'Aktif'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          mutateDraft((prev) => {
                            const list = prev.yasamBecerileri.disabledCategoryIds;
                            const next = list.includes(cat.id)
                              ? list.filter((x) => x !== cat.id)
                              : [...list, cat.id];
                            return {
                              ...prev,
                              yasamBecerileri: { ...prev.yasamBecerileri, disabledCategoryIds: next },
                            };
                          });
                        }}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold border cursor-pointer transition-colors ${
                          isCatDisabled
                            ? 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                        }`}
                      >
                        {isCatDisabled ? 'Aç' : 'Kapat'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Competencies in Selected Category */}
            <div className="space-y-2.5">
              {YASAM_COMPETENCIES.filter((c) => c.categoryId === selectedYasamCategory).map((comp) => {
                const isDisabled = draft.yasamBecerileri.disabledCompetencyIds.includes(comp.id);
                const ov = draft.yasamBecerileri.competencyOverrides[comp.id] || {};
                const curTitle = ov.title ?? comp.title;
                const curSummary = ov.summary ?? comp.summary;
                const curDuration = ov.durationMinutes ?? comp.durationMinutes;

                return (
                  <div
                    key={comp.id}
                    className={`rounded-xl border p-3.5 transition-all ${
                      isDisabled ? 'border-slate-200 bg-slate-50/70 opacity-65' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
                      <div className="lg:col-span-1 flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={!isDisabled}
                          onChange={() => {
                            mutateDraft((prev) => {
                              const list = prev.yasamBecerileri.disabledCompetencyIds;
                              const next = list.includes(comp.id)
                                ? list.filter((x) => x !== comp.id)
                                : [...list, comp.id];
                              return {
                                ...prev,
                                yasamBecerileri: { ...prev.yasamBecerileri, disabledCompetencyIds: next },
                              };
                            });
                          }}
                          className="w-4 h-4 rounded accent-blue-600 cursor-pointer"
                          aria-label={`${comp.title} aktif`}
                        />
                        <span className="text-[11px] font-black text-slate-400 tabular-nums">#{comp.orderNo}</span>
                      </div>

                      <div className="lg:col-span-4">
                        <input
                          type="text"
                          value={curTitle}
                          onChange={(e) => {
                            const v = e.target.value;
                            mutateDraft((prev) => ({
                              ...prev,
                              yasamBecerileri: {
                                ...prev.yasamBecerileri,
                                competencyOverrides: {
                                  ...prev.yasamBecerileri.competencyOverrides,
                                  [comp.id]: { ...ov, title: v },
                                },
                              },
                            }));
                          }}
                          className={`${inputClass} font-bold`}
                        />
                      </div>

                      <div className="lg:col-span-5">
                        <input
                          type="text"
                          value={curSummary}
                          onChange={(e) => {
                            const v = e.target.value;
                            mutateDraft((prev) => ({
                              ...prev,
                              yasamBecerileri: {
                                ...prev.yasamBecerileri,
                                competencyOverrides: {
                                  ...prev.yasamBecerileri.competencyOverrides,
                                  [comp.id]: { ...ov, summary: v },
                                },
                              },
                            }));
                          }}
                          className={inputClass}
                        />
                      </div>

                      <div className="lg:col-span-2">
                        <input
                          type="text"
                          value={curDuration}
                          onChange={(e) => {
                            const v = e.target.value;
                            mutateDraft((prev) => ({
                              ...prev,
                              yasamBecerileri: {
                                ...prev.yasamBecerileri,
                                competencyOverrides: {
                                  ...prev.yasamBecerileri.competencyOverrides,
                                  [comp.id]: { ...ov, durationMinutes: v },
                                },
                              },
                            }));
                          }}
                          placeholder="5–10 dk"
                          className={inputClass}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Custom Competencies in Selected Category */}
              {draft.yasamBecerileri.customCompetencies
                .filter((c) => c.categoryId === selectedYasamCategory)
                .map((custom) => {
                  const isDisabled = draft.yasamBecerileri.disabledCompetencyIds.includes(custom.id);
                  return (
                    <div
                      key={custom.id}
                      className="rounded-xl border border-blue-200 bg-blue-50/30 p-3.5"
                    >
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
                        <div className="lg:col-span-1 flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={!isDisabled}
                            onChange={() => {
                              mutateDraft((prev) => {
                                const list = prev.yasamBecerileri.disabledCompetencyIds;
                                const next = list.includes(custom.id)
                                  ? list.filter((x) => x !== custom.id)
                                  : [...list, custom.id];
                                return {
                                  ...prev,
                                  yasamBecerileri: { ...prev.yasamBecerileri, disabledCompetencyIds: next },
                                };
                              });
                            }}
                            className="w-4 h-4 rounded accent-blue-600 cursor-pointer"
                          />
                          <span className="text-[10px] font-black text-blue-700 bg-blue-100 px-1.5 py-0.5 rounded">
                            Özel
                          </span>
                        </div>
                        <div className="lg:col-span-4">
                          <input
                            type="text"
                            value={custom.title}
                            onChange={(e) => {
                              const v = e.target.value;
                              mutateDraft((prev) => ({
                                ...prev,
                                yasamBecerileri: {
                                  ...prev.yasamBecerileri,
                                  customCompetencies: prev.yasamBecerileri.customCompetencies.map((item) =>
                                    item.id === custom.id ? { ...item, title: v } : item
                                  ),
                                },
                              }));
                            }}
                            className={`${inputClass} font-bold`}
                          />
                        </div>
                        <div className="lg:col-span-5">
                          <input
                            type="text"
                            value={custom.summary}
                            onChange={(e) => {
                              const v = e.target.value;
                              mutateDraft((prev) => ({
                                ...prev,
                                yasamBecerileri: {
                                  ...prev.yasamBecerileri,
                                  customCompetencies: prev.yasamBecerileri.customCompetencies.map((item) =>
                                    item.id === custom.id ? { ...item, summary: v } : item
                                  ),
                                },
                              }));
                            }}
                            className={inputClass}
                          />
                        </div>
                        <div className="lg:col-span-2 flex items-center gap-1.5">
                          <input
                            type="text"
                            value={custom.durationMinutes}
                            onChange={(e) => {
                              const v = e.target.value;
                              mutateDraft((prev) => ({
                                ...prev,
                                yasamBecerileri: {
                                  ...prev.yasamBecerileri,
                                  customCompetencies: prev.yasamBecerileri.customCompetencies.map((item) =>
                                    item.id === custom.id ? { ...item, durationMinutes: v } : item
                                  ),
                                },
                              }));
                            }}
                            className={inputClass}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              mutateDraft((prev) => ({
                                ...prev,
                                yasamBecerileri: {
                                  ...prev.yasamBecerileri,
                                  customCompetencies: prev.yasamBecerileri.customCompetencies.filter(
                                    (item) => item.id !== custom.id
                                  ),
                                },
                              }));
                            }}
                            title="Özel maddeyi sil"
                            className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>

            {/* Add New Custom Competency */}
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 space-y-3">
              <div className="text-xs font-extrabold text-slate-700">
                Seçili Kategoriye Yeni Yeterlilik Ekle ({YASAM_CATEGORIES.find((c) => c.id === selectedYasamCategory)?.title})
              </div>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                <input
                  type="text"
                  value={newCompTitle}
                  onChange={(e) => setNewCompTitle(e.target.value)}
                  placeholder="Yeterlilik başlığı (Örn: Günlük kitap okuma saatini korur)"
                  className={`${inputClass} md:col-span-4`}
                />
                <input
                  type="text"
                  value={newCompSummary}
                  onChange={(e) => setNewCompSummary(e.target.value)}
                  placeholder="Kısa açıklama"
                  className={`${inputClass} md:col-span-5`}
                />
                <input
                  type="text"
                  value={newCompDuration}
                  onChange={(e) => setNewCompDuration(e.target.value)}
                  placeholder="5–10 dk"
                  className={`${inputClass} md:col-span-1`}
                />
                <button
                  type="button"
                  onClick={() => {
                    const cleanTitle = newCompTitle.trim();
                    if (!cleanTitle) return;
                    const newItem = {
                      id: `custom_${selectedYasamCategory}_${Date.now()}`,
                      categoryId: selectedYasamCategory,
                      title: cleanTitle,
                      summary: newCompSummary.trim() || 'Okul tarafından eklenen yaşam becerisi maddesi.',
                      durationMinutes: newCompDuration.trim() || '5–10 dk',
                    };
                    mutateDraft((prev) => ({
                      ...prev,
                      yasamBecerileri: {
                        ...prev.yasamBecerileri,
                        customCompetencies: [...prev.yasamBecerileri.customCompetencies, newItem],
                      },
                    }));
                    setNewCompTitle('');
                    setNewCompSummary('');
                    setNewCompDuration('5–10 dk');
                  }}
                  className="md:col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                >
                  <Plus size={14} />
                  Ekle
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* 3. VERİ GİRİŞ MERKEZİ KRİTER AYARLARI                               */}
      {/* ================================================================== */}
      {activeSection === 'veri_giris' && (
        <div className="space-y-6">
          {/* Weekly Reading Target */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
                <BookOpen size={18} />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Haftalık Okuma Hedef Sayfa Eşiği</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Veri Giriş Merkezi Tablo 8 (Haftalık Okuma) için okul genelinde varsayılan haftalık hedef sayfa sayısı (varsayılan: 50 sayfa).
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <input
                type="number"
                min={5}
                max={1000}
                step={5}
                value={draft.veriGiris.weeklyTargetPages}
                onChange={(e) => {
                  const val = Math.max(5, Math.min(1000, Number(e.target.value) || 50));
                  mutateDraft((prev) => ({
                    ...prev,
                    veriGiris: { ...prev.veriGiris, weeklyTargetPages: val },
                  }));
                }}
                className="w-24 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-extrabold text-center text-slate-900 tabular-nums outline-none focus:border-blue-500 focus:bg-white"
              />
              <span className="text-xs font-bold text-slate-500">sayfa / hafta</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Temiz Sınıf 9 Criteria + 1-3 Rubric */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Temiz Sınıf Kriterleri & 1–3 Rubriği</h3>
                <p className="text-[11px] text-slate-500">Haftalık temiz sınıf tablosundaki maddeler ve puan açıklamaları</p>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {([1, 2, 3] as const).map((score) => (
                  <div key={score} className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 space-y-1">
                    <label className="block text-[10px] font-black text-slate-500 uppercase">
                      {score} Puan Etiketi
                    </label>
                    <input
                      type="text"
                      value={draft.veriGiris.temizSinifRubric[score]}
                      onChange={(e) => {
                        const v = e.target.value;
                        mutateDraft((prev) => ({
                          ...prev,
                          veriGiris: {
                            ...prev.veriGiris,
                            temizSinifRubric: { ...prev.veriGiris.temizSinifRubric, [score]: v },
                          },
                        }));
                      }}
                      className={inputClass}
                    />
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                {draft.veriGiris.temizSinifCriteria.map((crit, idx) => (
                  <div key={crit.id} className="flex items-center gap-2">
                    <span className="w-6 text-xs font-black text-slate-400 tabular-nums">{idx + 1}.</span>
                    <input
                      type="text"
                      value={crit.label}
                      onChange={(e) => {
                        const v = e.target.value;
                        mutateDraft((prev) => ({
                          ...prev,
                          veriGiris: {
                            ...prev.veriGiris,
                            temizSinifCriteria: prev.veriGiris.temizSinifCriteria.map((c) =>
                              c.id === crit.id ? { ...c, label: v } : c
                            ),
                          },
                        }));
                      }}
                      className={inputClass}
                    />
                    {draft.veriGiris.temizSinifCriteria.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          mutateDraft((prev) => ({
                            ...prev,
                            veriGiris: {
                              ...prev.veriGiris,
                              temizSinifCriteria: prev.veriGiris.temizSinifCriteria.filter((c) => c.id !== crit.id),
                            },
                          }));
                        }}
                        title="Kriteri kaldır"
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                <input
                  type="text"
                  value={newTemizLabel}
                  onChange={(e) => setNewTemizLabel(e.target.value)}
                  placeholder="Yeni Temiz Sınıf kriteri ekle..."
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={() => {
                    const clean = newTemizLabel.trim();
                    if (!clean) return;
                    mutateDraft((prev) => ({
                      ...prev,
                      veriGiris: {
                        ...prev.veriGiris,
                        temizSinifCriteria: [
                          ...prev.veriGiris.temizSinifCriteria,
                          { id: `temiz_${Date.now()}`, label: clean },
                        ],
                      },
                    }));
                    setNewTemizLabel('');
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer shrink-0"
                >
                  <Plus size={14} />
                  Ekle
                </button>
              </div>
            </div>

            {/* Ders İçi Tutum 8 Criteria + 1-5 Rubric */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Ders İçi Tutum Kriterleri & 1–5 Rubriği</h3>
                <p className="text-[11px] text-slate-500">8 tutum kriteri ve 1–5 puanlama dereceleri</p>
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {([1, 2, 3, 4, 5] as const).map((score) => (
                  <div key={score} className="bg-slate-50 border border-slate-200 rounded-xl p-2 space-y-1">
                    <label className="block text-[10px] font-black text-slate-500 text-center">{score} Puan</label>
                    <input
                      type="text"
                      value={draft.veriGiris.tutumRubric[score]}
                      onChange={(e) => {
                        const v = e.target.value;
                        mutateDraft((prev) => ({
                          ...prev,
                          veriGiris: {
                            ...prev.veriGiris,
                            tutumRubric: { ...prev.veriGiris.tutumRubric, [score]: v },
                          },
                        }));
                      }}
                      className="w-full bg-white border border-slate-200 rounded-lg px-1.5 py-1 text-[11px] font-semibold text-slate-800 text-center outline-none focus:border-blue-500"
                    />
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                {draft.veriGiris.tutumCriteria.map((crit, idx) => (
                  <div key={crit.id} className="grid grid-cols-12 gap-2 items-center">
                    <span className="col-span-1 text-xs font-black text-slate-400 tabular-nums">{idx + 1}.</span>
                    <input
                      type="text"
                      value={crit.label}
                      onChange={(e) => {
                        const v = e.target.value;
                        mutateDraft((prev) => ({
                          ...prev,
                          veriGiris: {
                            ...prev.veriGiris,
                            tutumCriteria: prev.veriGiris.tutumCriteria.map((c) =>
                              c.id === crit.id ? { ...c, label: v, shortLabel: v } : c
                            ),
                          },
                        }));
                      }}
                      className={`${inputClass} col-span-11`}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Skill Fields & Interest Options */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Beceri Alanları (Tablo 2)</h3>
                <p className="text-[11px] text-slate-500">4 temel beceri sütununun görünen adı ve örnek metinleri</p>
              </div>
              <div className="space-y-3">
                {draft.veriGiris.skillFields.map((field) => (
                  <div key={field.key} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      value={field.label}
                      onChange={(e) => {
                        const v = e.target.value;
                        mutateDraft((prev) => ({
                          ...prev,
                          veriGiris: {
                            ...prev.veriGiris,
                            skillFields: prev.veriGiris.skillFields.map((f) =>
                              f.key === field.key ? { ...f, label: v } : f
                            ),
                          },
                        }));
                      }}
                      className={`${inputClass} sm:col-span-4 font-bold`}
                    />
                    <input
                      type="text"
                      value={field.placeholder}
                      onChange={(e) => {
                        const v = e.target.value;
                        mutateDraft((prev) => ({
                          ...prev,
                          veriGiris: {
                            ...prev.veriGiris,
                            skillFields: prev.veriGiris.skillFields.map((f) =>
                              f.key === field.key ? { ...f, placeholder: v } : f
                            ),
                          },
                        }));
                      }}
                      className={`${inputClass} sm:col-span-8`}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">İlgi Alanı Seçenekleri (Tablo 4)</h3>
                <p className="text-[11px] text-slate-500">
                  Öğretmenlerin Belge & İlgi tablosunda hızlıca seçebileceği standart ilgi alanı önerileri
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {draft.veriGiris.interestOptions.map((opt) => (
                  <span
                    key={opt}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700"
                  >
                    <span>{opt}</span>
                    <button
                      type="button"
                      onClick={() => {
                        mutateDraft((prev) => ({
                          ...prev,
                          veriGiris: {
                            ...prev.veriGiris,
                            interestOptions: prev.veriGiris.interestOptions.filter((x) => x !== opt),
                          },
                        }));
                      }}
                      className="text-slate-400 hover:text-rose-600 cursor-pointer"
                      aria-label={`${opt} seçeneğini kaldır`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                <input
                  type="text"
                  value={newInterestOption}
                  onChange={(e) => setNewInterestOption(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const clean = newInterestOption.trim();
                      if (!clean) return;
                      mutateDraft((prev) => ({
                        ...prev,
                        veriGiris: {
                          ...prev.veriGiris,
                          interestOptions: Array.from(new Set([...prev.veriGiris.interestOptions, clean])),
                        },
                      }));
                      setNewInterestOption('');
                    }
                  }}
                  placeholder="Yeni ilgi alanı seçeneği ekle (Örn: Ebru Sanatı)..."
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={() => {
                    const clean = newInterestOption.trim();
                    if (!clean) return;
                    mutateDraft((prev) => ({
                      ...prev,
                      veriGiris: {
                        ...prev.veriGiris,
                        interestOptions: Array.from(new Set([...prev.veriGiris.interestOptions, clean])),
                      },
                    }));
                    setNewInterestOption('');
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer shrink-0"
                >
                  <Plus size={14} />
                  Ekle
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* 4. 100 PUANLIK PERFORMANS GÖSTERGELERİ AĞIRLIKLARI                  */}
      {/* ================================================================== */}
      {activeSection === 'holistic' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                12 Modül — 100 Puanlık Bütüncül Performans Dağılımı
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Kurumunuzda aktif olan projelere göre modül puan ağırlıklarını ayarlayabilirsiniz. Toplam tam 100 puan olmalıdır.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <span
                className={`px-3 py-1.5 rounded-xl text-xs font-black tabular-nums border ${
                  Math.abs(holisticSum - 100) < 0.05
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}
              >
                Toplam: {holisticSum} / 100 Puan
              </span>
              <button
                type="button"
                onClick={() => {
                  const rebalanced = rebalanceHolisticWeightsForActiveProjects(schoolActiveProjects);
                  mutateDraft((prev) => ({ ...prev, holisticWeights: rebalanced }));
                  setStatusMessage({
                    type: 'info',
                    text: 'Ağırlıklar okulunuzun aktif projelerine göre tam 100 puana dengelendi.',
                  });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold cursor-pointer"
              >
                <Wand2 size={14} />
                Aktif Projelere Göre Dengele
              </button>
              <button
                type="button"
                onClick={() => {
                  mutateDraft((prev) => ({ ...prev, holisticWeights: { ...DEFAULT_HOLISTIC_WEIGHTS } }));
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 text-xs font-bold cursor-pointer"
              >
                <RotateCcw size={13} />
                Standart (8-5-5-...)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {HOLISTIC_MODULE_META_LIST.map((mod) => {
              const isProjectActive = schoolActiveProjects.includes(mod.projectKey);
              const val = draft.holisticWeights[mod.id];
              const tagColor =
                mod.projectTag === 'ARİF'
                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                  : mod.projectTag === 'ALİM'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-purple-50 text-purple-700 border-purple-200';
              return (
                <div
                  key={mod.id}
                  className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 ${
                    isProjectActive ? 'bg-white border-slate-200' : 'bg-slate-50/70 border-slate-200/70 opacity-75'
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] font-black text-slate-400 tabular-nums">{mod.order}.</span>
                      <span className={`px-1.5 py-0.5 rounded border text-[10px] font-extrabold ${tagColor}`}>
                        {mod.projectTag}
                      </span>
                      {!isProjectActive && (
                        <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                          Proje Pasif
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-extrabold text-slate-800 truncate">{mod.label}</div>
                    <div className="text-[10px] text-slate-400">Varsayılan: {mod.defaultWeight} puan</div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      value={val}
                      onChange={(e) => {
                        const num = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                        mutateDraft((prev) => ({
                          ...prev,
                          holisticWeights: {
                            ...prev.holisticWeights,
                            [mod.id as HolisticModuleId]: num,
                          },
                        }));
                      }}
                      className="w-16 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs font-extrabold text-right text-slate-900 tabular-nums outline-none focus:border-blue-500 focus:bg-white"
                    />
                    <span className="text-[11px] font-bold text-slate-400">p</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* 5. REHBERLİK & KULÜPLER AYARLARI                                    */}
      {/* ================================================================== */}
      {activeSection === 'guidance_clubs' && (
        <div className="space-y-6">
          {/* Guidance Forms & Surveys Enable/Disable */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <ClipboardCheck size={16} className="text-blue-600" />
                  Okulda Aktif Rehberlik Anketleri ve Envanterler
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Pasif yapılan formlar yeni atama listelerinde gizlenir; öğrencilerin daha önce doldurduğu kayıtlar korunur.
                </p>
              </div>
              <div className="relative sm:w-64">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  value={guidanceSearch}
                  onChange={(e) => setGuidanceSearch(e.target.value)}
                  placeholder="Envanter veya anket ara..."
                  className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
              {filteredGuidanceForms.map((item) => {
                const isDisabled = draft.guidanceAndClubs.disabledGuidanceFormIds.includes(item.id);
                return (
                  <label
                    key={item.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 cursor-pointer transition-colors ${
                      isDisabled
                        ? 'bg-slate-50/70 border-slate-200 text-slate-400'
                        : 'bg-white border-slate-200 hover:border-blue-300 text-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{item.title}</div>
                      <div className="text-[10px] font-semibold text-slate-400">{item.group}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md ${
                          isDisabled
                            ? 'bg-slate-100 text-slate-500'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {isDisabled ? 'Pasif' : 'Aktif'}
                      </span>
                      <input
                        type="checkbox"
                        checked={!isDisabled}
                        onChange={() => {
                          mutateDraft((prev) => {
                            const list = prev.guidanceAndClubs.disabledGuidanceFormIds;
                            const next = list.includes(item.id)
                              ? list.filter((x) => x !== item.id)
                              : [...list, item.id];
                            return {
                              ...prev,
                              guidanceAndClubs: {
                                ...prev.guidanceAndClubs,
                                disabledGuidanceFormIds: next,
                              },
                            };
                          });
                        }}
                        className="w-4 h-4 rounded accent-blue-600 cursor-pointer"
                      />
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Bulk Social Clubs Advisor & Points Management */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Users size={16} className="text-blue-600" />
                  Sosyal Kulüpler — Toplu Danışman Öğretmen ve Puan Yönetimi
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Okuldaki tüm kulüplerin danışman öğretmenlerini ve varsayılan görev puanlarını tek listeden güncelleyin.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
                  <span className="text-[11px] font-bold text-slate-500">Varsayılan Puan:</span>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    value={draft.guidanceAndClubs.defaultClubTaskPoints}
                    onChange={(e) => {
                      const val = Math.max(0, Math.min(1000, Number(e.target.value) || 0));
                      mutateDraft((prev) => ({
                        ...prev,
                        guidanceAndClubs: { ...prev.guidanceAndClubs, defaultClubTaskPoints: val },
                      }));
                    }}
                    className="w-14 bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs font-extrabold text-right tabular-nums outline-none focus:border-blue-500"
                  />
                </div>
                <button
                  type="button"
                  disabled={clubDirtyIds.length === 0 || savingClubs}
                  onClick={() => void handleSaveClubsBulk()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                >
                  <Save size={14} />
                  {savingClubs
                    ? 'Kaydediliyor...'
                    : clubDirtyIds.length > 0
                    ? `Kulüpleri Kaydet (${clubDirtyIds.length})`
                    : 'Kulüpler Güncel'}
                </button>
              </div>
            </div>

            {(!socialClubs || socialClubs.length === 0) ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 py-10 text-center text-xs text-slate-500">
                Bu okulda henüz tanımlı sosyal kulüp veya çalışma grubu bulunmuyor.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold text-slate-500 uppercase tracking-wider">
                    <tr>
                      <th className="px-4 py-3">Kulüp / Grup Adı</th>
                      <th className="px-4 py-3 whitespace-nowrap">Üye / Görev</th>
                      <th className="px-4 py-3">Danışman Öğretmen</th>
                      <th className="px-4 py-3 text-right whitespace-nowrap">Görev Puanı</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {socialClubs.map((club: any) => {
                      const edit = clubEdits[club.id] || {
                        advisorTeacherId: String(club.advisorTeacherId || ''),
                        advisorTeacherName: String(club.advisorTeacherName || ''),
                        defaultTaskPoints:
                          typeof club.defaultTaskPoints === 'number'
                            ? club.defaultTaskPoints
                            : draft.guidanceAndClubs.defaultClubTaskPoints,
                      };
                      const isDirty = clubDirtyIds.includes(club.id);
                      return (
                        <tr key={club.id} className={isDirty ? 'bg-blue-50/30' : 'bg-white hover:bg-slate-50/70'}>
                          <td className="px-4 py-2.5 font-bold text-slate-900">
                            {club.name || 'İsimsiz Kulüp'}
                          </td>
                          <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap tabular-nums">
                            {(club.members || []).length} üye · {(club.tasks || []).length} görev
                          </td>
                          <td className="px-4 py-2.5 min-w-[210px]">
                            <select
                              value={edit.advisorTeacherId}
                              onChange={(e) => {
                                const tid = e.target.value;
                                const matched = schoolTeachers.find((t: any) => String(t.id) === tid);
                                setClubEdits((prev) => ({
                                  ...prev,
                                  [club.id]: {
                                    ...edit,
                                    advisorTeacherId: tid,
                                    advisorTeacherName: matched
                                      ? String(matched.name || matched.username || '')
                                      : '',
                                  },
                                }));
                                setClubDirtyIds((prev) =>
                                  prev.includes(club.id) ? prev : [...prev, club.id]
                                );
                              }}
                              className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-blue-500 cursor-pointer"
                            >
                              <option value="">— Danışman Seçiniz —</option>
                              {schoolTeachers.map((t: any) => (
                                <option key={t.id} value={String(t.id)}>
                                  {t.name || t.username}
                                  {t.branch ? ` (${t.branch})` : ''}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <input
                              type="number"
                              min={0}
                              max={1000}
                              value={edit.defaultTaskPoints}
                              onChange={(e) => {
                                const pts = Math.max(0, Math.min(1000, Number(e.target.value) || 0));
                                setClubEdits((prev) => ({
                                  ...prev,
                                  [club.id]: { ...edit, defaultTaskPoints: pts },
                                }));
                                setClubDirtyIds((prev) =>
                                  prev.includes(club.id) ? prev : [...prev, club.id]
                                );
                              }}
                              className="w-20 bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs font-extrabold text-right tabular-nums outline-none focus:border-blue-500"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Footer Info */}
      {draft.updatedAt && (
        <div className="text-[11px] text-slate-400 text-right">
          Son güncelleme: <span className="font-semibold text-slate-600">{new Date(draft.updatedAt).toLocaleString('tr-TR')}</span>
          {draft.updatedBy ? ` • ${draft.updatedBy}` : ''}
        </div>
      )}
    </div>
  );
};
