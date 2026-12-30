import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  GitCompareArrows,
  HelpCircle,
  RotateCcw,
  Volume2,
  XCircle
} from 'lucide-react';
import {
  MAHREC_QUIZ_QUESTIONS,
  MAHREC_REGIONS,
  MahrecRegionId,
  SIMILAR_LETTER_COMPARISONS
} from '../../../data/rahleKuranPlatformData';
import {
  KuranPlatformStudentState,
  speakArabicText
} from '../../../utils/rahleKuranPlatformService';
import { MotivationThemeClasses } from '../../../utils/rahleMotivation';

interface MahrecKocuTabProps {
  platformState: KuranPlatformStudentState;
  onUpdateState: (updater: (prev: KuranPlatformStudentState) => KuranPlatformStudentState) => void;
  theme?: MotivationThemeClasses | null;
}

type MahrecSection = 'harita' | 'farklar' | 'pratik';

export const MahrecKocuTab: React.FC<MahrecKocuTabProps> = ({
  platformState,
  onUpdateState,
  theme
}) => {
  const [section, setSection] = useState<MahrecSection>('harita');
  const [activeRegionId, setActiveRegionId] = useState<MahrecRegionId>('halk');
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  // Quiz state
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);

  const activeRegion = useMemo(
    () => MAHREC_REGIONS.find((r) => r.id === activeRegionId) || MAHREC_REGIONS[0],
    [activeRegionId]
  );

  const totalLettersCount = useMemo(
    () => MAHREC_REGIONS.reduce((acc, r) => acc + r.letters.length, 0),
    []
  );
  const practicedSet = useMemo(
    () => new Set(platformState.practicedLetters || []),
    [platformState.practicedLetters]
  );

  const handleSpeak = (id: string, text: string) => {
    setSpeakingId(id);
    speakArabicText(text, 0.78, () => {
      setSpeakingId((prev) => (prev === id ? null : prev));
    });
  };

  const toggleLetterPracticed = (letterId: string) => {
    onUpdateState((prev) => {
      const exists = prev.practicedLetters.includes(letterId);
      const nextLetters = exists
        ? prev.practicedLetters.filter((x) => x !== letterId)
        : [...prev.practicedLetters, letterId];
      return { ...prev, practicedLetters: nextLetters };
    });
  };

  const currentQuestion = MAHREC_QUIZ_QUESTIONS[quizIndex];

  const handleSelectQuizOption = (optionId: string) => {
    if (selectedOption || !currentQuestion) return;
    setSelectedOption(optionId);
    if (optionId === currentQuestion.correctId) {
      setCorrectCount((c) => c + 1);
    }
  };

  const handleNextQuestion = () => {
    if (quizIndex + 1 >= MAHREC_QUIZ_QUESTIONS.length) {
      setQuizFinished(true);
      onUpdateState((prev) => ({
        ...prev,
        mahrecQuizBest: Math.max(prev.mahrecQuizBest || 0, correctCount),
        mahrecQuizTotal: MAHREC_QUIZ_QUESTIONS.length
      }));
    } else {
      setQuizIndex((i) => i + 1);
      setSelectedOption(null);
    }
  };

  const handleRestartQuiz = () => {
    setQuizIndex(0);
    setSelectedOption(null);
    setCorrectCount(0);
    setQuizFinished(false);
  };

  const primaryBtn = theme?.primaryButtonClass || 'bg-amber-600 hover:bg-amber-700 text-white';
  const accentText = theme?.textAccentClass || 'text-amber-700';

  return (
    <div className="space-y-6">
      {/* Top Control Bar: Clean Sub-view Segmented Switch + Progress Summary */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white rounded-2xl border border-gray-200 p-4 shadow-2xs">
        <div className="inline-flex items-center gap-1 p-1 bg-gray-100 rounded-xl w-full md:w-auto overflow-x-auto">
          {[
            { id: 'harita', label: 'Mahreç Haritası' },
            { id: 'farklar', label: 'Benzer Harf Farkları' },
            { id: 'pratik', label: 'Kısa Pratik Alıştırması' }
          ].map((tab) => {
            const isActive = section === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSection(tab.id as MahrecSection)}
                className={`px-4 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex-1 md:flex-none ${
                  isActive
                    ? 'bg-white text-gray-900 shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-4 text-xs text-gray-600 font-semibold tabular-nums px-1">
          <span>
            Çalışılan Harf:{' '}
            <strong className="text-gray-900">
              {practicedSet.size}/{totalLettersCount}
            </strong>
          </span>
          <span className="text-gray-300">·</span>
          <span>
            Pratik En İyi:{' '}
            <strong className={accentText}>
              {platformState.mahrecQuizBest || 0}/{MAHREC_QUIZ_QUESTIONS.length}
            </strong>
          </span>
        </div>
      </div>

      {/* SECTION 1: INTERACTIVE SCHEMATIC DIAGRAM + GROUPED LETTER CARDS */}
      {section === 'harita' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Zone: Interactive Vocal Tract Schematic + 5 Region Selector */}
          <div className="lg:col-span-5 bg-white rounded-3xl border border-gray-200 p-6 shadow-2xs space-y-5">
            <div>
              <h3 className="text-base font-extrabold text-gray-900 tracking-tight">
                5 Ana Çıkış Bölgesi (Mehâric-i Hurûf)
              </h3>
              <p className="text-xs text-gray-500 mt-1">
                Şema üzerindeki bir bölgeye veya aşağıdaki listeden bir alana tıklayarak harflerin çıkış noktasını incele.
              </p>
            </div>

            {/* Clean Interactive Anatomical Vocal Tract SVG */}
            <div className="rounded-2xl bg-slate-50 border border-gray-200/80 p-4">
              <svg
                viewBox="0 0 360 270"
                className="w-full h-auto max-h-[260px] select-none"
                role="img"
                aria-label="Arap harfleri mahreç bölgeleri etkileşimli şeması"
              >
                {/* Clean Head / Vocal Profile Silhouette */}
                <path
                  d="M 105 32 C 165 18, 255 34, 286 92 C 306 130, 304 195, 290 250 L 185 250 L 185 215 C 170 218, 138 220, 120 205 C 108 195, 114 176, 102 164 C 95 157, 94 146, 104 139 C 89 124, 92 104, 98 88 C 82 78, 86 42, 105 32 Z"
                  fill="#ffffff"
                  stroke="#cbd5e1"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />

                {/* 1. HAYŞUM (Nasal Cavity / Geniz) */}
                <g
                  onClick={() => setActiveRegionId('haysum')}
                  className="cursor-pointer transition-opacity"
                >
                  <path
                    d="M 108 92 C 135 72, 185 70, 218 92 C 210 105, 168 106, 115 104 Z"
                    fill={activeRegionId === 'haysum' ? '#e11d48' : '#ffe4e6'}
                    fillOpacity={activeRegionId === 'haysum' ? 0.35 : 0.7}
                    stroke={activeRegionId === 'haysum' ? '#be123c' : '#fda4af'}
                    strokeWidth={activeRegionId === 'haysum' ? 2.5 : 1.5}
                  />
                  <circle cx="164" cy="89" r={activeRegionId === 'haysum' ? 6 : 4.5} fill="#e11d48" />
                  <line x1="164" y1="84" x2="224" y2="48" stroke="#e11d48" strokeWidth="1.2" strokeDasharray="3 2" />
                  <text x="230" y="51" fontSize="11" fontWeight="700" fill={activeRegionId === 'haysum' ? '#be123c' : '#475569'}>
                    Hayşum (Geniz)
                  </text>
                </g>

                {/* 2. CEVF (Oral + Throat Cavity / Boşluk) */}
                <g
                  onClick={() => setActiveRegionId('cevf')}
                  className="cursor-pointer"
                >
                  <path
                    d="M 118 124 C 154 112, 205 114, 226 142 C 234 158, 232 195, 224 235 L 204 235 C 210 198, 208 164, 198 148 C 180 132, 146 132, 120 138 Z"
                    fill={activeRegionId === 'cevf' ? '#0284c7' : '#e0f2fe'}
                    fillOpacity={activeRegionId === 'cevf' ? 0.32 : 0.65}
                    stroke={activeRegionId === 'cevf' ? '#0369a1' : '#7dd3fc'}
                    strokeWidth={activeRegionId === 'cevf' ? 2.5 : 1.5}
                  />
                  <circle cx="176" cy="127" r={activeRegionId === 'cevf' ? 6 : 4.5} fill="#0284c7" />
                  <line x1="176" y1="122" x2="245" y2="96" stroke="#0284c7" strokeWidth="1.2" strokeDasharray="3 2" />
                  <text x="250" y="99" fontSize="11" fontWeight="700" fill={activeRegionId === 'cevf' ? '#0369a1' : '#475569'}>
                    Cevf (Boşluk)
                  </text>
                </g>

                {/* 3. LİSAN (Tongue / Dil) */}
                <g
                  onClick={() => setActiveRegionId('lisan')}
                  className="cursor-pointer"
                >
                  <path
                    d="M 118 158 C 138 144, 178 140, 198 158 C 204 170, 194 188, 170 190 C 145 191, 124 180, 118 158 Z"
                    fill={activeRegionId === 'lisan' ? '#059669' : '#d1fae5'}
                    fillOpacity={activeRegionId === 'lisan' ? 0.42 : 0.78}
                    stroke={activeRegionId === 'lisan' ? '#047857' : '#6ee7b7'}
                    strokeWidth={activeRegionId === 'lisan' ? 2.5 : 1.5}
                  />
                  <circle cx="156" cy="166" r={activeRegionId === 'lisan' ? 6 : 4.5} fill="#059669" />
                  <line x1="150" y1="170" x2="72" y2="210" stroke="#059669" strokeWidth="1.2" strokeDasharray="3 2" />
                  <text x="14" y="214" fontSize="11" fontWeight="700" fill={activeRegionId === 'lisan' ? '#047857' : '#475569'}>
                    Lisan (Dil)
                  </text>
                </g>

                {/* 4. ŞEFETAN (Lips / Dudaklar) */}
                <g
                  onClick={() => setActiveRegionId('sefetan')}
                  className="cursor-pointer"
                >
                  <ellipse
                    cx="104"
                    cy="151"
                    rx="13"
                    ry="17"
                    fill={activeRegionId === 'sefetan' ? '#7c3aed' : '#ede9fe'}
                    fillOpacity={activeRegionId === 'sefetan' ? 0.38 : 0.8}
                    stroke={activeRegionId === 'sefetan' ? '#6d28d9' : '#c4b5fd'}
                    strokeWidth={activeRegionId === 'sefetan' ? 2.5 : 1.5}
                  />
                  <circle cx="104" cy="151" r={activeRegionId === 'sefetan' ? 5.5 : 4} fill="#7c3aed" />
                  <line x1="91" y1="151" x2="72" y2="151" stroke="#7c3aed" strokeWidth="1.2" strokeDasharray="3 2" />
                  <text x="8" y="148" fontSize="11" fontWeight="700" fill={activeRegionId === 'sefetan' ? '#6d28d9' : '#475569'}>
                    Şefetan
                  </text>
                  <text x="8" y="161" fontSize="10" fontWeight="600" fill="#64748b">
                    (Dudaklar)
                  </text>
                </g>

                {/* 5. HALK (Throat / Boğaz) */}
                <g
                  onClick={() => setActiveRegionId('halk')}
                  className="cursor-pointer"
                >
                  <rect
                    x="202"
                    y="174"
                    width="34"
                    height="66"
                    rx="14"
                    fill={activeRegionId === 'halk' ? '#d97706' : '#fef3c7'}
                    fillOpacity={activeRegionId === 'halk' ? 0.38 : 0.8}
                    stroke={activeRegionId === 'halk' ? '#b45309' : '#fcd34d'}
                    strokeWidth={activeRegionId === 'halk' ? 2.5 : 1.5}
                  />
                  <circle cx="219" cy="206" r={activeRegionId === 'halk' ? 6 : 4.5} fill="#d97706" />
                  <line x1="236" y1="206" x2="255" y2="206" stroke="#d97706" strokeWidth="1.2" strokeDasharray="3 2" />
                  <text x="260" y="203" fontSize="11" fontWeight="700" fill={activeRegionId === 'halk' ? '#b45309' : '#475569'}>
                    Halk
                  </text>
                  <text x="260" y="216" fontSize="10" fontWeight="600" fill="#64748b">
                    (Boğaz)
                  </text>
                </g>
              </svg>
            </div>

            {/* Region Selector Buttons */}
            <div className="space-y-2">
              {MAHREC_REGIONS.map((region) => {
                const isSelected = region.id === activeRegionId;
                const doneInRegion = region.letters.filter((l) => practicedSet.has(l.id)).length;
                return (
                  <button
                    key={region.id}
                    type="button"
                    onClick={() => setActiveRegionId(region.id)}
                    className={`w-full text-left px-4 py-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      isSelected
                        ? `${region.accentBg} ${region.accentBorder} shadow-2xs`
                        : 'bg-white border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: region.svgColor }}
                      />
                      <div className="min-w-0">
                        <div className={`text-sm font-bold truncate ${isSelected ? region.accentText : 'text-gray-900'}`}>
                          {region.title}
                        </div>
                        <div className="text-xs text-gray-500">
                          {region.shortLabel} · {region.letters.length} harf
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-arabic text-base font-bold text-gray-700" dir="rtl">
                        {region.arabicName}
                      </span>
                      <span className="text-[11px] font-bold text-gray-500 tabular-nums">
                        {doneInRegion}/{region.letters.length}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Zone: Active Region Detail + Interactive Letter Cards */}
          <div className="lg:col-span-7 space-y-5">
            {/* Active Region Explanation Banner */}
            <div className={`rounded-3xl border p-6 ${activeRegion.accentBg} ${activeRegion.accentBorder}`}>
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-gray-600">
                    Seçili Mahreç Bölgesi · {activeRegion.shortLabel}
                  </div>
                  <h2 className={`text-xl font-extrabold tracking-tight ${activeRegion.accentText}`}>
                    {activeRegion.title}
                  </h2>
                  <p className="text-sm text-gray-700 leading-relaxed">
                    {activeRegion.summary}
                  </p>
                </div>
                <div className="font-arabic text-3xl font-bold text-gray-900 shrink-0" dir="rtl">
                  {activeRegion.arabicName}
                </div>
              </div>
              <div className="mt-4 pt-4 border-t border-black/5 text-xs text-gray-700 leading-relaxed">
                <strong className="text-gray-900">Anatomik Konum:</strong> {activeRegion.anatomicalDetail}
              </div>
            </div>

            {/* Letter Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {activeRegion.letters.map((letter) => {
                const isDone = practicedSet.has(letter.id);
                const isSpeaking = speakingId === letter.id;
                return (
                  <div
                    key={letter.id}
                    className={`bg-white rounded-2xl border p-5 transition-all space-y-3.5 ${
                      isDone ? 'border-emerald-300 bg-emerald-50/20' : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3.5">
                        <div
                          className={`w-14 h-14 rounded-2xl border flex items-center justify-center font-arabic text-4xl font-bold ${activeRegion.accentBg} ${activeRegion.accentBorder} ${activeRegion.accentText}`}
                          dir="rtl"
                        >
                          {letter.arabic}
                        </div>
                        <div>
                          <div className="text-base font-extrabold text-gray-900">
                            {letter.name}
                          </div>
                          <div className="text-xs text-gray-500 font-medium">
                            {letter.quality} · Okunuş: <span className="font-bold text-gray-700">{letter.translit}</span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSpeak(letter.id, `${letter.arabic} ... ${letter.exampleArabic}`)}
                        title="Harf ve örneği dinle"
                        className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                          isSpeaking
                            ? 'bg-gray-900 text-white border-gray-900'
                            : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                        }`}
                      >
                        <Volume2 size={16} />
                      </button>
                    </div>

                    <div className="space-y-1.5 text-xs text-gray-600 leading-relaxed">
                      <div>
                        <span className="font-bold text-gray-900">Çıkış Noktası:</span> {letter.subPoint}
                      </div>
                      <div>
                        <span className="font-bold text-gray-900">Koç İpucu:</span> {letter.tip}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-arabic text-xl font-bold text-gray-900" dir="rtl">
                          {letter.exampleArabic}
                        </span>
                        <span className="text-xs text-gray-500 font-medium">
                          ({letter.exampleRead})
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleLetterPracticed(letter.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                          isDone
                            ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                      >
                        <CheckCircle2 size={13} />
                        <span>{isDone ? 'Çalışıldı' : 'Çalıştım'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: SIMILAR LETTER COMPARISONS */}
      {section === 'farklar' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {SIMILAR_LETTER_COMPARISONS.map((group) => (
            <div
              key={group.id}
              className="bg-white rounded-3xl border border-gray-200 p-6 shadow-2xs space-y-4"
            >
              <div className="flex items-center gap-2.5">
                <GitCompareArrows size={18} className={accentText} />
                <h3 className="text-base font-extrabold text-gray-900 tracking-tight">
                  {group.title}
                </h3>
              </div>

              <div className="divide-y divide-gray-100">
                {group.letters.map((item, idx) => {
                  const speakKey = `${group.id}_${idx}`;
                  return (
                    <div key={idx} className="py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className="w-12 h-12 rounded-2xl bg-slate-50 border border-gray-200 flex items-center justify-center font-arabic text-3xl font-bold text-gray-900 shrink-0"
                          dir="rtl"
                        >
                          {item.arabic}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-gray-900">{item.name}</div>
                          <div className="text-xs text-gray-600 leading-snug mt-0.5">
                            {item.keyPoint}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSpeak(speakKey, item.exampleArabic)}
                        className="px-3 py-2 rounded-xl bg-gray-50 hover:bg-gray-100 border border-gray-200 text-right transition-colors cursor-pointer shrink-0 flex items-center gap-2"
                      >
                        <div>
                          <div className="font-arabic text-lg font-bold text-gray-900 leading-none" dir="rtl">
                            {item.exampleArabic}
                          </div>
                          <div className="text-[11px] text-gray-500 mt-1">
                            {item.exampleRead} · {item.meaning}
                          </div>
                        </div>
                        <Volume2 size={14} className="text-gray-500" />
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-2xl bg-slate-50 border border-gray-200/80 p-3.5 text-xs text-gray-700 leading-relaxed">
                <strong className="text-gray-900">Ayırt Etme İpucu:</strong> {group.contrastTip}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* SECTION 3: SHORT PRACTICE QUIZ */}
      {section === 'pratik' && (
        <div className="max-w-3xl mx-auto bg-white rounded-3xl border border-gray-200 p-6 sm:p-8 shadow-2xs">
          {quizFinished ? (
            <div className="text-center py-6 space-y-5">
              <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
                <CheckCircle2 size={32} />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-2xl font-extrabold text-gray-900">
                  Mahreç Pratiği Tamamlandı
                </h3>
                <p className="text-sm text-gray-600 tabular-nums">
                  Toplam <strong>{MAHREC_QUIZ_QUESTIONS.length}</strong> soruda{' '}
                  <strong className="text-emerald-700">{correctCount}</strong> doğru yanıt verdin.
                </p>
              </div>
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleRestartQuiz}
                  className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-colors cursor-pointer inline-flex items-center gap-2 ${primaryBtn}`}
                >
                  <RotateCcw size={15} />
                  <span>Tekrar Çöz</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSection('harita')}
                  className="px-5 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-sm font-bold transition-colors cursor-pointer"
                >
                  Haritaya Dön
                </button>
              </div>
            </div>
          ) : currentQuestion ? (
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-xs font-bold text-gray-500 tabular-nums">
                  <HelpCircle size={15} className={accentText} />
                  <span>
                    Soru {quizIndex + 1} / {MAHREC_QUIZ_QUESTIONS.length}
                  </span>
                </div>
                <div className="text-xs font-bold text-gray-600 tabular-nums">
                  Doğru: <span className="text-emerald-700">{correctCount}</span>
                </div>
              </div>

              <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${theme?.progressBarClass || 'bg-amber-600'}`}
                  style={{ width: `${((quizIndex + 1) / MAHREC_QUIZ_QUESTIONS.length) * 100}%` }}
                />
              </div>

              <div className="space-y-4">
                <h3 className="text-lg font-extrabold text-gray-900 leading-snug">
                  {currentQuestion.prompt}
                </h3>

                {currentQuestion.arabicFocus && (
                  <div className="rounded-2xl bg-slate-50 border border-gray-200 py-4 px-6 text-center">
                    <span className="font-arabic text-4xl font-bold text-gray-900" dir="rtl">
                      {currentQuestion.arabicFocus}
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2.5 pt-1">
                  {currentQuestion.options.map((opt) => {
                    const isPicked = selectedOption === opt.id;
                    const isCorrect = opt.id === currentQuestion.correctId;
                    let optionCls =
                      'bg-white border-gray-200 text-gray-800 hover:border-gray-400 hover:bg-gray-50';
                    if (selectedOption) {
                      if (isCorrect) {
                        optionCls = 'bg-emerald-50 border-emerald-500 text-emerald-950';
                      } else if (isPicked && !isCorrect) {
                        optionCls = 'bg-rose-50 border-rose-400 text-rose-950';
                      } else {
                        optionCls = 'bg-gray-50/70 border-gray-200 text-gray-400';
                      }
                    }

                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={Boolean(selectedOption)}
                        onClick={() => handleSelectQuizOption(opt.id)}
                        className={`w-full text-left px-4 py-3.5 rounded-2xl border text-sm font-semibold transition-all flex items-center justify-between gap-3 ${
                          selectedOption ? 'cursor-default' : 'cursor-pointer'
                        } ${optionCls}`}
                      >
                        <span>{opt.label}</span>
                        {selectedOption && isCorrect && (
                          <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
                        )}
                        {selectedOption && isPicked && !isCorrect && (
                          <XCircle size={18} className="text-rose-600 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedOption && (
                <div className="rounded-2xl bg-slate-50 border border-gray-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <p className="text-xs text-gray-700 leading-relaxed">
                    <strong className="text-gray-900">Açıklama:</strong> {currentQuestion.explanation}
                  </p>
                  <button
                    type="button"
                    onClick={handleNextQuestion}
                    className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 shrink-0 ${primaryBtn}`}
                  >
                    <span>
                      {quizIndex + 1 >= MAHREC_QUIZ_QUESTIONS.length ? 'Sonucu Gör' : 'Sonraki Soru'}
                    </span>
                    <ChevronRight size={15} />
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
