import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Mic,
  Pause,
  Play,
  Repeat,
  Square,
  Trash2,
  Volume2
} from 'lucide-react';
import { SESLI_LESSONS, SesliLesson } from '../../../data/rahleKuranPlatformData';
import {
  KuranPlatformStudentState,
  speakArabicText
} from '../../../utils/rahleKuranPlatformService';
import { MotivationThemeClasses } from '../../../utils/rahleMotivation';

interface SesliOgrenmeTabProps {
  platformState: KuranPlatformStudentState;
  onUpdateState: (updater: (prev: KuranPlatformStudentState) => KuranPlatformStudentState) => void;
  theme?: MotivationThemeClasses | null;
}

type VoiceEngine = 'qari' | 'tts';

export const SesliOgrenmeTab: React.FC<SesliOgrenmeTabProps> = ({
  platformState,
  onUpdateState,
  theme
}) => {
  const [selectedLessonId, setSelectedLessonId] = useState<string>(SESLI_LESSONS[0].id);
  const [activeLineIdx, setActiveLineIdx] = useState<number>(0);
  const [isPlayingRef, setIsPlayingRef] = useState<boolean>(false);
  const [isPlayingAll, setIsPlayingAll] = useState<boolean>(false);
  const [playbackRate, setPlaybackRate] = useState<number>(0.9);
  const [loopActiveLine, setLoopActiveLine] = useState<boolean>(false);
  const [voiceEngine, setVoiceEngine] = useState<VoiceEngine>('qari');
  const [audioStatusNote, setAudioStatusNote] = useState<string>('');

  // Microphone Recording State
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [isPlayingOwn, setIsPlayingOwn] = useState<boolean>(false);
  const [micError, setMicError] = useState<string>('');
  const [waveBars, setWaveBars] = useState<number[]>(() => Array(16).fill(14));
  const [selfChecks, setSelfChecks] = useState<{ mahrec: boolean; tecvid: boolean; akicilik: boolean }>({
    mahrec: false,
    tecvid: false,
    akicilik: false
  });

  const refAudioEl = useRef<HTMLAudioElement | null>(null);
  const ownAudioEl = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const playAllFlagRef = useRef<boolean>(false);
  const loopFlagRef = useRef<boolean>(false);

  useEffect(() => {
    loopFlagRef.current = loopActiveLine;
  }, [loopActiveLine]);

  const activeLesson: SesliLesson = useMemo(
    () => SESLI_LESSONS.find((l) => l.id === selectedLessonId) || SESLI_LESSONS[0],
    [selectedLessonId]
  );

  const activeLine = activeLesson.lines[activeLineIdx] || activeLesson.lines[0];

  const stopReferenceAudio = () => {
    playAllFlagRef.current = false;
    setIsPlayingAll(false);
    setIsPlayingRef(false);
    if (refAudioEl.current) {
      refAudioEl.current.pause();
      refAudioEl.current.currentTime = 0;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  const stopOwnAudio = () => {
    setIsPlayingOwn(false);
    if (ownAudioEl.current) {
      ownAudioEl.current.pause();
      ownAudioEl.current.currentTime = 0;
    }
  };

  const cleanupRecordingStream = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    setWaveBars(Array(16).fill(14));
  };

  useEffect(() => {
    return () => {
      stopReferenceAudio();
      stopOwnAudio();
      cleanupRecordingStream();
      if (recordedUrl) {
        URL.revokeObjectURL(recordedUrl);
      }
    };
  }, []);

  const handleSelectLesson = (lessonId: string) => {
    stopReferenceAudio();
    stopOwnAudio();
    setSelectedLessonId(lessonId);
    setActiveLineIdx(0);
    setAudioStatusNote('');
    setSelfChecks({ mahrec: false, tecvid: false, akicilik: false });
  };

  const playLine = (lineIdx: number, continueSequence: boolean = false) => {
    stopOwnAudio();
    const targetLine = activeLesson.lines[lineIdx];
    if (!targetLine) {
      stopReferenceAudio();
      return;
    }

    setActiveLineIdx(lineIdx);
    setIsPlayingRef(true);
    playAllFlagRef.current = continueSequence;
    setIsPlayingAll(continueSequence);
    setAudioStatusNote('');

    const onLineFinished = () => {
      if (loopFlagRef.current && !playAllFlagRef.current) {
        playLine(lineIdx, false);
        return;
      }
      if (playAllFlagRef.current && lineIdx + 1 < activeLesson.lines.length) {
        playLine(lineIdx + 1, true);
      } else {
        playAllFlagRef.current = false;
        setIsPlayingAll(false);
        setIsPlayingRef(false);
      }
    };

    const runTtsFallback = (reasonNote?: string) => {
      if (reasonNote) setAudioStatusNote(reasonNote);
      const ok = speakArabicText(targetLine.arabic, playbackRate, onLineFinished);
      if (!ok) {
        setAudioStatusNote('Tarayıcı ses sentezi desteklemiyor; metni takip ederek okuyabilirsiniz.');
        setIsPlayingRef(false);
        setIsPlayingAll(false);
      }
    };

    if (voiceEngine === 'qari' && targetLine.everyAyahCode) {
      if (refAudioEl.current) {
        refAudioEl.current.pause();
      }
      const audio = new Audio(
        `https://everyayah.com/data/Alafasy_128kbps/${targetLine.everyAyahCode}.mp3`
      );
      audio.playbackRate = playbackRate;
      refAudioEl.current = audio;
      audio.onended = onLineFinished;
      audio.onerror = () => {
        runTtsFallback('Kari sesine şu an erişilemedi, tarayıcı seslendirmesiyle devam ediliyor.');
      };
      audio.play().catch(() => {
        runTtsFallback('Tarayıcı seslendirmesi ile oynatılıyor.');
      });
    } else {
      runTtsFallback();
    }
  };

  const startRecording = async () => {
    stopReferenceAudio();
    stopOwnAudio();
    setMicError('');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMicError('Bu tarayıcı mikrofon kaydını desteklemiyor.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      chunksRef.current = [];

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (recordedUrl) {
          URL.revokeObjectURL(recordedUrl);
        }
        const nextUrl = URL.createObjectURL(blob);
        setRecordedUrl(nextUrl);
        cleanupRecordingStream();
      };

      // Live audio visualizer
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        const dataArr = new Uint8Array(analyser.frequencyBinCount);

        const updateBars = () => {
          analyser.getByteFrequencyData(dataArr);
          const nextBars: number[] = [];
          for (let i = 0; i < 16; i++) {
            const val = dataArr[i] || 0;
            nextBars.push(Math.max(12, Math.min(100, Math.round((val / 255) * 100))));
          }
          setWaveBars(nextBars);
          rafRef.current = requestAnimationFrame(updateBars);
        };
        updateBars();
      }

      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setMicError('Mikrofon izni verilmedi veya mikrofon bulunamadı. Tarayıcı ayarlarından izin verebilirsin.');
      cleanupRecordingStream();
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const togglePlayOwnRecording = () => {
    if (!recordedUrl) return;
    if (isPlayingOwn) {
      stopOwnAudio();
      return;
    }
    stopReferenceAudio();
    const audio = new Audio(recordedUrl);
    ownAudioEl.current = audio;
    audio.onended = () => setIsPlayingOwn(false);
    audio.onerror = () => setIsPlayingOwn(false);
    setIsPlayingOwn(true);
    audio.play().catch(() => setIsPlayingOwn(false));
  };

  const clearRecording = () => {
    stopOwnAudio();
    if (recordedUrl) {
      URL.revokeObjectURL(recordedUrl);
    }
    setRecordedUrl(null);
    setRecordingSeconds(0);
  };

  const handleLogPractice = () => {
    onUpdateState((prev) => ({
      ...prev,
      sesliPracticeCounts: {
        ...(prev.sesliPracticeCounts || {}),
        [activeLesson.id]: (prev.sesliPracticeCounts?.[activeLesson.id] || 0) + 1
      }
    }));
  };

  const formatTimer = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const primaryBtn = theme?.primaryButtonClass || 'bg-amber-600 hover:bg-amber-700 text-white';
  const accentText = theme?.textAccentClass || 'text-amber-700';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Sidebar: Sure / Ayet & Harf Selection */}
      <div className="lg:col-span-4 bg-white rounded-3xl border border-gray-200 p-5 shadow-2xs space-y-4">
        <div>
          <h3 className="text-base font-extrabold text-gray-900">Sesli Çalışma Listesi</h3>
          <p className="text-xs text-gray-500 mt-0.5">
            Sure veya harf talimi seçip dinle, ardından kendi sesini kaydet.
          </p>
        </div>

        <div className="space-y-2">
          {SESLI_LESSONS.map((lesson) => {
            const isSel = lesson.id === activeLesson.id;
            const count = platformState.sesliPracticeCounts?.[lesson.id] || 0;
            return (
              <button
                key={lesson.id}
                type="button"
                onClick={() => handleSelectLesson(lesson.id)}
                className={`w-full text-left px-4 py-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                  isSel
                    ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                    : 'bg-white border-gray-200 hover:bg-gray-50 text-gray-900'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-bold truncate">{lesson.title}</div>
                  <div className={`text-xs truncate mt-0.5 ${isSel ? 'text-slate-300' : 'text-gray-500'}`}>
                    {lesson.subtitle} · {lesson.juzInfo}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className={`font-arabic text-base font-bold ${isSel ? 'text-amber-300' : 'text-gray-700'}`} dir="rtl">
                    {lesson.arabicTitle}
                  </div>
                  {count > 0 && (
                    <div className={`text-[11px] font-bold tabular-nums mt-0.5 ${isSel ? 'text-emerald-300' : 'text-emerald-700'}`}>
                      {count} tekrar
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Main Studio: Reference Player + Ayah Cards + Voice Comparison Recorder */}
      <div className="lg:col-span-8 space-y-6">
        {/* Reference Audio Player Card */}
        <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-2xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100">
            <div>
              <div className="text-xs font-semibold text-gray-500">
                {activeLesson.juzInfo} · {activeLesson.lines.length} bölüm
              </div>
              <h2 className="text-xl font-extrabold text-gray-900 mt-0.5">
                {activeLesson.title}
              </h2>
            </div>

            {/* Engine & Speed Controls */}
            <div className="flex flex-wrap items-center gap-2">
              {activeLesson.type === 'sure' && (
                <div className="inline-flex items-center p-1 bg-gray-100 rounded-xl text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      stopReferenceAudio();
                      setVoiceEngine('qari');
                    }}
                    className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                      voiceEngine === 'qari' ? 'bg-white text-gray-900 shadow-2xs' : 'text-gray-600'
                    }`}
                  >
                    Kari Sesi
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stopReferenceAudio();
                      setVoiceEngine('tts');
                    }}
                    className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                      voiceEngine === 'tts' ? 'bg-white text-gray-900 shadow-2xs' : 'text-gray-600'
                    }`}
                  >
                    Yavaş Talim
                  </button>
                </div>
              )}

              <div className="inline-flex items-center p-1 bg-gray-100 rounded-xl text-xs font-bold tabular-nums">
                {[0.75, 0.9, 1.0].map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => setPlaybackRate(rate)}
                    className={`px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                      playbackRate === rate ? 'bg-white text-gray-900 shadow-2xs' : 'text-gray-600'
                    }`}
                  >
                    {rate}x
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Active Focus Ayah Spotlight */}
          {activeLine && (
            <div className="rounded-2xl bg-slate-50 border border-gray-200 p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold text-gray-500 tabular-nums">
                  Seçili Bölüm: {activeLine.ayahNo}. {activeLesson.type === 'sure' ? 'Ayet' : 'Talim'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setLoopActiveLine((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                      loopActiveLine
                        ? 'bg-gray-900 text-white border-gray-900'
                        : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-100'
                    }`}
                  >
                    <Repeat size={13} />
                    <span>{loopActiveLine ? 'Tekrar Açık' : 'Tekrarla'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => (isPlayingRef && !isPlayingAll ? stopReferenceAudio() : playLine(activeLineIdx, false))}
                    className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${primaryBtn}`}
                  >
                    {isPlayingRef && !isPlayingAll ? <Pause size={14} /> : <Play size={14} />}
                    <span>{isPlayingRef && !isPlayingAll ? 'Durdur' : 'Örneği Dinle'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => (isPlayingAll ? stopReferenceAudio() : playLine(0, true))}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white hover:bg-gray-100 border border-gray-200 text-xs font-bold text-gray-800 transition-colors cursor-pointer"
                  >
                    <Volume2 size={14} />
                    <span>{isPlayingAll ? 'Durdur' : 'Tümünü Dinle'}</span>
                  </button>
                </div>
              </div>

              <div
                className="font-arabic text-3xl sm:text-4xl font-bold text-gray-900 text-right leading-[2.15] py-2"
                dir="rtl"
              >
                {activeLine.arabic}
              </div>

              <div className="space-y-1 pt-2 border-t border-gray-200/80">
                <div className="text-sm font-bold text-gray-800">{activeLine.translit}</div>
                <div className="text-xs text-gray-600">{activeLine.meaning}</div>
              </div>

              {audioStatusNote && (
                <div className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2">
                  {audioStatusNote}
                </div>
              )}
            </div>
          )}

          {/* Coaching Tip */}
          <div className="text-xs text-gray-700 bg-slate-50/70 border border-gray-200/80 rounded-2xl px-4 py-3">
            <strong className="text-gray-900">Okuma İpucu:</strong> {activeLesson.focusTip}
          </div>

          {/* Clickable Ayah List */}
          <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
            {activeLesson.lines.map((line, idx) => {
              const isSelected = idx === activeLineIdx;
              return (
                <button
                  key={line.ayahNo}
                  type="button"
                  onClick={() => playLine(idx, false)}
                  className={`w-full text-left px-4 py-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-4 ${
                    isSelected
                      ? 'bg-amber-50/60 border-amber-300'
                      : 'bg-white border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-lg text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums ${
                        isSelected ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {line.ayahNo}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-gray-800 truncate">{line.translit}</div>
                      <div className="text-[11px] text-gray-500 truncate">{line.meaning}</div>
                    </div>
                  </div>

                  <div className="font-arabic text-xl font-bold text-gray-900 shrink-0 max-w-[48%] truncate" dir="rtl">
                    {line.arabic}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Microphone Recording & Side-by-Side Comparison Studio */}
        <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-2xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-gray-900">
                Kendi Sesini Kaydet &amp; Karşılaştır
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Seçili ayeti mikrofona oku, ardından örnek seslendirmeyle peş peşe dinleyerek farkları kontrol et.
              </p>
            </div>
            <div className="text-xs font-bold text-gray-600 tabular-nums">
              Bu Sure Tekrarın:{' '}
              <strong className={accentText}>
                {platformState.sesliPracticeCounts?.[activeLesson.id] || 0}
              </strong>
            </div>
          </div>

          {micError && (
            <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-semibold text-rose-800">
              {micError}
            </div>
          )}

          {/* Recorder Controls + Live Waveform */}
          <div className="rounded-2xl bg-slate-50 border border-gray-200 p-5 flex flex-col md:flex-row items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              {!isRecording ? (
                <button
                  type="button"
                  onClick={startRecording}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold transition-colors cursor-pointer shadow-xs"
                >
                  <Mic size={17} />
                  <span>{recordedUrl ? 'Yeniden Kaydet' : 'Kayda Başla'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-gray-900 hover:bg-gray-800 text-white text-sm font-bold transition-colors cursor-pointer shadow-xs"
                >
                  <Square size={15} />
                  <span>Kaydı Durdur</span>
                </button>
              )}

              <div>
                <div className="text-lg font-extrabold text-gray-900 tabular-nums leading-none">
                  {formatTimer(recordingSeconds)}
                </div>
                <div className="text-xs text-gray-500 mt-1">
                  {isRecording
                    ? 'Mikrofon dinliyor...'
                    : recordedUrl
                    ? 'Ses kaydın hazır'
                    : 'Kayıt bekleniyor'}
                </div>
              </div>
            </div>

            {/* 16-bar live amplitude visualization */}
            <div className="flex items-center gap-1.5 h-12 px-2" aria-hidden="true">
              {waveBars.map((height, idx) => (
                <div
                  key={idx}
                  className={`w-1.5 rounded-full transition-all duration-100 ${
                    isRecording ? 'bg-rose-500' : recordedUrl ? 'bg-emerald-500/70' : 'bg-gray-300'
                  }`}
                  style={{ height: `${Math.max(18, height)}%` }}
                />
              ))}
            </div>
          </div>

          {/* Side-by-Side Comparison & Self-Evaluation */}
          {recordedUrl && (
            <div className="space-y-4 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => (isPlayingRef ? stopReferenceAudio() : playLine(activeLineIdx, false))}
                  className="px-4 py-3.5 rounded-2xl border border-gray-200 bg-white hover:bg-gray-50 text-left transition-colors cursor-pointer flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-extrabold text-gray-900">1. Örnek Seslendirme</div>
                    <div className="text-[11px] text-gray-500 mt-0.5">Referans okuyuşu dinle</div>
                  </div>
                  <div className="w-9 h-9 rounded-xl bg-gray-100 text-gray-800 flex items-center justify-center shrink-0">
                    {isPlayingRef ? <Pause size={15} /> : <Play size={15} />}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={togglePlayOwnRecording}
                  className="px-4 py-3.5 rounded-2xl border border-emerald-200 bg-emerald-50/50 hover:bg-emerald-50 text-left transition-colors cursor-pointer flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-extrabold text-emerald-950">2. Kendi Ses Kaydın</div>
                    <div className="text-[11px] text-emerald-800/80 mt-0.5">Karşılaştırarak kontrol et</div>
                  </div>
                  <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    {isPlayingOwn ? <Pause size={15} /> : <Play size={15} />}
                  </div>
                </button>
              </div>

              {/* Self-Check & Log Practice */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-gray-100">
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { key: 'mahrec', label: 'Mahreçler net' },
                    { key: 'tecvid', label: 'Med & tecvid dengeli' },
                    { key: 'akicilik', label: 'Akıcı okudum' }
                  ].map((chk) => {
                    const checked = selfChecks[chk.key as keyof typeof selfChecks];
                    return (
                      <button
                        key={chk.key}
                        type="button"
                        onClick={() =>
                          setSelfChecks((prev) => ({
                            ...prev,
                            [chk.key]: !prev[chk.key as keyof typeof prev]
                          }))
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                          checked
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                            : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                        }`}
                      >
                        <CheckCircle2 size={13} />
                        <span>{chk.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={clearRecording}
                    className="p-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 transition-colors cursor-pointer"
                    title="Kaydı sil"
                  >
                    <Trash2 size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={handleLogPractice}
                    className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${primaryBtn}`}
                  >
                    Tekrarı Kaydet (+1)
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
