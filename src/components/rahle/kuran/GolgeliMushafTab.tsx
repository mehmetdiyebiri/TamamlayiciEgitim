import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Eye,
  EyeOff,
  Flag,
  Lightbulb,
  Mic,
  MicOff,
  RotateCcw,
  Trash2,
  Volume2
} from 'lucide-react';
import {
  GOLGELI_MUSHAF_PASSAGES,
  MushafPassage
} from '../../../data/rahleKuranPlatformData';
import {
  FlaggedMushafWord,
  KuranPlatformStudentState,
  speakArabicText
} from '../../../utils/rahleKuranPlatformService';
import { MotivationThemeClasses } from '../../../utils/rahleMotivation';
import { matchNextMushafWordIndex } from '../../../utils/rahleVoiceAnalysis';

interface GolgeliMushafTabProps {
  platformState: KuranPlatformStudentState;
  onUpdateState: (updater: (prev: KuranPlatformStudentState) => KuranPlatformStudentState) => void;
  theme?: MotivationThemeClasses | null;
}

type MaskMode = 'word' | 'first_open' | 'line' | 'open';
type BlurStrength = 'soft' | 'medium' | 'solid';

export const GolgeliMushafTab: React.FC<GolgeliMushafTabProps> = ({
  platformState,
  onUpdateState,
  theme
}) => {
  const [selectedPassageId, setSelectedPassageId] = useState<string>(GOLGELI_MUSHAF_PASSAGES[0].id);
  const [maskMode, setMaskMode] = useState<MaskMode>('word');
  const [blurStrength, setBlurStrength] = useState<BlurStrength>('medium');
  const [revealedWordKeys, setRevealedWordKeys] = useState<Set<string>>(() => new Set());
  const [revealedAyahs, setRevealedAyahs] = useState<Set<number>>(() => new Set());
  const [flagMode, setFlagMode] = useState<boolean>(false);
  const [showMeanings, setShowMeanings] = useState<boolean>(false);
  const [flaggedScope, setFlaggedScope] = useState<'current' | 'all'>('current');

  // Voice-Tracked Shadow Reveal State
  const [voiceTrackActive, setVoiceTrackActive] = useState<boolean>(false);
  const [voiceTrackEngine, setVoiceTrackEngine] = useState<'speech' | 'activity'>('speech');
  const [voiceTrackError, setVoiceTrackError] = useState<string>('');
  const [lastHeardText, setLastHeardText] = useState<string>('');
  const [voicePaceMs, setVoicePaceMs] = useState<number>(850); // Used in activity fallback mode
  const [voiceLevelPct, setVoiceLevelPct] = useState<number>(0);

  const voiceActiveRef = useRef<boolean>(false);
  const speechRecRef = useRef<any>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const revealedKeysRef = useRef<Set<string>>(revealedWordKeys);
  const revealedAyahsRef = useRef<Set<number>>(revealedAyahs);
  const maskModeRef = useRef<MaskMode>(maskMode);
  const voicePaceMsRef = useRef<number>(voicePaceMs);

  useEffect(() => {
    revealedKeysRef.current = revealedWordKeys;
  }, [revealedWordKeys]);

  useEffect(() => {
    revealedAyahsRef.current = revealedAyahs;
  }, [revealedAyahs]);

  useEffect(() => {
    maskModeRef.current = maskMode;
  }, [maskMode]);

  useEffect(() => {
    voicePaceMsRef.current = voicePaceMs;
  }, [voicePaceMs]);

  const activePassage: MushafPassage = useMemo(
    () => GOLGELI_MUSHAF_PASSAGES.find((p) => p.id === selectedPassageId) || GOLGELI_MUSHAF_PASSAGES[0],
    [selectedPassageId]
  );

  const orderedWordEntries = useMemo(() => {
    const list: { key: string; ayahNo: number; wordIdx: number; word: string }[] = [];
    activePassage.ayahs.forEach((ayah) => {
      ayah.words.forEach((word, wIdx) => {
        list.push({
          key: `${activePassage.id}_${ayah.ayahNo}_${wIdx}`,
          ayahNo: ayah.ayahNo,
          wordIdx: wIdx,
          word
        });
      });
    });
    return list;
  }, [activePassage]);

  const isWordVisible = (ayahNo: number, wordIdx: number, wordKey: string): boolean => {
    if (maskMode === 'open') return true;
    if (maskMode === 'line') return revealedAyahs.has(ayahNo);
    if (maskMode === 'first_open' && wordIdx === 0) return true;
    return revealedWordKeys.has(wordKey);
  };

  const visibleCount = useMemo(() => {
    return orderedWordEntries.filter((w) => isWordVisible(w.ayahNo, w.wordIdx, w.key)).length;
  }, [orderedWordEntries, maskMode, revealedWordKeys, revealedAyahs]);

  const nextHiddenEntry = useMemo(() => {
    if (maskMode === 'open') return null;
    return orderedWordEntries.find((w) => !isWordVisible(w.ayahNo, w.wordIdx, w.key)) || null;
  }, [orderedWordEntries, maskMode, revealedWordKeys, revealedAyahs]);

  const stopVoiceTracking = () => {
    voiceActiveRef.current = false;
    setVoiceTrackActive(false);
    setVoiceLevelPct(0);
    if (speechRecRef.current) {
      try {
        speechRecRef.current.onend = null;
        speechRecRef.current.onerror = null;
        speechRecRef.current.stop();
      } catch {
        // ignore
      }
      speechRecRef.current = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopVoiceTracking();
    };
  }, []);

  const revealUpToIndex = (targetIdx: number) => {
    if (targetIdx < 0) return;
    const clamped = Math.min(orderedWordEntries.length - 1, targetIdx);
    const keysToReveal: string[] = [];
    const ayahsToReveal = new Set<number>();

    for (let i = 0; i <= clamped; i++) {
      const entry = orderedWordEntries[i];
      if (!entry) continue;
      keysToReveal.push(entry.key);
      ayahsToReveal.add(entry.ayahNo);
    }

    setRevealedWordKeys((prev) => {
      const next = new Set(prev);
      keysToReveal.forEach((k) => next.add(k));
      revealedKeysRef.current = next;
      return next;
    });

    if (maskModeRef.current === 'line') {
      setRevealedAyahs((prev) => {
        const next = new Set(prev);
        ayahsToReveal.forEach((a) => next.add(a));
        revealedAyahsRef.current = next;
        return next;
      });
    }

    if (clamped >= orderedWordEntries.length - 1) {
      stopVoiceTracking();
    }
  };

  const getFirstHiddenWordIndex = (): number => {
    for (let i = 0; i < orderedWordEntries.length; i++) {
      const w = orderedWordEntries[i];
      const curMode = maskModeRef.current;
      const vis =
        curMode === 'open'
          ? true
          : curMode === 'line'
          ? revealedAyahsRef.current.has(w.ayahNo)
          : (curMode === 'first_open' && w.wordIdx === 0) || revealedKeysRef.current.has(w.key);
      if (!vis) return i;
    }
    return orderedWordEntries.length;
  };

  const startActivityFallbackTracking = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setVoiceTrackError('Tarayıcı mikrofon erişimini desteklemiyor.');
      stopVoiceTracking();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) {
        setVoiceTrackError('Tarayıcı ses analizini desteklemiyor.');
        stopVoiceTracking();
        return;
      }

      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      source.connect(analyser);
      const freqData = new Uint8Array(analyser.frequencyBinCount);

      setVoiceTrackEngine('activity');
      setVoiceTrackError('');
      let speakingMs = 0;
      let lastTick = performance.now();

      const tick = () => {
        if (!voiceActiveRef.current) return;
        const now = performance.now();
        const dt = Math.min(120, now - lastTick);
        lastTick = now;

        analyser.getByteFrequencyData(freqData);
        let sum = 0;
        for (let i = 0; i < 24; i++) sum += freqData[i] || 0;
        const level = Math.round((sum / (24 * 255)) * 100);
        setVoiceLevelPct(level);

        if (level >= 15) {
          speakingMs += dt;
          if (speakingMs >= voicePaceMsRef.current) {
            speakingMs = 0;
            const firstHidden = getFirstHiddenWordIndex();
            if (firstHidden < orderedWordEntries.length) {
              revealUpToIndex(firstHidden);
            } else {
              stopVoiceTracking();
              return;
            }
          }
        } else {
          speakingMs = Math.max(0, speakingMs - dt * 0.4);
        }

        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
    } catch {
      setVoiceTrackError('Mikrofon izni verilmedi veya mikrofon bulunamadı.');
      stopVoiceTracking();
    }
  };

  const startVoiceTracking = async (forceActivityFallback = false) => {
    stopVoiceTracking();
    setVoiceTrackError('');
    setLastHeardText('');

    if (maskMode === 'open') {
      setMaskMode('word');
      maskModeRef.current = 'word';
      setRevealedWordKeys(new Set());
      revealedKeysRef.current = new Set();
    }

    voiceActiveRef.current = true;
    setVoiceTrackActive(true);

    const SpeechRecCtor =
      !forceActivityFallback && typeof window !== 'undefined'
        ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        : null;

    if (!SpeechRecCtor) {
      await startActivityFallbackTracking();
      return;
    }

    try {
      setVoiceTrackEngine('speech');
      const rec = new SpeechRecCtor();
      rec.lang = 'ar-SA';
      rec.continuous = true;
      rec.interimResults = true;

      rec.onresult = (evt: any) => {
        if (!voiceActiveRef.current) return;
        let combined = '';
        for (let i = evt.resultIndex; i < evt.results.length; i++) {
          combined += `${evt.results[i][0]?.transcript || ''} `;
        }
        const cleaned = combined.trim();
        if (!cleaned) return;
        setLastHeardText(cleaned);

        const firstHidden = getFirstHiddenWordIndex();
        if (firstHidden >= orderedWordEntries.length) {
          stopVoiceTracking();
          return;
        }
        const matchedIdx = matchNextMushafWordIndex(orderedWordEntries, firstHidden, cleaned, 3);
        if (matchedIdx >= firstHidden) {
          revealUpToIndex(matchedIdx);
        }
      };

      rec.onerror = (evt: any) => {
        const errCode = String(evt?.error || '');
        if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
          setVoiceTrackError('Mikrofon izni verilmedi. Tarayıcı ayarlarından izin verip tekrar dene.');
          stopVoiceTracking();
          return;
        }
        if (errCode === 'network' || errCode === 'language-not-supported' || errCode === 'audio-capture') {
          // Gracefully switch to local voice-activity tempo tracking
          if (voiceActiveRef.current) {
            try {
              rec.onend = null;
              rec.stop();
            } catch {}
            speechRecRef.current = null;
            void startActivityFallbackTracking();
          }
        }
      };

      rec.onend = () => {
        if (voiceActiveRef.current && speechRecRef.current === rec) {
          try {
            rec.start();
          } catch {
            // If browser blocks immediate restart, fallback smoothly
            void startActivityFallbackTracking();
          }
        }
      };

      speechRecRef.current = rec;
      rec.start();
    } catch {
      await startActivityFallbackTracking();
    }
  };

  const handleToggleVoiceTrack = () => {
    if (voiceTrackActive) {
      stopVoiceTracking();
    } else {
      void startVoiceTracking(false);
    }
  };

  const handleSelectPassage = (id: string) => {
    stopVoiceTracking();
    setSelectedPassageId(id);
    setRevealedWordKeys(new Set());
    setRevealedAyahs(new Set());
  };

  const handleHideAll = () => {
    setRevealedWordKeys(new Set());
    setRevealedAyahs(new Set());
    if (maskMode === 'open') setMaskMode('word');
  };

  const handleRevealAll = () => {
    setRevealedWordKeys(new Set(orderedWordEntries.map((w) => w.key)));
    setRevealedAyahs(new Set(activePassage.ayahs.map((a) => a.ayahNo)));
  };

  const handleHintNext = () => {
    if (maskMode === 'open') return;
    if (maskMode === 'line') {
      const nextHiddenAyah = activePassage.ayahs.find((a) => !revealedAyahs.has(a.ayahNo));
      if (nextHiddenAyah) {
        setRevealedAyahs((prev) => new Set(prev).add(nextHiddenAyah.ayahNo));
      }
      return;
    }
    const nextHidden = orderedWordEntries.find((w) => !isWordVisible(w.ayahNo, w.wordIdx, w.key));
    if (nextHidden) {
      setRevealedWordKeys((prev) => new Set(prev).add(nextHidden.key));
    }
  };

  const toggleFlagWord = (entry: { key: string; ayahNo: number; wordIdx: number; word: string }) => {
    onUpdateState((prev) => {
      const nextMap = { ...(prev.flaggedWords || {}) };
      if (nextMap[entry.key]) {
        delete nextMap[entry.key];
      } else {
        nextMap[entry.key] = {
          key: entry.key,
          passageId: activePassage.id,
          passageTitle: activePassage.title,
          ayahNo: entry.ayahNo,
          wordIdx: entry.wordIdx,
          word: entry.word,
          flaggedAt: new Date().toISOString()
        };
      }
      return { ...prev, flaggedWords: nextMap };
    });
  };

  const removeFlaggedWord = (key: string) => {
    onUpdateState((prev) => {
      const nextMap = { ...(prev.flaggedWords || {}) };
      delete nextMap[key];
      return { ...prev, flaggedWords: nextMap };
    });
  };

  const handleWordClick = (entry: { key: string; ayahNo: number; wordIdx: number; word: string }) => {
    if (flagMode) {
      // Ensure word is revealed when flagging so student sees what they marked
      setRevealedWordKeys((prev) => new Set(prev).add(entry.key));
      toggleFlagWord(entry);
      return;
    }

    if (maskMode === 'line') {
      setRevealedAyahs((prev) => {
        const next = new Set(prev);
        if (next.has(entry.ayahNo)) next.delete(entry.ayahNo);
        else next.add(entry.ayahNo);
        return next;
      });
      return;
    }

    if (maskMode === 'open') return;
    if (maskMode === 'first_open' && entry.wordIdx === 0) return;

    setRevealedWordKeys((prev) => {
      const next = new Set(prev);
      if (next.has(entry.key)) next.delete(entry.key);
      else next.add(entry.key);
      return next;
    });
  };

  const isCompletedPassage = (platformState.mushafCompletedIds || []).includes(activePassage.id);

  const togglePassageCompleted = () => {
    onUpdateState((prev) => {
      const exists = (prev.mushafCompletedIds || []).includes(activePassage.id);
      const nextIds = exists
        ? prev.mushafCompletedIds.filter((id) => id !== activePassage.id)
        : [...(prev.mushafCompletedIds || []), activePassage.id];
      return { ...prev, mushafCompletedIds: nextIds };
    });
  };

  const flaggedList: FlaggedMushafWord[] = useMemo(() => {
    const all = Object.values(platformState.flaggedWords || {}).sort((a, b) =>
      b.flaggedAt.localeCompare(a.flaggedAt)
    );
    if (flaggedScope === 'current') {
      return all.filter((w) => w.passageId === activePassage.id);
    }
    return all;
  }, [platformState.flaggedWords, flaggedScope, activePassage.id]);

  const blurClass =
    blurStrength === 'soft'
      ? 'blur-[4px] opacity-55'
      : blurStrength === 'medium'
      ? 'blur-[7px] opacity-40'
      : 'blur-[11px] opacity-15';

  const primaryBtn = theme?.primaryButtonClass || 'bg-amber-600 hover:bg-amber-700 text-white';
  const accentText = theme?.textAccentClass || 'text-amber-700';

  return (
    <div className="space-y-6">
      {/* Top Passage Selector & Masking Controls */}
      <div className="bg-white rounded-3xl border border-gray-200 p-5 shadow-2xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
            {GOLGELI_MUSHAF_PASSAGES.map((passage) => {
              const isSel = passage.id === activePassage.id;
              const done = (platformState.mushafCompletedIds || []).includes(passage.id);
              return (
                <button
                  key={passage.id}
                  type="button"
                  onClick={() => handleSelectPassage(passage.id)}
                  className={`px-3.5 py-2 rounded-xl border text-xs font-bold whitespace-nowrap transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                    isSel
                      ? 'bg-gray-900 text-white border-gray-900 shadow-2xs'
                      : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  {done && <CheckCircle2 size={13} className={isSel ? 'text-emerald-400' : 'text-emerald-600'} />}
                  <span>{passage.title}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center p-1 bg-gray-100 rounded-xl text-xs font-bold">
              {[
                { id: 'word', label: 'Kelime Gölgesi' },
                { id: 'first_open', label: 'İlk Kelime Açık' },
                { id: 'line', label: 'Satır Gölgesi' },
                { id: 'open', label: 'Tam Açık' }
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setMaskMode(m.id as MaskMode);
                    setRevealedWordKeys(new Set());
                    setRevealedAyahs(new Set());
                  }}
                  className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
                    maskMode === m.id ? 'bg-white text-gray-900 shadow-2xs' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-gray-100">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleVoiceTrack}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                voiceTrackActive
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                  : 'bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900'
              }`}
            >
              {voiceTrackActive ? <MicOff size={14} /> : <Mic size={14} />}
              <span>{voiceTrackActive ? 'Sesle Takibi Durdur' : 'Sesle Takip (Mikrofonla Aç)'}</span>
            </button>

            <button
              type="button"
              onClick={handleHintNext}
              disabled={maskMode === 'open' || visibleCount >= orderedWordEntries.length}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${primaryBtn}`}
            >
              <Lightbulb size={14} />
              <span>İpucu Göster (Sonraki)</span>
            </button>

            <button
              type="button"
              onClick={handleHideAll}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold transition-colors cursor-pointer"
            >
              <EyeOff size={14} />
              <span>Tümünü Gizle</span>
            </button>

            <button
              type="button"
              onClick={handleRevealAll}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold transition-colors cursor-pointer"
            >
              <Eye size={14} />
              <span>Tümünü Aç</span>
            </button>

            <button
              type="button"
              onClick={() => setFlagMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                flagMode
                  ? 'bg-rose-600 text-white border-rose-600'
                  : 'bg-white text-gray-700 border-gray-200 hover:bg-rose-50 hover:text-rose-800 hover:border-rose-200'
              }`}
            >
              <Flag size={14} />
              <span>{flagMode ? 'İşaretleme Modu Açık' : 'Zor Kelime İşaretle'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500">
              <span>Gölge:</span>
              {[
                { id: 'soft', label: 'Hafif' },
                { id: 'medium', label: 'Orta' },
                { id: 'solid', label: 'Tam' }
              ].map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBlurStrength(b.id as BlurStrength)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                    blurStrength === b.id
                      ? 'bg-gray-900 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowMeanings((v) => !v)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                showMeanings
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
              }`}
            >
              Meal {showMeanings ? 'Açık' : 'Kapalı'}
            </button>
          </div>
        </div>
      </div>

      {/* Main Split: Mushaf Reading Sheet (Left/Center) + Flagged Difficult Words Panel (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Mushaf Sheet */}
        <div className="lg:col-span-8 bg-[#FFFDF8] rounded-3xl border border-amber-200/80 p-6 sm:p-8 shadow-2xs space-y-6">
          {/* Mushaf Page Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-amber-200/70">
            <div>
              <div className="text-xs font-bold text-amber-800/80 tabular-nums">
                {activePassage.juzNo}. Cüz · Mushaf Sayfa {activePassage.mushafPage} · {activePassage.level}
              </div>
              <h2 className="text-xl font-extrabold text-gray-900 mt-0.5">
                {activePassage.title}
              </h2>
            </div>

            <div className="text-right">
              <div className="font-arabic text-2xl font-bold text-amber-950" dir="rtl">
                {activePassage.arabicTitle}
              </div>
              <div className="text-xs font-bold text-gray-500 tabular-nums">
                Açılan Kelime: {visibleCount}/{orderedWordEntries.length}
              </div>
            </div>
          </div>

          {voiceTrackError && (
            <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs font-semibold text-rose-800">
              {voiceTrackError}
            </div>
          )}

          {voiceTrackActive && (
            <div className="rounded-2xl bg-emerald-50/90 border border-emerald-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <span className="mt-1 w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                <div className="min-w-0 space-y-0.5">
                  <div className="text-xs font-extrabold text-emerald-950 flex flex-wrap items-center gap-2">
                    <span>
                      {voiceTrackEngine === 'speech'
                        ? 'Sesle Takip Aktif (Arapça Ses Tanıma)'
                        : 'Sesle Takip Aktif (Ses Aktivitesi / Tempo Modu)'}
                    </span>
                    <span className="text-[11px] font-bold text-emerald-700 tabular-nums">
                      {visibleCount}/{orderedWordEntries.length} açıldı
                    </span>
                  </div>
                  <p className="text-[11px] text-emerald-900/80">
                    {voiceTrackEngine === 'speech'
                      ? lastHeardText
                        ? `Algılanan: ${lastHeardText}`
                        : 'Ezberini sesli okudukça kelimelerin üzerindeki gölge sırayla otomatik açılır.'
                      : 'Sesli okudukça konuşma ritmine göre sıradaki kelimenin gölgesi otomatik açılır.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {voiceTrackEngine === 'speech' ? (
                  <button
                    type="button"
                    onClick={() => void startVoiceTracking(true)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-emerald-800 hover:bg-emerald-100 text-[11px] font-bold cursor-pointer"
                    title="Ses tanıma yerine konuşma ritmiyle açma moduna geç"
                  >
                    Tempo Moduna Geç
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-1 bg-white border border-emerald-200 rounded-lg p-0.5 text-[11px] font-bold">
                    <span className="px-1.5 text-emerald-700 tabular-nums">Ses %{voiceLevelPct}</span>
                    {[
                      { ms: 1200, label: 'Yavaş' },
                      { ms: 850, label: 'Orta' },
                      { ms: 580, label: 'Hızlı' }
                    ].map((p) => (
                      <button
                        key={p.ms}
                        type="button"
                        onClick={() => setVoicePaceMs(p.ms)}
                        className={`px-2 py-0.5 rounded-md cursor-pointer ${
                          voicePaceMs === p.ms ? 'bg-emerald-600 text-white' : 'text-emerald-800 hover:bg-emerald-50'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  onClick={stopVoiceTracking}
                  className="px-3 py-1 rounded-lg bg-gray-900 text-white text-[11px] font-bold cursor-pointer"
                >
                  Durdur
                </button>
              </div>
            </div>
          )}

          {flagMode && (
            <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs font-semibold text-rose-900 flex items-center justify-between gap-2">
              <span>
                İşaretleme modu aktif: Zorlandığın herhangi bir kelimenin üzerine tıklayarak tekrar listene ekleyebilir veya çıkarabilirsin.
              </span>
              <button
                type="button"
                onClick={() => setFlagMode(false)}
                className="text-rose-700 font-extrabold underline shrink-0 cursor-pointer"
              >
                Bitir
              </button>
            </div>
          )}

          {activePassage.bismillah && (
            <div className="text-center py-1 font-arabic text-2xl sm:text-3xl font-bold text-amber-950/90" dir="rtl">
              بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيمِ
            </div>
          )}

          {/* Ayahs with Shadow/Blur Words */}
          <div className="space-y-4">
            {activePassage.ayahs.map((ayah) => {
              const ayahHiddenInLineMode = maskMode === 'line' && !revealedAyahs.has(ayah.ayahNo);
              return (
                <div
                  key={ayah.ayahNo}
                  className="rounded-2xl bg-white/85 border border-amber-200/60 px-5 py-4 space-y-2.5"
                >
                  <div
                    className="flex flex-wrap items-center justify-start gap-x-2.5 gap-y-3 font-arabic text-3xl sm:text-[34px] leading-[2.1] text-gray-900"
                    dir="rtl"
                  >
                    {ayah.words.map((word, wIdx) => {
                      const key = `${activePassage.id}_${ayah.ayahNo}_${wIdx}`;
                      const visible = isWordVisible(ayah.ayahNo, wIdx, key);
                      const isFlagged = Boolean(platformState.flaggedWords?.[key]);
                      const isNextVoiceTarget = voiceTrackActive && nextHiddenEntry?.key === key;

                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() =>
                            handleWordClick({
                              key,
                              ayahNo: ayah.ayahNo,
                              wordIdx: wIdx,
                              word
                            })
                          }
                          title={
                            flagMode
                              ? 'Zorlanılan kelime olarak işaretle/kaldır'
                              : visible
                              ? 'Tekrar gizlemek için tıkla'
                              : 'Kelimeyi açmak için tıkla'
                          }
                          className={`relative px-2 py-0.5 rounded-xl transition-all duration-200 cursor-pointer select-none border ${
                            isFlagged
                              ? 'bg-rose-50 border-rose-300 text-rose-950'
                              : isNextVoiceTarget
                              ? 'bg-emerald-100/80 border-emerald-400 ring-2 ring-emerald-400/40'
                              : visible
                              ? 'bg-transparent border-transparent hover:bg-amber-50/70'
                              : 'bg-slate-200/75 border-slate-300/60 hover:bg-amber-100/70 hover:border-amber-300'
                          }`}
                        >
                          <span
                            className={`inline-block transition-all duration-200 ${
                              visible && !ayahHiddenInLineMode ? 'blur-0 opacity-100' : blurClass
                            }`}
                          >
                            {word}
                          </span>
                          {isFlagged && (
                            <span
                              className="absolute -top-1 -left-1 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-white"
                              aria-label="Zorlanılan kelime"
                            />
                          )}
                        </button>
                      );
                    })}

                    {/* Verse Number Ornament */}
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-amber-300 bg-amber-50 text-amber-900 text-sm font-sans font-extrabold tabular-nums mx-1">
                      {ayah.ayahNo}
                    </span>

                    {/* Quick Listen Ayah Button */}
                    <button
                      type="button"
                      onClick={() => speakArabicText(ayah.words.join(' '), 0.8)}
                      title="Bu ayeti dinle"
                      className="w-8 h-8 rounded-xl bg-amber-50/80 hover:bg-amber-100 border border-amber-200 text-amber-800 flex items-center justify-center cursor-pointer transition-colors mr-auto"
                    >
                      <Volume2 size={14} />
                    </button>
                  </div>

                  {showMeanings && (
                    <div className="text-xs text-gray-600 pt-2 border-t border-amber-100">
                      <span className="font-bold text-gray-800 mr-1 tabular-nums">{ayah.ayahNo}.</span>
                      {ayah.meaning}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Page Footer Action */}
          <div className="pt-4 border-t border-amber-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-gray-600">
              Kelimeye tıklayarak tek tek açabilir, “İpucu Göster”i kullanabilir veya “Sesle Takip” ile okuyarak gölgeleri otomatik açabilirsin.
            </div>
            <button
              type="button"
              onClick={togglePassageCompleted}
              className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                isCompletedPassage
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-white hover:bg-amber-50 border border-amber-300 text-amber-950'
              }`}
            >
              <CheckCircle2 size={15} />
              <span>{isCompletedPassage ? 'Ezber Kontrolü Tamamlandı' : 'Bu Sayfayı Tamamladım'}</span>
            </button>
          </div>
        </div>

        {/* Right Sidebar: Flagged Difficult Words (Takıldığım Kelimeler) */}
        <div className="lg:col-span-4 bg-white rounded-3xl border border-gray-200 p-6 shadow-2xs space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-base font-extrabold text-gray-900 flex items-center gap-2">
                <Bookmark size={17} className="text-rose-600" />
                <span>Takıldığım Kelimeler</span>
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Zorlandığın kelimeleri burada toplayıp özellikle tekrar et.
              </p>
            </div>
            <span className="text-xs font-extrabold text-rose-700 tabular-nums">
              {Object.keys(platformState.flaggedWords || {}).length}
            </span>
          </div>

          <div className="inline-flex items-center p-1 bg-gray-100 rounded-xl w-full text-xs font-bold">
            <button
              type="button"
              onClick={() => setFlaggedScope('current')}
              className={`flex-1 py-1.5 rounded-lg transition-colors cursor-pointer ${
                flaggedScope === 'current' ? 'bg-white text-gray-900 shadow-2xs' : 'text-gray-600'
              }`}
            >
              Bu Sayfa
            </button>
            <button
              type="button"
              onClick={() => setFlaggedScope('all')}
              className={`flex-1 py-1.5 rounded-lg transition-colors cursor-pointer ${
                flaggedScope === 'all' ? 'bg-white text-gray-900 shadow-2xs' : 'text-gray-600'
              }`}
            >
              Tüm Kayıtlar
            </button>
          </div>

          {flaggedList.length === 0 ? (
            <div className="rounded-2xl bg-slate-50 border border-gray-200 p-5 text-center space-y-2">
              <div className="text-xs font-bold text-gray-700">
                Henüz işaretlenmiş zor kelime yok
              </div>
              <p className="text-[11px] text-gray-500 leading-relaxed">
                Üstteki <strong>“Zor Kelime İşaretle”</strong> butonunu açıp ezberlerken takıldığın kelimelere dokunabilirsin.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
              {flaggedList.map((item) => (
                <div
                  key={item.key}
                  className="rounded-2xl border border-rose-200/80 bg-rose-50/40 px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-arabic text-2xl font-bold text-gray-900 leading-tight" dir="rtl">
                      {item.word}
                    </div>
                    <div className="text-[11px] font-semibold text-gray-500 mt-1">
                      {item.passageTitle} · {item.ayahNo}. Ayet
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => speakArabicText(item.word, 0.72)}
                      title="Kelimeyi dinle"
                      className="w-8 h-8 rounded-xl bg-white hover:bg-gray-100 border border-gray-200 text-gray-700 flex items-center justify-center cursor-pointer"
                    >
                      <Volume2 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeFlaggedWord(item.key)}
                      title="Öğrendim, listeden kaldır"
                      className="w-8 h-8 rounded-xl bg-white hover:bg-emerald-50 border border-gray-200 hover:border-emerald-300 text-gray-600 hover:text-emerald-700 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Quick Reset Hint */}
          <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
            <span>Tamamlanan Sayfa:</span>
            <strong className={`tabular-nums ${accentText}`}>
              {(platformState.mushafCompletedIds || []).length}/{GOLGELI_MUSHAF_PASSAGES.length}
            </strong>
          </div>
        </div>
      </div>
    </div>
  );
};
