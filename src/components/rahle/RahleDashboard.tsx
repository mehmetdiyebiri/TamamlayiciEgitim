import React, { useState, useEffect, useMemo } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { WeeklyRiskIcon } from '../ui/StatusIndicators';
import { 
  Award, 
  Calendar, 
  BookOpen, 
  CheckCircle2, 
  TrendingUp, 
  Clock, 
  Edit3, 
  Printer, 
  Sparkles, 
  Bookmark, 
  Target, 
  Layers,
  FileText,
  ScrollText,
  Trophy,
  ChevronRight,
  Languages,
  AlertTriangle,
  ShieldAlert,
  Timer,
  Crown,
  Moon,
  Star
} from 'lucide-react';
import { db } from '../../lib/firebase';
import { RahleStudentProfile, SureDuaBoardData, SureDuaStudentRecord } from '../../types/rahle';
import { DiniQuizStudentRecord, HadisStudentRecord } from '../../types/rahleExtras';
import {
  analyzeRiskyCuzMap,
  evaluateHaslamaWarning,
  getActiveTurnDurationAnalysis,
  getQualityMetaByPoint,
  getWeekLessonCount
} from '../../utils/rahleAnalytics';
import {
  evaluateStudentMonthlyLeague,
  getLeaguesWithThresholds,
  getStudentMotivationProfile,
  MOTIVATION_TIERS,
  RahleLeagueId
} from '../../utils/rahleMotivation';
import { RahleCourseConfig } from '../../utils/rahleCourseConfigService';
import { RahleTabId } from './RahleThreeColumnChrome';
import { RahleDonusResultChart } from './RahleDonusResultChart';
import { ArabicStudentProgressRecord } from '../../types/rahleArabic';
import { subscribeSingleStudentArabicProgress } from '../../utils/rahleArabicService';
import {
  calculateHadisStats,
  getRahleDiniQuizCollectionName,
  getRahleExtraStudentDocId,
  subscribeSingleStudentHadisRecord
} from '../../utils/rahleExtrasService';
import {
  calculateHafizlikStats,
  calculateYuzundenHatimStats,
  isStudentInYuzundenStage,
  PAGES_PER_HATIM
} from '../../utils/rahleData';
import {
  STANDARD_SURE_DUA_ITEMS,
  OPTIONAL_SURE_DUA_ITEMS,
  DUHA_NEBE_SURE_ID_SET,
  createInitialSureDuaStudents,
  findMatchingSureDuaStudent,
  calculateSureDuaStudentStats
} from '../../utils/sureDuaData';
import { ModalBackdrop } from '../ui/Modals';
import { PrintButton } from '../ui/ActionExportButton';
import { InfoTooltip } from '../ui/InfoTooltip';

interface RahleDashboardProps {
  profile: RahleStudentProfile;
  onUpdateProfile: (updated: Partial<RahleStudentProfile>) => void;
  classes: Record<string, string[]>;
  activeSchoolId?: string;
  isStudent?: boolean;
  courseConfig?: RahleCourseConfig;
  motivationTitleOverrides?: Record<string, string>;
  onOpenTab?: (tab: RahleTabId) => void;
  showMonthlyLeagues?: boolean;
}

export const RahleDashboard: React.FC<RahleDashboardProps> = ({
  profile,
  onUpdateProfile,
  activeSchoolId = 'default',
  isStudent = false,
  courseConfig,
  motivationTitleOverrides,
  onOpenTab,
  showMonthlyLeagues = true
}) => {
  const stats = calculateHafizlikStats(profile);
  const isYuzundenStudent = isStudent && isStudentInYuzundenStage(profile, stats);
  const hatimStats = useMemo(
    () => calculateYuzundenHatimStats(profile.yuzundenDailyReadings, profile.yuzundenPriorHatims),
    [profile.yuzundenDailyReadings, profile.yuzundenPriorHatims]
  );
  const weeklyInfo = useMemo(
    () => getWeekLessonCount(profile, undefined, courseConfig?.riskParams),
    [profile, courseConfig?.riskParams]
  );
  const haslamaWarning = useMemo(
    () => evaluateHaslamaWarning(profile, courseConfig?.riskParams),
    [profile, courseConfig?.riskParams]
  );
  const activeDuration = useMemo(
    () => getActiveTurnDurationAnalysis(profile, courseConfig?.riskParams),
    [profile, courseConfig?.riskParams]
  );
  const riskyCuzData = useMemo(() => analyzeRiskyCuzMap(profile), [profile]);
  const motivation = useMemo(
    () => getStudentMotivationProfile(profile, motivationTitleOverrides as any),
    [profile, motivationTitleOverrides]
  );
  const leagueDefs = useMemo(
    () => getLeaguesWithThresholds(courseConfig?.leagueThresholds),
    [courseConfig?.leagueThresholds]
  );
  const monthlyLeague = useMemo(
    () => evaluateStudentMonthlyLeague(profile, undefined, undefined, courseConfig?.leagueThresholds),
    [profile, courseConfig?.leagueThresholds]
  );
  const activeTheme = motivation.tier;

  const schoolKey = activeSchoolId || 'default';
  const [sureDuaStudents, setSureDuaStudents] = useState<SureDuaStudentRecord[]>(() => {
    try {
      const cached = localStorage.getItem(`rahle_sure_dua_${schoolKey}`);
      if (cached) {
        const parsed = JSON.parse(cached) as SureDuaBoardData;
        if (Array.isArray(parsed?.students) && parsed.students.length > 0) {
          return parsed.students;
        }
      }
    } catch {
      // ignore cache errors
    }
    return createInitialSureDuaStudents();
  });

  useEffect(() => {
    const docRef = doc(db, 'rahle_sure_dua', schoolKey);
    const unsub = onSnapshot(
      docRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as SureDuaBoardData;
          if (Array.isArray(data?.students)) {
            setSureDuaStudents(data.students);
          }
        }
      },
      (err) => {
        console.error('RahleDashboard Sure & Dua dinleme hatası:', err);
      }
    );
    return () => unsub();
  }, [schoolKey]);

  const studentEzberOverview = useMemo(() => {
    const matched = findMatchingSureDuaStudent(sureDuaStudents, profile.studentName);
    if (!matched) {
      return {
        stats: null,
        completedLabels: [] as string[],
        duhaNebeCompleted: 0
      };
    }
    const items = matched.items || {};
    const completedLabels = [
      ...STANDARD_SURE_DUA_ITEMS.filter((i) => Boolean(items[i.id]?.completed)).map((i) => i.label),
      ...OPTIONAL_SURE_DUA_ITEMS.filter((i) => Boolean(items[i.id]?.completed)).map((i) => i.label)
    ];
    const duhaNebeCompleted = Array.from(DUHA_NEBE_SURE_ID_SET).filter((id) => Boolean(items[id]?.completed)).length;
    return {
      stats: calculateSureDuaStudentStats(matched),
      completedLabels,
      duhaNebeCompleted
    };
  }, [sureDuaStudents, profile.studentName]);

  // Hadis Köşesi (60 Hadis), Dini Genel Kültür Yarışması & Arapça Çalışma summary for this student
  const [hadisRecord, setHadisRecord] = useState<HadisStudentRecord | null>(null);
  const [quizRecord, setQuizRecord] = useState<DiniQuizStudentRecord | null>(null);
  const [arabicRecord, setArabicRecord] = useState<ArabicStudentProgressRecord | null>(null);

  useEffect(() => {
    if (!profile.studentName) return;
    const unsubHadis = subscribeSingleStudentHadisRecord(
      schoolKey,
      profile.studentName,
      profile.className || 'Hafızlık Havuzu',
      undefined,
      (rec) => setHadisRecord(rec)
    );

    const quizDocId = getRahleExtraStudentDocId(profile.studentName);
    const unsubQuiz = onSnapshot(
      doc(db, getRahleDiniQuizCollectionName(schoolKey), quizDocId),
      (snap) => {
        if (snap.exists()) {
          setQuizRecord(snap.data() as DiniQuizStudentRecord);
        } else {
          setQuizRecord(null);
        }
      },
      (err) => {
        console.warn('RahleDashboard Dini Quiz dinleme hatası:', err);
      }
    );

    const unsubArabic = subscribeSingleStudentArabicProgress(
      schoolKey,
      profile.studentName,
      profile.className || 'Hafızlık Havuzu',
      undefined,
      (rec) => setArabicRecord(rec)
    );

    return () => {
      unsubHadis();
      unsubQuiz();
      unsubArabic();
    };
  }, [schoolKey, profile.studentName, profile.className]);

  const hadisStats = useMemo(() => calculateHadisStats(hadisRecord, 60), [hadisRecord]);
  const quizAccuracy = useMemo(() => {
    if (!quizRecord || !quizRecord.totalQuestions) return 0;
    return Math.min(100, Math.round((quizRecord.totalCorrect / quizRecord.totalQuestions) * 100));
  }, [quizRecord]);

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [showKarneModal, setShowKarneModal] = useState(false);

  // Edit form state (always synchronized with current student profile & derived stats)
  const [editForm, setEditForm] = useState({
    hafizlikBaslamaTarihi: stats.effectiveHafizlikStartDate || '',
    kacSayfaylaGidiyor: stats.effectivePagesPerTurn || 1,
    kacinciDonuste: stats.effectiveDonus || 1,
    donusBaslamaTarihi: stats.effectiveDonusStartDate || '',
    hamSayisi: stats.totalHam,
    hasSayisi: stats.totalHas,
    advisorTeacher: profile.advisorTeacher || '',
    targetCompletionDate: profile.targetCompletionDate || '',
    notes: profile.notes || ''
  });

  useEffect(() => {
    setEditForm({
      hafizlikBaslamaTarihi: stats.effectiveHafizlikStartDate || '',
      kacSayfaylaGidiyor: stats.effectivePagesPerTurn || 1,
      kacinciDonuste: stats.effectiveDonus || 1,
      donusBaslamaTarihi: stats.effectiveDonusStartDate || '',
      hamSayisi: stats.totalHam,
      hasSayisi: stats.totalHas,
      advisorTeacher: profile.advisorTeacher || '',
      targetCompletionDate: profile.targetCompletionDate || '',
      notes: profile.notes || ''
    });
  }, [
    isEditModalOpen,
    profile.studentName,
    profile.advisorTeacher,
    profile.targetCompletionDate,
    profile.notes,
    stats.effectiveHafizlikStartDate,
    stats.effectivePagesPerTurn,
    stats.effectiveDonus,
    stats.effectiveDonusStartDate,
    stats.totalHam,
    stats.totalHas
  ]);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile(editForm);
    setIsEditModalOpen(false);
  };

  // Circular progress calculations for SVG Donut chart
  const radius = 70;
  const circumference = 2 * Math.PI * radius;
  const okunanDash = (stats.percentage / 100) * circumference;

  const renderLeagueIcon = (leagueId: RahleLeagueId, size = 16) => {
    if (leagueId === 'bedir') return <Crown size={size} />;
    if (leagueId === 'yildiz') return <Star size={size} />;
    return <Moon size={size} />;
  };

  // Shared 5-card summary grid (used as the sole content for Yüzünden/Hazırlık students, and at bottom for Hafızlık/Staff)
  const fiveSummaryCardsSection = (
    <>
      {/* 1 & 2: Yüzünden Okuma & Hatim Özeti + Tamamlanan Sure & Dua Ezberleri */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Yüzünden Okuma & Hatim Durumu */}
        <div className="bg-white rounded-3xl border border-gray-200/80 p-5 sm:p-6 shadow-xs flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3 gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 border border-sky-200/70 flex items-center justify-center shrink-0">
                  <BookOpen size={18} />
                </div>
                <div>
                  <h3 className="font-black text-base text-gray-900">Yüzünden Okuma &amp; Hatim Özeti</h3>
                  <p className="text-[11px] text-gray-500 font-medium">Her 30 cüzde (600 sayfa) 1 hatim otomatik tamamlanır</p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-xl bg-sky-50 border border-sky-200 text-sky-800 text-xs font-black tabular-nums shrink-0">
                {hatimStats.readingDaysCount > 0 ? `${hatimStats.readingDaysCount} Gün` : `${stats.totalYuzuneOkudu} Gün YO`}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="bg-emerald-50/60 border border-emerald-200/80 rounded-xl p-3">
                <span className="text-[10px] font-bold text-emerald-700 uppercase block">Tamamlanan</span>
                <span className="text-xl font-black text-emerald-950 tabular-nums">{hatimStats.completedHatims} Hatim</span>
              </div>
              <div className="bg-amber-50/60 border border-amber-200/80 rounded-xl p-3">
                <span className="text-[10px] font-bold text-amber-800 uppercase block">Aktif Hatim</span>
                <span className="text-xl font-black text-amber-950 tabular-nums">{hatimStats.currentHatimNumber}. Hatim</span>
                <span className="text-[10px] text-amber-800 font-semibold block">{hatimStats.currentCuzNumber}. Cüz (%{hatimStats.currentHatimPct})</span>
              </div>
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-3">
                <span className="text-[10px] font-bold text-gray-500 uppercase block">Toplam Sayfa</span>
                <span className="text-xl font-black text-gray-900 tabular-nums">{hatimStats.totalPagesRead}</span>
                <span className="text-[10px] text-gray-500 font-semibold block">{hatimStats.totalCuzDecimal} Cüz</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-gray-600 tabular-nums">
                <span>{hatimStats.currentHatimNumber}. Hatim İlerlemesi</span>
                <span>{hatimStats.pagesInCurrentHatim} / {PAGES_PER_HATIM} Sayfa</span>
              </div>
              <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-amber-600 h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, hatimStats.currentHatimPct)}%` }}
                />
              </div>
            </div>
          </div>

          {onOpenTab && (
            <button
              type="button"
              onClick={() => onOpenTab('prep')}
              className="w-full py-2.5 px-4 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>{isStudent ? 'Yüzünden Hazırlık & Sayfa Takibine Git' : 'Yüzünden Hazırlık Ekranını Aç'}</span>
              <ChevronRight size={14} />
            </button>
          )}
        </div>

        {/* 2. Tamamlanan Sure & Dua Ezberleri */}
        <div className="bg-white rounded-3xl border border-gray-200/80 p-5 sm:p-6 shadow-xs flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3 gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200/70 flex items-center justify-center shrink-0">
                  <Award size={18} />
                </div>
                <div>
                  <h3 className="font-black text-base text-gray-900">Tamamlanan Sure &amp; Dua Ezberleri</h3>
                  <p className="text-[11px] text-gray-500 font-medium">Standart dualar, Duha–Nebe sureleri ve uzun sureler</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-black tabular-nums">
                  {studentEzberOverview.stats?.standardCompleted ?? 0}/{STANDARD_SURE_DUA_ITEMS.length}
                </span>
                <span className="px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-black tabular-nums">
                  Duha–Nebe: {studentEzberOverview.duhaNebeCompleted}/15
                </span>
              </div>
            </div>

            {studentEzberOverview.completedLabels.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
                {studentEzberOverview.completedLabels.map((lbl) => (
                  <span
                    key={lbl}
                    className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold"
                  >
                    {lbl}
                  </span>
                ))}
              </div>
            ) : (
              <div className="py-5 px-4 rounded-xl bg-gray-50 border border-dashed border-gray-200 text-center text-xs text-gray-500 font-medium">
                Henüz tamamlanmış Sure &amp; Dua ezber kaydı bulunmuyor.
              </div>
            )}
          </div>

          {onOpenTab && (
            <button
              type="button"
              onClick={() => onOpenTab('suredua')}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>{isStudent ? 'Sure & Dua Ezberlerine Git' : 'Sure & Dua Panosunu Aç'}</span>
              <ChevronRight size={14} />
            </button>
          )}
        </div>
      </div>

      {/* 3, 4 & 5: Hadis Köşesi (60 Hadis), Dini Genel Kültür Yarışması & Arapça Kelime Özeti */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-200/80 shadow-xs flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center shrink-0">
                <ScrollText size={20} />
              </div>
              <div>
                <h3 className="font-black text-base text-gray-900">Hadis Köşesi (60 Hadis)</h3>
                <p className="text-xs text-gray-500 font-medium">
                  Okuma, ezber ve pekiştirme ilerlemesi
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-black tabular-nums">
              %{hadisStats.readPercent}
            </span>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-bold tabular-nums">
              <span className="text-gray-600">
                Okunan: <strong className="text-amber-800">{hadisStats.readCount}/60</strong>
              </span>
              <span className="text-emerald-700">
                Ezberlenen: <strong>{hadisStats.memorizedCount}/60</strong>
              </span>
            </div>
            <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden flex">
              <div
                className="h-full bg-emerald-600 transition-all"
                style={{ width: `${hadisStats.memorizedPercent}%` }}
              />
              <div
                className="h-full bg-amber-500 transition-all"
                style={{ width: `${Math.max(0, hadisStats.readPercent - hadisStats.memorizedPercent)}%` }}
              />
            </div>
          </div>

          {onOpenTab && (
            <button
              type="button"
              onClick={() => onOpenTab('hadis')}
              className="w-full py-2.5 px-4 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>{isStudent ? 'Hadis Köşesine Git' : 'Hadis Takip Özetini Aç'}</span>
              <ChevronRight size={14} />
            </button>
          )}
        </div>

        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-200/80 shadow-xs flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center shrink-0">
                <Trophy size={20} />
              </div>
              <div>
                <h3 className="font-black text-base text-gray-900">Dini Genel Kültür Yarışması</h3>
                <p className="text-xs text-gray-500 font-medium">
                  Siyer, İlmihal, Kur&apos;an Bilgisi ve İslam Tarihi
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-black tabular-nums">
              {quizRecord?.bestScore || 0} Puan
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2.5 rounded-xl bg-gray-50 border border-gray-100">
              <div className="text-sm font-black text-amber-800 tabular-nums">{quizRecord?.bestScore || 0}</div>
              <div className="text-[10px] font-bold text-gray-500">En Yüksek</div>
            </div>
            <div className="p-2.5 rounded-xl bg-gray-50 border border-gray-100">
              <div className="text-sm font-black text-gray-900 tabular-nums">{quizRecord?.totalGames || 0}</div>
              <div className="text-[10px] font-bold text-gray-500">Yarışma</div>
            </div>
            <div className="p-2.5 rounded-xl bg-gray-50 border border-gray-100">
              <div className="text-sm font-black text-emerald-700 tabular-nums">%{quizAccuracy}</div>
              <div className="text-[10px] font-bold text-gray-500">Doğruluk</div>
            </div>
          </div>

          {onOpenTab && (
            <button
              type="button"
              onClick={() => onOpenTab('diniquiz')}
              className="w-full py-2.5 px-4 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>{isStudent ? 'Yarışmaya Başla' : 'Yarışma Skorlarını İncele'}</span>
              <ChevronRight size={14} />
            </button>
          )}
        </div>

        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-200/80 shadow-xs flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center shrink-0">
                <Languages size={20} />
              </div>
              <div>
                <h3 className="font-black text-base text-gray-900">Arapça Kelime &amp; Cümleler</h3>
                <p className="text-xs text-gray-500 font-medium">
                  5 etkileşimli çalışma modu ve Rahle AI
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-black tabular-nums">
              %{arabicRecord?.bestSuccessPercent || 0}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2.5 rounded-xl bg-gray-50 border border-gray-100">
              <div className="text-sm font-black text-amber-800 tabular-nums">{arabicRecord?.totalSessions || 0}</div>
              <div className="text-[10px] font-bold text-gray-500">Oturum</div>
            </div>
            <div className="p-2.5 rounded-xl bg-gray-50 border border-gray-100">
              <div className="text-sm font-black text-emerald-700 tabular-nums">
                %{arabicRecord?.bestSuccessPercent || 0}
              </div>
              <div className="text-[10px] font-bold text-gray-500">En İyi</div>
            </div>
            <div className="p-2.5 rounded-xl bg-gray-50 border border-gray-100">
              <div className="text-sm font-black text-gray-900 tabular-nums">
                {(arabicRecord?.personalPacks || []).length}
              </div>
              <div className="text-[10px] font-bold text-gray-500">AI Paket</div>
            </div>
          </div>

          {onOpenTab && (
            <button
              type="button"
              onClick={() => onOpenTab('arapca')}
              className="w-full py-2.5 px-4 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>{isStudent ? 'Arapça Çalışmaya Başla' : 'Arapça Çalışmalarını Yönet'}</span>
              <ChevronRight size={14} />
            </button>
          )}
        </div>
      </div>
    </>
  );

  // Simplified Genel Durum & Karne screen for Yüzünden / Hazırlık (non-hafız) students
  if (isYuzundenStudent) {
    return (
      <div className="space-y-6">
        {/* Clean Yüzünden / Hazırlık Header */}
        <div className="rounded-3xl border border-amber-200/80 bg-white shadow-xs overflow-hidden">
          <div className="h-1.5 w-full bg-gradient-to-r from-amber-500 via-emerald-500 to-sky-500" />
          <div className="p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold tracking-wide border bg-amber-50 text-amber-900 border-amber-200">
                  {courseConfig?.courseLogoDataUrl ? (
                    <img
                      src={courseConfig.courseLogoDataUrl}
                      alt={courseConfig.courseName}
                      className="w-4 h-4 rounded-xs object-contain"
                    />
                  ) : (
                    <Bookmark size={14} className="text-amber-700" />
                  )}
                  <span>{courseConfig?.courseName || 'Rahle Kur’an & Eğitim'}</span>
                </div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-50 text-emerald-800 border border-emerald-200">
                  <Sparkles size={13} />
                  <span>Yüzünden / Hazırlık Aşaması</span>
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
                {profile.studentName}
              </h1>
              <p className="text-xs sm:text-sm text-gray-500 font-medium">
                {profile.className ? `${profile.className.replace('_', '')} • ` : ''}
                {profile.advisorTeacher ? `Danışman: ${profile.advisorTeacher} • ` : ''}
                Yüzünden okuma, sure-dua ezberleri ve günlük çalışmalarının özeti
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {onOpenTab && (
                <button
                  type="button"
                  onClick={() => onOpenTab('monthly')}
                  className="px-4 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 font-bold text-xs flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Calendar size={15} />
                  <span>Aylık Ders Takibim</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowKarneModal(true)}
                className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs flex items-center gap-2 transition-colors shadow-xs cursor-pointer"
              >
                <Printer size={15} />
                <span>Gelişim Karnem</span>
              </button>
            </div>
          </div>
        </div>

        {/* Strictly the 5 requested summary cards */}
        {fiveSummaryCardsSection}

        {/* Yüzünden / Hazırlık Gelişim Karnesi Modal */}
        {showKarneModal && (
          <ModalBackdrop onClose={() => setShowKarneModal(false)} className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
            <div className="bg-white rounded-3xl max-w-3xl w-full p-8 shadow-2xl border border-gray-100 max-h-[90vh] overflow-y-auto space-y-6">
              <div className="flex items-center justify-between border-b border-gray-200 pb-4 print:hidden">
                <div className="flex items-center gap-2 text-amber-800">
                  <FileText size={20} />
                  <h3 className="font-black text-lg">Yüzünden &amp; Kur&apos;an Eğitimi Gelişim Karnesi</h3>
                </div>
                <div className="flex items-center gap-2">
                  <PrintButton
                    onClick={() => window.print()}
                    className="px-4 py-2 bg-amber-600 text-white font-black text-xs rounded-xl hover:bg-amber-700 transition-colors shadow-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKarneModal(false)}
                    aria-label="Gelişim karnesi penceresini kapat"
                    className="w-8 h-8 rounded-full bg-gray-100 text-gray-500 hover:text-gray-900 flex items-center justify-center font-bold cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              </div>

              <div className="border-4 border-double border-amber-900/30 p-8 rounded-2xl bg-amber-50/20 space-y-6 text-gray-900">
                <div className="text-center space-y-1.5 border-b-2 border-amber-900/20 pb-4">
                  {courseConfig?.courseLogoDataUrl && (
                    <img
                      src={courseConfig.courseLogoDataUrl}
                      alt={courseConfig.courseName}
                      className="w-14 h-14 mx-auto object-contain rounded-xl bg-white p-1 border border-amber-200 mb-1"
                    />
                  )}
                  <div className="text-xs font-black tracking-widest text-amber-800 uppercase">
                    {courseConfig?.courseName || 'RAHLE KUR’AN VE DEĞERLER EĞİTİMİ'}
                  </div>
                  <h2 className="text-2xl font-black text-gray-900">
                    YÜZÜNDEN OKUMA VE GELİŞİM KARNESİ
                  </h2>
                  <div className="text-xs font-bold text-gray-500">
                    Yüzünden / Hazırlık Aşaması Öğrenci Özet Belgesi
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 text-xs font-semibold">
                  <div><strong>Öğrenci:</strong> {profile.studentName}</div>
                  <div><strong>Sınıfı:</strong> {profile.className || '-'}</div>
                  <div><strong>Tamamlanan Hatim:</strong> {hatimStats.completedHatims} Hatim</div>
                  <div><strong>Aktif Hatim:</strong> {hatimStats.currentHatimNumber}. Hatim (%{hatimStats.currentHatimPct})</div>
                  <div><strong>Toplam Yüzünden Sayfa:</strong> {hatimStats.totalPagesRead} Sayfa ({hatimStats.totalCuzDecimal} Cüz)</div>
                  <div><strong>Sure &amp; Dua Ezberleri:</strong> {studentEzberOverview.completedLabels.length} Adet (Duha–Nebe: {studentEzberOverview.duhaNebeCompleted}/15)</div>
                  <div><strong>Hadis Köşesi (60 Hadis):</strong> {hadisStats.readCount} Okunan / {hadisStats.memorizedCount} Ezber</div>
                  <div><strong>Dini Genel Kültür:</strong> En Yüksek {quizRecord?.bestScore || 0} Puan (%{quizAccuracy})</div>
                  <div><strong>Arapça Çalışma:</strong> {arabicRecord?.totalSessions || 0} Oturum (En İyi %{arabicRecord?.bestSuccessPercent || 0})</div>
                  <div><strong>Danışman Öğretici:</strong> {profile.advisorTeacher || '-'}</div>
                </div>

                <div className="border-t border-b border-amber-900/20 py-4 space-y-2">
                  <div className="text-xs font-black uppercase text-amber-900">Öğretici Kanaat ve Değerlendirme:</div>
                  <p className="text-xs leading-relaxed text-gray-700 italic">
                    &ldquo;{profile.notes || 'Öğrencinin yüzünden okuma gayreti, sure-dua ezber disiplini ve derslere düzenli katılımı takdir edilmektedir.'}&rdquo;
                  </p>
                </div>

                <div className="flex justify-between items-end pt-6 text-xs text-center">
                  <div>
                    <div className="font-bold text-gray-800">{profile.advisorTeacher || 'Kur’an Öğreticisi'}</div>
                    <div className="text-gray-400 mt-1">Sınıf / Grup Danışmanı</div>
                    <div className="text-[10px] text-gray-300 mt-6">(İmza / Mühür)</div>
                  </div>
                  <div>
                    <div className="font-bold text-gray-800">Kurum Yöneticisi</div>
                    <div className="text-gray-400 mt-1">Eğitim Birimi Sorumlusu</div>
                    <div className="text-[10px] text-gray-300 mt-6">(İmza / Mühür)</div>
                  </div>
                </div>
              </div>
            </div>
          </ModalBackdrop>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Banner & Quick Actions (Automatically themed for Student Motivation Title) */}
      <div
        className={`rounded-3xl border shadow-xs overflow-hidden transition-colors duration-300 ${
          isStudent
            ? `${activeTheme.bannerBgClass} ${activeTheme.bannerBorderClass}`
            : 'bg-white border-gray-200'
        }`}
      >
        {isStudent && <div className={`h-1.5 w-full ${activeTheme.stripeClass}`} />}
        <div className="p-6 sm:p-8 space-y-5">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <div
                  className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold tracking-wide border ${
                    isStudent
                      ? activeTheme.softPillClass
                      : 'bg-amber-50 text-amber-900 border-amber-200'
                  }`}
                >
                  {courseConfig?.courseLogoDataUrl ? (
                    <img
                      src={courseConfig.courseLogoDataUrl}
                      alt={courseConfig.courseName}
                      className="w-4 h-4 rounded-xs object-contain"
                    />
                  ) : (
                    <Bookmark size={14} className={isStudent ? activeTheme.textAccentClass : 'text-amber-700'} />
                  )}
                  <span>{courseConfig?.courseName ? `${courseConfig.courseName} • HETS` : 'HETS • HAFIZLIK EZBER TAKİP SİSTEMİ'}</span>
                </div>

                {/* Motivation Title Badge */}
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-black tracking-wide ${activeTheme.badgeClass}`}
                >
                  <Sparkles size={13} />
                  <span>{activeTheme.title}</span>
                  <span className="opacity-85 font-bold tabular-nums">({activeTheme.cuzRangeLabel})</span>
                </span>

                {/* Teacher quick League Chip */}
                {!isStudent && (
                  <button
                    type="button"
                    onClick={() => onOpenTab?.('ligler')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-black transition-all cursor-pointer hover:opacity-90 ${monthlyLeague.league.badgeClass}`}
                    title="Aylık Ligler ekranını aç"
                  >
                    {renderLeagueIcon(monthlyLeague.league.id, 13)}
                    <span>{monthlyLeague.league.name}</span>
                    <span className="opacity-80 tabular-nums">({monthlyLeague.monthlyPoints}p)</span>
                  </button>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-black tracking-tight flex flex-wrap items-center gap-3 text-gray-900">
                <span>{profile.studentName}</span>
                <span
                  className={`text-xs font-bold px-3 py-1 rounded-xl border ${
                    isStudent
                      ? activeTheme.softPillClass
                      : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}
                >
                  {profile.className.replace('_', '')}
                </span>
              </h1>
              <p className="text-gray-600 text-sm font-medium max-w-2xl">
                {stats.effectiveDonus}. Dönüşte • Her cüzden {stats.effectivePagesPerTurn} sayfa ile devam ediyor.
                Başlama: <span className="font-bold text-gray-900">{stats.effectiveHafizlikStartDate || '-'}</span>
                {isStudent && (
                  <span className={`block mt-1 text-xs font-bold ${activeTheme.textAccentClass}`}>
                    {activeTheme.tagline}
                  </span>
                )}
              </p>
            </div>

            <div className="flex items-center gap-3 self-end md:self-center shrink-0">
              <button
                onClick={() => setShowKarneModal(true)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white hover:bg-gray-50 border border-gray-200 text-gray-700 font-bold text-xs transition-all cursor-pointer shadow-2xs"
              >
                <Printer size={16} /> Hafızlık Karnesi
              </button>
              {!isStudent && (
                <button
                  onClick={() => setIsEditModalOpen(true)}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-black text-xs transition-all cursor-pointer shadow-xs"
                >
                  <Edit3 size={16} /> Durum Güncelle
                </button>
              )}
            </div>
          </div>

          {/* Student 6-Stage Motivation Title Track */}
          {isStudent && (
            <div className="pt-4 border-t border-gray-200/70 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="font-black text-gray-800 flex items-center gap-2 tabular-nums">
                  <span>Ünvan Yolculuğun:</span>
                  <span className={activeTheme.textAccentClass}>
                    {motivation.completedCuz} / 30 Cüz Tamamlandı
                  </span>
                </div>
                <div className="text-[11px] font-bold text-gray-600 tabular-nums">
                  {motivation.nextTier ? (
                    <>
                      Sonraki Ünvan: <strong className="text-gray-900">{motivation.nextTier.title}</strong> ({motivation.nextTier.cuzRangeLabel}) —{' '}
                      <strong className={activeTheme.textAccentClass}>{motivation.remainingPagesToNext} sayfa</strong> kaldı
                    </>
                  ) : (
                    <strong className={activeTheme.textAccentClass}>En üst seviye olan Zirve ünvanındasın!</strong>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                {MOTIVATION_TIERS.map((tierItem, idx) => {
                  const isCurrent = idx === motivation.tierIndex;
                  const isPassed = idx < motivation.tierIndex;
                  return (
                    <div
                      key={tierItem.id}
                      className={`rounded-xl border px-3 py-2 text-xs transition-all ${
                        isCurrent
                          ? `${tierItem.badgeClass} ring-2 ${tierItem.ringClass}`
                          : isPassed
                          ? `${tierItem.softPillClass}`
                          : 'bg-white/80 border-gray-200 text-gray-400'
                      }`}
                    >
                      <div className="font-black flex items-center justify-between gap-1">
                        <span>{tierItem.title}</span>
                        {isPassed && <CheckCircle2 size={12} />}
                        {isCurrent && <Sparkles size={12} />}
                      </div>
                      <div className={`text-[10px] font-bold tabular-nums mt-0.5 ${isCurrent ? 'text-white/90' : ''}`}>
                        {tierItem.cuzRangeLabel}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Student Monthly League Card (Hilal • Yıldız • Bedir) */}
      {isStudent && showMonthlyLeagues && (
        <div className="bg-white rounded-3xl border border-gray-200 shadow-xs p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${monthlyLeague.league.badgeClass}`}>
                {renderLeagueIcon(monthlyLeague.league.id, 20)}
              </div>
              <div>
                <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                  {monthlyLeague.monthLabel} • Aylık Lig Durumun
                </div>
                <div className="flex items-center gap-2 flex-wrap mt-0.5">
                  <h2 className="text-lg font-black text-gray-900">{monthlyLeague.league.name}</h2>
                  <span className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-black tabular-nums ${monthlyLeague.league.badgeClass}`}>
                    {monthlyLeague.monthlyPoints} Puan
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs font-bold tabular-nums">
              <span className="px-3 py-1.5 rounded-xl bg-gray-50 border border-gray-200 text-gray-800">
                Bu Ay: <strong>{monthlyLeague.lessonsCount} Ders</strong>
              </span>
              <span className="px-3 py-1.5 rounded-xl bg-gray-50 border border-gray-200 text-gray-800">
                Kalite: <strong>{monthlyLeague.avgQuality > 0 ? `${monthlyLeague.avgQuality.toFixed(1)}/4` : '-'}</strong>
              </span>
            </div>
          </div>

          {/* 3-League Track (Hilal -> Yıldız -> Bedir) */}
          <div className="grid grid-cols-3 gap-2.5">
            {(['hilal', 'yildiz', 'bedir'] as RahleLeagueId[]).map((lId) => {
              const lMeta = leagueDefs[lId];
              const isCurrent = monthlyLeague.league.id === lId;
              return (
                <div
                  key={lId}
                  className={`rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-2 ${
                    isCurrent
                      ? `${lMeta.softSurfaceClass} ring-2 ring-amber-500/20`
                      : 'bg-gray-50/70 border-gray-200 text-gray-400'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={isCurrent ? lMeta.accentTextClass : 'text-gray-400'}>
                      {renderLeagueIcon(lId, 15)}
                    </span>
                    <span className={`text-xs font-black truncate ${isCurrent ? 'text-gray-900' : 'text-gray-500'}`}>
                      {lMeta.name}
                    </span>
                  </div>
                  <span className="text-[10px] font-bold tabular-nums hidden sm:inline text-gray-500">
                    {lMeta.maxPointsLabel}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Progress toward Next League */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold text-gray-700 tabular-nums">
              <span>
                {monthlyLeague.nextLeague
                  ? `${monthlyLeague.nextLeague.name} Hedefine İlerleme`
                  : 'Zirve Liginde (Bedir Ligi)'}
              </span>
              <span className={monthlyLeague.league.accentTextClass}>
                {monthlyLeague.nextLeague
                  ? `${monthlyLeague.monthlyPoints} / ${monthlyLeague.nextLeague.minPoints} Puan (%${monthlyLeague.progressToNextPct})`
                  : `${monthlyLeague.monthlyPoints} Puan`}
              </span>
            </div>
            <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
              <div
                style={{ width: `${Math.max(4, monthlyLeague.progressToNextPct)}%` }}
                className={`h-full rounded-full transition-all duration-500 ${monthlyLeague.league.progressBarClass}`}
              />
            </div>
            <p className={`text-xs font-semibold pt-1 ${monthlyLeague.league.accentTextClass}`}>
              {monthlyLeague.studentGuidance}
            </p>
          </div>
        </div>
      )}

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {/* Card 1: Dönüş & Sayfa */}
        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-gray-400">
            <span className="text-xs font-bold uppercase tracking-wider">Hafızlık Dönüşü</span>
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${isStudent ? activeTheme.iconBgClass : 'bg-amber-50 text-amber-600'}`}>
              <Layers size={18} />
            </div>
          </div>
          <div className="text-3xl font-black text-gray-900">
            {stats.effectiveDonus}<span className="text-lg font-bold text-gray-400">. Dönüş</span>
          </div>
          <p className="text-xs font-semibold text-gray-500">
            Her gün <strong className={isStudent ? activeTheme.textAccentClass : 'text-amber-700'}>{stats.effectivePagesPerTurn} sayfa</strong> usulü • {stats.currentTurnLessons}/30 cüz
          </p>
        </div>

        {/* Card 2: Toplam İlerleme */}
        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-gray-400">
            <span className="text-xs font-bold uppercase tracking-wider">Ezber İlerlemesi</span>
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${isStudent ? activeTheme.iconBgClass : 'bg-emerald-50 text-emerald-600'}`}>
              <TrendingUp size={18} />
            </div>
          </div>
          <div className="text-3xl font-black text-gray-900">
            %{stats.percentage}
          </div>
          <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
            <div 
              className={`${isStudent ? activeTheme.progressBarClass : 'bg-emerald-500'} h-full rounded-full transition-all duration-500`} 
              style={{ width: `${stats.percentage}%` }}
            />
          </div>
          <p className="text-xs font-semibold text-gray-500">
            <strong>{stats.totalMemorizedPages}</strong> / 600 sayfa okundu
          </p>
        </div>

        {/* Card 3: Ham & Has Sayıları */}
        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-gray-400">
            <span className="text-xs font-bold uppercase tracking-wider">Ham & Has Durumu</span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <BookOpen size={18} />
            </div>
          </div>
          <div className="text-2xl font-black text-gray-900 flex items-center gap-3">
            <span className="text-blue-600 font-extrabold">{stats.totalHam} Ham</span>
            <span className="text-gray-300">•</span>
            <span className="text-emerald-600 font-extrabold">{stats.totalHas} Has</span>
          </div>
          <p className="text-xs font-semibold text-gray-500">
            Kalan: <strong className="text-rose-600">{stats.remainingPages} sayfa</strong>
          </p>
        </div>

        {/* Card 4: Ders İstikrarı */}
        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-gray-400">
            <span className="text-xs font-bold uppercase tracking-wider">Ders İstikrarı</span>
            <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <CheckCircle2 size={18} />
            </div>
          </div>
          <div className="text-3xl font-black text-gray-900 tabular-nums">
            {stats.totalLessonsGiven} <span className="text-sm font-bold text-gray-400">Ders</span>
          </div>
          <p className="text-xs font-semibold text-gray-500">
            {stats.totalYuzuneOkudu > 0 && (
              <span className="text-sky-700 font-bold">{stats.totalYuzuneOkudu} Yüzüne • </span>
            )}
            {stats.totalKaldi > 0 ? `${stats.totalKaldi} Kaldı` : 'Hiç takılmadı'} • {stats.totalAbsent} Mazeret
          </p>
        </div>
      </div>

      {/* Akademik Erken Uyarı, Haftalık Durum, Dönüş Süresi (45 Gün) & Dönüş Sonuç Grafiği */}
      <div className="space-y-4">
        {!isStudent && haslamaWarning.shouldHaslama && (
          <div className="rounded-2xl border-2 border-rose-300 bg-rose-50 p-4 sm:p-5 flex items-start gap-3.5 shadow-2xs">
            <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
              <ShieldAlert size={20} />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-black uppercase tracking-wider text-rose-700">
                  Haslama Uyarısı (3 Dönüş Kuralı)
                </span>
                <span className="px-2.5 py-0.5 rounded-lg bg-rose-600 text-white text-xs font-black">
                  {haslamaWarning.message}
                </span>
              </div>
              <p className="text-xs sm:text-sm font-semibold text-rose-900">
                {haslamaWarning.detailText}
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          {/* Left Card: Haftalık Durum (+ Riskli Cüzler for Teacher) */}
          <div className="bg-white rounded-2xl border border-gray-200 p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wider">
                  {isStudent ? 'Haftalık Başarı Durumun' : 'Haftalık Öğrenci Durumu'}
                </span>
                <h3 className="text-base font-black text-gray-900 mt-0.5">
                  Bu Hafta ({weeklyInfo.weekLabel})
                </h3>
              </div>
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border text-xs font-black shrink-0 ${weeklyInfo.status.badgeClass}`}>
                <WeeklyRiskIcon level={weeklyInfo.status.level} size={13} studentFriendly={isStudent} />
                <span>{isStudent ? weeklyInfo.status.studentLabel : weeklyInfo.status.label}</span>
              </span>
            </div>

            <div className={`rounded-2xl border p-4 flex items-center justify-between gap-4 ${weeklyInfo.status.softCardClass}`}>
              <div>
                <div className="text-2xl font-black text-gray-900 tabular-nums">
                  {weeklyInfo.lessonCount} <span className="text-xs font-bold text-gray-500">Ders Verildi</span>
                </div>
                <p className={`text-xs font-semibold mt-1 leading-relaxed ${weeklyInfo.status.textClass}`}>
                  {isStudent
                    ? weeklyInfo.status.studentMessage
                    : `Ölçüt: ≤ 2 Yüksek Risk (Kırmızı) • 3–4 Orta Risk (Sarı) • 5–6 İyi (Yeşil) • > 6 Çok İyi (Turkuaz)`}
                </p>
              </div>
              <div className="text-right shrink-0">
                <span className="text-[10px] font-bold uppercase text-gray-500 block">Bant</span>
                <span className={`text-xs font-black tabular-nums ${weeklyInfo.status.textClass}`}>
                  {weeklyInfo.status.rangeText}
                </span>
              </div>
            </div>

            {!isStudent && (
              <div className="pt-2 border-t border-gray-100 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-black text-gray-800 flex items-center gap-1.5">
                    <AlertTriangle size={14} className={riskyCuzData.summaryList.length > 0 ? 'text-rose-600' : 'text-emerald-600'} />
                    <span>Riskli Cüz Takibi (1: Zayıf – 2: Orta)</span>
                  </span>
                  <span className="text-[11px] font-bold text-gray-500 tabular-nums">
                    {riskyCuzData.summaryList.length} Cüz
                  </span>
                </div>
                {riskyCuzData.summaryList.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {riskyCuzData.summaryList.map((item) => {
                      const qMeta = getQualityMetaByPoint(item.worstQuality);
                      return (
                        <span
                          key={item.cuzNo}
                          title={`${item.cuzNo}. Cüz • Son: ${item.latestDonusNo}. Dönüş (${item.latestDate}) • Toplam ${item.totalMistakes} hata${item.latestNote ? ` • Not: ${item.latestNote}` : ''}`}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-black tabular-nums ${qMeta.badgeClass}`}
                        >
                          <span>{item.cuzNo}. Cüz</span>
                          <span className="opacity-75">({qMeta.label})</span>
                        </span>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs font-semibold text-emerald-700 bg-emerald-50/70 border border-emerald-200 rounded-xl px-3 py-2">
                    Şu ana kadar riskli (1–2 puan) işaretlenmiş cüz bulunmuyor.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Right Card: Dönüş Hatim Süresi (İdeal 45 Gün) */}
          <div className="bg-white rounded-2xl border border-gray-200 p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wider flex items-center gap-1.5">
                  <Timer size={13} />
                  <span>{isStudent ? 'Dönüş Süresi İlerlemen' : 'Dönüş Hatim Süresi Kuralı'}</span>
                </span>
                <h3 className="text-base font-black text-gray-900 mt-0.5 tabular-nums">
                  {activeDuration.donusNo}. Dönüş • {activeDuration.days} Gün
                </h3>
              </div>
              <span className={`px-3 py-1 rounded-xl border text-xs font-black shrink-0 ${activeDuration.rule.badgeClass}`}>
                {isStudent ? activeDuration.rule.studentBadgeLabel : activeDuration.rule.badgeLabel}
              </span>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-gray-600 tabular-nums">
                <span>İdeal Hedef: 45 Gün</span>
                <span>
                  {activeDuration.days <= 45
                    ? `${activeDuration.remainingTo45} gün ideal pay kaldı`
                    : `+${activeDuration.days - 45} gün aşıldı`}
                </span>
              </div>
              <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                <div
                  style={{ width: `${Math.min(100, Math.round((activeDuration.days / 60) * 100))}%` }}
                  className={`h-full rounded-full transition-all duration-500 ${activeDuration.rule.barClass}`}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] font-bold text-gray-400 tabular-nums">
                <span>0 Gün</span>
                <span className="text-emerald-700">45 Gün (İdeal)</span>
                <span className={isStudent ? 'text-amber-700' : 'text-rose-600'}>
                  {isStudent ? '60+ Gün (Destek Planı)' : '60+ Gün (Riskli)'}
                </span>
              </div>
            </div>

            <div className={`rounded-2xl border p-4 space-y-1.5 ${activeDuration.rule.cardClass}`}>
              <div className={`text-xs font-black ${activeDuration.rule.textClass}`}>
                {isStudent ? activeDuration.rule.studentTitle : `Önerilen Akademik Aksiyon (${activeDuration.pagesPerTurn} Ham)`}
              </div>
              <p className={`text-xs font-semibold leading-relaxed ${activeDuration.rule.textClass}`}>
                {isStudent ? activeDuration.rule.studentMessage : activeDuration.rule.teacherRecommendation}
              </p>
              {!isStudent && activeDuration.rule.isOneHamCritical && (
                <div className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-black">
                  <ShieldAlert size={13} />
                  <span>1 Ham + Kırmızı Uyarı: Hafızlık durumu gözden geçirilmeli</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Dönüş / Hatim Sonuç Grafiği (1–4 Değerlendirme Dağılımı) */}
        <RahleDonusResultChart profile={profile} isStudent={isStudent} />
      </div>

      {/* Main Grid: HETS Durum Bilgileri + Genel Durum Grafiği */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: HETS Hafızlık Durum Bilgileri Tablosu */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-200 p-6 shadow-xs space-y-5">
          <div className="flex items-center justify-between border-b border-gray-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-black">
                📋
              </div>
              <h3 className="font-black text-lg text-gray-900 flex items-center gap-2">
                <span>Hafızlık Durum Bilgileri (HETS)</span>
                <InfoTooltip text="Öğrencinin hafızlığa başlama tarihi, dönüş sayısı, günlük sayfa usulü ile ham ve has durumlarını Diyanet HETS standartlarında izleyin." />
              </h3>
            </div>
            {!isStudent && (
              <button
                onClick={() => setIsEditModalOpen(true)}
                className="text-xs font-bold text-amber-700 hover:text-amber-800 bg-amber-50 hover:bg-amber-100 px-3 py-1.5 rounded-xl transition-colors cursor-pointer"
              >
                Güncelle
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 space-y-1">
              <span className="text-xs font-bold text-gray-400 block uppercase">Öğrenci Adı Soyadı</span>
              <span className="font-black text-gray-900 text-base">{profile.studentName}</span>
            </div>

            <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 space-y-1">
              <span className="text-xs font-bold text-gray-400 block uppercase">Sınıfı / Şubesi</span>
              <span className="font-black text-gray-900 text-base">{profile.className.replace('_', '')}</span>
            </div>

            <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 space-y-1">
              <span className="text-xs font-bold text-gray-400 block uppercase">Hafızlığa Başlama Tarihi (1. Cüz 1. Sayfa)</span>
              <span className="font-bold text-gray-800">{stats.effectiveHafizlikStartDate || '-'}</span>
            </div>

            <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 space-y-1">
              <span className="text-xs font-bold text-gray-400 block uppercase">Hafızlığı Bitirme Tarihi</span>
              <span className="font-bold text-gray-800">
                {profile.hafizlikBitirmeTarihi || (stats.percentage >= 100 ? 'Tamamlandı' : 'Eğitim Devam Ediyor')}
              </span>
            </div>

            <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 space-y-1">
              <span className="text-xs font-bold text-gray-400 block uppercase">Ham / Çiğ Sayısı</span>
              <div className="flex items-baseline gap-2">
                <span className="font-bold text-blue-700">{stats.totalHam} Sayfa</span>
                <span className="text-[11px] font-semibold text-gray-400">({stats.currentTurnLessons}/30 Cüz)</span>
              </div>
            </div>

            <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 space-y-1">
              <span className="text-xs font-bold text-gray-400 block uppercase">Has / Pişmiş Sayısı</span>
              <div className="flex items-baseline gap-2">
                <span className="font-bold text-emerald-700">{stats.totalHas} Sayfa</span>
                <span className="text-[11px] font-semibold text-gray-400">({stats.completedTurns} Tamamlanan Dönüş)</span>
              </div>
            </div>

            <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 space-y-1">
              <span className="text-xs font-bold text-gray-400 block uppercase">Kaçıncı Hatimde / Dönüşte</span>
              <span className="font-bold text-amber-700">{stats.effectiveDonus}. Dönüş</span>
            </div>

            <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 space-y-1">
              <span className="text-xs font-bold text-gray-400 block uppercase">Kaç Sayfayla Gidiyor</span>
              <span className="font-bold text-gray-900">{stats.effectivePagesPerTurn} Sayfa</span>
            </div>

            <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 space-y-1">
              <span className="text-xs font-bold text-gray-400 block uppercase">Mevcut Dönüş Başlama Tarihi</span>
              <span className="font-bold text-gray-800">{stats.effectiveDonusStartDate || '-'}</span>
            </div>

            <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 space-y-1">
              <span className="text-xs font-bold text-gray-400 block uppercase">Danışman Öğretici</span>
              <span className="font-bold text-gray-800">{profile.advisorTeacher || 'Atanmadı'}</span>
            </div>
          </div>

          {profile.notes && (
            <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200/60 text-xs text-amber-900 font-medium">
              <strong className="block font-black text-amber-950 mb-0.5">Öğretici Notu:</strong>
              {profile.notes}
            </div>
          )}
        </div>

        {/* Right Col: HETS Hafızlık Genel Durum Grafiği (Circular Chart as in HETS page 5) */}
        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs flex flex-col items-center justify-between space-y-6">
          <div className="w-full text-center border-b border-gray-100 pb-3">
            <h3 className="font-black text-base text-gray-900 uppercase tracking-wide">
              Hafızlık Genel Durum Grafiği
            </h3>
            <p className="text-xs text-gray-400 font-semibold mt-0.5">
              HETS Toplam Okunan vs Kalan Oranı
            </p>
          </div>

          {/* Donut Chart */}
          <div className="relative w-48 h-48 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 160 160">
              {/* Background ring (Kalan) */}
              <circle
                cx="80"
                cy="80"
                r={radius}
                className="stroke-gray-200"
                strokeWidth="18"
                fill="none"
              />
              {/* Foreground ring (Okunan) */}
              {stats.percentage > 0 && (
                <circle
                  cx="80"
                  cy="80"
                  r={radius}
                  stroke={isStudent ? activeTheme.donutStrokeHex : '#d97706'}
                  className="transition-all duration-700 ease-out"
                  strokeWidth="18"
                  strokeDasharray={`${okunanDash} ${circumference}`}
                  strokeLinecap="round"
                  fill="none"
                />
              )}
            </svg>
            <div className="absolute flex flex-col items-center justify-center text-center">
              <span className="text-3xl font-black text-gray-900 tabular-nums">%{stats.percentage}</span>
              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Tamamlandı</span>
            </div>
          </div>

          {/* Legend */}
          <div className="w-full space-y-2.5 pt-2 border-t border-gray-100 text-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className={`w-3.5 h-3.5 rounded-md ${isStudent ? activeTheme.progressBarClass : 'bg-amber-600'}`} />
                <span className="font-bold text-gray-700">Okunan / Ezberlenen</span>
              </div>
              <span className="font-black text-gray-900 tabular-nums">{stats.totalMemorizedPages} Sayfa (%{stats.percentage})</span>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded-md bg-gray-200" />
                <span className="font-bold text-gray-700">Kalan Dersler</span>
              </div>
              <span className="font-black text-gray-500 tabular-nums">{stats.remainingPages} Sayfa (%{100 - stats.percentage})</span>
            </div>

            <div className="flex items-center justify-between text-[11px] text-gray-500 pt-1">
              <span className="font-semibold">Dağılım</span>
              <span className="font-bold tabular-nums">
                <span className="text-blue-600">{stats.totalHam} Ham</span>
                <span className="mx-1.5 text-gray-300">•</span>
                <span className="text-emerald-600">{stats.totalHas} Has</span>
              </span>
            </div>

            <div className={`mt-3 p-2.5 rounded-xl text-center font-bold text-[11px] border ${isStudent ? activeTheme.softPillClass : 'bg-amber-50 border-amber-200 text-amber-900'}`}>
              🎯 Hedef Bitiş: {profile.targetCompletionDate || 'Belirlenmedi'}
            </div>
          </div>
        </div>
      </div>

      {/* Yüzünden Okuma, Hatim, Sure-Dua, Hadis, Dini Yarışma & Arapça Özeti */}
      {fiveSummaryCardsSection}

      {/* Edit Profile Modal (HETS Güncelleme Ekranı - Page 3) */}
      {!isStudent && isEditModalOpen && (
        <ModalBackdrop onClose={() => setIsEditModalOpen(false)} className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 space-y-6 shadow-2xl border border-gray-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-gray-100 pb-4">
              <div>
                <h3 className="text-xl font-black text-gray-900">Öğrenci Hafızlık Bilgilerini Güncelle</h3>
                <p className="text-xs text-gray-400 font-semibold mt-0.5">Diyanet HETS Standart Veri Girişi</p>
              </div>
              <button 
                onClick={() => setIsEditModalOpen(false)}
                className="w-8 h-8 rounded-full bg-gray-100 text-gray-400 hover:text-gray-700 flex items-center justify-center font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1">
                    Hafızlığa Başlama Tarihi (1. Cüz 1. Sayfa) *
                  </label>
                  <input
                    type="date"
                    required
                    value={editForm.hafizlikBaslamaTarihi}
                    onChange={(e) => setEditForm({...editForm, hafizlikBaslamaTarihi: e.target.value})}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 font-bold text-gray-800 outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1">
                    Kaçıncı Dönüşte / Hatimde? *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="30"
                    required
                    value={editForm.kacinciDonuste}
                    onChange={(e) => setEditForm({...editForm, kacinciDonuste: parseInt(e.target.value) || 1})}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 font-bold text-gray-800 outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1">
                    Kaç Sayfayla Gidiyor? (1..20) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    required
                    value={editForm.kacSayfaylaGidiyor}
                    onChange={(e) => setEditForm({...editForm, kacSayfaylaGidiyor: parseInt(e.target.value) || 1})}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 font-bold text-gray-800 outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1">
                    Bu Dönüşe Başlama Tarihi
                  </label>
                  <input
                    type="date"
                    value={editForm.donusBaslamaTarihi}
                    onChange={(e) => setEditForm({...editForm, donusBaslamaTarihi: e.target.value})}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 font-bold text-gray-800 outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1">
                    Ham (Çiğ) Sayısı <span className="text-[10px] font-semibold text-gray-400">(Ders girişinden senkron)</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="600"
                    value={editForm.hamSayisi}
                    onChange={(e) => setEditForm({...editForm, hamSayisi: parseInt(e.target.value) || 0})}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 font-bold text-gray-800 outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1">
                    Has (Pişmiş) Sayısı <span className="text-[10px] font-semibold text-gray-400">(Ders girişinden senkron)</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="600"
                    value={editForm.hasSayisi}
                    onChange={(e) => setEditForm({...editForm, hasSayisi: parseInt(e.target.value) || 0})}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 font-bold text-gray-800 outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1">
                  Danışman / Hafızlık Hocası
                </label>
                <input
                  type="text"
                  placeholder="Örn: Ahmet Hoca"
                  value={editForm.advisorTeacher}
                  onChange={(e) => setEditForm({...editForm, advisorTeacher: e.target.value})}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 font-bold text-gray-800 outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1">
                  Hedef Hafızlık Tamamlama Tarihi
                </label>
                <input
                  type="date"
                  value={editForm.targetCompletionDate}
                  onChange={(e) => setEditForm({...editForm, targetCompletionDate: e.target.value})}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 font-bold text-gray-800 outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1">
                  Öğretici Görüşü / Özel Not
                </label>
                <textarea
                  rows={2}
                  placeholder="Öğrencinin ezber durumu, tavsiyeler..."
                  value={editForm.notes}
                  onChange={(e) => setEditForm({...editForm, notes: e.target.value})}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 font-semibold text-gray-800 outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl border border-gray-200 text-gray-600 font-bold text-xs hover:bg-gray-50 transition-colors"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-xs transition-colors shadow-md shadow-amber-600/20"
                >
                  Bilgileri Kaydet
                </button>
              </div>
            </form>
          </div>
        </ModalBackdrop>
      )}

      {/* Karne & Yazdır Modalı */}
      {showKarneModal && (
        <ModalBackdrop onClose={() => setShowKarneModal(false)} className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-3xl w-full p-8 shadow-2xl border border-gray-100 max-h-[90vh] overflow-y-auto space-y-6">
            <div className="flex items-center justify-between border-b border-gray-200 pb-4 print:hidden">
              <div className="flex items-center gap-2 text-amber-800">
                <FileText size={20} />
                <h3 className="font-black text-lg">Resmi Hafızlık Gelişim Raporu & Karnesi</h3>
              </div>
              <div className="flex items-center gap-2">
                <PrintButton
                  onClick={() => window.print()}
                  className="px-4 py-2 bg-amber-600 text-white font-black text-xs rounded-xl hover:bg-amber-700 transition-colors shadow-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowKarneModal(false)}
                  aria-label="Hafızlık karnesi penceresini kapat"
                  className="w-8 h-8 rounded-full bg-gray-100 text-gray-500 hover:text-gray-900 flex items-center justify-center font-bold cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Printable Certificate / Report */}
            <div className="border-4 border-double border-amber-900/30 p-8 rounded-2xl bg-amber-50/20 space-y-6 text-gray-900">
              <div className="text-center space-y-1.5 border-b-2 border-amber-900/20 pb-4">
                {courseConfig?.courseLogoDataUrl && (
                  <img
                    src={courseConfig.courseLogoDataUrl}
                    alt={courseConfig.courseName}
                    className="w-14 h-14 mx-auto object-contain rounded-xl bg-white p-1 border border-amber-200 mb-1"
                  />
                )}
                <div className="text-xs font-black tracking-widest text-amber-800 uppercase">
                  {courseConfig?.courseName || 'T.C. DİYANET İŞLERİ BAŞKANLIĞI / MEB PROTOKOLÜ'}
                </div>
                <h2 className="text-2xl font-black text-gray-900">
                  HAFIZLIK EĞİTİMİ GELİŞİM VE TAKİP BELGESİ
                </h2>
                <div className="text-xs font-bold text-gray-500">
                  {courseConfig?.courseSubtitle || '(HETS - Hafızlık Ezber Takip Sistemi Çıktısı)'}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs font-semibold">
                <div><strong>Öğrenci:</strong> {profile.studentName}</div>
                <div><strong>Sınıfı:</strong> {profile.className}</div>
                <div><strong>Başlama Tarihi:</strong> {stats.effectiveHafizlikStartDate || '-'}</div>
                <div><strong>Mevcut Dönüş:</strong> {stats.effectiveDonus}. Dönüş ({stats.effectivePagesPerTurn} sayfa)</div>
                <div><strong>Ham Sayısı:</strong> {stats.totalHam} Sayfa</div>
                <div><strong>Has Sayısı:</strong> {stats.totalHas} Sayfa</div>
                <div><strong>Toplam Okunan:</strong> {stats.totalMemorizedPages} / 600 Sayfa (%{stats.percentage})</div>
                <div><strong>Kalan:</strong> {stats.remainingPages} Sayfa</div>
              </div>

              <div className="border-t border-b border-amber-900/20 py-4 space-y-2">
                <div className="text-xs font-black uppercase text-amber-900">Öğretici Kanaat ve İlerleme Raporu:</div>
                <p className="text-xs leading-relaxed text-gray-700 italic">
                  "{profile.notes || 'Öğrencinin ezber gayreti ve ders verme disiplini takdir edilmekte olup, mevcut hızında devam etmesi halinde öngörülen tarihte hafızlığını ikmal etmesi beklenmektedir.'}"
                </p>
              </div>

              <div className="flex justify-between items-end pt-6 text-xs text-center">
                <div>
                  <div className="font-bold text-gray-800">{profile.advisorTeacher || 'Hafızlık Öğreticisi'}</div>
                  <div className="text-gray-400 mt-1">Hafızlık Danışmanı</div>
                  <div className="text-[10px] text-gray-300 mt-6">(İmza / Mühür)</div>
                </div>
                <div>
                  <div className="font-bold text-gray-800">Kurum Yöneticisi</div>
                  <div className="text-gray-400 mt-1">Eğitim Birimi Sorumlusu</div>
                  <div className="text-[10px] text-gray-300 mt-6">(İmza / Mühür)</div>
                </div>
              </div>
            </div>
          </div>
        </ModalBackdrop>
      )}
    </div>
  );
};
