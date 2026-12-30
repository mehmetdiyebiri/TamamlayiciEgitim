import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Edit3,
  GraduationCap,
  HelpCircle,
  Languages,
  Plus,
  RotateCcw,
  Save,
  ScrollText,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { HADIS_CATEGORIES, HADIS_CATEGORY_META, RAHLE_60_HADITHS } from '../../data/rahleHadisData';
import { DINI_QUIZ_CATEGORIES, RAHLE_DINI_QUIZ_QUESTIONS } from '../../data/rahleDiniQuizData';
import { RAHLE_ARABIC_PRESET_SETS } from '../../data/rahleArabicPresets';
import { DUHA_NEBE_SURE_ID_SET, SURE_DUA_CURRICULUM } from '../../utils/sureDuaData';
import { MOTIVATION_TIERS } from '../../utils/rahleMotivation';
import {
  DEFAULT_HAFIZ_TAKIP_SETTINGS,
  DEFAULT_MOTIVATION_TITLES,
  DEFAULT_RAHLE_THRESHOLDS,
  MOTIVATION_TITLE_KEYS,
  buildMergedDiniQuizCategories,
  buildMergedDiniQuizQuestions,
  buildMergedHadiths,
  buildMergedSureDuaCurriculum,
  createDefaultRahleContentSettings,
  fetchRahleContentSettingsFresh,
  mergeRahleContentSettings,
  saveRahleContentSettings,
  type RahleContentSettings as RahleContentSettingsType,
  type RahleDiniQuizCustomQuestion,
} from '../../utils/rahleContentSettingsService';
import type { SureDuaCurriculumItem } from '../../types/rahle';
import type { HadisCategory, HadisItem } from '../../types/rahleExtras';
import type { ArabicEntryType, ArabicStudyEntry, ArabicStudySet } from '../../types/rahleArabic';
import { SaveStatusBadge, type FormSaveStatus } from '../ui/SaveStatusBadge';

type MainSection = 'content' | 'thresholds' | 'hafiz_takip';
type ContentSubTab = 'suredua' | 'hadis' | 'quiz' | 'arabic';

interface RahleContentSettingsProps {
  state?: any;
  actions?: any;
  activeSchoolId?: string;
  currentUserName?: string;
  initialSettings?: Partial<RahleContentSettingsType> | null;
  onSettingsSaved?: (saved: RahleContentSettingsType) => void;
  showToast?: (msg: string, type?: string) => void;
}

const slugId = (prefix: string, raw: string) =>
  `${prefix}_${raw
    .toLocaleLowerCase('tr-TR')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 30)}_${Date.now().toString(36)}`;

export const RahleContentSettings: React.FC<RahleContentSettingsProps> = ({
  state,
  actions,
  activeSchoolId: propSchoolId,
  currentUserName: propUserName,
  initialSettings,
  onSettingsSaved,
  showToast: propShowToast,
}) => {
  const schoolId = propSchoolId || state?.activeSchoolId || 'default';
  const updaterName =
    propUserName || state?.currentUser?.name || state?.currentUser?.username || 'Yönetici';
  const notify = propShowToast || actions?.showToast;
  const sourceSettings = initialSettings ?? state?.rahleContentSettings;

  const [activeSection, setActiveSection] = useState<MainSection>('content');
  const [contentTab, setContentTab] = useState<ContentSubTab>('suredua');
  const [draft, setDraft] = useState<RahleContentSettingsType>(() =>
    mergeRahleContentSettings(sourceSettings)
  );
  const [saveStatus, setSaveStatus] = useState<FormSaveStatus>('saved');
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [loadingRemote, setLoadingRemote] = useState(false);

  // Sync draft when schoolId changes or remote arrives (only if not dirty)
  useEffect(() => {
    setDraft(mergeRahleContentSettings(sourceSettings));
    setSaveStatus('saved');
  }, [schoolId, sourceSettings?.updatedAt]);

  const markDirty = (updater: (prev: RahleContentSettingsType) => RahleContentSettingsType) => {
    setDraft((prev) => updater(prev));
    setSaveStatus('unsaved');
    setStatusMessage(null);
  };

  const handleRefreshFromCloud = async () => {
    setLoadingRemote(true);
    setStatusMessage(null);
    try {
      const fresh = await fetchRahleContentSettingsFresh(schoolId);
      setDraft(fresh);
      actions?.setRahleContentSettings?.(fresh);
      onSettingsSaved?.(fresh);
      setSaveStatus('saved');
      setStatusMessage({ type: 'info', text: 'Güncel Rahle ayarları buluttan yenilendi.' });
    } catch {
      setStatusMessage({ type: 'error', text: 'Ayarlar yenilenirken bir hata oluştu.' });
    } finally {
      setLoadingRemote(false);
    }
  };

  const handleSave = async () => {
    setSaveStatus('saving');
    setStatusMessage(null);
    try {
      const saved = await saveRahleContentSettings(schoolId, draft, updaterName);
      setDraft(saved);
      actions?.setRahleContentSettings?.(saved);
      onSettingsSaved?.(saved);
      setSaveStatus('saved');
      setStatusMessage({
        type: 'success',
        text: 'Rahle içerik havuzu ve takip eşikleri kaydedildi.',
      });
      notify?.('Rahle içerik ve eşik ayarları kaydedildi.', 'success');
    } catch (err) {
      console.error('RahleContentSettings save error:', err);
      setSaveStatus('error');
      setStatusMessage({
        type: 'error',
        text: 'Ayarlar kaydedilemedi. Lütfen bağlantınızı kontrol edip tekrar deneyin.',
      });
    }
  };

  // =========================================================================
  // 1. SURE / DUA STATE
  // =========================================================================
  const [sureFilter, setSureFilter] = useState<'all' | 'duha_nebe' | 'standart' | 'istege_bagli'>('all');
  const [sureSearch, setSureSearch] = useState('');
  const [newSureLabel, setNewSureLabel] = useState('');
  const [newSureTier, setNewSureTier] = useState<'standart' | 'istege_bagli'>('standart');
  const [newSureCategory, setNewSureCategory] = useState<SureDuaCurriculumItem['category']>('kisa_sure');
  const [newSureSheetGroup, setNewSureSheetGroup] = useState<1 | 2>(1);
  const [editingSureId, setEditingSureId] = useState<string | null>(null);
  const [editingSureLabel, setEditingSureLabel] = useState('');

  const builtInSureIds = useMemo(() => new Set(SURE_DUA_CURRICULUM.map((s) => s.id)), []);
  const mergedSureList = useMemo(
    () => buildMergedSureDuaCurriculum(draft.sureDua),
    [draft.sureDua]
  );
  const filteredSureList = useMemo(() => {
    const q = sureSearch.trim().toLocaleLowerCase('tr-TR');
    return mergedSureList.filter((item) => {
      if (sureFilter === 'duha_nebe' && !DUHA_NEBE_SURE_ID_SET.has(item.id) && item.id !== 'duha') {
        return false;
      }
      if (sureFilter === 'standart' && item.tier !== 'standart') return false;
      if (sureFilter === 'istege_bagli' && item.tier !== 'istege_bagli') return false;
      if (q && !item.label.toLocaleLowerCase('tr-TR').includes(q)) return false;
      return true;
    });
  }, [mergedSureList, sureFilter, sureSearch]);

  const handleAddSure = () => {
    const label = newSureLabel.trim();
    if (!label) {
      setStatusMessage({ type: 'error', text: 'Lütfen sure veya dua adını girin.' });
      return;
    }
    const maxOrder = mergedSureList.reduce((m, s) => Math.max(m, s.order), 0);
    const newItem: SureDuaCurriculumItem = {
      id: slugId('sd_custom', label),
      label,
      shortLabel: label,
      sheetGroup: newSureSheetGroup,
      category: newSureCategory,
      tier: newSureTier,
      order: maxOrder + 1,
    };
    markDirty((prev) => ({
      ...prev,
      sureDua: {
        ...prev.sureDua,
        customItems: [...prev.sureDua.customItems, newItem],
      },
    }));
    setNewSureLabel('');
  };

  const handleMoveSure = (id: string, delta: -1 | 1) => {
    const ordered = [...mergedSureList];
    const idx = ordered.findIndex((i) => i.id === id);
    const swapIdx = idx + delta;
    if (idx < 0 || swapIdx < 0 || swapIdx >= ordered.length) return;
    const tmp = ordered[idx];
    ordered[idx] = ordered[swapIdx];
    ordered[swapIdx] = tmp;

    const nextOrders: Record<string, number> = {};
    ordered.forEach((it, index) => {
      nextOrders[it.id] = index + 1;
    });

    markDirty((prev) => ({
      ...prev,
      sureDua: {
        ...prev.sureDua,
        orderOverrides: nextOrders,
      },
    }));
  };

  // =========================================================================
  // 2. HADİS KÖŞESİ STATE
  // =========================================================================
  const [hadisSearch, setHadisSearch] = useState('');
  const [hadisCategoryFilter, setHadisCategoryFilter] = useState<string>('all');
  const [editingHadisId, setEditingHadisId] = useState<string | null>(null);
  const [hadisForm, setHadisForm] = useState<Omit<HadisItem, 'id'>>({
    number: RAHLE_60_HADITHS.length + 1,
    title: '',
    category: 'ahlak_edep',
    narrator: '',
    source: '',
    arabic: '',
    turkish: '',
    studyNote: '',
    shortKeyPhrase: '',
  });
  const [showHadisForm, setShowHadisForm] = useState(false);

  const builtInHadisIds = useMemo(() => new Set(RAHLE_60_HADITHS.map((h) => h.id)), []);
  const mergedHadiths = useMemo(() => buildMergedHadiths(draft.hadis), [draft.hadis]);
  const filteredHadiths = useMemo(() => {
    const q = hadisSearch.trim().toLocaleLowerCase('tr-TR');
    return mergedHadiths.filter((h) => {
      if (hadisCategoryFilter !== 'all' && h.category !== hadisCategoryFilter) return false;
      if (
        q &&
        !`${h.number} ${h.title} ${h.narrator} ${h.turkish} ${h.source}`
          .toLocaleLowerCase('tr-TR')
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [mergedHadiths, hadisSearch, hadisCategoryFilter]);

  const openNewHadis = () => {
    const nextNum = mergedHadiths.reduce((m, h) => Math.max(m, h.number), 0) + 1;
    setEditingHadisId(null);
    setHadisForm({
      number: nextNum,
      title: '',
      category: 'ahlak_edep',
      narrator: '',
      source: 'Kurs Özel',
      arabic: '',
      turkish: '',
      studyNote: '',
      shortKeyPhrase: '',
    });
    setShowHadisForm(true);
  };

  const openEditHadis = (h: HadisItem) => {
    setEditingHadisId(h.id);
    setHadisForm({
      number: h.number,
      title: h.title,
      category: h.category,
      narrator: h.narrator,
      source: h.source,
      arabic: h.arabic,
      turkish: h.turkish,
      studyNote: h.studyNote,
      shortKeyPhrase: h.shortKeyPhrase,
    });
    setShowHadisForm(true);
  };

  const handleSaveHadis = () => {
    if (!hadisForm.title.trim() || !hadisForm.turkish.trim()) {
      setStatusMessage({ type: 'error', text: 'Hadis başlığı ve Türkçe anlamı zorunludur.' });
      return;
    }
    const payload = {
      ...hadisForm,
      title: hadisForm.title.trim(),
      narrator: hadisForm.narrator.trim(),
      source: hadisForm.source.trim() || 'Kurs Özel',
      arabic: hadisForm.arabic.trim(),
      turkish: hadisForm.turkish.trim(),
      studyNote: hadisForm.studyNote.trim(),
      shortKeyPhrase: hadisForm.shortKeyPhrase.trim() || hadisForm.title.trim(),
    };
    if (editingHadisId) {
      if (builtInHadisIds.has(editingHadisId)) {
        markDirty((prev) => ({
          ...prev,
          hadis: {
            ...prev.hadis,
            overrides: {
              ...prev.hadis.overrides,
              [editingHadisId]: payload,
            },
          },
        }));
      } else {
        markDirty((prev) => ({
          ...prev,
          hadis: {
            ...prev.hadis,
            customItems: prev.hadis.customItems.map((it) =>
              it.id === editingHadisId ? { id: editingHadisId, ...payload } : it
            ),
          },
        }));
      }
    } else {
      const newItem: HadisItem = {
        id: slugId('hadis_custom', payload.title),
        ...payload,
      };
      markDirty((prev) => ({
        ...prev,
        hadis: {
          ...prev.hadis,
          customItems: [...prev.hadis.customItems, newItem],
        },
      }));
    }
    setShowHadisForm(false);
    setEditingHadisId(null);
  };

  // =========================================================================
  // 3. DİNİ GENEL KÜLTÜR STATE
  // =========================================================================
  const [quizCatFilter, setQuizCatFilter] = useState<string>('all');
  const [quizSearch, setQuizSearch] = useState('');
  const [newQuizCatLabel, setNewQuizCatLabel] = useState('');
  const [newQuizCatDesc, setNewQuizCatDesc] = useState('');
  const [showQuizForm, setShowQuizForm] = useState(false);
  const [editingQuizId, setEditingQuizId] = useState<string | null>(null);
  const [quizForm, setQuizForm] = useState<Omit<RahleDiniQuizCustomQuestion, 'id'>>({
    category: 'siyer',
    difficulty: 'orta',
    question: '',
    options: ['', '', '', ''],
    correctIndex: 0,
    explanation: '',
    reference: '',
  });

  const builtInQuizIds = useMemo(() => new Set(RAHLE_DINI_QUIZ_QUESTIONS.map((q) => q.id)), []);
  const { categories: mergedQuizCats, meta: mergedQuizMeta } = useMemo(
    () => buildMergedDiniQuizCategories(draft.diniQuiz),
    [draft.diniQuiz]
  );
  const mergedQuizQuestions = useMemo(
    () => buildMergedDiniQuizQuestions(draft.diniQuiz),
    [draft.diniQuiz]
  );
  const filteredQuizQuestions = useMemo(() => {
    const q = quizSearch.trim().toLocaleLowerCase('tr-TR');
    return mergedQuizQuestions.filter((item) => {
      if (quizCatFilter !== 'all' && item.category !== quizCatFilter) return false;
      if (
        q &&
        !`${item.question} ${item.reference} ${item.options.join(' ')}`
          .toLocaleLowerCase('tr-TR')
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [mergedQuizQuestions, quizCatFilter, quizSearch]);

  const handleAddQuizCategory = () => {
    const label = newQuizCatLabel.trim();
    if (!label) {
      setStatusMessage({ type: 'error', text: 'Lütfen kategori adını girin.' });
      return;
    }
    const id = slugId('dqcat', label);
    markDirty((prev) => ({
      ...prev,
      diniQuiz: {
        ...prev.diniQuiz,
        customCategories: [
          ...prev.diniQuiz.customCategories,
          { id, label, shortLabel: label, description: newQuizCatDesc.trim() },
        ],
      },
    }));
    setNewQuizCatLabel('');
    setNewQuizCatDesc('');
  };

  const openNewQuizQuestion = () => {
    setEditingQuizId(null);
    setQuizForm({
      category: quizCatFilter !== 'all' ? quizCatFilter : 'siyer',
      difficulty: 'orta',
      question: '',
      options: ['', '', '', ''],
      correctIndex: 0,
      explanation: '',
      reference: 'Kurs Soru Bankası',
    });
    setShowQuizForm(true);
  };

  const openEditQuizQuestion = (item: RahleDiniQuizCustomQuestion) => {
    setEditingQuizId(item.id);
    setQuizForm({
      category: item.category,
      difficulty: item.difficulty,
      question: item.question,
      options: [...item.options] as [string, string, string, string],
      correctIndex: item.correctIndex,
      explanation: item.explanation,
      reference: item.reference,
    });
    setShowQuizForm(true);
  };

  const handleSaveQuizQuestion = () => {
    if (!quizForm.question.trim() || quizForm.options.some((o) => !o.trim())) {
      setStatusMessage({ type: 'error', text: 'Soru metni ve 4 şık eksiksiz doldurulmalıdır.' });
      return;
    }
    const payload = {
      ...quizForm,
      question: quizForm.question.trim(),
      options: quizForm.options.map((o) => o.trim()) as [string, string, string, string],
      explanation: quizForm.explanation.trim(),
      reference: quizForm.reference.trim() || 'Kurs Soru Bankası',
    };
    if (editingQuizId) {
      if (builtInQuizIds.has(editingQuizId)) {
        markDirty((prev) => ({
          ...prev,
          diniQuiz: {
            ...prev.diniQuiz,
            questionOverrides: {
              ...prev.diniQuiz.questionOverrides,
              [editingQuizId]: payload,
            },
          },
        }));
      } else {
        markDirty((prev) => ({
          ...prev,
          diniQuiz: {
            ...prev.diniQuiz,
            customQuestions: prev.diniQuiz.customQuestions.map((q) =>
              q.id === editingQuizId ? { id: editingQuizId, ...payload } : q
            ),
          },
        }));
      }
    } else {
      markDirty((prev) => ({
        ...prev,
        diniQuiz: {
          ...prev.diniQuiz,
          customQuestions: [
            ...prev.diniQuiz.customQuestions,
            { id: slugId('dqq_custom', payload.question), ...payload },
          ],
        },
      }));
    }
    setShowQuizForm(false);
    setEditingQuizId(null);
  };

  // =========================================================================
  // 4. ARAPÇA KELİME & CÜMLE PAKETLERİ STATE
  // =========================================================================
  const [newSetTitle, setNewSetTitle] = useState('');
  const [newSetDesc, setNewSetDesc] = useState('');
  const [activeArabicSetId, setActiveArabicSetId] = useState<string | null>(null);
  const [entryType, setEntryType] = useState<ArabicEntryType>('kelime');
  const [entryArabic, setEntryArabic] = useState('');
  const [entryTurkish, setEntryTurkish] = useState('');
  const [entryTranslit, setEntryTranslit] = useState('');
  const [entryRoot, setEntryRoot] = useState('');

  const customArabicSets = draft.arabicPresets.customSets;
  const activeArabicSet = useMemo(
    () => customArabicSets.find((s) => s.id === activeArabicSetId) || customArabicSets[0] || null,
    [customArabicSets, activeArabicSetId]
  );

  const handleCreateArabicSet = () => {
    const title = newSetTitle.trim();
    if (!title) {
      setStatusMessage({ type: 'error', text: 'Lütfen paket başlığını girin.' });
      return;
    }
    const id = slugId('ar_pack', title);
    const created: ArabicStudySet = {
      id,
      title,
      description: newSetDesc.trim() || 'Kurs özel Arapça çalışma paketi',
      targetType: 'all',
      targetClasses: [],
      items: [],
      createdBy: updaterName,
      createdAt: new Date().toISOString(),
      isPreset: true,
    };
    markDirty((prev) => ({
      ...prev,
      arabicPresets: {
        customSets: [created, ...prev.arabicPresets.customSets],
      },
    }));
    setActiveArabicSetId(id);
    setNewSetTitle('');
    setNewSetDesc('');
  };

  const handleAddArabicEntry = () => {
    if (!activeArabicSet) return;
    if (!entryArabic.trim() || !entryTurkish.trim()) {
      setStatusMessage({ type: 'error', text: 'Arapça ifade ve Türkçe karşılığı zorunludur.' });
      return;
    }
    const newItem: ArabicStudyEntry = {
      id: slugId('ar_it', entryTurkish),
      entryType,
      arabic: entryArabic.trim(),
      turkish: entryTurkish.trim(),
      ...(entryTranslit.trim() ? { transliteration: entryTranslit.trim() } : {}),
      ...(entryRoot.trim() ? { root: entryRoot.trim() } : {}),
    };
    markDirty((prev) => ({
      ...prev,
      arabicPresets: {
        customSets: prev.arabicPresets.customSets.map((s) =>
          s.id === activeArabicSet.id ? { ...s, items: [...s.items, newItem] } : s
        ),
      },
    }));
    setEntryArabic('');
    setEntryTurkish('');
    setEntryTranslit('');
    setEntryRoot('');
  };

  const sections: Array<{ id: MainSection; label: string; icon: React.ReactNode }> = [
    { id: 'content', label: 'İçerik Havuzu Yönetimi', icon: <BookOpen size={15} /> },
    { id: 'thresholds', label: 'Risk, Süre & Lig Eşikleri', icon: <Trophy size={15} /> },
    { id: 'hafiz_takip', label: 'Hafız Takip (Mezun)', icon: <GraduationCap size={15} /> },
  ];

  const contentSubTabs: Array<{ id: ContentSubTab; label: string; count: number; icon: React.ReactNode }> = [
    { id: 'suredua', label: 'Sure / Dua Listesi', count: mergedSureList.length, icon: <ScrollText size={14} /> },
    { id: 'hadis', label: '60 Hadis Köşesi', count: mergedHadiths.length, icon: <Sparkles size={14} /> },
    { id: 'quiz', label: 'Dini Genel Kültür', count: mergedQuizQuestions.length, icon: <HelpCircle size={14} /> },
    { id: 'arabic', label: 'Arapça Paket Havuzu', count: customArabicSets.length + RAHLE_ARABIC_PRESET_SETS.length, icon: <Languages size={14} /> },
  ];

  const t = draft.thresholds;
  const ht = draft.hafizTakip;

  return (
    <div className="space-y-5 font-sans">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-amber-200/80 p-5 shadow-2xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-amber-100">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
              <SlidersHorizontal size={20} />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-amber-950 tracking-tight">
                İçerik Havuzu &amp; Takip Eşikleri
              </h2>
              <p className="text-xs font-medium text-slate-500 mt-0.5">
                Sure/Dua, Hadis, Dini Kültür, Arapça paketleri ile risk, haslama, dönüş süresi, lig ve mezun takip kurallarını yönetin.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <SaveStatusBadge status={saveStatus} />
            <button
              type="button"
              onClick={handleRefreshFromCloud}
              disabled={loadingRemote}
              aria-label="Ayarları buluttan yenile"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer disabled:opacity-60"
            >
              <RotateCcw size={14} className={loadingRemote ? 'animate-spin' : ''} />
              Yenile
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saveStatus === 'saving'}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black shadow-sm shadow-amber-200 cursor-pointer disabled:opacity-60"
            >
              <Save size={14} />
              Kaydet
            </button>
          </div>
        </div>

        {/* Status Banner */}
        {statusMessage && (
          <div
            className={`mt-3.5 px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : statusMessage.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : 'bg-teal-50 border-teal-200 text-teal-800'
            }`}
          >
            <span className="flex items-center gap-2">
              {statusMessage.type === 'error' ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
              {statusMessage.text}
            </span>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              aria-label="Mesajı kapat"
              className="p-0.5 opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* Primary Section Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 pt-3.5">
          {sections.map((sec) => {
            const active = activeSection === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveSection(sec.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-slate-50 text-slate-600 hover:bg-amber-50 hover:text-amber-800 border border-slate-200/80'
                }`}
              >
                {sec.icon}
                <span>{sec.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ================================================================= */}
      {/* SECTION 1: İÇERİK HAVUZU YÖNETİMİ                                 */}
      {/* ================================================================= */}
      {activeSection === 'content' && (
        <div className="space-y-4">
          {/* Sub-tabs */}
          <div className="flex flex-wrap items-center gap-2">
            {contentSubTabs.map((st) => {
              const active = contentTab === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setContentTab(st.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-teal-600 text-white border-teal-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-teal-300 hover:bg-teal-50/40'
                  }`}
                >
                  {st.icon}
                  <span>{st.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-black tabular-nums ${
                      active ? 'bg-teal-700 text-teal-50' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {st.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 1A. SURE / DUA LİSTESİ */}
          {contentTab === 'suredua' && (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4 shadow-2xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-black text-slate-900">Sure / Dua Müfredat Listesi</h3>
                  <p className="text-xs text-slate-500">
                    Standart ve seçmeli listeye (Duha–Nebe dahil) yeni sure/dua ekleyin, sıralamayı ve etiketleri düzenleyin.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    markDirty((prev) => ({
                      ...prev,
                      sureDua: {
                        customItems: [],
                        orderOverrides: {},
                        tierOverrides: {},
                        labelOverrides: {},
                      },
                    }))
                  }
                  className="text-xs font-bold text-slate-500 hover:text-amber-700 flex items-center gap-1 cursor-pointer self-start"
                >
                  <RotateCcw size={13} /> Varsayılan Listeye Dön
                </button>
              </div>

              {/* Add new Sure/Dua */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 bg-amber-50/60 border border-amber-200/70 p-3.5 rounded-xl">
                <input
                  type="text"
                  value={newSureLabel}
                  onChange={(e) => setNewSureLabel(e.target.value)}
                  placeholder="Yeni sure / dua adı (Örn: Salavat-ı Şerife)"
                  className="sm:col-span-4 px-3 py-2 rounded-xl border border-amber-200 bg-white text-xs font-semibold outline-none focus:border-amber-500"
                />
                <select
                  value={newSureCategory}
                  onChange={(e) => setNewSureCategory(e.target.value as any)}
                  className="sm:col-span-2 px-2.5 py-2 rounded-xl border border-amber-200 bg-white text-xs font-bold outline-none"
                >
                  <option value="dua">Dua</option>
                  <option value="kisa_sure">Kısa Sure</option>
                  <option value="asr_ayet">Aşr / Ayet</option>
                  <option value="uzun_sure">Uzun Sure</option>
                </select>
                <select
                  value={newSureSheetGroup}
                  onChange={(e) => setNewSureSheetGroup(Number(e.target.value) === 2 ? 2 : 1)}
                  className="sm:col-span-2 px-2.5 py-2 rounded-xl border border-amber-200 bg-white text-xs font-bold outline-none"
                >
                  <option value={1}>Sayfa 1 (Kısa/Dua)</option>
                  <option value={2}>Sayfa 2 (Uzun)</option>
                </select>
                <select
                  value={newSureTier}
                  onChange={(e) => setNewSureTier(e.target.value as any)}
                  className="sm:col-span-2 px-2.5 py-2 rounded-xl border border-amber-200 bg-white text-xs font-bold outline-none"
                >
                  <option value="standart">Standart</option>
                  <option value="istege_bagli">Seçmeli</option>
                </select>
                <button
                  type="button"
                  onClick={handleAddSure}
                  className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
                >
                  <Plus size={14} /> Ekle
                </button>
              </div>

              {/* Filter & search */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'all', label: 'Tümü' },
                    { id: 'duha_nebe', label: 'Duha–Nebe' },
                    { id: 'standart', label: 'Standart' },
                    { id: 'istege_bagli', label: 'Seçmeli' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSureFilter(f.id as any)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                        sureFilter === f.id
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-amber-50'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <div className="relative w-full sm:w-56">
                  <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={sureSearch}
                    onChange={(e) => setSureSearch(e.target.value)}
                    placeholder="Sure / dua ara..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              {/* List */}
              <div className="max-h-[420px] overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
                {filteredSureList.map((item) => {
                  const isCustom = !builtInSureIds.has(item.id);
                  return (
                    <div
                      key={item.id}
                      className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 px-3 py-2 text-xs ${
                        isCustom ? 'bg-teal-50/50' : 'bg-white hover:bg-slate-50/70'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span className="w-7 text-center font-black text-slate-400 tabular-nums shrink-0">
                          {item.order}
                        </span>
                        {editingSureId === item.id ? (
                          <div className="flex items-center gap-1.5 flex-1">
                            <input
                              type="text"
                              value={editingSureLabel}
                              onChange={(e) => setEditingSureLabel(e.target.value)}
                              className="flex-1 px-2 py-1 rounded-lg border border-amber-300 text-xs font-bold"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (editingSureLabel.trim()) {
                                  markDirty((prev) => ({
                                    ...prev,
                                    sureDua: {
                                      ...prev.sureDua,
                                      labelOverrides: {
                                        ...prev.sureDua.labelOverrides,
                                        [item.id]: editingSureLabel.trim(),
                                      },
                                    },
                                  }));
                                }
                                setEditingSureId(null);
                              }}
                              className="px-2 py-1 rounded-lg bg-amber-600 text-white text-[11px] font-bold cursor-pointer"
                            >
                              Kaydet
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingSureId(null)}
                              className="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-bold cursor-pointer"
                            >
                              İptal
                            </button>
                          </div>
                        ) : (
                          <span className="font-bold text-slate-800 truncate">{item.label}</span>
                        )}
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                            item.tier === 'standart'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-indigo-100 text-indigo-800'
                          }`}
                        >
                          {item.tier === 'standart' ? 'Standart' : 'Seçmeli'}
                        </span>
                        {isCustom && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-teal-100 text-teal-800 shrink-0">
                            Kurs Özel
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <select
                          aria-label={`${item.label} listesi`}
                          value={item.tier}
                          onChange={(e) =>
                            markDirty((prev) => ({
                              ...prev,
                              sureDua: {
                                ...prev.sureDua,
                                tierOverrides: {
                                  ...prev.sureDua.tierOverrides,
                                  [item.id]: e.target.value as 'standart' | 'istege_bagli',
                                },
                              },
                            }))
                          }
                          className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-[10px] font-bold text-slate-600 cursor-pointer"
                        >
                          <option value="standart">Standart</option>
                          <option value="istege_bagli">Seçmeli</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => handleMoveSure(item.id, -1)}
                          aria-label={`${item.label} yukarı taşı`}
                          className="p-1 rounded-lg text-slate-400 hover:text-amber-700 hover:bg-amber-50 cursor-pointer"
                        >
                          <ArrowUp size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveSure(item.id, 1)}
                          aria-label={`${item.label} aşağı taşı`}
                          className="p-1 rounded-lg text-slate-400 hover:text-amber-700 hover:bg-amber-50 cursor-pointer"
                        >
                          <ArrowDown size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSureId(item.id);
                            setEditingSureLabel(item.label);
                          }}
                          aria-label={`${item.label} düzenle`}
                          className="p-1 rounded-lg text-slate-400 hover:text-teal-700 hover:bg-teal-50 cursor-pointer"
                        >
                          <Edit3 size={13} />
                        </button>
                        {isCustom && (
                          <button
                            type="button"
                            onClick={() =>
                              markDirty((prev) => ({
                                ...prev,
                                sureDua: {
                                  ...prev.sureDua,
                                  customItems: prev.sureDua.customItems.filter((c) => c.id !== item.id),
                                },
                              }))
                            }
                            aria-label={`${item.label} sil`}
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 1B. 60 HADİS KÖŞESİ */}
          {contentTab === 'hadis' && (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4 shadow-2xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-black text-slate-900">60 Hadis Köşesi İçerik Yönetimi</h3>
                  <p className="text-xs text-slate-500">
                    Mevcut hadislerin senet, Arapça metin ve Türkçe anlamını düzenleyin veya kursa özel yeni hadis ekleyin.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openNewHadis}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer self-start"
                >
                  <Plus size={14} /> Yeni Hadis Ekle
                </button>
              </div>

              {showHadisForm && (
                <div className="bg-amber-50/60 border border-amber-200 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-amber-900">
                      {editingHadisId ? 'Hadis Düzenle' : 'Kursa Özel Yeni Hadis'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowHadisForm(false)}
                      aria-label="Formu kapat"
                      className="p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      <X size={15} />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                    <input
                      type="number"
                      min={1}
                      max={999}
                      value={hadisForm.number}
                      onChange={(e) => setHadisForm((p) => ({ ...p, number: Number(e.target.value) || 1 }))}
                      placeholder="No"
                      className="px-3 py-2 rounded-xl border border-amber-200 bg-white text-xs font-bold"
                    />
                    <input
                      type="text"
                      value={hadisForm.title}
                      onChange={(e) => setHadisForm((p) => ({ ...p, title: e.target.value }))}
                      placeholder="Başlık"
                      className="sm:col-span-2 px-3 py-2 rounded-xl border border-amber-200 bg-white text-xs font-semibold"
                    />
                    <select
                      value={hadisForm.category}
                      onChange={(e) => setHadisForm((p) => ({ ...p, category: e.target.value as HadisCategory }))}
                      className="px-3 py-2 rounded-xl border border-amber-200 bg-white text-xs font-bold"
                    >
                      {HADIS_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {HADIS_CATEGORY_META[c].label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={hadisForm.narrator}
                      onChange={(e) => setHadisForm((p) => ({ ...p, narrator: e.target.value }))}
                      placeholder="Ravi / Senet (Örn: Hz. Ömer (r.a.))"
                      className="px-3 py-2 rounded-xl border border-amber-200 bg-white text-xs font-semibold"
                    />
                    <input
                      type="text"
                      value={hadisForm.source}
                      onChange={(e) => setHadisForm((p) => ({ ...p, source: e.target.value }))}
                      placeholder="Kaynak (Örn: Buhârî, Îmân, 1)"
                      className="px-3 py-2 rounded-xl border border-amber-200 bg-white text-xs font-semibold"
                    />
                  </div>
                  <textarea
                    rows={2}
                    dir="rtl"
                    value={hadisForm.arabic}
                    onChange={(e) => setHadisForm((p) => ({ ...p, arabic: e.target.value }))}
                    placeholder="Arapça metin..."
                    className="w-full px-3 py-2 rounded-xl border border-amber-200 bg-white text-sm font-medium"
                  />
                  <textarea
                    rows={2}
                    value={hadisForm.turkish}
                    onChange={(e) => setHadisForm((p) => ({ ...p, turkish: e.target.value }))}
                    placeholder="Türkçe anlamı..."
                    className="w-full px-3 py-2 rounded-xl border border-amber-200 bg-white text-xs font-medium"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={hadisForm.shortKeyPhrase}
                      onChange={(e) => setHadisForm((p) => ({ ...p, shortKeyPhrase: e.target.value }))}
                      placeholder="Kısa anahtar cümle"
                      className="px-3 py-2 rounded-xl border border-amber-200 bg-white text-xs font-medium"
                    />
                    <input
                      type="text"
                      value={hadisForm.studyNote}
                      onChange={(e) => setHadisForm((p) => ({ ...p, studyNote: e.target.value }))}
                      placeholder="Kısa öğrenme notu (opsiyonel)"
                      className="px-3 py-2 rounded-xl border border-amber-200 bg-white text-xs font-medium"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowHadisForm(false)}
                      className="px-3.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
                    >
                      İptal
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveHadis}
                      className="px-4 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
                    >
                      Listeye Uygula
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={hadisCategoryFilter}
                  onChange={(e) => setHadisCategoryFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold bg-slate-50"
                >
                  <option value="all">Tüm Kategoriler</option>
                  {HADIS_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {HADIS_CATEGORY_META[c].label}
                    </option>
                  ))}
                </select>
                <div className="relative flex-1 min-w-[200px]">
                  <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={hadisSearch}
                    onChange={(e) => setHadisSearch(e.target.value)}
                    placeholder="Hadis no, başlık, ravi veya anlam ara..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="max-h-[420px] overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
                {filteredHadiths.map((h) => {
                  const isCustom = !builtInHadisIds.has(h.id);
                  const isOverridden = Boolean(draft.hadis.overrides[h.id]);
                  return (
                    <div
                      key={h.id}
                      className={`p-3 flex items-start justify-between gap-3 ${
                        isCustom ? 'bg-teal-50/40' : isOverridden ? 'bg-amber-50/40' : 'bg-white'
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[11px] font-black text-amber-700 tabular-nums">
                            #{h.number}
                          </span>
                          <span className="text-xs font-black text-slate-900">{h.title}</span>
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600">
                            {HADIS_CATEGORY_META[h.category]?.shortLabel || h.category}
                          </span>
                          {isCustom && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-teal-100 text-teal-800">
                              Kurs Özel
                            </span>
                          )}
                          {isOverridden && !isCustom && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                              Düzenlendi
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-600 line-clamp-2">{h.turkish}</p>
                        <div className="text-[10px] text-slate-400 font-semibold">
                          {h.narrator ? `${h.narrator} · ` : ''}{h.source}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditHadis(h)}
                          aria-label={`${h.title} hadisini düzenle`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-amber-700 hover:bg-amber-50 cursor-pointer"
                        >
                          <Edit3 size={14} />
                        </button>
                        {isCustom && (
                          <button
                            type="button"
                            onClick={() =>
                              markDirty((prev) => ({
                                ...prev,
                                hadis: {
                                  ...prev.hadis,
                                  customItems: prev.hadis.customItems.filter((c) => c.id !== h.id),
                                },
                              }))
                            }
                            aria-label={`${h.title} hadisini sil`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 1C. DİNİ GENEL KÜLTÜR SORU BANKASI */}
          {contentTab === 'quiz' && (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4 shadow-2xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-black text-slate-900">Dini Genel Kültür Soru Bankası</h3>
                  <p className="text-xs text-slate-500">
                    Kursa özel kategori ve 4 şıklı yeni sorular ekleyin, mevcut soruları güncelleyin.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openNewQuizQuestion}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer self-start"
                >
                  <Plus size={14} /> Yeni Soru Ekle
                </button>
              </div>

              {/* Custom Categories */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5">
                <div className="text-xs font-black text-slate-800">Kursa Özel Kategoriler</div>
                <div className="flex flex-wrap gap-1.5">
                  {draft.diniQuiz.customCategories.length === 0 ? (
                    <span className="text-[11px] text-slate-400">
                      Henüz özel kategori eklenmedi (Varsayılan: Siyer, İlmihal, Kur&apos;an, İslam Tarihi).
                    </span>
                  ) : (
                    draft.diniQuiz.customCategories.map((c) => (
                      <span
                        key={c.id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-teal-50 border border-teal-200 text-teal-800 text-[11px] font-bold"
                      >
                        {c.label}
                        <button
                          type="button"
                          onClick={() =>
                            markDirty((prev) => ({
                              ...prev,
                              diniQuiz: {
                                ...prev.diniQuiz,
                                customCategories: prev.diniQuiz.customCategories.filter(
                                  (x) => x.id !== c.id
                                ),
                              },
                            }))
                          }
                          aria-label={`${c.label} kategorisini sil`}
                          className="hover:text-rose-600 cursor-pointer"
                        >
                          <X size={12} />
                        </button>
                      </span>
                    ))
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="text"
                    value={newQuizCatLabel}
                    onChange={(e) => setNewQuizCatLabel(e.target.value)}
                    placeholder="Yeni kategori adı (Örn: Tecvid Bilgisi)"
                    className="sm:col-span-4 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                  />
                  <input
                    type="text"
                    value={newQuizCatDesc}
                    onChange={(e) => setNewQuizCatDesc(e.target.value)}
                    placeholder="Kısa açıklama (opsiyonel)"
                    className="sm:col-span-6 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddQuizCategory}
                    className="sm:col-span-2 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
                  >
                    + Kategori
                  </button>
                </div>
              </div>

              {showQuizForm && (
                <div className="bg-amber-50/60 border border-amber-200 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-amber-900">
                      {editingQuizId ? 'Soruyu Düzenle' : 'Yeni Soru Ekle'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowQuizForm(false)}
                      aria-label="Soru formunu kapat"
                      className="p-1 text-slate-500 cursor-pointer"
                    >
                      <X size={15} />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <select
                      value={quizForm.category}
                      onChange={(e) => setQuizForm((p) => ({ ...p, category: e.target.value }))}
                      className="px-3 py-2 rounded-xl border border-amber-200 bg-white text-xs font-bold"
                    >
                      {mergedQuizCats.map((cat) => (
                        <option key={cat} value={cat}>
                          {mergedQuizMeta[cat]?.label || cat}
                        </option>
                      ))}
                    </select>
                    <select
                      value={quizForm.difficulty}
                      onChange={(e) => setQuizForm((p) => ({ ...p, difficulty: e.target.value as any }))}
                      className="px-3 py-2 rounded-xl border border-amber-200 bg-white text-xs font-bold"
                    >
                      <option value="kolay">Kolay</option>
                      <option value="orta">Orta</option>
                      <option value="ileri">İleri</option>
                    </select>
                    <input
                      type="text"
                      value={quizForm.reference}
                      onChange={(e) => setQuizForm((p) => ({ ...p, reference: e.target.value }))}
                      placeholder="Kaynak / Referans"
                      className="px-3 py-2 rounded-xl border border-amber-200 bg-white text-xs"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={quizForm.question}
                    onChange={(e) => setQuizForm((p) => ({ ...p, question: e.target.value }))}
                    placeholder="Soru metnini yazın..."
                    className="w-full px-3 py-2 rounded-xl border border-amber-200 bg-white text-xs font-semibold"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {(['A', 'B', 'C', 'D'] as const).map((letter, idx) => (
                      <div key={letter} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="correctQuizOption"
                          checked={quizForm.correctIndex === idx}
                          onChange={() => setQuizForm((p) => ({ ...p, correctIndex: idx }))}
                          aria-label={`${letter} şıkkını doğru cevap yap`}
                          className="accent-emerald-600 cursor-pointer"
                        />
                        <input
                          type="text"
                          value={quizForm.options[idx]}
                          onChange={(e) => {
                            const nextOpts = [...quizForm.options] as [string, string, string, string];
                            nextOpts[idx] = e.target.value;
                            setQuizForm((p) => ({ ...p, options: nextOpts }));
                          }}
                          placeholder={`${letter}) Şık`}
                          className="flex-1 px-3 py-1.5 rounded-lg border border-amber-200 bg-white text-xs font-medium"
                        />
                      </div>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={quizForm.explanation}
                    onChange={(e) => setQuizForm((p) => ({ ...p, explanation: e.target.value }))}
                    placeholder="Çözüm / açıklama (opsiyonel)"
                    className="w-full px-3 py-1.5 rounded-xl border border-amber-200 bg-white text-xs"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowQuizForm(false)}
                      className="px-3.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
                    >
                      İptal
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveQuizQuestion}
                      className="px-4 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
                    >
                      Soruyu Kaydet
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={quizCatFilter}
                  onChange={(e) => setQuizCatFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold bg-slate-50"
                >
                  <option value="all">Tüm Kategoriler</option>
                  {mergedQuizCats.map((cat) => (
                    <option key={cat} value={cat}>
                      {mergedQuizMeta[cat]?.label || cat}
                    </option>
                  ))}
                </select>
                <div className="relative flex-1 min-w-[200px]">
                  <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={quizSearch}
                    onChange={(e) => setQuizSearch(e.target.value)}
                    placeholder="Soru veya şık ara..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="max-h-[420px] overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
                {filteredQuizQuestions.map((q) => {
                  const isCustom = !builtInQuizIds.has(q.id);
                  return (
                    <div
                      key={q.id}
                      className={`p-3 flex items-start justify-between gap-3 ${
                        isCustom ? 'bg-teal-50/40' : 'bg-white'
                      }`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                            {mergedQuizMeta[q.category]?.shortLabel || q.category}
                          </span>
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600 uppercase">
                            {q.difficulty}
                          </span>
                          {isCustom && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-teal-100 text-teal-800">
                              Kurs Özel
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-bold text-slate-800">{q.question}</p>
                        <div className="text-[11px] text-emerald-700 font-semibold">
                          Doğru: {['A', 'B', 'C', 'D'][q.correctIndex]}) {q.options[q.correctIndex]}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditQuizQuestion(q)}
                          aria-label="Soruyu düzenle"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-amber-700 hover:bg-amber-50 cursor-pointer"
                        >
                          <Edit3 size={14} />
                        </button>
                        {isCustom && (
                          <button
                            type="button"
                            onClick={() =>
                              markDirty((prev) => ({
                                ...prev,
                                diniQuiz: {
                                  ...prev.diniQuiz,
                                  customQuestions: prev.diniQuiz.customQuestions.filter(
                                    (x) => x.id !== q.id
                                  ),
                                },
                              }))
                            }
                            aria-label="Soruyu sil"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 1D. ARAPÇA KELİME & CÜMLE HAVUZU */}
          {contentTab === 'arabic' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4 shadow-2xs">
                <div>
                  <h3 className="text-sm font-black text-slate-900">Hazır Kurs Paketleri</h3>
                  <p className="text-xs text-slate-500">
                    Hocaların Arapça modülünde tek tıkla kullanabileceği kelime/cümle paketleri oluşturun.
                  </p>
                </div>

                <div className="space-y-2 bg-amber-50/60 border border-amber-200/70 p-3 rounded-xl">
                  <input
                    type="text"
                    value={newSetTitle}
                    onChange={(e) => setNewSetTitle(e.target.value)}
                    placeholder="Yeni paket adı (Örn: Namaz Dua Kelimeleri)"
                    className="w-full px-3 py-2 rounded-lg border border-amber-200 bg-white text-xs font-bold"
                  />
                  <input
                    type="text"
                    value={newSetDesc}
                    onChange={(e) => setNewSetDesc(e.target.value)}
                    placeholder="Kısa açıklama"
                    className="w-full px-3 py-1.5 rounded-lg border border-amber-200 bg-white text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleCreateArabicSet}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
                  >
                    <Plus size={14} /> Yeni Paket Oluştur
                  </button>
                </div>

                <div className="space-y-1.5 max-h-[300px] overflow-y-auto">
                  {customArabicSets.map((s) => (
                    <div
                      key={s.id}
                      onClick={() => setActiveArabicSetId(s.id)}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        activeArabicSet?.id === s.id
                          ? 'bg-teal-50 border-teal-400'
                          : 'bg-white border-slate-200 hover:border-amber-300'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-black text-slate-800 truncate">{s.title}</div>
                        <div className="text-[11px] text-slate-500">{s.items.length} kelime/cümle</div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          markDirty((prev) => ({
                            ...prev,
                            arabicPresets: {
                              customSets: prev.arabicPresets.customSets.filter((x) => x.id !== s.id),
                            },
                          }));
                        }}
                        aria-label={`${s.title} paketini sil`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                  {customArabicSets.length === 0 && (
                    <div className="text-xs text-slate-400 text-center py-6 border border-dashed border-slate-200 rounded-xl">
                      Henüz kursa özel paket yok. ({RAHLE_ARABIC_PRESET_SETS.length} varsayılan paket aktif)
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4 shadow-2xs">
                {!activeArabicSet ? (
                  <div className="text-xs text-slate-500 text-center py-14">
                    Kelime veya cümle eklemek için soldan bir paket oluşturun veya seçin.
                  </div>
                ) : (
                  <>
                    <div className="border-b border-slate-100 pb-2">
                      <h4 className="text-sm font-black text-slate-900">{activeArabicSet.title}</h4>
                      <p className="text-xs text-slate-500">{activeArabicSet.description}</p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <select
                        value={entryType}
                        onChange={(e) => setEntryType(e.target.value as ArabicEntryType)}
                        className="sm:col-span-3 px-2.5 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold"
                      >
                        <option value="kelime">Kelime</option>
                        <option value="cumle">Cümle</option>
                      </select>
                      <input
                        type="text"
                        dir="rtl"
                        value={entryArabic}
                        onChange={(e) => setEntryArabic(e.target.value)}
                        placeholder="Arapça"
                        className="sm:col-span-4 px-3 py-2 rounded-lg border border-slate-200 text-sm font-medium"
                      />
                      <input
                        type="text"
                        value={entryTurkish}
                        onChange={(e) => setEntryTurkish(e.target.value)}
                        placeholder="Türkçe anlam"
                        className="sm:col-span-5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold"
                      />
                      <input
                        type="text"
                        value={entryTranslit}
                        onChange={(e) => setEntryTranslit(e.target.value)}
                        placeholder="Okunuş (opsiyonel)"
                        className="sm:col-span-5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
                      />
                      <input
                        type="text"
                        value={entryRoot}
                        onChange={(e) => setEntryRoot(e.target.value)}
                        placeholder="Kök (opsiyonel)"
                        className="sm:col-span-4 px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
                      />
                      <button
                        type="button"
                        onClick={handleAddArabicEntry}
                        className="sm:col-span-3 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
                      >
                        + İçerik Ekle
                      </button>
                    </div>
                    <div className="max-h-[300px] overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
                      {activeArabicSet.items.map((it) => (
                        <div key={it.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600 shrink-0">
                              {it.entryType === 'cumle' ? 'Cümle' : 'Kelime'}
                            </span>
                            <span className="text-base font-bold text-amber-900 shrink-0" dir="rtl">
                              {it.arabic}
                            </span>
                            <span className="font-semibold text-slate-700 truncate">{it.turkish}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              markDirty((prev) => ({
                                ...prev,
                                arabicPresets: {
                                  customSets: prev.arabicPresets.customSets.map((s) =>
                                    s.id === activeArabicSet.id
                                      ? { ...s, items: s.items.filter((x) => x.id !== it.id) }
                                      : s
                                  ),
                                },
                              }))
                            }
                            aria-label="İçeriği sil"
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ))}
                      {activeArabicSet.items.length === 0 && (
                        <div className="py-8 text-center text-xs text-slate-400">
                          Bu pakette henüz kelime/cümle yok.
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* SECTION 2: RİSK, HASLAMA, DÖNÜŞ SÜRESİ & LİG EŞİKLERİ              */}
      {/* ================================================================= */}
      {activeSection === 'thresholds' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {/* Haftalık Ders Risk Eşikleri */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4 shadow-2xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div>
                <h3 className="text-sm font-black text-slate-900">Haftalık Ders Risk Eşikleri</h3>
                <p className="text-xs text-slate-500">
                  Öğrencinin haftalık verdiği ders sayısına göre durum rengi ve etiketi belirlenir.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  markDirty((prev) => ({
                    ...prev,
                    thresholds: {
                      ...prev.thresholds,
                      highRiskMaxLessons: DEFAULT_RAHLE_THRESHOLDS.highRiskMaxLessons,
                      mediumRiskMaxLessons: DEFAULT_RAHLE_THRESHOLDS.mediumRiskMaxLessons,
                      goodMaxLessons: DEFAULT_RAHLE_THRESHOLDS.goodMaxLessons,
                    },
                  }))
                }
                className="text-xs font-bold text-slate-500 hover:text-amber-700 cursor-pointer"
              >
                Varsayılan
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1 text-xs font-bold text-rose-800">
                <span>Yüksek Risk (≤)</span>
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={t.highRiskMaxLessons}
                  onChange={(e) =>
                    markDirty((prev) => ({
                      ...prev,
                      thresholds: { ...prev.thresholds, highRiskMaxLessons: Number(e.target.value) },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-rose-200 bg-rose-50/50 text-sm font-black text-rose-900"
                />
              </label>
              <label className="space-y-1 text-xs font-bold text-amber-800">
                <span>Orta Risk (≤)</span>
                <input
                  type="number"
                  min={1}
                  max={15}
                  value={t.mediumRiskMaxLessons}
                  onChange={(e) =>
                    markDirty((prev) => ({
                      ...prev,
                      thresholds: { ...prev.thresholds, mediumRiskMaxLessons: Number(e.target.value) },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-amber-200 bg-amber-50/50 text-sm font-black text-amber-900"
                />
              </label>
              <label className="space-y-1 text-xs font-bold text-emerald-800">
                <span>İyi Üst Sınır (≤)</span>
                <input
                  type="number"
                  min={2}
                  max={25}
                  value={t.goodMaxLessons}
                  onChange={(e) =>
                    markDirty((prev) => ({
                      ...prev,
                      thresholds: { ...prev.thresholds, goodMaxLessons: Number(e.target.value) },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50/50 text-sm font-black text-emerald-900"
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-2 text-[11px] font-bold">
              <span className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-800">
                Yüksek Risk: ≤{t.highRiskMaxLessons} ders
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900">
                Orta Risk: {t.highRiskMaxLessons + 1}–{t.mediumRiskMaxLessons} ders
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800">
                İyi: {t.mediumRiskMaxLessons + 1}–{t.goodMaxLessons} ders
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-teal-100 text-teal-900">
                Çok İyi: &gt;{t.goodMaxLessons} ders
              </span>
            </div>
          </div>

          {/* Haslama & Dönüş Süresi Eşikleri */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4 shadow-2xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div>
                <h3 className="text-sm font-black text-slate-900">Haslama &amp; Dönüş Süresi Kuralları</h3>
                <p className="text-xs text-slate-500">
                  Otomatik haslama uyarısı ve hatim dönüş süresi (yeşil/sarı/kırmızı) sınırlarını ayarlayın.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  markDirty((prev) => ({
                    ...prev,
                    thresholds: {
                      ...prev.thresholds,
                      haslamaWeakTurnsThreshold: DEFAULT_RAHLE_THRESHOLDS.haslamaWeakTurnsThreshold,
                      haslamaMaxScorePoint: DEFAULT_RAHLE_THRESHOLDS.haslamaMaxScorePoint,
                      turnIdealDays: DEFAULT_RAHLE_THRESHOLDS.turnIdealDays,
                      turnRiskDays: DEFAULT_RAHLE_THRESHOLDS.turnRiskDays,
                    },
                  }))
                }
                className="text-xs font-bold text-slate-500 hover:text-amber-700 cursor-pointer"
              >
                Varsayılan
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <label className="space-y-1 text-xs font-bold text-slate-700">
                <span>Haslama Dönüş</span>
                <input
                  type="number"
                  min={2}
                  max={10}
                  value={t.haslamaWeakTurnsThreshold}
                  onChange={(e) =>
                    markDirty((prev) => ({
                      ...prev,
                      thresholds: {
                        ...prev.thresholds,
                        haslamaWeakTurnsThreshold: Number(e.target.value),
                      },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-black"
                />
              </label>
              <label className="space-y-1 text-xs font-bold text-slate-700">
                <span>Haslama Puan (≤)</span>
                <input
                  type="number"
                  min={1}
                  max={3}
                  step={0.5}
                  value={t.haslamaMaxScorePoint}
                  onChange={(e) =>
                    markDirty((prev) => ({
                      ...prev,
                      thresholds: {
                        ...prev.thresholds,
                        haslamaMaxScorePoint: Number(e.target.value),
                      },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-black"
                />
              </label>
              <label className="space-y-1 text-xs font-bold text-emerald-800">
                <span>İdeal Süre (≤ gün)</span>
                <input
                  type="number"
                  min={15}
                  max={120}
                  value={t.turnIdealDays}
                  onChange={(e) =>
                    markDirty((prev) => ({
                      ...prev,
                      thresholds: { ...prev.thresholds, turnIdealDays: Number(e.target.value) },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50/50 text-sm font-black text-emerald-900"
                />
              </label>
              <label className="space-y-1 text-xs font-bold text-rose-800">
                <span>Risk Sınırı (&gt; gün)</span>
                <input
                  type="number"
                  min={20}
                  max={180}
                  value={t.turnRiskDays}
                  onChange={(e) =>
                    markDirty((prev) => ({
                      ...prev,
                      thresholds: { ...prev.thresholds, turnRiskDays: Number(e.target.value) },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-rose-200 bg-rose-50/50 text-sm font-black text-rose-900"
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-2 text-[11px] font-bold">
              <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800">
                Yeşil: ≤ {t.turnIdealDays} gün
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900">
                Sarı: {t.turnIdealDays}–{t.turnRiskDays} gün
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-800">
                Kırmızı: &gt; {t.turnRiskDays} gün
              </span>
            </div>
          </div>

          {/* Aylık Ligler */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4 shadow-2xs">
            <div className="border-b border-slate-100 pb-2.5">
              <h3 className="text-sm font-black text-slate-900">Aylık Lig Puan Eşikleri (Hilal / Yıldız / Bedir)</h3>
              <p className="text-xs text-slate-500">
                Öğrencilerin aylık toplam puanına göre otomatik atandığı lig sınırları.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs font-bold text-indigo-800">
                <span>Yıldız Ligi Alt Sınır (Puan)</span>
                <input
                  type="number"
                  min={10}
                  max={200}
                  value={t.yildizMin}
                  onChange={(e) =>
                    markDirty((prev) => ({
                      ...prev,
                      thresholds: { ...prev.thresholds, yildizMin: Number(e.target.value) },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-indigo-200 bg-indigo-50/50 text-sm font-black text-indigo-900"
                />
              </label>
              <label className="space-y-1 text-xs font-bold text-amber-800">
                <span>Bedir Ligi Alt Sınır (Puan)</span>
                <input
                  type="number"
                  min={20}
                  max={400}
                  value={t.bedirMin}
                  onChange={(e) =>
                    markDirty((prev) => ({
                      ...prev,
                      thresholds: { ...prev.thresholds, bedirMin: Number(e.target.value) },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-amber-200 bg-amber-50/50 text-sm font-black text-amber-900"
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-2 text-[11px] font-bold">
              <span className="px-2.5 py-1 rounded-lg bg-sky-100 text-sky-900">
                Hilal: 0–{Math.max(0, t.yildizMin - 1)} puan
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-indigo-100 text-indigo-900">
                Yıldız: {t.yildizMin}–{Math.max(t.yildizMin, t.bedirMin - 1)} puan
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900">
                Bedir: {t.bedirMin}+ puan
              </span>
            </div>
          </div>

          {/* Cüz Motivasyon Ünvan İsimleri */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4 shadow-2xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div>
                <h3 className="text-sm font-black text-slate-900">Cüz Motivasyon Ünvan İsimleri</h3>
                <p className="text-xs text-slate-500">
                  Öğrencinin tamamladığı cüz sayısına göre gösterilen motivasyon ünvanlarını özelleştirin.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  markDirty((prev) => ({
                    ...prev,
                    thresholds: {
                      ...prev.thresholds,
                      motivationTitles: { ...DEFAULT_MOTIVATION_TITLES },
                    },
                  }))
                }
                className="text-xs font-bold text-slate-500 hover:text-amber-700 cursor-pointer"
              >
                Varsayılan
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {MOTIVATION_TITLE_KEYS.map((key) => {
                const tier = MOTIVATION_TIERS.find((x) => x.id === key);
                return (
                  <label key={key} className="space-y-1 text-xs font-bold text-slate-700">
                    <span className="flex items-center justify-between">
                      <span>{tier?.cuzRangeLabel}</span>
                      <span className="text-[10px] text-slate-400">Varsayılan: {DEFAULT_MOTIVATION_TITLES[key]}</span>
                    </span>
                    <input
                      type="text"
                      value={t.motivationTitles[key] || ''}
                      onChange={(e) =>
                        markDirty((prev) => ({
                          ...prev,
                          thresholds: {
                            ...prev.thresholds,
                            motivationTitles: {
                              ...prev.thresholds.motivationTitles,
                              [key]: e.target.value,
                            },
                          },
                        }))
                      }
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-900 focus:bg-white focus:border-amber-500 outline-none"
                    />
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* SECTION 3: HAFIZ TAKİP (MEZUN) AYARLARI                            */}
      {/* ================================================================= */}
      {activeSection === 'hafiz_takip' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-5 shadow-2xs max-w-2xl">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-base font-black text-slate-900">Hafız Takip (Mezun) Ayarları</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Mezun hafızların otomatik davet uyarısı ve toplam izleme süresini belirleyin.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                markDirty((prev) => ({
                  ...prev,
                  hafizTakip: { ...DEFAULT_HAFIZ_TAKIP_SETTINGS },
                }))
              }
              className="text-xs font-bold text-slate-500 hover:text-amber-700 cursor-pointer"
            >
              Varsayılana Dön
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1.5 text-xs font-bold text-slate-700">
              <span>&ldquo;Kursa Davet Et&rdquo; Uyarı Süresi (Gün)</span>
              <input
                type="number"
                min={30}
                max={1825}
                value={ht.inviteAlertDays}
                onChange={(e) =>
                  markDirty((prev) => ({
                    ...prev,
                    hafizTakip: {
                      ...prev.hafizTakip,
                      inviteAlertDays: Number(e.target.value) || 365,
                    },
                  }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-amber-200 bg-amber-50/40 text-base font-black text-amber-950"
              />
              <span className="text-[11px] font-medium text-slate-500 block">
                Varsayılan: 365 gün (yaklaşık {(ht.inviteAlertDays / 365).toFixed(1)} yıl)
              </span>
            </label>

            <label className="space-y-1.5 text-xs font-bold text-slate-700">
              <span>Toplam Mezun Takip Süresi (Yıl)</span>
              <input
                type="number"
                min={1}
                max={15}
                value={ht.totalTrackingYears}
                onChange={(e) =>
                  markDirty((prev) => ({
                    ...prev,
                    hafizTakip: {
                      ...prev.hafizTakip,
                      totalTrackingYears: Number(e.target.value) || 5,
                    },
                  }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-teal-200 bg-teal-50/40 text-base font-black text-teal-950"
              />
              <span className="text-[11px] font-medium text-slate-500 block">
                Varsayılan: 5 yıl izleme çizelgesi
              </span>
            </label>
          </div>

          <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-4 text-xs text-amber-950 leading-relaxed">
            <strong>Önizleme:</strong> Kurstan ayrılmasının üzerinden <strong>{ht.inviteAlertDays} gün</strong> geçen ve hafızlıkla ilgilenmeyen mezunlar için otomatik <strong>&ldquo;Kursa Davet Et&rdquo;</strong> uyarısı gösterilecek; mezun izleme süreci toplam <strong>{ht.totalTrackingYears} yıl</strong> boyunca takip edilecektir.
          </div>
        </div>
      )}
    </div>
  );
};
