import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Brain,
  CheckCircle2,
  FlipHorizontal2,
  HelpCircle,
  Layers,
  Lightbulb,
  Link2,
  PenLine,
  RotateCcw,
  Sparkles,
  Wand2,
  XCircle,
} from 'lucide-react';
import {
  ArabicStudentProgressRecord,
  ArabicStudyEntry,
  ArabicStudyMode,
  ArabicStudyReport,
  ArabicStudySet,
} from '../../types/rahleArabic';
import { ARABIC_STUDY_MODE_META, RAHLE_ARABIC_PRESET_SETS } from '../../data/rahleArabicPresets';
import { buildArabicStudyReport, normalizeArabicKey } from '../../utils/rahleArabicService';

interface RahleArabicStudyEngineProps {
  studySet: ArabicStudySet;
  initialMode: ArabicStudyMode;
  studentRecord: ArabicStudentProgressRecord;
  onCompleteSession: (
    report: ArabicStudyReport,
    wordOutcomes: { entry: ArabicStudyEntry; correctDelta: number; wrongDelta: number }[]
  ) => Promise<void> | void;
  onAskAi: (word: { arabic: string; turkish?: string; contextSentence?: string }) => void;
  onOpenPersonalPackGenerator: () => void;
  onExit: () => void;
}

const MODE_ORDER: ArabicStudyMode[] = [
  'eslestirme',
  'bosluk',
  'coktan_secmeli',
  'flashcard',
  'akilli_tekrar',
];

const MODE_ICON_MAP: Record<ArabicStudyMode, React.ReactNode> = {
  eslestirme: <Link2 size={14} />,
  bosluk: <PenLine size={14} />,
  coktan_secmeli: <HelpCircle size={14} />,
  flashcard: <FlipHorizontal2 size={14} />,
  akilli_tekrar: <Brain size={14} />,
};

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function normalizeTurkishAnswer(text: string): string {
  return String(text || '')
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/[.,!?;:'"()\-_]/g, '')
    .replace(/\s+/g, ' ');
}

function maskWordInSentence(sentence: string, targetWord: string): { masked: string; didMask: boolean } {
  const normTarget = normalizeArabicKey(targetWord);
  if (!sentence || !normTarget) return { masked: sentence, didMask: false };
  const tokens = sentence.split(/\s+/);
  let didMask = false;
  const maskedTokens = tokens.map((tok) => {
    if (didMask) return tok;
    const normTok = normalizeArabicKey(tok.replace(/[.,،؛؟!()«»"']/g, ''));
    if (normTok && (normTok === normTarget || normTok.includes(normTarget) || normTarget.includes(normTok))) {
      didMask = true;
      return '________';
    }
    return tok;
  });
  return { masked: maskedTokens.join(' '), didMask };
}

export const RahleArabicStudyEngine: React.FC<RahleArabicStudyEngineProps> = ({
  studySet,
  initialMode,
  studentRecord,
  onCompleteSession,
  onAskAi,
  onOpenPersonalPackGenerator,
  onExit,
}) => {
  const [mode, setMode] = useState<ArabicStudyMode>(initialMode);
  const [sessionLimit, setSessionLimit] = useState<'15' | '25' | 'all'>(() =>
    studySet.items.length > 25 ? '15' : 'all'
  );
  const [sessionSeed, setSessionSeed] = useState(0);
  const [completedReport, setCompletedReport] = useState<ArabicStudyReport | null>(null);
  const [savingReport, setSavingReport] = useState(false);

  // Per-entry session tracking
  const outcomesRef = useRef<
    Map<string, { entry: ArabicStudyEntry; correctDelta: number; wrongDelta: number }>
  >(new Map());

  const recordOutcome = (entry: ArabicStudyEntry, isCorrect: boolean) => {
    const key = normalizeArabicKey(entry.arabic) || entry.id;
    const prev = outcomesRef.current.get(key) || { entry, correctDelta: 0, wrongDelta: 0 };
    outcomesRef.current.set(key, {
      entry,
      correctDelta: prev.correctDelta + (isCorrect ? 1 : 0),
      wrongDelta: prev.wrongDelta + (isCorrect ? 0 : 1),
    });
  };

  // Fallback distractor pool if teacher created a small set (< 4 items)
  const fallbackPool = useMemo<ArabicStudyEntry[]>(() => {
    const list: ArabicStudyEntry[] = [];
    RAHLE_ARABIC_PRESET_SETS.forEach((s) => list.push(...s.items));
    return list;
  }, []);

  // Smart Review prioritized order
  const smartOrderedEntries = useMemo(() => {
    const stats = studentRecord.wordStats || {};
    return [...studySet.items].sort((a, b) => {
      const statA = stats[normalizeArabicKey(a.arabic) || a.id];
      const statB = stats[normalizeArabicKey(b.arabic) || b.id];
      const scoreA = (Number(statA?.wrongCount) || 0) * 3 - (Number(statA?.correctCount) || 0);
      const scoreB = (Number(statB?.wrongCount) || 0) * 3 - (Number(statB?.correctCount) || 0);
      return scoreB - scoreA;
    });
  }, [studySet.items, studentRecord.wordStats]);

  // Effective session items (supports comfortable 15 / 25 / full rounds on 50-word packs)
  const effectiveItems = useMemo(() => {
    const maxCount =
      sessionLimit === 'all'
        ? studySet.items.length
        : Math.min(studySet.items.length, Number(sessionLimit));
    if (mode === 'akilli_tekrar') {
      return smartOrderedEntries.slice(0, maxCount);
    }
    if (maxCount >= studySet.items.length) {
      return [...studySet.items];
    }
    return shuffleArray(studySet.items).slice(0, maxCount);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studySet.id, studySet.items, mode, sessionLimit, sessionSeed, smartOrderedEntries]);

  // Mode-specific states
  // 1. Matching
  const matchRounds = useMemo(() => {
    const items = shuffleArray(effectiveItems);
    const chunkSize = items.length <= 6 ? items.length : items.length <= 10 ? 5 : 6;
    const rounds: ArabicStudyEntry[][] = [];
    for (let i = 0; i < items.length; i += chunkSize) {
      rounds.push(items.slice(i, i + chunkSize));
    }
    return rounds;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveItems, mode, sessionSeed]);

  const [matchRoundIdx, setMatchRoundIdx] = useState(0);
  const [selectedArId, setSelectedArId] = useState<string | null>(null);
  const [selectedTrId, setSelectedTrId] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [wrongFlashPair, setWrongFlashPair] = useState<{ ar: string; tr: string } | null>(null);

  const currentMatchRound = matchRounds[matchRoundIdx] || [];
  const shuffledMatchArabic = useMemo(
    () => shuffleArray(currentMatchRound),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [matchRoundIdx, matchRounds]
  );
  const shuffledMatchTurkish = useMemo(
    () => shuffleArray(currentMatchRound),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [matchRoundIdx, matchRounds]
  );

  // 2. Fill-in-the-blank & 3. Multiple choice & 4. Flashcard & 5. Smart review shared queue
  const activeQueue = useMemo(() => {
    if (mode === 'akilli_tekrar') return effectiveItems;
    if (mode === 'flashcard') return [...effectiveItems];
    return shuffleArray(effectiveItems);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveItems, mode, sessionSeed]);

  const [qIndex, setQIndex] = useState(0);
  const [blankInput, setBlankInput] = useState('');
  const [blankStatus, setBlankStatus] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [selectedMcqId, setSelectedMcqId] = useState<string | null>(null);
  const [isCardFlipped, setIsCardFlipped] = useState(false);

  const resetSession = (targetMode: ArabicStudyMode, nextLimit?: '15' | '25' | 'all') => {
    setMode(targetMode);
    if (nextLimit) setSessionLimit(nextLimit);
    setSessionSeed((s) => s + 1);
    setCompletedReport(null);
    outcomesRef.current = new Map();
    setMatchRoundIdx(0);
    setSelectedArId(null);
    setSelectedTrId(null);
    setMatchedIds([]);
    setWrongFlashPair(null);
    setQIndex(0);
    setBlankInput('');
    setBlankStatus('idle');
    setSelectedMcqId(null);
    setIsCardFlipped(false);
  };

  useEffect(() => {
    const defaultLimit: '15' | '25' | 'all' = studySet.items.length > 25 ? '15' : 'all';
    resetSession(initialMode, defaultLimit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studySet.id, initialMode]);

  const finishSession = async () => {
    const outcomes = Array.from(outcomesRef.current.values());
    const correctCount = outcomes.reduce((acc, o) => acc + o.correctDelta, 0);
    const wrongCount = outcomes.reduce((acc, o) => acc + o.wrongDelta, 0);
    const sessionWordMistakes: Record<string, { arabic: string; turkish: string; wrongCount: number }> = {};
    outcomes.forEach((o) => {
      if (o.wrongDelta > 0) {
        const key = normalizeArabicKey(o.entry.arabic) || o.entry.id;
        sessionWordMistakes[key] = {
          arabic: o.entry.arabic,
          turkish: o.entry.turkish,
          wrongCount: o.wrongDelta,
        };
      }
    });

    const report = buildArabicStudyReport({
      setId: studySet.id,
      setTitle: studySet.title,
      mode,
      totalWords: effectiveItems.length,
      correctCount,
      wrongCount,
      sessionWordMistakes,
    });

    setCompletedReport(report);
    setSavingReport(true);
    try {
      await onCompleteSession(report, outcomes);
    } finally {
      setSavingReport(false);
    }
  };

  // Matching resolution
  useEffect(() => {
    if (mode !== 'eslestirme' || !selectedArId || !selectedTrId) return;
    const arItem = currentMatchRound.find((it) => it.id === selectedArId);
    if (!arItem) return;

    if (selectedArId === selectedTrId) {
      recordOutcome(arItem, true);
      const nextMatched = [...matchedIds, selectedArId];
      setMatchedIds(nextMatched);
      setSelectedArId(null);
      setSelectedTrId(null);

      if (nextMatched.length === currentMatchRound.length) {
        setTimeout(() => {
          if (matchRoundIdx + 1 < matchRounds.length) {
            setMatchRoundIdx((r) => r + 1);
            setMatchedIds([]);
          } else {
            void finishSession();
          }
        }, 450);
      }
    } else {
      recordOutcome(arItem, false);
      setWrongFlashPair({ ar: selectedArId, tr: selectedTrId });
      setTimeout(() => {
        setWrongFlashPair(null);
        setSelectedArId(null);
        setSelectedTrId(null);
      }, 550);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedArId, selectedTrId]);

  const currentEntry = activeQueue[qIndex] || null;

  // Distractor options for MCQ, Blank tiles & Smart Review
  const currentOptions = useMemo(() => {
    if (!currentEntry) return [];
    const seen = new Set<string>([normalizeArabicKey(currentEntry.arabic)]);
    const candidates: ArabicStudyEntry[] = [];
    const sameSet = shuffleArray(studySet.items.filter((it) => it.id !== currentEntry.id));
    for (const item of sameSet) {
      const k = normalizeArabicKey(item.arabic);
      if (!seen.has(k)) {
        seen.add(k);
        candidates.push(item);
      }
      if (candidates.length >= 3) break;
    }
    if (candidates.length < 3) {
      for (const item of shuffleArray(fallbackPool)) {
        const k = normalizeArabicKey(item.arabic);
        if (!seen.has(k)) {
          seen.add(k);
          candidates.push(item);
        }
        if (candidates.length >= 3) break;
      }
    }
    return shuffleArray([currentEntry, ...candidates]);
  }, [currentEntry, studySet.items, fallbackPool]);

  const mcqDirection: 'ar_to_tr' | 'tr_to_ar' =
    mode === 'akilli_tekrar' ? 'ar_to_tr' : qIndex % 2 === 0 ? 'ar_to_tr' : 'tr_to_ar';

  const blankPrompt = useMemo(() => {
    if (!currentEntry) return { mode: 'meaning' as const, maskedSentence: '', targetToken: '' };
    if (currentEntry.exampleArabic) {
      const maskedRes = maskWordInSentence(currentEntry.exampleArabic, currentEntry.arabic);
      if (maskedRes.didMask) {
        return {
          mode: 'context' as const,
          maskedSentence: maskedRes.masked,
          targetToken: currentEntry.arabic,
        };
      }
    }
    return {
      mode: 'meaning' as const,
      maskedSentence: '',
      targetToken: currentEntry.arabic,
    };
  }, [currentEntry]);

  const checkBlankAnswer = (submitted?: string) => {
    if (!currentEntry || blankStatus !== 'idle') return;
    const raw = (submitted ?? blankInput).trim();
    if (!raw) return;

    const normSubmittedAr = normalizeArabicKey(raw);
    const normTargetAr = normalizeArabicKey(currentEntry.arabic);
    const normSubmittedTr = normalizeTurkishAnswer(raw);
    const normTranslit = normalizeTurkishAnswer(currentEntry.transliteration || '');

    const isCorrect =
      (normSubmittedAr.length > 0 && normSubmittedAr === normTargetAr) ||
      (normTranslit.length > 0 && normSubmittedTr === normTranslit);

    setBlankInput(raw);
    setBlankStatus(isCorrect ? 'correct' : 'wrong');
    recordOutcome(currentEntry, isCorrect);
  };

  const advanceQueue = () => {
    if (qIndex + 1 < activeQueue.length) {
      setQIndex((i) => i + 1);
      setBlankInput('');
      setBlankStatus('idle');
      setSelectedMcqId(null);
      setIsCardFlipped(false);
    } else {
      void finishSession();
    }
  };

  const handleSelectMcq = (optionId: string) => {
    if (!currentEntry || selectedMcqId !== null) return;
    setSelectedMcqId(optionId);
    const isCorrect = optionId === currentEntry.id;
    recordOutcome(currentEntry, isCorrect);
  };

  const handleFlashcardDecision = (knewIt: boolean) => {
    if (!currentEntry) return;
    recordOutcome(currentEntry, knewIt);
    advanceQueue();
  };

  const progressRatio =
    mode === 'eslestirme'
      ? Math.round(
          ((matchRoundIdx * (matchRounds[0]?.length || 1) + matchedIds.length) /
            Math.max(1, effectiveItems.length)) *
            100
        )
      : Math.round(((qIndex + (completedReport ? 1 : 0)) / Math.max(1, activeQueue.length)) * 100);

  return (
    <div className="space-y-4">
      {/* Top Navigation & Mode Switcher */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onExit}
              className="px-3 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <ArrowLeft size={14} />
              <span>Listeler</span>
            </button>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">{studySet.title}</h3>
              <p className="text-xs text-slate-500 tabular-nums">
                {effectiveItems.length}
                {effectiveItems.length < studySet.items.length ? ` / ${studySet.items.length}` : ''} öğe •{' '}
                {ARABIC_STUDY_MODE_META[mode].label}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              onAskAi(
                currentEntry
                  ? {
                      arabic: currentEntry.arabic,
                      turkish: currentEntry.turkish,
                      contextSentence: currentEntry.exampleArabic,
                    }
                  : { arabic: studySet.items[0]?.arabic || '', turkish: studySet.items[0]?.turkish }
              )
            }
            className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <Sparkles size={14} className="text-amber-600" />
            <span>Rahle AI ile İncele</span>
          </button>
        </div>

        {/* 5-Mode Switcher Strip + Optional Session Size for Large Packs */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 pt-1 border-t border-slate-100">
          <div className="flex flex-wrap gap-1.5">
            {MODE_ORDER.map((m) => {
              const active = mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => resetSession(m)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    active
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'bg-slate-50 text-slate-600 hover:bg-amber-50 hover:text-amber-800 border border-slate-200/70'
                  }`}
                >
                  {MODE_ICON_MAP[m]}
                  <span>{ARABIC_STUDY_MODE_META[m].shortLabel}</span>
                </button>
              );
            })}
          </div>

          {studySet.items.length > 15 && (
            <div className="inline-flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-xl p-1 self-start md:self-auto shrink-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1.5">
                Tur:
              </span>
              {(
                [
                  { id: '15' as const, label: '15' },
                  ...(studySet.items.length > 25 ? [{ id: '25' as const, label: '25' }] : []),
                  { id: 'all' as const, label: `Tümü (${studySet.items.length})` },
                ]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => resetSession(mode, opt.id)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold tabular-nums transition-colors cursor-pointer ${
                    sessionLimit === opt.id
                      ? 'bg-amber-600 text-white'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Progress Bar */}
        {!completedReport && (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 tabular-nums">
              <span>
                {mode === 'eslestirme'
                  ? `Tur ${matchRoundIdx + 1} / ${matchRounds.length}`
                  : `Soru ${Math.min(qIndex + 1, activeQueue.length)} / ${activeQueue.length}`}
              </span>
              <span className="text-amber-700">%{Math.min(100, progressRatio)}</span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-amber-500 rounded-full transition-all duration-300"
                style={{ width: `${Math.min(100, Math.max(4, progressRatio))}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* =================================================================== */}
      {/* END-OF-STUDY REPORT CARD                                            */}
      {/* =================================================================== */}
      {completedReport ? (
        <div className="bg-white rounded-2xl border border-amber-200 shadow-sm overflow-hidden">
          <div className="px-6 py-5 bg-gradient-to-r from-amber-50 via-white to-amber-50/70 border-b border-amber-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-amber-600 text-white flex items-center justify-center shadow-sm">
                <Award size={22} />
              </div>
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-amber-700">
                  Çalışma Sonuç Raporu
                </div>
                <h4 className="text-base sm:text-lg font-bold text-slate-900">
                  {studySet.title} — {ARABIC_STUDY_MODE_META[completedReport.mode].shortLabel}
                </h4>
              </div>
            </div>
            <span className="px-3 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold inline-flex items-center gap-1.5 self-start sm:self-center">
              <CheckCircle2 size={14} />
              <span>{savingReport ? 'Kaydediliyor...' : 'Rapor Kaydedildi'}</span>
            </span>
          </div>

          <div className="p-6 space-y-5">
            {/* KPI 4-Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center">
                <div className="text-[11px] font-semibold text-slate-500">Toplam Kelime</div>
                <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                  {completedReport.totalWords}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 text-center">
                <div className="text-[11px] font-semibold text-emerald-700">Doğru</div>
                <div className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
                  {completedReport.correctCount}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-rose-50/70 border border-rose-200 text-center">
                <div className="text-[11px] font-semibold text-rose-700">Yanlış</div>
                <div className="text-2xl font-bold text-rose-700 mt-1 tabular-nums">
                  {completedReport.wrongCount}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-center">
                <div className="text-[11px] font-semibold text-amber-800">Başarı</div>
                <div className="text-2xl font-bold text-amber-700 mt-1 tabular-nums">
                  %{completedReport.successPercent}
                </div>
              </div>
            </div>

            {/* Most Confused Words */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  En Çok Karıştırılanlar
                </span>
                {completedReport.mostConfused.length > 0 && (
                  <span className="text-[11px] text-slate-500">
                    Kök ve ayet analizi için kelimenin üzerine tıkla
                  </span>
                )}
              </div>
              {completedReport.mostConfused.length === 0 ? (
                <p className="text-sm text-emerald-700 font-medium">
                  Hatasız tamamladın — bu oturumda karıştırılan kelime yok.
                </p>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  {completedReport.mostConfused.map((w, idx) => (
                    <React.Fragment key={`${w.arabic}-${idx}`}>
                      <button
                        type="button"
                        onClick={() => onAskAi({ arabic: w.arabic, turkish: w.turkish })}
                        className="px-3 py-1.5 rounded-xl bg-white border border-rose-200 hover:border-amber-400 hover:bg-amber-50 transition-colors inline-flex items-center gap-2 cursor-pointer"
                      >
                        <span dir="rtl" lang="ar" className="font-arabic text-xl font-bold text-slate-900">
                          {w.arabic}
                        </span>
                        <span className="text-xs text-slate-600">{w.turkish.split(',')[0]}</span>
                        <Sparkles size={12} className="text-amber-600" />
                      </button>
                      {idx < completedReport.mostConfused.length - 1 && (
                        <span className="text-slate-400 font-bold">-</span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              )}
            </div>

            {/* Recommendation */}
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3">
              <Lightbulb size={18} className="text-amber-600 shrink-0 mt-0.5" />
              <div className="text-sm text-amber-950 leading-relaxed">
                <span className="font-bold">Öneri: </span>
                {completedReport.recommendation}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={onOpenPersonalPackGenerator}
                className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shadow-xs cursor-pointer"
              >
                <Wand2 size={15} />
                <span>Rahle AI ile Kişisel Paket Oluştur</span>
              </button>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => resetSession(mode)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw size={14} />
                  <span>Tekrar Çalış</span>
                </button>
                <button
                  type="button"
                  onClick={onExit}
                  className="px-3.5 py-2 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Layers size={14} />
                  <span>Listelere Dön</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ================================================================= */
        /* ACTIVE STUDY MODES                                                */
        /* ================================================================= */
        <>
          {/* MODE 1: ESLESTIRME */}
          {mode === 'eslestirme' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs sm:text-sm text-slate-600">
                  Soldan bir <strong className="text-slate-900">Arapça</strong> ifade, sağdan onun{' '}
                  <strong className="text-slate-900">Türkçe</strong> karşılığını seçerek eşleştir.
                </p>
                <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-lg tabular-nums shrink-0">
                  {matchedIds.length} / {currentMatchRound.length} eşleşti
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Arabic Column */}
                <div className="space-y-2.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                    Arapça İfade
                  </div>
                  {shuffledMatchArabic.map((item) => {
                    const isMatched = matchedIds.includes(item.id);
                    const isSelected = selectedArId === item.id;
                    const isWrong = wrongFlashPair?.ar === item.id;
                    return (
                      <div
                        key={item.id}
                        className={`rounded-xl border transition-all flex items-center justify-between gap-2 px-3.5 py-3 ${
                          isMatched
                            ? 'bg-emerald-50 border-emerald-200 opacity-60'
                            : isWrong
                            ? 'bg-rose-50 border-rose-400 ring-2 ring-rose-300/40'
                            : isSelected
                            ? 'bg-amber-50 border-amber-500 ring-2 ring-amber-400/30'
                            : 'bg-white border-slate-200 hover:border-amber-300'
                        }`}
                      >
                        <button
                          type="button"
                          disabled={isMatched}
                          onClick={() => setSelectedArId(item.id)}
                          className="flex-1 text-right cursor-pointer disabled:cursor-default"
                        >
                          <div
                            dir="rtl"
                            lang="ar"
                            className="font-arabic text-2xl font-bold text-slate-900 leading-normal"
                          >
                            {item.arabic}
                          </div>
                          {item.transliteration && (
                            <div className="text-[11px] text-slate-400 mt-0.5 text-right">
                              {item.transliteration}
                            </div>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onAskAi({
                              arabic: item.arabic,
                              turkish: item.turkish,
                              contextSentence: item.exampleArabic,
                            });
                          }}
                          title="Rahle AI ile kök ve ayet incele"
                          className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 hover:bg-amber-100 inline-flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Sparkles size={14} />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Turkish Column */}
                <div className="space-y-2.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    Türkçe Anlam
                  </div>
                  {shuffledMatchTurkish.map((item) => {
                    const isMatched = matchedIds.includes(item.id);
                    const isSelected = selectedTrId === item.id;
                    const isWrong = wrongFlashPair?.tr === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={isMatched}
                        onClick={() => setSelectedTrId(item.id)}
                        className={`w-full text-left rounded-xl border px-4 py-3.5 text-sm font-semibold transition-all cursor-pointer disabled:cursor-default flex items-center justify-between gap-2 ${
                          isMatched
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700 opacity-60'
                            : isWrong
                            ? 'bg-rose-50 border-rose-400 text-rose-800 ring-2 ring-rose-300/40'
                            : isSelected
                            ? 'bg-amber-50 border-amber-500 text-amber-900 ring-2 ring-amber-400/30'
                            : 'bg-white border-slate-200 text-slate-800 hover:border-amber-300'
                        }`}
                      >
                        <span>{item.turkish}</span>
                        {isMatched && <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* MODE 2: BOSLUK DOLDURMA */}
          {mode === 'bosluk' && currentEntry && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-700">
                    {blankPrompt.mode === 'context'
                      ? 'Ayet / Cümle Boşluğunu Tamamla'
                      : 'Anlama Karşılık Gelen Arapça İfadeyi Tamamla'}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {currentEntry.root && (
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 inline-flex items-center gap-1.5">
                        <span>Kök:</span>
                        <span dir="rtl" lang="ar" className="font-arabic text-sm font-bold">
                          {currentEntry.root}
                        </span>
                      </span>
                    )}
                    {currentEntry.frequency && currentEntry.frequency > 0 && (
                      <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 tabular-nums">
                        Kur&apos;an&apos;da ~{currentEntry.frequency}×
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-2.5 text-center">
                  {blankPrompt.mode === 'context' ? (
                    <>
                      <p
                        dir="rtl"
                        lang="ar"
                        className="font-arabic text-2xl sm:text-3xl font-bold text-slate-900 leading-loose"
                      >
                        {blankPrompt.maskedSentence}
                      </p>
                      {currentEntry.exampleTurkish && (
                        <p className="text-xs sm:text-sm text-slate-600">{currentEntry.exampleTurkish}</p>
                      )}
                      <div className="inline-block px-3 py-1 rounded-lg bg-white border border-amber-200 text-xs font-semibold text-amber-900">
                        Aranan anlam: {currentEntry.turkish}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="text-lg sm:text-xl font-bold text-slate-900">
                        “{currentEntry.turkish}”
                      </div>
                      <p className="text-xs text-slate-500">
                        Yukarıdaki anlamı karşılayan Arapça ifadeyi yaz veya aşağıdaki kelime kutularından seç.
                      </p>
                    </>
                  )}
                </div>
              </div>

              {/* Input + Check */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  checkBlankAnswer();
                }}
                className="flex flex-col sm:flex-row gap-2"
              >
                <input
                  type="text"
                  dir="auto"
                  disabled={blankStatus !== 'idle'}
                  value={blankInput}
                  onChange={(e) => setBlankInput(e.target.value)}
                  placeholder="Arapça yaz (harekesiz kabul edilir) veya okunuşunu gir..."
                  className="flex-1 px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-amber-500 outline-none text-base font-medium text-slate-900 disabled:opacity-70"
                />
                {blankStatus === 'idle' && (
                  <button
                    type="submit"
                    disabled={!blankInput.trim()}
                    className="px-5 py-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    Kontrol Et
                  </button>
                )}
              </form>

              {/* Clickable Arabic Word Tiles (No Arabic keyboard required!) */}
              <div className="space-y-2">
                <div className="text-[11px] font-semibold text-slate-500">
                  Hızlı Seçim Kutuları (Arapça klavye gerekmeden tıkla):
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {currentOptions.map((opt) => {
                    const isCorrectOpt = opt.id === currentEntry.id;
                    const isPicked =
                      blankStatus !== 'idle' &&
                      normalizeArabicKey(blankInput) === normalizeArabicKey(opt.arabic);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={blankStatus !== 'idle'}
                        onClick={() => checkBlankAnswer(opt.arabic)}
                        className={`p-3 rounded-xl border text-center transition-all cursor-pointer disabled:cursor-default ${
                          blankStatus !== 'idle'
                            ? isCorrectOpt
                              ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                              : isPicked
                              ? 'bg-rose-50 border-rose-400 text-rose-900'
                              : 'bg-slate-50 border-slate-200 opacity-50'
                            : 'bg-white border-slate-200 hover:border-amber-400 hover:bg-amber-50/50'
                        }`}
                      >
                        <span
                          dir="rtl"
                          lang="ar"
                          className="font-arabic text-2xl font-bold text-slate-900 block leading-normal"
                        >
                          {opt.arabic}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Feedback & Next */}
              {blankStatus !== 'idle' && (
                <div
                  className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    blankStatus === 'correct'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-rose-50 border-rose-200 text-rose-900'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {blankStatus === 'correct' ? (
                      <CheckCircle2 size={20} className="text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle size={20} className="text-rose-600 shrink-0 mt-0.5" />
                    )}
                    <div className="text-sm">
                      <div className="font-bold">
                        {blankStatus === 'correct' ? 'Harika! Doğru tamamladın.' : 'Doğru cevap:'}
                      </div>
                      <div className="flex items-center gap-2 flex-wrap mt-1">
                        <span dir="rtl" lang="ar" className="font-arabic text-xl font-bold">
                          {currentEntry.arabic}
                        </span>
                        <span className="text-xs opacity-85">({currentEntry.turkish})</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onAskAi({
                          arabic: currentEntry.arabic,
                          turkish: currentEntry.turkish,
                          contextSentence: currentEntry.exampleArabic,
                        })
                      }
                      className="px-3 py-2 rounded-xl bg-white border border-amber-200 text-amber-800 hover:bg-amber-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles size={13} />
                      <span>Rahle AI</span>
                    </button>
                    <button
                      type="button"
                      onClick={advanceQueue}
                      className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>{qIndex + 1 < activeQueue.length ? 'Sonraki' : 'Raporu Gör'}</span>
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* MODE 3: COKTAN SECMELI & MODE 5: AKILLI TEKRAR */}
          {(mode === 'coktan_secmeli' || mode === 'akilli_tekrar') && currentEntry && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5">
              {mode === 'akilli_tekrar' && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2 text-xs text-amber-950">
                    <Brain size={16} className="text-amber-600 shrink-0" />
                    <span>
                      <strong>Akıllı Tekrar:</strong> Daha önce yanlış yaptığın veya karıştırdığın kelimeler
                      öncelikli olarak karşına çıkar.
                    </span>
                  </div>
                  {(() => {
                    const stat =
                      studentRecord.wordStats?.[normalizeArabicKey(currentEntry.arabic) || currentEntry.id];
                    const wCount = Number(stat?.wrongCount) || 0;
                    return wCount > 0 ? (
                      <span className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-800 text-[11px] font-bold tabular-nums self-start sm:self-center shrink-0">
                        Öncelikli • {wCount} kez karıştırıldı
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-lg bg-white border border-amber-200 text-amber-800 text-[11px] font-semibold self-start sm:self-center shrink-0">
                        Pekiştirme Kelimesi
                      </span>
                    );
                  })()}
                </div>
              )}

              {/* Prompt Box */}
              <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-2 relative">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {mcqDirection === 'ar_to_tr'
                    ? 'Aşağıdaki Arapça ifadenin Türkçe anlamı hangisidir?'
                    : 'Aşağıdaki Türkçe anlamın Arapça karşılığı hangisidir?'}
                </div>

                {mcqDirection === 'ar_to_tr' ? (
                  <div className="space-y-1">
                    <div
                      dir="rtl"
                      lang="ar"
                      className="font-arabic text-3xl sm:text-4xl font-bold text-slate-900 leading-relaxed"
                    >
                      {currentEntry.arabic}
                    </div>
                    {currentEntry.transliteration && (
                      <div className="text-xs text-slate-500">{currentEntry.transliteration}</div>
                    )}
                  </div>
                ) : (
                  <div className="text-xl sm:text-2xl font-bold text-slate-900 py-2">
                    {currentEntry.turkish}
                  </div>
                )}

                {(currentEntry.root || (currentEntry.frequency && currentEntry.frequency > 0)) && (
                  <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                    {currentEntry.root && (
                      <span className="px-2.5 py-0.5 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-slate-600 inline-flex items-center gap-1">
                        <span>Kök:</span>
                        <span dir="rtl" lang="ar" className="font-arabic text-sm font-bold text-amber-800">
                          {currentEntry.root}
                        </span>
                      </span>
                    )}
                    {currentEntry.frequency && currentEntry.frequency > 0 && (
                      <span className="px-2.5 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800 tabular-nums">
                        Kur&apos;an&apos;da ~{currentEntry.frequency}×
                      </span>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() =>
                    onAskAi({
                      arabic: currentEntry.arabic,
                      turkish: currentEntry.turkish,
                      contextSentence: currentEntry.exampleArabic,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white border border-amber-200 text-amber-800 hover:bg-amber-50 text-[11px] font-semibold mt-2 cursor-pointer"
                >
                  <Sparkles size={12} className="text-amber-600" />
                  <span>Rahle AI Kök &amp; Ayet</span>
                </button>
              </div>

              {/* 4 Options */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {currentOptions.map((opt, idx) => {
                  const isCorrectOpt = opt.id === currentEntry.id;
                  const isPicked = selectedMcqId === opt.id;
                  const answered = selectedMcqId !== null;
                  const letter = ['A', 'B', 'C', 'D'][idx] || String(idx + 1);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={answered}
                      onClick={() => handleSelectMcq(opt.id)}
                      className={`p-4 rounded-xl border text-left transition-all flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default ${
                        answered
                          ? isCorrectOpt
                            ? 'bg-emerald-50 border-emerald-400 text-emerald-950 ring-1 ring-emerald-400/30'
                            : isPicked
                            ? 'bg-rose-50 border-rose-400 text-rose-950'
                            : 'bg-slate-50 border-slate-200 opacity-55'
                          : 'bg-white border-slate-200 hover:border-amber-400 hover:bg-amber-50/40'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <span
                          className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 ${
                            answered && isCorrectOpt
                              ? 'bg-emerald-600 text-white'
                              : answered && isPicked
                              ? 'bg-rose-600 text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {letter}
                        </span>
                        {mcqDirection === 'ar_to_tr' ? (
                          <span className="text-sm font-semibold text-slate-900 leading-snug">
                            {opt.turkish}
                          </span>
                        ) : (
                          <span
                            dir="rtl"
                            lang="ar"
                            className="font-arabic text-2xl font-bold text-slate-900 leading-normal flex-1 text-right"
                          >
                            {opt.arabic}
                          </span>
                        )}
                      </div>
                      {answered && isCorrectOpt && (
                        <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
                      )}
                      {answered && isPicked && !isCorrectOpt && (
                        <XCircle size={18} className="text-rose-600 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Example & Next */}
              {selectedMcqId !== null && (
                <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-slate-600 space-y-1">
                    {currentEntry.exampleArabic && (
                      <div
                        dir="rtl"
                        lang="ar"
                        className="font-arabic text-lg text-slate-900 leading-relaxed"
                      >
                        {currentEntry.exampleArabic}
                      </div>
                    )}
                    {currentEntry.exampleTurkish && <div>{currentEntry.exampleTurkish}</div>}
                  </div>
                  <button
                    type="button"
                    onClick={advanceQueue}
                    className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
                  >
                    <span>{qIndex + 1 < activeQueue.length ? 'Sonraki Soru' : 'Raporu Gör'}</span>
                    <ArrowRight size={15} />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* MODE 4: FLASHCARD */}
          {mode === 'flashcard' && currentEntry && (
            <div className="space-y-4">
              <div
                role="button"
                tabIndex={0}
                onClick={() => setIsCardFlipped((f) => !f)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setIsCardFlipped((f) => !f);
                  }
                }}
                className={`rounded-2xl border-2 p-7 sm:p-10 min-h-[270px] flex flex-col items-center justify-center text-center transition-all cursor-pointer select-none shadow-xs ${
                  isCardFlipped
                    ? 'bg-amber-50/70 border-amber-300'
                    : 'bg-white border-slate-200 hover:border-amber-300'
                }`}
              >
                {!isCardFlipped ? (
                  <div className="space-y-3 w-full max-w-xl">
                    <span className="inline-block px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-bold uppercase tracking-wider">
                      Ön Yüz • Çevirmek için tıkla
                    </span>
                    <div
                      dir="rtl"
                      lang="ar"
                      className="font-arabic text-4xl sm:text-5xl font-bold text-slate-900 leading-relaxed py-2"
                    >
                      {currentEntry.arabic}
                    </div>
                    {(currentEntry.root || (currentEntry.frequency && currentEntry.frequency > 0)) && (
                      <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-slate-500">
                        {currentEntry.root && (
                          <span className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 inline-flex items-center gap-1.5">
                            <span>Kök:</span>
                            <span dir="rtl" lang="ar" className="font-arabic text-base font-bold text-amber-800">
                              {currentEntry.root}
                            </span>
                          </span>
                        )}
                        {currentEntry.frequency && currentEntry.frequency > 0 && (
                          <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold tabular-nums">
                            Kur&apos;an&apos;da ~{currentEntry.frequency}× geçer
                          </span>
                        )}
                      </div>
                    )}
                    <div className="pt-2 flex items-center justify-center gap-2">
                      <span className="text-xs font-semibold text-amber-700 inline-flex items-center gap-1.5">
                        <FlipHorizontal2 size={14} />
                        <span>Anlamını görmek için karta tıkla</span>
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 w-full max-w-xl">
                    <span className="inline-block px-2.5 py-0.5 rounded-md bg-amber-200/80 text-amber-950 text-[11px] font-bold uppercase tracking-wider">
                      Arka Yüz • Türkçe Anlam &amp; Örnek
                    </span>
                    <div className="text-2xl sm:text-3xl font-bold text-slate-900">
                      {currentEntry.turkish}
                    </div>
                    {currentEntry.transliteration && (
                      <div className="text-xs sm:text-sm font-medium text-amber-800">
                        Okunuş: {currentEntry.transliteration}
                      </div>
                    )}
                    {currentEntry.exampleArabic && (
                      <div className="mt-3 p-3.5 rounded-xl bg-white border border-amber-200/80 space-y-1">
                        <div
                          dir="rtl"
                          lang="ar"
                          className="font-arabic text-xl text-slate-900 leading-loose"
                        >
                          {currentEntry.exampleArabic}
                        </div>
                        {currentEntry.exampleTurkish && (
                          <div className="text-xs text-slate-600">{currentEntry.exampleTurkish}</div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Flashcard Self-Rating Controls */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() =>
                    onAskAi({
                      arabic: currentEntry.arabic,
                      turkish: currentEntry.turkish,
                      contextSentence: currentEntry.exampleArabic,
                    })
                  }
                  className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles size={14} />
                  <span>Rahle AI ile Kök &amp; Ayet</span>
                </button>

                <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
                  <button
                    type="button"
                    onClick={() => handleFlashcardDecision(false)}
                    className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw size={15} />
                    <span>Tekrar Etmeliyim</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFlashcardDecision(true)}
                    className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 size={15} />
                    <span>Bildim</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
