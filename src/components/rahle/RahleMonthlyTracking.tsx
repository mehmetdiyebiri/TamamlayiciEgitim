import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { 
  Calendar as CalendarIcon, 
  ChevronLeft, 
  ChevronRight, 
  Save, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  Sparkles, 
  BookOpen, 
  Award, 
  Users, 
  Bookmark, 
  Layers, 
  Filter, 
  CalendarDays, 
  FileSpreadsheet, 
  Check, 
  X, 
  Printer, 
  Zap,
  Info,
  Edit3,
  RotateCcw,
  RefreshCw,
  Loader2,
  Plus,
  Trash2,
  AlertTriangle,
  ShieldAlert,
  Timer
} from 'lucide-react';
import { RahleStudentProfile, RahleDailyEntry, RahleDailyStatus, RahleExtraLesson, RahleDonusRecord } from '../../types/rahle';
import { getStatusBadge, calculateHafizlikStats, getDayLessons, getDayLessonCount, isStudentInYuzundenStage } from '../../utils/rahleData';
import {
  evaluateHaslamaWarning,
  evaluateWeeklyLessonStatus,
  getActiveTurnDurationAnalysis,
  getPriorRiskyCuzWarning,
  getQualityMetaByPoint
} from '../../utils/rahleAnalytics';
import { RahleDonusResultChart } from './RahleDonusResultChart';
import { RahleHistory } from './RahleHistory';
import { RahleYuzundenStudentTracking } from './RahleYuzundenStudentTracking';
import { RahleTabId } from './RahleThreeColumnChrome';
import { ConfirmModal, ModalBackdrop } from '../ui/Modals';
import { PrintButton } from '../ui/ActionExportButton';
import { InfoTooltip } from '../ui/InfoTooltip';

export type RahleTrackingViewMode = 'all' | 'weekly' | 'monthly' | 'class_bulk' | 'history';

interface RahleMonthlyTrackingProps {
  profile: RahleStudentProfile;
  allProfiles: Record<string, RahleStudentProfile>;
  selectedClass: string | null;
  onSaveDailyEntry: (studentKey: string, entry: RahleDailyEntry) => void | Promise<boolean | void>;
  onSaveMultipleEntries?: (studentKey: string, entries: RahleDailyEntry[]) => void | Promise<boolean | void>;
  onSaveBulkEntries: (entries: Record<string, RahleDailyEntry>) => void | Promise<boolean | void>;
  onDeleteDailyEntry: (dateStr: string) => void | Promise<boolean | void>;
  onAddDonusRecord?: (record: RahleDonusRecord) => void;
  onUpdateDonusRecord?: (index: number, record: RahleDonusRecord) => void;
  initialViewMode?: RahleTrackingViewMode;
  studentsInClass: string[];
  onSelectStudent?: (student: string) => void;
  onSelectClass?: (className: string) => void;
  classes?: Record<string, string[]>;
  isStudent?: boolean;
  activeSchoolId?: string;
  onOpenTab?: (tab: RahleTabId) => void;
}

// Day of week info in Turkish (0: Sunday, 1: Monday, ... 6: Saturday)
const DAY_NAMES = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const SHORT_DAY_NAMES = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];

const MONTHS = [
  { num: 1, name: 'Ocak' },
  { num: 2, name: 'Şubat' },
  { num: 3, name: 'Mart' },
  { num: 4, name: 'Nisan' },
  { num: 5, name: 'Mayıs' },
  { num: 6, name: 'Haziran' },
  { num: 7, name: 'Temmuz' },
  { num: 8, name: 'Ağustos' },
  { num: 9, name: 'Eylül' },
  { num: 10, name: 'Ekim' },
  { num: 11, name: 'Kasım' },
  { num: 12, name: 'Aralık' }
];

export type RahleScoreLevel = 'zayif' | 'orta' | 'iyi' | 'pekiyi';

const getScoreLevelFromScore = (score?: number, scoreLevel?: RahleScoreLevel): RahleScoreLevel => {
  if (scoreLevel) return scoreLevel;
  const s = score ?? 85;
  if (s < 60) return 'zayif';
  if (s < 78) return 'orta';
  if (s < 93) return 'iyi';
  return 'pekiyi';
};

const getScoreFromLevel = (level: RahleScoreLevel): number => {
  if (level === 'zayif') return 50;
  if (level === 'orta') return 70;
  if (level === 'iyi') return 85;
  return 100;
};

const getScoreLevelMeta = (level: RahleScoreLevel) => {
  if (level === 'zayif') {
    return {
      label: '1: Zayıf',
      textClass: 'text-rose-600',
      activeClass: 'bg-rose-600 text-white border-rose-600 shadow-xs',
      idleClass: 'bg-rose-50/70 text-rose-600 border-rose-200 hover:bg-rose-100/80'
    };
  }
  if (level === 'orta') {
    return {
      label: '2: Orta',
      textClass: 'text-amber-600',
      activeClass: 'bg-amber-500 text-white border-amber-500 shadow-xs',
      idleClass: 'bg-amber-50/70 text-amber-700 border-amber-200 hover:bg-amber-100/80'
    };
  }
  if (level === 'iyi') {
    return {
      label: '3: İyi',
      textClass: 'text-sky-600',
      activeClass: 'bg-sky-600 text-white border-sky-600 shadow-xs',
      idleClass: 'bg-sky-50/70 text-sky-700 border-sky-200 hover:bg-sky-100/80'
    };
  }
  return {
    label: '4: Pekiyi',
    textClass: 'text-emerald-600',
    activeClass: 'bg-emerald-600 text-white border-emerald-600 shadow-xs',
    idleClass: 'bg-emerald-50/70 text-emerald-700 border-emerald-200 hover:bg-emerald-100/80'
  };
};

export interface ExtraLessonDraft {
  id: string;
  donusNo?: number;
  cuzNo: number;
  pageNo: number;
  pageCount: number;
  score: number;
  scoreLevel: RahleScoreLevel;
  mistakeCount: number;
  mistakeNotes: string;
  teacherNote: string;
  createdAt?: string;
}

export interface WeekDayDraft {
  date: string; // YYYY-MM-DD
  dayName: string;
  dayNumber: number; // 1-31
  isSunday: boolean;
  status: RahleDailyStatus;
  cuzNo: number;
  pageNo: number;
  pageCount: number;
  yuzunePageCount?: number;
  score: number;
  scoreLevel: RahleScoreLevel;
  mistakeCount: number;
  mistakeNotes: string;
  teacherNote: string;
  extraLessons: ExtraLessonDraft[];
  isSavedInDb: boolean;
  isModified: boolean;
}

export const RahleMonthlyTracking: React.FC<RahleMonthlyTrackingProps> = ({
  profile,
  allProfiles,
  selectedClass,
  onSaveDailyEntry,
  onSaveMultipleEntries,
  onSaveBulkEntries,
  onDeleteDailyEntry,
  onAddDonusRecord,
  onUpdateDonusRecord,
  initialViewMode = 'all',
  studentsInClass = [],
  onSelectStudent,
  onSelectClass,
  classes = {},
  isStudent = false,
  activeSchoolId = 'default',
  onOpenTab
}) => {
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);
  const initialDate = useMemo(() => new Date(), []);
  const syncedStats = useMemo(() => calculateHafizlikStats(profile), [profile]);
  const haslamaWarning = useMemo(() => evaluateHaslamaWarning(profile), [profile]);
  const activeDuration = useMemo(() => getActiveTurnDurationAnalysis(profile), [profile]);

  // View Mode: 'all' (Tümleşik), 'weekly' (Haftalık Ders Girişi), 'monthly' (Aylık HETS Çizelgesi), 'class_bulk' (Sınıf Haftalık), 'history' (Dönüş & Hatim Geçmişi)
  const [viewMode, setViewMode] = useState<RahleTrackingViewMode>(initialViewMode);

  useEffect(() => {
    setViewMode(initialViewMode);
  }, [initialViewMode]);

  // Month & Year State
  const [selectedYear, setSelectedYear] = useState<number>(initialDate.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(initialDate.getMonth() + 1);

  // Selected Week Index (0..4/5)
  const [selectedWeekIndex, setSelectedWeekIndex] = useState<number>(0);

  // Active cell detail modal for monthly matrix (always reads latest entry + supports live editing)
  const [activeCellDetail, setActiveCellDetail] = useState<{ date: string; entry?: RahleDailyEntry } | null>(null);
  const [modalDraft, setModalDraft] = useState<WeekDayDraft | null>(null);
  const [isModalSaving, setIsModalSaving] = useState(false);

  // Success / Error save toast & live auto-save status (like ARİF PortfolioPanel)
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [autoSaveStatus, setAutoSaveStatus] = useState<'saved' | 'unsaved' | 'saving' | 'error'>('saved');
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedTime, setLastSavedTime] = useState<string | null>(null);

  // Helper: Format Date YYYY-MM-DD
  const formatDateStr = (y: number, m: number, d: number) => {
    return `${y}-${m.toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}`;
  };

  // Days in selected month
  const daysInMonth = useMemo(() => {
    return new Date(selectedYear, selectedMonth, 0).getDate();
  }, [selectedYear, selectedMonth]);

  // Compute weeks of the selected month
  // A week groups 7 days starting from Monday or beginning of month
  const monthWeeks = useMemo(() => {
    const weeks: { index: number; label: string; startDate: string; endDate: string; dates: string[] }[] = [];
    
    // Divide days into chunks of 7 days (or calendar Monday-to-Sunday weeks)
    let currentChunk: string[] = [];
    let weekCounter = 1;

    for (let day = 1; day <= daysInMonth; day++) {
      const dStr = formatDateStr(selectedYear, selectedMonth, day);
      currentChunk.push(dStr);

      const dObj = new Date(selectedYear, selectedMonth - 1, day);
      const isSunday = dObj.getDay() === 0;

      // Cut at Sunday or end of month
      if (isSunday || day === daysInMonth || currentChunk.length >= 7) {
        const startDay = new Date(currentChunk[0] + 'T12:00:00').getDate();
        const endDay = new Date(currentChunk[currentChunk.length - 1] + 'T12:00:00').getDate();
        const monthName = MONTHS.find(m => m.num === selectedMonth)?.name || '';

        weeks.push({
          index: weekCounter - 1,
          label: `${weekCounter}. Hafta (${startDay} - ${endDay} ${monthName})`,
          startDate: currentChunk[0],
          endDate: currentChunk[currentChunk.length - 1],
          dates: [...currentChunk]
        });

        currentChunk = [];
        weekCounter++;
      }
    }

    return weeks;
  }, [selectedYear, selectedMonth, daysInMonth]);

  // Auto-select week that contains today if in current month/year
  useEffect(() => {
    const todayWeekIdx = monthWeeks.findIndex(w => w.dates.includes(todayStr));
    if (todayWeekIdx !== -1) {
      setSelectedWeekIndex(todayWeekIdx);
    } else {
      setSelectedWeekIndex(0);
    }
  }, [selectedYear, selectedMonth, monthWeeks, todayStr]);

  // Active week object (memoized for stable reference)
  const activeWeek = useMemo(() => {
    return monthWeeks[selectedWeekIndex] || monthWeeks[0] || {
      index: 0,
      label: '1. Hafta',
      startDate: formatDateStr(selectedYear, selectedMonth, 1),
      endDate: formatDateStr(selectedYear, selectedMonth, Math.min(7, daysInMonth)),
      dates: []
    };
  }, [monthWeeks, selectedWeekIndex, selectedYear, selectedMonth, daysInMonth]);

  const activeWeekKey = activeWeek.dates.join(',');
  const activeStudentKey = `${selectedClass || profile.className || 'Hafızlık Havuzu'}_${profile.studentName}`;

  // Draft state + synchronous refs for live auto-save (never clobbered by parent re-renders)
  const [weekDrafts, setWeekDrafts] = useState<Record<string, WeekDayDraft>>({});
  const weekDraftsRef = useRef<Record<string, WeekDayDraft>>({});
  const dirtyDatesRef = useRef<Set<string>>(new Set());
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastContextKeyRef = useRef<string>('');
  const lastLoadedStudentKeyRef = useRef<string>(activeStudentKey);
  const lastLoadedDonusNoRef = useRef<number>(profile.kacinciDonuste || 1);
  const activeStudentKeyRef = useRef<string>(activeStudentKey);
  const profileRef = useRef<RahleStudentProfile>(profile);
  const onSaveMultipleEntriesRef = useRef(onSaveMultipleEntries);
  const onSaveDailyEntryRef = useRef(onSaveDailyEntry);
  const onSaveBulkEntriesRef = useRef(onSaveBulkEntries);

  useEffect(() => {
    activeStudentKeyRef.current = activeStudentKey;
    profileRef.current = profile;
    onSaveMultipleEntriesRef.current = onSaveMultipleEntries;
    onSaveDailyEntryRef.current = onSaveDailyEntry;
    onSaveBulkEntriesRef.current = onSaveBulkEntries;
  }, [activeStudentKey, profile, onSaveMultipleEntries, onSaveDailyEntry, onSaveBulkEntries]);

  // Helper to build a single WeekDayDraft from an entry or default
  const buildDraftForDate = (dStr: string, srcProfile: RahleStudentProfile): WeekDayDraft => {
    const entry = srcProfile.dailyEntries?.[dStr];
    const dObj = new Date(dStr + 'T12:00:00');
    const isSunday = dObj.getDay() === 0;
    const dayName = DAY_NAMES[dObj.getDay()];
    const dayNum = dObj.getDate();

    if (entry) {
      const resolvedLevel = getScoreLevelFromScore(entry.score, entry.scoreLevel);
      const mappedExtras: ExtraLessonDraft[] =
        entry.status === 'okudu' && Array.isArray(entry.extraLessons)
          ? entry.extraLessons.filter(Boolean).map((ex, idx) => {
              const exLevel = getScoreLevelFromScore(ex.score, ex.scoreLevel);
              return {
                id: ex.id || `extra_${dStr}_${idx + 2}`,
                donusNo: ex.donusNo,
                cuzNo: ex.cuzNo || entry.cuzNo || 1,
                pageNo: ex.pageNo || entry.pageNo || 20,
                pageCount: ex.pageCount || entry.pageCount || srcProfile.kacSayfaylaGidiyor || 1,
                score: ex.score ?? getScoreFromLevel(exLevel),
                scoreLevel: exLevel,
                mistakeCount: ex.mistakeCount ?? 0,
                mistakeNotes: ex.mistakeNotes || '',
                teacherNote: ex.teacherNote || '',
                createdAt: ex.createdAt
              };
            })
          : [];
      return {
        date: dStr,
        dayName,
        dayNumber: dayNum,
        isSunday,
        status: entry.status,
        cuzNo: entry.cuzNo || 1,
        pageNo: entry.pageNo || 20,
        pageCount: entry.pageCount || srcProfile.kacSayfaylaGidiyor || 1,
        yuzunePageCount: entry.yuzunePageCount,
        score: entry.score ?? getScoreFromLevel(resolvedLevel),
        scoreLevel: resolvedLevel,
        mistakeCount: entry.mistakeCount ?? 0,
        mistakeNotes: entry.mistakeNotes || '',
        teacherNote: entry.teacherNote || '',
        extraLessons: mappedExtras,
        isSavedInDb: true,
        isModified: false
      };
    }

    const defStatus: RahleDailyStatus = isSunday ? 'pazar' : 'okudu';
    const srcStats = calculateHafizlikStats(srcProfile);
    const defPage = 20 - (srcStats.effectiveDonus - 1);
    const defCuz = 1;

    return {
      date: dStr,
      dayName,
      dayNumber: dayNum,
      isSunday,
      status: defStatus,
      cuzNo: defCuz,
      pageNo: Math.max(1, Math.min(20, defPage)),
      pageCount: srcStats.effectivePagesPerTurn || 1,
      score: 85,
      scoreLevel: 'iyi',
      mistakeCount: 0,
      mistakeNotes: '',
      teacherNote: '',
      extraLessons: [],
      isSavedInDb: false,
      isModified: false
    };
  };

  // Helper to build a clean RahleDailyEntry from a draft without undefined fields
  const buildCleanEntryFromDraft = (draft: WeekDayDraft, donusNoOverride?: number): RahleDailyEntry => {
    const isLessonStatus = draft.status === 'okudu' || draft.status === 'kaldi';
    const curStats = calculateHafizlikStats(profileRef.current);
    const effectiveDonus = donusNoOverride ?? curStats.effectiveDonus;
    const entry: RahleDailyEntry = {
      id: `entry_${draft.date}`,
      date: draft.date,
      status: draft.status,
      donusNo: effectiveDonus,
      createdAt: new Date().toISOString()
    };

    if (isLessonStatus) {
      entry.cuzNo = draft.cuzNo;
      entry.pageNo = draft.pageNo;
      entry.mistakeCount = draft.mistakeCount;
      entry.score = draft.score;
      entry.scoreLevel = draft.scoreLevel;
      if (draft.mistakeNotes.trim()) {
        entry.mistakeNotes = draft.mistakeNotes.trim();
      }
    }

    if (draft.status === 'okudu') {
      entry.pageCount = draft.pageCount;
      entry.hamCuz = draft.cuzNo;
      entry.hamPage = draft.pageNo;

      if (draft.extraLessons && draft.extraLessons.length > 0) {
        entry.extraLessons = draft.extraLessons.map((ex, idx): RahleExtraLesson => {
          const cleanExtra: RahleExtraLesson = {
            id: ex.id || `extra_${draft.date}_${Date.now()}_${idx + 2}`,
            donusNo: ex.donusNo ?? effectiveDonus,
            cuzNo: ex.cuzNo,
            pageNo: ex.pageNo,
            pageCount: ex.pageCount || 1,
            score: ex.score,
            scoreLevel: ex.scoreLevel,
            mistakeCount: ex.mistakeCount ?? 0,
            createdAt: ex.createdAt || new Date().toISOString()
          };
          if (ex.mistakeNotes.trim()) {
            cleanExtra.mistakeNotes = ex.mistakeNotes.trim();
          }
          if (ex.teacherNote.trim()) {
            cleanExtra.teacherNote = ex.teacherNote.trim();
          }
          return cleanExtra;
        });
      }
    }

    if (draft.status === 'yuzune_okudu' && draft.yuzunePageCount && draft.yuzunePageCount > 0) {
      entry.yuzunePageCount = Math.round(draft.yuzunePageCount);
    }

    if (draft.teacherNote.trim()) {
      entry.teacherNote = draft.teacherNote.trim();
    }

    return entry;
  };

  // Persist specified dates (or all dirty dates) to Firestore immediately
  const persistDatesToFirestore = async (
    targetDates: string[],
    options?: { isManual?: boolean; toastText?: string; targetStudentKey?: string; targetDonusNo?: number }
  ): Promise<boolean> => {
    if (isStudent || targetDates.length === 0) return false;

    const snapshotDrafts = weekDraftsRef.current;
    const entriesToSave: RahleDailyEntry[] = [];
    const savedDateSnapshot: Record<string, WeekDayDraft> = {};

    targetDates.forEach((dStr) => {
      const d = snapshotDrafts[dStr];
      if (d) {
        entriesToSave.push(buildCleanEntryFromDraft(d, options?.targetDonusNo));
        savedDateSnapshot[dStr] = d;
      }
    });

    if (entriesToSave.length === 0) return false;

    const studentKeyToUse = options?.targetStudentKey || activeStudentKeyRef.current;
    if (options?.isManual) setIsSaving(true);
    setAutoSaveStatus('saving');

    try {
      let result: boolean | void = true;
      if (entriesToSave.length === 1 && !onSaveMultipleEntriesRef.current) {
        result = await onSaveDailyEntryRef.current(studentKeyToUse, entriesToSave[0]);
      } else if (onSaveMultipleEntriesRef.current) {
        result = await onSaveMultipleEntriesRef.current(studentKeyToUse, entriesToSave);
      } else {
        for (const e of entriesToSave) {
          const r = await onSaveDailyEntryRef.current(studentKeyToUse, e);
          if (r === false) result = false;
        }
      }

      if (result === false) {
        setAutoSaveStatus('error');
        return false;
      }

      // Only update current weekDrafts if we are still on the same student
      if (studentKeyToUse === activeStudentKeyRef.current) {
        setWeekDrafts(prev => {
          const next = { ...prev };
          Object.entries(savedDateSnapshot).forEach(([dStr, snapDraft]) => {
            if (next[dStr] === snapDraft) {
              dirtyDatesRef.current.delete(dStr);
              next[dStr] = { ...next[dStr], isSavedInDb: true, isModified: false };
            }
          });
          weekDraftsRef.current = next;
          return next;
        });

        const stillDirty = dirtyDatesRef.current.size > 0;
        setAutoSaveStatus(stillDirty ? 'unsaved' : 'saved');
        setLastSavedTime(new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      }

      if (options?.isManual && options?.toastText) {
        setSaveSuccessMsg(options.toastText);
        setTimeout(() => setSaveSuccessMsg(null), 3500);
      }
      return true;
    } catch (err) {
      console.error('Rahle haftalık kayıt hatası:', err);
      setAutoSaveStatus('error');
      return false;
    } finally {
      if (options?.isManual) setIsSaving(false);
    }
  };

  const scheduleAutoSave = (delayMs = 200) => {
    if (isStudent) return;
    setAutoSaveStatus('unsaved');
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(() => {
      autoSaveTimerRef.current = null;
      const datesToPersist = Array.from(dirtyDatesRef.current);
      if (datesToPersist.length > 0) {
        persistDatesToFirestore(datesToPersist, { isManual: false });
      }
    }, delayMs);
  };

  const flushPendingSave = (overrideStudentKey?: string, overrideDonusNo?: number) => {
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    const datesToPersist = Array.from(dirtyDatesRef.current);
    if (datesToPersist.length > 0) {
      dirtyDatesRef.current = new Set();
      persistDatesToFirestore(datesToPersist, {
        isManual: false,
        targetStudentKey: overrideStudentKey || activeStudentKeyRef.current,
        targetDonusNo: overrideDonusNo
      });
    }
  };

  // Flush any pending edits on unmount
  useEffect(() => {
    return () => {
      flushPendingSave(lastLoadedStudentKeyRef.current, lastLoadedDonusNoRef.current);
    };
  }, []);

  // Sync draft data when student/week changes OR when remote profile updates (WITHOUT overwriting dirty local edits!)
  useEffect(() => {
    if (!activeWeek || !activeWeek.dates.length) return;

    const contextKey = `${profile.studentName}__${activeWeekKey}`;
    const isContextChanged = lastContextKeyRef.current !== contextKey;

    if (isContextChanged) {
      // Flush edits belonging to previous student/week before loading new week
      if (lastContextKeyRef.current && dirtyDatesRef.current.size > 0) {
        flushPendingSave(lastLoadedStudentKeyRef.current, lastLoadedDonusNoRef.current);
      }
      lastContextKeyRef.current = contextKey;
      lastLoadedStudentKeyRef.current = activeStudentKey;
      lastLoadedDonusNoRef.current = profile.kacinciDonuste || 1;
      dirtyDatesRef.current = new Set();

      const freshDrafts: Record<string, WeekDayDraft> = {};
      activeWeek.dates.forEach(dStr => {
        freshDrafts[dStr] = buildDraftForDate(dStr, profile);
      });
      weekDraftsRef.current = freshDrafts;
      setWeekDrafts(freshDrafts);
      setAutoSaveStatus('saved');
      return;
    }
    lastLoadedStudentKeyRef.current = activeStudentKey;
    lastLoadedDonusNoRef.current = profile.kacinciDonuste || 1;

    // Same student & same week: only update non-dirty dates from remote profile.dailyEntries
    setWeekDrafts(prev => {
      const next: Record<string, WeekDayDraft> = { ...prev };
      let changed = false;

      activeWeek.dates.forEach(dStr => {
        if (dirtyDatesRef.current.has(dStr)) return;
        const fresh = buildDraftForDate(dStr, profile);
        const cur = prev[dStr];
        if (
          !cur ||
          cur.isSavedInDb !== fresh.isSavedInDb ||
          cur.status !== fresh.status ||
          cur.cuzNo !== fresh.cuzNo ||
          cur.pageNo !== fresh.pageNo ||
          cur.pageCount !== fresh.pageCount ||
          cur.yuzunePageCount !== fresh.yuzunePageCount ||
          cur.score !== fresh.score ||
          cur.scoreLevel !== fresh.scoreLevel ||
          cur.mistakeCount !== fresh.mistakeCount ||
          cur.mistakeNotes !== fresh.mistakeNotes ||
          cur.teacherNote !== fresh.teacherNote ||
          JSON.stringify(cur.extraLessons) !== JSON.stringify(fresh.extraLessons)
        ) {
          next[dStr] = fresh;
          changed = true;
        }
      });

      if (changed) {
        weekDraftsRef.current = next;
        return next;
      }
      return prev;
    });
  }, [activeWeekKey, profile.studentName, profile.dailyEntries, profile.kacSayfaylaGidiyor, profile.kacinciDonuste]);

  // Helper to clone the previous lesson's core fields (cüz, sayfa, pageCount, score) for a new extra lesson
  const createClonedExtraLesson = (draft: WeekDayDraft): ExtraLessonDraft => {
    const lastExtra = draft.extraLessons.length > 0 ? draft.extraLessons[draft.extraLessons.length - 1] : null;
    const sourceCuz = lastExtra ? lastExtra.cuzNo : draft.cuzNo;
    const sourcePage = lastExtra ? lastExtra.pageNo : draft.pageNo;
    const sourcePageCount = lastExtra ? lastExtra.pageCount : draft.pageCount;
    const sourceScoreLevel = lastExtra ? lastExtra.scoreLevel : draft.scoreLevel;
    const sourceScore = lastExtra ? lastExtra.score : draft.score;

    return {
      id: `extra_${draft.date}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      donusNo: syncedStats.effectiveDonus,
      cuzNo: sourceCuz || 1,
      pageNo: sourcePage || 20,
      pageCount: sourcePageCount || 1,
      score: sourceScore ?? getScoreFromLevel(sourceScoreLevel),
      scoreLevel: sourceScoreLevel || 'iyi',
      mistakeCount: 0,
      mistakeNotes: '',
      teacherNote: '',
      createdAt: new Date().toISOString()
    };
  };

  // Update a field in the draft for a specific date and trigger instant live auto-save
  const updateDraftField = (dStr: string, fields: Partial<WeekDayDraft>, delayMs = 200) => {
    if (isStudent) return;
    setWeekDrafts(prev => {
      const current = prev[dStr];
      if (!current) return prev;
      const nextStatus = fields.status ?? current.status;
      const clearedExtras = nextStatus !== 'okudu' ? [] : (fields.extraLessons ?? current.extraLessons);
      const next = {
        ...prev,
        [dStr]: {
          ...current,
          ...fields,
          extraLessons: clearedExtras,
          isModified: true
        }
      };
      weekDraftsRef.current = next;
      return next;
    });
    dirtyDatesRef.current.add(dStr);
    scheduleAutoSave(delayMs);
  };

  // Add an extra lesson on the same day (clones previous lesson cüz/sayfa/puan, teacher edits directly)
  const handleAddExtraLesson = (dStr: string) => {
    if (isStudent) return;
    setWeekDrafts(prev => {
      const current = prev[dStr];
      if (!current) return prev;
      const nextDraft: WeekDayDraft = {
        ...current,
        status: 'okudu',
        extraLessons: [...(current.extraLessons || []), createClonedExtraLesson(current)],
        isModified: true
      };
      const next = { ...prev, [dStr]: nextDraft };
      weekDraftsRef.current = next;
      return next;
    });
    dirtyDatesRef.current.add(dStr);
    scheduleAutoSave(150);
  };

  // Update a field of a specific extra lesson on a date
  const handleUpdateExtraLesson = (
    dStr: string,
    extraId: string,
    fields: Partial<ExtraLessonDraft>,
    delayMs = 200
  ) => {
    if (isStudent) return;
    setWeekDrafts(prev => {
      const current = prev[dStr];
      if (!current) return prev;
      const nextExtras = (current.extraLessons || []).map(ex =>
        ex.id === extraId ? { ...ex, ...fields } : ex
      );
      const next = {
        ...prev,
        [dStr]: {
          ...current,
          extraLessons: nextExtras,
          isModified: true
        }
      };
      weekDraftsRef.current = next;
      return next;
    });
    dirtyDatesRef.current.add(dStr);
    scheduleAutoSave(delayMs);
  };

  // Remove a single extra lesson on a date and auto-save
  const handleRemoveExtraLesson = (dStr: string, extraId: string) => {
    if (isStudent) return;
    setWeekDrafts(prev => {
      const current = prev[dStr];
      if (!current) return prev;
      const nextExtras = (current.extraLessons || []).filter(ex => ex.id !== extraId);
      const next = {
        ...prev,
        [dStr]: {
          ...current,
          extraLessons: nextExtras,
          isModified: true
        }
      };
      weekDraftsRef.current = next;
      return next;
    });
    dirtyDatesRef.current.add(dStr);
    scheduleAutoSave(150);
  };

  // Open monthly HETS cell detail modal with live editable draft
  const openCellDetailModal = (dateStr: string, entry?: RahleDailyEntry) => {
    const liveEntry = profile.dailyEntries?.[dateStr] || entry;
    setActiveCellDetail({ date: dateStr, entry: liveEntry });
    setModalDraft(buildDraftForDate(dateStr, profile));
  };

  // Save changes made inside the monthly HETS cell detail modal
  const handleSaveModalDraft = async () => {
    if (isStudent || !modalDraft) return;
    setIsModalSaving(true);
    setAutoSaveStatus('saving');
    try {
      const cleanEntry = buildCleanEntryFromDraft(modalDraft);
      const res = await onSaveDailyEntryRef.current(activeStudentKeyRef.current, cleanEntry);
      if (res === false) {
        setAutoSaveStatus('error');
        return;
      }
      // Keep weekDrafts synchronized if this date is visible in the active week
      if (weekDraftsRef.current[modalDraft.date]) {
        dirtyDatesRef.current.delete(modalDraft.date);
        setWeekDrafts(prev => {
          const next = {
            ...prev,
            [modalDraft.date]: { ...modalDraft, isSavedInDb: true, isModified: false }
          };
          weekDraftsRef.current = next;
          return next;
        });
      }
      setActiveCellDetail({ date: modalDraft.date, entry: cleanEntry });
      setModalDraft({ ...modalDraft, isSavedInDb: true, isModified: false });
      setAutoSaveStatus('saved');
      setLastSavedTime(new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      setSaveSuccessMsg(`${modalDraft.date} tarihli ders kayıtları güncellendi.`);
      setTimeout(() => setSaveSuccessMsg(null), 3000);
    } catch (err) {
      console.error('Takvim detay kayıt hatası:', err);
      setAutoSaveStatus('error');
    } finally {
      setIsModalSaving(false);
    }
  };

  // Save a single day's entry manually
  const handleSaveSingleDay = async (dStr: string) => {
    const draft = weekDraftsRef.current[dStr];
    if (!draft) return;
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    await persistDatesToFirestore([dStr], {
      isManual: true,
      toastText: `${draft.dayName} (${dStr}) tarihli ders kaydı başarıyla kaydedildi.`
    });
  };

  const [deleteDayTarget, setDeleteDayTarget] = useState<string | null>(null);

  // Delete a single day's entry and clear any pending dirty state for that date
  const executeDeleteDay = async (dStr: string) => {
    dirtyDatesRef.current.delete(dStr);
    if (dirtyDatesRef.current.size === 0 && autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    await onDeleteDailyEntry(dStr);
  };

  const handleDeleteDay = (dStr: string) => {
    setDeleteDayTarget(dStr);
  };

  // Save ALL days of the active week in one click
  const handleSaveAllWeek = async () => {
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    const allDates = Object.keys(weekDraftsRef.current);
    if (allDates.length === 0) return;
    await persistDatesToFirestore(allDates, {
      isManual: true,
      toastText: `${activeWeek.label} için tüm haftalık ders verileri (${allDates.length} gün) başarıyla kaydedildi!`
    });
  };

  // Auto Fill Week (Smart batch autofill following student's pace + instant auto-save)
  const handleAutoFillWeek = () => {
    setWeekDrafts(prev => {
      const updated = { ...prev };
      let curCuz = 1;
      let curPage = 20 - (syncedStats.effectiveDonus - 1);

      const sortedKeys = Object.keys(updated).sort();
      sortedKeys.forEach(dStr => {
        const item = updated[dStr];
        if (item.isSunday) {
          updated[dStr] = {
            ...item,
            status: 'pazar',
            isModified: true
          };
        } else {
          updated[dStr] = {
            ...item,
            status: 'okudu',
            cuzNo: curCuz,
            pageNo: Math.max(1, Math.min(20, curPage)),
            score: 85,
            scoreLevel: 'iyi',
            mistakeCount: 0,
            isModified: true
          };
          curCuz = curCuz >= 30 ? 1 : curCuz + 1;
        }
        dirtyDatesRef.current.add(dStr);
      });
      weekDraftsRef.current = updated;
      return updated;
    });

    scheduleAutoSave(150);
    setSaveSuccessMsg('Haftalık dersler öğrencinin usulüne göre dolduruldu ve otomatik kaydediliyor.');
    setTimeout(() => setSaveSuccessMsg(null), 3500);
  };

  // Auto Mark Sunday as Pazar (+ instant auto-save)
  const handleMarkSunday = () => {
    setWeekDrafts(prev => {
      const updated = { ...prev };
      Object.keys(updated).forEach(dStr => {
        if (updated[dStr].isSunday) {
          updated[dStr] = { ...updated[dStr], status: 'pazar', isModified: true };
          dirtyDatesRef.current.add(dStr);
        }
      });
      weekDraftsRef.current = updated;
      return updated;
    });
    scheduleAutoSave(150);
  };

  // Monthly stats calculations (counts both days and total lessons including extraLessons)
  const monthlyStats = useMemo(() => {
    let ders = 0;
    let totalLessons = 0;
    let yuzuneOkudu = 0;
    let yuzunePages = 0;
    let kaldi = 0;
    let pazar = 0;
    let tatil = 0;
    let izinli = 0;
    let hasta = 0;
    let gelmedi = 0;
    let totalScore = 0;
    let scoreCount = 0;
    let totalMistakes = 0;
    let totalPagesRead = 0;

    for (let day = 1; day <= daysInMonth; day++) {
      const dStr = formatDateStr(selectedYear, selectedMonth, day);
      const entry = profile.dailyEntries?.[dStr];
      if (entry) {
        if (entry.status === 'okudu') {
          ders++;
          const dayLessons = getDayLessons(entry);
          totalLessons += dayLessons.length;
          dayLessons.forEach(lesson => {
            totalPagesRead += lesson.pageCount || 1;
            if (lesson.score !== undefined) {
              totalScore += lesson.score;
              scoreCount++;
            }
            if (lesson.mistakeCount) {
              totalMistakes += lesson.mistakeCount;
            }
          });
        } else if (entry.status === 'yuzune_okudu') {
          yuzuneOkudu++;
          if (entry.yuzunePageCount && entry.yuzunePageCount > 0) {
            yuzunePages += entry.yuzunePageCount;
          }
        } else if (entry.status === 'kaldi') {
          kaldi++;
          if (entry.mistakeCount) totalMistakes += entry.mistakeCount;
        } else if (entry.status === 'pazar') pazar++;
        else if (entry.status === 'tatil') tatil++;
        else if (entry.status === 'izinli') izinli++;
        else if (entry.status === 'hasta') hasta++;
        else if (entry.status === 'gelmedi') gelmedi++;
      } else {
        const d = new Date(selectedYear, selectedMonth - 1, day);
        if (d.getDay() === 0) pazar++;
      }
    }

    const avgScore = scoreCount > 0 ? Math.round(totalScore / scoreCount) : 0;

    return {
      ders,
      totalLessons,
      yuzuneOkudu,
      yuzunePages,
      kaldi,
      pazar,
      tatil,
      izinli,
      hasta,
      gelmedi,
      avgScore,
      totalMistakes,
      totalPagesRead,
      totalEntries: ders + yuzuneOkudu + kaldi + tatil + izinli + hasta + gelmedi
    };
  }, [selectedYear, selectedMonth, daysInMonth, profile]);

  // Weekly Stats for active week (aggregates primary + extraLessons)
  const weeklyStats = useMemo(() => {
    let dersDays = 0;
    let totalLessons = 0;
    let yuzuneOkudu = 0;
    let kaldi = 0;
    let pages = 0;
    let scoreSum = 0;
    let scoreCnt = 0;
    let mistakes = 0;

    if (isStudent) {
      activeWeek.dates.forEach(dStr => {
        const entry = profile.dailyEntries?.[dStr];
        if (!entry) return;
        if (entry.status === 'okudu') {
          dersDays++;
          const dayLessons = getDayLessons(entry);
          totalLessons += dayLessons.length;
          dayLessons.forEach(lesson => {
            pages += lesson.pageCount || 1;
            if (lesson.score !== undefined) {
              scoreSum += lesson.score;
              scoreCnt++;
            }
            mistakes += lesson.mistakeCount || 0;
          });
        } else if (entry.status === 'yuzune_okudu') {
          yuzuneOkudu++;
        } else if (entry.status === 'kaldi') {
          kaldi++;
          mistakes += entry.mistakeCount || 0;
        }
      });
    } else {
      Object.values(weekDrafts).forEach(d => {
        if (d.status === 'okudu') {
          dersDays++;
          totalLessons += 1 + (d.extraLessons?.length || 0);
          pages += d.pageCount || 1;
          scoreSum += d.score;
          scoreCnt++;
          mistakes += d.mistakeCount || 0;
          (d.extraLessons || []).forEach(ex => {
            pages += ex.pageCount || 1;
            scoreSum += ex.score;
            scoreCnt++;
            mistakes += ex.mistakeCount || 0;
          });
        } else if (d.status === 'yuzune_okudu') {
          yuzuneOkudu++;
        } else if (d.status === 'kaldi') {
          kaldi++;
          mistakes += d.mistakeCount || 0;
        }
      });
    }

    const avg = scoreCnt > 0 ? Math.round(scoreSum / scoreCnt) : 0;
    return { ders: dersDays, dersDays, totalLessons, yuzuneOkudu, kaldi, pages, avg, mistakes };
  }, [weekDrafts, isStudent, activeWeek, profile.dailyEntries]);

  // Class bulk weekly entries state
  const [classBulkMap, setClassBulkMap] = useState<Record<string, Record<string, {
    status: RahleDailyStatus;
    cuzNo: number;
    pageNo: number;
    score: number;
  }>>>({});
  const classBulkMapRef = useRef(classBulkMap);
  const bulkAutoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Initialize class bulk map when active week changes
  useEffect(() => {
    const map: Record<string, any> = {};
    studentsInClass.forEach(stuName => {
      const sKey = `${selectedClass || 'Genel'}_${stuName}`;
      const sProf = allProfiles[sKey];
      map[stuName] = {};

      activeWeek.dates.forEach(dStr => {
        const entry = sProf?.dailyEntries?.[dStr];
        const isSun = new Date(dStr + 'T12:00:00').getDay() === 0;
        map[stuName][dStr] = {
          status: entry?.status || (isSun ? 'pazar' : 'okudu'),
          cuzNo: entry?.cuzNo || 1,
          pageNo: entry?.pageNo || 20,
          score: entry?.score || 90
        };
      });
    });
    classBulkMapRef.current = map;
    setClassBulkMap(map);
  }, [activeWeekKey, studentsInClass, selectedClass, allProfiles]);

  // Save class bulk weekly entries (supports both live auto-save and manual save)
  const handleSaveClassBulk = async (isManual = true) => {
    if (isStudent) return;
    if (bulkAutoSaveTimerRef.current) {
      clearTimeout(bulkAutoSaveTimerRef.current);
      bulkAutoSaveTimerRef.current = null;
    }

    const entriesMap: Record<string, RahleDailyEntry> = {};

    Object.entries(classBulkMapRef.current).forEach(([stuName, days]) => {
      const sKey = `${selectedClass || 'Genel'}_${stuName}`;
      const sProf = allProfiles[sKey];
      
      Object.entries(days).forEach(([dStr, data]) => {
        const existing = sProf?.dailyEntries?.[dStr];
        const cleanEntry: RahleDailyEntry = {
          id: `entry_${dStr}`,
          date: dStr,
          status: data.status,
          donusNo: existing?.donusNo || sProf?.kacinciDonuste || 1,
          createdAt: existing?.createdAt || new Date().toISOString()
        };
        if (data.status === 'okudu' || data.status === 'kaldi') {
          cleanEntry.cuzNo = data.cuzNo;
          cleanEntry.pageNo = data.pageNo;
          if (existing?.mistakeCount !== undefined) cleanEntry.mistakeCount = existing.mistakeCount;
          if (existing?.mistakeNotes) cleanEntry.mistakeNotes = existing.mistakeNotes;
          if (existing?.scoreLevel) cleanEntry.scoreLevel = existing.scoreLevel;
        }
        if (data.status === 'okudu') {
          cleanEntry.score = data.score;
          if (existing?.pageCount) cleanEntry.pageCount = existing.pageCount;
          if (existing?.status === 'okudu' && Array.isArray(existing.extraLessons) && existing.extraLessons.length > 0) {
            cleanEntry.extraLessons = existing.extraLessons;
          }
        }
        if (existing?.teacherNote) cleanEntry.teacherNote = existing.teacherNote;
        entriesMap[`${sKey}_${dStr}`] = cleanEntry;
      });
    });

    if (isManual) setIsSaving(true);
    setAutoSaveStatus('saving');
    try {
      const res = await onSaveBulkEntriesRef.current(entriesMap);
      if (res === false) {
        setAutoSaveStatus('error');
        return;
      }
      setAutoSaveStatus('saved');
      setLastSavedTime(new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      if (isManual) {
        setSaveSuccessMsg(`Sınıftaki ${studentsInClass.length} hafızın haftalık ders verileri başarıyla kaydedildi!`);
        setTimeout(() => setSaveSuccessMsg(null), 3500);
      }
    } catch (err) {
      console.error('Sınıf toplu kayıt hatası:', err);
      setAutoSaveStatus('error');
    } finally {
      if (isManual) setIsSaving(false);
    }
  };

  const scheduleBulkAutoSave = () => {
    if (isStudent) return;
    setAutoSaveStatus('unsaved');
    if (bulkAutoSaveTimerRef.current) clearTimeout(bulkAutoSaveTimerRef.current);
    bulkAutoSaveTimerRef.current = setTimeout(() => {
      bulkAutoSaveTimerRef.current = null;
      handleSaveClassBulk(false);
    }, 250);
  };

  if (isStudent && isStudentInYuzundenStage(profile, syncedStats)) {
    return (
      <RahleYuzundenStudentTracking
        profile={profile}
        activeSchoolId={activeSchoolId}
        onOpenTab={onOpenTab}
      />
    );
  }

  return (
    <div className="space-y-6 pb-24">
      {/* ========================================================================= */}
      {/* 1. TOP HEADER & NAVIGATION TOOLBAR */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-3xl border border-gray-200 p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 text-amber-900 border border-amber-200 text-xs font-bold">
              <CalendarDays size={14} className="text-amber-700" />
              <span>HETS • HAFIZLIK EZBER TAKİP SİSTEMİ</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight flex items-center gap-2.5">
              <span>Ders Takip</span>
              <InfoTooltip text="Diyanet HETS standardına uygun olarak öğrencinin günlük ders, tekrar, puan, devamsızlık ve dönüş/hatim geçmişi kayıtlarını tek ekranda takip edin." />
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 font-medium">
              {isStudent
                ? 'Haftalık ve aylık hafızlık ders takip çizelgenizi, değerlendirme durumunuzu ve dönüş geçmişinizi görüntüleyin.'
                : 'Haftalık ders veri girişi, resmî Diyanet HETS aylık ezber matrisi ve dönüş & hatim geçmişini tek ekranda yönetin.'}
            </p>
          </div>

          {/* Student Profile Pill & Month/Year Pickers */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="px-4 py-2.5 rounded-2xl bg-amber-50/70 border border-amber-200 flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-amber-600 text-white font-black text-xs flex items-center justify-center">
                {profile.studentName.charAt(0)}
              </div>
              <div>
                <div className="font-black text-xs text-gray-900 leading-tight">
                  {profile.studentName}
                </div>
                <div className="text-[11px] text-amber-800 font-semibold">
                  {profile.className?.replace('_', '') || 'Sınıf'} • {syncedStats.effectiveDonus}. Dönüş • {syncedStats.effectivePagesPerTurn} Sayfa Usulü
                </div>
              </div>
            </div>

            {viewMode !== 'history' && (
              <>
                {/* Year Selector */}
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                  aria-label="Yıl Seçin"
                  className="px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white font-bold text-xs text-gray-800 outline-none focus:border-amber-500 shadow-2xs cursor-pointer"
                >
                  {[2023, 2024, 2025, 2026].map(y => (
                    <option key={y} value={y}>{y} Yılı</option>
                  ))}
                </select>

                {/* Month Selector */}
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                  aria-label="Ay Seçin"
                  className="px-4 py-2.5 rounded-xl border border-gray-200 bg-white font-bold text-xs text-gray-800 outline-none focus:border-amber-500 shadow-2xs cursor-pointer"
                >
                  {MONTHS.map(m => (
                    <option key={m.num} value={m.num}>{m.name}</option>
                  ))}
                </select>
              </>
            )}
          </div>
        </div>

        {/* View Mode Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-gray-100">
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-gray-100/80 rounded-2xl">
            <button
              onClick={() => setViewMode('all')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                viewMode === 'all'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Sparkles size={14} />
              <span>Tümleşik Görünüm</span>
            </button>

            <button
              onClick={() => setViewMode('weekly')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                viewMode === 'weekly'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <CalendarDays size={14} />
              <span>{isStudent ? 'Haftalık Ders Detayım' : 'Haftalık Ders Girişi'}</span>
            </button>

            <button
              onClick={() => setViewMode('monthly')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                viewMode === 'monthly'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <CalendarIcon size={14} />
              <span>Aylık HETS Çizelgesi</span>
            </button>

            {!isStudent && (
              <button
                onClick={() => setViewMode('class_bulk')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                  viewMode === 'class_bulk'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <Users size={14} />
                <span>Sınıf Haftalık Girişi</span>
              </button>
            )}

            <button
              onClick={() => setViewMode('history')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                viewMode === 'history'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Award size={14} />
              <span>Dönüş &amp; Hatim Geçmişi</span>
            </button>
          </div>

          {/* Quick Info / Print button */}
          <div className="flex items-center gap-2">
            <PrintButton
              onClick={() => window.print()}
              title="Çizelgeyi Yazdır"
              className="px-3.5 py-2 rounded-xl border border-gray-200 text-gray-700 hover:bg-gray-50 text-xs font-bold transition-all"
            />
          </div>
        </div>
      </div>

      {/* Save Success Alert */}
      {saveSuccessMsg && (
        <div className="bg-emerald-500 text-white px-5 py-3.5 rounded-2xl font-bold text-xs flex items-center justify-between shadow-lg shadow-emerald-500/20 animate-in slide-in-from-top-2 duration-300">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 size={18} />
            <span>{saveSuccessMsg}</span>
          </div>
          <button 
            onClick={() => setSaveSuccessMsg(null)}
            className="text-emerald-100 hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Academic Early-Warning & Turn Duration Banner */}
      {viewMode !== 'class_bulk' && viewMode !== 'history' && (
        <div className="space-y-3">
          {!isStudent && haslamaWarning.shouldHaslama && (
            <div className="rounded-2xl border-2 border-rose-300 bg-rose-50 px-4 py-3.5 flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
                <ShieldAlert size={18} />
              </div>
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-black uppercase tracking-wider text-rose-700">
                    Haslama Uyarısı (3 Dönüş Kuralı)
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-rose-600 text-white text-[11px] font-black">
                    {haslamaWarning.message}
                  </span>
                </div>
                <p className="text-xs font-semibold text-rose-900">
                  {haslamaWarning.detailText}
                </p>
              </div>
            </div>
          )}

          <div className={`rounded-2xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${activeDuration.rule.cardClass}`}>
            <div className="flex items-start sm:items-center gap-2.5">
              <Timer size={16} className={`${activeDuration.rule.textClass} shrink-0 mt-0.5 sm:mt-0`} />
              <div className="text-xs">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-black text-gray-900 tabular-nums">
                    {activeDuration.donusNo}. Dönüş Hatim Süresi: {activeDuration.days} Gün
                  </span>
                  <span className={`px-2 py-0.5 rounded-lg border text-[10px] font-black ${activeDuration.rule.badgeClass}`}>
                    {activeDuration.rule.badgeLabel}
                  </span>
                </div>
                <p className={`text-[11px] font-bold mt-0.5 ${activeDuration.rule.textClass}`}>
                  {isStudent ? activeDuration.rule.studentMessage : activeDuration.rule.teacherRecommendation}
                </p>
              </div>
            </div>
            <div className="text-[11px] font-black text-gray-600 tabular-nums whitespace-nowrap">
              İdeal Hedef: 45 Gün
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. MONTHLY SUMMARY METRICS BADGES */}
      {/* ========================================================================= */}
      {(viewMode === 'all' || viewMode === 'monthly') && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 text-xs">
          <div className="bg-white p-3.5 rounded-2xl border border-gray-200 shadow-2xs">
            <span className="text-[11px] font-bold text-gray-500 block">Ders Verilen</span>
            <span className="text-xl font-black text-gray-900 tabular-nums">
              {monthlyStats.totalLessons > monthlyStats.ders
                ? `${monthlyStats.totalLessons} Ders`
                : `${monthlyStats.ders} Gün`}
            </span>
            <span className="text-[10px] text-gray-400 font-medium block mt-0.5">
              {monthlyStats.totalLessons > monthlyStats.ders
                ? `${monthlyStats.ders} gün • ${monthlyStats.totalPagesRead} sayfa`
                : `${monthlyStats.totalPagesRead} sayfa okundu`}
            </span>
          </div>

          <div className="bg-sky-50/70 p-3.5 rounded-2xl border border-sky-200 shadow-2xs">
            <span className="text-[11px] font-bold text-sky-700 block">Yüzüne Okudu (YO)</span>
            <span className="text-xl font-black text-sky-950 tabular-nums">{monthlyStats.yuzuneOkudu} Gün</span>
            <span className="text-[10px] text-sky-600 font-medium block mt-0.5">
              {monthlyStats.yuzunePages > 0 ? `${monthlyStats.yuzunePages} sayfa yüzüne` : 'Yüzünden çalışma'}
            </span>
          </div>

          <div className="bg-white p-3.5 rounded-2xl border border-gray-200 shadow-2xs">
            <span className="text-[11px] font-bold text-gray-500 block">Kaldı (K)</span>
            <span className="text-xl font-black text-gray-900 tabular-nums">{monthlyStats.kaldi} Gün</span>
            <span className="text-[10px] text-gray-400 font-medium block mt-0.5">
              Tekrar gerek
            </span>
          </div>

          <div className="bg-white p-3.5 rounded-2xl border border-gray-200 shadow-2xs">
            <span className="text-[11px] font-bold text-gray-500 block">Pazar (P)</span>
            <span className="text-xl font-black text-gray-900">{monthlyStats.pazar} Gün</span>
            <span className="text-[10px] text-gray-400 font-medium block mt-0.5">
              Haftalık izin
            </span>
          </div>

          <div className="bg-white p-3.5 rounded-2xl border border-gray-200 shadow-2xs">
            <span className="text-[11px] font-bold text-gray-500 block">Tatil (T)</span>
            <span className="text-xl font-black text-gray-900">{monthlyStats.tatil} Gün</span>
            <span className="text-[10px] text-gray-400 font-medium block mt-0.5">
              Resmî tatiller
            </span>
          </div>

          <div className="bg-white p-3.5 rounded-2xl border border-gray-200 shadow-2xs">
            <span className="text-[11px] font-bold text-gray-500 block">İzinli (İ)</span>
            <span className="text-xl font-black text-gray-900">{monthlyStats.izinli} Gün</span>
            <span className="text-[10px] text-gray-400 font-medium block mt-0.5">
              Mazeret izni
            </span>
          </div>

          <div className="bg-white p-3.5 rounded-2xl border border-gray-200 shadow-2xs">
            <span className="text-[11px] font-bold text-gray-500 block">Hasta (H)</span>
            <span className="text-xl font-black text-gray-900">{monthlyStats.hasta} Gün</span>
            <span className="text-[10px] text-gray-400 font-medium block mt-0.5">
              Raporlu
            </span>
          </div>

          <div className="bg-white p-3.5 rounded-2xl border border-gray-200 shadow-2xs">
            <span className="text-[11px] font-bold text-gray-500 block">Gelmedi (G)</span>
            <span className="text-xl font-black text-gray-900">{monthlyStats.gelmedi} Gün</span>
            <span className="text-[10px] text-gray-400 font-medium block mt-0.5">
              Devamsız
            </span>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. OFFICIAL HETS MONTHLY MATRIX TABLE */}
      {/* ========================================================================= */}
      {(viewMode === 'all' || viewMode === 'monthly') && (
        <div className="bg-white rounded-3xl border border-gray-200 shadow-xs overflow-hidden">
          <div className="p-4 sm:p-5 bg-gradient-to-r from-gray-50 to-amber-50/30 border-b border-gray-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <span className="text-xs font-black text-amber-950 uppercase tracking-wider flex items-center gap-2">
                <FileSpreadsheet size={16} className="text-amber-600" />
                <span>Resmî HETS Aylık Ezber Takip Çizelgesi ({MONTHS.find(m => m.num === selectedMonth)?.name} {selectedYear})</span>
                <InfoTooltip text="Takvimdeki herhangi bir güne tıklayarak o günün ders kaydını görüntüleyebilir veya düzenlemek için haftalık girişe geçebilirsiniz." />
              </span>
              <p className="text-[11px] text-gray-500 font-medium mt-0.5">
                Diyanet HETS standardında 1-31 gün matrisi. Bir güne tıklayarak o haftaya geçebilir veya detayı inceleyebilirsiniz.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs font-bold text-amber-800 bg-white px-3 py-1.5 rounded-xl border border-amber-200">
              <span>Aylık Başarı Ortalaması:</span>
              <span className="font-black text-amber-900">%{monthlyStats.avgScore || 90}</span>
            </div>
          </div>

          <div className="overflow-x-auto p-4">
            <table className="w-full border-collapse border border-gray-200 text-center text-xs">
              <thead>
                <tr className="bg-gray-100 font-black text-gray-700">
                  <th className="border border-gray-200 py-2.5 px-3 whitespace-nowrap">YIL</th>
                  <th className="border border-gray-200 py-2.5 px-3 whitespace-nowrap">AY</th>
                  {Array.from({ length: 31 }, (_, i) => i + 1).map(day => (
                    <th 
                      key={day} 
                      className={`border border-gray-200 py-2.5 px-1 min-w-[34px] ${
                        day > daysInMonth ? 'bg-gray-100/50 text-gray-300' : 'text-gray-800'
                      }`}
                    >
                      {day}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="hover:bg-amber-50/20 transition-colors">
                  <td className="border border-gray-200 font-black text-gray-900 bg-gray-50 py-3 px-2">
                    {selectedYear}
                  </td>
                  <td className="border border-gray-200 font-black text-amber-900 bg-gray-50 py-3 px-2 whitespace-nowrap">
                    {selectedMonth} ({MONTHS.find(m => m.num === selectedMonth)?.name.substring(0, 3)})
                  </td>

                  {Array.from({ length: 31 }, (_, i) => i + 1).map(day => {
                    if (day > daysInMonth) {
                      return (
                        <td key={day} className="border border-gray-200 bg-gray-100/40 text-gray-300">
                          -
                        </td>
                      );
                    }

                    const dateStr = formatDateStr(selectedYear, selectedMonth, day);
                    const entry = profile.dailyEntries?.[dateStr];
                    const dObj = new Date(selectedYear, selectedMonth - 1, day);
                    const isSunday = dObj.getDay() === 0;

                    let displayContent = '-';
                    let isMultiLessonCell = false;
                    let cellBg = 'bg-white text-gray-400 hover:bg-gray-50';
                    let tooltip = `${dateStr}: Henüz Veri Girilmedi`;

                    if (entry) {
                      if (entry.status === 'okudu') {
                        const dayLessons = getDayLessons(entry);
                        const lessonCount = dayLessons.length;
                        if (lessonCount > 1) {
                          isMultiLessonCell = true;
                          displayContent = `${lessonCount} Ders`;
                          cellBg = 'bg-emerald-100/90 text-emerald-900 font-black border border-emerald-300 hover:bg-emerald-200/80 shadow-2xs';
                          tooltip = `${dateStr} (${lessonCount} Ders):\n` + dayLessons
                            .map((l, idx) => `${idx + 1}. Ders: ${l.cuzNo}. Cüz (${l.pageNo}. sayfa, ${l.pageCount} syf) - Puan: ${getScoreLevelMeta(getScoreLevelFromScore(l.score, l.scoreLevel)).label}`)
                            .join('\n');
                        } else {
                          displayContent = entry.cuzNo ? `${entry.cuzNo}` : 'D';
                          cellBg = 'bg-emerald-50 text-emerald-800 font-black border border-emerald-200/70 hover:bg-emerald-100 shadow-2xs';
                          tooltip = `${dateStr}: ${entry.cuzNo}. Cüz (${entry.pageNo}. sayfa) Okundu - Puan: ${entry.score || 90}`;
                        }
                      } else if (entry.status === 'yuzune_okudu') {
                        displayContent = 'YO';
                        cellBg = 'bg-sky-100 text-sky-900 font-black border border-sky-300 hover:bg-sky-200 shadow-2xs';
                        tooltip = `${dateStr}: Yüzüne Okudu${entry.yuzunePageCount ? ` (${entry.yuzunePageCount} sayfa)` : ''}${entry.teacherNote ? ` — ${entry.teacherNote}` : ''}`;
                      } else if (entry.status === 'kaldi') {
                        displayContent = 'K';
                        cellBg = 'bg-rose-50 text-rose-800 font-black border border-rose-200/70 hover:bg-rose-100';
                        tooltip = `${dateStr}: Dersten Kaldı`;
                      } else if (entry.status === 'pazar') {
                        displayContent = entry.cuzNo ? `${entry.cuzNo}` : 'P';
                        cellBg = 'bg-gray-50 text-gray-400 font-bold hover:bg-gray-100';
                        tooltip = `${dateStr}: Pazar Tatili`;
                      } else if (entry.status === 'tatil') {
                        displayContent = 'T';
                        cellBg = 'bg-purple-50 text-purple-800 font-bold border border-purple-200/60 hover:bg-purple-100';
                        tooltip = `${dateStr}: Resmî Tatil`;
                      } else if (entry.status === 'izinli') {
                        displayContent = 'İ';
                        cellBg = 'bg-amber-50 text-amber-800 font-bold border border-amber-200/60 hover:bg-amber-100';
                        tooltip = `${dateStr}: İzinli`;
                      } else if (entry.status === 'hasta') {
                        displayContent = 'H';
                        cellBg = 'bg-orange-50 text-orange-800 font-bold border border-orange-200/60 hover:bg-orange-100';
                        tooltip = `${dateStr}: Hasta / Raporlu`;
                      } else if (entry.status === 'gelmedi') {
                        displayContent = 'G';
                        cellBg = 'bg-rose-100 text-rose-900 font-bold border border-rose-300 hover:bg-rose-200';
                        tooltip = `${dateStr}: Gelmedi (Devamsız)`;
                      } else if (entry.status === 'kayitsiz_sure') {
                        displayContent = 'KS';
                        cellBg = 'bg-gray-100 text-gray-600 font-bold';
                        tooltip = `${dateStr}: Kayıtsız Süre`;
                      }
                    } else if (isSunday) {
                      displayContent = 'P';
                      cellBg = 'bg-gray-50 text-gray-400 font-bold';
                      tooltip = `${dateStr}: Pazar`;
                    }

                    // Check if this day is part of active week
                    const isDayInActiveWeek = activeWeek.dates.includes(dateStr);

                    return (
                      <td
                        key={day}
                        onClick={() => {
                          // Find week index containing this day and switch to it
                          const targetWeekIdx = monthWeeks.findIndex(w => w.dates.includes(dateStr));
                          if (targetWeekIdx !== -1) {
                            setSelectedWeekIndex(targetWeekIdx);
                          }
                          openCellDetailModal(dateStr, entry);
                        }}
                        title={tooltip}
                        className={`border border-gray-200 py-3 px-1 cursor-pointer transition-transform hover:scale-110 relative ${cellBg} ${
                          isDayInActiveWeek ? 'ring-2 ring-amber-500 ring-inset' : ''
                        }`}
                      >
                        <span className={isMultiLessonCell ? 'text-[10px] leading-tight whitespace-nowrap tracking-tight' : 'text-xs leading-none'}>
                          {displayContent}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              </tbody>
            </table>
          </div>

          {/* HETS Codes Legend */}
          <div className="p-4 bg-gray-50 border-t border-gray-200 text-xs flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-bold text-gray-600">HETS Kılavuz Kodları:</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-4 h-4 rounded bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] flex items-center justify-center font-bold">29</span> Cüz No (Ders Verdi)</span>
              <span className="inline-flex items-center gap-1.5"><span className="px-1.5 h-4 rounded bg-emerald-100 text-emerald-900 border border-emerald-300 text-[9px] flex items-center justify-center font-black">2 Ders</span> Aynı Gün Çoklu Ders</span>
              <span className="inline-flex items-center gap-1.5"><span className="px-1 h-4 rounded bg-sky-100 text-sky-800 border border-sky-300 text-[10px] flex items-center justify-center font-black">YO</span> Yüzüne Okudu</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-4 h-4 rounded bg-rose-100 text-rose-800 border border-rose-300 text-[10px] flex items-center justify-center font-bold">K</span> Kaldı</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-4 h-4 rounded bg-gray-100 text-gray-600 border border-gray-200 text-[10px] flex items-center justify-center font-bold">P</span> Pazar</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-4 h-4 rounded bg-purple-100 text-purple-800 border border-purple-200 text-[10px] flex items-center justify-center font-bold">T</span> Tatil</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-4 h-4 rounded bg-amber-100 text-amber-800 border border-amber-200 text-[10px] flex items-center justify-center font-bold">İ</span> İzinli</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-4 h-4 rounded bg-orange-100 text-orange-800 border border-orange-200 text-[10px] flex items-center justify-center font-bold">H</span> Hasta</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-4 h-4 rounded bg-rose-100 text-rose-900 border border-rose-300 text-[10px] flex items-center justify-center font-bold">G</span> Gelmedi</span>
            </div>
            <div className="text-gray-400 font-semibold text-[11px]">
              Diyanet 30 Cüz Dönüşlü Klasik Takip Modeli
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. HAFTALIK DERS GİRİŞİ (WEEKLY LESSON DATA ENTRY) */}
      {/* ========================================================================= */}
      {(viewMode === 'all' || viewMode === 'weekly') && (
        <div className="bg-white rounded-3xl border border-gray-200 shadow-xs p-5 sm:p-6 space-y-6">
          {/* Week Selection Toolbar & Batch Actions */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-gray-100">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-xs font-bold text-amber-700">
                <Bookmark size={15} />
                <span>{isStudent ? 'HAFTALIK DERS DURUMU VE DEĞERLENDİRME ÖZETİ' : 'HAFTALIK VERİ GİRİŞİ VE DEĞERLENDİRME'}</span>
              </div>
              <h2 className="text-xl font-black text-gray-900 flex items-center gap-2">
                <span>{activeWeek.label}</span>
              </h2>
              <p className="text-xs text-gray-500 font-medium">
                {isStudent
                  ? 'Seçili haftadaki günlük ders durumlarınız, okuduğunuz cüz/sayfa bilgileri ve hoca gözlem notları.'
                  : 'Seçili haftanın tüm günlerinin ders durumlarını, cüz/sayfa numaralarını ve puanlarını haftalık olarak giriniz.'}
              </p>
            </div>

            {/* Week Switcher & Navigation */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setSelectedWeekIndex(Math.max(0, selectedWeekIndex - 1))}
                disabled={selectedWeekIndex === 0}
                className="p-2.5 rounded-xl border border-gray-200 text-gray-600 hover:text-gray-900 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                title="Önceki Hafta"
              >
                <ChevronLeft size={18} />
              </button>

              <select
                value={selectedWeekIndex}
                onChange={(e) => setSelectedWeekIndex(parseInt(e.target.value))}
                aria-label="Hafta Seçin"
                className="px-4 py-2.5 rounded-xl border border-amber-300 bg-amber-50/60 font-black text-xs text-amber-950 outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer shadow-2xs"
              >
                {monthWeeks.map(w => (
                  <option key={w.index} value={w.index}>
                    {w.label}
                  </option>
                ))}
              </select>

              <button
                onClick={() => setSelectedWeekIndex(Math.min(monthWeeks.length - 1, selectedWeekIndex + 1))}
                disabled={selectedWeekIndex === monthWeeks.length - 1}
                className="p-2.5 rounded-xl border border-gray-200 text-gray-600 hover:text-gray-900 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                title="Sonraki Hafta"
              >
                <ChevronRight size={18} />
              </button>

              {!isStudent && (
                <>
                  {/* Quick Batch Actions */}
                  <button
                    onClick={handleAutoFillWeek}
                    className="px-3.5 py-2.5 rounded-xl bg-amber-100/80 hover:bg-amber-200 text-amber-900 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                    title="Öğrencinin usulüne göre hafta içi günleri ders verdi olarak doldurur"
                  >
                    <Zap size={15} className="text-amber-700" />
                    <span>Haftalık Otomatik Doldur</span>
                  </button>

                  <button
                    onClick={handleMarkSunday}
                    className="px-3 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs transition-colors cursor-pointer"
                    title="Pazar gününü 'Pazar' olarak ayarla"
                  >
                    <span>Pazar'ı Ayarla</span>
                  </button>

                  {/* Primary Save Button */}
                  <button
                    onClick={handleSaveAllWeek}
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center gap-2 shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
                  >
                    <Save size={16} />
                    <span>Haftalık Tüm Verileri Kaydet</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Weekly Summary Stat Banner */}
          {(() => {
            const activeWeekStatus = evaluateWeeklyLessonStatus(weeklyStats.totalLessons);
            return (
              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-2xs space-y-3 text-xs font-bold">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-5 sm:gap-6">
                    <div>
                      <span className="text-gray-400 font-medium block text-[11px]">Haftalık Verilen Ders:</span>
                      <span className="text-base font-black text-gray-900 tabular-nums">
                        {weeklyStats.totalLessons > weeklyStats.dersDays
                          ? `${weeklyStats.totalLessons} Ders (${weeklyStats.dersDays} Gün)`
                          : `${weeklyStats.totalLessons} Ders`}
                      </span>
                    </div>
                    <div className="h-8 w-px bg-gray-200 hidden sm:block" />
                    <div>
                      <span className="text-gray-400 font-medium block text-[11px]">
                        {isStudent ? 'Haftalık Başarı Durumun:' : 'Haftalık Öğrenci Durumu:'}
                      </span>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border text-xs font-black ${activeWeekStatus.badgeClass}`}>
                          <span className={`w-2 h-2 rounded-full ${activeWeekStatus.dotClass}`} />
                          {activeWeekStatus.label}
                        </span>
                        <span className="text-[11px] font-semibold text-gray-400 tabular-nums">
                          ({activeWeekStatus.rangeText})
                        </span>
                      </div>
                    </div>
                    <div className="h-8 w-px bg-gray-200 hidden sm:block" />
                    <div>
                      <span className="text-sky-600 font-medium block text-[11px]">Yüzüne Okudu:</span>
                      <span className="text-base font-black text-sky-800 tabular-nums">{weeklyStats.yuzuneOkudu} Gün</span>
                    </div>
                    <div className="h-8 w-px bg-gray-200 hidden sm:block" />
                    <div>
                      <span className="text-gray-400 font-medium block text-[11px]">Okunan Sayfa:</span>
                      <span className="text-base font-black text-gray-900 tabular-nums">{weeklyStats.pages} Sayfa</span>
                    </div>
                    <div className="h-8 w-px bg-gray-200 hidden sm:block" />
                    <div>
                      <span className="text-gray-400 font-medium block text-[11px]">Ortalama Puan:</span>
                      <span className="text-base font-black text-gray-900 tabular-nums">%{weeklyStats.avg || (isStudent ? 0 : 90)}</span>
                    </div>
                    <div className="h-8 w-px bg-gray-200 hidden sm:block" />
                    <div>
                      <span className="text-gray-400 font-medium block text-[11px]">Hata / Galed:</span>
                      <span className="text-base font-black text-gray-900 tabular-nums">{weeklyStats.mistakes} Adet</span>
                    </div>
                  </div>

                  {!isStudent && (
                    <div className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1.5">
                      <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
                      <span>Girilen tüm veriler <strong>anlık olarak otomatik kaydedilir</strong>.</span>
                    </div>
                  )}
                </div>

                {isStudent && (
                  <div className={`rounded-xl border px-3.5 py-2 text-[11px] font-semibold ${activeWeekStatus.softCardClass} ${activeWeekStatus.textClass}`}>
                    <strong className="font-black">{activeWeekStatus.studentTitle}:</strong> {activeWeekStatus.studentMessage}
                  </div>
                )}
              </div>
            );
          })()}

          {/* 7-Day Lesson Cards */}
          <div className="space-y-4">
            {activeWeek.dates.map(dStr => {
              const draft = weekDrafts[dStr];
              if (!draft) return null;

              const isToday = dStr === todayStr;
              const isSunday = draft.isSunday;
              const savedEntry = profile.dailyEntries?.[dStr];

              if (isStudent) {
                const studentBadge = savedEntry ? getStatusBadge(savedEntry.status) : null;
                const studentDayLessons = savedEntry?.status === 'okudu' ? getDayLessons(savedEntry) : [];
                return (
                  <div
                    key={dStr}
                    className={`bg-white rounded-2xl border transition-all p-4 sm:p-5 space-y-3 ${
                      isToday ? 'border-amber-400 ring-2 ring-amber-400/30' : 'border-gray-200'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className={`w-11 h-11 rounded-2xl flex flex-col items-center justify-center font-black ${
                          isSunday ? 'bg-gray-100 text-gray-500' : 'bg-amber-50 text-amber-900 border border-amber-200'
                        }`}>
                          <span className="text-sm leading-none">{draft.dayNumber}</span>
                          <span className="text-[9px] uppercase font-bold leading-none mt-0.5">
                            {draft.dayName.substring(0, 3)}
                          </span>
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-black text-base text-gray-900">{draft.dayName}</h3>
                            <span className="text-xs font-semibold text-gray-400">({draft.date})</span>
                            {isToday && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-black">
                                Bugün
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {studentDayLessons.length > 1 && (
                          <span className="text-xs font-black px-2.5 py-1 rounded-xl bg-emerald-100 text-emerald-900 border border-emerald-300">
                            {studentDayLessons.length} Ders
                          </span>
                        )}
                        {studentBadge ? (
                          <span className={`text-xs font-black px-3 py-1 rounded-xl border ${studentBadge.bg}`}>
                            {studentBadge.label}
                          </span>
                        ) : (
                          <span className="text-xs font-bold px-3 py-1 rounded-xl bg-gray-100 text-gray-500">
                            {isSunday ? 'Pazar Tatili' : 'Henüz Girilmedi'}
                          </span>
                        )}
                      </div>
                    </div>

                    {savedEntry && savedEntry.status === 'okudu' && studentDayLessons.length > 0 && (
                      <div className="space-y-3 pt-3 border-t border-gray-100">
                        {studentDayLessons.map((lesson, lIdx) => {
                          const lvl = getScoreLevelFromScore(lesson.score, lesson.scoreLevel);
                          const meta = getScoreLevelMeta(lvl);
                          return (
                            <div
                              key={lesson.id}
                              className={`grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs ${
                                lIdx > 0 ? 'p-3 rounded-xl bg-amber-50/40 border border-amber-200/70' : ''
                              }`}
                            >
                              {studentDayLessons.length > 1 && (
                                <div className="col-span-full flex items-center justify-between">
                                  <span className={`text-[11px] font-black ${lIdx === 0 ? 'text-gray-700' : 'text-amber-800'}`}>
                                    {lIdx === 0 ? '1. Ders (Ana Ders)' : `${lIdx + 1}. Ders (İlave)`}
                                  </span>
                                </div>
                              )}
                              <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                                <span className="text-[10px] text-gray-400 font-bold block">Cüz / Sayfa</span>
                                <span className="font-black text-gray-900">
                                  {lesson.cuzNo}. Cüz • {lesson.pageNo}. Sayfa
                                </span>
                              </div>
                              <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                                <span className="text-[10px] text-gray-400 font-bold block">Okunan Sayfa</span>
                                <span className="font-black text-gray-900">{lesson.pageCount} Sayfa</span>
                              </div>
                              <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                                <span className="text-[10px] text-gray-400 font-bold block">Ders Puanı</span>
                                <span className={`font-black ${meta.textClass}`}>{meta.label}</span>
                              </div>
                              <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                                <span className="text-[10px] text-gray-400 font-bold block">Hata / Galed</span>
                                <span className="font-black text-gray-900">{lesson.mistakeCount ?? 0} Hata</span>
                              </div>
                              {(lesson.teacherNote || lesson.mistakeNotes) && (
                                <div className="col-span-full grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                  {lesson.teacherNote && (
                                    <div className="bg-amber-50/70 p-2.5 rounded-xl border border-amber-200/60 text-amber-950 font-medium">
                                      <strong className="font-black">Hoca Gözlem Notu:</strong> {lesson.teacherNote}
                                    </div>
                                  )}
                                  {lesson.mistakeNotes && (
                                    <div className="bg-rose-50/70 p-2.5 rounded-xl border border-rose-200/60 text-rose-950 font-medium">
                                      <strong className="font-black">Hatalar / Galedler:</strong> {lesson.mistakeNotes}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {savedEntry && savedEntry.status === 'yuzune_okudu' && (
                      <div className="pt-3 border-t border-sky-100 flex flex-wrap items-center gap-2.5 text-xs">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 text-sky-900 border border-sky-200 font-bold">
                          <BookOpen size={13} className="text-sky-600" />
                          Yüzünden okuma çalışması yapıldı
                          {savedEntry.yuzunePageCount ? ` (${savedEntry.yuzunePageCount} sayfa)` : ''}
                        </span>
                        {savedEntry.teacherNote && (
                          <div className="bg-amber-50/70 px-3 py-1.5 rounded-xl border border-amber-200/60 text-amber-950 font-medium">
                            <strong className="font-black">Hoca Gözlem Notu:</strong> {savedEntry.teacherNote}
                          </div>
                        )}
                      </div>
                    )}

                    {savedEntry && savedEntry.status === 'kaldi' && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-gray-100 text-xs">
                        <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                          <span className="text-[10px] text-gray-400 font-bold block">Cüz / Sayfa</span>
                          <span className="font-black text-gray-900">
                            {savedEntry.cuzNo || 1}. Cüz • {savedEntry.pageNo || 20}. Sayfa
                          </span>
                        </div>
                        <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                          <span className="text-[10px] text-gray-400 font-bold block">Okunan Sayfa</span>
                          <span className="font-black text-gray-900">{savedEntry.pageCount || 1} Sayfa</span>
                        </div>
                        <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                          <span className="text-[10px] text-gray-400 font-bold block">Ders Puanı</span>
                          {(() => {
                            const lvl = getScoreLevelFromScore(savedEntry.score, savedEntry.scoreLevel);
                            const meta = getScoreLevelMeta(lvl);
                            return <span className={`font-black ${meta.textClass}`}>{meta.label}</span>;
                          })()}
                        </div>
                        <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                          <span className="text-[10px] text-gray-400 font-bold block">Hata / Galed</span>
                          <span className="font-black text-gray-900">{savedEntry.mistakeCount ?? 0} Hata</span>
                        </div>
                        {(savedEntry.teacherNote || savedEntry.mistakeNotes) && (
                          <div className="col-span-full grid grid-cols-1 md:grid-cols-2 gap-2.5">
                            {savedEntry.teacherNote && (
                              <div className="bg-amber-50/70 p-2.5 rounded-xl border border-amber-200/60 text-amber-950 font-medium">
                                <strong className="font-black">Hoca Gözlem Notu:</strong> {savedEntry.teacherNote}
                              </div>
                            )}
                            {savedEntry.mistakeNotes && (
                              <div className="bg-rose-50/70 p-2.5 rounded-xl border border-rose-200/60 text-rose-950 font-medium">
                                <strong className="font-black">Hatalar / Galedler:</strong> {savedEntry.mistakeNotes}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              }

              const badge = getStatusBadge(draft.status);
              const totalLessonsForDraft = draft.status === 'okudu' ? 1 + (draft.extraLessons?.length || 0) : 0;
              const savedLessons = savedEntry?.status === 'okudu' ? getDayLessons(savedEntry) : [];

              return (
                <div
                  key={dStr}
                  className={`bg-white rounded-2xl border transition-all p-4 sm:p-5 space-y-4 ${
                    isToday ? 'border-amber-400 ring-2 ring-amber-400/30' : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  {/* Card Header: Day info & Status Pills */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className={`w-11 h-11 rounded-2xl flex flex-col items-center justify-center font-black ${
                        isSunday ? 'bg-gray-100 text-gray-500' : 'bg-amber-50 text-amber-900 border border-amber-200'
                      }`}>
                        <span className="text-sm leading-none">{draft.dayNumber}</span>
                        <span className="text-[9px] uppercase font-bold leading-none mt-0.5">
                          {draft.dayName.substring(0, 3)}
                        </span>
                      </div>

                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-black text-base text-gray-900">
                            {draft.dayName}
                          </h3>
                          <span className="text-xs font-semibold text-gray-400">
                            ({draft.date})
                          </span>
                          {isToday && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-black">
                              Bugün
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                          <span className={`text-[10px] font-black px-2 py-0.5 rounded-md border ${badge.bg}`}>
                            {badge.label}
                          </span>
                          {totalLessonsForDraft > 1 && (
                            <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-900 border border-emerald-300">
                              {totalLessonsForDraft} Ders
                            </span>
                          )}
                          {draft.isModified && (
                            <span className="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                              Kaydedilmemiş Değişiklik
                            </span>
                          )}
                          {draft.isSavedInDb && !draft.isModified && (
                            <span className="text-[10px] font-bold text-emerald-700 flex items-center gap-1">
                              <CheckCircle2 size={12} /> Kayıtlı
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Status Pill Buttons */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {[
                        { val: 'okudu', label: 'Okudu (Ders)' },
                        { val: 'yuzune_okudu', label: 'Yüzüne Okudu' },
                        { val: 'kaldi', label: 'Kaldı' },
                        { val: 'pazar', label: 'Pazar' },
                        { val: 'tatil', label: 'Tatil' },
                        { val: 'izinli', label: 'İzinli' },
                        { val: 'hasta', label: 'Hasta' },
                        { val: 'gelmedi', label: 'Gelmedi' }
                      ].map(st => {
                        const isSelected = draft.status === st.val;
                        const activeClass =
                          st.val === 'yuzune_okudu'
                            ? 'bg-sky-600 text-white shadow-xs'
                            : 'bg-amber-600 text-white shadow-xs';
                        const idleClass =
                          st.val === 'yuzune_okudu'
                            ? 'bg-sky-50/70 hover:bg-sky-100 text-sky-800 border border-sky-200'
                            : 'bg-gray-50 hover:bg-gray-100 text-gray-600 border border-gray-200/70';
                        return (
                          <button
                            key={st.val}
                            type="button"
                            onClick={() => updateDraftField(dStr, { status: st.val as RahleDailyStatus })}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                              isSelected ? activeClass : idleClass
                            }`}
                          >
                            {st.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Lesson Form Fields (Only if 'okudu' or 'kaldi') */}
                  {(draft.status === 'okudu' || draft.status === 'kaldi') && (
                    <div className="space-y-4 pt-3 border-t border-gray-100">
                      {/* Primary Lesson Block */}
                      <div className="space-y-3.5">
                        {(() => {
                          const priorRisky = getPriorRiskyCuzWarning(profile, draft.cuzNo, syncedStats.effectiveDonus, dStr);
                          if (!priorRisky) return null;
                          return (
                            <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 flex items-start gap-2.5 text-xs">
                              <AlertTriangle size={15} className="text-rose-600 shrink-0 mt-0.5" />
                              <div className="space-y-0.5">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-black text-rose-900">{priorRisky.headline}</span>
                                  <span className="px-1.5 py-0.5 rounded-md bg-white border border-rose-200 text-rose-800 text-[10px] font-black tabular-nums">
                                    {priorRisky.cuzNo}. Cüz • {priorRisky.previousTurns.map(t => `${t}. Dönüş`).join(', ')}
                                  </span>
                                  <span className={`px-1.5 py-0.5 rounded-md border text-[10px] font-black ${getQualityMetaByPoint(priorRisky.worstPastQuality).badgeClass}`}>
                                    {getQualityMetaByPoint(priorRisky.worstPastQuality).label}
                                  </span>
                                </div>
                                <p className="text-[11px] font-semibold text-rose-800">
                                  Önceki dönüşlerde toplam <strong className="tabular-nums">{priorRisky.totalPastMistakes}</strong> hata kaydedildi.
                                  {priorRisky.latestNote ? ` Not: "${priorRisky.latestNote}"` : ''}
                                </p>
                              </div>
                            </div>
                          );
                        })()}

                        {draft.status === 'okudu' && draft.extraLessons.length > 0 && (
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-gray-700 bg-gray-100 px-2.5 py-1 rounded-lg">
                              1. Ders (Ana Ders)
                            </span>
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3.5">
                          {/* Cüz No */}
                          <div>
                            <label className="block text-[11px] font-bold text-gray-600 mb-1">
                              Cüz No (1-30)
                            </label>
                            <select
                              value={draft.cuzNo}
                              onChange={(e) => {
                                const c = parseInt(e.target.value);
                                updateDraftField(dStr, { cuzNo: c });
                              }}
                              className="w-full px-3 py-2 rounded-xl border border-gray-200 font-black text-xs text-gray-900 outline-none focus:border-amber-500 bg-white"
                            >
                              {Array.from({ length: 30 }, (_, i) => i + 1).map(c => (
                                <option key={c} value={c}>{c}. Cüz</option>
                              ))}
                            </select>
                          </div>

                          {/* Sayfa No */}
                          <div>
                            <label className="block text-[11px] font-bold text-gray-600 mb-1">
                              Sayfa No (1-20)
                            </label>
                            <select
                              value={draft.pageNo}
                              onChange={(e) => updateDraftField(dStr, { pageNo: parseInt(e.target.value) })}
                              className="w-full px-3 py-2 rounded-xl border border-gray-200 font-black text-xs text-gray-900 outline-none focus:border-amber-500 bg-white"
                            >
                              {Array.from({ length: 20 }, (_, i) => i + 1).map(p => (
                                <option key={p} value={p}>{p}. Sayfa</option>
                              ))}
                            </select>
                          </div>

                          {/* Sayfa Adedi */}
                          <div>
                            <label className="block text-[11px] font-bold text-gray-600 mb-1">
                              Okunan Sayfa Adedi
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={20}
                              value={draft.pageCount}
                              onChange={(e) => updateDraftField(dStr, { pageCount: parseInt(e.target.value) || 1 }, 450)}
                              className="w-full px-3 py-2 rounded-xl border border-gray-200 font-bold text-xs text-gray-900 outline-none focus:border-amber-500 bg-white"
                            />
                          </div>

                          {/* Ders Puanı (Zayıf / Orta / İyi / Pekiyi) */}
                          <div className="sm:col-span-2 lg:col-span-2">
                            <label className="block text-[11px] font-bold text-gray-600 mb-1">
                              Ders Puanı
                            </label>
                            <div className="grid grid-cols-4 gap-1.5">
                              {(['zayif', 'orta', 'iyi', 'pekiyi'] as RahleScoreLevel[]).map(lvl => {
                                const meta = getScoreLevelMeta(lvl);
                                const isSelected = draft.scoreLevel === lvl;
                                return (
                                  <button
                                    key={lvl}
                                    type="button"
                                    onClick={() => updateDraftField(dStr, {
                                      scoreLevel: lvl,
                                      score: getScoreFromLevel(lvl)
                                    }, 150)}
                                    className={`py-2 px-1.5 rounded-xl border text-[11px] font-black transition-all cursor-pointer whitespace-nowrap ${
                                      isSelected ? meta.activeClass : meta.idleClass
                                    }`}
                                  >
                                    {meta.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Hata / Galed Sayısı */}
                          <div>
                            <label className="block text-[11px] font-bold text-gray-600 mb-1">
                              Hata / Galed
                            </label>
                            <select
                              value={draft.mistakeCount}
                              onChange={(e) => updateDraftField(dStr, { mistakeCount: parseInt(e.target.value) }, 150)}
                              className="w-full px-3 py-2 rounded-xl border border-gray-200 font-bold text-xs text-gray-900 outline-none focus:border-amber-500 bg-white"
                            >
                              <option value={0}>0 (Hatasız)</option>
                              <option value={1}>1 Hata</option>
                              <option value={2}>2 Hata</option>
                              <option value={3}>3 Hata</option>
                              <option value={4}>4 Hata</option>
                              <option value={5}>5+ Hata</option>
                            </select>
                          </div>

                          {/* Hoca Günlük Gözlem Notu & Hatalar/Galedler */}
                          <div className="col-span-full grid grid-cols-1 md:grid-cols-2 gap-3.5 items-end">
                            <div>
                              <label className="block text-[11px] font-bold text-gray-600 mb-1">
                                Hoca Günlük Gözlem Notu
                              </label>
                              <input
                                type="text"
                                placeholder="Örn: Tecvid harfleri fasih, ezber akıcı ve sağlam verildi..."
                                value={draft.teacherNote}
                                onChange={(e) => updateDraftField(dStr, { teacherNote: e.target.value }, 550)}
                                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 font-medium text-xs text-gray-900 outline-none focus:border-amber-500 bg-white"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-bold text-gray-600 mb-1">
                                Hatalar / Galedler
                              </label>
                              <input
                                type="text"
                                placeholder="Öğrencinin yaptığı hataları / galedleri buraya not alın..."
                                value={draft.mistakeNotes}
                                onChange={(e) => updateDraftField(dStr, { mistakeNotes: e.target.value }, 550)}
                                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 font-medium text-xs text-gray-900 outline-none focus:border-amber-500 bg-white"
                              />
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Extra Lessons Stack (2. Ders, 3. Ders...) */}
                      {draft.status === 'okudu' && draft.extraLessons.length > 0 && (
                        <div className="space-y-3">
                          {draft.extraLessons.map((extra, exIdx) => (
                            <div
                              key={extra.id}
                              className="rounded-2xl border border-amber-200 bg-amber-50/35 p-3.5 sm:p-4 space-y-3"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-amber-900 bg-amber-100/90 border border-amber-200 px-2.5 py-1 rounded-lg">
                                  {exIdx + 2}. Ders (İlave)
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveExtraLesson(dStr, extra.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-rose-600 hover:text-rose-800 hover:bg-rose-50 transition-colors cursor-pointer"
                                  title="Bu ilave dersi kaldır"
                                >
                                  <Trash2 size={13} />
                                  <span>İlave Dersi Kaldır</span>
                                </button>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3.5">
                                <div>
                                  <label className="block text-[11px] font-bold text-gray-600 mb-1">
                                    Cüz No (1-30)
                                  </label>
                                  <select
                                    value={extra.cuzNo}
                                    onChange={(e) => handleUpdateExtraLesson(dStr, extra.id, { cuzNo: parseInt(e.target.value) })}
                                    className="w-full px-3 py-2 rounded-xl border border-amber-200 font-black text-xs text-gray-900 outline-none focus:border-amber-500 bg-white"
                                  >
                                    {Array.from({ length: 30 }, (_, i) => i + 1).map(c => (
                                      <option key={c} value={c}>{c}. Cüz</option>
                                    ))}
                                  </select>
                                </div>

                                <div>
                                  <label className="block text-[11px] font-bold text-gray-600 mb-1">
                                    Sayfa No (1-20)
                                  </label>
                                  <select
                                    value={extra.pageNo}
                                    onChange={(e) => handleUpdateExtraLesson(dStr, extra.id, { pageNo: parseInt(e.target.value) })}
                                    className="w-full px-3 py-2 rounded-xl border border-amber-200 font-black text-xs text-gray-900 outline-none focus:border-amber-500 bg-white"
                                  >
                                    {Array.from({ length: 20 }, (_, i) => i + 1).map(p => (
                                      <option key={p} value={p}>{p}. Sayfa</option>
                                    ))}
                                  </select>
                                </div>

                                <div>
                                  <label className="block text-[11px] font-bold text-gray-600 mb-1">
                                    Okunan Sayfa Adedi
                                  </label>
                                  <input
                                    type="number"
                                    min={1}
                                    max={20}
                                    value={extra.pageCount}
                                    onChange={(e) => handleUpdateExtraLesson(dStr, extra.id, { pageCount: parseInt(e.target.value) || 1 }, 450)}
                                    className="w-full px-3 py-2 rounded-xl border border-amber-200 font-bold text-xs text-gray-900 outline-none focus:border-amber-500 bg-white"
                                  />
                                </div>

                                <div className="sm:col-span-2 lg:col-span-2">
                                  <label className="block text-[11px] font-bold text-gray-600 mb-1">
                                    Ders Puanı
                                  </label>
                                  <div className="grid grid-cols-4 gap-1.5">
                                    {(['zayif', 'orta', 'iyi', 'pekiyi'] as RahleScoreLevel[]).map(lvl => {
                                      const meta = getScoreLevelMeta(lvl);
                                      const isSelected = extra.scoreLevel === lvl;
                                      return (
                                        <button
                                          key={lvl}
                                          type="button"
                                          onClick={() => handleUpdateExtraLesson(dStr, extra.id, {
                                            scoreLevel: lvl,
                                            score: getScoreFromLevel(lvl)
                                          }, 150)}
                                          className={`py-2 px-1.5 rounded-xl border text-[11px] font-black transition-all cursor-pointer whitespace-nowrap ${
                                            isSelected ? meta.activeClass : meta.idleClass
                                          }`}
                                        >
                                          {meta.label}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>

                                <div>
                                  <label className="block text-[11px] font-bold text-gray-600 mb-1">
                                    Hata / Galed
                                  </label>
                                  <select
                                    value={extra.mistakeCount}
                                    onChange={(e) => handleUpdateExtraLesson(dStr, extra.id, { mistakeCount: parseInt(e.target.value) }, 150)}
                                    className="w-full px-3 py-2 rounded-xl border border-amber-200 font-bold text-xs text-gray-900 outline-none focus:border-amber-500 bg-white"
                                  >
                                    <option value={0}>0 (Hatasız)</option>
                                    <option value={1}>1 Hata</option>
                                    <option value={2}>2 Hata</option>
                                    <option value={3}>3 Hata</option>
                                    <option value={4}>4 Hata</option>
                                    <option value={5}>5+ Hata</option>
                                  </select>
                                </div>

                                <div className="col-span-full grid grid-cols-1 md:grid-cols-2 gap-3.5">
                                  <div>
                                    <label className="block text-[11px] font-bold text-gray-600 mb-1">
                                      Hoca Gözlem Notu ({exIdx + 2}. Ders)
                                    </label>
                                    <input
                                      type="text"
                                      placeholder="İlave ders gözlem notu..."
                                      value={extra.teacherNote}
                                      onChange={(e) => handleUpdateExtraLesson(dStr, extra.id, { teacherNote: e.target.value }, 550)}
                                      className="w-full px-3.5 py-2 rounded-xl border border-amber-200 font-medium text-xs text-gray-900 outline-none focus:border-amber-500 bg-white"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-bold text-gray-600 mb-1">
                                      Hatalar / Galedler ({exIdx + 2}. Ders)
                                    </label>
                                    <input
                                      type="text"
                                      placeholder="İlave ders hata/galed notu..."
                                      value={extra.mistakeNotes}
                                      onChange={(e) => handleUpdateExtraLesson(dStr, extra.id, { mistakeNotes: e.target.value }, 550)}
                                      className="w-full px-3.5 py-2 rounded-xl border border-amber-200 font-medium text-xs text-gray-900 outline-none focus:border-amber-500 bg-white"
                                    />
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Day Action Bar: + İlave Ders Ekle & Save Day */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        {draft.status === 'okudu' ? (
                          <button
                            type="button"
                            onClick={() => handleAddExtraLesson(dStr)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-black text-xs transition-colors cursor-pointer"
                          >
                            <Plus size={14} className="text-amber-700" />
                            <span>İlave Ders Ekle</span>
                          </button>
                        ) : (
                          <span />
                        )}

                        <button
                          type="button"
                          onClick={() => handleSaveSingleDay(dStr)}
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-black flex items-center gap-1.5 cursor-pointer transition-all ${
                            draft.isSavedInDb && !draft.isModified
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                              : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                          }`}
                        >
                          {draft.isSavedInDb && !draft.isModified ? (
                            <>
                              <CheckCircle2 size={13} /> Kaydedildi (Güncelle)
                            </>
                          ) : (
                            <>
                              <Save size={13} /> Bu Günü Tek Kaydet
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Non-Lesson Note for other statuses */}
                  {draft.status === 'yuzune_okudu' && (
                    <div className="pt-3 border-t border-sky-100 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-sky-50/60 border border-sky-200/80 rounded-2xl p-3.5">
                        <div>
                          <label className="block text-[11px] font-bold text-sky-900 mb-1">
                            Okunan Sayfa (Opsiyonel)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={600}
                            placeholder="Örn: 60"
                            value={draft.yuzunePageCount ?? ''}
                            onChange={(e) => {
                              const raw = e.target.value;
                              const parsed = raw === '' ? undefined : Math.max(0, parseInt(raw, 10) || 0);
                              updateDraftField(dStr, { yuzunePageCount: parsed }, 400);
                            }}
                            className="w-full px-3 py-2 rounded-xl border border-sky-200 font-bold text-xs text-gray-900 bg-white outline-none focus:border-sky-500"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-bold text-sky-900 mb-1">
                            Yüzüne Okuma / Hoca Notu (Opsiyonel)
                          </label>
                          <input
                            type="text"
                            placeholder="Örn: 3 cüz yüzünden akıcı okudu, mahreçlere dikkat..."
                            value={draft.teacherNote}
                            onChange={(e) => updateDraftField(dStr, { teacherNote: e.target.value }, 450)}
                            className="w-full px-3 py-2 rounded-xl border border-sky-200 font-medium text-xs text-gray-900 bg-white outline-none focus:border-sky-500"
                          />
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-sky-700 font-semibold">
                          Yüzüne okuma kaydı takvimde <strong>YO</strong> kodu ile görünür.
                        </span>
                        <button
                          type="button"
                          onClick={() => handleSaveSingleDay(dStr)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors flex items-center gap-1.5 ${
                            draft.isSavedInDb && !draft.isModified
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                              : 'bg-sky-600 text-white hover:bg-sky-700'
                          }`}
                        >
                          <Save size={13} />
                          <span>{draft.isSavedInDb && !draft.isModified ? 'Kaydedildi' : 'Bu Günü Tek Kaydet'}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {draft.status !== 'okudu' && draft.status !== 'kaldi' && draft.status !== 'yuzune_okudu' && (
                    <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs">
                      <span className="text-gray-500 font-medium">
                        {draft.status === 'pazar' && 'Haftalık dinlenme günü. Ezber tekrarı tavsiye edilir.'}
                        {draft.status === 'tatil' && 'Resmî tatil günü.'}
                        {draft.status === 'izinli' && 'Öğrenci mazeret iznindedir.'}
                        {draft.status === 'hasta' && 'Öğrenci sağlık mazereti bildirmiştir.'}
                        {draft.status === 'gelmedi' && 'Öğrenci derse katılmadı.'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSaveSingleDay(dStr)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors flex items-center gap-1.5 ${
                          draft.isSavedInDb && !draft.isModified
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                            : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                        }`}
                      >
                        <Save size={13} />
                        <span>{draft.isSavedInDb && !draft.isModified ? 'Kaydedildi' : 'Bu Günü Tek Kaydet'}</span>
                      </button>
                    </div>
                  )}

                  {/* Saved Entry Inline Confirmation Strip */}
                  {savedEntry && (
                    <div className="mt-2 pt-2.5 border-t border-emerald-100 bg-emerald-50/50 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 font-black text-emerald-800 bg-emerald-100/80 px-2 py-0.5 rounded-md border border-emerald-200 text-[11px]">
                          <CheckCircle2 size={12} /> Kaydedilen Veri:
                        </span>
                        <span className={`font-black px-2 py-0.5 rounded-md border text-[11px] ${getStatusBadge(savedEntry.status).bg}`}>
                          {getStatusBadge(savedEntry.status).label}
                        </span>
                        {savedEntry.status === 'okudu' && savedLessons.length > 1 ? (
                          <>
                            <span className="font-black text-emerald-900 bg-emerald-100 px-2 py-0.5 rounded-md border border-emerald-200 text-[11px]">
                              {savedLessons.length} Ders • Toplam {savedLessons.reduce((acc, l) => acc + (l.pageCount || 1), 0)} Sayfa
                            </span>
                            {savedLessons.map((lesson, idx) => {
                              const lvl = getScoreLevelFromScore(lesson.score, lesson.scoreLevel);
                              const meta = getScoreLevelMeta(lvl);
                              return (
                                <span
                                  key={lesson.id}
                                  className="inline-flex items-center gap-1 bg-white px-2 py-0.5 rounded-md border border-emerald-200/80 text-[11px] font-bold text-gray-800"
                                >
                                  <span className="text-amber-800 font-black">{idx + 1}. Ders:</span>
                                  <span>{lesson.cuzNo}. Cüz • {lesson.pageNo}. Syf ({lesson.pageCount} syf)</span>
                                  <span className={`font-black ${meta.textClass}`}>• {meta.label}</span>
                                </span>
                              );
                            })}
                          </>
                        ) : (
                          (savedEntry.status === 'okudu' || savedEntry.status === 'kaldi') && (
                            <>
                              <span className="font-bold text-gray-800">
                                {savedEntry.cuzNo || 1}. Cüz • {savedEntry.pageNo || 20}. Sayfa ({savedEntry.pageCount || 1} Sayfa)
                              </span>
                              <span className="text-gray-300">|</span>
                              {(() => {
                                const lvl = getScoreLevelFromScore(savedEntry.score, savedEntry.scoreLevel);
                                const meta = getScoreLevelMeta(lvl);
                                return (
                                  <span className={`font-black ${meta.textClass}`}>
                                    Puan: {meta.label}
                                  </span>
                                );
                              })()}
                              <span className="text-gray-300">|</span>
                              <span className="font-bold text-gray-700">
                                Hata: {savedEntry.mistakeCount ?? 0}
                              </span>
                            </>
                          )
                        )}
                        {savedEntry.status === 'yuzune_okudu' && savedEntry.yuzunePageCount && (
                          <span className="font-bold text-sky-900 bg-sky-100/80 px-2 py-0.5 rounded-md border border-sky-200 text-[11px]">
                            {savedEntry.yuzunePageCount} Sayfa Yüzüne
                          </span>
                        )}
                        {savedLessons.length <= 1 && savedEntry.teacherNote && (
                          <span className="text-amber-900 bg-amber-100/70 px-2 py-0.5 rounded-md font-medium text-[11px]">
                            Not: {savedEntry.teacherNote}
                          </span>
                        )}
                        {savedLessons.length <= 1 && savedEntry.mistakeNotes && (
                          <span className="text-rose-900 bg-rose-100/70 px-2 py-0.5 rounded-md font-medium text-[11px]">
                            Hatalar/Galedler: {savedEntry.mistakeNotes}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteDay(dStr)}
                        className="text-[11px] font-bold text-rose-600 hover:text-rose-800 underline cursor-pointer"
                        title="Bu günün tüm kaydını sil"
                      >
                        Kaydı Sil
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Bottom Save Bar */}
          {!isStudent && (
            <div className="pt-4 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-3">
              <span className="text-xs text-gray-500 font-semibold">
                * Bu haftaya ait tüm günlerin verileri yukarıdaki kartlardan düzenlendikten sonra kaydedilebilir.
              </span>

              <button
                onClick={handleSaveAllWeek}
                className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 transition-all cursor-pointer"
              >
                <Save size={17} />
                <span>Haftalık Tüm Verileri Kaydet ({activeWeek.label})</span>
              </button>
            </div>
          )}

          {/* ========================================================================= */}
          {/* KAYDEDİLEN GÜNLÜK DERS KAYITLARI LİSTESİ (SAVED RECORDS LIST) */}
          {/* ========================================================================= */}
          {(() => {
            const monthPrefix = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-`;
            const savedMonthEntries = Object.values(profile.dailyEntries || {})
              .filter((e): e is RahleDailyEntry => Boolean(e && e.date && e.date.startsWith(monthPrefix)))
              .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

            return (
              <div className="pt-6 border-t border-gray-200 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-black text-amber-800 uppercase tracking-wider flex items-center gap-2">
                      <CheckCircle2 size={16} className="text-emerald-600" />
                      <span>Kaydedilen Günlük Ders Kayıtları ({MONTHS.find(m => m.num === selectedMonth)?.name} {selectedYear})</span>
                    </span>
                    <p className="text-[11px] text-gray-500 font-medium mt-0.5">
                      "Bu Günü Tek Kaydet" veya "Haftalık Tüm Verileri Kaydet" ile kaydettiğiniz tüm dersler ve değerlendirme notları aşağıda listelenir.
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-black text-xs self-start sm:self-center">
                    {(() => {
                      const totalSavedLessons = savedMonthEntries.reduce((sum, e) => sum + getDayLessonCount(e), 0);
                      return totalSavedLessons > savedMonthEntries.filter(e => e.status === 'okudu').length
                        ? `Toplam ${savedMonthEntries.length} Kayıtlı Gün • ${totalSavedLessons} Ders`
                        : `Toplam ${savedMonthEntries.length} Kayıtlı Gün`;
                    })()}
                  </span>
                </div>

                {savedMonthEntries.length === 0 ? (
                  <div className="bg-gray-50 rounded-2xl border border-gray-200/80 p-6 text-center text-xs text-gray-500 font-semibold">
                    Bu ay ({MONTHS.find(m => m.num === selectedMonth)?.name} {selectedYear}) için henüz kaydedilmiş ders verisi bulunmuyor. Yukarıdaki gün kartlarından <strong>"Bu Günü Tek Kaydet"</strong> veya <strong>"Haftalık Tüm Verileri Kaydet"</strong> butonuna tıklayarak kayıt ekleyebilirsiniz.
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-2xl border border-gray-200">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="bg-gray-100 text-gray-700 font-black border-b border-gray-200">
                          <th className="py-3 px-3.5 whitespace-nowrap">Tarih / Gün</th>
                          <th className="py-3 px-3 whitespace-nowrap">Durum</th>
                          <th className="py-3 px-3 whitespace-nowrap">Cüz / Sayfa</th>
                          <th className="py-3 px-3 whitespace-nowrap">Ders Puanı</th>
                          <th className="py-3 px-3 whitespace-nowrap">Hata / Galed</th>
                          <th className="py-3 px-3">Hoca Gözlem Notu</th>
                          <th className="py-3 px-3">Hatalar / Galedler</th>
                          {!isStudent && <th className="py-3 px-3 text-right whitespace-nowrap">İşlem</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 bg-white">
                        {savedMonthEntries.map(entry => {
                          const dObj = new Date(entry.date + 'T12:00:00');
                          const dayLabel = DAY_NAMES[dObj.getDay()];
                          const statusBadge = getStatusBadge(entry.status);
                          const isLesson = entry.status === 'okudu' || entry.status === 'kaldi';
                          const dayLessons = entry.status === 'okudu' ? getDayLessons(entry) : [];
                          const hasMultiLessons = dayLessons.length > 1;
                          const lvl = getScoreLevelFromScore(entry.score, entry.scoreLevel);
                          const scoreMeta = getScoreLevelMeta(lvl);
                          const isInActiveWeek = activeWeek.dates.includes(entry.date);

                          return (
                            <tr
                              key={entry.date}
                              className={`hover:bg-amber-50/30 transition-colors ${
                                isInActiveWeek ? 'bg-amber-50/15' : ''
                              }`}
                            >
                              <td className="py-3 px-3.5 font-black text-gray-900 whitespace-nowrap align-top">
                                <div>{entry.date}</div>
                                <div className="text-[11px] text-gray-500 font-semibold">{dayLabel}</div>
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap align-top">
                                <div className="flex flex-col items-start gap-1">
                                  <span className={`px-2.5 py-1 rounded-lg border font-black text-[11px] ${statusBadge.bg}`}>
                                    {statusBadge.label}
                                  </span>
                                  {hasMultiLessons && (
                                    <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-900 border border-emerald-300 font-black text-[10px]">
                                      {dayLessons.length} Ders
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap font-bold text-gray-900 align-top">
                                {hasMultiLessons ? (
                                  <div className="space-y-1.5">
                                    {dayLessons.map((lesson, idx) => (
                                      <div key={lesson.id} className="flex items-center gap-1.5">
                                        <span className="text-[10px] font-black text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                                          {idx + 1}.
                                        </span>
                                        <span>{lesson.cuzNo}. Cüz • {lesson.pageNo}. Sayfa ({lesson.pageCount} syf)</span>
                                      </div>
                                    ))}
                                  </div>
                                ) : isLesson ? (
                                  <span>{entry.cuzNo || 1}. Cüz • {entry.pageNo || 20}. Sayfa ({entry.pageCount || 1} syf)</span>
                                ) : entry.status === 'yuzune_okudu' ? (
                                  <span className="text-sky-800 font-bold">
                                    {entry.yuzunePageCount ? `${entry.yuzunePageCount} syf yüzüne` : 'Yüzünden Okuma'}
                                  </span>
                                ) : (
                                  <span className="text-gray-400">-</span>
                                )}
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap align-top">
                                {hasMultiLessons ? (
                                  <div className="space-y-1.5">
                                    {dayLessons.map((lesson) => {
                                      const lMeta = getScoreLevelMeta(getScoreLevelFromScore(lesson.score, lesson.scoreLevel));
                                      return (
                                        <div key={lesson.id}>
                                          <span className={`font-black px-2 py-0.5 rounded-lg border text-[11px] inline-block ${lMeta.idleClass}`}>
                                            {lMeta.label}
                                          </span>
                                        </div>
                                      );
                                    })}
                                  </div>
                                ) : isLesson ? (
                                  <span className={`font-black px-2.5 py-0.5 rounded-lg border text-[11px] ${scoreMeta.idleClass}`}>
                                    {scoreMeta.label}
                                  </span>
                                ) : (
                                  <span className="text-gray-400">-</span>
                                )}
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap font-bold text-gray-800 align-top">
                                {hasMultiLessons ? (
                                  <div className="space-y-1.5">
                                    {dayLessons.map((lesson) => (
                                      <div key={lesson.id} className="leading-5">
                                        {lesson.mistakeCount ?? 0} Hata
                                      </div>
                                    ))}
                                  </div>
                                ) : isLesson ? `${entry.mistakeCount ?? 0} Hata` : '-'}
                              </td>
                              <td className="py-3 px-3 text-gray-700 max-w-xs align-top">
                                {hasMultiLessons ? (
                                  <div className="space-y-1.5">
                                    {dayLessons.map((lesson, idx) => (
                                      <div key={lesson.id} className="leading-5">
                                        {lesson.teacherNote ? (
                                          <span className="font-medium text-amber-950">
                                            <strong className="text-[10px] text-amber-800 mr-1">{idx + 1}.</strong>
                                            {lesson.teacherNote}
                                          </span>
                                        ) : (
                                          <span className="text-gray-400">-</span>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                ) : entry.teacherNote ? (
                                  <span className="font-medium text-amber-950">{entry.teacherNote}</span>
                                ) : (
                                  <span className="text-gray-400">-</span>
                                )}
                              </td>
                              <td className="py-3 px-3 text-gray-700 max-w-xs align-top">
                                {hasMultiLessons ? (
                                  <div className="space-y-1.5">
                                    {dayLessons.map((lesson, idx) => (
                                      <div key={lesson.id} className="leading-5">
                                        {lesson.mistakeNotes ? (
                                          <span className="font-medium text-rose-900 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200/60 inline-block">
                                            <strong className="text-[10px] mr-1">{idx + 1}.</strong>
                                            {lesson.mistakeNotes}
                                          </span>
                                        ) : (
                                          <span className="text-gray-400">-</span>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                ) : entry.mistakeNotes ? (
                                  <span className="font-medium text-rose-900 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200/60 inline-block">
                                    {entry.mistakeNotes}
                                  </span>
                                ) : (
                                  <span className="text-gray-400">-</span>
                                )}
                              </td>
                              {!isStudent && (
                                <td className="py-3 px-3 text-right whitespace-nowrap align-top">
                                  <div className="inline-flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const wIdx = monthWeeks.findIndex(w => w.dates.includes(entry.date));
                                        if (wIdx !== -1) setSelectedWeekIndex(wIdx);
                                        openCellDetailModal(entry.date, entry);
                                      }}
                                      className="text-amber-700 hover:text-amber-900 font-bold text-[11px] cursor-pointer"
                                    >
                                      Detay
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteDay(entry.date)}
                                      className="text-rose-600 hover:text-rose-800 font-bold text-[11px] cursor-pointer"
                                    >
                                      Sil
                                    </button>
                                  </div>
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* Dönüş Sonuç Grafiği (1–4 Değerlendirme Dağılımı) */}
      {viewMode !== 'class_bulk' && viewMode !== 'history' && (
        <RahleDonusResultChart profile={profile} isStudent={isStudent} />
      )}

      {/* Dönüş & Hatim Geçmişi Alt Sekmesi */}
      {viewMode === 'history' && (
        <RahleHistory
          profile={profile}
          onAddDonusRecord={onAddDonusRecord || (() => {})}
          onUpdateDonusRecord={onUpdateDonusRecord || (() => {})}
          isStudent={isStudent}
        />
      )}

      {/* ========================================================================= */}
      {/* 5. TOPLU SINIF HAFTALIK GİRİŞİ (CLASS-WIDE WEEKLY TABLE) */}
      {/* ========================================================================= */}
      {!isStudent && viewMode === 'class_bulk' && (
        <div className="bg-white rounded-3xl border border-gray-200 shadow-xs p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-100">
            <div>
              <span className="text-xs font-bold text-amber-700 uppercase tracking-wider flex items-center gap-2">
                <Users size={16} />
                <span>Sınıf Haftalık Toplu Ders Takip Çizelgesi</span>
              </span>
              <h2 className="text-xl font-black text-gray-900 mt-1">
                {selectedClass?.replace('_', '') || 'Tüm Sınıf'} • {activeWeek.label}
              </h2>
            </div>

            <button
              onClick={() => handleSaveClassBulk(true)}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center gap-2 shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
            >
              <Save size={16} />
              <span>Tüm Sınıfın Haftasını Kaydet</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-gray-200 text-xs">
              <thead>
                <tr className="bg-gray-100 text-gray-700 font-black">
                  <th className="border border-gray-200 py-3 px-3 text-left">Hafız Öğrenci</th>
                  {activeWeek.dates.map(dStr => {
                    const dObj = new Date(dStr + 'T12:00:00');
                    return (
                      <th key={dStr} className="border border-gray-200 py-3 px-2 text-center min-w-[90px]">
                        <div>{DAY_NAMES[dObj.getDay()]}</div>
                        <div className="text-[10px] text-gray-400 font-normal">{dObj.getDate()} {MONTHS.find(m => m.num === selectedMonth)?.name.substring(0, 3)}</div>
                      </th>
                    );
                  })}
                  <th className="border border-gray-200 py-3 px-3 text-center">Haftalık Özet</th>
                </tr>
              </thead>
              <tbody>
                {studentsInClass.map(stuName => {
                  const sKey = `${selectedClass || 'Genel'}_${stuName}`;
                  const stuDays = classBulkMap[stuName] || {};
                  let weeklyOkuduCount = 0;

                  return (
                    <tr key={stuName} className="hover:bg-amber-50/20 transition-colors">
                      <td className="border border-gray-200 py-3 px-3 font-black text-gray-900 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-full bg-amber-100 text-amber-800 text-[10px] flex items-center justify-center font-bold">
                            {stuName.charAt(0)}
                          </span>
                          <span>{stuName}</span>
                        </div>
                      </td>

                      {activeWeek.dates.map(dStr => {
                        const dayData = stuDays[dStr] || { status: 'okudu', cuzNo: 1, pageNo: 20, score: 90 };
                        if (dayData.status === 'okudu') weeklyOkuduCount++;

                        return (
                          <td key={dStr} className="border border-gray-200 py-2 px-1 text-center">
                            <select
                              value={dayData.status}
                              onChange={(e) => {
                                const newSt = e.target.value as RahleDailyStatus;
                                setClassBulkMap(prev => {
                                  const next = {
                                    ...prev,
                                    [stuName]: {
                                      ...prev[stuName],
                                      [dStr]: { ...prev[stuName]?.[dStr], status: newSt }
                                    }
                                  };
                                  classBulkMapRef.current = next;
                                  return next;
                                });
                                scheduleBulkAutoSave();
                              }}
                              className={`w-full px-1.5 py-1 rounded-lg font-bold text-[11px] border outline-none cursor-pointer ${
                                dayData.status === 'okudu'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                  : dayData.status === 'yuzune_okudu'
                                  ? 'bg-sky-50 text-sky-800 border-sky-300'
                                  : dayData.status === 'kaldi'
                                  ? 'bg-rose-50 text-rose-800 border-rose-300'
                                  : dayData.status === 'pazar'
                                  ? 'bg-gray-100 text-gray-600 border-gray-300'
                                  : 'bg-white text-gray-700 border-gray-200'
                              }`}
                            >
                              <option value="okudu">Okudu</option>
                              <option value="yuzune_okudu">Yüzüne Okudu</option>
                              <option value="kaldi">Kaldı</option>
                              <option value="pazar">Pazar</option>
                              <option value="tatil">Tatil</option>
                              <option value="izinli">İzinli</option>
                              <option value="hasta">Hasta</option>
                              <option value="gelmedi">Gelmedi</option>
                            </select>
                          </td>
                        );
                      })}

                      <td className="border border-gray-200 py-3 px-3 text-center font-black">
                        {(() => {
                          const bulkStatus = evaluateWeeklyLessonStatus(weeklyOkuduCount);
                          return (
                            <div className="inline-flex flex-col items-center gap-1">
                              <span className={`px-2 py-0.5 rounded-md border text-[11px] font-black whitespace-nowrap ${bulkStatus.badgeClass}`}>
                                {bulkStatus.label}
                              </span>
                              <span className="text-[10px] font-bold text-gray-500 tabular-nums">
                                {weeklyOkuduCount} Ders ({bulkStatus.rangeText})
                              </span>
                            </div>
                          );
                        })()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6. CELL DETAIL MODAL (WHEN A DAY IN THE MATRIX IS CLICKED) */}
      {/* ========================================================================= */}
      {activeCellDetail && (() => {
        const liveEntry = profile.dailyEntries?.[activeCellDetail.date] || activeCellDetail.entry;
        const liveLessons = liveEntry?.status === 'okudu' ? getDayLessons(liveEntry) : [];
        const closeModal = () => {
          setActiveCellDetail(null);
          setModalDraft(null);
        };

        return (
          <ModalBackdrop onClose={closeModal} className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
            <div className={`bg-white rounded-3xl w-full p-6 space-y-4 shadow-2xl border border-gray-100 max-h-[90vh] overflow-y-auto ${!isStudent ? 'max-w-2xl' : 'max-w-md'}`}>
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-black text-lg text-gray-900">{activeCellDetail.date}</h3>
                    {modalDraft && (
                      <span className="text-xs font-bold text-gray-500">({modalDraft.dayName})</span>
                    )}
                    {!isStudent && modalDraft?.status === 'okudu' && modalDraft.extraLessons.length > 0 && (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-900 border border-emerald-300 text-[11px] font-black">
                        {1 + modalDraft.extraLessons.length} Ders
                      </span>
                    )}
                    {isStudent && liveLessons.length > 1 && (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-900 border border-emerald-300 text-[11px] font-black">
                        {liveLessons.length} Ders
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-gray-400 font-semibold">
                    {isStudent ? 'Günlük Ders Kayıt Detayı & HETS Durumu' : 'Günlük Ders Detayı & İlave Ders Yönetimi'}
                  </span>
                </div>
                <button
                  onClick={closeModal}
                  className="w-8 h-8 rounded-full bg-gray-100 text-gray-400 hover:text-gray-700 flex items-center justify-center font-bold cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {!isStudent && modalDraft ? (
                <div className="space-y-4 text-xs">
                  {/* Status Selector */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { val: 'okudu', label: 'Okudu (Ders)' },
                      { val: 'yuzune_okudu', label: 'Yüzüne Okudu' },
                      { val: 'kaldi', label: 'Kaldı' },
                      { val: 'pazar', label: 'Pazar' },
                      { val: 'tatil', label: 'Tatil' },
                      { val: 'izinli', label: 'İzinli' },
                      { val: 'hasta', label: 'Hasta' },
                      { val: 'gelmedi', label: 'Gelmedi' }
                    ].map(st => {
                      const isSelected = modalDraft.status === st.val;
                      const activeClass =
                        st.val === 'yuzune_okudu'
                          ? 'bg-sky-600 text-white shadow-xs'
                          : 'bg-amber-600 text-white shadow-xs';
                      const idleClass =
                        st.val === 'yuzune_okudu'
                          ? 'bg-sky-50/70 hover:bg-sky-100 text-sky-800 border border-sky-200'
                          : 'bg-gray-50 hover:bg-gray-100 text-gray-600 border border-gray-200';
                      return (
                        <button
                          key={st.val}
                          type="button"
                          onClick={() => {
                            const nextStatus = st.val as RahleDailyStatus;
                            setModalDraft(prev => prev ? {
                              ...prev,
                              status: nextStatus,
                              extraLessons: nextStatus !== 'okudu' ? [] : prev.extraLessons,
                              isModified: true
                            } : prev);
                          }}
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                            isSelected ? activeClass : idleClass
                          }`}
                        >
                          {st.label}
                        </button>
                      );
                    })}
                  </div>

                  {(modalDraft.status === 'okudu' || modalDraft.status === 'kaldi') ? (
                    <div className="space-y-3">
                      {/* 1. Ders (Primary) */}
                      <div className="rounded-2xl border border-gray-200 bg-gray-50/50 p-3.5 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-black text-gray-700">
                            {modalDraft.extraLessons.length > 0 ? '1. Ders (Ana Ders)' : 'Ders Bilgileri'}
                          </span>
                        </div>
                        {(() => {
                          const modalPriorRisky = getPriorRiskyCuzWarning(
                            profile,
                            modalDraft.cuzNo,
                            syncedStats.effectiveDonus,
                            activeCellDetail.date
                          );
                          if (!modalPriorRisky) return null;
                          return (
                            <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 flex items-start gap-2 text-[11px]">
                              <AlertTriangle size={14} className="text-rose-600 shrink-0 mt-0.5" />
                              <div>
                                <span className="font-black text-rose-900">{modalPriorRisky.headline}</span>
                                <span className="text-rose-800 font-semibold ml-1.5">
                                  ({modalPriorRisky.cuzNo}. Cüz • {modalPriorRisky.previousTurns.map(t => `${t}. Dönüş`).join(', ')}, {modalPriorRisky.totalPastMistakes} hata)
                                </span>
                              </div>
                            </div>
                          );
                        })()}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          <div>
                            <label className="block text-[10px] font-bold text-gray-500 mb-1">Cüz No</label>
                            <select
                              value={modalDraft.cuzNo}
                              onChange={(e) => setModalDraft(prev => prev ? { ...prev, cuzNo: parseInt(e.target.value), isModified: true } : prev)}
                              className="w-full px-2.5 py-1.5 rounded-xl border border-gray-200 font-black text-xs bg-white outline-none focus:border-amber-500"
                            >
                              {Array.from({ length: 30 }, (_, i) => i + 1).map(c => (
                                <option key={c} value={c}>{c}. Cüz</option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-gray-500 mb-1">Sayfa No</label>
                            <select
                              value={modalDraft.pageNo}
                              onChange={(e) => setModalDraft(prev => prev ? { ...prev, pageNo: parseInt(e.target.value), isModified: true } : prev)}
                              className="w-full px-2.5 py-1.5 rounded-xl border border-gray-200 font-black text-xs bg-white outline-none focus:border-amber-500"
                            >
                              {Array.from({ length: 20 }, (_, i) => i + 1).map(p => (
                                <option key={p} value={p}>{p}. Sayfa</option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-gray-500 mb-1">Sayfa Adedi</label>
                            <input
                              type="number"
                              min={1}
                              max={20}
                              value={modalDraft.pageCount}
                              onChange={(e) => setModalDraft(prev => prev ? { ...prev, pageCount: parseInt(e.target.value) || 1, isModified: true } : prev)}
                              className="w-full px-2.5 py-1.5 rounded-xl border border-gray-200 font-bold text-xs bg-white outline-none focus:border-amber-500"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-gray-500 mb-1">Hata / Galed</label>
                            <select
                              value={modalDraft.mistakeCount}
                              onChange={(e) => setModalDraft(prev => prev ? { ...prev, mistakeCount: parseInt(e.target.value), isModified: true } : prev)}
                              className="w-full px-2.5 py-1.5 rounded-xl border border-gray-200 font-bold text-xs bg-white outline-none focus:border-amber-500"
                            >
                              <option value={0}>0 (Hatasız)</option>
                              <option value={1}>1 Hata</option>
                              <option value={2}>2 Hata</option>
                              <option value={3}>3 Hata</option>
                              <option value={4}>4 Hata</option>
                              <option value={5}>5+ Hata</option>
                            </select>
                          </div>
                        </div>

                        <div>
                          <label className="block text-[10px] font-bold text-gray-500 mb-1">Ders Puanı</label>
                          <div className="grid grid-cols-4 gap-1.5">
                            {(['zayif', 'orta', 'iyi', 'pekiyi'] as RahleScoreLevel[]).map(lvl => {
                              const meta = getScoreLevelMeta(lvl);
                              const isSelected = modalDraft.scoreLevel === lvl;
                              return (
                                <button
                                  key={lvl}
                                  type="button"
                                  onClick={() => setModalDraft(prev => prev ? {
                                    ...prev,
                                    scoreLevel: lvl,
                                    score: getScoreFromLevel(lvl),
                                    isModified: true
                                  } : prev)}
                                  className={`py-1.5 px-1 rounded-xl border text-[11px] font-black transition-all cursor-pointer ${
                                    isSelected ? meta.activeClass : meta.idleClass
                                  }`}
                                >
                                  {meta.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <input
                            type="text"
                            placeholder="Hoca gözlem notu..."
                            value={modalDraft.teacherNote}
                            onChange={(e) => setModalDraft(prev => prev ? { ...prev, teacherNote: e.target.value, isModified: true } : prev)}
                            className="w-full px-3 py-1.5 rounded-xl border border-gray-200 font-medium text-xs bg-white outline-none focus:border-amber-500"
                          />
                          <input
                            type="text"
                            placeholder="Hatalar / Galedler..."
                            value={modalDraft.mistakeNotes}
                            onChange={(e) => setModalDraft(prev => prev ? { ...prev, mistakeNotes: e.target.value, isModified: true } : prev)}
                            className="w-full px-3 py-1.5 rounded-xl border border-gray-200 font-medium text-xs bg-white outline-none focus:border-amber-500"
                          />
                        </div>
                      </div>

                      {/* Extra Lessons in Modal */}
                      {modalDraft.status === 'okudu' && modalDraft.extraLessons.map((extra, exIdx) => (
                        <div key={extra.id} className="rounded-2xl border border-amber-200 bg-amber-50/40 p-3.5 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-black text-amber-900 bg-amber-100 border border-amber-200 px-2 py-0.5 rounded-lg">
                              {exIdx + 2}. Ders (İlave)
                            </span>
                            <button
                              type="button"
                              onClick={() => setModalDraft(prev => prev ? {
                                ...prev,
                                extraLessons: prev.extraLessons.filter(item => item.id !== extra.id),
                                isModified: true
                              } : prev)}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:text-rose-800 cursor-pointer"
                            >
                              <Trash2 size={12} /> Kaldır
                            </button>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                            <div>
                              <label className="block text-[10px] font-bold text-gray-500 mb-1">Cüz No</label>
                              <select
                                value={extra.cuzNo}
                                onChange={(e) => setModalDraft(prev => prev ? {
                                  ...prev,
                                  extraLessons: prev.extraLessons.map(item => item.id === extra.id ? { ...item, cuzNo: parseInt(e.target.value) } : item),
                                  isModified: true
                                } : prev)}
                                className="w-full px-2.5 py-1.5 rounded-xl border border-amber-200 font-black text-xs bg-white outline-none focus:border-amber-500"
                              >
                                {Array.from({ length: 30 }, (_, i) => i + 1).map(c => (
                                  <option key={c} value={c}>{c}. Cüz</option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold text-gray-500 mb-1">Sayfa No</label>
                              <select
                                value={extra.pageNo}
                                onChange={(e) => setModalDraft(prev => prev ? {
                                  ...prev,
                                  extraLessons: prev.extraLessons.map(item => item.id === extra.id ? { ...item, pageNo: parseInt(e.target.value) } : item),
                                  isModified: true
                                } : prev)}
                                className="w-full px-2.5 py-1.5 rounded-xl border border-amber-200 font-black text-xs bg-white outline-none focus:border-amber-500"
                              >
                                {Array.from({ length: 20 }, (_, i) => i + 1).map(p => (
                                  <option key={p} value={p}>{p}. Sayfa</option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold text-gray-500 mb-1">Sayfa Adedi</label>
                              <input
                                type="number"
                                min={1}
                                max={20}
                                value={extra.pageCount}
                                onChange={(e) => setModalDraft(prev => prev ? {
                                  ...prev,
                                  extraLessons: prev.extraLessons.map(item => item.id === extra.id ? { ...item, pageCount: parseInt(e.target.value) || 1 } : item),
                                  isModified: true
                                } : prev)}
                                className="w-full px-2.5 py-1.5 rounded-xl border border-amber-200 font-bold text-xs bg-white outline-none focus:border-amber-500"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold text-gray-500 mb-1">Hata / Galed</label>
                              <select
                                value={extra.mistakeCount}
                                onChange={(e) => setModalDraft(prev => prev ? {
                                  ...prev,
                                  extraLessons: prev.extraLessons.map(item => item.id === extra.id ? { ...item, mistakeCount: parseInt(e.target.value) } : item),
                                  isModified: true
                                } : prev)}
                                className="w-full px-2.5 py-1.5 rounded-xl border border-amber-200 font-bold text-xs bg-white outline-none focus:border-amber-500"
                              >
                                <option value={0}>0 (Hatasız)</option>
                                <option value={1}>1 Hata</option>
                                <option value={2}>2 Hata</option>
                                <option value={3}>3 Hata</option>
                                <option value={4}>4 Hata</option>
                                <option value={5}>5+ Hata</option>
                              </select>
                            </div>
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-gray-500 mb-1">Ders Puanı</label>
                            <div className="grid grid-cols-4 gap-1.5">
                              {(['zayif', 'orta', 'iyi', 'pekiyi'] as RahleScoreLevel[]).map(lvl => {
                                const meta = getScoreLevelMeta(lvl);
                                const isSelected = extra.scoreLevel === lvl;
                                return (
                                  <button
                                    key={lvl}
                                    type="button"
                                    onClick={() => setModalDraft(prev => prev ? {
                                      ...prev,
                                      extraLessons: prev.extraLessons.map(item => item.id === extra.id ? {
                                        ...item,
                                        scoreLevel: lvl,
                                        score: getScoreFromLevel(lvl)
                                      } : item),
                                      isModified: true
                                    } : prev)}
                                    className={`py-1.5 px-1 rounded-xl border text-[11px] font-black transition-all cursor-pointer ${
                                      isSelected ? meta.activeClass : meta.idleClass
                                    }`}
                                  >
                                    {meta.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <input
                              type="text"
                              placeholder="İlave ders gözlem notu..."
                              value={extra.teacherNote}
                              onChange={(e) => setModalDraft(prev => prev ? {
                                ...prev,
                                extraLessons: prev.extraLessons.map(item => item.id === extra.id ? { ...item, teacherNote: e.target.value } : item),
                                isModified: true
                              } : prev)}
                              className="w-full px-3 py-1.5 rounded-xl border border-amber-200 font-medium text-xs bg-white outline-none focus:border-amber-500"
                            />
                            <input
                              type="text"
                              placeholder="İlave ders hata/galed notu..."
                              value={extra.mistakeNotes}
                              onChange={(e) => setModalDraft(prev => prev ? {
                                ...prev,
                                extraLessons: prev.extraLessons.map(item => item.id === extra.id ? { ...item, mistakeNotes: e.target.value } : item),
                                isModified: true
                              } : prev)}
                              className="w-full px-3 py-1.5 rounded-xl border border-amber-200 font-medium text-xs bg-white outline-none focus:border-amber-500"
                            />
                          </div>
                        </div>
                      ))}

                      {modalDraft.status === 'okudu' && (
                        <button
                          type="button"
                          onClick={() => setModalDraft(prev => prev ? {
                            ...prev,
                            extraLessons: [...prev.extraLessons, createClonedExtraLesson(prev)],
                            isModified: true
                          } : prev)}
                          className="w-full py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-dashed border-amber-300 font-black text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Plus size={14} className="text-amber-700" />
                          <span>İlave Ders Ekle ({modalDraft.extraLessons.length + 2}. Ders)</span>
                        </button>
                      )}
                    </div>
                  ) : modalDraft.status === 'yuzune_okudu' ? (
                    <div className="p-3.5 rounded-2xl bg-sky-50/70 border border-sky-200 space-y-3">
                      <div className="text-sky-900 font-bold text-xs">
                        Yüzüne Okudu (YO) Detayları
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                          <label className="block text-[10px] font-bold text-sky-800 mb-1">Okunan Sayfa (Opsiyonel)</label>
                          <input
                            type="number"
                            min={0}
                            max={600}
                            placeholder="Örn: 60"
                            value={modalDraft.yuzunePageCount ?? ''}
                            onChange={(e) => {
                              const raw = e.target.value;
                              const parsed = raw === '' ? undefined : Math.max(0, parseInt(raw, 10) || 0);
                              setModalDraft(prev => prev ? { ...prev, yuzunePageCount: parsed, isModified: true } : prev);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-xl border border-sky-200 font-bold text-xs bg-white outline-none focus:border-sky-500"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[10px] font-bold text-sky-800 mb-1">Hoca Notu (Opsiyonel)</label>
                          <input
                            type="text"
                            placeholder="Yüzünden okuma notu..."
                            value={modalDraft.teacherNote}
                            onChange={(e) => setModalDraft(prev => prev ? { ...prev, teacherNote: e.target.value, isModified: true } : prev)}
                            className="w-full px-3 py-1.5 rounded-xl border border-sky-200 font-medium text-xs bg-white outline-none focus:border-sky-500"
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-200 text-gray-600 font-medium">
                      Bu gün için <strong>{getStatusBadge(modalDraft.status).label}</strong> durumu seçili. Ders veya ilave ders girmek için <strong>Okudu (Ders)</strong> seçebilirsiniz.
                    </div>
                  )}
                </div>
              ) : liveEntry ? (
                <div className="space-y-3 text-xs">
                  <div className="flex justify-between py-2 border-b border-gray-50">
                    <span className="text-gray-500 font-bold">Durum:</span>
                    <span className={`font-black px-2 py-0.5 rounded-lg border ${getStatusBadge(liveEntry.status).bg}`}>
                      {getStatusBadge(liveEntry.status).label}
                    </span>
                  </div>

                  {liveEntry.status === 'okudu' && liveLessons.length > 0 ? (
                    <div className="space-y-2.5">
                      {liveLessons.map((lesson, idx) => {
                        const lvl = getScoreLevelFromScore(lesson.score, lesson.scoreLevel);
                        const meta = getScoreLevelMeta(lvl);
                        return (
                          <div
                            key={lesson.id}
                            className={`rounded-2xl p-3 space-y-2 border ${
                              idx > 0 ? 'bg-amber-50/40 border-amber-200' : 'bg-gray-50/60 border-gray-200'
                            }`}
                          >
                            {liveLessons.length > 1 && (
                              <div className="text-[11px] font-black text-amber-900">
                                {idx === 0 ? '1. Ders (Ana Ders)' : `${idx + 1}. Ders (İlave)`}
                              </div>
                            )}
                            <div className="flex justify-between">
                              <span className="text-gray-500 font-bold">Okunan Cüz & Sayfa:</span>
                              <span className="font-black text-gray-900">{lesson.cuzNo}. Cüz ({lesson.pageNo}. Sayfa • {lesson.pageCount} syf)</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-gray-500 font-bold">Ders Puanı:</span>
                              <span className={`font-black ${meta.textClass}`}>{meta.label}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-gray-500 font-bold">Hata / Takılma:</span>
                              <span className="font-bold text-gray-900">{lesson.mistakeCount ?? 0} adet</span>
                            </div>
                            {lesson.mistakeNotes && (
                              <div className="p-2.5 rounded-xl bg-rose-50 text-rose-900 text-xs">
                                <strong>Hatalar / Galedler:</strong> {lesson.mistakeNotes}
                              </div>
                            )}
                            {lesson.teacherNote && (
                              <div className="p-2.5 rounded-xl bg-amber-50 text-amber-900 text-xs">
                                <strong>Hoca Notu:</strong> {lesson.teacherNote}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <>
                      {liveEntry.status === 'yuzune_okudu' && liveEntry.yuzunePageCount && (
                        <div className="flex justify-between py-2 border-b border-gray-50">
                          <span className="text-gray-500 font-bold">Yüzüne Okunan Sayfa:</span>
                          <span className="font-black text-sky-800">{liveEntry.yuzunePageCount} Sayfa</span>
                        </div>
                      )}
                      {liveEntry.cuzNo && (
                        <div className="flex justify-between py-2 border-b border-gray-50">
                          <span className="text-gray-500 font-bold">Okunan Cüz & Sayfa:</span>
                          <span className="font-black text-gray-900">{liveEntry.cuzNo}. Cüz ({liveEntry.pageNo}. Sayfa)</span>
                        </div>
                      )}
                      {(liveEntry.score !== undefined || liveEntry.scoreLevel) && (
                        <div className="flex justify-between py-2 border-b border-gray-50">
                          <span className="text-gray-500 font-bold">Ders Puanı:</span>
                          {(() => {
                            const lvl = getScoreLevelFromScore(liveEntry.score, liveEntry.scoreLevel);
                            const meta = getScoreLevelMeta(lvl);
                            return <span className={`font-black ${meta.textClass}`}>{meta.label}</span>;
                          })()}
                        </div>
                      )}
                      {liveEntry.mistakeCount !== undefined && (
                        <div className="flex justify-between py-2 border-b border-gray-50">
                          <span className="text-gray-500 font-bold">Hata / Takılma:</span>
                          <span className="font-bold text-gray-900">{liveEntry.mistakeCount} adet</span>
                        </div>
                      )}
                      {liveEntry.mistakeNotes && (
                        <div className="p-3 rounded-xl bg-rose-50 text-rose-900 text-xs">
                          <strong>Hatalar / Galedler:</strong> {liveEntry.mistakeNotes}
                        </div>
                      )}
                      {liveEntry.teacherNote && (
                        <div className="p-3 rounded-xl bg-amber-50 text-amber-900 text-xs">
                          <strong>Hoca Notu:</strong> {liveEntry.teacherNote}
                        </div>
                      )}
                    </>
                  )}
                </div>
              ) : (
                <div className="text-center py-6 text-gray-400 font-semibold text-xs">
                  Bu tarihe henüz ders veya devamsızlık kaydı girilmemiş.
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-gray-100">
                <div>
                  {!isStudent && liveEntry && (
                    <button
                      type="button"
                      onClick={() => {
                        const targetDate = activeCellDetail.date;
                        closeModal();
                        handleDeleteDay(targetDate);
                      }}
                      className="px-3 py-2 rounded-xl text-rose-600 hover:bg-rose-50 font-bold text-xs cursor-pointer transition-colors"
                    >
                      Günü Sil
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {!isStudent && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          const targetWeekIdx = monthWeeks.findIndex(w => w.dates.includes(activeCellDetail.date));
                          if (targetWeekIdx !== -1) {
                            setSelectedWeekIndex(targetWeekIdx);
                          }
                          setViewMode('weekly');
                          closeModal();
                        }}
                        className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-bold text-xs transition-colors cursor-pointer"
                      >
                        Haftalık Girişte Aç
                      </button>
                      <button
                        type="button"
                        disabled={isModalSaving}
                        onClick={handleSaveModalDraft}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white font-black text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                      >
                        {isModalSaving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                        <span>Kaydet</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={closeModal}
                    className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs cursor-pointer"
                  >
                    Kapat
                  </button>
                </div>
              </div>
            </div>
          </ModalBackdrop>
        );
      })()}

      {/* FIXED FLOATING SAVE BAR (Rendered via Portal so it remains permanently visible while scrolling, matching ARİF PortfolioPanel) */}
      {!isStudent && typeof document !== 'undefined' && createPortal(
        <div className="fixed bottom-5 right-5 left-5 sm:left-auto z-[90] bg-white/95 backdrop-blur-md shadow-2xl border border-amber-200 px-5 py-3.5 rounded-2xl flex items-center justify-between gap-6 sm:max-w-xl sm:w-full print:hidden">
          <div className="flex items-center gap-2 text-xs font-semibold">
            {autoSaveStatus === 'saved' && (
              <span className="text-emerald-600 flex items-center gap-1.5">
                <CheckCircle2 size={16} />
                <span>{lastSavedTime ? `Otomatik kaydedildi (${lastSavedTime})` : 'Tüm değişiklikler otomatik kaydedildi'}</span>
              </span>
            )}
            {autoSaveStatus === 'unsaved' && (
              <span className="text-amber-600 flex items-center gap-1.5">
                <RefreshCw size={16} className="animate-spin" />
                <span>Değişiklikler anlık kaydediliyor...</span>
              </span>
            )}
            {autoSaveStatus === 'saving' && (
              <span className="text-blue-600 flex items-center gap-1.5">
                <Loader2 size={16} className="animate-spin" />
                <span>Kaydediliyor...</span>
              </span>
            )}
            {autoSaveStatus === 'error' && (
              <span className="text-rose-600 flex items-center gap-1.5">
                <AlertCircle size={16} />
                <span>Kayıt hatası! Kaydet butonuna tıklayın.</span>
              </span>
            )}
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={isSaving}
              onClick={() => (viewMode === 'class_bulk' ? handleSaveClassBulk(true) : handleSaveAllWeek())}
              className="flex items-center gap-2 px-5 py-2.5 text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md shadow-emerald-600/20 transition-all disabled:bg-emerald-400 font-bold text-xs sm:text-sm cursor-pointer"
            >
              {isSaving ? <Loader2 size={17} className="animate-spin" /> : <Save size={17} />}
              <span>{viewMode === 'class_bulk' ? 'Sınıfı Kaydet' : 'Kaydet'}</span>
            </button>
          </div>
        </div>,
        document.body
      )}
      <ConfirmModal
        isOpen={Boolean(deleteDayTarget)}
        message={deleteDayTarget ? `${deleteDayTarget} tarihli günlük ders kaydını silmek istediğinize emin misiniz?` : ''}
        confirmText="Evet, Sil"
        onConfirm={() => {
          if (deleteDayTarget) {
            executeDeleteDay(deleteDayTarget);
          }
        }}
        onCancel={() => setDeleteDayTarget(null)}
      />
    </div>
  );
};
