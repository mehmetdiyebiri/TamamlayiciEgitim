import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookMarked,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Lightbulb,
  RefreshCw,
  ScrollText,
  Search,
  Shuffle,
  Sparkles,
  Users,
  XCircle,
} from 'lucide-react';
import {
  HadisCategory,
  HadisItem,
  HadisStudentRecord,
} from '../../types/rahleExtras';
import {
  HADIS_CATEGORIES,
  HADIS_CATEGORY_META,
} from '../../data/rahleHadisData';
import { buildMergedHadiths, RahleContentSettings } from '../../utils/rahleContentSettingsService';
import {
  calculateHadisStats,
  createEmptyHadisRecord,
  findStudentRecordInMap,
  recordHadisPracticeSession,
  saveStudentHadisItemUpdate,
  subscribeSchoolHadisRecords,
  subscribeSingleStudentHadisRecord,
} from '../../utils/rahleExtrasService';

interface RahleHadisKosesiProps {
  schoolId: string;
  isStudent: boolean;
  studentId?: string;
  studentName: string;
  className: string;
  classes: Record<string, string[]>;
  selectedClass?: string | null;
  selectedStudent?: string | null;
  onSelectStudent?: (student: string) => void;
  showToast?: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  rahleContentSettings?: Partial<RahleContentSettings> | null;
}

type StudentSubTab = 'secki' | 'alistirma' | 'defterim';
type TeacherSubTab = 'takip' | 'secki';
type StatusFilter = 'all' | 'read' | 'memorized' | 'unread';
type PracticeMode = 'matching' | 'quiz';
type PracticeScope = 'all' | 'studied';

interface PracticeQuizQuestion {
  hadis: HadisItem;
  promptType: 'meaning_from_arabic' | 'narrator_from_meaning';
  options: { id: string; text: string }[];
  correctId: string;
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatTrDate(iso?: string): string {
  if (!iso) return 'Henüz yok';
  try {
    return new Date(iso).toLocaleDateString('tr-TR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return 'Henüz yok';
  }
}

export const RahleHadisKosesi: React.FC<RahleHadisKosesiProps> = ({
  schoolId,
  isStudent,
  studentId,
  studentName,
  className,
  classes,
  selectedClass,
  selectedStudent,
  onSelectStudent,
  showToast,
  rahleContentSettings,
}) => {
  const safeSchoolId = schoolId || 'default';
  const allHadiths = useMemo(
    () => buildMergedHadiths(rahleContentSettings?.hadis),
    [rahleContentSettings?.hadis]
  );

  // Data state
  const [studentRecord, setStudentRecord] = useState<HadisStudentRecord>(() =>
    createEmptyHadisRecord(studentName, className, studentId)
  );
  const [schoolRecords, setSchoolRecords] = useState<Record<string, HadisStudentRecord>>({});

  // Navigation & filters
  const [studentTab, setStudentTab] = useState<StudentSubTab>('secki');
  const [teacherTab, setTeacherTab] = useState<TeacherSubTab>('takip');
  const [categoryFilter, setCategoryFilter] = useState<HadisCategory | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Teacher table filters & inspection
  const [teacherSearch, setTeacherSearch] = useState('');
  const [teacherClassFilter, setTeacherClassFilter] = useState<string>(
    selectedClass && selectedClass !== 'Hafızlık Havuzu' ? selectedClass : 'ALL'
  );
  const [inspectedStudentName, setInspectedStudentName] = useState<string | null>(selectedStudent || null);

  // Reader state
  const [activeHadisId, setActiveHadisId] = useState<string | null>(null);
  const [arabicLarge, setArabicLarge] = useState(true);
  const [noteDraft, setNoteDraft] = useState('');
  const [saving, setSaving] = useState(false);

  // Practice state
  const [practiceMode, setPracticeMode] = useState<PracticeMode>('matching');
  const [practiceScope, setPracticeScope] = useState<PracticeScope>('all');

  // Matching game state
  const [matchSet, setMatchSet] = useState<HadisItem[]>([]);
  const [shuffledRight, setShuffledRight] = useState<HadisItem[]>([]);
  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [wrongPair, setWrongPair] = useState<{ left: string; right: string } | null>(null);
  const [matchMistakes, setMatchMistakes] = useState(0);
  const [matchFinished, setMatchFinished] = useState(false);

  // Quiz state
  const [quizQuestions, setQuizQuestions] = useState<PracticeQuizQuestion[]>([]);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizSelectedId, setQuizSelectedId] = useState<string | null>(null);
  const [quizCorrectIds, setQuizCorrectIds] = useState<string[]>([]);
  const [quizWrongCount, setQuizWrongCount] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);

  // Subscribe to Firestore
  useEffect(() => {
    if (isStudent) {
      return subscribeSingleStudentHadisRecord(
        safeSchoolId,
        studentName,
        className,
        studentId,
        (rec) => setStudentRecord(rec)
      );
    }
    return subscribeSchoolHadisRecords(safeSchoolId, (recs) => setSchoolRecords(recs));
  }, [isStudent, safeSchoolId, studentName, className, studentId]);

  useEffect(() => {
    if (!isStudent && selectedStudent) {
      setInspectedStudentName(selectedStudent);
    }
  }, [isStudent, selectedStudent]);

  const myStats = useMemo(
    () => calculateHadisStats(studentRecord, allHadiths.length),
    [studentRecord, allHadiths.length]
  );

  // Filtered Hadiths list
  const filteredHadiths = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    return allHadiths.filter((h) => {
      if (categoryFilter !== 'all' && h.category !== categoryFilter) return false;

      if (isStudent) {
        const prog = studentRecord.items?.[h.id];
        const isRead = Boolean(prog?.read || prog?.memorized);
        const isMem = Boolean(prog?.memorized);
        if (statusFilter === 'read' && !isRead) return false;
        if (statusFilter === 'memorized' && !isMem) return false;
        if (statusFilter === 'unread' && isRead) return false;
      }

      if (q) {
        const hay = `${h.number} ${h.title} ${h.narrator} ${h.source} ${h.turkish} ${h.studyNote} ${h.arabic}`.toLocaleLowerCase(
          'tr-TR'
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [categoryFilter, statusFilter, searchQuery, studentRecord, isStudent, allHadiths]);

  const activeHadis = useMemo(
    () => (activeHadisId ? allHadiths.find((h) => h.id === activeHadisId) || null : null),
    [activeHadisId, allHadiths]
  );

  const activeIndex = useMemo(
    () => (activeHadis ? filteredHadiths.findIndex((h) => h.id === activeHadis.id) : -1),
    [activeHadis, filteredHadiths]
  );

  useEffect(() => {
    if (!activeHadis) return;
    setNoteDraft(studentRecord.items?.[activeHadis.id]?.note || '');
  }, [activeHadis?.id]);

  // Category progress breakdown for student notebook
  const categoryBreakdown = useMemo(() => {
    return HADIS_CATEGORIES.map((cat) => {
      const list = allHadiths.filter((h) => h.category === cat);
      let read = 0;
      let memorized = 0;
      list.forEach((h) => {
        const p = studentRecord.items?.[h.id];
        if (p?.read || p?.memorized) read += 1;
        if (p?.memorized) memorized += 1;
      });
      return {
        category: cat,
        meta: HADIS_CATEGORY_META[cat],
        total: list.length,
        read,
        memorized,
        percent: list.length > 0 ? Math.round((read / list.length) * 100) : 0,
      };
    });
  }, [studentRecord, allHadiths]);

  // Student progress handlers
  const handleToggleItem = async (hadis: HadisItem, field: 'read' | 'memorized') => {
    if (!isStudent || saving) return;
    const prev = studentRecord.items?.[hadis.id];
    const nextVal = !prev?.[field];
    setSaving(true);
    try {
      const patch =
        field === 'memorized'
          ? { memorized: nextVal, read: nextVal ? true : Boolean(prev?.read) }
          : { read: nextVal, memorized: nextVal ? Boolean(prev?.memorized) : false };
      const updated = await saveStudentHadisItemUpdate(safeSchoolId, studentRecord, hadis.id, patch);
      setStudentRecord(updated);
      showToast?.(
        field === 'memorized'
          ? nextVal
            ? `${hadis.number}. Hadis ezberlendi olarak kaydedildi.`
            : 'Ezber işareti kaldırıldı.'
          : nextVal
          ? `${hadis.number}. Hadis okundu olarak işaretlendi.`
          : 'Okundu işareti kaldırıldı.',
        'success'
      );
    } catch (err) {
      console.error('[RahleHadis] Save error:', err);
      showToast?.('İlerleme kaydedilirken bir hata oluştu.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveNote = async (hadis: HadisItem) => {
    if (!isStudent || saving) return;
    setSaving(true);
    try {
      const updated = await saveStudentHadisItemUpdate(safeSchoolId, studentRecord, hadis.id, {
        read: true,
        note: noteDraft.trim(),
      });
      setStudentRecord(updated);
      showToast?.('Hadis notunuz kaydedildi.', 'success');
    } catch (err) {
      console.error('[RahleHadis] Save note error:', err);
      showToast?.('Not kaydedilirken bir hata oluştu.', 'error');
    } finally {
      setSaving(false);
    }
  };

  // =========================================================================
  // PRACTICE GENERATORS (MATCHING & QUIZ)
  // =========================================================================
  const getPracticePool = (scope: PracticeScope): HadisItem[] => {
    if (scope === 'studied') {
      const studied = allHadiths.filter((h) => {
        const p = studentRecord.items?.[h.id];
        return Boolean(p?.read || p?.memorized);
      });
      if (studied.length >= 5) return studied;
    }
    return allHadiths;
  };

  const startMatchingRound = (scope: PracticeScope = practiceScope) => {
    const pool = getPracticePool(scope);
    const chosen = shuffleArray(pool).slice(0, 5);
    setMatchSet(chosen);
    setShuffledRight(shuffleArray(chosen));
    setSelectedLeftId(null);
    setMatchedIds([]);
    setWrongPair(null);
    setMatchMistakes(0);
    setMatchFinished(false);
  };

  const startQuizRound = (scope: PracticeScope = practiceScope) => {
    const pool = getPracticePool(scope);
    const chosen = shuffleArray(pool).slice(0, 8);
    const questions: PracticeQuizQuestion[] = chosen.map((hadis, idx) => {
      const promptType: 'meaning_from_arabic' | 'narrator_from_meaning' =
        idx % 3 === 2 ? 'narrator_from_meaning' : 'meaning_from_arabic';

      if (promptType === 'meaning_from_arabic') {
        const distractors = shuffleArray(allHadiths.filter((h) => h.id !== hadis.id)).slice(0, 3);
        const options = shuffleArray([
          { id: hadis.id, text: hadis.shortKeyPhrase },
          ...distractors.map((d) => ({ id: d.id, text: d.shortKeyPhrase })),
        ]);
        return {
          hadis,
          promptType,
          options,
          correctId: hadis.id,
        };
      }

      // Narrator question with unique narrator names
      const distinctNarrators = Array.from(
        new Set(allHadiths.map((h) => h.narrator).filter((n) => n !== hadis.narrator))
      );
      const wrongNarrators = shuffleArray(distinctNarrators).slice(0, 3);
      const options = shuffleArray([
        { id: hadis.narrator, text: hadis.narrator },
        ...wrongNarrators.map((n) => ({ id: n, text: n })),
      ]);
      return {
        hadis,
        promptType,
        options,
        correctId: hadis.narrator,
      };
    });

    setQuizQuestions(questions);
    setQuizIndex(0);
    setQuizSelectedId(null);
    setQuizCorrectIds([]);
    setQuizWrongCount(0);
    setQuizFinished(false);
  };

  useEffect(() => {
    if (isStudent && studentTab === 'alistirma') {
      if (practiceMode === 'matching' && matchSet.length === 0) {
        startMatchingRound(practiceScope);
      }
      if (practiceMode === 'quiz' && quizQuestions.length === 0) {
        startQuizRound(practiceScope);
      }
    }
  }, [isStudent, studentTab, practiceMode]);

  const handleSelectMatchRight = async (rightId: string) => {
    if (!selectedLeftId || matchedIds.includes(rightId) || matchFinished) return;

    if (selectedLeftId === rightId) {
      const nextMatched = [...matchedIds, rightId];
      setMatchedIds(nextMatched);
      setSelectedLeftId(null);
      setWrongPair(null);

      if (nextMatched.length === matchSet.length) {
        setMatchFinished(true);
        const totalAttempts = matchSet.length + matchMistakes;
        try {
          const updated = await recordHadisPracticeSession(
            safeSchoolId,
            studentRecord,
            matchSet.length,
            totalAttempts,
            nextMatched
          );
          setStudentRecord(updated);
          showToast?.('Eşleştirme alıştırması tamamlandı ve ilerlemeniz kaydedildi!', 'success');
        } catch (err) {
          console.error('[RahleHadis] Matching save error:', err);
        }
      }
    } else {
      setMatchMistakes((m) => m + 1);
      setWrongPair({ left: selectedLeftId, right: rightId });
      setTimeout(() => setWrongPair(null), 650);
    }
  };

  const handleAnswerQuizOption = (optionId: string) => {
    if (quizSelectedId !== null || quizFinished) return;
    const currentQ = quizQuestions[quizIndex];
    if (!currentQ) return;
    setQuizSelectedId(optionId);
    if (optionId === currentQ.correctId) {
      setQuizCorrectIds((prev) => [...prev, currentQ.hadis.id]);
    } else {
      setQuizWrongCount((w) => w + 1);
    }
  };

  const handleNextQuizQuestion = async () => {
    if (quizIndex < quizQuestions.length - 1) {
      setQuizIndex((i) => i + 1);
      setQuizSelectedId(null);
      return;
    }
    setQuizFinished(true);
    try {
      const updated = await recordHadisPracticeSession(
        safeSchoolId,
        studentRecord,
        quizCorrectIds.length,
        quizQuestions.length,
        quizCorrectIds
      );
      setStudentRecord(updated);
      showToast?.('Pekiştirme testi tamamlandı ve sonuç kaydedildi!', 'success');
    } catch (err) {
      console.error('[RahleHadis] Quiz save error:', err);
    }
  };

  // =========================================================================
  // TEACHER ROSTER & SUMMARY DATA
  // =========================================================================
  const teacherStudentsList = useMemo(() => {
    if (isStudent) return [];
    const seen = new Set<string>();
    const list: {
      name: string;
      className: string;
      record: HadisStudentRecord | null;
      stats: ReturnType<typeof calculateHadisStats>;
    }[] = [];

    const orderedClasses = [
      ...Object.entries(classes || {}).filter(([c]) => c !== 'Hafızlık Havuzu'),
      ...Object.entries(classes || {}).filter(([c]) => c === 'Hafızlık Havuzu'),
    ];

    orderedClasses.forEach(([cls, stus]) => {
      (stus || []).forEach((stu) => {
        if (!stu || seen.has(stu)) return;
        seen.add(stu);
        const rec = findStudentRecordInMap(schoolRecords, stu);
        list.push({
          name: stu,
          className: cls,
          record: rec,
          stats: calculateHadisStats(rec, allHadiths.length),
        });
      });
    });

    // Also include any student in Firestore who might not be in current roster map
    Object.values(schoolRecords).forEach((rec) => {
      if (rec?.studentName && !seen.has(rec.studentName)) {
        seen.add(rec.studentName);
        list.push({
          name: rec.studentName,
          className: rec.className || 'Hafızlık Havuzu',
          record: rec,
          stats: calculateHadisStats(rec, allHadiths.length),
        });
      }
    });

    return list.sort((a, b) => {
      if (b.stats.memorizedCount !== a.stats.memorizedCount) {
        return b.stats.memorizedCount - a.stats.memorizedCount;
      }
      if (b.stats.readCount !== a.stats.readCount) {
        return b.stats.readCount - a.stats.readCount;
      }
      return a.name.localeCompare(b.name, 'tr-TR');
    });
  }, [isStudent, classes, schoolRecords, allHadiths.length]);

  const filteredTeacherStudents = useMemo(() => {
    const q = teacherSearch.trim().toLocaleLowerCase('tr-TR');
    return teacherStudentsList.filter((item) => {
      if (teacherClassFilter !== 'ALL') {
        const inCls =
          item.className === teacherClassFilter ||
          (classes?.[teacherClassFilter] || []).includes(item.name);
        if (!inCls) return false;
      }
      if (q && !item.name.toLocaleLowerCase('tr-TR').includes(q)) return false;
      return true;
    });
  }, [teacherStudentsList, teacherClassFilter, teacherSearch, classes]);

  const teacherOverviewKpis = useMemo(() => {
    const totalStudents = filteredTeacherStudents.length;
    const activeStudents = filteredTeacherStudents.filter((s) => s.stats.readCount > 0).length;
    const totalReadSum = filteredTeacherStudents.reduce((acc, s) => acc + s.stats.readCount, 0);
    const totalMemSum = filteredTeacherStudents.reduce((acc, s) => acc + s.stats.memorizedCount, 0);
    const avgRead = totalStudents > 0 ? Math.round((totalReadSum / totalStudents) * 10) / 10 : 0;
    const avgMem = totalStudents > 0 ? Math.round((totalMemSum / totalStudents) * 10) / 10 : 0;
    const completedAllCount = filteredTeacherStudents.filter((s) => s.stats.memorizedCount >= 60).length;
    return { totalStudents, activeStudents, avgRead, avgMem, completedAllCount };
  }, [filteredTeacherStudents]);

  const inspectedStudentData = useMemo(() => {
    if (!inspectedStudentName) return null;
    return teacherStudentsList.find((s) => s.name === inspectedStudentName) || null;
  }, [inspectedStudentName, teacherStudentsList]);

  // =========================================================================
  // RENDER: SINGLE HADITH READER SHEET (Student & Teacher Browse)
  // =========================================================================
  const renderHadisReader = (hadis: HadisItem) => {
    const prog = isStudent ? studentRecord.items?.[hadis.id] : undefined;
    const catMeta = HADIS_CATEGORY_META[hadis.category];
    const prevHadis = activeIndex > 0 ? filteredHadiths[activeIndex - 1] : null;
    const nextHadis =
      activeIndex >= 0 && activeIndex < filteredHadiths.length - 1
        ? filteredHadiths[activeIndex + 1]
        : null;

    return (
      <div className="space-y-5 animate-in fade-in duration-200">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-gray-200 px-4 py-3 shadow-2xs">
          <button
            type="button"
            onClick={() => setActiveHadisId(null)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> 60 Hadis Seçkisine Dön
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setArabicLarge((v) => !v)}
              className="px-3 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
            >
              Arapça Boyut: {arabicLarge ? 'Büyük' : 'Normal'}
            </button>
            <button
              type="button"
              disabled={!prevHadis}
              onClick={() => prevHadis && setActiveHadisId(prevHadis.id)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" /> Önceki
            </button>
            <button
              type="button"
              disabled={!nextHadis}
              onClick={() => nextHadis && setActiveHadisId(nextHadis.id)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
            >
              Sonraki <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Hadith Card */}
        <div className="bg-white rounded-3xl border border-gray-200 shadow-xs overflow-hidden">
          <div className="p-6 sm:p-8 space-y-6">
            {/* Badges & Title */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3 py-1 rounded-lg bg-amber-600 text-white text-xs font-black tabular-nums">
                  {hadis.number}. Hadîs-i Şerîf
                </span>
                <span className={`px-2.5 py-1 rounded-lg border text-xs font-bold ${catMeta.badgeClass}`}>
                  {catMeta.label}
                </span>
                {prog?.memorized && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                    <Award className="w-3.5 h-3.5" /> Ezberlendi
                  </span>
                )}
                {!prog?.memorized && prog?.read && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Okundu
                  </span>
                )}
              </div>

              <h2 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
                {hadis.title}
              </h2>

              {/* Hadis Seneti (Ravi & Kaynak) */}
              <div className="rounded-2xl bg-gray-50 border border-gray-200/80 px-4 py-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-gray-400 uppercase tracking-wider text-[10px]">Ravi:</span>
                  <span className="font-bold text-gray-900">{hadis.narrator}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-gray-400 uppercase tracking-wider text-[10px]">Kaynak (Senet):</span>
                  <span className="font-semibold text-amber-800">{hadis.source}</span>
                </div>
              </div>
            </div>

            {/* Arabic Text Surface (Warm Amber/Gold Parchment Feel) */}
            <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-6 sm:p-8 text-right">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700/80 mb-3 text-left">
                Hadîs-i Şerîfin Arapça Metni
              </div>
              <p
                dir="rtl"
                lang="ar"
                className={`font-arabic text-gray-900 font-bold leading-[2.25] tracking-normal ${
                  arabicLarge ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'
                }`}
              >
                {hadis.arabic}
              </p>
            </div>

            {/* Turkish Meaning */}
            <div className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                Türkçe Anlamı
              </div>
              <p className="text-base sm:text-lg font-semibold text-gray-800 leading-relaxed">
                “{hadis.turkish}”
              </p>
            </div>

            {/* Study / Life Application Note */}
            <div className="rounded-2xl border border-amber-200/70 bg-amber-50/30 p-5 flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <Lightbulb className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <div className="text-xs font-black uppercase tracking-wider text-amber-900">
                  Öğrenme ve Hayata Aktarma Notu
                </div>
                <p className="text-sm text-gray-700 font-medium leading-relaxed">
                  {hadis.studyNote}
                </p>
              </div>
            </div>

            {/* Student Engagement Actions */}
            {isStudent && (
              <div className="pt-2 border-t border-gray-100 space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleToggleItem(hadis, 'read')}
                    className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      prog?.read || prog?.memorized
                        ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                        : 'bg-white text-gray-700 border-gray-200 hover:border-amber-400 hover:text-amber-800'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {prog?.read || prog?.memorized ? 'Okudum ✓' : 'Okudum Olarak İşaretle'}
                  </button>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleToggleItem(hadis, 'memorized')}
                    className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      prog?.memorized
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                        : 'bg-white text-gray-700 border-gray-200 hover:border-emerald-400 hover:text-emerald-700'
                    }`}
                  >
                    <BookMarked className="w-4 h-4" />
                    {prog?.memorized ? 'Ezberledim ✓' : 'Ezberledim Olarak İşaretle'}
                  </button>
                </div>

                {/* Personal reflection note */}
                <div className="rounded-2xl bg-gray-50 border border-gray-200 p-4 space-y-2.5">
                  <label className="block text-xs font-bold text-gray-700">
                    Kendi Hadis Notum / Hatırlatma Cümlem (İsteğe Bağlı)
                  </label>
                  <textarea
                    rows={2}
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder="Bu hadisten çıkardığım ders veya ezber ipucum..."
                    className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-800 outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleSaveNote(hadis)}
                      className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {saving ? 'Kaydediliyor...' : 'Notumu Kaydet'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  // =========================================================================
  // RENDER: 60 HADITH SELECTION GRID (Shared by Student & Teacher Browse)
  // =========================================================================
  const renderAnthologyGrid = () => {
    if (activeHadis) return renderHadisReader(activeHadis);

    return (
      <div className="space-y-4">
        {/* Filters Bar */}
        <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-2xs space-y-3">
          <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Hadis numarası, başlık, ravi, kaynak veya anlam ara..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-800 outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
              />
            </div>

            {isStudent && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {(
                  [
                    { id: 'all', label: 'Tümü (60)' },
                    { id: 'memorized', label: `Ezber (${myStats.memorizedCount})` },
                    { id: 'read', label: `Okunan (${myStats.readCount})` },
                    { id: 'unread', label: `Kalan (${60 - myStats.readCount})` },
                  ] as { id: StatusFilter; label: string }[]
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStatusFilter(st.id)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer tabular-nums ${
                      statusFilter === st.id
                        ? 'bg-amber-600 text-white shadow-2xs'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Category Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                categoryFilter === 'all'
                  ? 'bg-amber-100 text-amber-900 border border-amber-300'
                  : 'bg-gray-50 text-gray-600 border border-gray-200 hover:bg-gray-100'
              }`}
            >
              Tüm Temalar
            </button>
            {HADIS_CATEGORIES.map((cat) => {
              const meta = HADIS_CATEGORY_META[cat];
              const isActive = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all border cursor-pointer ${
                    isActive
                      ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                      : 'bg-white text-gray-600 border-gray-200 hover:border-amber-300 hover:text-amber-800'
                  }`}
                >
                  {meta.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 60 Hadith Cards Grid */}
        {filteredHadiths.length === 0 ? (
          <div className="bg-white rounded-3xl border border-gray-200 p-12 text-center space-y-2">
            <ScrollText className="w-10 h-10 text-amber-300 mx-auto" />
            <div className="font-bold text-gray-700 text-sm">
              Seçili filtrelere uygun hadis bulunamadı.
            </div>
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('all');
                setStatusFilter('all');
                setSearchQuery('');
              }}
              className="mt-2 px-4 py-2 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold hover:bg-amber-100 cursor-pointer"
            >
              Filtreleri Temizle
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredHadiths.map((h) => {
              const prog = isStudent ? studentRecord.items?.[h.id] : undefined;
              const isRead = Boolean(prog?.read || prog?.memorized);
              const isMem = Boolean(prog?.memorized);
              const catMeta = HADIS_CATEGORY_META[h.category];

              return (
                <div
                  key={h.id}
                  onClick={() => setActiveHadisId(h.id)}
                  className={`bg-white rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-all cursor-pointer group hover:shadow-md hover:-translate-y-0.5 ${
                    isMem
                      ? 'border-emerald-200 hover:border-emerald-400'
                      : isRead
                      ? 'border-amber-200 hover:border-amber-400'
                      : 'border-gray-200 hover:border-amber-400'
                  }`}
                >
                  <div className="space-y-3">
                    {/* Card top row */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-7 h-7 rounded-lg bg-amber-600 text-white text-xs font-black flex items-center justify-center shrink-0 tabular-nums">
                          {h.number}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold truncate ${catMeta.badgeClass}`}>
                          {catMeta.shortLabel}
                        </span>
                      </div>

                      {isStudent && (
                        <div className="flex items-center gap-1 shrink-0">
                          {isMem ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                              <BookMarked className="w-3 h-3" /> Ezber
                            </span>
                          ) : isRead ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
                              <CheckCircle2 className="w-3 h-3" /> Okundu
                            </span>
                          ) : null}
                        </div>
                      )}
                    </div>

                    {/* Title & Senet */}
                    <div>
                      <h3 className="font-extrabold text-sm text-gray-900 group-hover:text-amber-700 transition-colors">
                        {h.title}
                      </h3>
                      <p className="text-[11px] font-semibold text-gray-500 mt-0.5 truncate">
                        {h.narrator} • <span className="text-amber-800">{h.source}</span>
                      </p>
                    </div>

                    {/* Vocalized Arabic Preview */}
                    <div className="rounded-xl bg-amber-50/50 border border-amber-100 px-3.5 py-2.5 text-right">
                      <p
                        dir="rtl"
                        lang="ar"
                        className="font-arabic text-lg font-bold text-gray-900 leading-loose line-clamp-2"
                      >
                        {h.arabic}
                      </p>
                    </div>

                    {/* Turkish Meaning */}
                    <p className="text-xs text-gray-700 font-medium leading-relaxed line-clamp-3">
                      “{h.turkish}”
                    </p>

                    {/* Compact Learning Note */}
                    <div className="flex items-start gap-1.5 text-[11px] text-amber-900/90 bg-amber-50/30 rounded-lg px-2.5 py-1.5 border border-amber-100/70">
                      <Lightbulb className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                      <span className="line-clamp-2">{h.studyNote}</span>
                    </div>
                  </div>

                  {/* Quick Footer Actions */}
                  <div
                    className="pt-3 border-t border-gray-100 flex items-center justify-between gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {isStudent ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleToggleItem(h, 'read')}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                            isRead
                              ? 'bg-amber-600 text-white border-amber-600'
                              : 'bg-white text-gray-600 border-gray-200 hover:border-amber-400 hover:text-amber-800'
                          }`}
                        >
                          Okudum
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleToggleItem(h, 'memorized')}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                            isMem
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-white text-gray-600 border-gray-200 hover:border-emerald-400 hover:text-emerald-700'
                          }`}
                        >
                          Ezberledim
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] font-semibold text-gray-400">İncele</span>
                    )}

                    <button
                      type="button"
                      onClick={() => setActiveHadisId(h.id)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 hover:text-amber-800 cursor-pointer"
                    >
                      Detay <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  // =========================================================================
  // RENDER: STUDENT PRACTICE TAB (Matching & Mini Quiz)
  // =========================================================================
  const renderStudentPractice = () => {
    const studiedCount = myStats.readCount;
    const currentQuizQ = quizQuestions[quizIndex];

    return (
      <div className="space-y-5">
        {/* Practice Mode Switcher */}
        <div className="bg-white rounded-2xl border border-gray-200 p-4 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPracticeMode('matching');
                if (matchSet.length === 0) startMatchingRound(practiceScope);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                practiceMode === 'matching'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              <Shuffle className="w-4 h-4" /> Hadis – Anlam Eşleştirme (5 Çift)
            </button>
            <button
              type="button"
              onClick={() => {
                setPracticeMode('quiz');
                if (quizQuestions.length === 0) startQuizRound(practiceScope);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                practiceMode === 'quiz'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              <Sparkles className="w-4 h-4" /> Hızlı Pekiştirme Testi (8 Soru)
            </button>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={practiceScope}
              onChange={(e) => {
                const nextScope = e.target.value as PracticeScope;
                setPracticeScope(nextScope);
                if (practiceMode === 'matching') startMatchingRound(nextScope);
                else startQuizRound(nextScope);
              }}
              className="px-3 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 bg-white outline-none focus:border-amber-500"
            >
              <option value="all">Havuz: Tüm 60 Hadis</option>
              <option value="studied" disabled={studiedCount < 5}>
                Havuz: Okuduklarım / Ezberlediklerim ({studiedCount})
              </option>
            </select>
            <button
              type="button"
              onClick={() =>
                practiceMode === 'matching'
                  ? startMatchingRound(practiceScope)
                  : startQuizRound(practiceScope)
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Yeni Set
            </button>
          </div>
        </div>

        {/* Mode 1: Matching */}
        {practiceMode === 'matching' && (
          <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-xs space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-black text-gray-900">
                  Arapça Hadis – Türkçe Anlam Eşleştirme
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Sol sütundan bir Hadîs-i Şerîf seçin, ardından sağ sütundan doğru anlam özünü tıklayın.
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs font-bold tabular-nums">
                <span className="px-3 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Eşleşen: {matchedIds.length}/{matchSet.length}
                </span>
                <span className="px-3 py-1 rounded-lg bg-gray-100 text-gray-700">
                  Hata: {matchMistakes}
                </span>
              </div>
            </div>

            {matchFinished ? (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-6 text-center space-y-3">
                <Award className="w-10 h-10 text-emerald-600 mx-auto" />
                <h4 className="text-lg font-black text-emerald-900">
                  Tebrikler! 5 Hadisi Başarıyla Eşleştirdin
                </h4>
                <p className="text-xs text-emerald-800 font-medium">
                  Toplam hata: <strong className="tabular-nums">{matchMistakes}</strong> • Pekiştirme istatistiklerin güncellendi.
                </p>
                <button
                  type="button"
                  onClick={() => startMatchingRound(practiceScope)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" /> Yeni 5 Hadis ile Devam Et
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Left Column: Arabic Hadith */}
                <div className="space-y-2.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                    1. Hadîs-i Şerîf (Arapça Metin)
                  </div>
                  {matchSet.map((h) => {
                    const isMatched = matchedIds.includes(h.id);
                    const isSelected = selectedLeftId === h.id;
                    const isWrong = wrongPair?.left === h.id;
                    return (
                      <button
                        key={h.id}
                        type="button"
                        disabled={isMatched}
                        onClick={() => setSelectedLeftId(h.id)}
                        className={`w-full text-right p-4 rounded-2xl border transition-all cursor-pointer ${
                          isMatched
                            ? 'bg-emerald-50/70 border-emerald-200 opacity-60 cursor-default'
                            : isWrong
                            ? 'bg-red-50 border-red-400'
                            : isSelected
                            ? 'bg-amber-50 border-amber-500 ring-2 ring-amber-500/20'
                            : 'bg-white border-gray-200 hover:border-amber-300'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[10px] font-bold text-gray-400 tabular-nums">
                            Hadis #{h.number} • {h.narrator}
                          </span>
                          {isMatched && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                        </div>
                        <p dir="rtl" lang="ar" className="font-arabic text-lg font-bold text-gray-900 leading-relaxed">
                          {h.arabic}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Right Column: Short Meaning */}
                <div className="space-y-2.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                    2. Türkçe Anlam Özü
                  </div>
                  {shuffledRight.map((h) => {
                    const isMatched = matchedIds.includes(h.id);
                    const isWrong = wrongPair?.right === h.id;
                    return (
                      <button
                        key={h.id}
                        type="button"
                        disabled={isMatched || !selectedLeftId}
                        onClick={() => handleSelectMatchRight(h.id)}
                        className={`w-full text-left p-4 rounded-2xl border transition-all ${
                          isMatched
                            ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900 opacity-60 cursor-default'
                            : isWrong
                            ? 'bg-red-50 border-red-400 text-red-800'
                            : selectedLeftId
                            ? 'bg-white border-gray-200 hover:border-amber-500 hover:bg-amber-50/40 cursor-pointer'
                            : 'bg-gray-50 border-gray-200 text-gray-500 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-gray-900">{h.shortKeyPhrase}</span>
                          {isMatched && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                        </div>
                        <p className="text-[11px] text-gray-500 mt-1 line-clamp-2">{h.title}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Mode 2: Quick 8-Question Quiz */}
        {practiceMode === 'quiz' && (
          <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-xs space-y-5">
            {quizFinished ? (
              <div className="text-center py-6 space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
                  <Award className="w-9 h-9" />
                </div>
                <div>
                  <h3 className="text-xl font-black text-gray-900">Hadis Pekiştirme Testi Tamamlandı</h3>
                  <p className="text-sm text-gray-500 mt-1 tabular-nums">
                    Doğru: <strong className="text-emerald-700">{quizCorrectIds.length}</strong> • Yanlış:{' '}
                    <strong className="text-red-600">{quizWrongCount}</strong> • Başarı:{' '}
                    <strong className="text-amber-700">
                      %{quizQuestions.length > 0 ? Math.round((quizCorrectIds.length / quizQuestions.length) * 100) : 0}
                    </strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => startQuizRound(practiceScope)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" /> Yeni Pekiştirme Testi Başlat
                </button>
              </div>
            ) : currentQuizQ ? (
              <div className="space-y-5">
                <div className="flex items-center justify-between text-xs font-bold text-gray-500 tabular-nums">
                  <span>
                    Soru {quizIndex + 1} / {quizQuestions.length}
                  </span>
                  <span className="text-emerald-700">Doğru: {quizCorrectIds.length}</span>
                </div>

                <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-600 rounded-full transition-all"
                    style={{ width: `${((quizIndex + 1) / quizQuestions.length) * 100}%` }}
                  />
                </div>

                {currentQuizQ.promptType === 'meaning_from_arabic' ? (
                  <div className="space-y-3">
                    <div className="text-xs font-bold text-amber-800 uppercase tracking-wider">
                      Aşağıdaki Hadîs-i Şerîfin anlamı hangisidir?
                    </div>
                    <div className="rounded-2xl bg-amber-50/60 border border-amber-200 p-5 text-right">
                      <p dir="rtl" lang="ar" className="font-arabic text-2xl font-bold text-gray-900 leading-loose">
                        {currentQuizQ.hadis.arabic}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="text-xs font-bold text-amber-800 uppercase tracking-wider">
                      Aşağıdaki Hadîs-i Şerîfin ravisi (nakleden sahabe) kimdir?
                    </div>
                    <div className="rounded-2xl bg-amber-50/60 border border-amber-200 p-5 space-y-2">
                      <p className="text-base font-bold text-gray-900 leading-relaxed">
                        “{currentQuizQ.hadis.turkish}”
                      </p>
                      <div className="text-xs font-semibold text-amber-800">
                        Kaynak: {currentQuizQ.hadis.source}
                      </div>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {currentQuizQ.options.map((opt, idx) => {
                    const isPicked = quizSelectedId === opt.id;
                    const isCorrect = opt.id === currentQuizQ.correctId;
                    let cls = 'bg-white border-gray-200 hover:border-amber-400 text-gray-800';
                    if (quizSelectedId !== null) {
                      if (isCorrect) cls = 'bg-emerald-50 border-emerald-500 text-emerald-900';
                      else if (isPicked) cls = 'bg-red-50 border-red-400 text-red-800';
                      else cls = 'bg-gray-50 border-gray-200 text-gray-400';
                    }

                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={quizSelectedId !== null}
                        onClick={() => handleAnswerQuizOption(opt.id)}
                        className={`p-4 rounded-2xl border text-left transition-all flex items-start gap-3 ${
                          quizSelectedId === null ? 'cursor-pointer' : 'cursor-default'
                        } ${cls}`}
                      >
                        <span className="w-6 h-6 rounded-lg bg-gray-100 text-gray-700 text-xs font-black flex items-center justify-center shrink-0">
                          {['A', 'B', 'C', 'D'][idx]}
                        </span>
                        <span className="text-sm font-bold leading-snug flex-1">{opt.text}</span>
                        {quizSelectedId !== null && isCorrect && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        )}
                        {quizSelectedId !== null && isPicked && !isCorrect && (
                          <XCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {quizSelectedId !== null && (
                  <div className="rounded-2xl bg-gray-50 border border-gray-200 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="text-xs text-gray-700 leading-relaxed">
                      <strong className="text-gray-900">
                        {currentQuizQ.hadis.number}. Hadis — {currentQuizQ.hadis.title}:
                      </strong>{' '}
                      {currentQuizQ.hadis.turkish} ({currentQuizQ.hadis.narrator} / {currentQuizQ.hadis.source})
                    </div>
                    <button
                      type="button"
                      onClick={handleNextQuizQuestion}
                      className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold whitespace-nowrap cursor-pointer shrink-0"
                    >
                      {quizIndex < quizQuestions.length - 1 ? 'Sonraki Soru →' : 'Sonucu Gör'}
                    </button>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        )}
      </div>
    );
  };

  // =========================================================================
  // RENDER: STUDENT NOTEBOOK (Hadis Defterim)
  // =========================================================================
  const renderStudentNotebook = () => {
    const studiedList = allHadiths.filter((h) => {
      const p = studentRecord.items?.[h.id];
      return Boolean(p?.read || p?.memorized || p?.note?.trim());
    });

    return (
      <div className="space-y-5">
        {/* Theme-by-theme progress */}
        <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-black text-gray-900">Tema Bazlı 60 Hadis İlerlemem</h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Her temada 10 Hadîs-i Şerîf yer alır. Ezberledikçe ilerleme çubuğun dolar.
              </p>
            </div>
            <span className="text-sm font-black text-amber-700 tabular-nums">
              %{myStats.readPercent} Okuma • %{myStats.memorizedPercent} Ezber
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {categoryBreakdown.map((item) => (
              <div key={item.category} className="p-4 rounded-2xl border border-gray-200 bg-gray-50/50 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-gray-900">{item.meta.label}</span>
                  <span className="text-amber-800 tabular-nums">
                    {item.read}/{item.total} Okuma • {item.memorized} Ezber
                  </span>
                </div>
                <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${item.meta.barClass}`}
                    style={{ width: `${item.percent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Studied & Noted Hadiths */}
        <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-xs space-y-4">
          <h3 className="text-base font-black text-gray-900">
            Çalıştığım ve Not Aldığım Hadisler ({studiedList.length})
          </h3>
          {studiedList.length === 0 ? (
            <p className="text-sm text-gray-500 py-6 text-center">
              Henüz okundu veya ezberlendi olarak işaretlediğin bir hadis yok. 60 Hadis Seçkisi sekmesinden ilk hadisini açarak başlayabilirsin.
            </p>
          ) : (
            <div className="space-y-2.5">
              {studiedList.map((h) => {
                const p = studentRecord.items?.[h.id];
                return (
                  <div
                    key={h.id}
                    onClick={() => {
                      setActiveHadisId(h.id);
                      setStudentTab('secki');
                    }}
                    className="p-4 rounded-2xl border border-gray-200 hover:border-amber-400 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-amber-600 text-white text-[11px] font-black tabular-nums">
                          #{h.number}
                        </span>
                        <span className="font-bold text-sm text-gray-900">{h.title}</span>
                        {p?.memorized && (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                            Ezberledim
                          </span>
                        )}
                        {!p?.memorized && p?.read && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
                            Okudum
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-500">
                        {h.narrator} • {h.source}
                      </p>
                      {p?.note?.trim() && (
                        <p className="text-xs text-amber-900 bg-amber-50/60 border border-amber-100 rounded-lg px-3 py-1.5 mt-1">
                          Notum: {p.note}
                        </p>
                      )}
                    </div>
                    <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  };

  // =========================================================================
  // RENDER: TEACHER TRACKING VIEW
  // =========================================================================
  const renderTeacherTracking = () => {
    const rahleClassNames = Object.keys(classes || {}).filter((c) => c !== 'Hafızlık Havuzu');

    return (
      <div className="space-y-5">
        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-2xs">
            <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
              Aktif Öğrenci
            </div>
            <div className="text-2xl font-black text-gray-900 mt-1 tabular-nums">
              {teacherOverviewKpis.activeStudents}
              <span className="text-sm font-semibold text-gray-400">/{teacherOverviewKpis.totalStudents}</span>
            </div>
            <p className="text-[11px] text-gray-500 mt-0.5">En az 1 hadis okuyan</p>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-2xs">
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
              Ortalama Okunan Hadis
            </div>
            <div className="text-2xl font-black text-amber-700 mt-1 tabular-nums">
              {teacherOverviewKpis.avgRead}
              <span className="text-sm font-semibold text-gray-400">/60</span>
            </div>
            <p className="text-[11px] text-gray-500 mt-0.5">Öğrenci başına ortalama</p>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-2xs">
            <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              Ortalama Ezberlenen
            </div>
            <div className="text-2xl font-black text-emerald-700 mt-1 tabular-nums">
              {teacherOverviewKpis.avgMem}
              <span className="text-sm font-semibold text-gray-400">/60</span>
            </div>
            <p className="text-[11px] text-gray-500 mt-0.5">Ezber işareti ortalaması</p>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-2xs">
            <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
              60 Hadisi Tamamlayan
            </div>
            <div className="text-2xl font-black text-gray-900 mt-1 tabular-nums">
              {teacherOverviewKpis.completedAllCount}
            </div>
            <p className="text-[11px] text-gray-500 mt-0.5">Tüm seriyi ezberleyen</p>
          </div>
        </div>

        {/* Selected / Inspected Student Detail Card */}
        {inspectedStudentData && (
          <div className="bg-amber-50/40 rounded-3xl border border-amber-200 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                  Seçili Öğrenci Hadis Özeti
                </div>
                <h3 className="text-lg font-black text-gray-900 mt-0.5">
                  {inspectedStudentData.name}{' '}
                  <span className="text-xs font-bold text-amber-800 px-2 py-0.5 rounded-md bg-amber-100 ml-1">
                    {inspectedStudentData.className.replace('_', '')}
                  </span>
                </h3>
              </div>
              <div className="flex items-center gap-3 text-xs font-bold tabular-nums">
                <span className="px-3 py-1.5 rounded-xl bg-white border border-amber-200 text-amber-900">
                  Okunan: {inspectedStudentData.stats.readCount}/60 (%{inspectedStudentData.stats.readPercent})
                </span>
                <span className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white">
                  Ezber: {inspectedStudentData.stats.memorizedCount}/60 (%{inspectedStudentData.stats.memorizedPercent})
                </span>
                <button
                  type="button"
                  onClick={() => setInspectedStudentName(null)}
                  className="px-2.5 py-1.5 rounded-xl bg-white border border-gray-200 text-gray-500 hover:text-gray-800 cursor-pointer"
                >
                  Kapat
                </button>
              </div>
            </div>

            {/* 60-hadith visual completion matrix */}
            <div className="grid grid-cols-10 sm:grid-cols-15 md:grid-cols-20 gap-1.5">
              {allHadiths.map((h) => {
                const p = inspectedStudentData.record?.items?.[h.id];
                const isMem = Boolean(p?.memorized);
                const isRead = Boolean(p?.read || p?.memorized);
                return (
                  <div
                    key={h.id}
                    title={`${h.number}. ${h.title} — ${isMem ? 'Ezberlendi' : isRead ? 'Okundu' : 'Henüz okunmadı'}`}
                    className={`h-7 rounded-lg text-[11px] font-black flex items-center justify-center tabular-nums border ${
                      isMem
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : isRead
                        ? 'bg-amber-200 text-amber-950 border-amber-300'
                        : 'bg-white text-gray-400 border-gray-200'
                    }`}
                  >
                    {h.number}
                  </div>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-4 text-[11px] font-semibold text-gray-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-emerald-600 inline-block" /> Ezberlendi
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-amber-200 border border-amber-300 inline-block" /> Okundu
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-white border border-gray-200 inline-block" /> Başlanmadı
              </span>
            </div>
          </div>
        )}

        {/* Filter & Student Summary Table */}
        <div className="bg-white rounded-3xl border border-gray-200 shadow-xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-gray-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={teacherSearch}
                onChange={(e) => setTeacherSearch(e.target.value)}
                placeholder="Öğrenci adı ile filtrele..."
                className="w-full pl-10 pr-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-800 outline-none focus:border-amber-500"
              />
            </div>

            <div className="flex items-center gap-2 overflow-x-auto">
              <button
                type="button"
                onClick={() => setTeacherClassFilter('ALL')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
                  teacherClassFilter === 'ALL'
                    ? 'bg-amber-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Tümü ({teacherStudentsList.length})
              </button>
              {rahleClassNames.map((cls) => (
                <button
                  key={cls}
                  type="button"
                  onClick={() => setTeacherClassFilter(cls)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
                    teacherClassFilter === cls
                      ? 'bg-amber-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {cls.replace('_', '')}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-[11px] font-bold uppercase tracking-wider text-gray-500">
                  <th className="py-3 px-4">Öğrenci</th>
                  <th className="py-3 px-4">Sınıf</th>
                  <th className="py-3 px-4">Okunan Hadis</th>
                  <th className="py-3 px-4">Ezberlenen</th>
                  <th className="py-3 px-4">60 Hadis İlerlemesi</th>
                  <th className="py-3 px-4">Pekiştirme</th>
                  <th className="py-3 px-4">Son Güncelleme</th>
                  <th className="py-3 px-4 text-right">Detay</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {filteredTeacherStudents.map((row) => (
                  <tr
                    key={row.name}
                    className={`hover:bg-amber-50/40 transition-colors ${
                      inspectedStudentName === row.name ? 'bg-amber-50/60' : ''
                    }`}
                  >
                    <td className="py-3.5 px-4 font-bold text-gray-900">{row.name}</td>
                    <td className="py-3.5 px-4">
                      <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                        {row.className.replace('_', '')}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-black text-amber-800 tabular-nums">
                      {row.stats.readCount} / 60
                    </td>
                    <td className="py-3.5 px-4 font-black text-emerald-700 tabular-nums">
                      {row.stats.memorizedCount} / 60
                    </td>
                    <td className="py-3.5 px-4 min-w-[160px]">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-amber-600 rounded-full transition-all"
                            style={{ width: `${row.stats.readPercent}%` }}
                          />
                        </div>
                        <span className="text-xs font-black text-gray-700 w-9 text-right tabular-nums">
                          %{row.stats.readPercent}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-bold text-gray-600 tabular-nums">
                      {row.stats.practiceAttempts > 0
                        ? `%${row.stats.practiceAccuracy} (${row.stats.practiceCorrect}/${row.stats.practiceAttempts})`
                        : '-'}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-gray-500">
                      {formatTrDate(row.record?.updatedAt)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setInspectedStudentName(row.name);
                          onSelectStudent?.(row.name);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" /> İncele
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredTeacherStudents.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-sm text-gray-400">
                      Bu kriterlere uygun hafızlık öğrencisi bulunamadı.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  // =========================================================================
  // MAIN SHELL
  // =========================================================================
  return (
    <div className="space-y-5 animate-in fade-in duration-300">
      {/* Top Header Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-7 border border-gray-200 shadow-xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 text-xs font-bold tracking-wide text-amber-900 border border-amber-200">
              <ScrollText className="w-3.5 h-3.5 text-amber-700" />
              <span>RAHLE • 60 HADÎS-İ ŞERÎF KÖŞESİ</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-gray-900">
              Hadis Köşesi
            </h1>
            <p className="text-sm text-gray-500 font-medium max-w-2xl">
              {isStudent
                ? '60 seçkin Hadîs-i Şerîfi seneti, harekeli Arapça metni ve Türkçe anlamıyla oku, ezberle ve pekiştirme alıştırmalarıyla kendini sına.'
                : 'Hafızlık öğrencilerinin 60 Hadis okuma, ezberleme ve pekiştirme ilerlemelerini tek ekrandan takip edin.'}
            </p>
          </div>

          {isStudent && (
            <div className="grid grid-cols-3 gap-2.5 shrink-0">
              <div className="px-4 py-3 rounded-2xl bg-amber-50/70 border border-amber-200 text-center">
                <div className="text-xl font-black text-amber-900 tabular-nums">
                  {myStats.readCount}<span className="text-xs font-bold text-amber-700/70">/60</span>
                </div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-800">Okunan</div>
              </div>
              <div className="px-4 py-3 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-center">
                <div className="text-xl font-black text-emerald-800 tabular-nums">
                  {myStats.memorizedCount}<span className="text-xs font-bold text-emerald-700/70">/60</span>
                </div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Ezberlenen</div>
              </div>
              <div className="px-4 py-3 rounded-2xl bg-gray-50 border border-gray-200 text-center">
                <div className="text-xl font-black text-gray-900 tabular-nums">
                  %{myStats.readPercent}
                </div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500">İlerleme</div>
              </div>
            </div>
          )}
        </div>

        {/* Student 60-Hadith Progress Bar */}
        {isStudent && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-gray-600">60 Hadis Yolculuğu İlerleme Çubuğu</span>
              <span className="text-amber-800 tabular-nums">
                %{myStats.readPercent} Okundu • %{myStats.memorizedPercent} Ezberlendi
                {myStats.practiceAttempts > 0 ? ` • Pekiştirme %${myStats.practiceAccuracy}` : ''}
              </span>
            </div>
            <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden flex">
              <div
                className="h-full bg-emerald-600 transition-all duration-500"
                style={{ width: `${myStats.memorizedPercent}%` }}
                title={`Ezberlenen: ${myStats.memorizedCount}/60`}
              />
              <div
                className="h-full bg-amber-500 transition-all duration-500"
                style={{ width: `${Math.max(0, myStats.readPercent - myStats.memorizedPercent)}%` }}
                title={`Okunan (Henüz ezberlenmeyen): ${Math.max(0, myStats.readCount - myStats.memorizedCount)}`}
              />
            </div>
          </div>
        )}

        {/* Sub-tab Switcher */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-gray-100">
          {isStudent ? (
            <>
              <button
                type="button"
                onClick={() => setStudentTab('secki')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  studentTab === 'secki'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <BookOpen className="w-4 h-4" /> 60 Hadis Seçkisi
              </button>
              <button
                type="button"
                onClick={() => setStudentTab('alistirma')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  studentTab === 'alistirma'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <Sparkles className="w-4 h-4" /> Pekiştirme Alıştırmaları
              </button>
              <button
                type="button"
                onClick={() => setStudentTab('defterim')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  studentTab === 'defterim'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <BookMarked className="w-4 h-4" /> Hadis Defterim
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setTeacherTab('takip');
                  setActiveHadisId(null);
                }}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  teacherTab === 'takip'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <Users className="w-4 h-4" /> Öğrenci Hadis Takip Özeti
              </button>
              <button
                type="button"
                onClick={() => setTeacherTab('secki')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  teacherTab === 'secki'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <ScrollText className="w-4 h-4" /> 60 Hadis Seçkisini İncele
              </button>
            </>
          )}
        </div>
      </div>

      {/* Sub-tab Body */}
      {isStudent ? (
        <>
          {studentTab === 'secki' && renderAnthologyGrid()}
          {studentTab === 'alistirma' && renderStudentPractice()}
          {studentTab === 'defterim' && renderStudentNotebook()}
        </>
      ) : (
        <>
          {teacherTab === 'takip' && renderTeacherTracking()}
          {teacherTab === 'secki' && renderAnthologyGrid()}
        </>
      )}
    </div>
  );
};
