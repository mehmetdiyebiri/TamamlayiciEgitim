import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookMarked,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Feather,
  GalleryHorizontalEnd,
  Heart,
  Info,
  PenTool,
  Plus,
  Quote,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  EdebiyatCreativeGenre,
  EdebiyatCreativeWork,
  EdebiyatGenre,
  EdebiyatGrade,
  EdebiyatRubricReview,
  EdebiyatSchoolStore,
  EdebiyatTradition,
  EdebiyatWork,
} from '../../types/edebiyat';
import {
  EDEBIYAT_BADGE_MAP,
  EDEBIYAT_CREATIVE_GENRE_META,
  EDEBIYAT_DIFFICULTY_META,
  EDEBIYAT_GENRE_META,
  EDEBIYAT_GRADES,
  EDEBIYAT_TRADITION_META,
  extractGradeFromClassLabel,
  loadAllEdebiyatWorks,
  loadEdebiyatWorksByGrade,
} from '../../data/edebiyat';
import {
  buildShowcaseItems,
  createEmptyEdebiyatStore,
  deleteStudentCreativeWork,
  getStudentEarnedBadges,
  normalizeEdebiyatStudentKey,
  subscribeEdebiyatStore,
  upsertStudentCreativeWork,
  upsertStudentWorkProgress,
} from '../../data/edebiyat/edebiyatService';
import { ConfirmModal } from '../ui/Modals';
import { PdfExportButton, PrintButton } from '../ui/ActionExportButton';

interface StudentEdebiyatPanelProps {
  schoolId: string;
  studentId?: string;
  studentName: string;
  studentClassLabel: string;
  onAddWord?: (word: string, contextSentence?: string, sourceTitle?: string) => void;
  showToast?: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  customWorks?: EdebiyatWork[];
  targetWorksCount?: number;
}

type SubTab = 'antoloji' | 'ilham_eserim' | 'sinif_sergisi' | 'defterim';
type StatusFilter = 'all' | 'liked' | 'memorized' | 'used' | 'scenario';

function formatTrDate(iso?: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('tr-TR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

const RubricSummaryCard: React.FC<{ review: EdebiyatRubricReview }> = ({ review }) => {
  const criteria = [
    { label: 'Anlam & Bağlam', score: review.anlamScore },
    { label: 'Dil & Üslup', score: review.uslupScore },
    { label: 'Özgünlük & İlham', score: review.ozgunlukScore },
  ];

  return (
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Award className="w-4 h-4 text-emerald-700 shrink-0" />
          <span className="text-xs font-bold text-emerald-900">
            Öğretmen Değerlendirmesi • {review.teacherName}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {review.publishedToShowcase && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-teal-100 text-teal-800 border border-teal-200 text-[11px] font-bold">
              <Sparkles className="w-3 h-3" /> Sınıf Sergisinde
            </span>
          )}
          <span className="px-2.5 py-0.5 rounded-lg bg-emerald-600 text-white text-xs font-black tabular-nums">
            {review.totalScore} / 100
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {criteria.map((c) => (
          <div key={c.label} className="bg-white rounded-xl border border-emerald-100 p-2.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 mb-1">
              <span>{c.label}</span>
              <span className="font-bold text-emerald-700 tabular-nums">{c.score}/5</span>
            </div>
            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full"
                style={{ width: `${(c.score / 5) * 100}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {review.comment?.trim() && (
        <div className="bg-white rounded-xl border border-emerald-100 p-3 text-xs text-slate-700 leading-relaxed">
          <span className="font-bold text-slate-900 block mb-0.5">Öğretmen Yorumu:</span>
          {review.comment}
        </div>
      )}

      {review.badges && review.badges.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {review.badges.map((badgeId) => {
            const info = EDEBIYAT_BADGE_MAP[badgeId];
            if (!info) return null;
            return (
              <span
                key={badgeId}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold ${info.chipClass}`}
              >
                <Award className="w-3 h-3" /> {info.label}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const StudentEdebiyatPanel: React.FC<StudentEdebiyatPanelProps> = ({
  schoolId,
  studentId,
  studentName,
  studentClassLabel,
  onAddWord,
  showToast,
  customWorks = [],
  targetWorksCount,
}) => {
  const defaultGrade = useMemo(() => extractGradeFromClassLabel(studentClassLabel), [studentClassLabel]);

  const [store, setStore] = useState<EdebiyatSchoolStore>(() => createEmptyEdebiyatStore());
  const [subTab, setSubTab] = useState<SubTab>('antoloji');

  // Anthology filters
  const [selectedGrade, setSelectedGrade] = useState<EdebiyatGrade | 'all'>(defaultGrade);
  const [genreFilter, setGenreFilter] = useState<EdebiyatGenre | 'all'>('all');
  const [traditionFilter, setTraditionFilter] = useState<EdebiyatTradition | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Reader state
  const [activeWorkId, setActiveWorkId] = useState<string | null>(null);
  const [readerTab, setReaderTab] = useState<'not_sozluk' | 'senaryo'>('not_sozluk');
  const [scenarioDraft, setScenarioDraft] = useState('');
  const [usageDraft, setUsageDraft] = useState('');
  const [savingAction, setSavingAction] = useState(false);

  // Creative studio state
  const [creativeGrade, setCreativeGrade] = useState<EdebiyatGrade>(defaultGrade);
  const [creativeGenre, setCreativeGenre] = useState<EdebiyatCreativeGenre>('deneme');
  const [creativeTitle, setCreativeTitle] = useState('');
  const [creativeContent, setCreativeContent] = useState('');
  const [creativeInspiredIds, setCreativeInspiredIds] = useState<string[]>([]);
  const [editingCreativeId, setEditingCreativeId] = useState<string | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  // Showcase filters
  const [showcaseGrade, setShowcaseGrade] = useState<EdebiyatGrade | 'all'>('all');
  const [showcaseType, setShowcaseType] = useState<'all' | 'creative' | 'scenario'>('all');

  // Portfolio print/pdf ref
  const portfolioRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSelectedGrade(defaultGrade);
    setCreativeGrade(defaultGrade);
  }, [defaultGrade]);

  useEffect(() => {
    const unsub = subscribeEdebiyatStore(schoolId, (nextStore) => {
      setStore(nextStore);
    });
    return unsub;
  }, [schoolId]);

  const studentIdentity = useMemo(
    () => ({
      studentId,
      studentName: studentName || 'Öğrenci',
      className: studentClassLabel || `${defaultGrade}. Sınıf`,
    }),
    [studentId, studentName, studentClassLabel, defaultGrade]
  );

  const studentKey = useMemo(
    () => normalizeEdebiyatStudentKey(studentIdentity.studentId, studentIdentity.studentName),
    [studentIdentity]
  );

  const studentRecord = store.students[studentKey];

  const [loadedCoreWorks, setLoadedCoreWorks] = useState<EdebiyatWork[]>([]);

  useEffect(() => {
    let active = true;
    const needsAllGrades =
      selectedGrade === 'all' || subTab === 'defterim' || subTab === 'sinif_sergisi';

    const loader = needsAllGrades
      ? loadAllEdebiyatWorks()
      : loadEdebiyatWorksByGrade(selectedGrade);

    loader
      .then((works) => {
        if (active) setLoadedCoreWorks(works);
      })
      .catch((err) => {
        console.error('[StudentEdebiyatPanel] Edebiyat verileri yüklenemedi:', err);
      });

    return () => {
      active = false;
    };
  }, [selectedGrade, subTab]);

  const allWorks = useMemo<EdebiyatWork[]>(() => {
    const visibleCustom = (customWorks || []).filter((w) =>
      selectedGrade === 'all' || subTab === 'defterim' || subTab === 'sinif_sergisi'
        ? true
        : w.grade === selectedGrade
    );
    const merged = [...loadedCoreWorks, ...(store.customWorks || []), ...visibleCustom];
    const seen = new Set<string>();
    const deduped = merged.filter((w) => {
      if (seen.has(w.id)) return false;
      seen.add(w.id);
      return true;
    });
    return deduped.sort((a, b) => {
      if (a.grade !== b.grade) return a.grade - b.grade;
      if (a.orderInGrade !== b.orderInGrade) return a.orderInGrade - b.orderInGrade;
      return a.title.localeCompare(b.title, 'tr-TR');
    });
  }, [loadedCoreWorks, store.customWorks, customWorks, selectedGrade, subTab]);
  const _targetWorksCount = targetWorksCount && targetWorksCount > 0 ? targetWorksCount : 18;
  void _targetWorksCount;

  const workMap = useMemo(() => {
    const map = new Map<string, EdebiyatWork>();
    allWorks.forEach((w) => map.set(w.id, w));
    return map;
  }, [allWorks]);

  const filteredWorks = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    return allWorks.filter((w) => {
      if (selectedGrade !== 'all' && w.grade !== selectedGrade) return false;
      if (genreFilter !== 'all' && w.genre !== genreFilter) return false;
      if (traditionFilter !== 'all' && w.tradition !== traditionFilter) return false;

      const prog = studentRecord?.works?.[w.id];
      if (statusFilter === 'liked' && !prog?.liked) return false;
      if (statusFilter === 'memorized' && !prog?.memorized) return false;
      if (statusFilter === 'used' && !prog?.usedInWriting) return false;
      if (statusFilter === 'scenario' && !prog?.scenarioText?.trim()) return false;

      if (q) {
        const haystack = `${w.title} ${w.author} ${w.era} ${w.sourceBook || ''} ${w.content}`.toLocaleLowerCase('tr-TR');
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [allWorks, selectedGrade, genreFilter, traditionFilter, statusFilter, searchQuery, studentRecord]);

  const activeWork = useMemo(
    () => (activeWorkId ? workMap.get(activeWorkId) || null : null),
    [activeWorkId, workMap]
  );

  const activeWorkProgress = activeWork ? studentRecord?.works?.[activeWork.id] : undefined;

  useEffect(() => {
    if (!activeWork) return;
    const prog = studentRecord?.works?.[activeWork.id];
    setScenarioDraft(prog?.scenarioText || '');
    setUsageDraft(prog?.usageExample || '');
  }, [activeWork?.id]);

  // Stats for student summary & portfolio
  const myStats = useMemo(() => {
    const progressList = Object.values(studentRecord?.works || {});
    const liked = progressList.filter((p) => p.liked).length;
    const memorized = progressList.filter((p) => p.memorized).length;
    const used = progressList.filter((p) => p.usedInWriting).length;
    const scenarios = progressList.filter((p) => Boolean(p.scenarioText?.trim())).length;
    const creativeCount = (studentRecord?.creativeWorks || []).length;
    const badges = getStudentEarnedBadges(studentRecord);
    return { liked, memorized, used, scenarios, creativeCount, badges };
  }, [studentRecord]);

  const gradeStats = useMemo(() => {
    const worksInView = selectedGrade === 'all' ? allWorks : allWorks.filter((w) => w.grade === selectedGrade);
    let touched = 0;
    let memorized = 0;
    let scenarios = 0;
    worksInView.forEach((w) => {
      const p = studentRecord?.works?.[w.id];
      if (p?.liked || p?.memorized || p?.usedInWriting || p?.scenarioText?.trim()) touched += 1;
      if (p?.memorized) memorized += 1;
      if (p?.scenarioText?.trim()) scenarios += 1;
    });
    return { total: worksInView.length, touched, memorized, scenarios };
  }, [allWorks, selectedGrade, studentRecord]);

  const showcaseItems = useMemo(() => {
    const all = buildShowcaseItems(store, allWorks);
    return all.filter((item) => {
      if (showcaseGrade !== 'all' && item.grade !== showcaseGrade) return false;
      if (showcaseType !== 'all' && item.type !== showcaseType) return false;
      return true;
    });
  }, [store, allWorks, showcaseGrade, showcaseType]);

  const gradeWorksForInspiration = useMemo(
    () => allWorks.filter((w) => w.grade === creativeGrade),
    [allWorks, creativeGrade]
  );

  // Handlers
  const handleToggleMark = async (
    work: EdebiyatWork,
    field: 'liked' | 'memorized' | 'usedInWriting'
  ) => {
    const prev = studentRecord?.works?.[work.id];
    const nextVal = !prev?.[field];
    setSavingAction(true);
    try {
      const updated = await upsertStudentWorkProgress(schoolId, store, studentIdentity, work.id, {
        viewed: true,
        [field]: nextVal,
      });
      setStore(updated);
      const labelMap = {
        liked: nextVal ? 'Beğendiklerim listesine eklendi.' : 'Beğeni kaldırıldı.',
        memorized: nextVal ? 'Ezberledim olarak işaretlendi.' : 'Ezber işareti kaldırıldı.',
        usedInWriting: nextVal
          ? 'Söz ve yazılarımda kullanıyorum olarak işaretlendi.'
          : 'Kullanım işareti kaldırıldı.',
      };
      showToast?.(labelMap[field], 'success');
    } finally {
      setSavingAction(false);
    }
  };

  const handleSaveUsageNote = async (work: EdebiyatWork) => {
    setSavingAction(true);
    try {
      const updated = await upsertStudentWorkProgress(schoolId, store, studentIdentity, work.id, {
        viewed: true,
        usedInWriting: true,
        usageExample: usageDraft.trim(),
      });
      setStore(updated);
      showToast?.('Kullanım notunuz Edebiyat Defterinize kaydedildi.', 'success');
    } finally {
      setSavingAction(false);
    }
  };

  const handleSaveScenario = async (work: EdebiyatWork) => {
    const trimmed = scenarioDraft.trim();
    if (trimmed.length < 15) {
      showToast?.('Lütfen en az birkaç cümlelik anlamlı bir senaryo yazın.', 'warning');
      return;
    }
    setSavingAction(true);
    try {
      const updated = await upsertStudentWorkProgress(schoolId, store, studentIdentity, work.id, {
        viewed: true,
        scenarioText: trimmed,
        scenarioUpdatedAt: new Date().toISOString(),
      });
      setStore(updated);
      showToast?.('Senaryo yazınız kaydedildi ve öğretmen değerlendirmesine iletildi.', 'success');
    } finally {
      setSavingAction(false);
    }
  };

  const handleToggleInspiredWork = (workId: string) => {
    setCreativeInspiredIds((prev) =>
      prev.includes(workId) ? prev.filter((id) => id !== workId) : [...prev, workId]
    );
  };

  const resetCreativeForm = () => {
    setEditingCreativeId(null);
    setCreativeTitle('');
    setCreativeContent('');
    setCreativeInspiredIds([]);
  };

  const handleSaveCreativeWork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!creativeTitle.trim()) {
      showToast?.('Lütfen eseriniz için bir başlık yazın.', 'warning');
      return;
    }
    if (creativeContent.trim().length < 25) {
      showToast?.('Lütfen eser metninizi biraz daha detaylandırın.', 'warning');
      return;
    }
    setSavingAction(true);
    try {
      const existing = (studentRecord?.creativeWorks || []).find((c) => c.id === editingCreativeId);
      const now = new Date().toISOString();
      const payload: EdebiyatCreativeWork = {
        id: existing?.id || `cw-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        grade: creativeGrade,
        title: creativeTitle.trim(),
        genre: creativeGenre,
        inspiredByWorkIds: creativeInspiredIds,
        content: creativeContent.trim(),
        createdAt: existing?.createdAt || now,
        updatedAt: now,
        review: existing?.review,
      };
      const updated = await upsertStudentCreativeWork(schoolId, store, studentIdentity, payload);
      setStore(updated);
      resetCreativeForm();
      showToast?.('Özgün eseriniz kaydedildi ve öğretmen değerlendirmesine sunuldu.', 'success');
    } finally {
      setSavingAction(false);
    }
  };

  const handleStartEditCreative = (cw: EdebiyatCreativeWork) => {
    setEditingCreativeId(cw.id);
    setCreativeGrade(cw.grade);
    setCreativeGenre(cw.genre);
    setCreativeTitle(cw.title);
    setCreativeContent(cw.content);
    setCreativeInspiredIds(cw.inspiredByWorkIds || []);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleConfirmDeleteCreative = async () => {
    if (!deleteTargetId) return;
    const updated = await deleteStudentCreativeWork(schoolId, store, studentKey, deleteTargetId);
    setStore(updated);
    if (editingCreativeId === deleteTargetId) resetCreativeForm();
    setDeleteTargetId(null);
    showToast?.('Özgün eser silindi.', 'info');
  };

  const handlePrintPortfolio = () => {
    const el = portfolioRef.current;
    if (!el) {
      window.print();
      return;
    }
    const printStyles = `
      @page { size: A4 portrait; margin: 14mm; }
      body { font-family: 'Inter', system-ui, -apple-system, sans-serif; color: #0f172a; background: #fff; }
      .no-print { display: none !important; }
    `;
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const docObj = iframe.contentDocument || iframe.contentWindow?.document;
    if (!docObj) {
      document.body.removeChild(iframe);
      window.print();
      return;
    }
    const styleTags = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
      .map((n) => n.outerHTML)
      .join('\n');
    docObj.open();
    docObj.write(
      `<!doctype html><html lang="tr"><head><meta charset="utf-8" /><title>Edebiyat Defterim - ${studentIdentity.studentName}</title>${styleTags}<style>${printStyles}</style></head><body class="bg-white p-4">${el.outerHTML}</body></html>`
    );
    docObj.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        if (document.body.contains(iframe)) document.body.removeChild(iframe);
      }, 1000);
    }, 350);
  };

  const handleExportPortfolioPdf = async () => {
    const el = portfolioRef.current;
    if (!el) return;
    try {
      const [{ toPng }, { jsPDF }] = await Promise.all([
        import('html-to-image'),
        import('jspdf'),
      ]);
      const dataUrl = await toPng(el, {
        cacheBust: true,
        backgroundColor: '#ffffff',
        pixelRatio: 2,
      });
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pdfW = pdf.internal.pageSize.getWidth();
      const pdfH = pdf.internal.pageSize.getHeight();
      const img = new Image();
      img.src = dataUrl;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Görsel oluşturulamadı'));
      });
      const imgW = pdfW - 16;
      const imgH = (img.height * imgW) / img.width;
      let heightLeft = imgH;
      let position = 8;
      pdf.addImage(dataUrl, 'PNG', 8, position, imgW, imgH);
      heightLeft -= pdfH - 16;
      while (heightLeft > 0) {
        position = heightLeft - imgH + 8;
        pdf.addPage();
        pdf.addImage(dataUrl, 'PNG', 8, position, imgW, imgH);
        heightLeft -= pdfH - 16;
      }
      const safeName = studentIdentity.studentName
        .toLocaleLowerCase('tr-TR')
        .replace(/[^a-z0-9ğüşıöç]+/gi, '_');
      pdf.save(`edebiyat_defterim_${safeName || 'ogrenci'}.pdf`);
      showToast?.('Edebiyat Defterim PDF olarak indirildi.', 'success');
    } catch (err) {
      console.error('[EdebiyatPortfolio] PDF error:', err);
      showToast?.('PDF oluşturulurken bir sorun oluştu. Yazdır seçeneğini kullanabilirsiniz.', 'error');
    }
  };

  // Reader Prev/Next within filtered list
  const activeWorkIndex = activeWork ? filteredWorks.findIndex((w) => w.id === activeWork.id) : -1;

  const renderReaderView = (work: EdebiyatWork) => {
    const prog = activeWorkProgress;
    const genreMeta = EDEBIYAT_GENRE_META[work.genre];
    const tradMeta = EDEBIYAT_TRADITION_META[work.tradition];
    const diffMeta = EDEBIYAT_DIFFICULTY_META[work.difficulty];
    const prevWork = activeWorkIndex > 0 ? filteredWorks[activeWorkIndex - 1] : null;
    const nextWork =
      activeWorkIndex >= 0 && activeWorkIndex < filteredWorks.length - 1
        ? filteredWorks[activeWorkIndex + 1]
        : null;

    return (
      <div className="space-y-5">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200 px-4 py-3">
          <button
            type="button"
            onClick={() => setActiveWorkId(null)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Antoloji Listesine Dön
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!prevWork}
              onClick={() => prevWork && setActiveWorkId(prevWork.id)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" /> Önceki Eser
            </button>
            <button
              type="button"
              disabled={!nextWork}
              onClick={() => nextWork && setActiveWorkId(nextWork.id)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
            >
              Sonraki Eser <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Literary Reading Sheet */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-6 sm:p-8 border-b border-slate-100 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-bold tabular-nums">
                {work.grade}. Sınıf • Eser #{work.orderInGrade}
              </span>
              <span className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold ${genreMeta.badgeClass}`}>
                {genreMeta.label}
              </span>
              <span className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold ${tradMeta.badgeClass}`}>
                {tradMeta.label}
              </span>
              <span className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold ${diffMeta.badgeClass}`}>
                Seviye: {diffMeta.label}
              </span>
              {work.isCustom && (
                <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                  Okul Seçkisi
                </span>
              )}
            </div>

            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {work.title}
              </h2>
              <p className="text-sm font-semibold text-slate-600 mt-1">
                {work.author}
                {work.era ? ` • ${work.era}` : ''}
                {work.sourceBook ? ` — ${work.sourceBook}` : ''}
              </p>
            </div>

            {/* Warm Literary Surface */}
            <div className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-6 sm:p-8">
              <div
                className={`text-slate-800 whitespace-pre-line ${
                  work.genre === 'siir'
                    ? 'text-base sm:text-lg leading-8 font-medium'
                    : work.genre === 'vecize'
                    ? 'text-lg sm:text-xl leading-relaxed font-semibold text-slate-900'
                    : 'text-[15px] sm:text-base leading-8 font-normal'
                }`}
              >
                {work.content}
              </div>
            </div>

            {/* 3 Personal Engagement Buttons */}
            <div className="pt-2 space-y-3">
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={savingAction}
                  onClick={() => handleToggleMark(work, 'liked')}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                    prog?.liked
                      ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-rose-300 hover:text-rose-700'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${prog?.liked ? 'fill-current' : ''}`} />
                  Beğendim
                </button>

                <button
                  type="button"
                  disabled={savingAction}
                  onClick={() => handleToggleMark(work, 'memorized')}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                    prog?.memorized
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300 hover:text-emerald-700'
                  }`}
                >
                  <BookMarked className="w-4 h-4" />
                  Ezberledim
                </button>

                <button
                  type="button"
                  disabled={savingAction}
                  onClick={() => handleToggleMark(work, 'usedInWriting')}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                    prog?.usedInWriting
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300 hover:text-emerald-700'
                  }`}
                >
                  <Quote className="w-4 h-4" />
                  Söz ve Yazılarımda Kullanıyorum
                </button>
              </div>

              {prog?.usedInWriting && (
                <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-3.5 flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
                  <input
                    type="text"
                    value={usageDraft}
                    onChange={(e) => setUsageDraft(e.target.value)}
                    placeholder="İsteğe bağlı: Bu sözü/dizeyi hangi konuşmanda veya kompozisyonunda kullandın?"
                    className="flex-1 px-3.5 py-2 rounded-xl bg-white border border-emerald-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <button
                    type="button"
                    disabled={savingAction}
                    onClick={() => handleSaveUsageNote(work)}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                  >
                    Notu Kaydet
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Bottom Interactive Tabs: Edebi Not & Kavram Sözlüğü | Senaryo Yazımı */}
          <div className="p-6 sm:p-8 bg-slate-50/50 space-y-5">
            <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
              <button
                type="button"
                onClick={() => setReaderTab('not_sozluk')}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  readerTab === 'not_sozluk'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Info className="w-4 h-4" /> Edebi Not & Kavram Sözlüğü ({work.glossary?.length || 0})
              </button>

              <button
                type="button"
                onClick={() => setReaderTab('senaryo')}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  readerTab === 'senaryo'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                <PenTool className="w-4 h-4" /> Senaryo Yazımı & Geri Dönüt
                {prog?.scenarioText?.trim() && (
                  <span className="ml-1 px-1.5 py-0.5 rounded-md bg-emerald-500 text-white text-[10px]">
                    Yazıldı
                  </span>
                )}
              </button>
            </div>

            {readerTab === 'not_sozluk' ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5">
                  <div className="text-xs font-extrabold text-emerald-700 uppercase tracking-wider">
                    Neden Önemli? • Edebi Not
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">{work.literaryNote}</p>
                </div>

                <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                      Kavram Sözlüğü
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Kelimeyi tek tıkla Sözcük Havuzuna ekle
                    </span>
                  </div>
                  {work.glossary && work.glossary.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {work.glossary.map((item, idx) => (
                        <div
                          key={`${item.term}-${idx}`}
                          className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex flex-col justify-between gap-2"
                        >
                          <div>
                            <div className="text-sm font-bold text-slate-900">{item.term}</div>
                            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                              {item.meaning}
                            </p>
                          </div>
                          {onAddWord && (
                            <button
                              type="button"
                              onClick={() => onAddWord(item.term, item.meaning, work.title)}
                              className="self-start inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:text-emerald-900 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                            >
                              <Plus className="w-3 h-3" /> Sözcük Havuzuna Ekle
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">Bu eser için ek kavram notu girilmemiş.</p>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-white rounded-2xl border border-emerald-200 p-5 space-y-2">
                  <div className="text-xs font-extrabold text-emerald-700 uppercase tracking-wider">
                    Senaryo Görevi
                  </div>
                  <p className="text-sm text-slate-800 font-medium leading-relaxed">
                    {work.scenarioPrompt}
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-slate-700">
                      Senaryon / Diyalog / Uygulama Metnin
                    </label>
                    <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                      {countWords(scenarioDraft)} kelime
                    </span>
                  </div>
                  <textarea
                    rows={6}
                    value={scenarioDraft}
                    onChange={(e) => setScenarioDraft(e.target.value)}
                    placeholder="Bu eserden aldığın kavramı, duyguyu veya mesajı kendi senaryonda kullan..."
                    className="w-full rounded-xl border border-slate-200 p-3.5 text-sm text-slate-800 leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-y"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500">
                      {prog?.scenarioUpdatedAt
                        ? `Son kayıt: ${formatTrDate(prog.scenarioUpdatedAt)}`
                        : 'Kaydettiğinde öğretmenin değerlendirme ekranına iletilir.'}
                    </span>
                    <button
                      type="button"
                      disabled={savingAction}
                      onClick={() => handleSaveScenario(work)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {prog?.scenarioText ? 'Senaryoyu Güncelle' : 'Senaryoyu Kaydet'}
                    </button>
                  </div>
                </div>

                {prog?.review && <RubricSummaryCard review={prog.review} />}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderAnthology = () => {
    if (activeWork) return renderReaderView(activeWork);

    const progressPct =
      gradeStats.total > 0 ? Math.round((gradeStats.touched / gradeStats.total) * 100) : 0;

    return (
      <div className="space-y-5">
        {/* Grade Tabs + Compact Progress */}
        <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4 shadow-xs">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2">
              {EDEBIYAT_GRADES.map((g) => {
                const count = allWorks.filter((w) => w.grade === g).length;
                const isOwn = g === defaultGrade;
                const active = selectedGrade === g;
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setSelectedGrade(g)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                      active
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-emerald-50 hover:text-emerald-700'
                    }`}
                  >
                    <span>{g}. Sınıf</span>
                    <span className={`tabular-nums text-[11px] ${active ? 'text-emerald-100' : 'text-slate-400'}`}>
                      ({count})
                    </span>
                    {isOwn && (
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
                          active ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        Sınıfım
                      </span>
                    )}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setSelectedGrade('all')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  selectedGrade === 'all'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                Tümü ({allWorks.length})
              </button>
            </div>

            <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-2xl px-4 py-2.5 min-w-[230px]">
              <div className="flex-1 space-y-1">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
                  <span>
                    {selectedGrade === 'all' ? 'Tüm Antoloji' : `${selectedGrade}. Sınıf`} İlerlemen
                  </span>
                  <span className="text-emerald-700 tabular-nums">
                    {gradeStats.touched}/{gradeStats.total} (%{progressPct})
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 rounded-full transition-all"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Filters Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 pt-1">
            <div className="lg:col-span-4 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Eser, şair, yazar veya kavram ara..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <select
              value={genreFilter}
              onChange={(e) => setGenreFilter(e.target.value as EdebiyatGenre | 'all')}
              className="lg:col-span-3 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="all">Tüm Türler</option>
              <option value="siir">Şiir</option>
              <option value="kitap_alintisi">Kitap Alıntısı</option>
              <option value="retorik">Retorik & Hitabe</option>
              <option value="vecize">Vecize & Atasözü</option>
            </select>

            <select
              value={traditionFilter}
              onChange={(e) => setTraditionFilter(e.target.value as EdebiyatTradition | 'all')}
              className="lg:col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="all">Tüm Geleneğe Göre</option>
              <option value="turk_islam">Türk & İslam</option>
              <option value="dunya">Dünya Edebiyatı</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="lg:col-span-3 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="all">Tüm İşaretlerim</option>
              <option value="liked">Beğendiklerim ({myStats.liked})</option>
              <option value="memorized">Ezberlediklerim ({myStats.memorized})</option>
              <option value="used">Söz/Yazıda Kullandıklarım ({myStats.used})</option>
              <option value="scenario">Senaryo Yazdıklarım ({myStats.scenarios})</option>
            </select>
          </div>
        </div>

        {/* Works Grid */}
        {filteredWorks.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-2">
            <BookOpen className="w-9 h-9 text-slate-300 mx-auto" />
            <h3 className="text-sm font-bold text-slate-700">Seçili filtrelere uygun eser bulunamadı</h3>
            <p className="text-xs text-slate-500">
              Arama metnini temizleyerek veya başka bir sınıf/tür seçerek 72 eserlik antolojiyi gezebilirsin.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredWorks.map((work) => {
              const prog = studentRecord?.works?.[work.id];
              const genreMeta = EDEBIYAT_GENRE_META[work.genre];
              const tradMeta = EDEBIYAT_TRADITION_META[work.tradition];
              const diffMeta = EDEBIYAT_DIFFICULTY_META[work.difficulty];
              const snippet = work.content.replace(/\s+/g, ' ').trim().slice(0, 125);

              return (
                <div
                  key={work.id}
                  onClick={() => {
                    setActiveWorkId(work.id);
                    setReaderTab('not_sozluk');
                  }}
                  className="group bg-white rounded-2xl border border-slate-200 hover:border-emerald-300 hover:shadow-md transition-all p-5 flex flex-col justify-between gap-4 cursor-pointer"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold tabular-nums">
                          {work.grade}.S • #{work.orderInGrade}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${genreMeta.badgeClass}`}>
                          {genreMeta.shortLabel}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${tradMeta.badgeClass}`}>
                          {tradMeta.shortLabel}
                        </span>
                      </div>
                      <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${diffMeta.badgeClass}`}>
                        {diffMeta.label}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-base font-extrabold text-slate-900 group-hover:text-emerald-700 transition-colors line-clamp-2">
                        {work.title}
                      </h3>
                      <p className="text-xs font-semibold text-slate-500 mt-0.5">
                        {work.author}
                      </p>
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-3 bg-amber-50/40 border border-amber-100 rounded-xl p-3">
                      {snippet}…
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <div className="flex items-center gap-1.5">
                      {prog?.liked && (
                        <span title="Beğendim" className="p-1 rounded-lg bg-rose-50 text-rose-600">
                          <Heart className="w-3.5 h-3.5 fill-current" />
                        </span>
                      )}
                      {prog?.memorized && (
                        <span title="Ezberledim" className="p-1 rounded-lg bg-emerald-50 text-emerald-600">
                          <BookMarked className="w-3.5 h-3.5" />
                        </span>
                      )}
                      {prog?.usedInWriting && (
                        <span title="Söz ve Yazılarımda Kullanıyorum" className="p-1 rounded-lg bg-emerald-50 text-emerald-600">
                          <Quote className="w-3.5 h-3.5" />
                        </span>
                      )}
                      {prog?.scenarioText?.trim() && (
                        <span title="Senaryo Yazıldı" className="p-1 rounded-lg bg-amber-50 text-amber-700">
                          <PenTool className="w-3.5 h-3.5" />
                        </span>
                      )}
                      {prog?.review && (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-black tabular-nums">
                          {prog.review.totalScore}p
                        </span>
                      )}
                      {!prog?.liked && !prog?.memorized && !prog?.usedInWriting && !prog?.scenarioText?.trim() && (
                        <span className="text-[11px] text-slate-400 font-medium">Henüz işaretlenmedi</span>
                      )}
                    </div>

                    <span className="text-xs font-bold text-emerald-600 group-hover:translate-x-0.5 transition-transform whitespace-nowrap">
                      Oku & Senaryo →
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderCreativeStudio = () => {
    const myCreativeWorks = studentRecord?.creativeWorks || [];

    return (
      <div className="space-y-6">
        <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-7 shadow-xs space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                <Feather className="w-3.5 h-3.5" /> Modül Sonu Üretim Atölyesi
              </span>
              <h2 className="text-xl font-extrabold text-slate-900 mt-0.5">
                Öğrendiklerimden Aldığım İlhamla Ortaya Koyduğum Eser
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Okuduğun şiir, vecize, hitabe ve kitaplardan ilham alarak kendi özgün eserini oluştur. Öğretmenin rubrikle değerlendirip rozet verebilir ve seçkin eserleri Sınıf Sergisinde yayınlayabilir.
              </p>
            </div>
            {editingCreativeId && (
              <button
                type="button"
                onClick={resetCreativeForm}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Düzenlemeyi İptal Et
              </button>
            )}
          </div>

          <form onSubmit={handleSaveCreativeWork} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Modül / Sınıf Düzeyi</label>
                <div className="flex flex-wrap gap-2">
                  {EDEBIYAT_GRADES.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setCreativeGrade(g)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                        creativeGrade === g
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {g}. Sınıf
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Eser Türü</label>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(EDEBIYAT_CREATIVE_GENRE_META) as EdebiyatCreativeGenre[]).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setCreativeGenre(g)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                        creativeGenre === g
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {EDEBIYAT_CREATIVE_GENRE_META[g].label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                İlham Aldığım Eserler ({creativeGrade}. Sınıf Seçkisinden Seç)
              </label>
              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-3 rounded-2xl border border-slate-200 bg-slate-50/70">
                {gradeWorksForInspiration.map((w) => {
                  const selected = creativeInspiredIds.includes(w.id);
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => handleToggleInspiredWork(w.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300'
                      }`}
                    >
                      {w.title} ({w.author.split(' ')[0]})
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Eserinin Başlığı</label>
              <input
                type="text"
                value={creativeTitle}
                onChange={(e) => setCreativeTitle(e.target.value)}
                placeholder="Örn: Bir İyiliğin Yankısı / Zamanın Kıyısında"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-700">Eser Metni</label>
                <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                  {countWords(creativeContent)} kelime
                </span>
              </div>
              <textarea
                rows={7}
                value={creativeContent}
                onChange={(e) => setCreativeContent(e.target.value)}
                placeholder={EDEBIYAT_CREATIVE_GENRE_META[creativeGenre].placeholder}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm text-slate-800 leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-y"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingAction}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Feather className="w-4 h-4" />
                {editingCreativeId ? 'Eserimi Güncelle' : 'Eserimi Kaydet ve Gönder'}
              </button>
            </div>
          </form>
        </div>

        {/* My Submitted Creative Works */}
        <div className="space-y-4">
          <h3 className="text-base font-extrabold text-slate-900">
            Ortaya Koyduğum Eserler ({myCreativeWorks.length})
          </h3>
          {myCreativeWorks.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
              Henüz modül sonu özgün eser eklemedin. Yukarıdaki atölyeden ilk eserini kaleme alabilirsin.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {myCreativeWorks.map((cw) => {
                const inspiredNames = (cw.inspiredByWorkIds || [])
                  .map((id) => workMap.get(id)?.title)
                  .filter(Boolean);
                return (
                  <div
                    key={cw.id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4 shadow-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-lg bg-slate-900 text-white text-[11px] font-bold">
                            {cw.grade}. Sınıf
                          </span>
                          <span className="px-2.5 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                            {EDEBIYAT_CREATIVE_GENRE_META[cw.genre]?.label || cw.genre}
                          </span>
                          <span className="text-[11px] text-slate-400 font-medium">
                            {formatTrDate(cw.updatedAt)}
                          </span>
                        </div>
                        <h4 className="text-lg font-extrabold text-slate-900">{cw.title}</h4>
                        {inspiredNames.length > 0 && (
                          <p className="text-xs text-emerald-700 font-medium">
                            İlham Kaynağı: {inspiredNames.join(' • ')}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleStartEditCreative(cw)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> Düzenle
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTargetId(cw.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 text-xs font-bold text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Sil
                        </button>
                      </div>
                    </div>

                    <div className="rounded-xl border border-amber-200/70 bg-amber-50/40 p-4 text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                      {cw.content}
                    </div>

                    {cw.review ? (
                      <RubricSummaryCard review={cw.review} />
                    ) : (
                      <div className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5">
                        Öğretmen değerlendirmesi bekleniyor.
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderShowcase = () => (
    <div className="space-y-5">
      <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-teal-700">
            <Sparkles className="w-3.5 h-3.5" /> Seçkin Öğrenci Eserleri
          </span>
          <h2 className="text-xl font-extrabold text-slate-900 mt-0.5">Sınıf Sergisi</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Öğretmenler tarafından değerlendirilip örnek gösterilen senaryo yazımları ve modül sonu özgün eserler.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            value={showcaseGrade}
            onChange={(e) =>
              setShowcaseGrade(e.target.value === 'all' ? 'all' : (Number(e.target.value) as EdebiyatGrade))
            }
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 bg-white"
          >
            <option value="all">Tüm Sınıflar</option>
            {EDEBIYAT_GRADES.map((g) => (
              <option key={g} value={g}>
                {g}. Sınıf
              </option>
            ))}
          </select>

          <select
            value={showcaseType}
            onChange={(e) => setShowcaseType(e.target.value as 'all' | 'creative' | 'scenario')}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 bg-white"
          >
            <option value="all">Tüm Türler</option>
            <option value="creative">Modül Sonu Özgün Eserler</option>
            <option value="scenario">Senaryo Yazımları</option>
          </select>
        </div>
      </div>

      {showcaseItems.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-2">
          <GalleryHorizontalEnd className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-sm font-bold text-slate-700">Sınıf Sergisinde henüz yayınlanan eser yok</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Senaryo yazılarını ve modül sonu özgün eserlerini gönderdiğinde öğretmenin seçkin çalışmaları burada sergileyecek!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {showcaseItems.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2.5 py-0.5 rounded-lg bg-teal-100 text-teal-800 text-[11px] font-bold">
                      {item.genreLabel}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold">
                      {item.grade}. Sınıf
                    </span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-lg bg-emerald-600 text-white text-xs font-black tabular-nums">
                    {item.review.totalScore} / 100
                  </span>
                </div>

                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">{item.title}</h3>
                  <p className="text-xs font-semibold text-emerald-700 mt-0.5">
                    {item.studentName} • {item.className}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{item.subtitle}</p>
                </div>

                <div className="rounded-2xl border border-amber-200/70 bg-amber-50/40 p-4 text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                  {item.content}
                </div>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                {item.review.comment && (
                  <p className="text-xs text-slate-600 italic">
                    “{item.review.comment}” — <span className="font-bold not-italic text-slate-800">{item.review.teacherName}</span>
                  </p>
                )}
                {item.review.badges?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {item.review.badges.map((bId) => {
                      const bInfo = EDEBIYAT_BADGE_MAP[bId];
                      if (!bInfo) return null;
                      return (
                        <span
                          key={bId}
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${bInfo.chipClass}`}
                        >
                          <Award className="w-3 h-3" /> {bInfo.label}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderPortfolio = () => {
    const progressEntries = Object.values(studentRecord?.works || {});
    const markedWorks = progressEntries
      .filter((p) => p.memorized || p.liked || p.usedInWriting)
      .map((p) => ({ progress: p, work: workMap.get(p.workId) }))
      .filter((item): item is { progress: typeof item.progress; work: EdebiyatWork } => Boolean(item.work));

    const scenarioEntries = progressEntries
      .filter((p) => Boolean(p.scenarioText?.trim()))
      .map((p) => ({ progress: p, work: workMap.get(p.workId) }))
      .filter((item): item is { progress: typeof item.progress; work: EdebiyatWork } => Boolean(item.work));

    const myCreativeWorks = studentRecord?.creativeWorks || [];

    return (
      <div className="space-y-5">
        <div className="bg-white rounded-3xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">Edebiyat Defterim (Öğrenci Portfolyosu)</h2>
            <p className="text-xs text-slate-500">
              Ezberlediğin, beğendiğin ve kullandığın eserler ile senaryolarının ve özgün eserlerinin yazdırılabilir A4 özeti.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <PrintButton onClick={handlePrintPortfolio} label="Yazdır" />
            <PdfExportButton onClick={handleExportPortfolioPdf} label="PDF İndir" />
          </div>
        </div>

        {/* Printable A4 Portfolio Sheet */}
        <div
          ref={portfolioRef}
          className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-10 shadow-xs space-y-8 max-w-4xl mx-auto"
        >
          {/* Portfolio Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-widest text-emerald-700">
                ALİM • MAKALE OKULU • EDEBİYAT KÖŞESİ
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
                Edebiyat Defterim
              </h1>
              <p className="text-sm font-semibold text-slate-600 mt-1">
                {studentIdentity.studentName} • {studentIdentity.className}
              </p>
            </div>
            <div className="text-right text-xs text-slate-500">
              <div className="font-bold text-slate-700">Portfolyo Tarihi</div>
              <div>{new Date().toLocaleDateString('tr-TR', { day: '2-digit', month: 'long', year: 'numeric' })}</div>
            </div>
          </div>

          {/* Summary Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { label: 'Beğendiklerim', val: myStats.liked, cls: 'bg-rose-50 text-rose-700 border-rose-200' },
              { label: 'Ezberlediklerim', val: myStats.memorized, cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
              { label: 'Kullandıklarım', val: myStats.used, cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
              { label: 'Senaryolarım', val: myStats.scenarios, cls: 'bg-amber-50 text-amber-800 border-amber-200' },
              { label: 'Özgün Eserim', val: myStats.creativeCount, cls: 'bg-teal-50 text-teal-700 border-teal-200' },
            ].map((stat) => (
              <div key={stat.label} className={`rounded-2xl border p-3.5 text-center ${stat.cls}`}>
                <div className="text-2xl font-black tabular-nums">{stat.val}</div>
                <div className="text-[11px] font-bold mt-0.5">{stat.label}</div>
              </div>
            ))}
          </div>

          {/* Earned Badges */}
          {myStats.badges.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                Kazanılan Edebiyat Rozetleri
              </h3>
              <div className="flex flex-wrap gap-2">
                {myStats.badges.map((bId) => {
                  const info = EDEBIYAT_BADGE_MAP[bId];
                  if (!info) return null;
                  return (
                    <span
                      key={bId}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold ${info.chipClass}`}
                    >
                      <Award className="w-3.5 h-3.5" /> {info.label}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* Marked Anthology Works */}
          <div className="space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
              Seçtiğim, Ezberlediğim ve Kullandığım Eserler ({markedWorks.length})
            </h3>
            {markedWorks.length === 0 ? (
              <p className="text-xs text-slate-500">Henüz işaretlenen eser yok.</p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
                {markedWorks.map(({ work, progress }) => (
                  <div key={work.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-slate-900">
                        {work.title}{' '}
                        <span className="font-medium text-slate-500">— {work.author}</span>
                      </div>
                      {progress.usageExample && (
                        <p className="text-xs text-emerald-700 mt-1">
                          Kullanım Notum: “{progress.usageExample}”
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5 shrink-0">
                      {progress.liked && (
                        <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold">
                          Beğendim
                        </span>
                      )}
                      {progress.memorized && (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                          Ezberledim
                        </span>
                      )}
                      {progress.usedInWriting && (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                          Kullanıyorum
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Scenarios */}
          <div className="space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
              Senaryo Yazımlarım ({scenarioEntries.length})
            </h3>
            {scenarioEntries.length === 0 ? (
              <p className="text-xs text-slate-500">Henüz senaryo yazımı eklenmedi.</p>
            ) : (
              <div className="space-y-3">
                {scenarioEntries.map(({ work, progress }) => (
                  <div key={work.id} className="rounded-2xl border border-slate-200 p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-sm font-bold text-slate-900">
                        {work.title} ({work.author})
                      </div>
                      {progress.review && (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[11px] font-black tabular-nums">
                          {progress.review.totalScore} / 100
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                      {progress.scenarioText}
                    </p>
                    {progress.review?.comment && (
                      <p className="text-xs text-emerald-800 bg-emerald-50 rounded-lg px-3 py-2">
                        <span className="font-bold">Öğretmen Notu:</span> {progress.review.comment}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Creative Capstone Works */}
          <div className="space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
              İlhamla Ortaya Koyduğum Özgün Eserler ({myCreativeWorks.length})
            </h3>
            {myCreativeWorks.length === 0 ? (
              <p className="text-xs text-slate-500">Henüz modül sonu özgün eser eklenmedi.</p>
            ) : (
              <div className="space-y-3">
                {myCreativeWorks.map((cw) => (
                  <div key={cw.id} className="rounded-2xl border border-amber-200 bg-amber-50/30 p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-sm font-extrabold text-slate-900">
                        {cw.title} • {cw.grade}. Sınıf ({EDEBIYAT_CREATIVE_GENRE_META[cw.genre]?.label})
                      </div>
                      {cw.review && (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[11px] font-black tabular-nums">
                          {cw.review.totalScore} / 100
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-800 whitespace-pre-line leading-relaxed">
                      {cw.content}
                    </p>
                    {cw.review?.comment && (
                      <p className="text-xs text-emerald-800 bg-white border border-emerald-200 rounded-lg px-3 py-2">
                        <span className="font-bold">Öğretmen Notu:</span> {cw.review.comment}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header Banner + Sub Navigation */}
      <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-emerald-700 text-xs font-extrabold uppercase tracking-wider">
              <Feather className="w-4 h-4" /> Makale Okulu • Edebiyat Antolojisi
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              Edebiyat Köşesi
            </h1>
            <p className="text-xs text-slate-500">
              5–8. sınıflar için kolaydan zora {allWorks.length} klasik eser: oku, ezberle, söz ve yazılarında kullan, senaryo ve özgün eserlerini oluştur.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-center">
              <div className="text-sm font-black text-rose-700 tabular-nums">{myStats.liked}</div>
              <div className="text-[10px] font-bold text-rose-600">Beğeni</div>
            </div>
            <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-center">
              <div className="text-sm font-black text-emerald-700 tabular-nums">{myStats.memorized}</div>
              <div className="text-[10px] font-bold text-emerald-600">Ezber</div>
            </div>
            <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-center">
              <div className="text-sm font-black text-emerald-700 tabular-nums">{myStats.scenarios}</div>
              <div className="text-[10px] font-bold text-emerald-600">Senaryo</div>
            </div>
            <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-center">
              <div className="text-sm font-black text-amber-800 tabular-nums">{myStats.creativeCount}</div>
              <div className="text-[10px] font-bold text-amber-700">Eserim</div>
            </div>
          </div>
        </div>

        {/* Sub-tab Strip */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
          {[
            { id: 'antoloji' as SubTab, label: `Antoloji (${allWorks.length})`, icon: BookOpen },
            { id: 'ilham_eserim' as SubTab, label: `İlhamla Eserim (${myStats.creativeCount})`, icon: Feather },
            { id: 'sinif_sergisi' as SubTab, label: `Sınıf Sergisi (${buildShowcaseItems(store, allWorks).length})`, icon: Sparkles },
            { id: 'defterim' as SubTab, label: 'Edebiyat Defterim', icon: BookMarked },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setSubTab(tab.id);
                  if (tab.id !== 'antoloji') setActiveWorkId(null);
                }}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-emerald-50 hover:text-emerald-700'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {subTab === 'antoloji' && renderAnthology()}
      {subTab === 'ilham_eserim' && renderCreativeStudio()}
      {subTab === 'sinif_sergisi' && renderShowcase()}
      {subTab === 'defterim' && renderPortfolio()}

      <ConfirmModal
        isOpen={Boolean(deleteTargetId)}
        message="Bu özgün eseri kalıcı olarak silmek istediğinize emin misiniz?"
        confirmText="Evet, Sil"
        onConfirm={handleConfirmDeleteCreative}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );
};
