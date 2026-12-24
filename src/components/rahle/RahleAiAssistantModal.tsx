import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  Lightbulb,
  Loader2,
  Play,
  RefreshCw,
  Search,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { ModalBackdrop } from '../ui/Modals';
import {
  ArabicStudentProgressRecord,
  ArabicStudyEntry,
  ArabicStudySet,
  RahleAiWordAnalysis,
} from '../../types/rahleArabic';
import {
  analyzeArabicWordWithRahleAi,
  generatePersonalStudyPackWithRahleAi,
  normalizeArabicKey,
  saveStudentPersonalAiPack,
} from '../../utils/rahleArabicService';

interface RahleAiAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'analyze' | 'personal_pack';
  initialWord?: { arabic: string; turkish?: string; contextSentence?: string } | null;
  availableEntries: ArabicStudyEntry[];
  studentRecord: ArabicStudentProgressRecord;
  schoolId: string;
  onPackCreated: (pack: ArabicStudySet, updatedRecord: ArabicStudentProgressRecord) => void;
  onLaunchPersonalPack: (pack: ArabicStudySet) => void;
}

export const RahleAiAssistantModal: React.FC<RahleAiAssistantModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'analyze',
  initialWord = null,
  availableEntries,
  studentRecord,
  schoolId,
  onPackCreated,
  onLaunchPersonalPack,
}) => {
  const [activeTab, setActiveTab] = useState<'analyze' | 'personal_pack'>(initialTab);
  const [queryArabic, setQueryArabic] = useState('');
  const [queryTurkish, setQueryTurkish] = useState('');
  const [loadingAnalysis, setLoadingAnalysis] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<RahleAiWordAnalysis | null>(null);

  const [selectedPackWordKeys, setSelectedPackWordKeys] = useState<string[]>([]);
  const [generatingPack, setGeneratingPack] = useState(false);
  const [packError, setPackError] = useState<string | null>(null);
  const [createdPack, setCreatedPack] = useState<ArabicStudySet | null>(null);

  const analysisCacheRef = useRef<Map<string, RahleAiWordAnalysis>>(new Map());

  const struggledWords = useMemo(() => {
    return Object.values(studentRecord.wordStats || {})
      .filter((w) => (Number(w.wrongCount) || 0) > 0)
      .sort((a, b) => (Number(b.wrongCount) || 0) - (Number(a.wrongCount) || 0));
  }, [studentRecord.wordStats]);

  const packCandidateWords = useMemo(() => {
    const map = new Map<
      string,
      { key: string; arabic: string; turkish: string; wrongCount: number; source: 'mistake' | 'list' }
    >();
    struggledWords.forEach((w) => {
      const key = normalizeArabicKey(w.arabic) || w.entryId;
      if (!key) return;
      map.set(key, {
        key,
        arabic: w.arabic,
        turkish: w.turkish,
        wrongCount: Number(w.wrongCount) || 1,
        source: 'mistake',
      });
    });
    availableEntries.forEach((entry) => {
      const key = normalizeArabicKey(entry.arabic) || entry.id;
      if (!key || map.has(key)) return;
      map.set(key, {
        key,
        arabic: entry.arabic,
        turkish: entry.turkish,
        wrongCount: 0,
        source: 'list',
      });
    });
    return Array.from(map.values()).slice(0, 24);
  }, [struggledWords, availableEntries]);

  const quickPickWords = useMemo(() => {
    const seen = new Set<string>();
    const list: { arabic: string; turkish: string; contextSentence?: string; isStruggled?: boolean }[] = [];
    struggledWords.slice(0, 5).forEach((w) => {
      const k = normalizeArabicKey(w.arabic);
      if (!k || seen.has(k)) return;
      seen.add(k);
      list.push({ arabic: w.arabic, turkish: w.turkish, isStruggled: true });
    });
    availableEntries.forEach((e) => {
      if (list.length >= 12) return;
      const k = normalizeArabicKey(e.arabic);
      if (!k || seen.has(k)) return;
      seen.add(k);
      list.push({
        arabic: e.arabic,
        turkish: e.turkish,
        contextSentence: e.exampleArabic,
        isStruggled: false,
      });
    });
    return list;
  }, [struggledWords, availableEntries]);

  const runWordAnalysis = async (params: {
    arabic: string;
    turkish?: string;
    contextSentence?: string;
    force?: boolean;
  }) => {
    const cleaned = String(params.arabic || '').trim();
    if (!cleaned) return;
    setQueryArabic(cleaned);
    setQueryTurkish(params.turkish || '');
    setAnalysisError(null);

    const cacheKey = normalizeArabicKey(cleaned) || cleaned;
    if (!params.force && analysisCacheRef.current.has(cacheKey)) {
      setAnalysis(analysisCacheRef.current.get(cacheKey) || null);
      return;
    }

    setLoadingAnalysis(true);
    try {
      const res = await analyzeArabicWordWithRahleAi({
        arabic: cleaned,
        turkish: params.turkish,
        contextSentence: params.contextSentence,
      });
      analysisCacheRef.current.set(cacheKey, res);
      setAnalysis(res);
    } catch (err: any) {
      setAnalysisError(err?.message || 'Rahle AI kelime analizi alınırken bir sorun oluştu.');
    } finally {
      setLoadingAnalysis(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    setPackError(null);
    setCreatedPack(null);

    if (struggledWords.length > 0) {
      setSelectedPackWordKeys(
        struggledWords.slice(0, 8).map((w) => normalizeArabicKey(w.arabic) || w.entryId)
      );
    } else {
      setSelectedPackWordKeys(packCandidateWords.slice(0, 6).map((w) => w.key));
    }

    if (initialWord?.arabic) {
      setActiveTab('analyze');
      void runWordAnalysis(initialWord);
    } else {
      setAnalysisError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialTab, initialWord?.arabic]);

  if (!isOpen) return null;

  const togglePackWordKey = (key: string) => {
    setSelectedPackWordKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : prev.length < 12 ? [...prev, key] : prev
    );
  };

  const handleGeneratePersonalPack = async () => {
    const picked = packCandidateWords.filter((w) => selectedPackWordKeys.includes(w.key));
    if (picked.length === 0) {
      setPackError('Lütfen kişisel çalışma paketi için en az bir kelime seç.');
      return;
    }
    setGeneratingPack(true);
    setPackError(null);
    setCreatedPack(null);
    try {
      const aiRes = await generatePersonalStudyPackWithRahleAi({
        struggledWords: picked.map((w) => ({
          arabic: w.arabic,
          turkish: w.turkish,
          wrongCount: w.wrongCount || 1,
        })),
      });

      const nowId = `ai-pack-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const newPack: ArabicStudySet = {
        id: nowId,
        title: aiRes.packTitle || 'Rahle AI Kişisel Tekrar Paketi',
        description: aiRes.studyAdvice || 'Zorlandığın kelimeler için özel hazırlanmış çalışma paketi.',
        targetType: 'student',
        targetClasses: [],
        targetStudent: studentRecord.studentName,
        ownerStudentKey: studentRecord.studentKey,
        isPersonalAiPack: true,
        aiAdvice: aiRes.studyAdvice,
        createdBy: 'Rahle AI',
        createdAt: new Date().toISOString(),
        items: (aiRes.items || []).map((item, idx) => ({
          id: `${nowId}-it-${idx + 1}`,
          entryType: item.entryType === 'cumle' ? 'cumle' : 'kelime',
          arabic: item.arabic,
          turkish: item.turkish,
          transliteration: item.transliteration || undefined,
          root: item.root || undefined,
          exampleArabic: item.exampleArabic || undefined,
          exampleTurkish: item.exampleTurkish || undefined,
        })),
      };

      const updated = await saveStudentPersonalAiPack(schoolId, studentRecord, newPack);
      setCreatedPack(newPack);
      onPackCreated(newPack, updated);
    } catch (err: any) {
      setPackError(err?.message || 'Kişisel çalışma paketi oluşturulamadı.');
    } finally {
      setGeneratingPack(false);
    }
  };

  return (
    <ModalBackdrop
      onClose={onClose}
      disabled={generatingPack}
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-[90] flex items-center justify-center p-3 sm:p-5"
    >
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl border border-amber-200/80 shadow-2xl w-full max-w-3xl max-h-[90dvh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-amber-50 via-white to-amber-50/70 border-b border-amber-200/80 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <Sparkles size={20} />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                Rahle AI Arapça Çalışma Asistanı
              </h3>
              <p className="text-xs text-slate-500 truncate">
                Kelime kökü, Kur&apos;an ayet örnekleri, eş anlamlılar ve kişisel tekrar paketi
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl border border-slate-200 bg-white text-slate-500 hover:text-slate-800 hover:bg-slate-50 inline-flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Kapat"
          >
            <X size={18} />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="px-5 pt-3 pb-0 bg-white border-b border-slate-200 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('analyze')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors inline-flex items-center gap-2 cursor-pointer ${
              activeTab === 'analyze'
                ? 'border-amber-600 text-amber-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <BookOpen size={15} />
            <span>Kelime Kökü &amp; Ayet Analizi</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('personal_pack')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors inline-flex items-center gap-2 cursor-pointer ${
              activeTab === 'personal_pack'
                ? 'border-amber-600 text-amber-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Wand2 size={15} />
            <span>Kişisel Çalışma Paketi</span>
            {struggledWords.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-bold tabular-nums">
                {struggledWords.length}
              </span>
            )}
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-5 bg-slate-50/40">
          {activeTab === 'analyze' ? (
            <>
              {/* Search Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void runWordAnalysis({ arabic: queryArabic, turkish: queryTurkish });
                }}
                className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs space-y-3"
              >
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search
                      size={16}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                    />
                    <input
                      type="text"
                      value={queryArabic}
                      onChange={(e) => {
                        setQueryArabic(e.target.value);
                        setQueryTurkish('');
                      }}
                      placeholder="Arapça bir kelime yaz (ör. رحمة, علم, صبر) veya aşağıdan seç..."
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/15 outline-none text-sm text-slate-800"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loadingAnalysis || !queryArabic.trim()}
                    className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    {loadingAnalysis ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                    <span>Analiz Et</span>
                  </button>
                </div>

                {quickPickWords.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[11px] font-semibold text-slate-500 mr-1">Hızlı Seçim:</span>
                    {quickPickWords.map((w, idx) => {
                      const isActive =
                        normalizeArabicKey(queryArabic) &&
                        normalizeArabicKey(queryArabic) === normalizeArabicKey(w.arabic);
                      return (
                        <button
                          key={`${w.arabic}-${idx}`}
                          type="button"
                          onClick={() =>
                            void runWordAnalysis({
                              arabic: w.arabic,
                              turkish: w.turkish,
                              contextSentence: w.contextSentence,
                            })
                          }
                          className={`px-2.5 py-1 rounded-lg border text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                            isActive
                              ? 'bg-amber-600 border-amber-600 text-white'
                              : w.isStruggled
                              ? 'bg-rose-50 border-rose-200 text-rose-800 hover:bg-rose-100'
                              : 'bg-amber-50/70 border-amber-200 text-amber-900 hover:bg-amber-100'
                          }`}
                        >
                          <span dir="rtl" lang="ar" className="font-arabic text-base leading-none">
                            {w.arabic}
                          </span>
                          <span className="text-[11px] opacity-80 max-w-[100px] truncate">
                            {w.turkish.split(',')[0]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </form>

              {/* Loading State */}
              {loadingAnalysis && (
                <div className="bg-white rounded-2xl border border-amber-200 p-8 text-center space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
                    <Loader2 size={24} className="animate-spin" />
                  </div>
                  <p className="text-sm font-semibold text-slate-800">
                    Rahle AI kelime kökünü ve Kur&apos;an ayet örneklerini hazırlıyor...
                  </p>
                  <p className="text-xs text-slate-500">
                    Benzer türev kelimeler ve eş anlamlılar birkaç saniye içinde hazır olacak.
                  </p>
                </div>
              )}

              {/* Error State */}
              {!loadingAnalysis && analysisError && (
                <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-rose-800">
                    <AlertCircle size={18} className="shrink-0 mt-0.5 text-rose-600" />
                    <div className="text-xs sm:text-sm">
                      <p className="font-semibold">Analiz alınamadı</p>
                      <p className="text-rose-700 mt-0.5">{analysisError}</p>
                    </div>
                  </div>
                  {queryArabic.trim() && (
                    <button
                      type="button"
                      onClick={() =>
                        void runWordAnalysis({
                          arabic: queryArabic,
                          turkish: queryTurkish,
                          force: true,
                        })
                      }
                      className="px-3 py-1.5 rounded-lg bg-white border border-rose-200 text-rose-700 hover:bg-rose-100 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      <RefreshCw size={13} />
                      <span>Tekrar Dene</span>
                    </button>
                  )}
                </div>
              )}

              {/* Empty Prompt */}
              {!loadingAnalysis && !analysisError && !analysis && (
                <div className="bg-white rounded-2xl border border-dashed border-amber-300 p-8 text-center space-y-2">
                  <Sparkles size={26} className="text-amber-500 mx-auto" />
                  <h4 className="text-sm font-bold text-slate-800">
                    İncelemek istediğin Arapça kelimeyi seç veya yaz
                  </h4>
                  <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                    Herhangi bir Arapça kelimenin üç harfli kökünü, Kur&apos;an-ı Kerim&apos;de geçtiği ayet
                    örneklerini, benzer türev kelimeleri ve eş anlamlılarını anında görebilirsin.
                  </p>
                </div>
              )}

              {/* Analysis Result */}
              {!loadingAnalysis && analysis && (
                <div className="space-y-4">
                  {/* Word & Root Card */}
                  <div className="bg-white rounded-2xl border border-amber-200 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-3 flex-wrap">
                        <span
                          dir="rtl"
                          lang="ar"
                          className="font-arabic text-3xl sm:text-4xl font-bold text-slate-900 leading-normal"
                        >
                          {analysis.arabic}
                        </span>
                        <span className="px-3 py-1 rounded-lg bg-amber-100 text-amber-900 text-xs sm:text-sm font-bold">
                          {analysis.turkish}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
                        <span className="font-semibold text-slate-800">Kök Anlamı:</span> {analysis.rootMeaning}
                      </p>
                    </div>
                    <div className="px-4 py-3 rounded-xl bg-amber-50 border border-amber-200/90 text-center shrink-0">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700">
                        Kelime Kökü
                      </div>
                      <div
                        dir="rtl"
                        lang="ar"
                        className="font-arabic text-2xl font-bold text-amber-950 mt-1"
                      >
                        {analysis.root}
                      </div>
                    </div>
                  </div>

                  {/* Quranic Verse Examples */}
                  {analysis.quranExamples && analysis.quranExamples.length > 0 && (
                    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-amber-700 flex items-center gap-1.5">
                        <BookOpen size={14} />
                        <span>Kur&apos;an-ı Kerim&apos;de Geçtiği Ayetlerden Örnekler</span>
                      </h4>
                      <div className="space-y-2.5">
                        {analysis.quranExamples.map((ex, i) => (
                          <div
                            key={i}
                            className="p-3.5 rounded-xl bg-amber-50/50 border border-amber-200/70 space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-bold text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded-md">
                                {ex.surahAyah}
                              </span>
                            </div>
                            <p
                              dir="rtl"
                              lang="ar"
                              className="font-arabic text-xl sm:text-2xl text-slate-900 leading-loose text-right"
                            >
                              {ex.arabicSnippet}
                            </p>
                            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                              {ex.turkishTranslation}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Similar Words & Synonyms */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                        Benzer / Aynı Kökten Kelimeler
                      </h4>
                      <div className="space-y-2">
                        {(analysis.similarWords || []).map((w, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => void runWordAnalysis({ arabic: w.arabic, turkish: w.turkish })}
                            className="w-full text-left p-2.5 rounded-xl border border-slate-200 hover:border-amber-300 hover:bg-amber-50/50 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-semibold text-slate-800 truncate">
                                {w.turkish}
                              </div>
                              {w.relation && (
                                <div className="text-[11px] text-slate-500 truncate">{w.relation}</div>
                              )}
                            </div>
                            <span
                              dir="rtl"
                              lang="ar"
                              className="font-arabic text-xl font-bold text-amber-900 shrink-0"
                            >
                              {w.arabic}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                        Eş &amp; Yakın Anlamlılar
                      </h4>
                      <div className="space-y-2">
                        {(analysis.synonyms || []).map((w, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => void runWordAnalysis({ arabic: w.arabic, turkish: w.turkish })}
                            className="w-full text-left p-2.5 rounded-xl border border-slate-200 hover:border-amber-300 hover:bg-amber-50/50 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-semibold text-slate-800 truncate">
                                {w.turkish}
                              </div>
                              {w.relation && (
                                <div className="text-[11px] text-slate-500 truncate">{w.relation}</div>
                              )}
                            </div>
                            <span
                              dir="rtl"
                              lang="ar"
                              className="font-arabic text-xl font-bold text-slate-900 shrink-0"
                            >
                              {w.arabic}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Memory Tip */}
                  {analysis.memoryTip && (
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
                      <Lightbulb size={18} className="text-amber-600 shrink-0 mt-0.5" />
                      <div className="text-xs sm:text-sm text-amber-950 leading-relaxed">
                        <span className="font-bold">Hatırlama İpucu: </span>
                        {analysis.memoryTip}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            /* TAB 2: PERSONAL STUDY PACK GENERATOR */
            <div className="space-y-4">
              <div className="bg-white rounded-2xl border border-amber-200 p-4 sm:p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm sm:text-base font-bold text-slate-900">
                      Zorlandığın Kelimelerden Kişisel Çalışma Paketi Oluştur
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Rahle AI seçtiğin kelimelere özel ayet örnekleri, kök bilgisi ve pekiştirici yakın kelimelerle
                      5 modda çalışabileceğin yeni bir paket hazırlar.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={generatingPack || selectedPackWordKeys.length === 0}
                    onClick={handleGeneratePersonalPack}
                    className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-xs transition-colors disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    {generatingPack ? <Loader2 size={16} className="animate-spin" /> : <Wand2 size={16} />}
                    <span>{generatingPack ? 'Paket Hazırlanıyor...' : 'Kişisel Paket Oluştur'}</span>
                  </button>
                </div>

                {packCandidateWords.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    Henüz kelime listesi bulunmuyor. Önce bir çalışma listesi açıp birkaç soru çözebilirsin.
                  </p>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                      <span>
                        {struggledWords.length > 0
                          ? 'Hata yaptığın kelimeler öncelikli olarak işaretlendi (en fazla 12 kelime seçebilirsin):'
                          : 'Henüz hatalı kelimen yok; pratik yapmak istediğin kelimeleri seçebilirsin:'}
                      </span>
                      <span className="tabular-nums text-amber-700">{selectedPackWordKeys.length} seçili</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
                      {packCandidateWords.map((w) => {
                        const checked = selectedPackWordKeys.includes(w.key);
                        return (
                          <button
                            key={w.key}
                            type="button"
                            onClick={() => togglePackWordKey(w.key)}
                            className={`p-2.5 rounded-xl border text-left transition-all flex items-center justify-between gap-2 cursor-pointer ${
                              checked
                                ? 'bg-amber-50 border-amber-400 ring-1 ring-amber-400/40'
                                : 'bg-white border-slate-200 hover:border-slate-300'
                            }`}
                          >
                            <div className="min-w-0">
                              <div
                                dir="rtl"
                                lang="ar"
                                className="font-arabic text-lg font-bold text-slate-900 leading-tight"
                              >
                                {w.arabic}
                              </div>
                              <div className="text-[11px] text-slate-600 truncate">{w.turkish}</div>
                              {w.wrongCount > 0 && (
                                <span className="inline-block mt-0.5 text-[10px] font-semibold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded tabular-nums">
                                  {w.wrongCount} kez karıştırıldı
                                </span>
                              )}
                            </div>
                            <span
                              className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                                checked
                                  ? 'bg-amber-600 border-amber-600 text-white'
                                  : 'border-slate-300 bg-white'
                              }`}
                            >
                              {checked && <Check size={12} />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {packError && (
                  <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-700 flex items-center gap-2">
                    <AlertCircle size={15} className="shrink-0" />
                    <span>{packError}</span>
                  </div>
                )}
              </div>

              {/* Newly Created Pack Preview */}
              {createdPack && (
                <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 sm:p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 size={20} className="text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                          Yeni Kişisel Paket Kaydedildi
                        </div>
                        <h5 className="text-sm sm:text-base font-bold text-slate-900 mt-0.5">
                          {createdPack.title}
                        </h5>
                        {createdPack.aiAdvice && (
                          <p className="text-xs text-slate-700 mt-1 leading-relaxed">{createdPack.aiAdvice}</p>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onLaunchPersonalPack(createdPack);
                        onClose();
                      }}
                      className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
                    >
                      <Play size={15} />
                      <span>Paketi Çalışmaya Başla</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {createdPack.items.map((it) => (
                      <div
                        key={it.id}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-emerald-200/80 text-xs flex items-center gap-2"
                      >
                        <span dir="rtl" lang="ar" className="font-arabic text-base font-bold text-slate-900">
                          {it.arabic}
                        </span>
                        <span className="text-slate-600">{it.turkish}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Existing Saved Personal Packs */}
              {studentRecord.personalPacks && studentRecord.personalPacks.length > 0 && (
                <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
                  <h5 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Önceki Kişisel Paketlerin ({studentRecord.personalPacks.length})
                  </h5>
                  <div className="space-y-2">
                    {studentRecord.personalPacks.map((pack) => (
                      <div
                        key={pack.id}
                        className="p-3 rounded-xl border border-slate-200 hover:border-amber-300 bg-slate-50/50 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-800 truncate">{pack.title}</div>
                          <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                            {pack.items.length} kelime •{' '}
                            {pack.createdAt
                              ? new Date(pack.createdAt).toLocaleDateString('tr-TR')
                              : 'Rahle AI'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onLaunchPersonalPack(pack);
                            onClose();
                          }}
                          className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                          <Play size={13} />
                          <span>Çalış</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </ModalBackdrop>
  );
};
