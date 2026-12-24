import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  RotateCcw,
  Volume2,
  XCircle
} from 'lucide-react';
import { TECVID_RULES, TecvidRule } from '../../../data/rahleKuranPlatformData';
import {
  KuranPlatformStudentState,
  speakArabicText
} from '../../../utils/rahleKuranPlatformService';
import { MotivationThemeClasses } from '../../../utils/rahleMotivation';

interface TecvidKocuTabProps {
  platformState: KuranPlatformStudentState;
  onUpdateState: (updater: (prev: KuranPlatformStudentState) => KuranPlatformStudentState) => void;
  theme?: MotivationThemeClasses | null;
}

export const TecvidKocuTab: React.FC<TecvidKocuTabProps> = ({
  platformState,
  onUpdateState,
  theme
}) => {
  const [selectedRuleId, setSelectedRuleId] = useState<string>(TECVID_RULES[0].id);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  // Answers per question id: { [questionId]: optionId }
  const [answersByRule, setAnswersByRule] = useState<Record<string, Record<string, string>>>({});

  const activeRule: TecvidRule = useMemo(
    () => TECVID_RULES.find((r) => r.id === selectedRuleId) || TECVID_RULES[0],
    [selectedRuleId]
  );

  const currentAnswers = answersByRule[activeRule.id] || {};
  const answeredCount = Object.keys(currentAnswers).length;
  const correctInSession = activeRule.quiz.filter(
    (q) => currentAnswers[q.id] === q.correctId
  ).length;
  const allAnswered = answeredCount === activeRule.quiz.length;

  const masteredRulesCount = useMemo(() => {
    return TECVID_RULES.filter((rule) => {
      const saved = platformState.tecvidRuleScores?.[rule.id];
      return saved && saved.total > 0 && saved.correct / saved.total >= 0.75;
    }).length;
  }, [platformState.tecvidRuleScores]);

  const handleAnswerQuestion = (questionId: string, optionId: string) => {
    if (currentAnswers[questionId]) return;
    const nextForRule = { ...currentAnswers, [questionId]: optionId };
    setAnswersByRule((prev) => ({
      ...prev,
      [activeRule.id]: nextForRule
    }));

    // Persist score whenever a rule's quiz is completed or improved
    const nextCorrect = activeRule.quiz.filter((q) => nextForRule[q.id] === q.correctId).length;
    if (Object.keys(nextForRule).length === activeRule.quiz.length) {
      onUpdateState((prev) => {
        const prevScore = prev.tecvidRuleScores?.[activeRule.id]?.correct || 0;
        return {
          ...prev,
          tecvidRuleScores: {
            ...(prev.tecvidRuleScores || {}),
            [activeRule.id]: {
              correct: Math.max(prevScore, nextCorrect),
              total: activeRule.quiz.length,
              updatedAt: new Date().toISOString()
            }
          }
        };
      });
    }
  };

  const handleResetRuleQuiz = () => {
    setAnswersByRule((prev) => ({
      ...prev,
      [activeRule.id]: {}
    }));
  };

  const handleSpeak = (key: string, text: string) => {
    setSpeakingKey(key);
    speakArabicText(text, 0.75, () => {
      setSpeakingKey((prev) => (prev === key ? null : prev));
    });
  };

  const primaryBtn = theme?.primaryButtonClass || 'bg-amber-600 hover:bg-amber-700 text-white';

  return (
    <div className="space-y-6">
      {/* Top Rule Color Legend & Navigator */}
      <div className="bg-white rounded-3xl border border-gray-200 p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-gray-900 tracking-tight">
              Temel Tecvid Kuralları &amp; Renk Kodları
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Bir kural seç, renk kodlu Kur’an örneklerini dinle ve hemen altındaki “Kuralı Bul” alıştırmasını tamamla.
            </p>
          </div>
          <div className="text-xs font-semibold text-gray-600 tabular-nums">
            Pekiştirilen Kural:{' '}
            <strong className="text-gray-900">
              {masteredRulesCount}/{TECVID_RULES.length}
            </strong>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {TECVID_RULES.map((rule) => {
            const isActive = rule.id === activeRule.id;
            const saved = platformState.tecvidRuleScores?.[rule.id];
            const isMastered = saved && saved.total > 0 && saved.correct / saved.total >= 0.75;
            return (
              <button
                key={rule.id}
                type="button"
                onClick={() => setSelectedRuleId(rule.id)}
                className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                  isActive
                    ? `${rule.chipBg} ${rule.chipBorder} shadow-2xs`
                    : 'bg-white border-gray-200 hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: rule.colorHex }}
                  />
                  {saved ? (
                    <span
                      className={`text-[11px] font-bold tabular-nums ${
                        isMastered ? 'text-emerald-700' : 'text-gray-500'
                      }`}
                    >
                      {saved.correct}/{saved.total}
                    </span>
                  ) : (
                    <span className="text-[11px] text-gray-400 font-medium">
                      {rule.quiz.length} soru
                    </span>
                  )}
                </div>

                <div>
                  <div className={`text-xs font-extrabold leading-tight ${isActive ? rule.chipText : 'text-gray-900'}`}>
                    {rule.title.split(' (')[0]}
                  </div>
                  <div className="font-arabic text-sm text-gray-500 mt-0.5" dir="rtl">
                    {rule.arabicTitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Rule Detail + Color-Coded Quranic Examples */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Rule Card */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-gray-200 p-6 shadow-2xs space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-gray-500">
                {activeRule.category} · {activeRule.durationLabel}
              </div>
              <h2 className="text-xl font-extrabold text-gray-900 tracking-tight flex items-center gap-2.5">
                <span
                  className="w-3.5 h-3.5 rounded-full shrink-0"
                  style={{ backgroundColor: activeRule.colorHex }}
                />
                <span>{activeRule.title}</span>
              </h2>
            </div>
            <div className="font-arabic text-2xl font-bold text-gray-800 shrink-0" dir="rtl">
              {activeRule.arabicTitle}
            </div>
          </div>

          <p className="text-sm text-gray-700 leading-relaxed">
            {activeRule.shortDesc}
          </p>

          <div className={`rounded-2xl border p-4 space-y-1 ${activeRule.chipBg} ${activeRule.chipBorder}`}>
            <div className="text-[11px] font-bold text-gray-600">Kural Harfleri</div>
            <div className={`text-sm font-bold ${activeRule.chipText}`}>
              {activeRule.lettersLabel}
            </div>
          </div>

          <div className="space-y-3 pt-1">
            <div className="rounded-2xl bg-slate-50 border border-gray-200/80 p-4 space-y-1">
              <div className="text-xs font-extrabold text-gray-900">Nasıl Okunur?</div>
              <p className="text-xs text-gray-700 leading-relaxed">{activeRule.howToRead}</p>
            </div>

            <div className="rounded-2xl bg-rose-50/60 border border-rose-200/80 p-4 space-y-1">
              <div className="text-xs font-extrabold text-rose-900">Kaçınılması Gereken Hata</div>
              <p className="text-xs text-rose-900/85 leading-relaxed">{activeRule.commonMistake}</p>
            </div>
          </div>
        </div>

        {/* Color-Coded Examples */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-gray-200 p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-extrabold text-gray-900">
                Renk Kodlu Kur’an Örnekleri
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Renkli vurgulanan harf geçişleri <strong>{activeRule.title.split(' (')[0]}</strong> uygulamasının yapıldığı yeri gösterir.
              </p>
            </div>
          </div>

          <div className="space-y-3.5">
            {activeRule.examples.map((ex, idx) => {
              const exKey = `${activeRule.id}_ex_${idx}`;
              const isSpeaking = speakingKey === exKey;
              return (
                <div
                  key={idx}
                  className="rounded-2xl border border-gray-200 bg-slate-50/50 p-5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="text-xs font-semibold text-gray-500">
                      {ex.surahRef} · <span className="text-gray-700 font-bold">{ex.translit}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSpeak(exKey, ex.fullArabic)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                        isSpeaking
                          ? 'bg-gray-900 text-white border-gray-900'
                          : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-100'
                      }`}
                    >
                      <Volume2 size={14} />
                      <span>{isSpeaking ? 'Okunuyor...' : 'Dinle'}</span>
                    </button>
                  </div>

                  <div
                    className="font-arabic text-3xl sm:text-4xl font-bold text-gray-900 text-right leading-[2.1] py-1"
                    dir="rtl"
                  >
                    {ex.arabicSegments.map((seg, sIdx) => (
                      <span
                        key={sIdx}
                        className={seg.highlight ? activeRule.highlightClass : undefined}
                      >
                        {seg.text}
                      </span>
                    ))}
                  </div>

                  <div className="text-xs text-gray-600 pt-2 border-t border-gray-200/70">
                    {ex.note}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Interactive "Kuralı Bul" Quiz Right Below the Active Rule */}
      <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-2xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-100">
          <div>
            <h3 className="text-base font-extrabold text-gray-900">
              “Kuralı Bul” Alıştırması — {activeRule.title.split(' (')[0]}
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Bu kuralı pekiştirmek için aşağıdaki {activeRule.quiz.length} soruyu yanıtla.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-gray-600 tabular-nums">
              Sonuç:{' '}
              <strong className="text-emerald-700">
                {correctInSession}/{activeRule.quiz.length}
              </strong>
            </span>
            {answeredCount > 0 && (
              <button
                type="button"
                onClick={handleResetRuleQuiz}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-xs font-bold text-gray-700 transition-colors cursor-pointer"
              >
                <RotateCcw size={13} />
                <span>Sıfırla</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {activeRule.quiz.map((q, qIdx) => {
            const picked = currentAnswers[q.id];
            return (
              <div
                key={q.id}
                className="rounded-2xl border border-gray-200 p-5 space-y-3.5 bg-slate-50/30 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="text-sm font-bold text-gray-900 leading-snug">
                      <span className="text-gray-400 mr-1.5 tabular-nums">{qIdx + 1}.</span>
                      {q.question}
                    </div>
                  </div>

                  {q.arabicSample && (
                    <div className="rounded-xl bg-white border border-gray-200 py-2.5 px-4 text-center">
                      <span className="font-arabic text-2xl font-bold text-gray-900" dir="rtl">
                        {q.arabicSample}
                      </span>
                    </div>
                  )}

                  <div className="space-y-2">
                    {q.options.map((opt) => {
                      const isPicked = picked === opt.id;
                      const isCorrect = opt.id === q.correctId;
                      let cls = 'bg-white border-gray-200 text-gray-800 hover:border-gray-400';
                      if (picked) {
                        if (isCorrect) {
                          cls = 'bg-emerald-50 border-emerald-500 text-emerald-950';
                        } else if (isPicked && !isCorrect) {
                          cls = 'bg-rose-50 border-rose-400 text-rose-950';
                        } else {
                          cls = 'bg-white/60 border-gray-200 text-gray-400';
                        }
                      }

                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={Boolean(picked)}
                          onClick={() => handleAnswerQuestion(q.id, opt.id)}
                          className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-all flex items-center justify-between gap-2 ${
                            picked ? 'cursor-default' : 'cursor-pointer'
                          } ${cls}`}
                        >
                          <span>{opt.label}</span>
                          {picked && isCorrect && (
                            <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
                          )}
                          {picked && isPicked && !isCorrect && (
                            <XCircle size={15} className="text-rose-600 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {picked && (
                  <div className="pt-3 border-t border-gray-200/70 text-xs text-gray-700 leading-relaxed">
                    <strong className="text-gray-900">Not:</strong> {q.explanation}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {allAnswered && (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-sm font-bold text-emerald-950">
              Alıştırma tamamlandı: {activeRule.quiz.length} soruda {correctInSession} doğru!
            </div>
            <button
              type="button"
              onClick={() => {
                const idx = TECVID_RULES.findIndex((r) => r.id === activeRule.id);
                const next = TECVID_RULES[(idx + 1) % TECVID_RULES.length];
                setSelectedRuleId(next.id);
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${primaryBtn}`}
            >
              Sonraki Kurala Geç
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
