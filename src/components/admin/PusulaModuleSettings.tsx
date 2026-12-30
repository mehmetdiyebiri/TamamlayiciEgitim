import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Compass,
  Edit3,
  FileText,
  Library,
  Plus,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { PUSULA_ALL_CURRICULUMS, PUSULA_RESOURCE_POOL } from '../../data/pusulaCurriculum';
import {
  DEFAULT_COACHING_TOPIC_TEMPLATES,
  DEFAULT_WEEKLY_QUESTION_TARGETS,
  PUSULA_CURRICULUM_CATEGORIES,
  PUSULA_GRADE_KEYS,
  PUSULA_POOL_CATEGORIES,
  PUSULA_RESOURCE_LEVELS,
  createDefaultPusulaModuleSettings,
  fetchPusulaModuleSettingsFresh,
  makeTopicRenameKey,
  mergePusulaModuleSettings,
  savePusulaModuleSettings,
  type PusulaCustomResource,
  type PusulaCustomTopic,
  type PusulaModuleSettings as PusulaModuleSettingsType,
  type PusulaPoolCategory,
  type PusulaResourceLevel,
} from '../../utils/pusulaModuleSettingsService';
import { SaveStatusBadge, type FormSaveStatus } from '../ui/SaveStatusBadge';

type PusulaSettingsSectionId = 'curriculum' | 'exams' | 'coaching';

interface PusulaModuleSettingsProps {
  state: any;
  actions: any;
}

export const PusulaModuleSettings: React.FC<PusulaModuleSettingsProps> = ({ state, actions }) => {
  const { activeSchoolId = 'default', currentUser, pusulaModuleSettings } = state;

  const [activeSection, setActiveSection] = useState<PusulaSettingsSectionId>('curriculum');
  const [draft, setDraft] = useState<PusulaModuleSettingsType>(() =>
    mergePusulaModuleSettings(pusulaModuleSettings)
  );
  const [saveStatus, setSaveStatus] = useState<FormSaveStatus>('saved');
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [loadingRemote, setLoadingRemote] = useState(false);

  // Section 1: Curriculum & Resource Pool local UI states
  const [currSubTab, setCurrSubTab] = useState<'topics' | 'resources'>('topics');
  const [selectedCategory, setSelectedCategory] = useState<string>(
    PUSULA_CURRICULUM_CATEGORIES.includes('LGS') ? 'LGS' : PUSULA_CURRICULUM_CATEGORIES[0] || '5. Sınıf'
  );
  const [selectedSubject, setSelectedSubject] = useState<string>('Matematik');
  const [newTopicName, setNewTopicName] = useState('');
  const [newTopicGroup, setNewTopicGroup] = useState('Okul Özel');
  const [topicSearch, setTopicSearch] = useState('');
  const [editingRenameKey, setEditingRenameKey] = useState<string | null>(null);
  const [editingRenameVal, setEditingRenameVal] = useState('');

  const [resPoolCategory, setResPoolCategory] = useState<PusulaPoolCategory>('Ortaokul');
  const [resSubject, setResSubject] = useState<string>('Matematik');
  const [resLevel, setResLevel] = useState<PusulaResourceLevel>('Orta');
  const [resBookName, setResBookName] = useState('');
  const [editingResourceId, setEditingResourceId] = useState<string | null>(null);

  // Section 3: Coaching template input
  const [newTemplateText, setNewTemplateText] = useState('');

  useEffect(() => {
    let active = true;
    setLoadingRemote(true);
    fetchPusulaModuleSettingsFresh(activeSchoolId)
      .then((loaded) => {
        if (!active) return;
        setDraft(loaded);
        actions?.setPusulaModuleSettings?.(loaded);
        setSaveStatus('saved');
      })
      .finally(() => {
        if (active) setLoadingRemote(false);
      });
    return () => {
      active = false;
    };
  }, [activeSchoolId]);

  const markDirty = (updater: (prev: PusulaModuleSettingsType) => PusulaModuleSettingsType) => {
    setDraft((prev) => updater(prev));
    setSaveStatus('unsaved');
    setStatusMessage(null);
  };

  const handleSaveAll = async () => {
    setSaveStatus('saving');
    setStatusMessage(null);
    try {
      const saved = await savePusulaModuleSettings(
        activeSchoolId,
        draft,
        currentUser?.name || currentUser?.username || 'Yönetici'
      );
      setDraft(saved);
      actions?.setPusulaModuleSettings?.(saved);
      setSaveStatus('saved');
      setStatusMessage({
        type: 'success',
        text: 'Pusula modül ayarları kaydedildi ve tüm Pusula ekranlarına uygulandı.',
      });
      actions?.showToast?.('Pusula modül ayarları kaydedildi.', 'success');
    } catch (err) {
      console.error('[PusulaModuleSettings] save error:', err);
      setSaveStatus('error');
      setStatusMessage({
        type: 'error',
        text: 'Ayarlar kaydedilirken bir hata oluştu. Lütfen tekrar deneyin.',
      });
      actions?.showToast?.('Pusula ayarları kaydedilemedi.', 'error');
    }
  };

  const handleResetSection = (section: PusulaSettingsSectionId) => {
    const defaults = createDefaultPusulaModuleSettings();
    markDirty((prev) => {
      if (section === 'curriculum') return { ...prev, curriculum: defaults.curriculum };
      if (section === 'exams') return { ...prev, exams: defaults.exams };
      return { ...prev, coaching: defaults.coaching };
    });
    setStatusMessage({
      type: 'info',
      text: 'Seçili bölüm varsayılan değerlere döndürüldü. Kalıcı olması için Kaydet butonuna basın.',
    });
  };

  // Available subjects for selected curriculum category
  const curriculumSubjects = useMemo(() => {
    const builtIn = Object.keys(PUSULA_ALL_CURRICULUMS[selectedCategory] || {});
    const customSubs = draft.curriculum.customTopics
      .filter((t) => t.category === selectedCategory)
      .map((t) => t.subject);
    return Array.from(new Set([...builtIn, ...customSubs]));
  }, [selectedCategory, draft.curriculum.customTopics]);

  useEffect(() => {
    if (curriculumSubjects.length > 0 && !curriculumSubjects.includes(selectedSubject)) {
      setSelectedSubject(curriculumSubjects[0]);
    }
  }, [curriculumSubjects, selectedSubject]);

  const resourceSubjects = useMemo(() => {
    const builtIn = Object.keys(PUSULA_RESOURCE_POOL[resPoolCategory] || {});
    const customSubs = draft.curriculum.customResources
      .filter((r) => r.poolCategory === resPoolCategory)
      .map((r) => r.subject);
    return Array.from(new Set([...builtIn, ...customSubs]));
  }, [resPoolCategory, draft.curriculum.customResources]);

  // Built-in topics + custom topics for selected category/subject
  const activeTopics = useMemo(() => {
    const q = topicSearch.trim().toLocaleLowerCase('tr-TR');
    const builtIn = (PUSULA_ALL_CURRICULUMS[selectedCategory]?.[selectedSubject]?.topics || []).map(
      (t) => {
        const key = makeTopicRenameKey(selectedCategory, selectedSubject, t.name);
        return {
          key,
          originalName: t.name,
          displayName: draft.curriculum.topicRenames[key] || t.name,
          isRenamed: Boolean(draft.curriculum.topicRenames[key]),
          group: t.group || 'Müfredat',
          isCustom: false,
          customId: undefined as string | undefined,
        };
      }
    );
    const custom = draft.curriculum.customTopics
      .filter((t) => t.category === selectedCategory && t.subject === selectedSubject)
      .map((t) => ({
        key: t.id,
        originalName: t.name,
        displayName: t.name,
        isRenamed: false,
        group: t.group || 'Okul Özel',
        isCustom: true,
        customId: t.id,
      }));
    const merged = [...builtIn, ...custom];
    if (!q) return merged;
    return merged.filter((item) => item.displayName.toLocaleLowerCase('tr-TR').includes(q));
  }, [selectedCategory, selectedSubject, draft.curriculum, topicSearch]);

  const handleAddTopic = () => {
    const name = newTopicName.trim();
    if (!name || !selectedCategory || !selectedSubject) {
      setStatusMessage({ type: 'error', text: 'Lütfen konu başlığını girin.' });
      return;
    }
    const next: PusulaCustomTopic = {
      id: `pt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      category: selectedCategory,
      subject: selectedSubject,
      name,
      group: newTopicGroup.trim() || 'Okul Özel',
    };
    markDirty((prev) => ({
      ...prev,
      curriculum: {
        ...prev.curriculum,
        customTopics: [...prev.curriculum.customTopics, next],
      },
    }));
    setNewTopicName('');
  };

  const handleSaveRename = (renameKey: string) => {
    const clean = editingRenameVal.trim();
    markDirty((prev) => {
      const nextRenames = { ...prev.curriculum.topicRenames };
      if (!clean) {
        delete nextRenames[renameKey];
      } else {
        nextRenames[renameKey] = clean;
      }
      return {
        ...prev,
        curriculum: {
          ...prev.curriculum,
          topicRenames: nextRenames,
        },
      };
    });
    setEditingRenameKey(null);
    setEditingRenameVal('');
  };

  const handleAddOrUpdateResource = () => {
    const bookName = resBookName.trim();
    const subject = resSubject.trim();
    if (!bookName || !subject) {
      setStatusMessage({ type: 'error', text: 'Ders ve kitap adı alanları zorunludur.' });
      return;
    }
    markDirty((prev) => {
      if (editingResourceId) {
        return {
          ...prev,
          curriculum: {
            ...prev.curriculum,
            customResources: prev.curriculum.customResources.map((r) =>
              r.id === editingResourceId
                ? { ...r, poolCategory: resPoolCategory, subject, level: resLevel, bookName }
                : r
            ),
          },
        };
      }
      const next: PusulaCustomResource = {
        id: `pr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        poolCategory: resPoolCategory,
        subject,
        level: resLevel,
        bookName,
      };
      return {
        ...prev,
        curriculum: {
          ...prev.curriculum,
          customResources: [next, ...prev.curriculum.customResources],
        },
      };
    });
    setResBookName('');
    setEditingResourceId(null);
  };

  const handleAddTemplate = () => {
    const val = newTemplateText.trim();
    if (!val) return;
    if (
      draft.coaching.coachingTopicTemplates.some(
        (t) => t.toLocaleLowerCase('tr-TR') === val.toLocaleLowerCase('tr-TR')
      )
    ) {
      setStatusMessage({ type: 'info', text: 'Bu görüşme başlığı şablonu zaten mevcut.' });
      return;
    }
    markDirty((prev) => ({
      ...prev,
      coaching: {
        ...prev.coaching,
        coachingTopicTemplates: [...prev.coaching.coachingTopicTemplates, val],
      },
    }));
    setNewTemplateText('');
  };

  const sections: Array<{
    id: PusulaSettingsSectionId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string;
  }> = [
    {
      id: 'curriculum',
      label: 'Konu & Kaynak Havuzu',
      icon: Library,
      badge:
        draft.curriculum.customTopics.length + draft.curriculum.customResources.length > 0
          ? `${draft.curriculum.customTopics.length + draft.curriculum.customResources.length}`
          : undefined,
    },
    {
      id: 'exams',
      label: 'Deneme & Yazılı Analizi',
      icon: BarChart3,
      badge: `≤${draft.exams.lowScoreWarningThreshold}`,
    },
    {
      id: 'coaching',
      label: 'Çalışma Planı & Koçluk',
      icon: ClipboardList,
      badge: `${draft.coaching.coachingTopicTemplates.length}`,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-purple-200/80 shadow-sm p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="w-9 h-9 rounded-xl bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-600 shrink-0">
                <Compass className="w-5 h-5" />
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">Pusula Modül Ayarları</h2>
              <SaveStatusBadge status={saveStatus} />
            </div>
            <p className="text-xs sm:text-sm text-slate-500 pl-0 sm:pl-11">
              Müfredat konu başlıklarını, okul kaynak kitap havuzunu, deneme/yazılı analiz eşiklerini ve
              haftalık koçluk hedeflerini okulunuza özel yapılandırın.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            <button
              type="button"
              onClick={() => handleResetSection(activeSection)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 text-xs font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Bölümü Sıfırla
            </button>
            <button
              type="button"
              onClick={handleSaveAll}
              disabled={saveStatus === 'saving' || loadingRemote}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 text-white text-xs sm:text-sm font-semibold hover:bg-purple-700 disabled:opacity-60 transition-colors shadow-sm cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saveStatus === 'saving' ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
            </button>
          </div>
        </div>

        {statusMessage && (
          <div
            className={`mt-4 flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-medium border ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : statusMessage.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : 'bg-purple-50 border-purple-200 text-purple-800'
            }`}
          >
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}

        {/* Section Tabs */}
        <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
          {sections.map((sec) => {
            const Icon = sec.icon;
            const active = activeSection === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveSection(sec.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer border ${
                  active
                    ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-purple-50 hover:text-purple-700 hover:border-purple-200'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{sec.label}</span>
                {sec.badge && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-white text-slate-500 border border-slate-200'
                    }`}
                  >
                    {sec.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* SECTION 1: KONU & KAYNAK HAVUZU */}
      {activeSection === 'curriculum' && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setCurrSubTab('topics')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                currSubTab === 'topics'
                  ? 'bg-purple-700 text-white border-purple-700'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-purple-50'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              Müfredat Konu Başlıkları
            </button>
            <button
              type="button"
              onClick={() => setCurrSubTab('resources')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                currSubTab === 'resources'
                  ? 'bg-purple-700 text-white border-purple-700'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-purple-50'
              }`}
            >
              <Library className="w-3.5 h-3.5" />
              Kaynak Kitap Havuzu ({draft.curriculum.customResources.length} özel)
            </button>
          </div>

          {currSubTab === 'topics' && (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-800">
                    5–12. Sınıf / Sınav Müfredatı Konu Yönetimi
                  </h3>
                  <p className="text-xs text-slate-500">
                    Mevcut konuları yeniden adlandırabilir veya okulunuza özel yeni konu başlıkları
                    ekleyebilirsiniz.
                  </p>
                </div>
                <span className="text-xs font-semibold text-purple-700 bg-purple-50 px-2.5 py-1 rounded-lg border border-purple-100 w-fit">
                  {activeTopics.length} konu
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 p-4 rounded-xl bg-purple-50/50 border border-purple-100">
                <div className="md:col-span-3">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Seviye / Sınav Grubu
                  </label>
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-purple-200 bg-white text-xs font-semibold text-slate-800"
                  >
                    {PUSULA_CURRICULUM_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-3">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Ders</label>
                  <select
                    value={selectedSubject}
                    onChange={(e) => setSelectedSubject(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-purple-200 bg-white text-xs font-semibold text-slate-800"
                  >
                    {curriculumSubjects.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-4">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Yeni Okul Özel Konu
                  </label>
                  <input
                    type="text"
                    value={newTopicName}
                    onChange={(e) => setNewTopicName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddTopic();
                      }
                    }}
                    placeholder="Örn: Tekrar ve Yeni Nesil Soru Kampı"
                    className="w-full px-3 py-2 rounded-xl border border-purple-200 bg-white text-xs"
                  />
                </div>
                <div className="md:col-span-2 flex items-end">
                  <button
                    type="button"
                    onClick={handleAddTopic}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-purple-600 text-white text-xs font-semibold hover:bg-purple-700 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Konu Ekle
                  </button>
                </div>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={topicSearch}
                  onChange={(e) => setTopicSearch(e.target.value)}
                  placeholder="Konu başlığında ara..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {activeTopics.map((item) => (
                  <div
                    key={item.key}
                    className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 p-3 rounded-xl border transition-colors ${
                      item.isCustom
                        ? 'bg-purple-50/60 border-purple-200'
                        : item.isRenamed
                        ? 'bg-amber-50/50 border-amber-200'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    {editingRenameKey === item.key ? (
                      <div className="flex-1 flex items-center gap-2">
                        <input
                          type="text"
                          value={editingRenameVal}
                          onChange={(e) => setEditingRenameVal(e.target.value)}
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-purple-300 bg-white text-xs font-semibold"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveRename(item.key)}
                          className="px-2.5 py-1.5 rounded-lg bg-purple-600 text-white text-xs font-semibold cursor-pointer"
                        >
                          Uygula
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingRenameKey(null)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-600 text-xs font-semibold cursor-pointer"
                        >
                          İptal
                        </button>
                      </div>
                    ) : (
                      <div className="min-w-0 flex items-center gap-2 flex-wrap">
                        <span className="text-xs sm:text-sm font-semibold text-slate-800">
                          {item.displayName}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            item.isCustom
                              ? 'bg-purple-100 text-purple-700'
                              : item.isRenamed
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {item.isCustom ? 'Okul Özel' : item.isRenamed ? 'Düzenlendi' : item.group}
                        </span>
                      </div>
                    )}

                    {editingRenameKey !== item.key && (
                      <div className="flex items-center gap-1 shrink-0">
                        {item.isCustom ? (
                          <button
                            type="button"
                            onClick={() =>
                              markDirty((prev) => ({
                                ...prev,
                                curriculum: {
                                  ...prev.curriculum,
                                  customTopics: prev.curriculum.customTopics.filter(
                                    (t) => t.id !== item.customId
                                  ),
                                },
                              }))
                            }
                            aria-label={`${item.displayName} konusunu sil`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingRenameKey(item.key);
                              setEditingRenameVal(item.displayName);
                            }}
                            aria-label={`${item.displayName} konusunu düzenle`}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-purple-700 hover:bg-purple-50 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            Düzenle
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {currSubTab === 'resources' && (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-800">Okul Kaynak Kitap Havuzu</h3>
                <p className="text-xs text-slate-500">
                  Eklediğiniz kaynak kitaplar Pusula Konu & Kaynak Takibi ekranındaki öneri havuzunda
                  ilgili ders ve seviyede otomatik görünür.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 p-4 rounded-xl bg-purple-50/50 border border-purple-100">
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Kademe</label>
                  <select
                    value={resPoolCategory}
                    onChange={(e) => setResPoolCategory(e.target.value as PusulaPoolCategory)}
                    className="w-full px-2.5 py-2 rounded-xl border border-purple-200 bg-white text-xs font-semibold"
                  >
                    {PUSULA_POOL_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-3">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Ders</label>
                  <input
                    list="pusula-resource-subjects"
                    value={resSubject}
                    onChange={(e) => setResSubject(e.target.value)}
                    placeholder="Örn: Matematik"
                    className="w-full px-3 py-2 rounded-xl border border-purple-200 bg-white text-xs"
                  />
                  <datalist id="pusula-resource-subjects">
                    {resourceSubjects.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Seviye</label>
                  <select
                    value={resLevel}
                    onChange={(e) => setResLevel(e.target.value as PusulaResourceLevel)}
                    className="w-full px-2.5 py-2 rounded-xl border border-purple-200 bg-white text-xs font-semibold"
                  >
                    {PUSULA_RESOURCE_LEVELS.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-3">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Kitap Adı</label>
                  <input
                    type="text"
                    value={resBookName}
                    onChange={(e) => setResBookName(e.target.value)}
                    placeholder="Örn: Kurumsal Deneme Soru Bankası"
                    className="w-full px-3 py-2 rounded-xl border border-purple-200 bg-white text-xs"
                  />
                </div>
                <div className="md:col-span-2 flex items-end gap-1.5">
                  <button
                    type="button"
                    onClick={handleAddOrUpdateResource}
                    className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-purple-600 text-white text-xs font-semibold hover:bg-purple-700 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {editingResourceId ? 'Güncelle' : 'Ekle'}
                  </button>
                  {editingResourceId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingResourceId(null);
                        setResBookName('');
                      }}
                      className="px-2 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-600 cursor-pointer"
                    >
                      İptal
                    </button>
                  )}
                </div>
              </div>

              {draft.curriculum.customResources.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                  Henüz okula özel kaynak kitap eklenmemiş. Varsayılan kaynak kitap havuzu aktiftir.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {draft.curriculum.customResources.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-white hover:border-purple-200"
                    >
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                          {r.bookName}
                        </div>
                        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                          <span className="px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 text-[10px] font-bold">
                            {r.poolCategory}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">
                            {r.subject}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              r.level === 'Kolay'
                                ? 'bg-emerald-50 text-emerald-700'
                                : r.level === 'Zor'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {r.level}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingResourceId(r.id);
                            setResPoolCategory(r.poolCategory);
                            setResSubject(r.subject);
                            setResLevel(r.level);
                            setResBookName(r.bookName);
                          }}
                          className="px-2 py-1 rounded-lg text-[11px] font-semibold text-purple-700 hover:bg-purple-50 cursor-pointer"
                        >
                          Düzenle
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            markDirty((prev) => ({
                              ...prev,
                              curriculum: {
                                ...prev.curriculum,
                                customResources: prev.curriculum.customResources.filter(
                                  (x) => x.id !== r.id
                                ),
                              },
                            }))
                          }
                          aria-label={`${r.bookName} kaynağını sil`}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* SECTION 2: DENEME & YAZILI ANALİZİ */}
      {activeSection === 'exams' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-purple-600" />
                Deneme Uyarı & Girdi–Çıktı Eşikleri
              </h3>
              <div className="space-y-3">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-slate-800">
                      Düşük Puan / Optik Kaydırma Uyarı Eşiği
                    </p>
                    <p className="text-[11px] text-slate-500">Varsayılan: 220 puan ve altı</p>
                  </div>
                  <input
                    type="number"
                    min={100}
                    max={450}
                    value={draft.exams.lowScoreWarningThreshold}
                    onChange={(e) =>
                      markDirty((prev) => ({
                        ...prev,
                        exams: {
                          ...prev.exams,
                          lowScoreWarningThreshold: Math.max(
                            100,
                            Math.min(450, Number(e.target.value) || 220)
                          ),
                        },
                      }))
                    }
                    className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-bold text-right text-slate-900"
                  />
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-slate-800">
                      Girdi–Çıktı Değerlendirme Deneme Sayısı
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Sene başı ilk N deneme / güncel son N deneme (Varsayılan: 2)
                    </p>
                  </div>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={draft.exams.inputOutputCount}
                    onChange={(e) =>
                      markDirty((prev) => ({
                        ...prev,
                        exams: {
                          ...prev.exams,
                          inputOutputCount: Math.max(1, Math.min(10, Number(e.target.value) || 2)),
                        },
                      }))
                    }
                    className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-bold text-right text-slate-900"
                  />
                </div>

                <div className="p-3.5 rounded-xl bg-purple-50/50 border border-purple-100 space-y-2.5">
                  <p className="text-xs font-bold text-purple-900">
                    4. Akademik Süreç (1–3 Puan) Otomatik Hesaplama Eşikleri
                  </p>
                  <p className="text-[11px] text-slate-600">
                    Net değişimi bu eşiğin üzerindeyse <strong>3 puan (Yükseliş)</strong>, altındaysa{' '}
                    <strong>1 puan (Düşüş)</strong>, arada ise <strong>2 puan (Nötr)</strong> önerilir.
                  </p>
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                        Nötr Net Eşiği (± Net)
                      </label>
                      <input
                        type="number"
                        step="0.05"
                        min={0}
                        max={10}
                        value={draft.exams.academicScoreNetEps}
                        onChange={(e) =>
                          markDirty((prev) => ({
                            ...prev,
                            exams: {
                              ...prev.exams,
                              academicScoreNetEps: Math.max(
                                0,
                                Math.min(10, Number(e.target.value) || 0)
                              ),
                            },
                          }))
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-purple-200 bg-white text-xs font-bold text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                        Nötr Puan Eşiği (± Puan)
                      </label>
                      <input
                        type="number"
                        step="0.05"
                        min={0}
                        max={50}
                        value={draft.exams.academicScorePointEps}
                        onChange={(e) =>
                          markDirty((prev) => ({
                            ...prev,
                            exams: {
                              ...prev.exams,
                              academicScorePointEps: Math.max(
                                0,
                                Math.min(50, Number(e.target.value) || 0)
                              ),
                            },
                          }))
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-purple-200 bg-white text-xs font-bold text-slate-900"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <FileText className="w-4 h-4 text-purple-600" />
                Yazılı Sınav Analizi A4 PDF Başlık & İmza Bloğu
              </h3>
              <p className="text-xs text-slate-500">
                Boş bırakılan alanlarda mevcut okul adı ve yönetici bilgileri varsayılan olarak kullanılır.
              </p>
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    PDF Üst Başlığı (Kurum / Rapor Adı)
                  </label>
                  <input
                    type="text"
                    value={draft.exams.pdfHeaderTitle}
                    onChange={(e) =>
                      markDirty((prev) => ({
                        ...prev,
                        exams: { ...prev.exams, pdfHeaderTitle: e.target.value },
                      }))
                    }
                    placeholder="Örn: T.C. ... İmam Hatip Ortaokulu Müdürlüğü"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    PDF Alt Başlık Notu
                  </label>
                  <input
                    type="text"
                    value={draft.exams.pdfHeaderSubtitle}
                    onChange={(e) =>
                      markDirty((prev) => ({
                        ...prev,
                        exams: { ...prev.exams, pdfHeaderSubtitle: e.target.value },
                      }))
                    }
                    placeholder="Örn: Ölçme ve Değerlendirme Zümre Raporu"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Varsayılan Okul Müdürü
                    </label>
                    <input
                      type="text"
                      value={draft.exams.defaultPrincipalName}
                      onChange={(e) =>
                        markDirty((prev) => ({
                          ...prev,
                          exams: { ...prev.exams, defaultPrincipalName: e.target.value },
                        }))
                      }
                      placeholder="Ad Soyad"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Varsayılan Müdür Yardımcısı
                    </label>
                    <input
                      type="text"
                      value={draft.exams.defaultVicePrincipalName}
                      onChange={(e) =>
                        markDirty((prev) => ({
                          ...prev,
                          exams: { ...prev.exams, defaultVicePrincipalName: e.target.value },
                        }))
                      }
                      placeholder="Ad Soyad (isteğe bağlı)"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: ÇALIŞMA PLANI & KOÇLUK */}
      {activeSection === 'coaching' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Weekly question targets by grade */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-purple-600" />
                  Sınıf Seviyesine Göre Haftalık Hedef Soru Sayısı
                </h3>
                <p className="text-xs text-slate-500">
                  Öğrenciler için haftalık hedef soru alanı bu sınıf varsayılanlarını temel alır.
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {PUSULA_GRADE_KEYS.map((g) => (
                  <div
                    key={g}
                    className="p-3 rounded-xl bg-purple-50/40 border border-purple-100 space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-purple-900">{g}. Sınıf</span>
                      <span className="text-[10px] text-slate-400">
                        {DEFAULT_WEEKLY_QUESTION_TARGETS[g]}
                      </span>
                    </div>
                    <input
                      type="number"
                      min={20}
                      max={5000}
                      step={10}
                      value={draft.coaching.weeklyQuestionTargets[g]}
                      onChange={(e) =>
                        markDirty((prev) => ({
                          ...prev,
                          coaching: {
                            ...prev.coaching,
                            weeklyQuestionTargets: {
                              ...prev.coaching.weeklyQuestionTargets,
                              [g]: Math.max(20, Math.min(5000, Number(e.target.value) || 20)),
                            },
                          },
                        }))
                      }
                      className="w-full px-2 py-1.5 rounded-lg border border-purple-200 bg-white text-xs font-bold text-slate-900 text-right"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* 4-point plan score thresholds */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-800">
                  Çalışma Planı 4 Puanlık Değerlendirme Eşikleri
                </h3>
                <p className="text-xs text-slate-500">
                  Haftalık görev tamamlama yüzdesine göre 4 puanlık performans düzeyi etiketlerini
                  belirleyin.
                </p>
              </div>
              <div className="space-y-3">
                {[
                  {
                    key: 'excellentMinPct' as const,
                    label: 'Çok İyi (3,60 – 4,00 puan)',
                    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                    hint: 'Varsayılan: %90 ve üzeri',
                  },
                  {
                    key: 'goodMinPct' as const,
                    label: 'İyi (3,00 – 3,59 puan)',
                    badge: 'bg-blue-50 text-blue-700 border-blue-200',
                    hint: 'Varsayılan: %75 ve üzeri',
                  },
                  {
                    key: 'developingMinPct' as const,
                    label: 'Gelişmekte (2,00 – 2,99 puan)',
                    badge: 'bg-amber-50 text-amber-700 border-amber-200',
                    hint: 'Varsayılan: %50 ve üzeri (altı Destek Gerekli)',
                  },
                ].map((row) => (
                  <div
                    key={row.key}
                    className={`flex items-center justify-between gap-3 p-3 rounded-xl border ${row.badge}`}
                  >
                    <div>
                      <p className="text-xs font-bold">{row.label}</p>
                      <p className="text-[11px] opacity-80">{row.hint}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="text-xs font-bold">%</span>
                      <input
                        type="number"
                        min={10}
                        max={100}
                        value={draft.coaching.planScoreThresholds[row.key]}
                        onChange={(e) =>
                          markDirty((prev) => ({
                            ...prev,
                            coaching: {
                              ...prev.coaching,
                              planScoreThresholds: {
                                ...prev.coaching.planScoreThresholds,
                                [row.key]: Math.max(10, Math.min(100, Number(e.target.value) || 50)),
                              },
                            },
                          }))
                        }
                        className="w-16 px-2 py-1 rounded-lg border border-current/20 bg-white text-slate-900 text-xs font-bold text-right"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Standard coaching session topic templates */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-purple-600" />
                  Koçluk Seansı Standart Görüşme Başlık Şablonları
                </h3>
                <p className="text-xs text-slate-500">
                  Öğretmenler Koçluk Görüşmeleri ekranında yeni not oluştururken bu şablonları tek
                  tıkla seçebilir.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  markDirty((prev) => ({
                    ...prev,
                    coaching: {
                      ...prev.coaching,
                      coachingTopicTemplates: [...DEFAULT_COACHING_TOPIC_TEMPLATES],
                    },
                  }))
                }
                className="text-xs font-semibold text-purple-700 hover:underline cursor-pointer w-fit"
              >
                Varsayılanları Yükle
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={newTemplateText}
                onChange={(e) => setNewTemplateText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddTemplate();
                  }
                }}
                placeholder="Örn: Ara Tatil Çalışma Kampı Planlaması"
                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
              <button
                type="button"
                onClick={handleAddTemplate}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 text-white text-xs font-semibold hover:bg-purple-700 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Şablon Ekle
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {draft.coaching.coachingTopicTemplates.map((tpl, idx) => (
                <div
                  key={`${tpl}_${idx}`}
                  className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200"
                >
                  <span className="text-xs font-semibold text-slate-800">{tpl}</span>
                  <button
                    type="button"
                    onClick={() =>
                      markDirty((prev) => ({
                        ...prev,
                        coaching: {
                          ...prev.coaching,
                          coachingTopicTemplates: prev.coaching.coachingTopicTemplates.filter(
                            (_, i) => i !== idx
                          ),
                        },
                      }))
                    }
                    aria-label={`${tpl} şablonunu sil`}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
