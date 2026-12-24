import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  BookMarked,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  EyeOff,
  FileText,
  Gauge,
  Languages,
  Plus,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  Trash2,
  Users,
} from 'lucide-react';
import {
  ALIM_GRADE_KEYS,
  DEFAULT_BEP_BOARD_MEMBERS,
  DEFAULT_BEP_SUBJECTS,
  DEFAULT_HIZLI_OKUMA_GRADE_TARGETS,
  DEFAULT_HOMEWORK_BADGES,
  DEFAULT_KELIMELIK_BADGES,
  countTurkishWords,
  createDefaultAlimModuleSettings,
  fetchAlimModuleSettingsFresh,
  mergeAlimModuleSettings,
  saveAlimModuleSettings,
  type AlimBadgeThreshold,
  type AlimGradeKey,
  type AlimModuleSettings as AlimModuleSettingsType,
  type BepGoalTemplate,
  type CustomEdebiyatEntry,
  type CustomKelimelikWord,
  type CustomMakaleEntry,
  type CustomSpeedReadingText,
} from '../../utils/alimModuleSettingsService';
import type { EdebiyatGenre, EdebiyatGrade, EdebiyatTradition } from '../../types/edebiyat';
import { SaveStatusBadge, type FormSaveStatus } from '../ui/SaveStatusBadge';

type AlimSettingsSectionId = 'kelimelik' | 'makale_edebiyat' | 'hizli_okuma' | 'odev_rozet' | 'bep';

interface AlimModuleSettingsProps {
  state: any;
  actions: any;
}

const GENRE_OPTIONS: Array<{ value: EdebiyatGenre; label: string }> = [
  { value: 'siir', label: 'Şiir' },
  { value: 'kitap_alintisi', label: 'Kitap Alıntısı' },
  { value: 'retorik', label: 'Retorik / Hitabet' },
  { value: 'vecize', label: 'Vecize / Özdeyiş' },
];

const DIFFICULTY_OPTIONS: Array<CustomMakaleEntry['difficulty']> = [
  'Temel',
  'Orta',
  'İleri',
  'Akademik',
];

export const AlimModuleSettings: React.FC<AlimModuleSettingsProps> = ({ state, actions }) => {
  const { activeSchoolId = 'default', currentUser, alimModuleSettings, badges = [] } = state;

  const [activeSection, setActiveSection] = useState<AlimSettingsSectionId>('kelimelik');
  const [draft, setDraft] = useState<AlimModuleSettingsType>(() =>
    mergeAlimModuleSettings(alimModuleSettings)
  );
  const [saveStatus, setSaveStatus] = useState<FormSaveStatus>('saved');
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [loadingRemote, setLoadingRemote] = useState(false);

  // Kelimelik local UI states
  const [wordGradeFilter, setWordGradeFilter] = useState<AlimGradeKey | 'all'>('all');
  const [wordSearch, setWordSearch] = useState('');
  const [newWordGrade, setNewWordGrade] = useState<AlimGradeKey | 'all'>('5');
  const [newWordText, setNewWordText] = useState('');
  const [newWordMeaning, setNewWordMeaning] = useState('');
  const [newWordContext, setNewWordContext] = useState('');
  const [editingWordId, setEditingWordId] = useState<string | null>(null);

  // Makale & Edebiyat local UI states
  const [makaleSubTab, setMakaleSubTab] = useState<'targets' | 'articles' | 'edebiyat'>('targets');
  const [newArticleTitle, setNewArticleTitle] = useState('');
  const [newArticleCategory, setNewArticleCategory] = useState('Bilim & Teknoloji');
  const [newArticleWorkshop, setNewArticleWorkshop] = useState<1 | 2>(1);
  const [newArticleDifficulty, setNewArticleDifficulty] = useState<CustomMakaleEntry['difficulty']>('Orta');
  const [newArticleDuration, setNewArticleDuration] = useState(10);
  const [newArticleText, setNewArticleText] = useState('');
  const [newArticleSummary, setNewArticleSummary] = useState('');
  const [newArticleMainIdea, setNewArticleMainIdea] = useState('');

  const [newEdebGrade, setNewEdebGrade] = useState<EdebiyatGrade>(5);
  const [newEdebTitle, setNewEdebTitle] = useState('');
  const [newEdebAuthor, setNewEdebAuthor] = useState('');
  const [newEdebEra, setNewEdebEra] = useState('Günümüz');
  const [newEdebGenre, setNewEdebGenre] = useState<EdebiyatGenre>('kitap_alintisi');
  const [newEdebTradition, setNewEdebTradition] = useState<EdebiyatTradition>('turk_islam');
  const [newEdebContent, setNewEdebContent] = useState('');
  const [newEdebNote, setNewEdebNote] = useState('');
  const [newEdebPrompt, setNewEdebPrompt] = useState('');

  // Hızlı Okuma local UI states
  const [newTextTitle, setNewTextTitle] = useState('');
  const [newTextContent, setNewTextContent] = useState('');
  const [editingTextId, setEditingTextId] = useState<string | null>(null);

  // BEP local UI states
  const [newBepSubject, setNewBepSubject] = useState('');
  const [newTemplateSubject, setNewTemplateSubject] = useState('Türkçe');
  const [newTemplateLong, setNewTemplateLong] = useState('');
  const [newTemplateShort, setNewTemplateShort] = useState('');
  const [newTemplateCriteria, setNewTemplateCriteria] = useState('%80 doğrulukla gerçekleştirir.');
  const [newTemplateMethod, setNewTemplateMethod] = useState('Model olma, doğrudan öğretim');
  const [newTemplateMaterials, setNewTemplateMaterials] = useState('Çalışma kâğıtları, görsel kartlar');
  const [newBoardTitle, setNewBoardTitle] = useState('');
  const [newBoardName, setNewBoardName] = useState('');

  useEffect(() => {
    let active = true;
    setLoadingRemote(true);
    fetchAlimModuleSettingsFresh(activeSchoolId)
      .then((loaded) => {
        if (!active) return;
        setDraft(loaded);
        actions?.setAlimModuleSettings?.(loaded);
        setSaveStatus('saved');
      })
      .finally(() => {
        if (active) setLoadingRemote(false);
      });
    return () => {
      active = false;
    };
  }, [activeSchoolId]);

  const markDirty = (updater: (prev: AlimModuleSettingsType) => AlimModuleSettingsType) => {
    setDraft((prev) => updater(prev));
    setSaveStatus('unsaved');
    setStatusMessage(null);
  };

  const handleSaveAll = async () => {
    setSaveStatus('saving');
    setStatusMessage(null);
    try {
      const saved = await saveAlimModuleSettings(
        activeSchoolId,
        draft,
        currentUser?.name || currentUser?.username || 'Yönetici'
      );
      setDraft(saved);
      actions?.setAlimModuleSettings?.(saved);
      setSaveStatus('saved');
      setStatusMessage({
        type: 'success',
        text: 'ALİM modül ayarları kaydedildi ve tüm ekranlara uygulandı.',
      });
      actions?.showToast?.('ALİM modül ayarları kaydedildi.', 'success');
    } catch (err) {
      console.error('[AlimModuleSettings] save error:', err);
      setSaveStatus('error');
      setStatusMessage({
        type: 'error',
        text: 'Ayarlar kaydedilirken bir hata oluştu. Lütfen tekrar deneyin.',
      });
      actions?.showToast?.('ALİM ayarları kaydedilemedi.', 'error');
    }
  };

  const handleResetSection = (section: AlimSettingsSectionId) => {
    const defaults = createDefaultAlimModuleSettings();
    markDirty((prev) => {
      if (section === 'kelimelik') return { ...prev, kelimelik: defaults.kelimelik };
      if (section === 'makale_edebiyat') return { ...prev, makaleEdebiyat: defaults.makaleEdebiyat };
      if (section === 'hizli_okuma') return { ...prev, hizliOkuma: defaults.hizliOkuma };
      if (section === 'odev_rozet') return { ...prev, homeworkBadges: defaults.homeworkBadges };
      return { ...prev, bep: defaults.bep };
    });
    setStatusMessage({
      type: 'info',
      text: 'Seçili bölüm varsayılan değerlere döndürüldü. Kalıcı olması için Kaydet butonuna basın.',
    });
  };

  // Filtered Kelimelik words
  const filteredWords = useMemo(() => {
    const q = wordSearch.trim().toLocaleLowerCase('tr-TR');
    return draft.kelimelik.customWords.filter((w) => {
      if (wordGradeFilter !== 'all' && w.gradeLevel !== wordGradeFilter && w.gradeLevel !== 'all') {
        return false;
      }
      if (!q) return true;
      return (
        w.word.toLocaleLowerCase('tr-TR').includes(q) ||
        w.meaning.toLocaleLowerCase('tr-TR').includes(q) ||
        (w.context || '').toLocaleLowerCase('tr-TR').includes(q)
      );
    });
  }, [draft.kelimelik.customWords, wordGradeFilter, wordSearch]);

  const allBepSubjects = useMemo(() => {
    return Array.from(new Set([...DEFAULT_BEP_SUBJECTS, ...draft.bep.customSubjects]));
  }, [draft.bep.customSubjects]);

  const handleAddOrUpdateWord = () => {
    const word = newWordText.trim();
    const meaning = newWordMeaning.trim();
    if (!word || !meaning) {
      setStatusMessage({ type: 'error', text: 'Kelime ve anlam alanları boş bırakılamaz.' });
      return;
    }
    markDirty((prev) => {
      if (editingWordId) {
        return {
          ...prev,
          kelimelik: {
            ...prev.kelimelik,
            customWords: prev.kelimelik.customWords.map((item) =>
              item.id === editingWordId
                ? {
                    ...item,
                    gradeLevel: newWordGrade,
                    word,
                    meaning,
                    context: newWordContext.trim() || undefined,
                  }
                : item
            ),
          },
        };
      }
      const nextWord: CustomKelimelikWord = {
        id: `kw_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        gradeLevel: newWordGrade,
        word,
        meaning,
        context: newWordContext.trim() || undefined,
      };
      return {
        ...prev,
        kelimelik: {
          ...prev.kelimelik,
          customWords: [nextWord, ...prev.kelimelik.customWords],
        },
      };
    });
    setNewWordText('');
    setNewWordMeaning('');
    setNewWordContext('');
    setEditingWordId(null);
  };

  const handleEditWord = (item: CustomKelimelikWord) => {
    setEditingWordId(item.id);
    setNewWordGrade(item.gradeLevel);
    setNewWordText(item.word);
    setNewWordMeaning(item.meaning);
    setNewWordContext(item.context || '');
  };

  const handleAddArticle = () => {
    const title = newArticleTitle.trim();
    const text = newArticleText.trim();
    if (!title || !text) {
      setStatusMessage({ type: 'error', text: 'Makale başlığı ve metni zorunludur.' });
      return;
    }
    const next: CustomMakaleEntry = {
      id: `art_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title,
      category: newArticleCategory.trim() || 'Okul Özel Seçki',
      workshopId: newArticleWorkshop,
      difficulty: newArticleDifficulty,
      duration: Math.max(2, Math.min(60, Number(newArticleDuration) || 10)),
      text,
      summary: newArticleSummary.trim(),
      mainIdea: newArticleMainIdea.trim(),
    };
    markDirty((prev) => ({
      ...prev,
      makaleEdebiyat: {
        ...prev.makaleEdebiyat,
        customArticles: [next, ...prev.makaleEdebiyat.customArticles],
      },
    }));
    setNewArticleTitle('');
    setNewArticleText('');
    setNewArticleSummary('');
    setNewArticleMainIdea('');
  };

  const handleAddEdebiyatWork = () => {
    const title = newEdebTitle.trim();
    const content = newEdebContent.trim();
    if (!title || !content) {
      setStatusMessage({ type: 'error', text: 'Eser başlığı ve metni zorunludur.' });
      return;
    }
    const next: CustomEdebiyatEntry = {
      id: `edeb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      grade: newEdebGrade,
      title,
      author: newEdebAuthor.trim() || 'Anonim',
      era: newEdebEra.trim() || 'Günümüz',
      genre: newEdebGenre,
      tradition: newEdebTradition,
      content,
      literaryNote: newEdebNote.trim(),
      scenarioPrompt: newEdebPrompt.trim(),
    };
    markDirty((prev) => ({
      ...prev,
      makaleEdebiyat: {
        ...prev.makaleEdebiyat,
        customEdebiyatWorks: [next, ...prev.makaleEdebiyat.customEdebiyatWorks],
      },
    }));
    setNewEdebTitle('');
    setNewEdebAuthor('');
    setNewEdebContent('');
    setNewEdebNote('');
    setNewEdebPrompt('');
  };

  const handleAddOrUpdateSpeedText = () => {
    const title = newTextTitle.trim();
    const text = newTextContent.trim();
    if (!title || !text) {
      setStatusMessage({ type: 'error', text: 'Okuma metni başlığı ve içeriği zorunludur.' });
      return;
    }
    const words = countTurkishWords(text);
    markDirty((prev) => {
      if (editingTextId) {
        return {
          ...prev,
          hizliOkuma: {
            ...prev.hizliOkuma,
            customTexts: prev.hizliOkuma.customTexts.map((t) =>
              t.id === editingTextId ? { ...t, title, text, words } : t
            ),
          },
        };
      }
      const next: CustomSpeedReadingText = {
        id: `sr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title,
        text,
        words,
      };
      return {
        ...prev,
        hizliOkuma: {
          ...prev.hizliOkuma,
          customTexts: [next, ...prev.hizliOkuma.customTexts],
        },
      };
    });
    setNewTextTitle('');
    setNewTextContent('');
    setEditingTextId(null);
  };

  const updateBadgeRow = (
    target: 'kelimelik' | 'homework',
    idx: number,
    patch: Partial<AlimBadgeThreshold>
  ) => {
    markDirty((prev) => {
      const list =
        target === 'kelimelik'
          ? [...prev.kelimelik.badgeThresholds]
          : [...prev.homeworkBadges.badgeThresholds];
      list[idx] = { ...list[idx], ...patch };
      if (target === 'kelimelik') {
        return { ...prev, kelimelik: { ...prev.kelimelik, badgeThresholds: list } };
      }
      return { ...prev, homeworkBadges: { ...prev.homeworkBadges, badgeThresholds: list } };
    });
  };

  const addBadgeRow = (target: 'kelimelik' | 'homework') => {
    const next: AlimBadgeThreshold = {
      id: `${target}_b_${Date.now()}`,
      title: 'Yeni Rozet',
      threshold: target === 'kelimelik' ? 100 : 10,
      emoji: '🏅',
    };
    markDirty((prev) =>
      target === 'kelimelik'
        ? {
            ...prev,
            kelimelik: {
              ...prev.kelimelik,
              badgeThresholds: [...prev.kelimelik.badgeThresholds, next],
            },
          }
        : {
            ...prev,
            homeworkBadges: {
              ...prev.homeworkBadges,
              badgeThresholds: [...prev.homeworkBadges.badgeThresholds, next],
            },
          }
    );
  };

  const removeBadgeRow = (target: 'kelimelik' | 'homework', idx: number) => {
    markDirty((prev) => {
      const source =
        target === 'kelimelik'
          ? prev.kelimelik.badgeThresholds
          : prev.homeworkBadges.badgeThresholds;
      if (source.length <= 1) return prev;
      const next = source.filter((_, i) => i !== idx);
      return target === 'kelimelik'
        ? { ...prev, kelimelik: { ...prev.kelimelik, badgeThresholds: next } }
        : { ...prev, homeworkBadges: { ...prev.homeworkBadges, badgeThresholds: next } };
    });
  };

  const handleSyncBadgesToSchool = async () => {
    if (!actions?.handleUpdateBadges) {
      setStatusMessage({
        type: 'info',
        text: 'Rozet eşikleri bu bölümde saklanır; okul rozet listesi senkronizasyonu mevcut değil.',
      });
      return;
    }
    try {
      const mapped = draft.homeworkBadges.badgeThresholds.map((b) => ({
        id: b.id,
        title: b.title,
        threshold: b.threshold,
        emoji: b.emoji,
      }));
      await actions.handleUpdateBadges(mapped);
      setStatusMessage({
        type: 'success',
        text: 'Ödev rozet eşikleri okulun aktif rozet listesiyle senkronize edildi.',
      });
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'Rozet senkronizasyonu sırasında hata oluştu.',
      });
    }
  };

  const handleAddBepSubject = () => {
    const label = newBepSubject.trim();
    if (!label) return;
    if (allBepSubjects.some((s) => s.toLocaleLowerCase('tr-TR') === label.toLocaleLowerCase('tr-TR'))) {
      setStatusMessage({ type: 'info', text: 'Bu ders zaten listede mevcut.' });
      return;
    }
    markDirty((prev) => ({
      ...prev,
      bep: {
        ...prev.bep,
        customSubjects: [...prev.bep.customSubjects, label],
      },
    }));
    setNewBepSubject('');
  };

  const handleAddGoalTemplate = () => {
    const longTerm = newTemplateLong.trim();
    if (!longTerm) {
      setStatusMessage({ type: 'error', text: 'Uzun dönemli amaç metni zorunludur.' });
      return;
    }
    const next: BepGoalTemplate = {
      id: `gt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      subject: newTemplateSubject || 'Türkçe',
      longTermTitle: longTerm,
      shortTermTitle: newTemplateShort.trim(),
      criteria: newTemplateCriteria.trim() || '%80 doğrulukla gerçekleştirir.',
      method: newTemplateMethod.trim() || 'Model olma, doğrudan öğretim',
      materials: newTemplateMaterials.trim() || 'Çalışma kâğıtları, görsel kartlar',
    };
    markDirty((prev) => ({
      ...prev,
      bep: {
        ...prev.bep,
        goalTemplates: [next, ...prev.bep.goalTemplates],
      },
    }));
    setNewTemplateLong('');
    setNewTemplateShort('');
  };

  const handleAddBoardMember = () => {
    const title = newBoardTitle.trim();
    if (!title) return;
    markDirty((prev) => ({
      ...prev,
      bep: {
        ...prev.bep,
        defaultBoardMembers: [
          ...prev.bep.defaultBoardMembers,
          { id: `bm_${Date.now()}`, title, name: newBoardName.trim() },
        ],
      },
    }));
    setNewBoardTitle('');
    setNewBoardName('');
  };

  const sections: Array<{
    id: AlimSettingsSectionId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string;
  }> = [
    {
      id: 'kelimelik',
      label: 'Kelimelik Ayarları',
      icon: Languages,
      badge: draft.kelimelik.customWords.length > 0 ? `${draft.kelimelik.customWords.length}` : undefined,
    },
    {
      id: 'makale_edebiyat',
      label: 'Makale & Edebiyat',
      icon: BookOpen,
      badge:
        draft.makaleEdebiyat.customArticles.length + draft.makaleEdebiyat.customEdebiyatWorks.length > 0
          ? `${draft.makaleEdebiyat.customArticles.length + draft.makaleEdebiyat.customEdebiyatWorks.length}`
          : undefined,
    },
    {
      id: 'hizli_okuma',
      label: 'Hızlı Okuma',
      icon: Gauge,
      badge: `${draft.hizliOkuma.courseDurationDays}g`,
    },
    {
      id: 'odev_rozet',
      label: 'Ödev & Rozet',
      icon: Award,
      badge: `${draft.homeworkBadges.pdfMaxSizeMb}MB`,
    },
    {
      id: 'bep',
      label: 'BEP Modülü',
      icon: Users,
      badge: draft.bep.goalTemplates.length > 0 ? `${draft.bep.goalTemplates.length}` : undefined,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
                <SlidersHorizontal className="w-5 h-5" />
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">ALİM Modül Ayarları</h2>
              <SaveStatusBadge status={saveStatus} />
            </div>
            <p className="text-xs sm:text-sm text-slate-500 pl-0 sm:pl-11">
              Kelimelik, Makale Okulu, Edebiyat Köşesi, Hızlı Okuma, Ödev/PDF limitleri ve BEP şablonlarını
              okulunuza özel yönetin. Özel ayar kaydedilmediğinde mevcut varsayılan değerler korunur.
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
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs sm:text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 transition-colors shadow-sm cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saveStatus === 'saving' ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
            </button>
          </div>
        </div>

        {/* Status banner */}
        {statusMessage && (
          <div
            className={`mt-4 flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-medium border ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : statusMessage.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : 'bg-blue-50 border-blue-200 text-blue-800'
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
                    ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-800'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{sec.label}</span>
                {sec.badge && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                      active ? 'bg-white/20 text-white' : 'bg-white text-slate-500 border border-slate-200'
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

      {/* SECTION 1: KELİMELİK AYARLARI */}
      {activeSection === 'kelimelik' && (
        <div className="space-y-5">
          {/* Daily target & Badge thresholds */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Languages className="w-4 h-4 text-blue-600" />
                Günlük Kelime Hedefi
              </h3>
              <p className="text-xs text-slate-500">
                Öğrencilerin Kelimelik modülünde günlük çalışması önerilen hedef kelime sayısı.
              </p>
              <div className="flex items-center gap-3 pt-1">
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={draft.kelimelik.dailyTargetWords}
                  onChange={(e) =>
                    markDirty((prev) => ({
                      ...prev,
                      kelimelik: {
                        ...prev.kelimelik,
                        dailyTargetWords: Math.max(1, Math.min(200, Number(e.target.value) || 1)),
                      },
                    }))
                  }
                  className="w-28 px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <span className="text-xs font-semibold text-slate-500">kelime / gün</span>
              </div>
            </div>

            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <Award className="w-4 h-4 text-amber-500" />
                  Kelimelik Başarı Rozet Eşikleri
                </h3>
                <button
                  type="button"
                  onClick={() => addBadgeRow('kelimelik')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Rozet Ekle
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {draft.kelimelik.badgeThresholds.map((b, idx) => (
                  <div
                    key={b.id}
                    className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200"
                  >
                    <input
                      type="text"
                      value={b.emoji}
                      aria-label="Rozet simgesi"
                      onChange={(e) => updateBadgeRow('kelimelik', idx, { emoji: e.target.value })}
                      className="w-10 text-center py-1 rounded-lg border border-slate-200 bg-white text-sm"
                    />
                    <input
                      type="text"
                      value={b.title}
                      aria-label="Rozet adı"
                      onChange={(e) => updateBadgeRow('kelimelik', idx, { title: e.target.value })}
                      className="flex-1 min-w-0 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800"
                    />
                    <input
                      type="number"
                      min={1}
                      value={b.threshold}
                      aria-label="Hedef kelime sayısı"
                      onChange={(e) =>
                        updateBadgeRow('kelimelik', idx, {
                          threshold: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                      className="w-16 px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-900 text-right"
                    />
                    <button
                      type="button"
                      onClick={() => removeBadgeRow('kelimelik', idx)}
                      aria-label="Rozeti sil"
                      className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-slate-400">
                Varsayılan eşikler: {DEFAULT_KELIMELIK_BADGES.map((b) => `${b.title} (${b.threshold})`).join(' · ')}
              </p>
            </div>
          </div>

          {/* School Custom Word Pool */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-800">Okula Özel Kelime & Anlam Havuzu</h3>
                <p className="text-xs text-slate-500">
                  Eklediğiniz kelimeler seçilen sınıf düzeyindeki öğrencilerin Kelimelik havuzuna otomatik
                  eklenir.
                </p>
              </div>
              <span className="text-xs font-semibold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-100 w-fit">
                {draft.kelimelik.customWords.length} özel kelime
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div className="md:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Sınıf</label>
                <select
                  value={newWordGrade}
                  onChange={(e) => setNewWordGrade(e.target.value as AlimGradeKey | 'all')}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800"
                >
                  <option value="all">Tüm Sınıflar</option>
                  {ALIM_GRADE_KEYS.map((g) => (
                    <option key={g} value={g}>
                      {g}. Sınıf
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-3">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Kelime</label>
                <input
                  type="text"
                  placeholder="Örn: Müşfik"
                  value={newWordText}
                  onChange={(e) => setNewWordText(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900"
                />
              </div>
              <div className="md:col-span-4">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Anlamı</label>
                <input
                  type="text"
                  placeholder="Örn: Şefkatli, merhametli, sevecen"
                  value={newWordMeaning}
                  onChange={(e) => setNewWordMeaning(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900"
                />
              </div>
              <div className="md:col-span-3 flex items-end gap-2">
                <button
                  type="button"
                  onClick={handleAddOrUpdateWord}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {editingWordId ? 'Güncelle' : 'Kelime Ekle'}
                </button>
                {editingWordId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingWordId(null);
                      setNewWordText('');
                      setNewWordMeaning('');
                      setNewWordContext('');
                    }}
                    className="px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    İptal
                  </button>
                )}
              </div>
              <div className="md:col-span-12">
                <input
                  type="text"
                  placeholder="İsteğe bağlı örnek cümle veya bağlam notu..."
                  value={newWordContext}
                  onChange={(e) => setNewWordContext(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Kelime veya anlam ara..."
                  value={wordSearch}
                  onChange={(e) => setWordSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="flex gap-1.5 flex-wrap">
                {(['all', ...ALIM_GRADE_KEYS] as Array<AlimGradeKey | 'all'>).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setWordGradeFilter(g)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      wordGradeFilter === g
                        ? 'bg-slate-800 text-white border-slate-800'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {g === 'all' ? 'Tümü' : `${g}. Sınıf`}
                  </button>
                ))}
              </div>
            </div>

            {filteredWords.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                Henüz bu filtrede özel kelime eklenmemiş. Öğrenciler varsayılan kelime havuzunu kullanmaya
                devam eder.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
                {filteredWords.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-white hover:border-blue-200 transition-colors"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-slate-900">{item.word}</span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold">
                          {item.gradeLevel === 'all' ? 'Tüm Sınıflar' : `${item.gradeLevel}. Sınıf`}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">{item.meaning}</p>
                      {item.context && <p className="text-[11px] text-slate-400 italic">{item.context}</p>}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleEditWord(item)}
                        className="px-2 py-1 rounded-lg text-[11px] font-semibold text-blue-600 hover:bg-blue-50 cursor-pointer"
                      >
                        Düzenle
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          markDirty((prev) => ({
                            ...prev,
                            kelimelik: {
                              ...prev.kelimelik,
                              customWords: prev.kelimelik.customWords.filter((w) => w.id !== item.id),
                            },
                          }))
                        }
                        aria-label={`${item.word} kelimesini sil`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 2: MAKALE OKULU & EDEBİYAT KÖŞESİ */}
      {activeSection === 'makale_edebiyat' && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'targets', label: 'Hedefler & Sınıf Görünürlüğü', icon: SlidersHorizontal },
              {
                id: 'articles',
                label: `Özel Makaleler (${draft.makaleEdebiyat.customArticles.length})`,
                icon: FileText,
              },
              {
                id: 'edebiyat',
                label: `Özel Edebiyat Eserleri (${draft.makaleEdebiyat.customEdebiyatWorks.length})`,
                icon: BookMarked,
              },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMakaleSubTab(tab.id as any)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                    makaleSubTab === tab.id
                      ? 'bg-slate-800 text-white border-slate-800'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {makaleSubTab === 'targets' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
                <h3 className="text-sm font-bold text-slate-800">Hedef Çalışma Sayıları</h3>
                <div className="space-y-3">
                  {[
                    {
                      key: 'makaleTargetCount' as const,
                      label: 'Makale Kütüphanesi Hedefi',
                      hint: 'Varsayılan: 20 makale',
                    },
                    {
                      key: 'sozelMantikTargetCount' as const,
                      label: 'Sözel Mantık Atölyesi Hedefi',
                      hint: 'Varsayılan: 20 soru',
                    },
                    {
                      key: 'edebiyatTargetCount' as const,
                      label: 'Edebiyat Köşesi Hedefi (Sınıf Bazlı)',
                      hint: 'Varsayılan: 18 eser',
                    },
                  ].map((field) => (
                    <div
                      key={field.key}
                      className="flex items-center justify-between gap-4 p-3 rounded-xl bg-slate-50 border border-slate-200"
                    >
                      <div>
                        <p className="text-xs font-bold text-slate-800">{field.label}</p>
                        <p className="text-[11px] text-slate-500">{field.hint}</p>
                      </div>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={draft.makaleEdebiyat[field.key]}
                        onChange={(e) =>
                          markDirty((prev) => ({
                            ...prev,
                            makaleEdebiyat: {
                              ...prev.makaleEdebiyat,
                              [field.key]: Math.max(1, Math.min(100, Number(e.target.value) || 1)),
                            },
                          }))
                        }
                        className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-bold text-right text-slate-900"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-800">Sınıf Düzeyine Göre İçerik Görünürlüğü</h3>
                  <p className="text-xs text-slate-500">
                    Kapattığınız sekmeler ilgili sınıf düzeyindeki öğrencilerin Makale Okulu ekranında gizlenir.
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-slate-500 border-b border-slate-200">
                        <th className="text-left py-2 font-semibold">Sınıf</th>
                        <th className="text-center py-2 font-semibold">Makale</th>
                        <th className="text-center py-2 font-semibold">Sözel Mantık</th>
                        <th className="text-center py-2 font-semibold">Edebiyat</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {ALIM_GRADE_KEYS.map((g) => {
                        const gv = draft.makaleEdebiyat.gradeVisibility[g];
                        return (
                          <tr key={g}>
                            <td className="py-2.5 font-bold text-slate-800">{g}. Sınıf</td>
                            {(['makale', 'sozelMantik', 'edebiyat'] as const).map((mod) => {
                              const enabled = gv[mod];
                              return (
                                <td key={mod} className="text-center py-2.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      markDirty((prev) => ({
                                        ...prev,
                                        makaleEdebiyat: {
                                          ...prev.makaleEdebiyat,
                                          gradeVisibility: {
                                            ...prev.makaleEdebiyat.gradeVisibility,
                                            [g]: {
                                              ...prev.makaleEdebiyat.gradeVisibility[g],
                                              [mod]: !enabled,
                                            },
                                          },
                                        },
                                      }))
                                    }
                                    aria-label={`${g}. sınıf ${mod} görünürlüğü`}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                                      enabled
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                        : 'bg-slate-100 text-slate-500 border-slate-200'
                                    }`}
                                  >
                                    {enabled ? (
                                      <>
                                        <Eye className="w-3 h-3" /> Açık
                                      </>
                                    ) : (
                                      <>
                                        <EyeOff className="w-3 h-3" /> Gizli
                                      </>
                                    )}
                                  </button>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {makaleSubTab === 'articles' && (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
              <h3 className="text-sm font-bold text-slate-800">Okula Özel Makale Ekle</h3>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="md:col-span-5">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Başlık</label>
                  <input
                    type="text"
                    value={newArticleTitle}
                    onChange={(e) => setNewArticleTitle(e.target.value)}
                    placeholder="Örn: Zamanı Verimli Kullanma Sanatı"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Kategori</label>
                  <input
                    type="text"
                    value={newArticleCategory}
                    onChange={(e) => setNewArticleCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Atölye</label>
                  <select
                    value={newArticleWorkshop}
                    onChange={(e) => setNewArticleWorkshop(Number(e.target.value) === 2 ? 2 : 1)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
                  >
                    <option value={1}>1. Atölye (5-6)</option>
                    <option value={2}>2. Atölye (7-8)</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Zorluk / dk</label>
                  <div className="flex gap-1.5">
                    <select
                      value={newArticleDifficulty}
                      onChange={(e) =>
                        setNewArticleDifficulty(e.target.value as CustomMakaleEntry['difficulty'])
                      }
                      className="flex-1 min-w-0 px-2 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                    >
                      {DIFFICULTY_OPTIONS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={2}
                      max={60}
                      value={newArticleDuration}
                      onChange={(e) => setNewArticleDuration(Number(e.target.value) || 10)}
                      className="w-14 px-2 py-2 rounded-xl border border-slate-300 bg-white text-xs text-center"
                    />
                  </div>
                </div>
                <div className="md:col-span-12">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Makale Metni</label>
                  <textarea
                    rows={4}
                    value={newArticleText}
                    onChange={(e) => setNewArticleText(e.target.value)}
                    placeholder="Öğrencilerin analiz edeceği makale metnini buraya girin..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                  />
                </div>
                <div className="md:col-span-5">
                  <input
                    type="text"
                    value={newArticleSummary}
                    onChange={(e) => setNewArticleSummary(e.target.value)}
                    placeholder="Kısa özet (isteğe bağlı)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                  />
                </div>
                <div className="md:col-span-5">
                  <input
                    type="text"
                    value={newArticleMainIdea}
                    onChange={(e) => setNewArticleMainIdea(e.target.value)}
                    placeholder="Ana düşünce (örnek çözüm için)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                  />
                </div>
                <div className="md:col-span-2">
                  <button
                    type="button"
                    onClick={handleAddArticle}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Ekle
                  </button>
                </div>
              </div>

              {draft.makaleEdebiyat.customArticles.length === 0 ? (
                <div className="text-center py-6 text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                  Henüz özel makale eklenmemiş.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {draft.makaleEdebiyat.customArticles.map((art) => (
                    <div
                      key={art.id}
                      className="flex items-start justify-between gap-3 p-3.5 rounded-xl border border-slate-200 bg-white"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-slate-900">{art.title}</span>
                          <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-bold">
                            {art.workshopId === 2 ? '2. Atölye (7-8)' : '1. Atölye (5-6)'}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">
                            {art.category} · {art.difficulty} · {art.duration} dk
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 line-clamp-2">{art.text}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          markDirty((prev) => ({
                            ...prev,
                            makaleEdebiyat: {
                              ...prev.makaleEdebiyat,
                              customArticles: prev.makaleEdebiyat.customArticles.filter(
                                (x) => x.id !== art.id
                              ),
                            },
                          }))
                        }
                        aria-label={`${art.title} makalesini sil`}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {makaleSubTab === 'edebiyat' && (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
              <h3 className="text-sm font-bold text-slate-800">Okula Özel Edebiyat Eseri Ekle</h3>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Sınıf</label>
                  <select
                    value={newEdebGrade}
                    onChange={(e) => setNewEdebGrade(Number(e.target.value) as EdebiyatGrade)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
                  >
                    {([5, 6, 7, 8] as EdebiyatGrade[]).map((g) => (
                      <option key={g} value={g}>
                        {g}. Sınıf
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-4">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Eser Başlığı</label>
                  <input
                    type="text"
                    value={newEdebTitle}
                    onChange={(e) => setNewEdebTitle(e.target.value)}
                    placeholder="Örn: İlim ve Hikmet Üzerine"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Yazar / Şair</label>
                  <input
                    type="text"
                    value={newEdebAuthor}
                    onChange={(e) => setNewEdebAuthor(e.target.value)}
                    placeholder="Örn: Yunus Emre"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Tür / Gelenek</label>
                  <div className="flex gap-1.5">
                    <select
                      value={newEdebGenre}
                      onChange={(e) => setNewEdebGenre(e.target.value as EdebiyatGenre)}
                      className="flex-1 min-w-0 px-2 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                    >
                      {GENRE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <select
                      value={newEdebTradition}
                      onChange={(e) => setNewEdebTradition(e.target.value as EdebiyatTradition)}
                      className="w-24 px-2 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                    >
                      <option value="turk_islam">Türk-İslam</option>
                      <option value="dunya">Dünya</option>
                    </select>
                  </div>
                </div>
                <div className="md:col-span-12">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Eser Metni</label>
                  <textarea
                    rows={3}
                    value={newEdebContent}
                    onChange={(e) => setNewEdebContent(e.target.value)}
                    placeholder="Şiir, kitap alıntısı, hitabe veya vecize metni..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                  />
                </div>
                <div className="md:col-span-3">
                  <input
                    type="text"
                    value={newEdebEra}
                    onChange={(e) => setNewEdebEra(e.target.value)}
                    placeholder="Dönem (Örn: 13. yy)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                  />
                </div>
                <div className="md:col-span-4">
                  <input
                    type="text"
                    value={newEdebNote}
                    onChange={(e) => setNewEdebNote(e.target.value)}
                    placeholder="Edebi not (neden önemli?)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                  />
                </div>
                <div className="md:col-span-3">
                  <input
                    type="text"
                    value={newEdebPrompt}
                    onChange={(e) => setNewEdebPrompt(e.target.value)}
                    placeholder="Senaryo yazım sorusu"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                  />
                </div>
                <div className="md:col-span-2">
                  <button
                    type="button"
                    onClick={handleAddEdebiyatWork}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Ekle
                  </button>
                </div>
              </div>

              {draft.makaleEdebiyat.customEdebiyatWorks.length === 0 ? (
                <div className="text-center py-6 text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                  Henüz özel edebiyat eseri eklenmemiş.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {draft.makaleEdebiyat.customEdebiyatWorks.map((w) => (
                    <div
                      key={w.id}
                      className="flex items-start justify-between gap-3 p-3.5 rounded-xl border border-slate-200 bg-white"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-slate-900">{w.title}</span>
                          <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                            {w.grade}. Sınıf
                          </span>
                          <span className="text-[11px] text-slate-500 font-medium">
                            {w.author} · {w.era}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 line-clamp-2">{w.content}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          markDirty((prev) => ({
                            ...prev,
                            makaleEdebiyat: {
                              ...prev.makaleEdebiyat,
                              customEdebiyatWorks: prev.makaleEdebiyat.customEdebiyatWorks.filter(
                                (x) => x.id !== w.id
                              ),
                            },
                          }))
                        }
                        aria-label={`${w.title} eserini sil`}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* SECTION 3: HIZLI OKUMA AYARLARI */}
      {activeSection === 'hizli_okuma' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Gauge className="w-4 h-4 text-blue-600" />
                Program Süresi & Tempo
              </h3>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Program Süresi (Gün)
                  </label>
                  <input
                    type="number"
                    min={7}
                    max={90}
                    value={draft.hizliOkuma.courseDurationDays}
                    onChange={(e) =>
                      markDirty((prev) => ({
                        ...prev,
                        hizliOkuma: {
                          ...prev.hizliOkuma,
                          courseDurationDays: Math.max(7, Math.min(90, Number(e.target.value) || 21)),
                        },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-slate-900"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">Varsayılan: 21 gün</p>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Günlük Egzersiz Sayısı
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={draft.hizliOkuma.dailyExerciseCount}
                    onChange={(e) =>
                      markDirty((prev) => ({
                        ...prev,
                        hizliOkuma: {
                          ...prev.hizliOkuma,
                          dailyExerciseCount: Math.max(1, Math.min(10, Number(e.target.value) || 2)),
                        },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-slate-900"
                  />
                </div>
              </div>
            </div>

            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-800">
                  Sınıf Seviyesine Göre Hedef WPM & Anlama (%) Eşikleri
                </h3>
                <p className="text-xs text-slate-500">
                  Öğrencinin hız testi değerlendirmelerinde bu sınıf bazlı eşikler kullanılır.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ALIM_GRADE_KEYS.map((g) => {
                  const gt = draft.hizliOkuma.gradeTargets[g];
                  const def = DEFAULT_HIZLI_OKUMA_GRADE_TARGETS[g];
                  return (
                    <div
                      key={g}
                      className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-800">{g}. Sınıf Hedefleri</span>
                        <span className="text-[10px] text-slate-400">
                          Vars: {def.targetWpm} WPM / %{def.targetCompPct}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                            Hedef Hız (WPM)
                          </label>
                          <input
                            type="number"
                            min={60}
                            max={1000}
                            value={gt.targetWpm}
                            onChange={(e) =>
                              markDirty((prev) => ({
                                ...prev,
                                hizliOkuma: {
                                  ...prev.hizliOkuma,
                                  gradeTargets: {
                                    ...prev.hizliOkuma.gradeTargets,
                                    [g]: {
                                      ...prev.hizliOkuma.gradeTargets[g],
                                      targetWpm: Math.max(60, Math.min(1000, Number(e.target.value) || 60)),
                                    },
                                  },
                                },
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                            Hedef Anlama (%)
                          </label>
                          <input
                            type="number"
                            min={30}
                            max={100}
                            value={gt.targetCompPct}
                            onChange={(e) =>
                              markDirty((prev) => ({
                                ...prev,
                                hizliOkuma: {
                                  ...prev.hizliOkuma,
                                  gradeTargets: {
                                    ...prev.hizliOkuma.gradeTargets,
                                    [g]: {
                                      ...prev.hizliOkuma.gradeTargets[g],
                                      targetCompPct: Math.max(
                                        30,
                                        Math.min(100, Number(e.target.value) || 30)
                                      ),
                                    },
                                  },
                                },
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-800">Okula Özel Okuma Test Metinleri</h3>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <div className="md:col-span-9">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Metin Başlığı</label>
                  <input
                    type="text"
                    value={newTextTitle}
                    onChange={(e) => setNewTextTitle(e.target.value)}
                    placeholder="Örn: Bilim Tarihinde Öncüler"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                  />
                </div>
                <div className="md:col-span-3 flex items-end gap-2">
                  <div className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-600 whitespace-nowrap">
                    {countTurkishWords(newTextContent)} kelime
                  </div>
                </div>
              </div>
              <textarea
                rows={4}
                value={newTextContent}
                onChange={(e) => setNewTextContent(e.target.value)}
                placeholder="Hızlı okuma hız testinde kullanılacak özgün okuma metnini girin..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAddOrUpdateSpeedText}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {editingTextId ? 'Metni Güncelle' : 'Metin Ekle'}
                </button>
                {editingTextId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTextId(null);
                      setNewTextTitle('');
                      setNewTextContent('');
                    }}
                    className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-600 cursor-pointer"
                  >
                    İptal
                  </button>
                )}
              </div>
            </div>

            {draft.hizliOkuma.customTexts.length === 0 ? (
              <div className="text-center py-6 text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                Henüz özel okuma metni eklenmemiş. Varsayılan 14 metin aktif olarak kullanılır.
              </div>
            ) : (
              <div className="space-y-2.5">
                {draft.hizliOkuma.customTexts.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-start justify-between gap-3 p-3.5 rounded-xl border border-slate-200 bg-white"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">{t.title}</span>
                        <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-bold">
                          {t.words} kelime
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 line-clamp-2">{t.text}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTextId(t.id);
                          setNewTextTitle(t.title);
                          setNewTextContent(t.text);
                        }}
                        className="px-2 py-1 rounded-lg text-[11px] font-semibold text-blue-600 hover:bg-blue-50 cursor-pointer"
                      >
                        Düzenle
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          markDirty((prev) => ({
                            ...prev,
                            hizliOkuma: {
                              ...prev.hizliOkuma,
                              customTexts: prev.hizliOkuma.customTexts.filter((x) => x.id !== t.id),
                            },
                          }))
                        }
                        aria-label={`${t.title} metnini sil`}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 4: ÖDEV & ROZET AYARLARI */}
      {activeSection === 'odev_rozet' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-blue-600" />
                Teslim Süresi & PDF Limitleri
              </h3>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Varsayılan Teslim Süresi (Gün)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={180}
                    value={draft.homeworkBadges.defaultDueDays}
                    onChange={(e) =>
                      markDirty((prev) => ({
                        ...prev,
                        homeworkBadges: {
                          ...prev.homeworkBadges,
                          defaultDueDays: Math.max(0, Math.min(180, Number(e.target.value) || 0)),
                        },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-slate-900"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    0 girilirse varsayılan teslim tarihi süresiz olarak bırakılır.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Etkileşimli PDF Maks. Boyut (MB)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={draft.homeworkBadges.pdfMaxSizeMb}
                    onChange={(e) =>
                      markDirty((prev) => ({
                        ...prev,
                        homeworkBadges: {
                          ...prev.homeworkBadges,
                          pdfMaxSizeMb: Math.max(1, Math.min(50, Number(e.target.value) || 15)),
                        },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-slate-900"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">Varsayılan: 15 MB</p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Etkileşimli PDF Maks. Sayfa Sayısı
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={draft.homeworkBadges.pdfMaxPages}
                    onChange={(e) =>
                      markDirty((prev) => ({
                        ...prev,
                        homeworkBadges: {
                          ...prev.homeworkBadges,
                          pdfMaxPages: Math.max(1, Math.min(200, Number(e.target.value) || 40)),
                        },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-slate-900"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">Varsayılan: 40 sayfa</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                    <Award className="w-4 h-4 text-amber-500" />
                    Ödev Rozet Eşikleri
                  </h3>
                  <p className="text-xs text-slate-500">
                    Tamamlanan ödev sayısına göre verilecek rozet eşiklerini belirleyin.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSyncBadgesToSchool}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Okul Rozetlerine Eşitle
                  </button>
                  <button
                    type="button"
                    onClick={() => addBadgeRow('homework')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Ekle
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                {draft.homeworkBadges.badgeThresholds.map((b, idx) => (
                  <div
                    key={b.id}
                    className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200"
                  >
                    <input
                      type="text"
                      value={b.emoji}
                      aria-label="Ödev rozet simgesi"
                      onChange={(e) => updateBadgeRow('homework', idx, { emoji: e.target.value })}
                      className="w-11 text-center py-1.5 rounded-lg border border-slate-200 bg-white text-sm"
                    />
                    <input
                      type="text"
                      value={b.title}
                      aria-label="Ödev rozet adı"
                      onChange={(e) => updateBadgeRow('homework', idx, { title: e.target.value })}
                      className="flex-1 min-w-[140px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800"
                    />
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-medium text-slate-500">Min:</span>
                      <input
                        type="number"
                        min={1}
                        value={b.threshold}
                        aria-label="Minimum ödev sayısı"
                        onChange={(e) =>
                          updateBadgeRow('homework', idx, {
                            threshold: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-right text-slate-900"
                      />
                      <span className="text-[11px] text-slate-500">ödev</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeBadgeRow('homework', idx)}
                      aria-label="Ödev rozetini sil"
                      className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-slate-400">
                Aktif okul rozet sayısı: {Array.isArray(badges) ? badges.length : 0} · Varsayılanlar:{' '}
                {DEFAULT_HOMEWORK_BADGES.map((b) => `${b.title} (${b.threshold})`).join(' · ')}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 5: BEP MODÜLÜ AYARLARI */}
      {activeSection === 'bep' && (
        <div className="space-y-5">
          {/* Default Board & Signatures */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-600" />
                Varsayılan BEP Kurulu ve İmza Bilgileri
              </h3>
              <p className="text-xs text-slate-500">
                Yeni açılan BEP kayıtlarına ve resmi BEP çıktılarına otomatik olarak aktarılır.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Okul Müdürü Adı Soyadı
                </label>
                <input
                  type="text"
                  value={draft.bep.defaultPrincipalName}
                  onChange={(e) =>
                    markDirty((prev) => ({
                      ...prev,
                      bep: { ...prev.bep, defaultPrincipalName: e.target.value },
                    }))
                  }
                  placeholder="Örn: Ahmet Yılmaz"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Rehber Öğretmen / P. Danışman Adı Soyadı
                </label>
                <input
                  type="text"
                  value={draft.bep.defaultCounselorName}
                  onChange={(e) =>
                    markDirty((prev) => ({
                      ...prev,
                      bep: { ...prev.bep, defaultCounselorName: e.target.value },
                    }))
                  }
                  placeholder="Örn: Ayşe Demir"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Varsayılan Kurul / Karar Notu
                </label>
                <input
                  type="text"
                  value={draft.bep.defaultDecisionNote}
                  onChange={(e) =>
                    markDirty((prev) => ({
                      ...prev,
                      bep: { ...prev.bep, defaultDecisionNote: e.target.value },
                    }))
                  }
                  placeholder="Örn: Plan her dönem sonunda BEP Geliştirme Birimi tarafından gözden geçirilir."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">Kurul Üye Satırları</span>
                <button
                  type="button"
                  onClick={() =>
                    markDirty((prev) => ({
                      ...prev,
                      bep: {
                        ...prev.bep,
                        defaultBoardMembers: DEFAULT_BEP_BOARD_MEMBERS.map((m) => ({ ...m })),
                      },
                    }))
                  }
                  className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                >
                  Standart Rolleri Yükle
                </button>
              </div>
              {draft.bep.defaultBoardMembers.map((member, idx) => (
                <div
                  key={member.id}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-2.5 rounded-xl bg-slate-50 border border-slate-200"
                >
                  <input
                    type="text"
                    value={member.title}
                    onChange={(e) =>
                      markDirty((prev) => {
                        const list = [...prev.bep.defaultBoardMembers];
                        list[idx] = { ...list[idx], title: e.target.value };
                        return { ...prev, bep: { ...prev.bep, defaultBoardMembers: list } };
                      })
                    }
                    placeholder="Görevi / Unvanı"
                    className="sm:col-span-6 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800"
                  />
                  <input
                    type="text"
                    value={member.name}
                    onChange={(e) =>
                      markDirty((prev) => {
                        const list = [...prev.bep.defaultBoardMembers];
                        list[idx] = { ...list[idx], name: e.target.value };
                        return { ...prev, bep: { ...prev.bep, defaultBoardMembers: list } };
                      })
                    }
                    placeholder="Ad Soyad"
                    className="sm:col-span-5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      markDirty((prev) => ({
                        ...prev,
                        bep: {
                          ...prev.bep,
                          defaultBoardMembers: prev.bep.defaultBoardMembers.filter(
                            (m) => m.id !== member.id
                          ),
                        },
                      }))
                    }
                    aria-label="Kurul üyesini sil"
                    className="sm:col-span-1 flex justify-center p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1">
                <input
                  type="text"
                  value={newBoardTitle}
                  onChange={(e) => setNewBoardTitle(e.target.value)}
                  placeholder="Yeni unvan ekle (örn: Müdür Yardımcısı)"
                  className="sm:col-span-6 px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
                <input
                  type="text"
                  value={newBoardName}
                  onChange={(e) => setNewBoardName(e.target.value)}
                  placeholder="Ad Soyad"
                  className="sm:col-span-4 px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddBoardMember}
                  className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-slate-800 text-white text-xs font-semibold hover:bg-slate-900 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Ekle
                </button>
              </div>
            </div>
          </div>

          {/* Custom Subjects */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-800">Okula Özel BEP Dersleri</h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={newBepSubject}
                onChange={(e) => setNewBepSubject(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddBepSubject();
                  }
                }}
                placeholder="Örn: Fen Bilimleri, İngilizce, Robotik..."
                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
              <button
                type="button"
                onClick={handleAddBepSubject}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Ders Ekle
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {DEFAULT_BEP_SUBJECTS.map((subj) => (
                <span
                  key={subj}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-xs font-medium"
                >
                  {subj}
                </span>
              ))}
              {draft.bep.customSubjects.map((subj) => (
                <span
                  key={subj}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold"
                >
                  {subj}
                  <button
                    type="button"
                    onClick={() =>
                      markDirty((prev) => ({
                        ...prev,
                        bep: {
                          ...prev.bep,
                          customSubjects: prev.bep.customSubjects.filter((s) => s !== subj),
                        },
                      }))
                    }
                    aria-label={`${subj} dersini kaldır`}
                    className="text-blue-400 hover:text-rose-600 cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>

          {/* Goal Templates */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-800">Okula Özel BEP Amaç Şablonları</h3>
              <p className="text-xs text-slate-500">
                Öğretmenler BEP Eğitim Planı sekmesinde bu şablonları tek tıkla öğrenci planına ekleyebilir.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div className="md:col-span-3">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Ders</label>
                <select
                  value={newTemplateSubject}
                  onChange={(e) => setNewTemplateSubject(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
                >
                  {allBepSubjects.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-9">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Uzun Dönemli Amaç
                </label>
                <input
                  type="text"
                  value={newTemplateLong}
                  onChange={(e) => setNewTemplateLong(e.target.value)}
                  placeholder="Örn: Öğrenci verilen basit metni okur ve ana fikrini ifade eder."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                />
              </div>
              <div className="md:col-span-6">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Kısa Dönemli Amaç
                </label>
                <input
                  type="text"
                  value={newTemplateShort}
                  onChange={(e) => setNewTemplateShort(e.target.value)}
                  placeholder="Örn: Metinde geçen 3 anahtar kelimeyi söyler."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                />
              </div>
              <div className="md:col-span-6">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Ölçüt</label>
                <input
                  type="text"
                  value={newTemplateCriteria}
                  onChange={(e) => setNewTemplateCriteria(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                />
              </div>
              <div className="md:col-span-5">
                <input
                  type="text"
                  value={newTemplateMethod}
                  onChange={(e) => setNewTemplateMethod(e.target.value)}
                  placeholder="Öğretim yöntemi"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                />
              </div>
              <div className="md:col-span-5">
                <input
                  type="text"
                  value={newTemplateMaterials}
                  onChange={(e) => setNewTemplateMaterials(e.target.value)}
                  placeholder="Araç-gereçler"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                />
              </div>
              <div className="md:col-span-2">
                <button
                  type="button"
                  onClick={handleAddGoalTemplate}
                  className="w-full inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Ekle
                </button>
              </div>
            </div>

            {draft.bep.goalTemplates.length === 0 ? (
              <div className="text-center py-6 text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                Henüz BEP amaç şablonu eklenmemiş.
              </div>
            ) : (
              <div className="space-y-2.5">
                {draft.bep.goalTemplates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="flex items-start justify-between gap-3 p-3.5 rounded-xl border border-slate-200 bg-white"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-bold">
                          {tpl.subject}
                        </span>
                        <span className="text-xs font-bold text-slate-900">{tpl.longTermTitle}</span>
                      </div>
                      {tpl.shortTermTitle && (
                        <p className="text-xs text-slate-600">Kısa Dönem: {tpl.shortTermTitle}</p>
                      )}
                      <p className="text-[11px] text-slate-400">
                        Ölçüt: {tpl.criteria} · Yöntem: {tpl.method}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        markDirty((prev) => ({
                          ...prev,
                          bep: {
                            ...prev.bep,
                            goalTemplates: prev.bep.goalTemplates.filter((x) => x.id !== tpl.id),
                          },
                        }))
                      }
                      aria-label="Şablonu sil"
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
