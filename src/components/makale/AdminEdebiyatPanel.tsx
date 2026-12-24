import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookMarked,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  Eye,
  Feather,
  Heart,
  PenTool,
  Plus,
  Quote,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  EdebiyatBadgeId,
  EdebiyatDifficulty,
  EdebiyatGenre,
  EdebiyatGlossaryItem,
  EdebiyatGrade,
  EdebiyatRubricReview,
  EdebiyatSchoolStore,
  EdebiyatStudentRecord,
  EdebiyatTradition,
  EdebiyatWork,
} from '../../types/edebiyat';
import {
  EDEBIYAT_BADGES,
  EDEBIYAT_BADGE_MAP,
  EDEBIYAT_CREATIVE_GENRE_META,
  EDEBIYAT_DIFFICULTY_META,
  EDEBIYAT_GENRE_META,
  EDEBIYAT_GRADES,
  EDEBIYAT_TRADITION_META,
  computeRubricTotalScore,
  loadAllEdebiyatWorks,
  loadEdebiyatWorksByGrade,
} from '../../data/edebiyat';
import {
  buildShowcaseItems,
  createEmptyEdebiyatStore,
  deleteCustomEdebiyatWork,
  getStudentEarnedBadges,
  normalizeEdebiyatStudentKey,
  saveCustomEdebiyatWork,
  saveTeacherCreativeReview,
  saveTeacherScenarioReview,
  subscribeEdebiyatStore,
} from '../../data/edebiyat/edebiyatService';
import { formatClassLabel } from '../../lib/utils';
import { ConfirmModal, ModalBackdrop } from '../ui/Modals';

interface AdminEdebiyatPanelProps {
  state: any;
  actions: any;
}

type AdminSubTab = 'antoloji' | 'yukle' | 'ilerleme' | 'degerlendirme';

interface ReviewQueueItem {
  key: string;
  type: 'scenario' | 'creative';
  studentKey: string;
  studentName: string;
  className: string;
  grade: EdebiyatGrade;
  workId?: string;
  creativeId?: string;
  title: string;
  contextSubtitle: string;
  promptOrSource?: string;
  content: string;
  submittedAt: string;
  review?: EdebiyatRubricReview;
}

interface RosterProgressRow {
  studentKey: string;
  studentName: string;
  className: string;
  liked: number;
  memorized: number;
  used: number;
  scenarios: number;
  creativeCount: number;
  avgScore: number | null;
  badges: EdebiyatBadgeId[];
  record?: EdebiyatStudentRecord;
}

function formatTrDate(iso?: string): string {
  if (!iso) return '-';
  try {
    return new Date(iso).toLocaleDateString('tr-TR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '-';
  }
}

export const AdminEdebiyatPanel: React.FC<AdminEdebiyatPanelProps> = ({ state, actions }) => {
  const schoolId: string = state?.activeSchoolId || 'default';
  const teacherName: string = state?.currentUser?.name || 'Öğretmen';

  const [store, setStore] = useState<EdebiyatSchoolStore>(() => createEmptyEdebiyatStore());
  const [subTab, setSubTab] = useState<AdminSubTab>('antoloji');

  // Anthology filters
  const [gradeFilter, setGradeFilter] = useState<EdebiyatGrade | 'all'>('all');
  const [genreFilter, setGenreFilter] = useState<EdebiyatGenre | 'all'>('all');
  const [traditionFilter, setTraditionFilter] = useState<EdebiyatTradition | 'all'>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'core' | 'custom'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewWork, setPreviewWork] = useState<EdebiyatWork | null>(null);
  const [deleteWorkTarget, setDeleteWorkTarget] = useState<EdebiyatWork | null>(null);

  // Upload / Edit custom work form
  const [editingWorkId, setEditingWorkId] = useState<string | null>(null);
  const [formGrade, setFormGrade] = useState<EdebiyatGrade>(5);
  const [formDifficulty, setFormDifficulty] = useState<EdebiyatDifficulty>(2);
  const [formGenre, setFormGenre] = useState<EdebiyatGenre>('siir');
  const [formTradition, setFormTradition] = useState<EdebiyatTradition>('turk_islam');
  const [formTitle, setFormTitle] = useState('');
  const [formAuthor, setFormAuthor] = useState('');
  const [formEra, setFormEra] = useState('');
  const [formSourceBook, setFormSourceBook] = useState('');
  const [formContent, setFormContent] = useState('');
  const [formLiteraryNote, setFormLiteraryNote] = useState('');
  const [formScenarioPrompt, setFormScenarioPrompt] = useState('');
  const [formGlossary, setFormGlossary] = useState<EdebiyatGlossaryItem[]>([
    { term: '', meaning: '' },
  ]);
  const [savingForm, setSavingForm] = useState(false);

  // Progress filters
  const [progressClassFilter, setProgressClassFilter] = useState<string>('all');
  const [progressSearch, setProgressSearch] = useState('');
  const [onlyActiveStudents, setOnlyActiveStudents] = useState(false);
  const [detailStudentRow, setDetailStudentRow] = useState<RosterProgressRow | null>(null);

  // Evaluation queue filters & rubric modal state
  const [reviewStatusFilter, setReviewStatusFilter] = useState<'pending' | 'reviewed' | 'showcase' | 'all'>('pending');
  const [reviewGradeFilter, setReviewGradeFilter] = useState<EdebiyatGrade | 'all'>('all');
  const [reviewTypeFilter, setReviewTypeFilter] = useState<'all' | 'scenario' | 'creative'>('all');
  const [activeReviewItem, setActiveReviewItem] = useState<ReviewQueueItem | null>(null);
  const [rubricAnlam, setRubricAnlam] = useState(4);
  const [rubricUslup, setRubricUslup] = useState(4);
  const [rubricOzgunluk, setRubricOzgunluk] = useState(4);
  const [rubricComment, setRubricComment] = useState('');
  const [rubricBadges, setRubricBadges] = useState<EdebiyatBadgeId[]>([]);
  const [rubricShowcase, setRubricShowcase] = useState(false);
  const [savingReview, setSavingReview] = useState(false);

  const [loadedCoreWorks, setLoadedCoreWorks] = useState<EdebiyatWork[]>([]);

  useEffect(() => {
    const unsub = subscribeEdebiyatStore(schoolId, (nextStore) => {
      setStore(nextStore);
    });
    return unsub;
  }, [schoolId]);

  useEffect(() => {
    let active = true;
    const needsAllGrades =
      gradeFilter === 'all' || subTab === 'ilerleme' || subTab === 'degerlendirme';

    const loader = needsAllGrades
      ? loadAllEdebiyatWorks()
      : loadEdebiyatWorksByGrade(gradeFilter);

    loader
      .then((works) => {
        if (active) setLoadedCoreWorks(works);
      })
      .catch((err) => {
        console.error('[AdminEdebiyatPanel] Edebiyat verileri yüklenemedi:', err);
      });

    return () => {
      active = false;
    };
  }, [gradeFilter, subTab]);

  const allWorks = useMemo<EdebiyatWork[]>(() => {
    const merged = [...loadedCoreWorks, ...(store.customWorks || [])];
    return merged.sort((a, b) => {
      if (a.grade !== b.grade) return a.grade - b.grade;
      if (a.orderInGrade !== b.orderInGrade) return a.orderInGrade - b.orderInGrade;
      return a.title.localeCompare(b.title, 'tr-TR');
    });
  }, [loadedCoreWorks, store.customWorks]);

  const workMap = useMemo(() => {
    const map = new Map<string, EdebiyatWork>();
    allWorks.forEach((w) => map.set(w.id, w));
    return map;
  }, [allWorks]);

  // Review queue across all students
  const allReviewItems = useMemo<ReviewQueueItem[]>(() => {
    const list: ReviewQueueItem[] = [];
    Object.values(store.students || {}).forEach((student) => {
      Object.values(student.works || {}).forEach((wp) => {
        if (wp.scenarioText?.trim()) {
          const work = workMap.get(wp.workId);
          list.push({
            key: `sc-${student.studentKey}-${wp.workId}`,
            type: 'scenario',
            studentKey: student.studentKey,
            studentName: student.studentName,
            className: student.className,
            grade: work?.grade || 5,
            workId: wp.workId,
            title: work ? `${work.title} — Senaryo` : 'Senaryo Yazımı',
            contextSubtitle: work ? `${work.author} • ${EDEBIYAT_GENRE_META[work.genre].label}` : 'Antoloji Eseri',
            promptOrSource: work?.scenarioPrompt,
            content: wp.scenarioText.trim(),
            submittedAt: wp.scenarioUpdatedAt || wp.updatedAt,
            review: wp.review,
          });
        }
      });

      (student.creativeWorks || []).forEach((cw) => {
        if (cw.content?.trim()) {
          const inspired = (cw.inspiredByWorkIds || [])
            .map((id) => workMap.get(id)?.title)
            .filter(Boolean)
            .join(', ');
          list.push({
            key: `cw-${student.studentKey}-${cw.id}`,
            type: 'creative',
            studentKey: student.studentKey,
            studentName: student.studentName,
            className: student.className,
            grade: cw.grade,
            creativeId: cw.id,
            title: cw.title,
            contextSubtitle: `${cw.grade}. Sınıf • ${EDEBIYAT_CREATIVE_GENRE_META[cw.genre]?.label || cw.genre}`,
            promptOrSource: inspired ? `İlham Alınan Eserler: ${inspired}` : undefined,
            content: cw.content.trim(),
            submittedAt: cw.updatedAt || cw.createdAt,
            review: cw.review,
          });
        }
      });
    });

    return list.sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());
  }, [store.students, workMap]);

  const pendingReviewsCount = useMemo(
    () => allReviewItems.filter((item) => !item.review).length,
    [allReviewItems]
  );

  const showcaseCount = useMemo(
    () => buildShowcaseItems(store, allWorks).length,
    [store, allWorks]
  );

  // Combine roster from state.classes + store.students
  const rosterRows = useMemo<RosterProgressRow[]>(() => {
    const map = new Map<string, RosterProgressRow>();

    const buildRowFromRecord = (rec: EdebiyatStudentRecord): RosterProgressRow => {
      const worksArr = Object.values(rec.works || {});
      const liked = worksArr.filter((w) => w.liked).length;
      const memorized = worksArr.filter((w) => w.memorized).length;
      const used = worksArr.filter((w) => w.usedInWriting).length;
      const scenarios = worksArr.filter((w) => Boolean(w.scenarioText?.trim())).length;
      const creativeCount = (rec.creativeWorks || []).length;

      const scores: number[] = [];
      worksArr.forEach((w) => {
        if (w.review?.totalScore !== undefined) scores.push(w.review.totalScore);
      });
      (rec.creativeWorks || []).forEach((cw) => {
        if (cw.review?.totalScore !== undefined) scores.push(cw.review.totalScore);
      });
      const avgScore =
        scores.length > 0 ? Math.round(scores.reduce((s, n) => s + n, 0) / scores.length) : null;

      return {
        studentKey: rec.studentKey,
        studentName: rec.studentName,
        className: rec.className,
        liked,
        memorized,
        used,
        scenarios,
        creativeCount,
        avgScore,
        badges: getStudentEarnedBadges(rec),
        record: rec,
      };
    };

    // Add recorded students first
    Object.values(store.students || {}).forEach((rec) => {
      map.set(rec.studentKey, buildRowFromRecord(rec));
    });

    // Merge school roster so teachers can see full class coverage
    const classesObj: Record<string, string[]> = state?.classes || {};
    const usersList: any[] = Array.isArray(state?.users) ? state.users : [];
    Object.entries(classesObj).forEach(([clsName, students]) => {
      if (!Array.isArray(students)) return;
      const formattedCls = formatClassLabel ? formatClassLabel(clsName) : clsName;
      students.forEach((studentName) => {
        const matchedUser = usersList.find(
          (u) =>
            u?.role === 'student' &&
            String(u?.name || '').trim().toLocaleLowerCase('tr-TR') ===
              String(studentName || '').trim().toLocaleLowerCase('tr-TR')
        );
        const keyById = matchedUser?.id ? normalizeEdebiyatStudentKey(matchedUser.id, studentName) : '';
        const keyByName = normalizeEdebiyatStudentKey(undefined, studentName);
        if (keyById && map.has(keyById)) return;
        if (map.has(keyByName)) return;

        // Also check matching by studentName in existing records
        const alreadyExists = Array.from(map.values()).some(
          (r) =>
            r.studentName.trim().toLocaleLowerCase('tr-TR') ===
            String(studentName || '').trim().toLocaleLowerCase('tr-TR')
        );
        if (alreadyExists) return;

        const key = keyById || keyByName;
        map.set(key, {
          studentKey: key,
          studentName,
          className: formattedCls,
          liked: 0,
          memorized: 0,
          used: 0,
          scenarios: 0,
          creativeCount: 0,
          avgScore: null,
          badges: [],
        });
      });
    });

    return Array.from(map.values()).sort((a, b) => {
      const activityA = a.liked + a.memorized + a.used + a.scenarios * 2 + a.creativeCount * 3;
      const activityB = b.liked + b.memorized + b.used + b.scenarios * 2 + b.creativeCount * 3;
      if (activityB !== activityA) return activityB - activityA;
      return a.studentName.localeCompare(b.studentName, 'tr-TR');
    });
  }, [store.students, state?.classes, state?.users]);

  const activeStudentsCount = useMemo(
    () =>
      rosterRows.filter(
        (r) => r.liked + r.memorized + r.used + r.scenarios + r.creativeCount > 0
      ).length,
    [rosterRows]
  );

  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    rosterRows.forEach((r) => {
      if (r.className) set.add(r.className);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'tr-TR'));
  }, [rosterRows]);

  // Filtered anthology works
  const filteredWorks = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    return allWorks.filter((w) => {
      if (gradeFilter !== 'all' && w.grade !== gradeFilter) return false;
      if (genreFilter !== 'all' && w.genre !== genreFilter) return false;
      if (traditionFilter !== 'all' && w.tradition !== traditionFilter) return false;
      if (sourceFilter === 'core' && w.isCustom) return false;
      if (sourceFilter === 'custom' && !w.isCustom) return false;
      if (q) {
        const hay = `${w.title} ${w.author} ${w.era} ${w.sourceBook || ''} ${w.content}`.toLocaleLowerCase('tr-TR');
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allWorks, gradeFilter, genreFilter, traditionFilter, sourceFilter, searchQuery]);

  // Filtered progress rows
  const filteredRosterRows = useMemo(() => {
    const q = progressSearch.trim().toLocaleLowerCase('tr-TR');
    return rosterRows.filter((r) => {
      if (progressClassFilter !== 'all' && r.className !== progressClassFilter) return false;
      if (onlyActiveStudents && r.liked + r.memorized + r.used + r.scenarios + r.creativeCount === 0) {
        return false;
      }
      if (q && !`${r.studentName} ${r.className}`.toLocaleLowerCase('tr-TR').includes(q)) {
        return false;
      }
      return true;
    });
  }, [rosterRows, progressClassFilter, onlyActiveStudents, progressSearch]);

  // Filtered review queue
  const filteredReviewItems = useMemo(() => {
    return allReviewItems.filter((item) => {
      if (reviewStatusFilter === 'pending' && item.review) return false;
      if (reviewStatusFilter === 'reviewed' && !item.review) return false;
      if (reviewStatusFilter === 'showcase' && !item.review?.publishedToShowcase) return false;
      if (reviewGradeFilter !== 'all' && item.grade !== reviewGradeFilter) return false;
      if (reviewTypeFilter !== 'all' && item.type !== reviewTypeFilter) return false;
      return true;
    });
  }, [allReviewItems, reviewStatusFilter, reviewGradeFilter, reviewTypeFilter]);

  // Upload form helpers
  const resetUploadForm = () => {
    setEditingWorkId(null);
    setFormGrade(5);
    setFormDifficulty(2);
    setFormGenre('siir');
    setFormTradition('turk_islam');
    setFormTitle('');
    setFormAuthor('');
    setFormEra('');
    setFormSourceBook('');
    setFormContent('');
    setFormLiteraryNote('');
    setFormScenarioPrompt('');
    setFormGlossary([{ term: '', meaning: '' }]);
  };

  const handleEditCustomWork = (work: EdebiyatWork) => {
    setEditingWorkId(work.id);
    setFormGrade(work.grade);
    setFormDifficulty(work.difficulty);
    setFormGenre(work.genre);
    setFormTradition(work.tradition);
    setFormTitle(work.title);
    setFormAuthor(work.author);
    setFormEra(work.era || '');
    setFormSourceBook(work.sourceBook || '');
    setFormContent(work.content);
    setFormLiteraryNote(work.literaryNote || '');
    setFormScenarioPrompt(work.scenarioPrompt || '');
    setFormGlossary(
      work.glossary && work.glossary.length > 0 ? work.glossary : [{ term: '', meaning: '' }]
    );
    setSubTab('yukle');
  };

  const handleSaveCustomWork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formAuthor.trim() || !formContent.trim()) {
      actions?.showToast?.('Başlık, yazar/şair ve eser metni alanları zorunludur.', 'warning');
      return;
    }

    setSavingForm(true);
    try {
      const existing = (store.customWorks || []).find((w) => w.id === editingWorkId);
      const sameGradeCount = allWorks.filter((w) => w.grade === formGrade).length;
      const cleanGlossary = formGlossary
        .map((g) => ({ term: g.term.trim(), meaning: g.meaning.trim() }))
        .filter((g) => g.term && g.meaning);

      const payload: EdebiyatWork = {
        id: existing?.id || `ed-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        grade: formGrade,
        orderInGrade: existing?.orderInGrade || sameGradeCount + 1,
        difficulty: formDifficulty,
        genre: formGenre,
        tradition: formTradition,
        title: formTitle.trim(),
        author: formAuthor.trim(),
        era: formEra.trim() || 'Özel Seçki',
        sourceBook: formSourceBook.trim() || undefined,
        content: formContent.trim(),
        literaryNote:
          formLiteraryNote.trim() ||
          'Öğretmen tarafından okul Edebiyat Köşesi antolojisine eklenen seçkin eser.',
        glossary: cleanGlossary,
        scenarioPrompt:
          formScenarioPrompt.trim() ||
          'Bu eserden aldığın ana duygu veya düşünceyi kendi hayatından bir örnekle 1 paragraflık senaryoya dönüştür.',
        isCustom: true,
        createdBy: existing?.createdBy || teacherName,
        createdAt: existing?.createdAt || new Date().toISOString(),
      };

      const updated = await saveCustomEdebiyatWork(schoolId, store, payload);
      setStore(updated);
      resetUploadForm();
      setSubTab('antoloji');
      actions?.showToast?.(
        editingWorkId ? 'Eser güncellendi.' : 'Yeni eser Edebiyat Köşesi antolojisine eklendi.',
        'success'
      );
    } finally {
      setSavingForm(false);
    }
  };

  const handleConfirmDeleteWork = async () => {
    if (!deleteWorkTarget) return;
    const updated = await deleteCustomEdebiyatWork(schoolId, store, deleteWorkTarget.id);
    setStore(updated);
    setDeleteWorkTarget(null);
    actions?.showToast?.('Özel eser antolojiden kaldırıldı.', 'info');
  };

  // Review modal helpers
  const openRubricModal = (item: ReviewQueueItem) => {
    setActiveReviewItem(item);
    setRubricAnlam(item.review?.anlamScore ?? 4);
    setRubricUslup(item.review?.uslupScore ?? 4);
    setRubricOzgunluk(item.review?.ozgunlukScore ?? 4);
    setRubricComment(item.review?.comment ?? '');
    setRubricBadges(item.review?.badges ?? []);
    setRubricShowcase(item.review?.publishedToShowcase ?? false);
  };

  const toggleRubricBadge = (badgeId: EdebiyatBadgeId) => {
    setRubricBadges((prev) =>
      prev.includes(badgeId) ? prev.filter((b) => b !== badgeId) : [...prev, badgeId]
    );
  };

  const handleSaveRubricReview = async () => {
    if (!activeReviewItem) return;
    setSavingReview(true);
    try {
      const reviewPayload: EdebiyatRubricReview = {
        anlamScore: rubricAnlam,
        uslupScore: rubricUslup,
        ozgunlukScore: rubricOzgunluk,
        totalScore: computeRubricTotalScore(rubricAnlam, rubricUslup, rubricOzgunluk),
        comment: rubricComment.trim(),
        badges: rubricBadges,
        publishedToShowcase: rubricShowcase,
        teacherName,
        reviewedAt: new Date().toISOString(),
      };

      let updated: EdebiyatSchoolStore;
      if (activeReviewItem.type === 'scenario' && activeReviewItem.workId) {
        updated = await saveTeacherScenarioReview(
          schoolId,
          store,
          activeReviewItem.studentKey,
          activeReviewItem.workId,
          reviewPayload
        );
      } else if (activeReviewItem.type === 'creative' && activeReviewItem.creativeId) {
        updated = await saveTeacherCreativeReview(
          schoolId,
          store,
          activeReviewItem.studentKey,
          activeReviewItem.creativeId,
          reviewPayload
        );
      } else {
        return;
      }

      setStore(updated);
      setActiveReviewItem(null);
      actions?.showToast?.(
        rubricShowcase
          ? 'Değerlendirme kaydedildi ve eser Sınıf Sergisinde yayınlandı.'
          : 'Rubrik değerlendirmesi ve öğretmen notu kaydedildi.',
        'success'
      );
    } finally {
      setSavingReview(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + 4 KPI Cards */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-700">
              <Feather className="w-4 h-4" /> Makale Okulu • Edebiyat Yönetimi
            </div>
            <h2 className="text-2xl font-extrabold text-slate-900 mt-0.5">
              Edebiyat Köşesi — Antoloji, İlerleme ve Değerlendirme
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              5–8. sınıflar için 72 klasik eserlik müfredatı yönetin, yeni eser ekleyin, öğrenci senaryo ve ilham eserlerini rubrikle değerlendirin.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              resetUploadForm();
              setSubTab('yukle');
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors whitespace-nowrap self-start md:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Yeni Eser Yükle
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="text-xs font-bold text-slate-500">Toplam Eser</div>
            <div className="text-2xl font-black text-slate-900 tabular-nums mt-1">{allWorks.length}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              72 Standart + {store.customWorks?.length || 0} Okul Seçkisi
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
            <div className="text-xs font-bold text-emerald-700">Aktif Öğrenci</div>
            <div className="text-2xl font-black text-emerald-900 tabular-nums mt-1">{activeStudentsCount}</div>
            <div className="text-[11px] text-emerald-600 mt-0.5">
              Eser işaretleyen / yazan öğrenciler
            </div>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
            <div className="text-xs font-bold text-amber-800">Bekleyen Değerlendirme</div>
            <div className="text-2xl font-black text-amber-900 tabular-nums mt-1">{pendingReviewsCount}</div>
            <div className="text-[11px] text-amber-700 mt-0.5">
              Toplam {allReviewItems.length} senaryo ve özgün eser
            </div>
          </div>

          <div className="rounded-2xl border border-teal-200 bg-teal-50/60 p-4">
            <div className="text-xs font-bold text-teal-700">Sınıf Sergisi</div>
            <div className="text-2xl font-black text-teal-900 tabular-nums mt-1">{showcaseCount}</div>
            <div className="text-[11px] text-teal-600 mt-0.5">
              Öğretmen onaylı sergilenen eser
            </div>
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
          {[
            { id: 'antoloji' as AdminSubTab, label: `Antoloji & Eserler (${allWorks.length})`, icon: BookOpen },
            { id: 'yukle' as AdminSubTab, label: editingWorkId ? 'Eseri Düzenle' : 'Yeni Eser Yükle', icon: Upload },
            { id: 'ilerleme' as AdminSubTab, label: `Öğrenci İlerleme Raporu (${rosterRows.length})`, icon: Users },
            {
              id: 'degerlendirme' as AdminSubTab,
              label: `Değerlendirme & Sınıf Sergisi`,
              badge: pendingReviewsCount,
              icon: ClipboardCheck,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-emerald-50 hover:text-emerald-700'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.badge !== undefined && tab.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-black tabular-nums ${
                      active ? 'bg-white text-emerald-700' : 'bg-amber-500 text-white'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: ANTOLOJİ & ESERLER */}
      {subTab === 'antoloji' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
            <div className="lg:col-span-4 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Başlık, yazar, şair veya metin ara..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <select
              value={gradeFilter}
              onChange={(e) =>
                setGradeFilter(e.target.value === 'all' ? 'all' : (Number(e.target.value) as EdebiyatGrade))
              }
              className="lg:col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
            >
              <option value="all">Tüm Sınıflar</option>
              {EDEBIYAT_GRADES.map((g) => (
                <option key={g} value={g}>
                  {g}. Sınıf
                </option>
              ))}
            </select>

            <select
              value={genreFilter}
              onChange={(e) => setGenreFilter(e.target.value as EdebiyatGenre | 'all')}
              className="lg:col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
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
              className="lg:col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
            >
              <option value="all">Tüm Gelenekler</option>
              <option value="turk_islam">Türk & İslam</option>
              <option value="dunya">Dünya Edebiyatı</option>
            </select>

            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value as 'all' | 'core' | 'custom')}
              className="lg:col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
            >
              <option value="all">Tüm Kaynaklar</option>
              <option value="core">Standart 72 Eser</option>
              <option value="custom">Okulun Ekledikleri</option>
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredWorks.map((work) => {
              const genreMeta = EDEBIYAT_GENRE_META[work.genre];
              const tradMeta = EDEBIYAT_TRADITION_META[work.tradition];
              const diffMeta = EDEBIYAT_DIFFICULTY_META[work.difficulty];
              return (
                <div
                  key={work.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-3.5 hover:border-emerald-300 transition-all"
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[10px] font-bold tabular-nums">
                          {work.grade}.S • #{work.orderInGrade}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${genreMeta.badgeClass}`}>
                          {genreMeta.shortLabel}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold ${tradMeta.badgeClass}`}>
                          {tradMeta.shortLabel}
                        </span>
                      </div>
                      <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${diffMeta.badgeClass}`}>
                        {diffMeta.label}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900 line-clamp-2">
                        {work.title}
                      </h3>
                      <p className="text-xs font-medium text-slate-500 mt-0.5">
                        {work.author} {work.isCustom && <span className="text-emerald-600 font-bold">• Okul Seçkisi</span>}
                      </p>
                    </div>

                    <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed bg-amber-50/40 border border-amber-100 rounded-xl p-3">
                      {work.content}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setPreviewWork(work)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" /> İncele
                    </button>

                    {work.isCustom && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleEditCustomWork(work)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                          title="Düzenle"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteWorkTarget(work)}
                          className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Sil"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: YENİ ESER YÜKLE */}
      {subTab === 'yukle' && (
        <form
          onSubmit={handleSaveCustomWork}
          className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-5 max-w-4xl"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">
                {editingWorkId ? 'Okul Eserini Düzenle' : 'Edebiyat Köşesine Yeni Eser Ekle'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Eklediğiniz eserler tüm öğrencilerinizin Edebiyat Köşesi ekranında anında görünür.
              </p>
            </div>
            {editingWorkId && (
              <button
                type="button"
                onClick={resetUploadForm}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Yeni Forma Dön
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Sınıf Düzeyi</label>
              <select
                value={formGrade}
                onChange={(e) => setFormGrade(Number(e.target.value) as EdebiyatGrade)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 bg-white"
              >
                {EDEBIYAT_GRADES.map((g) => (
                  <option key={g} value={g}>
                    {g}. Sınıf
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Zorluk Seviyesi</label>
              <select
                value={formDifficulty}
                onChange={(e) => setFormDifficulty(Number(e.target.value) as EdebiyatDifficulty)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 bg-white"
              >
                <option value={1}>1 - Başlangıç</option>
                <option value={2}>2 - Gelişim</option>
                <option value={3}>3 - Derinlik</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Tür</label>
              <select
                value={formGenre}
                onChange={(e) => setFormGenre(e.target.value as EdebiyatGenre)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 bg-white"
              >
                <option value="siir">Şiir</option>
                <option value="kitap_alintisi">Kitap Alıntısı</option>
                <option value="retorik">Retorik & Hitabe</option>
                <option value="vecize">Vecize & Atasözü</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Edebiyat Geleneği</label>
              <select
                value={formTradition}
                onChange={(e) => setFormTradition(e.target.value as EdebiyatTradition)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 bg-white"
              >
                <option value="turk_islam">Türk & İslam Edebiyatı</option>
                <option value="dunya">Dünya Edebiyatı</option>
              </select>
            </div>
          </div>

          <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs text-amber-900 font-medium">
            <span className="font-extrabold">Uzunluk Standardı ({EDEBIYAT_GENRE_META[formGenre].label}):</span>{' '}
            {EDEBIYAT_GENRE_META[formGenre].lengthGuide}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Eser Başlığı *</label>
              <input
                type="text"
                required
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="Örn: Kaldırımlar / İlim ve Ahlak"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Şair / Yazar *</label>
              <input
                type="text"
                required
                value={formAuthor}
                onChange={(e) => setFormAuthor(e.target.value)}
                placeholder="Örn: Mehmet Âkif Ersoy"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Dönem / Yüzyıl</label>
              <input
                type="text"
                value={formEra}
                onChange={(e) => setFormEra(e.target.value)}
                placeholder="Örn: Cumhuriyet Dönemi (1873–1936)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Kaynak Kitap (İsteğe Bağlı)</label>
              <input
                type="text"
                value={formSourceBook}
                onChange={(e) => setFormSourceBook(e.target.value)}
                placeholder="Örn: Safahat"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Eser Metni *</label>
            <textarea
              rows={7}
              required
              value={formContent}
              onChange={(e) => setFormContent(e.target.value)}
              placeholder="Kıtalar veya paragraflar arasında bir boş satır bırakarak eser metnini girin..."
              className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm text-slate-800 leading-relaxed resize-y"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Edebi Not (Neden Önemli?)
            </label>
            <textarea
              rows={3}
              value={formLiteraryNote}
              onChange={(e) => setFormLiteraryNote(e.target.value)}
              placeholder="Eserin edebi üslubu, sanatı ve öğrenciye kazandıracağı bakış açısı hakkında kısa not..."
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-800 resize-y"
            />
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700">Kavram Sözlüğü (İsteğe Bağlı)</label>
              <button
                type="button"
                onClick={() => setFormGlossary((prev) => [...prev, { term: '', meaning: '' }])}
                className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:text-emerald-900 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Kavram Ekle
              </button>
            </div>
            <div className="space-y-2">
              {formGlossary.map((item, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="text"
                    value={item.term}
                    onChange={(e) =>
                      setFormGlossary((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, term: e.target.value } : row))
                      )
                    }
                    placeholder="Kavram (Örn: Hilm)"
                    className="sm:col-span-4 px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                  <input
                    type="text"
                    value={item.meaning}
                    onChange={(e) =>
                      setFormGlossary((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, meaning: e.target.value } : row))
                      )
                    }
                    placeholder="Kısa açıklama"
                    className="sm:col-span-7 px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setFormGlossary((prev) =>
                        prev.length > 1 ? prev.filter((_, i) => i !== idx) : [{ term: '', meaning: '' }]
                      )
                    }
                    className="sm:col-span-1 inline-flex items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    title="Satırı kaldır"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Senaryo Yazımı Yönergesi
            </label>
            <textarea
              rows={2}
              value={formScenarioPrompt}
              onChange={(e) => setFormScenarioPrompt(e.target.value)}
              placeholder="Öğrencinin bu eseri günlük hayatta kullanacağı senaryo görevini yazın..."
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-800 resize-y"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="submit"
              disabled={savingForm}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              {editingWorkId ? 'Değişiklikleri Kaydet' : 'Eseri Antolojiye Ekle'}
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: ÖĞRENCİ İLERLEME RAPORU */}
      {subTab === 'ilerleme' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={progressSearch}
                onChange={(e) => setProgressSearch(e.target.value)}
                placeholder="Öğrenci adı veya şube ara..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>

            <select
              value={progressClassFilter}
              onChange={(e) => setProgressClassFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
            >
              <option value="all">Tüm Sınıflar</option>
              {availableClasses.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={onlyActiveStudents}
                onChange={(e) => setOnlyActiveStudents(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              Sadece Etkileşimi Olanlar
            </label>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold text-slate-500 uppercase tracking-wider">
                    <th className="py-3.5 px-4">Öğrenci & Sınıf</th>
                    <th className="py-3.5 px-3 text-center">Beğeni</th>
                    <th className="py-3.5 px-3 text-center">Ezber</th>
                    <th className="py-3.5 px-3 text-center">Kullanım</th>
                    <th className="py-3.5 px-3 text-center">Senaryo</th>
                    <th className="py-3.5 px-3 text-center">Özgün Eser</th>
                    <th className="py-3.5 px-3 text-center">Ort. Puan</th>
                    <th className="py-3.5 px-4">Rozetler</th>
                    <th className="py-3.5 px-4 text-right">Detay</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredRosterRows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-10 text-center text-slate-500">
                        Filtrelere uygun öğrenci kaydı bulunamadı.
                      </td>
                    </tr>
                  ) : (
                    filteredRosterRows.map((row) => (
                      <tr key={row.studentKey} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{row.studentName}</div>
                          <div className="text-[11px] text-slate-500">{row.className}</div>
                        </td>
                        <td className="py-3 px-3 text-center font-bold text-rose-600 tabular-nums">
                          {row.liked}
                        </td>
                        <td className="py-3 px-3 text-center font-bold text-emerald-600 tabular-nums">
                          {row.memorized}
                        </td>
                        <td className="py-3 px-3 text-center font-bold text-emerald-600 tabular-nums">
                          {row.used}
                        </td>
                        <td className="py-3 px-3 text-center font-bold text-amber-700 tabular-nums">
                          {row.scenarios}
                        </td>
                        <td className="py-3 px-3 text-center font-bold text-teal-700 tabular-nums">
                          {row.creativeCount}
                        </td>
                        <td className="py-3 px-3 text-center tabular-nums">
                          {row.avgScore !== null ? (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 font-black">
                              {row.avgScore}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          {row.badges.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {row.badges.slice(0, 3).map((bId) => {
                                const info = EDEBIYAT_BADGE_MAP[bId];
                                if (!info) return null;
                                return (
                                  <span
                                    key={bId}
                                    className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${info.chipClass}`}
                                  >
                                    {info.label}
                                  </span>
                                );
                              })}
                              {row.badges.length > 3 && (
                                <span className="text-[10px] font-bold text-slate-500">
                                  +{row.badges.length - 3}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400 text-[11px]">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => setDetailStudentRow(row)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-emerald-50 hover:text-emerald-700 text-xs font-bold text-slate-700 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" /> İncele
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: DEĞERLENDİRME & SINIF SERGİSİ */}
      {subTab === 'degerlendirme' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'pending' as const, label: `Bekleyenler (${pendingReviewsCount})` },
                { id: 'reviewed' as const, label: `Değerlendirilenler (${allReviewItems.length - pendingReviewsCount})` },
                { id: 'showcase' as const, label: `Sınıf Sergisindekiler (${showcaseCount})` },
                { id: 'all' as const, label: `Tümü (${allReviewItems.length})` },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setReviewStatusFilter(f.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    reviewStatusFilter === f.id
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              <select
                value={reviewGradeFilter}
                onChange={(e) =>
                  setReviewGradeFilter(e.target.value === 'all' ? 'all' : (Number(e.target.value) as EdebiyatGrade))
                }
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
              >
                <option value="all">Tüm Sınıflar</option>
                {EDEBIYAT_GRADES.map((g) => (
                  <option key={g} value={g}>
                    {g}. Sınıf
                  </option>
                ))}
              </select>

              <select
                value={reviewTypeFilter}
                onChange={(e) => setReviewTypeFilter(e.target.value as 'all' | 'scenario' | 'creative')}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
              >
                <option value="all">Senaryo + Özgün Eser</option>
                <option value="scenario">Sadece Senaryo Yazımları</option>
                <option value="creative">Sadece Modül Sonu Eserleri</option>
              </select>
            </div>
          </div>

          {filteredReviewItems.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-2">
              <ClipboardCheck className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="text-sm font-bold text-slate-700">Bu filtrede değerlendirme kaydı yok</h3>
              <p className="text-xs text-slate-500">
                Öğrenciler senaryo yazımı veya modül sonu özgün eser gönderdiğinde burada listelenir.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredReviewItems.map((item) => (
                <div
                  key={item.key}
                  className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4 shadow-xs"
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold ${
                            item.type === 'creative'
                              ? 'bg-teal-100 text-teal-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {item.type === 'creative' ? 'Modül Sonu Özgün Eser' : 'Senaryo Yazımı'}
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold">
                          {item.grade}. Sınıf
                        </span>
                        {item.review?.publishedToShowcase && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            <Sparkles className="w-3 h-3" /> Sergide
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-400 font-medium">
                        {formatTrDate(item.submittedAt)}
                      </span>
                    </div>

                    <div>
                      <div className="text-sm font-extrabold text-slate-900">{item.title}</div>
                      <div className="text-xs font-semibold text-emerald-700 mt-0.5">
                        {item.studentName} • {item.className}
                      </div>
                      <div className="text-[11px] text-slate-500">{item.contextSubtitle}</div>
                    </div>

                    <div className="rounded-xl border border-amber-200/70 bg-amber-50/40 p-3.5 text-xs text-slate-800 leading-relaxed whitespace-pre-line max-h-44 overflow-y-auto">
                      {item.content}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                    {item.review ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-black tabular-nums">
                          {item.review.totalScore} / 100
                        </span>
                        {item.review.badges?.map((bId) => {
                          const bInfo = EDEBIYAT_BADGE_MAP[bId];
                          if (!bInfo) return null;
                          return (
                            <span
                              key={bId}
                              className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${bInfo.chipClass}`}
                            >
                              {bInfo.label}
                            </span>
                          );
                        })}
                      </div>
                    ) : (
                      <span className="text-xs font-bold text-amber-700">Değerlendirme Bekliyor</span>
                    )}

                    <button
                      type="button"
                      onClick={() => openRubricModal(item)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Award className="w-3.5 h-3.5" />
                      {item.review ? 'Rubriği Güncelle' : 'Rubrikle Değerlendir'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* PREVIEW WORK MODAL */}
      {previewWork && (
        <ModalBackdrop onClose={() => setPreviewWork(null)}>
          <div
            onMouseDown={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[88dvh] overflow-y-auto p-6 sm:p-7 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  <span className="px-2.5 py-0.5 rounded-lg bg-slate-900 text-white text-[11px] font-bold">
                    {previewWork.grade}. Sınıf • #{previewWork.orderInGrade}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${
                      EDEBIYAT_GENRE_META[previewWork.genre].badgeClass
                    }`}
                  >
                    {EDEBIYAT_GENRE_META[previewWork.genre].label}
                  </span>
                </div>
                <h3 className="text-xl font-extrabold text-slate-900">{previewWork.title}</h3>
                <p className="text-xs font-semibold text-slate-500 mt-0.5">
                  {previewWork.author} • {previewWork.era}
                  {previewWork.sourceBook ? ` — ${previewWork.sourceBook}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewWork(null)}
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-5 text-sm text-slate-800 whitespace-pre-line leading-7">
              {previewWork.content}
            </div>

            <div className="rounded-2xl border border-slate-200 p-4 space-y-1.5">
              <div className="text-xs font-extrabold text-emerald-700 uppercase">Edebi Not</div>
              <p className="text-xs text-slate-700 leading-relaxed">{previewWork.literaryNote}</p>
            </div>

            {previewWork.glossary && previewWork.glossary.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-extrabold text-slate-700 uppercase">Kavram Sözlüğü</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {previewWork.glossary.map((g, i) => (
                    <div key={i} className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-xs">
                      <span className="font-bold text-slate-900">{g.term}:</span>{' '}
                      <span className="text-slate-600">{g.meaning}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-1">
              <div className="text-xs font-extrabold text-emerald-800 uppercase">Senaryo Görevi</div>
              <p className="text-xs text-emerald-950 leading-relaxed">{previewWork.scenarioPrompt}</p>
            </div>
          </div>
        </ModalBackdrop>
      )}

      {/* STUDENT DETAIL MODAL */}
      {detailStudentRow && (
        <ModalBackdrop onClose={() => setDetailStudentRow(null)}>
          <div
            onMouseDown={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl shadow-2xl max-w-3xl w-full max-h-[88dvh] overflow-y-auto p-6 sm:p-7 space-y-5"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-xl font-extrabold text-slate-900">{detailStudentRow.studentName}</h3>
                <p className="text-xs font-semibold text-slate-500 mt-0.5">
                  {detailStudentRow.className} • Edebiyat Köşesi Aktivite Özeti
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailStudentRow(null)}
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-5 gap-2.5 text-center">
              <div className="rounded-xl bg-rose-50 p-3">
                <div className="text-lg font-black text-rose-700 tabular-nums">{detailStudentRow.liked}</div>
                <div className="text-[10px] font-bold text-rose-600">Beğeni</div>
              </div>
              <div className="rounded-xl bg-emerald-50 p-3">
                <div className="text-lg font-black text-emerald-700 tabular-nums">{detailStudentRow.memorized}</div>
                <div className="text-[10px] font-bold text-emerald-600">Ezber</div>
              </div>
              <div className="rounded-xl bg-emerald-50 p-3">
                <div className="text-lg font-black text-emerald-700 tabular-nums">{detailStudentRow.used}</div>
                <div className="text-[10px] font-bold text-emerald-600">Kullanım</div>
              </div>
              <div className="rounded-xl bg-amber-50 p-3">
                <div className="text-lg font-black text-amber-800 tabular-nums">{detailStudentRow.scenarios}</div>
                <div className="text-[10px] font-bold text-amber-700">Senaryo</div>
              </div>
              <div className="rounded-xl bg-teal-50 p-3">
                <div className="text-lg font-black text-teal-700 tabular-nums">{detailStudentRow.creativeCount}</div>
                <div className="text-[10px] font-bold text-teal-600">Özgün Eser</div>
              </div>
            </div>

            {!detailStudentRow.record ? (
              <p className="text-xs text-slate-500 text-center py-6">
                Bu öğrencinin henüz Edebiyat Köşesi kaydı bulunmuyor.
              </p>
            ) : (
              <div className="space-y-4">
                <div>
                  <h4 className="text-xs font-extrabold text-slate-700 uppercase mb-2">
                    İşaretlenen Eserler
                  </h4>
                  <div className="space-y-2">
                    {Object.values(detailStudentRow.record.works || {})
                      .filter((w) => w.liked || w.memorized || w.usedInWriting)
                      .map((wp) => {
                        const work = workMap.get(wp.workId);
                        if (!work) return null;
                        return (
                          <div
                            key={wp.workId}
                            className="rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <div>
                              <span className="font-bold text-slate-900">{work.title}</span>{' '}
                              <span className="text-slate-500">({work.author})</span>
                              {wp.usageExample && (
                                <div className="text-emerald-700 mt-0.5">Not: “{wp.usageExample}”</div>
                              )}
                            </div>
                            <div className="flex gap-1">
                              {wp.liked && <Heart className="w-3.5 h-3.5 text-rose-500 fill-current" />}
                              {wp.memorized && <BookMarked className="w-3.5 h-3.5 text-emerald-600" />}
                              {wp.usedInWriting && <Quote className="w-3.5 h-3.5 text-emerald-600" />}
                              {wp.scenarioText?.trim() && <PenTool className="w-3.5 h-3.5 text-amber-600" />}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </ModalBackdrop>
      )}

      {/* RUBRIC EVALUATION MODAL */}
      {activeReviewItem && (
        <ModalBackdrop onClose={() => !savingReview && setActiveReviewItem(null)} disabled={savingReview}>
          <div
            onMouseDown={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90dvh] overflow-y-auto p-6 sm:p-7 space-y-5"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                  Rubrik Değerlendirme & Rozet
                </div>
                <h3 className="text-lg font-extrabold text-slate-900 mt-0.5">{activeReviewItem.title}</h3>
                <p className="text-xs font-semibold text-slate-500">
                  {activeReviewItem.studentName} • {activeReviewItem.className}
                </p>
              </div>
              <button
                type="button"
                disabled={savingReview}
                onClick={() => setActiveReviewItem(null)}
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {activeReviewItem.promptOrSource && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-600">
                {activeReviewItem.promptOrSource}
              </div>
            )}

            <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-4 text-sm text-slate-800 whitespace-pre-line leading-relaxed max-h-56 overflow-y-auto">
              {activeReviewItem.content}
            </div>

            {/* 3-Criterion Rubric */}
            <div className="rounded-2xl border border-slate-200 p-4 space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-800 uppercase">
                  Değerlendirme Rubriği (1–5)
                </span>
                <span className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs font-black tabular-nums">
                  Toplam: {computeRubricTotalScore(rubricAnlam, rubricUslup, rubricOzgunluk)} / 100
                </span>
              </div>

              {[
                {
                  label: 'Anlam & Bağlam (Eserin özünü doğru kavrama)',
                  value: rubricAnlam,
                  setter: setRubricAnlam,
                },
                {
                  label: 'Dil & Üslup (Türkçeyi etkili ve zarif kullanma)',
                  value: rubricUslup,
                  setter: setRubricUslup,
                },
                {
                  label: 'Özgünlük & İlham (Yaratıcı düşünce ve içtenlik)',
                  value: rubricOzgunluk,
                  setter: setRubricOzgunluk,
                },
              ].map((crit) => (
                <div
                  key={crit.label}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50 rounded-xl p-3"
                >
                  <span className="text-xs font-bold text-slate-700">{crit.label}</span>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => crit.setter(num)}
                        className={`w-8 h-8 rounded-lg text-xs font-black transition-all cursor-pointer tabular-nums ${
                          crit.value === num
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-white text-slate-600 border border-slate-200 hover:border-emerald-300'
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Comment */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Öğretmen Yorumu</label>
              <textarea
                rows={3}
                value={rubricComment}
                onChange={(e) => setRubricComment(e.target.value)}
                placeholder="Öğrenciyi motive eden ve gelişimine yön veren kısa değerlendirme notunuzu yazın..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 leading-relaxed resize-y"
              />
            </div>

            {/* Badges */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700">Edebiyat Rozetleri</label>
              <div className="flex flex-wrap gap-2">
                {EDEBIYAT_BADGES.map((badge) => {
                  const selected = rubricBadges.includes(badge.id);
                  return (
                    <button
                      key={badge.id}
                      type="button"
                      onClick={() => toggleRubricBadge(badge.id)}
                      title={badge.shortDesc}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                        selected
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300'
                      }`}
                    >
                      <Award className="w-3.5 h-3.5" /> {badge.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Class Showcase Toggle */}
            <label className="flex items-center justify-between gap-3 rounded-2xl border border-teal-200 bg-teal-50/60 p-4 cursor-pointer">
              <div>
                <div className="text-xs font-extrabold text-teal-900 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-teal-600" /> Sınıf Sergisinde Yayınla
                </div>
                <div className="text-[11px] text-teal-700 mt-0.5">
                  Açık olduğunda bu çalışma tüm öğrencilerin görebileceği Sınıf Sergisi vitrininde paylaşılır.
                </div>
              </div>
              <input
                type="checkbox"
                checked={rubricShowcase}
                onChange={(e) => setRubricShowcase(e.target.checked)}
                className="w-5 h-5 rounded border-teal-300 text-teal-600 focus:ring-teal-500 shrink-0"
              />
            </label>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={savingReview}
                onClick={() => setActiveReviewItem(null)}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                İptal
              </button>
              <button
                type="button"
                disabled={savingReview}
                onClick={handleSaveRubricReview}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs disabled:opacity-50 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" /> Değerlendirmeyi Kaydet
              </button>
            </div>
          </div>
        </ModalBackdrop>
      )}

      <ConfirmModal
        isOpen={Boolean(deleteWorkTarget)}
        message={`"${deleteWorkTarget?.title || ''}" eserini antolojiden silmek istediğinize emin misiniz?`}
        confirmText="Evet, Sil"
        onConfirm={handleConfirmDeleteWork}
        onCancel={() => setDeleteWorkTarget(null)}
      />
    </div>
  );
};
