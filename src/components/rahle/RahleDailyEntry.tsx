import React, { useMemo, useState } from 'react';
import { 
  Calendar, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  ChevronLeft, 
  ChevronRight, 
  Save, 
  AlertCircle, 
  AlertTriangle,
  Sparkles, 
  BookOpen, 
  Award, 
  ListFilter, 
  Users, 
  Trash2,
  Bookmark,
  ShieldAlert,
  Timer
} from 'lucide-react';
import { RahleStudentProfile, RahleDailyEntry, RahleDailyStatus } from '../../types/rahle';
import { calculateHafizlikStats, getStatusBadge } from '../../utils/rahleData';
import {
  evaluateHaslamaWarning,
  getActiveTurnDurationAnalysis,
  getPriorRiskyCuzWarning,
  getQualityMetaByPoint,
  getQualityPoint,
  getScoreFromQuality,
  getScoreLevelFromQuality,
  getWeekLessonCount,
  QUALITY_RATING_LIST,
  RahleQualityPoint
} from '../../utils/rahleAnalytics';
import { RahleDonusResultChart } from './RahleDonusResultChart';

interface RahleDailyEntryProps {
  profile: RahleStudentProfile;
  allProfiles: Record<string, RahleStudentProfile>;
  selectedClass: string | null;
  onSaveDailyEntry: (studentKey: string, entry: RahleDailyEntry) => void;
  onSaveBulkEntries: (entries: Record<string, RahleDailyEntry>) => void;
  onDeleteDailyEntry: (dateStr: string) => void;
  studentsInClass: string[];
}

export const RahleDailyEntryPanel: React.FC<RahleDailyEntryProps> = ({
  profile,
  allProfiles,
  selectedClass,
  onSaveDailyEntry,
  onSaveBulkEntries,
  onDeleteDailyEntry,
  studentsInClass = []
}) => {
  const [mode, setMode] = useState<'individual' | 'bulk'>('individual');
  const todayStr = new Date().toISOString().split('T')[0];
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);

  // Current entry for the selected date if exists
  const existingEntry = profile.dailyEntries?.[selectedDate];

  // Individual Form State
  const [status, setStatus] = useState<RahleDailyStatus>(existingEntry?.status || 'okudu');
  const [cuzNo, setCuzNo] = useState<number>(existingEntry?.cuzNo || 1);
  const [pageNo, setPageNo] = useState<number>(existingEntry?.pageNo || (20 - (profile.kacinciDonuste - 1)));
  const [pageCount, setPageCount] = useState<number>(existingEntry?.pageCount || profile.kacSayfaylaGidiyor || 1);
  const [yuzunePageCount, setYuzunePageCount] = useState<string>(existingEntry?.yuzunePageCount ? String(existingEntry.yuzunePageCount) : '');
  const [hamCuz, setHamCuz] = useState<number>(existingEntry?.hamCuz || cuzNo);
  const [hamPage, setHamPage] = useState<number>(existingEntry?.hamPage || pageNo);
  const [mistakeCount, setMistakeCount] = useState<number>(existingEntry?.mistakeCount || 0);
  const [mistakeNotes, setMistakeNotes] = useState<string>(existingEntry?.mistakeNotes || '');
  const [qualityPoint, setQualityPoint] = useState<RahleQualityPoint>(
    getQualityPoint(existingEntry?.score, existingEntry?.scoreLevel, existingEntry?.status) || 4
  );
  const [teacherNote, setTeacherNote] = useState<string>(existingEntry?.teacherNote || '');
  const [savedSuccess, setSavedSuccess] = useState(false);

  const syncedStats = useMemo(() => calculateHafizlikStats(profile), [profile]);
  const weeklyInfo = useMemo(() => getWeekLessonCount(profile, selectedDate), [profile, selectedDate]);
  const haslamaWarning = useMemo(() => evaluateHaslamaWarning(profile), [profile]);
  const activeDuration = useMemo(() => getActiveTurnDurationAnalysis(profile), [profile]);
  const priorRiskyWarning = useMemo(
    () => getPriorRiskyCuzWarning(profile, cuzNo, syncedStats.effectiveDonus, selectedDate),
    [profile, cuzNo, syncedStats.effectiveDonus, selectedDate]
  );

  // Sync state when date changes or existing entry changes
  React.useEffect(() => {
    const entry = profile.dailyEntries?.[selectedDate];
    if (entry) {
      setStatus(entry.status);
      setCuzNo(entry.cuzNo || 1);
      setPageNo(entry.pageNo || 20);
      setPageCount(entry.pageCount || 1);
      setYuzunePageCount(entry.yuzunePageCount ? String(entry.yuzunePageCount) : '');
      setHamCuz(entry.hamCuz || entry.cuzNo || 1);
      setHamPage(entry.hamPage || entry.pageNo || 20);
      setMistakeCount(entry.mistakeCount || 0);
      setMistakeNotes(entry.mistakeNotes || '');
      setQualityPoint(getQualityPoint(entry.score, entry.scoreLevel, entry.status) || 4);
      setTeacherNote(entry.teacherNote || '');
    } else {
      // Default to okudu or pazar
      const d = new Date(selectedDate);
      if (d.getDay() === 0) {
        setStatus('pazar');
      } else {
        setStatus('okudu');
      }
      setYuzunePageCount('');
      setTeacherNote('');
      setMistakeCount(0);
      setMistakeNotes('');
      setQualityPoint(4);
    }
  }, [selectedDate, profile]);

  // Bulk entry state for all students in class
  const [bulkList, setBulkList] = useState<Record<string, {
    status: RahleDailyStatus;
    cuzNo: number;
    pageNo: number;
    qualityPoint: RahleQualityPoint;
    mistakeCount: number;
    note: string;
  }>>({});

  // Initialize bulk list when entering bulk mode or changing date
  React.useEffect(() => {
    if (mode === 'bulk') {
      const initial: Record<string, {
        status: RahleDailyStatus;
        cuzNo: number;
        pageNo: number;
        qualityPoint: RahleQualityPoint;
        mistakeCount: number;
        note: string;
      }> = {};
      studentsInClass.forEach(stuName => {
        const sKey = `${selectedClass || 'Genel'}_${stuName}`;
        const sProf = allProfiles[sKey];
        const prev = sProf?.dailyEntries?.[selectedDate];
        const isSun = new Date(selectedDate).getDay() === 0;

        initial[stuName] = {
          status: prev?.status || (isSun ? 'pazar' : 'okudu'),
          cuzNo: prev?.cuzNo || 1,
          pageNo: prev?.pageNo || 20,
          qualityPoint: getQualityPoint(prev?.score, prev?.scoreLevel, prev?.status) || 4,
          mistakeCount: prev?.mistakeCount || 0,
          note: prev?.teacherNote || ''
        };
      });
      setBulkList(initial);
    }
  }, [mode, selectedDate, selectedClass, studentsInClass, allProfiles]);

  // Navigate date
  const changeDateByDays = (delta: number) => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() + delta);
    setSelectedDate(d.toISOString().split('T')[0]);
  };

  // Save Individual Entry
  const handleSaveIndividual = (e: React.FormEvent, proceedToNext: boolean = false) => {
    e.preventDefault();
    const studentKey = `${profile.className || 'Genel'}_${profile.studentName}`;
    const parsedYuzune = parseInt(yuzunePageCount, 10);
    const isLessonStatus = status === 'okudu' || status === 'kaldi';
    const newEntry: RahleDailyEntry = {
      id: `entry_${selectedDate}`,
      date: selectedDate,
      status,
      donusNo: syncedStats.effectiveDonus,
      cuzNo: isLessonStatus ? cuzNo : undefined,
      pageNo: isLessonStatus ? pageNo : undefined,
      pageCount: status === 'okudu' ? pageCount : undefined,
      yuzunePageCount: status === 'yuzune_okudu' && !Number.isNaN(parsedYuzune) && parsedYuzune > 0 ? parsedYuzune : undefined,
      hamCuz: status === 'okudu' ? hamCuz : undefined,
      hamPage: status === 'okudu' ? hamPage : undefined,
      mistakeCount: isLessonStatus ? mistakeCount : undefined,
      mistakeNotes: isLessonStatus && mistakeNotes.trim() ? mistakeNotes.trim() : undefined,
      score: isLessonStatus ? getScoreFromQuality(qualityPoint) : undefined,
      scoreLevel: isLessonStatus ? getScoreLevelFromQuality(qualityPoint) : undefined,
      teacherNote: teacherNote.trim() || undefined,
      extraLessons: status === 'okudu' ? existingEntry?.extraLessons : undefined,
      createdAt: new Date().toISOString()
    };

    onSaveDailyEntry(studentKey, newEntry);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);

    if (proceedToNext) {
      changeDateByDays(1);
    }
  };

  // Save Bulk Entries
  const handleSaveBulk = () => {
    const entriesToSave: Record<string, RahleDailyEntry> = {};
    Object.entries(bulkList).forEach(([stuName, data]) => {
      const sKey = `${selectedClass || 'Genel'}_${stuName}`;
      const sProf = allProfiles[sKey];
      const existing = sProf?.dailyEntries?.[selectedDate];
      const isLessonStatus = data.status === 'okudu' || data.status === 'kaldi';
      entriesToSave[sKey] = {
        id: `entry_${selectedDate}`,
        date: selectedDate,
        status: data.status,
        donusNo: sProf?.kacinciDonuste || 1,
        cuzNo: isLessonStatus ? data.cuzNo : undefined,
        pageNo: isLessonStatus ? data.pageNo : undefined,
        score: isLessonStatus ? getScoreFromQuality(data.qualityPoint) : undefined,
        scoreLevel: isLessonStatus ? getScoreLevelFromQuality(data.qualityPoint) : undefined,
        mistakeCount: data.mistakeCount,
        teacherNote: data.note || undefined,
        extraLessons: data.status === 'okudu' ? existing?.extraLessons : undefined,
        createdAt: new Date().toISOString()
      };
    });

    onSaveBulkEntries(entriesToSave);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  // Check 7-day backward limit
  const daysDiff = Math.round((new Date(todayStr).getTime() - new Date(selectedDate).getTime()) / (1000 * 60 * 60 * 24));
  const canDelete = daysDiff <= 7 && daysDiff >= 0 && !!existingEntry;

  return (
    <div className="space-y-6">
      {/* Top Controls: Mode Switcher & Date Navigation */}
      <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
        {/* Mode Toggle */}
        <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl w-full sm:w-auto">
          <button
            onClick={() => setMode('individual')}
            className={`flex-1 sm:flex-initial px-4 py-2 rounded-lg font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer ${
              mode === 'individual' 
                ? 'bg-amber-600 text-white shadow-xs' 
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Bookmark size={15} /> Bireysel Giriş ({profile.studentName})
          </button>
          <button
            onClick={() => setMode('bulk')}
            className={`flex-1 sm:flex-initial px-4 py-2 rounded-lg font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer ${
              mode === 'bulk' 
                ? 'bg-amber-600 text-white shadow-xs' 
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Users size={15} /> Toplu Sınıf Girişi ({selectedClass?.replace('_', '') || 'Sınıf'})
          </button>
        </div>

        {/* Date Navigator */}
        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <button
            onClick={() => changeDateByDays(-1)}
            className="w-9 h-9 rounded-xl border border-gray-200 text-gray-500 hover:text-gray-900 hover:bg-gray-50 flex items-center justify-center transition-colors cursor-pointer"
            title="Önceki Gün"
          >
            <ChevronLeft size={18} />
          </button>

          <div className="relative">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-gray-200 font-bold text-xs text-gray-800 outline-none focus:border-amber-500 cursor-pointer shadow-2xs"
            />
          </div>

          <button
            onClick={() => changeDateByDays(1)}
            className="w-9 h-9 rounded-xl border border-gray-200 text-gray-500 hover:text-gray-900 hover:bg-gray-50 flex items-center justify-center transition-colors cursor-pointer"
            title="Sonraki Gün"
          >
            <ChevronRight size={18} />
          </button>

          <button
            onClick={() => setSelectedDate(todayStr)}
            className="px-3 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs transition-colors cursor-pointer"
          >
            Bugün
          </button>
        </div>
      </div>

      {savedSuccess && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2.5 animate-in fade-in">
          <CheckCircle2 size={18} className="text-emerald-600" />
          <span>Ders kaydı başarıyla kaydedildi!</span>
        </div>
      )}

      {/* INDIVIDUAL ENTRY FORM */}
      {mode === 'individual' ? (
        <div className="space-y-6">
          {/* Early Warning Strip: Weekly Status, Turn Duration & Haslama Rule */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className={`rounded-2xl border p-4 flex items-center justify-between gap-3 ${weeklyInfo.status.softCardClass}`}>
              <div className="space-y-0.5">
                <div className="text-[10px] font-black uppercase tracking-wider text-gray-500">
                  Seçili Hafta Durumu ({weeklyInfo.weekLabel})
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`px-2.5 py-0.5 rounded-lg border text-xs font-black ${weeklyInfo.status.badgeClass}`}>
                    {weeklyInfo.status.label}
                  </span>
                  <span className="text-xs font-black text-gray-800 tabular-nums">
                    {weeklyInfo.lessonCount} Ders
                  </span>
                  <span className="text-[11px] font-semibold text-gray-500">
                    ({weeklyInfo.status.rangeText})
                  </span>
                </div>
              </div>
              <span className={`w-3 h-3 rounded-full shrink-0 ${weeklyInfo.status.dotClass}`} />
            </div>

            <div className={`rounded-2xl border p-4 flex items-start justify-between gap-3 ${activeDuration.rule.cardClass}`}>
              <div className="space-y-0.5">
                <div className="text-[10px] font-black uppercase tracking-wider text-gray-500 flex items-center gap-1">
                  <Timer size={12} />
                  <span>{activeDuration.donusNo}. Dönüş Hatim Süresi (İdeal 45 Gün)</span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-black text-gray-900 tabular-nums">
                    {activeDuration.days} Gün
                  </span>
                  <span className={`px-2 py-0.5 rounded-lg border text-[11px] font-black ${activeDuration.rule.badgeClass}`}>
                    {activeDuration.rule.badgeLabel}
                  </span>
                </div>
                <p className={`text-[11px] font-bold leading-snug ${activeDuration.rule.textClass}`}>
                  {activeDuration.rule.teacherRecommendation}
                </p>
              </div>
            </div>
          </div>

          {haslamaWarning.shouldHaslama && (
            <div className="rounded-2xl border-2 border-rose-300 bg-rose-50 p-4 flex items-start gap-3 animate-in fade-in">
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

          <div className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 shadow-xs space-y-6">
          <div className="border-b border-gray-100 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-black text-xl text-gray-900 flex items-center gap-2.5">
                <span>Günlük Ders Girişi</span>
                <span className="text-xs px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-bold">
                  {selectedDate}
                </span>
              </h2>
              <p className="text-xs text-gray-400 font-semibold mt-0.5">
                HETS Kılavuzu uyarınca günlük öğrenci ders ve mazeret girişi
              </p>
            </div>

            {existingEntry && (
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-gray-500">Kayıtlı Durum:</span>
                <span className={`text-xs font-black px-2.5 py-1 rounded-lg border ${getStatusBadge(existingEntry.status).bg}`}>
                  {getStatusBadge(existingEntry.status).label}
                  {existingEntry.cuzNo ? ` (${existingEntry.cuzNo}. Cüz)` : ''}
                </span>
                {canDelete && (
                  <button
                    onClick={() => onDeleteDailyEntry(selectedDate)}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer ml-2"
                    title="Bu günün kaydını sil (En fazla 7 gün geriye silinebilir)"
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            )}
          </div>

          <form onSubmit={(e) => handleSaveIndividual(e, false)} className="space-y-6">
            {/* 1. HETS Status Selector Buttons */}
            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-gray-600 mb-2.5">
                Ders / Devamsızlık Durumu *
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-9 gap-2.5">
                {[
                  { id: 'okudu', label: 'Cüz / Sayfa', short: 'Okudu', icon: CheckCircle2, color: 'hover:border-emerald-500 hover:text-emerald-700', active: 'bg-emerald-600 text-white shadow-emerald-600/30' },
                  { id: 'yuzune_okudu', label: 'Yüzüne Okudu', short: '(YO)', icon: BookOpen, color: 'border-sky-200 bg-sky-50/50 text-sky-800 hover:border-sky-500 hover:text-sky-900', active: 'bg-sky-600 text-white shadow-sky-600/30' },
                  { id: 'kaldi', label: 'Kaldı', short: '(K)', icon: XCircle, color: 'hover:border-rose-500 hover:text-rose-700', active: 'bg-rose-600 text-white shadow-rose-600/30' },
                  { id: 'tatil', label: 'Tatil', short: '(T)', icon: Calendar, color: 'hover:border-purple-500 hover:text-purple-700', active: 'bg-purple-600 text-white shadow-purple-600/30' },
                  { id: 'izinli', label: 'İzinli', short: '(İ)', icon: Clock, color: 'hover:border-amber-500 hover:text-amber-700', active: 'bg-amber-600 text-white shadow-amber-600/30' },
                  { id: 'hasta', label: 'Hasta', short: '(H)', icon: AlertCircle, color: 'hover:border-orange-500 hover:text-orange-700', active: 'bg-orange-600 text-white shadow-orange-600/30' },
                  { id: 'gelmedi', label: 'Gelmedi', short: '(G)', icon: Users, color: 'hover:border-gray-500 hover:text-gray-800', active: 'bg-gray-700 text-white shadow-gray-700/30' },
                  { id: 'pazar', label: 'Pazar', short: '(P)', icon: Calendar, color: 'hover:border-gray-400', active: 'bg-gray-500 text-white' },
                  { id: 'kayitsiz_sure', label: 'Kayıtsız Süre', short: '(KS)', icon: Bookmark, color: 'hover:border-slate-500', active: 'bg-slate-700 text-white' }
                ].map(item => {
                  const isSelected = status === item.id;
                  return (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => setStatus(item.id as any)}
                      className={`p-3 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1.5 shadow-2xs ${
                        isSelected 
                          ? `${item.active} border-transparent font-black shadow-md scale-102` 
                          : `border-gray-200 text-gray-700 bg-white font-bold ${item.color}`
                      }`}
                    >
                      <span className="text-xs leading-none">{item.label}</span>
                      <span className="text-[10px] opacity-75 font-black">{item.short}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {status === 'yuzune_okudu' && (
              <div className="bg-sky-50/70 border border-sky-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in fade-in">
                <div>
                  <div className="flex items-center gap-2 text-sky-900 font-black text-sm">
                    <BookOpen size={16} />
                    <span>Yüzüne Okuma Kaydı (YO)</span>
                  </div>
                  <p className="text-xs text-sky-700 font-medium mt-0.5">
                    İsteğe bağlı olarak bu gün yüzünden okunan sayfa sayısını belirtebilirsiniz.
                  </p>
                </div>
                <div className="w-full sm:w-52">
                  <label className="block text-[11px] font-bold text-sky-900 mb-1">
                    Okunan Sayfa (Opsiyonel)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="600"
                    placeholder="Örn: 60"
                    value={yuzunePageCount}
                    onChange={(e) => setYuzunePageCount(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-sky-200 bg-white font-bold text-xs text-gray-900 outline-none focus:border-sky-500"
                  />
                </div>
              </div>
            )}

            {/* 2. Lesson Details (Shown when 'okudu' or 'kaldi') */}
            {(status === 'okudu' || status === 'kaldi') && (
              <div className="bg-amber-50/40 border border-amber-200/80 rounded-2xl p-5 space-y-4 animate-in fade-in">
                <div className="flex items-center gap-2 text-amber-900 font-black text-sm">
                  <BookOpen size={16} />
                  <span>Ders Detayları (Ham &amp; Has)</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {/* Cüz No */}
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      Okunan Cüz No (1 - 30) *
                    </label>
                    <select
                      value={cuzNo}
                      onChange={(e) => {
                        const val = parseInt(e.target.value);
                        setCuzNo(val);
                        setHamCuz(val);
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white font-bold text-gray-800 outline-none focus:border-amber-500"
                    >
                      {Array.from({ length: 30 }, (_, i) => i + 1).map(c => (
                        <option key={c} value={c}>{c}. Cüz</option>
                      ))}
                    </select>
                  </div>

                  {/* Sayfa No */}
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      Sayfa No (1 - 20) *
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="20"
                      value={pageNo}
                      onChange={(e) => {
                        const val = parseInt(e.target.value);
                        setPageNo(val);
                        setHamPage(val);
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white font-bold text-gray-800 outline-none focus:border-amber-500"
                    />
                  </div>

                  {/* Kaç Sayfa Okundu */}
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      Okunan Sayfa Sayısı
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="20"
                      value={pageCount}
                      onChange={(e) => setPageCount(parseInt(e.target.value) || 1)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white font-bold text-gray-800 outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                {/* Riskli Cüz Prior-Turn Alert */}
                {priorRiskyWarning && (
                  <div className="rounded-2xl border-2 border-rose-300 bg-rose-50/90 p-4 flex items-start gap-3 animate-in fade-in">
                    <div className="w-8 h-8 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                      <AlertTriangle size={16} />
                    </div>
                    <div className="space-y-1 flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-black text-rose-900">
                          {priorRiskyWarning.headline}
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-rose-100 border border-rose-300 text-rose-800 text-[10px] font-black tabular-nums">
                          {priorRiskyWarning.cuzNo}. Cüz • Önceki: {priorRiskyWarning.previousTurns.map(t => `${t}. Dönüş`).join(', ')}
                        </span>
                        <span className={`px-2 py-0.5 rounded-lg border text-[10px] font-black ${getQualityMetaByPoint(priorRiskyWarning.worstPastQuality).badgeClass}`}>
                          {getQualityMetaByPoint(priorRiskyWarning.worstPastQuality).label}
                        </span>
                      </div>
                      <p className="text-[11px] font-semibold text-rose-800">
                        Önceki dönüşlerde bu cüzde toplam <strong className="tabular-nums">{priorRiskyWarning.totalPastMistakes}</strong> hata/takılma kaydı bulunuyor.
                        {priorRiskyWarning.latestNote ? ` Son not: "${priorRiskyWarning.latestNote}"` : ' Bu derste ekstra dikkat ve tekrar önerilir.'}
                      </p>
                    </div>
                  </div>
                )}

                {/* 1–4 Quality Evaluation & Mistakes */}
                <div className="space-y-4 pt-3 border-t border-amber-200/50">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <label className="block text-xs font-black text-gray-700">
                        1–4 Ders Kalite Değerlendirmesi (Tek Tık)
                      </label>
                      {qualityPoint <= 2 && (
                        <span className="text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-lg">
                          Riskli Cüz olarak işaretlenir
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {QUALITY_RATING_LIST.map((meta) => {
                        const isSelected = qualityPoint === meta.point;
                        return (
                          <button
                            key={meta.point}
                            type="button"
                            onClick={() => setQualityPoint(meta.point)}
                            className={`py-2.5 px-3 rounded-xl border font-black text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                              isSelected ? meta.activeButtonClass : meta.idleButtonClass
                            }`}
                          >
                            <span>{meta.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">
                        Takılma / Hata Sayısı
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min="0"
                          max="20"
                          value={mistakeCount}
                          onChange={(e) => setMistakeCount(parseInt(e.target.value) || 0)}
                          className="w-full px-3.5 py-2 rounded-xl border border-gray-200 bg-white font-bold text-gray-800 outline-none focus:border-amber-500 tabular-nums"
                        />
                        <span className="text-xs font-bold text-gray-500 whitespace-nowrap tabular-nums">
                          {mistakeCount === 0 ? 'Hatasız' : `${mistakeCount} Hata`}
                        </span>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">
                        Hata / Galed Notu (Opsiyonel)
                      </label>
                      <input
                        type="text"
                        placeholder="Örn: Sayfa sonunda tecvid/med takılması..."
                        value={mistakeNotes}
                        onChange={(e) => setMistakeNotes(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl border border-gray-200 bg-white font-semibold text-xs text-gray-800 outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 3. Teacher Note */}
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Öğretici Açıklaması / Değerlendirme Notu
              </label>
              <input
                type="text"
                placeholder="Örn: Mahreçler güzeldi, has tekrarına biraz daha özen gösterilmeli..."
                value={teacherNote}
                onChange={(e) => setTeacherNote(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 font-semibold text-gray-800 outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
              />
            </div>

            {/* Buttons */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
              <button
                type="submit"
                className="px-6 py-3 rounded-2xl bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 font-black text-xs transition-all shadow-xs cursor-pointer flex items-center gap-2"
              >
                <Save size={16} /> Bu Günü Kaydet
              </button>

              <button
                type="button"
                onClick={(e) => handleSaveIndividual(e, true)}
                className="px-6 py-3 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-black text-xs transition-all shadow-md shadow-amber-600/20 cursor-pointer flex items-center gap-2"
              >
                <CheckCircle2 size={16} /> Kaydet ve Sonraki Güne Geç →
              </button>
            </div>
          </form>
        </div>

        {/* Dönüş Sonuç Grafiği (1–4 Rating Distribution) */}
        <RahleDonusResultChart profile={profile} />
        </div>
      ) : (
        /* BULK CLASS ENTRY TABLE (Hafız Akademi formatı) */
        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-gray-100 pb-4 gap-2">
            <div>
              <h2 className="font-black text-xl text-gray-900 flex items-center gap-2">
                <span>Toplu Sınıf Ders Girişi</span>
                <span className="text-xs px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-bold">
                  {selectedClass?.replace('_', '')} • {selectedDate}
                </span>
              </h2>
              <p className="text-xs text-gray-400 font-semibold mt-0.5">
                Tüm hafızlık öğrencilerinin günlük derslerini tek ekranda hızlıca girin ve kaydedin.
              </p>
            </div>

            <button
              onClick={handleSaveBulk}
              className="px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-xs transition-colors shadow-md shadow-amber-600/20 flex items-center gap-2 cursor-pointer self-start sm:self-auto"
            >
              <Save size={16} /> Tüm Sınıfı Kaydet
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 text-gray-500 uppercase font-black text-[11px] border-b border-gray-200">
                <tr>
                  <th className="py-3 px-4">Öğrenci</th>
                  <th className="py-3 px-3">Durum</th>
                  <th className="py-3 px-3">Okunan Cüz</th>
                  <th className="py-3 px-3">Sayfa</th>
                  <th className="py-3 px-3">Kalite (1–4)</th>
                  <th className="py-3 px-3">Hata</th>
                  <th className="py-3 px-4">Hoca Notu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 font-semibold text-gray-800">
                {studentsInClass.map((stuName) => {
                  const sKey = `${selectedClass || 'Genel'}_${stuName}`;
                  const sProf = allProfiles[sKey];
                  const stuWeek = sProf ? getWeekLessonCount(sProf, selectedDate) : null;
                  const row = bulkList[stuName] || {
                    status: 'okudu',
                    cuzNo: 1,
                    pageNo: 20,
                    qualityPoint: 4 as RahleQualityPoint,
                    mistakeCount: 0,
                    note: ''
                  };
                  const stuRiskyCuz =
                    sProf && (row.status === 'okudu' || row.status === 'kaldi')
                      ? getPriorRiskyCuzWarning(sProf, row.cuzNo, sProf.kacinciDonuste || 1, selectedDate)
                      : null;

                  return (
                    <tr key={stuName} className="hover:bg-amber-50/30 transition-colors">
                      <td className="py-3 px-4 font-black text-gray-900 whitespace-nowrap">
                        <div>{stuName}</div>
                        {stuWeek && (
                          <span className={`inline-block mt-1 px-1.5 py-0.5 rounded-md border text-[10px] font-black tabular-nums ${stuWeek.status.badgeClass}`}>
                            {stuWeek.status.label} ({stuWeek.lessonCount})
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <select
                          value={row.status}
                          onChange={(e) => setBulkList({
                            ...bulkList,
                            [stuName]: { ...row, status: e.target.value as any }
                          })}
                          className="px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white font-bold text-xs"
                        >
                          <option value="okudu">Okudu (Ders)</option>
                          <option value="yuzune_okudu">Yüzüne Okudu (YO)</option>
                          <option value="kaldi">Kaldı (K)</option>
                          <option value="izinli">İzinli (İ)</option>
                          <option value="hasta">Hasta (H)</option>
                          <option value="gelmedi">Gelmedi (G)</option>
                          <option value="tatil">Tatil (T)</option>
                          <option value="pazar">Pazar (P)</option>
                        </select>
                      </td>
                      <td className="py-3 px-3">
                        <div className="space-y-1">
                          <select
                            disabled={row.status !== 'okudu' && row.status !== 'kaldi'}
                            value={row.cuzNo}
                            onChange={(e) => setBulkList({
                              ...bulkList,
                              [stuName]: { ...row, cuzNo: parseInt(e.target.value) || 1 }
                            })}
                            className="px-2 py-1.5 rounded-lg border border-gray-200 bg-white font-bold text-xs disabled:opacity-40"
                          >
                            {Array.from({ length: 30 }, (_, i) => i + 1).map(c => (
                              <option key={c} value={c}>{c}. Cüz</option>
                            ))}
                          </select>
                          {stuRiskyCuz && (
                            <div
                              title={`${stuRiskyCuz.headline} (${stuRiskyCuz.previousTurns.map(t => `${t}. Dönüş`).join(', ')})`}
                              className="text-[10px] font-black text-rose-700 bg-rose-50 border border-rose-200 rounded-md px-1.5 py-0.5 flex items-center gap-1 whitespace-nowrap"
                            >
                              <AlertTriangle size={10} className="shrink-0" />
                              <span>Önceki dönüşte riskli</span>
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <input
                          type="number"
                          min="1"
                          max="20"
                          disabled={row.status !== 'okudu' && row.status !== 'kaldi'}
                          value={row.pageNo}
                          onChange={(e) => setBulkList({
                            ...bulkList,
                            [stuName]: { ...row, pageNo: parseInt(e.target.value) || 20 }
                          })}
                          className="w-16 px-2 py-1.5 rounded-lg border border-gray-200 font-bold text-xs disabled:opacity-40 tabular-nums"
                        />
                      </td>
                      <td className="py-3 px-3">
                        <div className={`inline-flex items-center gap-1 ${row.status !== 'okudu' && row.status !== 'kaldi' ? 'opacity-40 pointer-events-none' : ''}`}>
                          {QUALITY_RATING_LIST.map((meta) => {
                            const isSel = row.qualityPoint === meta.point;
                            return (
                              <button
                                key={meta.point}
                                type="button"
                                title={meta.label}
                                onClick={() => setBulkList({
                                  ...bulkList,
                                  [stuName]: { ...row, qualityPoint: meta.point }
                                })}
                                className={`w-7 h-7 rounded-lg border text-[11px] font-black transition-all cursor-pointer tabular-nums ${
                                  isSel ? meta.activeButtonClass : meta.idleButtonClass
                                }`}
                              >
                                {meta.point}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <input
                          type="number"
                          min="0"
                          max="20"
                          value={row.mistakeCount}
                          onChange={(e) => setBulkList({
                            ...bulkList,
                            [stuName]: { ...row, mistakeCount: parseInt(e.target.value) || 0 }
                          })}
                          className="w-14 px-2 py-1.5 rounded-lg border border-gray-200 font-bold text-xs text-center"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="text"
                          placeholder="Kısa not..."
                          value={row.note}
                          onChange={(e) => setBulkList({
                            ...bulkList,
                            [stuName]: { ...row, note: e.target.value }
                          })}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-gray-200 font-medium text-xs"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end pt-4 border-t border-gray-100">
            <button
              onClick={handleSaveBulk}
              className="px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-xs transition-colors shadow-md shadow-amber-600/20 flex items-center gap-2 cursor-pointer"
            >
              <Save size={16} /> Tüm Sınıfı Kaydet
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
