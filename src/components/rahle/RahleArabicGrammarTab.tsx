import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Brain,
  CheckCircle2,
  FlipHorizontal2,
  GraduationCap,
  HelpCircle,
  Layers,
  Link2,
  PenLine,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  ArabicGrammarLevel,
  ArabicGrammarRuleTopic,
  buildStudySetFromGrammarTopic,
  RAHLE_ARABIC_GRAMMAR_TOPICS,
} from '../../data/rahleArabicGrammarData';
import { ArabicStudyMode, ArabicStudySet } from '../../types/rahleArabic';

interface RahleArabicGrammarTabProps {
  isStudent: boolean;
  classes?: Record<string, string[]>;
  allStudentsRoster?: { name: string; className: string }[];
  teacherName?: string;
  onLaunchGrammarSet?: (set: ArabicStudySet, mode: ArabicStudyMode) => void;
  onAssignGrammarSet?: (set: ArabicStudySet) => Promise<void>;
  onAskAi?: (word: { arabic: string; turkish?: string; contextSentence?: string }) => void;
  aiEnabled?: boolean;
}

const MODE_BUTTONS: { mode: ArabicStudyMode; label: string; icon: React.ReactNode }[] = [
  { mode: 'eslestirme', label: 'Eşleştirme', icon: <Link2 size={13} /> },
  { mode: 'bosluk', label: 'Boşluk Doldurma', icon: <PenLine size={13} /> },
  { mode: 'coktan_secmeli', label: 'Çoktan Seçmeli', icon: <HelpCircle size={13} /> },
  { mode: 'flashcard', label: 'Hafıza Kartı', icon: <FlipHorizontal2 size={13} /> },
  { mode: 'akilli_tekrar', label: 'Akıllı Tekrar', icon: <Brain size={13} /> },
];

export const RahleArabicGrammarTab: React.FC<RahleArabicGrammarTabProps> = ({
  isStudent,
  classes = {},
  allStudentsRoster = [],
  teacherName = 'Hoca',
  onLaunchGrammarSet,
  onAssignGrammarSet,
  onAskAi,
  aiEnabled = true,
}) => {
  const [levelFilter, setLevelFilter] = useState<'all' | ArabicGrammarLevel>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTopicId, setSelectedTopicId] = useState<string>(RAHLE_ARABIC_GRAMMAR_TOPICS[0].id);

  // Per-exercise selected option map: { [exerciseId]: chosenOptionIndex }
  const [exerciseAnswers, setExerciseAnswers] = useState<Record<string, number>>({});

  // Teacher dispatch state
  const [targetType, setTargetType] = useState<'all' | 'class' | 'student'>('all');
  const [targetClasses, setTargetClasses] = useState<string[]>([]);
  const [targetStudent, setTargetStudent] = useState('');
  const [teacherNote, setTeacherNote] = useState('');
  const [assigning, setAssigning] = useState(false);

  const classNamesList = useMemo(
    () => Object.keys(classes || {}).filter((c) => c !== 'Hafızlık Havuzu'),
    [classes]
  );

  const filteredTopics = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    return RAHLE_ARABIC_GRAMMAR_TOPICS.filter((topic) => {
      if (levelFilter !== 'all' && topic.level !== levelFilter) return false;
      if (!q) return true;
      return (
        topic.title.toLocaleLowerCase('tr-TR').includes(q) ||
        topic.shortDesc.toLocaleLowerCase('tr-TR').includes(q) ||
        topic.arabicTitle.includes(searchQuery.trim()) ||
        topic.keyPoints.some((kp) => kp.toLocaleLowerCase('tr-TR').includes(q))
      );
    });
  }, [levelFilter, searchQuery]);

  const activeTopic: ArabicGrammarRuleTopic = useMemo(() => {
    const found = filteredTopics.find((t) => t.id === selectedTopicId);
    return found || filteredTopics[0] || RAHLE_ARABIC_GRAMMAR_TOPICS[0];
  }, [filteredTopics, selectedTopicId]);

  const temelCount = useMemo(
    () => RAHLE_ARABIC_GRAMMAR_TOPICS.filter((t) => t.level === 'temel').length,
    []
  );
  const ileriCount = useMemo(
    () => RAHLE_ARABIC_GRAMMAR_TOPICS.filter((t) => t.level === 'ileri').length,
    []
  );

  // Score for current topic's mini-exercises
  const topicQuizStats = useMemo(() => {
    const total = activeTopic.exercises.length;
    let answered = 0;
    let correct = 0;
    activeTopic.exercises.forEach((ex) => {
      if (exerciseAnswers[ex.id] !== undefined) {
        answered += 1;
        if (exerciseAnswers[ex.id] === ex.correctIndex) correct += 1;
      }
    });
    return { total, answered, correct };
  }, [activeTopic, exerciseAnswers]);

  const handleResetTopicQuiz = () => {
    setExerciseAnswers((prev) => {
      const next = { ...prev };
      activeTopic.exercises.forEach((ex) => {
        delete next[ex.id];
      });
      return next;
    });
  };

  const handleTeacherDispatch = async () => {
    if (!onAssignGrammarSet) return;
    if (targetType === 'class' && targetClasses.length === 0) return;
    if (targetType === 'student' && !targetStudent) return;

    setAssigning(true);
    try {
      const built = buildStudySetFromGrammarTopic(activeTopic, {
        targetType,
        targetClasses: targetType === 'class' ? targetClasses : [],
        targetStudent: targetType === 'student' ? targetStudent : undefined,
        createdBy: teacherName,
      });
      if (teacherNote.trim()) {
        built.description = `${activeTopic.shortDesc} — Hoca Notu: ${teacherNote.trim()}`;
      }
      await onAssignGrammarSet(built);
      setTeacherNote('');
    } finally {
      setAssigning(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Filter & Search Strip */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all' as const, label: `Tüm Kurallar (${RAHLE_ARABIC_GRAMMAR_TOPICS.length})` },
            { id: 'temel' as const, label: `Temel Kurallar (${temelCount})` },
            { id: 'ileri' as const, label: `İleri Kurallar (${ileriCount})` },
          ].map((tab) => {
            const active = levelFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLevelFilter(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-slate-50 text-slate-600 hover:bg-amber-50 hover:text-amber-900 border border-slate-200/80'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Kural veya konu ara (ör. irab, bab, zamir)..."
            className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-amber-500 outline-none text-xs font-medium"
          />
        </div>
      </div>

      {/* Main Split Layout: Topic Sidebar (4 cols) + Topic Detail (8 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Sidebar: Grammar Topics List */}
        <div className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 p-3 shadow-2xs space-y-2">
          <div className="px-2 pt-1 pb-2 border-b border-slate-100 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <GraduationCap size={14} className="text-amber-600" />
              <span>Arapça Dilbilgisi Konuları</span>
            </span>
            <span className="text-[11px] font-bold text-slate-400 tabular-nums">
              {filteredTopics.length} başlık
            </span>
          </div>

          {filteredTopics.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">
              Aramanızla eşleşen dilbilgisi kuralı bulunamadı.
            </div>
          ) : (
            <div className="space-y-1.5 max-h-[760px] overflow-y-auto pr-0.5">
              {filteredTopics.map((topic) => {
                const isSelected = activeTopic.id === topic.id;
                const answeredCount = topic.exercises.filter(
                  (ex) => exerciseAnswers[ex.id] !== undefined
                ).length;
                const correctCount = topic.exercises.filter(
                  (ex) => exerciseAnswers[ex.id] === ex.correctIndex
                ).length;

                return (
                  <button
                    key={topic.id}
                    type="button"
                    onClick={() => setSelectedTopicId(topic.id)}
                    className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-amber-50/90 border-amber-400 shadow-2xs'
                        : 'bg-white border-slate-200/80 hover:border-amber-200 hover:bg-slate-50/70'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-lg text-[11px] font-bold flex items-center justify-center shrink-0 tabular-nums ${
                            isSelected
                              ? 'bg-amber-600 text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {topic.order}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                            topic.level === 'temel'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-100/80 text-amber-900 border-amber-300/80'
                          }`}
                        >
                          {topic.level === 'temel' ? 'Temel' : 'İleri'}
                        </span>
                      </div>

                      {answeredCount > 0 && (
                        <span className="text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600 shrink-0">
                          {correctCount}/{topic.exercises.length}
                        </span>
                      )}
                    </div>

                    <div className="mt-2 font-bold text-xs sm:text-sm text-slate-900 leading-snug">
                      {topic.title}
                    </div>
                    <div
                      dir="rtl"
                      lang="ar"
                      className="font-arabic text-base font-bold text-amber-800/90 mt-0.5 text-right"
                    >
                      {topic.arabicTitle}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Main Content: Selected Topic Explanation + Table + Quran Examples + Mini Quiz + Launch/Assign */}
        <div className="xl:col-span-8 space-y-5">
          {/* 1. Topic Overview Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold border ${
                      activeTopic.level === 'temel'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-amber-100 text-amber-900 border-amber-300'
                    }`}
                  >
                    {activeTopic.level === 'temel' ? 'Temel Seviye Kural' : 'İleri Seviye Kural'}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                    Konu #{activeTopic.order} • {activeTopic.practiceItems.length} pekiştirme kartı
                  </span>
                </div>
                <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                  {activeTopic.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{activeTopic.summary}</p>
              </div>
              <div
                dir="rtl"
                lang="ar"
                className="font-arabic text-2xl sm:text-3xl font-bold text-amber-800 bg-amber-50 border border-amber-200/80 px-4 py-2 rounded-2xl shrink-0 self-start"
              >
                {activeTopic.arabicTitle}
              </div>
            </div>

            {/* Key Points */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Temel İlkeler &amp; İpuçları
              </div>
              <ul className="space-y-2">
                {activeTopic.keyPoints.map((pt, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 bg-slate-50/80 border border-slate-200/70 rounded-xl px-3.5 py-2.5 leading-relaxed"
                  >
                    <CheckCircle2 size={15} className="text-emerald-600 shrink-0 mt-0.5" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Structured Comparison / Rule Table */}
            <div className="space-y-2 pt-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Özet Kural Tablosu
              </div>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-amber-50/70 border-b border-amber-200/70 text-[11px] font-bold uppercase tracking-wider text-amber-900">
                      <th className="py-2.5 px-3.5">{activeTopic.tableColumns[0]}</th>
                      <th className="py-2.5 px-3.5">{activeTopic.tableColumns[1]}</th>
                      <th className="py-2.5 px-3.5">{activeTopic.tableColumns[2]}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                    {activeTopic.tableRows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/60">
                        <td className="py-3 px-3.5 font-bold text-slate-900 align-top whitespace-nowrap">
                          {row.label}
                        </td>
                        <td className="py-3 px-3.5 align-top">
                          <div
                            dir="rtl"
                            lang="ar"
                            className="font-arabic text-lg sm:text-xl font-bold text-slate-900 leading-normal"
                          >
                            {row.arabicExample}
                          </div>
                          <div className="text-[11px] text-amber-800 font-medium mt-0.5">
                            {row.translit}
                          </div>
                        </td>
                        <td className="py-3 px-3.5 text-xs text-slate-600 leading-relaxed align-top">
                          {row.explanation}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* 2. Real Quranic Verse Examples */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-2xs space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <BookOpen size={16} className="text-amber-600" />
                <span>Kur&apos;an-ı Kerim&apos;den Gerçek Ayet Örnekleri</span>
              </h4>
              <span className="text-[11px] font-semibold text-slate-400">
                {activeTopic.quranExamples.length} ayet
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3">
              {activeTopic.quranExamples.map((ex, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-xl bg-amber-50/40 border border-amber-200/80 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="px-2.5 py-0.5 rounded-md bg-white border border-amber-200 text-amber-900 text-[11px] font-bold shrink-0">
                      {ex.reference}
                    </span>
                    {isStudent && aiEnabled && onAskAi && (
                      <button
                        type="button"
                        onClick={() =>
                          onAskAi({
                            arabic: ex.arabic,
                            turkish: ex.turkish,
                            contextSentence: `${activeTopic.title}: ${ex.highlightNote}`,
                          })
                        }
                        className="px-2.5 py-1 rounded-lg bg-white border border-amber-200 hover:bg-amber-100 text-amber-800 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Sparkles size={12} />
                        <span>Rahle AI</span>
                      </button>
                    )}
                  </div>
                  <p
                    dir="rtl"
                    lang="ar"
                    className="font-arabic text-2xl sm:text-3xl font-bold text-slate-900 leading-loose text-right"
                  >
                    {ex.arabic}
                  </p>
                  <p className="text-xs sm:text-sm text-slate-700 font-medium">{ex.turkish}</p>
                  <div className="px-3 py-2 rounded-lg bg-white/90 border border-amber-200/70 text-xs text-amber-950">
                    <span className="font-bold text-amber-800">Kural Analizi: </span>
                    {ex.highlightNote}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 3. Interactive Mini Exercises */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h4 className="text-sm sm:text-base font-bold text-slate-900">
                  Etkileşimli Kural Alıştırmaları ({activeTopic.exercises.length} Soru)
                </h4>
                <p className="text-xs text-slate-500">
                  Anında geri bildirim ve açıklamalarla konuyu pekiştir.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="px-3 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold tabular-nums">
                  Skor: {topicQuizStats.correct} / {topicQuizStats.total}
                </span>
                {topicQuizStats.answered > 0 && (
                  <button
                    type="button"
                    onClick={handleResetTopicQuiz}
                    className="px-2.5 py-1 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw size={12} />
                    <span>Sıfırla</span>
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-4">
              {activeTopic.exercises.map((ex, idx) => {
                const chosen = exerciseAnswers[ex.id];
                const isAnswered = chosen !== undefined;
                const isCorrect = chosen === ex.correctIndex;

                return (
                  <div
                    key={ex.id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/40 space-y-3"
                  >
                    <div className="flex items-start gap-2.5">
                      <span className="w-6 h-6 rounded-lg bg-amber-100 text-amber-900 text-xs font-bold flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                        {idx + 1}
                      </span>
                      <div className="space-y-1.5 flex-1">
                        <p className="text-xs sm:text-sm font-bold text-slate-900 leading-relaxed">
                          {ex.question}
                        </p>
                        {ex.arabicSnippet && (
                          <div
                            dir="rtl"
                            lang="ar"
                            className="font-arabic text-2xl font-bold text-amber-900 bg-white border border-amber-200/80 px-3.5 py-1.5 rounded-xl inline-block"
                          >
                            {ex.arabicSnippet}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {ex.options.map((opt, optIdx) => {
                        const isThisCorrect = optIdx === ex.correctIndex;
                        const isThisChosen = chosen === optIdx;
                        const letter = ['A', 'B', 'C', 'D'][optIdx];
                        return (
                          <button
                            key={optIdx}
                            type="button"
                            disabled={isAnswered}
                            onClick={() =>
                              setExerciseAnswers((prev) => ({ ...prev, [ex.id]: optIdx }))
                            }
                            className={`p-3 rounded-xl border text-left text-xs sm:text-sm font-semibold transition-all flex items-center justify-between gap-2 cursor-pointer disabled:cursor-default ${
                              isAnswered
                                ? isThisCorrect
                                  ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                                  : isThisChosen
                                  ? 'bg-rose-50 border-rose-400 text-rose-950'
                                  : 'bg-white border-slate-200 opacity-55'
                                : 'bg-white border-slate-200 hover:border-amber-400 hover:bg-amber-50/50 text-slate-800'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`w-6 h-6 rounded-md text-[11px] font-bold flex items-center justify-center shrink-0 ${
                                  isAnswered && isThisCorrect
                                    ? 'bg-emerald-600 text-white'
                                    : isAnswered && isThisChosen
                                    ? 'bg-rose-600 text-white'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {letter}
                              </span>
                              <span className="leading-snug">{opt}</span>
                            </div>
                            {isAnswered && isThisCorrect && (
                              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                            )}
                            {isAnswered && isThisChosen && !isThisCorrect && (
                              <XCircle size={16} className="text-rose-600 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {isAnswered && (
                      <div
                        className={`p-3 rounded-xl border text-xs leading-relaxed ${
                          isCorrect
                            ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                            : 'bg-amber-50 border-amber-200 text-amber-950'
                        }`}
                      >
                        <span className="font-bold">
                          {isCorrect ? 'Doğru! ' : 'Açıklama: '}
                        </span>
                        {ex.explanation}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 4. Student 5-Mode Launch OR Teacher Dispatch Panel */}
          {isStudent ? (
            <div className="bg-white rounded-2xl border border-amber-200 p-5 shadow-2xs space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Layers size={15} className="text-amber-600" />
                    <span>Bu Kuralın Pekiştirme Kartlarını 5 Modda Çalış</span>
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {activeTopic.practiceItems.length} seçili örnek doğrudan etkileşimli çalışma motorunda açılır.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {activeTopic.practiceItems.map((it) => (
                  <span
                    key={it.id}
                    className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200/80 text-xs inline-flex items-center gap-1.5"
                  >
                    <span dir="rtl" lang="ar" className="font-arabic text-base font-bold text-slate-900">
                      {it.arabic}
                    </span>
                    <span className="text-slate-600">{it.turkish}</span>
                  </span>
                ))}
              </div>

              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                {MODE_BUTTONS.map((btn) => (
                  <button
                    key={btn.mode}
                    type="button"
                    onClick={() =>
                      onLaunchGrammarSet?.(buildStudySetFromGrammarTopic(activeTopic), btn.mode)
                    }
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      btn.mode === 'eslestirme'
                        ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-xs'
                        : 'bg-slate-50 hover:bg-amber-50 border border-slate-200 hover:border-amber-300 text-slate-700 hover:text-amber-900'
                    }`}
                  >
                    {btn.icon}
                    <span>{btn.label}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-amber-200 p-5 shadow-2xs space-y-4">
              <div>
                <h4 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                  <Send size={15} className="text-amber-600" />
                  <span>Bu Kuralı Öğrencilere Çalışma Olarak Gönder</span>
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Seçili kuralın {activeTopic.practiceItems.length} pekiştirme örneği öğrenci ekranına 5
                  otomatik etkinlik modlu ödev olarak düşer.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'all' as const, label: 'Tüm Hafızlık Havuzu' },
                  { id: 'class' as const, label: 'Belirli Sınıflar' },
                  { id: 'student' as const, label: 'Tek Öğrenci' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTargetType(opt.id)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      targetType === opt.id
                        ? 'bg-amber-600 border-amber-600 text-white'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-amber-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {targetType === 'class' && (
                <div className="flex flex-wrap gap-1.5">
                  {classNamesList.length === 0 ? (
                    <span className="text-xs text-slate-500">Tanımlı Rahle sınıfı bulunamadı.</span>
                  ) : (
                    classNamesList.map((cls) => {
                      const active = targetClasses.includes(cls);
                      return (
                        <button
                          key={cls}
                          type="button"
                          onClick={() =>
                            setTargetClasses((prev) =>
                              prev.includes(cls) ? prev.filter((c) => c !== cls) : [...prev, cls]
                            )
                          }
                          className={`px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                            active
                              ? 'bg-amber-100 border-amber-400 text-amber-900'
                              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {cls.replace('_', '')}
                        </button>
                      );
                    })
                  )}
                </div>
              )}

              {targetType === 'student' && (
                <select
                  value={targetStudent}
                  onChange={(e) => setTargetStudent(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm outline-none focus:border-amber-500"
                >
                  <option value="">Öğrenci seçin...</option>
                  {allStudentsRoster.map((s) => (
                    <option key={s.name} value={s.name}>
                      {s.name} ({s.className.replace('_', '')})
                    </option>
                  ))}
                </select>
              )}

              <input
                type="text"
                value={teacherNote}
                onChange={(e) => setTeacherNote(e.target.value)}
                placeholder="İsteğe bağlı hoca notu (ör. Önce kural tablosunu okuyun, sonra Çoktan Seçmeli çözün)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-amber-500 outline-none text-xs sm:text-sm"
              />

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={
                    assigning ||
                    (targetType === 'class' && targetClasses.length === 0) ||
                    (targetType === 'student' && !targetStudent)
                  }
                  onClick={handleTeacherDispatch}
                  className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  <Send size={14} />
                  <span>{assigning ? 'Gönderiliyor...' : 'Kural Çalışmasını Gönder'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
