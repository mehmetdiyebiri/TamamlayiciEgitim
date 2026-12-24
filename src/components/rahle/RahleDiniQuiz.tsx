import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Eye,
  Flame,
  History,
  Play,
  RefreshCw,
  Search,
  Sparkles,
  Timer,
  Trophy,
  Users,
  XCircle,
} from 'lucide-react';
import {
  DiniQuizAttempt,
  DiniQuizPlayMode,
  DiniQuizQuestion,
  DiniQuizStudentRecord,
} from '../../types/rahleExtras';
import {
  buildMergedDiniQuizCategories,
  buildMergedDiniQuizQuestions,
  RahleContentSettings,
} from '../../utils/rahleContentSettingsService';
import {
  createEmptyDiniQuizRecord,
  findStudentRecordInMap,
  saveStudentDiniQuizAttempt,
  subscribeSchoolDiniQuizRecords,
} from '../../utils/rahleExtrasService';

interface RahleDiniQuizProps {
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
  showRankings?: boolean;
  rahleContentSettings?: Partial<RahleContentSettings> | null;
}

type QuizPhase = 'lobby' | 'playing' | 'summary';
type GameLengthPreset = 'standard' | 'marathon';

interface AnsweredReviewItem {
  question: DiniQuizQuestion;
  selectedIndex: number | null; // null if timeout
  isCorrect: boolean;
  pointsEarned: number;
  timeSpent: number;
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatTrDateTime(iso?: string): string {
  if (!iso) return '-';
  try {
    return new Date(iso).toLocaleDateString('tr-TR', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '-';
  }
}

export const RahleDiniQuiz: React.FC<RahleDiniQuizProps> = ({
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
  showRankings = false,
  rahleContentSettings,
}) => {
  const safeSchoolId = schoolId || 'default';
  const { categories: quizCategories, meta: quizCategoryMeta } = useMemo(
    () => buildMergedDiniQuizCategories(rahleContentSettings?.diniQuiz),
    [rahleContentSettings?.diniQuiz]
  );
  const quizQuestionBank = useMemo(
    () => buildMergedDiniQuizQuestions(rahleContentSettings?.diniQuiz) as DiniQuizQuestion[],
    [rahleContentSettings?.diniQuiz]
  );
  const [schoolRecords, setSchoolRecords] = useState<Record<string, DiniQuizStudentRecord>>({});

  // Student quiz state
  const [phase, setPhase] = useState<QuizPhase>('lobby');
  const [selectedMode, setSelectedMode] = useState<DiniQuizPlayMode>('karma');
  const [lengthPreset, setLengthPreset] = useState<GameLengthPreset>('standard');

  const [questions, setQuestions] = useState<DiniQuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(25);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [timedOut, setTimedOut] = useState(false);

  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [reviewItems, setReviewItems] = useState<AnsweredReviewItem[]>([]);
  const [lastPointsDelta, setLastPointsDelta] = useState(0);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [savingResult, setSavingResult] = useState(false);

  const gameStartedAtRef = useRef<number>(Date.now());
  const questionStartedAtRef = useRef<number>(Date.now());

  // Teacher filters
  const [teacherSearch, setTeacherSearch] = useState('');
  const [teacherClassFilter, setTeacherClassFilter] = useState<string>(
    selectedClass && selectedClass !== 'Hafızlık Havuzu' ? selectedClass : 'ALL'
  );
  const [inspectedStudentName, setInspectedStudentName] = useState<string | null>(selectedStudent || null);

  useEffect(() => {
    return subscribeSchoolDiniQuizRecords(safeSchoolId, (recs) => setSchoolRecords(recs));
  }, [safeSchoolId]);

  useEffect(() => {
    if (!isStudent && selectedStudent) {
      setInspectedStudentName(selectedStudent);
    }
  }, [isStudent, selectedStudent]);

  const myRecord = useMemo<DiniQuizStudentRecord>(() => {
    const found = findStudentRecordInMap(schoolRecords, studentName, studentId);
    return found || createEmptyDiniQuizRecord(studentName, className, studentId);
  }, [schoolRecords, studentName, className, studentId]);

  const myOverallAccuracy = useMemo(() => {
    if (myRecord.totalQuestions <= 0) return 0;
    return Math.min(100, Math.round((myRecord.totalCorrect / myRecord.totalQuestions) * 100));
  }, [myRecord]);

  // School leaderboard (top 10 by bestScore)
  const leaderboard = useMemo(() => {
    return Object.values(schoolRecords)
      .filter((r) => r && r.totalGames > 0)
      .sort((a, b) => {
        if (b.bestScore !== a.bestScore) return b.bestScore - a.bestScore;
        return b.bestAccuracy - a.bestAccuracy;
      })
      .slice(0, 8);
  }, [schoolRecords]);

  const perQuestionSeconds = lengthPreset === 'marathon' ? 20 : 25;
  const targetQuestionCount = lengthPreset === 'marathon' ? 15 : 10;

  // Countdown Timer Effect during active question
  useEffect(() => {
    if (phase !== 'playing' || selectedOption !== null || timedOut) return;

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          // Handle timeout cleanly
          const q = questions[currentIndex];
          if (q) {
            setTimedOut(true);
            setStreak(0);
            setLastPointsDelta(0);
            setReviewItems((prevList) => [
              ...prevList,
              {
                question: q,
                selectedIndex: null,
                isCorrect: false,
                pointsEarned: 0,
                timeSpent: perQuestionSeconds,
              },
            ]);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [phase, selectedOption, timedOut, currentIndex, questions, perQuestionSeconds]);

  const startQuiz = (mode: DiniQuizPlayMode = selectedMode) => {
    const pool =
      mode === 'karma'
        ? quizQuestionBank
        : quizQuestionBank.filter((q) => (q.category as string) === (mode as string));

    const chosen = shuffleArray(pool).slice(0, Math.min(targetQuestionCount, pool.length));
    setSelectedMode(mode);
    setQuestions(chosen);
    setCurrentIndex(0);
    setSecondsLeft(perQuestionSeconds);
    setSelectedOption(null);
    setTimedOut(false);
    setScore(0);
    setStreak(0);
    setMaxStreak(0);
    setReviewItems([]);
    setLastPointsDelta(0);
    setIsNewRecord(false);
    gameStartedAtRef.current = Date.now();
    questionStartedAtRef.current = Date.now();
    setPhase('playing');
  };

  const handleChooseOption = (optionIdx: number) => {
    if (selectedOption !== null || timedOut) return;
    const currentQ = questions[currentIndex];
    if (!currentQ) return;

    const isCorrect = optionIdx === currentQ.correctIndex;
    const timeSpent = Math.max(
      1,
      Math.min(perQuestionSeconds, Math.round((Date.now() - questionStartedAtRef.current) / 1000))
    );

    let earned = 0;
    if (isCorrect) {
      const nextStreak = streak + 1;
      const speedBonus = secondsLeft * 4;
      const streakBonus = (nextStreak - 1) * 15;
      earned = 100 + speedBonus + streakBonus;
      setScore((s) => s + earned);
      setStreak(nextStreak);
      setMaxStreak((m) => Math.max(m, nextStreak));
    } else {
      setStreak(0);
    }

    setLastPointsDelta(earned);
    setSelectedOption(optionIdx);
    setReviewItems((prev) => [
      ...prev,
      {
        question: currentQ,
        selectedIndex: optionIdx,
        isCorrect,
        pointsEarned: earned,
        timeSpent,
      },
    ]);
  };

  const handleAdvanceOrFinish = async () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((i) => i + 1);
      setSelectedOption(null);
      setTimedOut(false);
      setSecondsLeft(perQuestionSeconds);
      setLastPointsDelta(0);
      questionStartedAtRef.current = Date.now();
      return;
    }

    // Complete & persist to Firestore
    const totalQuestions = questions.length;
    const correctCount = reviewItems.filter((r) => r.isCorrect).length;
    const emptyCount = reviewItems.filter((r) => r.selectedIndex === null).length;
    const wrongCount = totalQuestions - correctCount - emptyCount;
    const accuracyPercent =
      totalQuestions > 0 ? Math.min(100, Math.round((correctCount / totalQuestions) * 100)) : 0;
    const durationSeconds = Math.max(1, Math.round((Date.now() - gameStartedAtRef.current) / 1000));
    const brokePersonalBest = score > (myRecord.bestScore || 0);

    setIsNewRecord(brokePersonalBest);
    setPhase('summary');

    const attempt: DiniQuizAttempt = {
      id: `dq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      category: selectedMode,
      score,
      correctCount,
      wrongCount,
      emptyCount,
      totalQuestions,
      accuracyPercent,
      durationSeconds,
      maxStreak,
      completedAt: new Date().toISOString(),
    };

    setSavingResult(true);
    try {
      await saveStudentDiniQuizAttempt(safeSchoolId, myRecord, attempt);
      showToast?.(
        brokePersonalBest
          ? `Tebrikler! ${score} puanla yeni kişisel rekorunuz kaydedildi!`
          : 'Yarışma sonucunuz başarıyla kaydedildi.',
        'success'
      );
    } catch (err) {
      console.error('[RahleDiniQuiz] Save error:', err);
      showToast?.('Sonuç kaydedilirken bir hata oluştu.', 'error');
    } finally {
      setSavingResult(false);
    }
  };

  // =========================================================================
  // TEACHER TRACKING ROSTER & STATS
  // =========================================================================
  const teacherStudentsList = useMemo(() => {
    if (isStudent) return [];
    const seen = new Set<string>();
    const list: {
      name: string;
      className: string;
      record: DiniQuizStudentRecord | null;
      overallAccuracy: number;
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
        const acc =
          rec && rec.totalQuestions > 0
            ? Math.min(100, Math.round((rec.totalCorrect / rec.totalQuestions) * 100))
            : 0;
        list.push({ name: stu, className: cls, record: rec, overallAccuracy: acc });
      });
    });

    Object.values(schoolRecords).forEach((rec) => {
      if (rec?.studentName && !seen.has(rec.studentName)) {
        seen.add(rec.studentName);
        const acc =
          rec.totalQuestions > 0 ? Math.min(100, Math.round((rec.totalCorrect / rec.totalQuestions) * 100)) : 0;
        list.push({
          name: rec.studentName,
          className: rec.className || 'Hafızlık Havuzu',
          record: rec,
          overallAccuracy: acc,
        });
      }
    });

    return list.sort((a, b) => {
      const scoreA = a.record?.bestScore || 0;
      const scoreB = b.record?.bestScore || 0;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return a.name.localeCompare(b.name, 'tr-TR');
    });
  }, [isStudent, classes, schoolRecords]);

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

  const teacherKpis = useMemo(() => {
    const participants = filteredTeacherStudents.filter((s) => (s.record?.totalGames || 0) > 0);
    const totalGames = participants.reduce((acc, s) => acc + (s.record?.totalGames || 0), 0);
    const highestScore = participants.reduce((max, s) => Math.max(max, s.record?.bestScore || 0), 0);
    const totalCorrect = participants.reduce((acc, s) => acc + (s.record?.totalCorrect || 0), 0);
    const totalQuestions = participants.reduce((acc, s) => acc + (s.record?.totalQuestions || 0), 0);
    const avgAccuracy = totalQuestions > 0 ? Math.min(100, Math.round((totalCorrect / totalQuestions) * 100)) : 0;
    return {
      totalStudents: filteredTeacherStudents.length,
      participantCount: participants.length,
      totalGames,
      highestScore,
      avgAccuracy,
    };
  }, [filteredTeacherStudents]);

  const inspectedStudent = useMemo(
    () => (inspectedStudentName ? teacherStudentsList.find((s) => s.name === inspectedStudentName) || null : null),
    [inspectedStudentName, teacherStudentsList]
  );

  // =========================================================================
  // RENDER: TEACHER SUMMARY VIEW
  // =========================================================================
  if (!isStudent) {
    const rahleClassNames = Object.keys(classes || {}).filter((c) => c !== 'Hafızlık Havuzu');

    return (
      <div className="space-y-5 animate-in fade-in duration-300">
        {/* Teacher Header */}
        <div className="bg-white rounded-3xl p-6 sm:p-7 border border-gray-200 shadow-xs space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 text-xs font-bold tracking-wide text-amber-900 border border-amber-200">
            <Trophy className="w-3.5 h-3.5 text-amber-700" />
            <span>RAHLE • DİNİ GENEL KÜLTÜR YARIŞMASI TAKİBİ</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-gray-900">
            Dini Genel Kültür Yarışması Özeti
          </h1>
          <p className="text-sm text-gray-500 font-medium max-w-2xl">
            Hafızlık öğrencilerinin Siyer, İlmihal, Kur&apos;an Bilgisi ve İslam Tarihi kategorilerindeki yarışma skorlarını ve doğruluk oranlarını izleyin.
          </p>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-2xs">
            <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
              Yarışmaya Katılan
            </div>
            <div className="text-2xl font-black text-gray-900 mt-1 tabular-nums">
              {teacherKpis.participantCount}
              <span className="text-sm font-semibold text-gray-400">/{teacherKpis.totalStudents}</span>
            </div>
            <p className="text-[11px] text-gray-500 mt-0.5">En az 1 yarışma çözen</p>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-2xs">
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
              Kurum Rekor Skoru
            </div>
            <div className="text-2xl font-black text-amber-700 mt-1 tabular-nums">
              {teacherKpis.highestScore}
            </div>
            <p className="text-[11px] text-gray-500 mt-0.5">En yüksek yarışma puanı</p>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-2xs">
            <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              Ortalama Doğruluk
            </div>
            <div className="text-2xl font-black text-emerald-700 mt-1 tabular-nums">
              %{teacherKpis.avgAccuracy}
            </div>
            <p className="text-[11px] text-gray-500 mt-0.5">Tüm sorular üzerinden</p>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-2xs">
            <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
              Tamamlanan Yarışma
            </div>
            <div className="text-2xl font-black text-gray-900 mt-1 tabular-nums">
              {teacherKpis.totalGames}
            </div>
            <p className="text-[11px] text-gray-500 mt-0.5">Toplam oturum sayısı</p>
          </div>
        </div>

        {/* Inspected Student Recent History */}
        {inspectedStudent && (
          <div className="bg-amber-50/40 rounded-3xl border border-amber-200 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                  Öğrenci Yarışma Geçmişi
                </div>
                <h3 className="text-lg font-black text-gray-900 mt-0.5">
                  {inspectedStudent.name}{' '}
                  <span className="text-xs font-bold text-amber-800 px-2 py-0.5 rounded-md bg-amber-100 ml-1">
                    {inspectedStudent.className.replace('_', '')}
                  </span>
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectedStudentName(null)}
                className="px-3 py-1.5 rounded-xl bg-white border border-gray-200 text-xs font-bold text-gray-600 hover:text-gray-900 cursor-pointer"
              >
                Kapat
              </button>
            </div>

            {/* Category bests */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {(['karma', ...quizCategories] as DiniQuizPlayMode[]).map((cat) => (
                <div key={cat} className="bg-white rounded-xl border border-amber-200/70 p-3 text-center">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                    {quizCategoryMeta[cat]?.shortLabel || cat}
                  </div>
                  <div className="text-lg font-black text-amber-800 mt-0.5 tabular-nums">
                    {inspectedStudent.record?.categoryBest?.[cat] || 0}
                  </div>
                </div>
              ))}
            </div>

            {inspectedStudent.record && inspectedStudent.record.recentAttempts.length > 0 ? (
              <div className="space-y-2">
                {inspectedStudent.record.recentAttempts.slice(0, 6).map((att) => (
                  <div
                    key={att.id}
                    className="bg-white rounded-xl border border-gray-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-md border font-bold ${
                          quizCategoryMeta[att.category]?.badgeClass || 'bg-gray-50 text-gray-700'
                        }`}
                      >
                        {quizCategoryMeta[att.category]?.label || att.category}
                      </span>
                      <span className="font-bold text-gray-900 tabular-nums">{att.score} puan</span>
                      <span className="text-gray-500 tabular-nums">
                        ({att.correctCount}D / {att.wrongCount}Y / %{att.accuracyPercent})
                      </span>
                    </div>
                    <span className="text-gray-400 font-semibold">{formatTrDateTime(att.completedAt)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-gray-500">Bu öğrenci henüz yarışma tamamlamamış.</p>
            )}
          </div>
        )}

        {/* Students Table */}
        <div className="bg-white rounded-3xl border border-gray-200 shadow-xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-gray-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={teacherSearch}
                onChange={(e) => setTeacherSearch(e.target.value)}
                placeholder="Öğrenci adı ile ara..."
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
                  <th className="py-3 px-4">En Yüksek Skor</th>
                  <th className="py-3 px-4">Yarışma</th>
                  <th className="py-3 px-4">Doğruluk %</th>
                  <th className="py-3 px-4">Son Yarışma</th>
                  <th className="py-3 px-4 text-right">Geçmiş</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {filteredTeacherStudents.map((row) => {
                  const hasPlayed = (row.record?.totalGames || 0) > 0;
                  return (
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
                        {hasPlayed ? `${row.record?.bestScore || 0} puan` : '-'}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-gray-700 tabular-nums">
                        {row.record?.totalGames || 0}
                      </td>
                      <td className="py-3.5 px-4">
                        {hasPlayed ? (
                          <span
                            className={`text-xs font-black tabular-nums ${
                              row.overallAccuracy >= 80
                                ? 'text-emerald-700'
                                : row.overallAccuracy >= 60
                                ? 'text-amber-700'
                                : 'text-red-600'
                            }`}
                          >
                            %{row.overallAccuracy}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400">Başlamadı</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-gray-500">
                        {hasPlayed ? formatTrDateTime(row.record?.updatedAt) : '-'}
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
                          <Eye className="w-3.5 h-3.5" /> Detay
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {filteredTeacherStudents.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-sm text-gray-400">
                      Kayıtlı hafızlık öğrencisi bulunamadı.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // RENDER: STUDENT ACTIVE GAMEPLAY
  // =========================================================================
  if (phase === 'playing' && questions[currentIndex]) {
    const q = questions[currentIndex];
    const catMeta = quizCategoryMeta[q.category] || quizCategoryMeta.karma;
    const answered = selectedOption !== null || timedOut;
    const timerPercent = Math.max(0, Math.round((secondsLeft / perQuestionSeconds) * 100));

    return (
      <div className="max-w-4xl mx-auto space-y-5 animate-in fade-in duration-200">
        {/* Top HUD */}
        <div className="bg-white rounded-3xl border border-gray-200 p-4 sm:p-5 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="px-3 py-1 rounded-xl bg-amber-600 text-white text-xs font-black tabular-nums">
                Soru {currentIndex + 1} / {questions.length}
              </span>
              <span className={`px-2.5 py-1 rounded-xl border text-xs font-bold ${catMeta.badgeClass}`}>
                {catMeta.label}
              </span>
              {streak >= 2 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-orange-50 text-orange-700 border border-orange-200 text-xs font-black tabular-nums">
                  <Flame className="w-3.5 h-3.5" /> {streak} Seri
                </span>
              )}
            </div>

            <div className="flex items-center gap-3">
              <div className="px-3.5 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-black text-amber-900 tabular-nums">
                Skor: {score}
                {answered && lastPointsDelta > 0 && (
                  <span className="text-emerald-700 ml-1.5">+{lastPointsDelta}</span>
                )}
              </div>
              <div
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-black tabular-nums ${
                  secondsLeft <= 7
                    ? 'bg-red-50 text-red-700 border-red-200'
                    : 'bg-gray-50 text-gray-800 border-gray-200'
                }`}
              >
                <Timer className="w-4 h-4" />
                <span>{secondsLeft} sn</span>
              </div>
            </div>
          </div>

          {/* Live Timer Bar */}
          <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-1000 ${
                secondsLeft <= 7 ? 'bg-red-500' : secondsLeft <= 13 ? 'bg-amber-500' : 'bg-emerald-500'
              }`}
              style={{ width: `${timerPercent}%` }}
            />
          </div>
        </div>

        {/* Question Card */}
        <div className="bg-white rounded-3xl border border-gray-200 p-6 sm:p-8 shadow-xs space-y-6">
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
              {q.reference}
            </div>
            <h2 className="text-lg sm:text-2xl font-black text-gray-900 leading-snug">
              {q.question}
            </h2>
          </div>

          {/* 4 Options */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {q.options.map((opt, idx) => {
              const isPicked = selectedOption === idx;
              const isCorrect = idx === q.correctIndex;
              let cardClass =
                'bg-white border-gray-200 hover:border-amber-500 hover:bg-amber-50/30 text-gray-900';

              if (answered) {
                if (isCorrect) {
                  cardClass = 'bg-emerald-50 border-emerald-500 text-emerald-950 ring-2 ring-emerald-500/15';
                } else if (isPicked) {
                  cardClass = 'bg-red-50 border-red-400 text-red-900';
                } else {
                  cardClass = 'bg-gray-50 border-gray-200 text-gray-400';
                }
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={answered}
                  onClick={() => handleChooseOption(idx)}
                  className={`p-4 sm:p-5 rounded-2xl border text-left transition-all flex items-start gap-3.5 ${
                    answered ? 'cursor-default' : 'cursor-pointer'
                  } ${cardClass}`}
                >
                  <span
                    className={`w-7 h-7 rounded-xl text-xs font-black flex items-center justify-center shrink-0 ${
                      answered && isCorrect
                        ? 'bg-emerald-600 text-white'
                        : answered && isPicked
                        ? 'bg-red-500 text-white'
                        : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {['A', 'B', 'C', 'D'][idx]}
                  </span>
                  <span className="text-sm sm:text-[15px] font-bold leading-snug flex-1">{opt}</span>
                  {answered && isCorrect && (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  )}
                  {answered && isPicked && !isCorrect && (
                    <XCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Instant Feedback & Explanation */}
          {answered && (
            <div
              className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in fade-in duration-200 ${
                selectedOption === q.correctIndex
                  ? 'bg-emerald-50/70 border-emerald-200'
                  : 'bg-amber-50/70 border-amber-200'
              }`}
            >
              <div className="space-y-1">
                <div className="text-xs font-black uppercase tracking-wider text-gray-900">
                  {timedOut
                    ? 'Süre Doldu!'
                    : selectedOption === q.correctIndex
                    ? `Doğru Cevap! +${lastPointsDelta} Puan`
                    : 'Yanlış Cevap — Doğrusunu Öğrenelim'}
                </div>
                <p className="text-xs sm:text-sm text-gray-700 font-medium leading-relaxed">
                  {q.explanation}
                </p>
              </div>
              <button
                type="button"
                onClick={handleAdvanceOrFinish}
                className="px-6 py-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black whitespace-nowrap cursor-pointer shrink-0 shadow-xs"
              >
                {currentIndex < questions.length - 1 ? 'Sonraki Soru →' : 'Sonuçları Gör'}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // RENDER: STUDENT SUMMARY SCREEN
  // =========================================================================
  if (phase === 'summary') {
    const totalQ = questions.length;
    const correctCount = reviewItems.filter((r) => r.isCorrect).length;
    const emptyCount = reviewItems.filter((r) => r.selectedIndex === null).length;
    const wrongCount = totalQ - correctCount - emptyCount;
    const acc = totalQ > 0 ? Math.min(100, Math.round((correctCount / totalQ) * 100)) : 0;

    return (
      <div className="max-w-4xl mx-auto space-y-5 animate-in fade-in duration-300">
        <div className="bg-white rounded-3xl border border-gray-200 p-6 sm:p-8 shadow-xs text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
            <Trophy className="w-9 h-9" />
          </div>

          <div className="space-y-1.5">
            {isNewRecord && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-black">
                <Sparkles className="w-3.5 h-3.5" /> Yeni Kişisel Rekor!
              </div>
            )}
            <h2 className="text-2xl sm:text-3xl font-black text-gray-900">Yarışma Tamamlandı!</h2>
            <p className="text-sm text-gray-500 font-medium">
              {quizCategoryMeta[selectedMode]?.label || selectedMode} •{' '}
              {savingResult ? 'Skorun kaydediliyor...' : 'Skorun profiline kaydedildi.'}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-left">
            <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700">Toplam Skor</div>
              <div className="text-2xl font-black text-amber-900 mt-1 tabular-nums">{score}</div>
            </div>
            <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Doğruluk</div>
              <div className="text-2xl font-black text-emerald-700 mt-1 tabular-nums">%{acc}</div>
            </div>
            <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200">
              <div className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Doğru / Yanlış</div>
              <div className="text-2xl font-black text-gray-900 mt-1 tabular-nums">
                {correctCount}D <span className="text-red-500 text-lg">{wrongCount + emptyCount}Y</span>
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-orange-50/70 border border-orange-200">
              <div className="text-[11px] font-bold uppercase tracking-wider text-orange-700">En Uzun Seri</div>
              <div className="text-2xl font-black text-orange-700 mt-1 tabular-nums">{maxStreak}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => startQuiz(selectedMode)}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black cursor-pointer shadow-xs"
            >
              <RefreshCw className="w-4 h-4" /> Tekrar Yarış
            </button>
            <button
              type="button"
              onClick={() => setPhase('lobby')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold cursor-pointer"
            >
              Kategori Seçimine Dön
            </button>
          </div>
        </div>

        {/* Question-by-question review */}
        <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-xs space-y-3">
          <h3 className="text-base font-black text-gray-900">Soru Çözüm Özeti ve Açıklamalar</h3>
          <div className="space-y-2.5">
            {reviewItems.map((item, idx) => (
              <div
                key={`${item.question.id}-${idx}`}
                className={`p-4 rounded-2xl border space-y-1.5 ${
                  item.isCorrect
                    ? 'bg-emerald-50/40 border-emerald-200'
                    : 'bg-red-50/40 border-red-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-bold text-sm text-gray-900">
                    {idx + 1}. {item.question.question}
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-black shrink-0 tabular-nums ${
                      item.isCorrect ? 'bg-emerald-600 text-white' : 'bg-red-500 text-white'
                    }`}
                  >
                    {item.isCorrect ? `+${item.pointsEarned}` : item.selectedIndex === null ? 'Süre Doldu' : 'Yanlış'}
                  </span>
                </div>
                <div className="text-xs text-gray-700">
                  <strong>Doğru Cevap:</strong> {item.question.options[item.question.correctIndex]}
                  {item.selectedIndex !== null && !item.isCorrect && (
                    <span className="text-red-700 ml-2">
                      (Senin cevabın: {item.question.options[item.selectedIndex]})
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-600 leading-relaxed">{item.question.explanation}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // RENDER: STUDENT LOBBY SCREEN
  // =========================================================================
  return (
    <div className="space-y-5 animate-in fade-in duration-300">
      {/* Lobby Hero & Personal Stats */}
      <div className="bg-white rounded-3xl p-6 sm:p-7 border border-gray-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 text-xs font-bold tracking-wide text-amber-900 border border-amber-200">
            <Trophy className="w-3.5 h-3.5 text-amber-700" />
            <span>RAHLE • DİNİ GENEL KÜLTÜR YARIŞMASI</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-gray-900">
            Dini Genel Kültür Yarışması
          </h1>
          <p className="text-sm text-gray-500 font-medium max-w-2xl">
            Siyer, İlmihal, Kur&apos;an Bilgisi ve İslam Tarihi alanlarında zamana karşı yarış, seri bonuslarıyla en yüksek skora ulaş!
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5 shrink-0">
          <div className="px-4 py-3 rounded-2xl bg-amber-50/70 border border-amber-200 text-center">
            <div className="text-xl font-black text-amber-900 tabular-nums">{myRecord.bestScore}</div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-800">En Yüksek Skor</div>
          </div>
          <div className="px-4 py-3 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-center">
            <div className="text-xl font-black text-emerald-700 tabular-nums">%{myOverallAccuracy}</div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Doğruluk</div>
          </div>
          <div className="px-4 py-3 rounded-2xl bg-gray-50 border border-gray-200 text-center">
            <div className="text-xl font-black text-gray-900 tabular-nums">{myRecord.totalGames}</div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Yarışma</div>
          </div>
        </div>
      </div>

      {/* Mode & Length Controls + Category Cards */}
      <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-gray-900">Yarışma Kategorisini Seç ve Başla</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Her doğru cevap 100 puan + kalan süre hız bonusu + art arda doğru seri bonusu kazandırır.
            </p>
          </div>

          <div className="flex items-center gap-1.5 bg-gray-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setLengthPreset('standard')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                lengthPreset === 'standard'
                  ? 'bg-white text-amber-800 shadow-2xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              10 Soru (25 sn)
            </button>
            <button
              type="button"
              onClick={() => setLengthPreset('marathon')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                lengthPreset === 'marathon'
                  ? 'bg-white text-amber-800 shadow-2xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              15 Soru Maraton (20 sn)
            </button>
          </div>
        </div>

        {/* Category Selection Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {(['karma', ...quizCategories] as DiniQuizPlayMode[]).map((mode) => {
            const meta = quizCategoryMeta[mode] || {
              label: mode,
              shortLabel: mode,
              description: 'Kursa özel kategori',
              badgeClass: 'bg-teal-50 text-teal-800 border-teal-200',
              accentBg: 'bg-teal-600',
              accentText: 'text-teal-700',
            };
            const catBest = myRecord.categoryBest?.[mode] || 0;
            const poolCount =
              mode === 'karma'
                ? quizQuestionBank.length
                : quizQuestionBank.filter((q) => (q.category as string) === (mode as string)).length;

            return (
              <div
                key={mode}
                className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-all hover:shadow-md ${
                  mode === 'karma'
                    ? 'bg-amber-50/50 border-amber-300'
                    : 'bg-white border-gray-200 hover:border-amber-400'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${meta.badgeClass}`}>
                      {poolCount} Soru Havuzu
                    </span>
                    {catBest > 0 && (
                      <span className="text-[11px] font-black text-amber-800 tabular-nums">
                        Rekor: {catBest}
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-black text-gray-900">{meta.label}</h3>
                  <p className="text-xs text-gray-600 leading-relaxed">{meta.description}</p>
                </div>

                <button
                  type="button"
                  onClick={() => startQuiz(mode)}
                  className={`w-full py-2.5 px-4 rounded-xl text-xs font-black text-white flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-2xs ${
                    mode === 'karma'
                      ? 'bg-amber-600 hover:bg-amber-700'
                      : 'bg-gray-900 hover:bg-amber-600'
                  }`}
                >
                  <Play className="w-3.5 h-3.5 fill-current" /> Yarışmaya Başla
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Split: Recent Attempts + School Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Recent Games */}
        <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-amber-700" />
            <h3 className="text-sm font-black text-gray-900">Son Yarışma Sonuçlarım</h3>
          </div>
          {myRecord.recentAttempts.length === 0 ? (
            <p className="text-xs text-gray-400 py-6 text-center">
              Henüz tamamladığın bir yarışma yok. Yukarıdan bir kategori seçerek ilk skorunu oluştur!
            </p>
          ) : (
            <div className="space-y-2">
              {myRecord.recentAttempts.slice(0, 6).map((att) => (
                <div
                  key={att.id}
                  className="p-3 rounded-xl bg-gray-50 border border-gray-100 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`px-2 py-0.5 rounded-md border font-bold shrink-0 ${
                        quizCategoryMeta[att.category]?.badgeClass || 'bg-white text-gray-700'
                      }`}
                    >
                      {quizCategoryMeta[att.category]?.shortLabel || att.category}
                    </span>
                    <span className="font-black text-gray-900 tabular-nums">{att.score} puan</span>
                    <span className="text-gray-500 tabular-nums">
                      ({att.correctCount}/{att.totalQuestions} • %{att.accuracyPercent})
                    </span>
                  </div>
                  <span className="text-[11px] text-gray-400 shrink-0">
                    {formatTrDateTime(att.completedAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* School High Scores (gated for students by school visibility setting) */}
        <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-700" />
            <h3 className="text-sm font-black text-gray-900">
              {!isStudent || showRankings ? 'Rahle Yüksek Skor Sıralaması' : 'Kişisel Gelişim Özeti'}
            </h3>
          </div>
          {isStudent && !showRankings ? (
            <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-100 space-y-2 text-xs">
              <p className="font-bold text-gray-800">
                Kurum ayarları gereği bu ekranda sınıf/okul sıralaması yerine kendi rekorların gösterilir.
              </p>
              <div className="grid grid-cols-2 gap-2 pt-1 tabular-nums">
                <div className="p-3 rounded-xl bg-white border border-amber-200/70">
                  <div className="text-[10px] font-bold text-gray-500 uppercase">En Yüksek Skor</div>
                  <div className="text-lg font-black text-amber-800">{myRecord.bestScore || 0} puan</div>
                </div>
                <div className="p-3 rounded-xl bg-white border border-amber-200/70">
                  <div className="text-[10px] font-bold text-gray-500 uppercase">En İyi Doğruluk</div>
                  <div className="text-lg font-black text-emerald-700">%{myRecord.bestAccuracy || 0}</div>
                </div>
              </div>
            </div>
          ) : leaderboard.length === 0 ? (
            <p className="text-xs text-gray-400 py-6 text-center">
              İlk rekoru sen kırarak sıralamanın zirvesine yerleş!
            </p>
          ) : (
            <div className="space-y-2">
              {leaderboard.map((entry, idx) => {
                const isMe = entry.studentKey === myRecord.studentKey;
                return (
                  <div
                    key={entry.studentKey}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                      isMe ? 'bg-amber-50 border-amber-300' : 'bg-gray-50 border-gray-100'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-lg text-[11px] font-black flex items-center justify-center shrink-0 tabular-nums ${
                          idx === 0
                            ? 'bg-amber-500 text-white'
                            : idx === 1
                            ? 'bg-gray-400 text-white'
                            : idx === 2
                            ? 'bg-orange-400 text-white'
                            : 'bg-gray-200 text-gray-700'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span className="font-bold text-gray-900 truncate">
                        {entry.studentName}
                        {isMe ? ' (Sen)' : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 tabular-nums">
                      <span className="text-[11px] text-gray-500">%{entry.bestAccuracy}</span>
                      <span className="font-black text-amber-800">{entry.bestScore} puan</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
