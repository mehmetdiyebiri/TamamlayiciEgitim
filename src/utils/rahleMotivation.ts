import { RahleStudentProfile } from '../types/rahle';
import {
  buildSyncedDonusHistory,
  calculateHafizlikStats,
  getDayLessons
} from './rahleData';
import { getQualityPoint } from './rahleAnalytics';

// ============================================================================
// 1. ÖĞRENCİ MOTİVASYON ÜNVANLARI VE OTOMATİK TEMA RENGİ
//    1–5 cüz   : Filizlenen (yumuşak yeşil ton)
//    6–10 cüz  : Kararlı    (turkuaz/mavi ton)
//    11–15 cüz : Koşucu     (indigo ton)
//    16–20 cüz : Muhafız    (mor ton)
//    21–25 cüz : Yaklaşan   (kehribar/altın ton)
//    26–30 cüz : Zirve      (zengin altın/zümrüt vurgu)
// ============================================================================

export type MotivationTitleId =
  | 'filizlenen'
  | 'kararli'
  | 'kosucu'
  | 'muhafiz'
  | 'yaklasan'
  | 'zirve';

export interface MotivationThemeClasses {
  id: MotivationTitleId;
  title: string;
  cuzRangeLabel: string;
  minCuz: number;
  maxCuz: number;
  tagline: string;
  // Accent & Surface tokens (WCAG AA+ contrast guaranteed)
  stripeClass: string; // Top 4px bar
  bannerBorderClass: string;
  bannerBgClass: string;
  badgeClass: string; // Title pill badge
  softPillClass: string; // Soft secondary badge
  iconBgClass: string; // Icon wrapper
  progressBarClass: string; // Progress bar fill
  buttonClass: string; // Soft themed CTA button
  primaryButtonClass: string; // Solid themed CTA button
  textAccentClass: string;
  ringClass: string;
  navActiveBorderClass: string; // Active tab border/text for student Rahle nav
  navActiveIconClass: string;
  donutStrokeHex: string;
  themeColorHex: string;
  themeBgHex: string;
}

export const MOTIVATION_TIERS: MotivationThemeClasses[] = [
  {
    id: 'filizlenen',
    title: 'Filizlenen',
    cuzRangeLabel: '1–5 Cüz',
    minCuz: 1,
    maxCuz: 5,
    tagline: 'Hafızlık yolculuğunun bereketli ilk adımları filizleniyor.',
    stripeClass: 'bg-gradient-to-r from-emerald-400 via-green-500 to-emerald-600',
    bannerBorderClass: 'border-emerald-200',
    bannerBgClass: 'bg-gradient-to-br from-white via-emerald-50/40 to-green-50/50',
    badgeClass: 'bg-emerald-600 text-white border-emerald-700 shadow-xs',
    softPillClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    iconBgClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    progressBarClass: 'bg-emerald-600',
    buttonClass: 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-emerald-200',
    primaryButtonClass: 'bg-emerald-600 hover:bg-emerald-700 text-white',
    textAccentClass: 'text-emerald-700',
    ringClass: 'ring-emerald-500/20',
    navActiveBorderClass: 'border-emerald-600 text-emerald-700',
    navActiveIconClass: 'text-emerald-600',
    donutStrokeHex: '#059669',
    themeColorHex: '#059669',
    themeBgHex: '#ecfdf5'
  },
  {
    id: 'kararli',
    title: 'Kararlı',
    cuzRangeLabel: '6–10 Cüz',
    minCuz: 6,
    maxCuz: 10,
    tagline: 'Düzenli ritmin oturdu, kararlı adımlarla ilerliyorsun.',
    stripeClass: 'bg-gradient-to-r from-teal-400 via-cyan-500 to-sky-600',
    bannerBorderClass: 'border-cyan-200',
    bannerBgClass: 'bg-gradient-to-br from-white via-cyan-50/45 to-teal-50/45',
    badgeClass: 'bg-teal-600 text-white border-teal-700 shadow-xs',
    softPillClass: 'bg-cyan-50 text-teal-900 border-cyan-200',
    iconBgClass: 'bg-cyan-50 text-teal-700 border-cyan-200',
    progressBarClass: 'bg-teal-600',
    buttonClass: 'bg-cyan-50 hover:bg-cyan-100 text-teal-900 border-cyan-200',
    primaryButtonClass: 'bg-teal-600 hover:bg-teal-700 text-white',
    textAccentClass: 'text-teal-700',
    ringClass: 'ring-teal-500/20',
    navActiveBorderClass: 'border-teal-600 text-teal-700',
    navActiveIconClass: 'text-teal-600',
    donutStrokeHex: '#0d9488',
    themeColorHex: '#0d9488',
    themeBgHex: '#f0fdfa'
  },
  {
    id: 'kosucu',
    title: 'Koşucu',
    cuzRangeLabel: '11–15 Cüz',
    minCuz: 11,
    maxCuz: 15,
    tagline: 'Yarı yola doğru güçlü ve hızlı bir tempo yakaladın.',
    stripeClass: 'bg-gradient-to-r from-indigo-400 via-indigo-500 to-indigo-700',
    bannerBorderClass: 'border-indigo-200',
    bannerBgClass: 'bg-gradient-to-br from-white via-indigo-50/40 to-blue-50/40',
    badgeClass: 'bg-indigo-600 text-white border-indigo-700 shadow-xs',
    softPillClass: 'bg-indigo-50 text-indigo-900 border-indigo-200',
    iconBgClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    progressBarClass: 'bg-indigo-600',
    buttonClass: 'bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border-indigo-200',
    primaryButtonClass: 'bg-indigo-600 hover:bg-indigo-700 text-white',
    textAccentClass: 'text-indigo-700',
    ringClass: 'ring-indigo-500/20',
    navActiveBorderClass: 'border-indigo-600 text-indigo-700',
    navActiveIconClass: 'text-indigo-600',
    donutStrokeHex: '#4f46e5',
    themeColorHex: '#4f46e5',
    themeBgHex: '#eef2ff'
  },
  {
    id: 'muhafiz',
    title: 'Muhafız',
    cuzRangeLabel: '16–20 Cüz',
    minCuz: 16,
    maxCuz: 20,
    tagline: 'Yarıyı aştın! Ezberini sağlam koruyan güçlü bir hafız adayısın.',
    stripeClass: 'bg-gradient-to-r from-purple-500 via-violet-600 to-purple-700',
    bannerBorderClass: 'border-purple-200',
    bannerBgClass: 'bg-gradient-to-br from-white via-purple-50/40 to-violet-50/40',
    badgeClass: 'bg-purple-600 text-white border-purple-700 shadow-xs',
    softPillClass: 'bg-purple-50 text-purple-900 border-purple-200',
    iconBgClass: 'bg-purple-50 text-purple-700 border-purple-200',
    progressBarClass: 'bg-purple-600',
    buttonClass: 'bg-purple-50 hover:bg-purple-100 text-purple-900 border-purple-200',
    primaryButtonClass: 'bg-purple-600 hover:bg-purple-700 text-white',
    textAccentClass: 'text-purple-700',
    ringClass: 'ring-purple-500/20',
    navActiveBorderClass: 'border-purple-600 text-purple-700',
    navActiveIconClass: 'text-purple-600',
    donutStrokeHex: '#7c3aed',
    themeColorHex: '#7c3aed',
    themeBgHex: '#f5f3ff'
  },
  {
    id: 'yaklasan',
    title: 'Yaklaşan',
    cuzRangeLabel: '21–25 Cüz',
    minCuz: 21,
    maxCuz: 25,
    tagline: 'Büyük hedef artık ufukta görünüyor, son düzlüğe girdin.',
    stripeClass: 'bg-gradient-to-r from-amber-400 via-amber-500 to-yellow-600',
    bannerBorderClass: 'border-amber-200',
    bannerBgClass: 'bg-gradient-to-br from-white via-amber-50/50 to-yellow-50/40',
    badgeClass: 'bg-amber-600 text-white border-amber-700 shadow-xs',
    softPillClass: 'bg-amber-50 text-amber-900 border-amber-200',
    iconBgClass: 'bg-amber-50 text-amber-700 border-amber-200',
    progressBarClass: 'bg-amber-600',
    buttonClass: 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-200',
    primaryButtonClass: 'bg-amber-600 hover:bg-amber-700 text-white',
    textAccentClass: 'text-amber-700',
    ringClass: 'ring-amber-500/20',
    navActiveBorderClass: 'border-amber-600 text-amber-700',
    navActiveIconClass: 'text-amber-600',
    donutStrokeHex: '#d97706',
    themeColorHex: '#d97706',
    themeBgHex: '#fffbeb'
  },
  {
    id: 'zirve',
    title: 'Zirve',
    cuzRangeLabel: '26–30 Cüz',
    minCuz: 26,
    maxCuz: 30,
    tagline: 'Maşallah! Hafızlık tacına çok yakınsın, zirvede parlıyorsun.',
    stripeClass: 'bg-gradient-to-r from-amber-500 via-yellow-500 to-emerald-600',
    bannerBorderClass: 'border-amber-300',
    bannerBgClass: 'bg-gradient-to-br from-amber-50/60 via-white to-emerald-50/60',
    badgeClass: 'bg-gradient-to-r from-amber-600 to-emerald-600 text-white border-emerald-700 shadow-sm',
    softPillClass: 'bg-amber-50 text-emerald-900 border-amber-300',
    iconBgClass: 'bg-gradient-to-br from-amber-50 to-emerald-50 text-emerald-800 border-amber-300',
    progressBarClass: 'bg-gradient-to-r from-amber-500 to-emerald-600',
    buttonClass: 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-emerald-300',
    primaryButtonClass: 'bg-gradient-to-r from-amber-600 to-emerald-600 hover:from-amber-700 hover:to-emerald-700 text-white',
    textAccentClass: 'text-emerald-800',
    ringClass: 'ring-amber-500/25',
    navActiveBorderClass: 'border-emerald-600 text-emerald-800',
    navActiveIconClass: 'text-amber-600',
    donutStrokeHex: '#059669',
    themeColorHex: '#047857',
    themeBgHex: '#ecfdf5'
  }
];

export interface StudentMotivationProfile {
  completedCuz: number; // 0..30 full cüz completed (totalMemorizedPages / 20)
  progressCuzDecimal: number; // e.g., 14.5
  totalMemorizedPages: number; // 0..600
  percentage: number; // 0..100
  tierIndex: number; // 0..5
  tier: MotivationThemeClasses;
  nextTier: MotivationThemeClasses | null;
  remainingCuzToNext: number;
  remainingPagesToNext: number;
  progressWithinTierPct: number;
}

export function getMotivationTierByCuz(
  completedCuzRaw: number,
  titleOverrides?: Partial<Record<MotivationTitleId, string>> | null
): {
  tierIndex: number;
  tier: MotivationThemeClasses;
} {
  const cuz = Math.max(0, Math.min(30, Math.floor(Number(completedCuzRaw) || 0)));
  let idx = 0;
  if (cuz >= 26) idx = 5;
  else if (cuz >= 21) idx = 4;
  else if (cuz >= 16) idx = 3;
  else if (cuz >= 11) idx = 2;
  else if (cuz >= 6) idx = 1;
  const baseTier = MOTIVATION_TIERS[idx];
  const customTitle = titleOverrides?.[baseTier.id]?.trim();
  return {
    tierIndex: idx,
    tier: customTitle ? { ...baseTier, title: customTitle } : baseTier,
  };
}

export function getStudentMotivationProfile(
  profile: RahleStudentProfile,
  titleOverrides?: Partial<Record<MotivationTitleId, string>> | null
): StudentMotivationProfile {
  const stats = calculateHafizlikStats(profile);
  const totalMemorizedPages = Math.max(0, Math.min(600, stats.totalMemorizedPages));
  const completedCuz = Math.min(30, Math.floor(totalMemorizedPages / 20));
  const progressCuzDecimal = Math.round((totalMemorizedPages / 20) * 10) / 10;

  const { tierIndex, tier } = getMotivationTierByCuz(completedCuz, titleOverrides);
  const rawNextTier = tierIndex < MOTIVATION_TIERS.length - 1 ? MOTIVATION_TIERS[tierIndex + 1] : null;
  const nextTier = rawNextTier
    ? titleOverrides?.[rawNextTier.id]?.trim()
      ? { ...rawNextTier, title: titleOverrides[rawNextTier.id]!.trim() }
      : rawNextTier
    : null;

  const nextThresholdPages = nextTier ? nextTier.minCuz * 20 : 600;
  const currentThresholdPages = tierIndex === 0 ? 0 : tier.minCuz * 20;
  const remainingPagesToNext = Math.max(0, nextThresholdPages - totalMemorizedPages);
  const remainingCuzToNext = nextTier ? Math.max(1, nextTier.minCuz - completedCuz) : 0;

  const spanPages = Math.max(1, nextThresholdPages - currentThresholdPages);
  const progressWithinTierPct = nextTier
    ? Math.min(100, Math.max(0, Math.round(((totalMemorizedPages - currentThresholdPages) / spanPages) * 100)))
    : Math.min(100, Math.round((totalMemorizedPages / 600) * 100));

  return {
    completedCuz,
    progressCuzDecimal,
    totalMemorizedPages,
    percentage: stats.percentage,
    tierIndex,
    tier,
    nextTier,
    remainingCuzToNext,
    remainingPagesToNext,
    progressWithinTierPct
  };
}

// ============================================================================
// 2. AYLIK LİGLER SİSTEMİ (HİLAL • YILDIZ • BEDİR)
//    Her ay (YYYY-MM) öğrencinin o ayki ders sayısı, 1-4 kalite ortalaması ve
//    dönüş tamamlama performansına göre otomatik olarak güncellenir.
// ============================================================================

export type RahleLeagueId = 'hilal' | 'yildiz' | 'bedir';

export interface RahleLeagueMeta {
  id: RahleLeagueId;
  name: string;
  shortName: string;
  minPoints: number;
  maxPointsLabel: string;
  subtitle: string;
  badgeClass: string;
  cardHeaderClass: string;
  softSurfaceClass: string;
  accentTextClass: string;
  progressBarClass: string;
}

export const RAHLE_LEAGUE_THRESHOLDS = {
  YILDIZ_MIN: 45,
  BEDIR_MIN: 85
};

export const RAHLE_LEAGUES: Record<RahleLeagueId, RahleLeagueMeta> = {
  hilal: {
    id: 'hilal',
    name: 'Hilal Ligi',
    shortName: 'Hilal',
    minPoints: 0,
    maxPointsLabel: '0–44 Puan',
    subtitle: 'Başlangıç ve gelişmekte olan aylık tempo',
    badgeClass: 'bg-sky-50 text-sky-900 border-sky-300',
    cardHeaderClass: 'bg-gradient-to-r from-sky-50 to-cyan-50 border-sky-200',
    softSurfaceClass: 'bg-sky-50/70 border-sky-200',
    accentTextClass: 'text-sky-800',
    progressBarClass: 'bg-sky-500'
  },
  yildiz: {
    id: 'yildiz',
    name: 'Yıldız Ligi',
    shortName: 'Yıldız',
    minPoints: RAHLE_LEAGUE_THRESHOLDS.YILDIZ_MIN,
    maxPointsLabel: '45–84 Puan',
    subtitle: 'İstikrarlı ve düzenli aylık başarı',
    badgeClass: 'bg-indigo-50 text-indigo-900 border-indigo-300',
    cardHeaderClass: 'bg-gradient-to-r from-indigo-50 to-purple-50 border-indigo-200',
    softSurfaceClass: 'bg-indigo-50/70 border-indigo-200',
    accentTextClass: 'text-indigo-800',
    progressBarClass: 'bg-indigo-600'
  },
  bedir: {
    id: 'bedir',
    name: 'Bedir Ligi',
    shortName: 'Bedir',
    minPoints: RAHLE_LEAGUE_THRESHOLDS.BEDIR_MIN,
    maxPointsLabel: '85+ Puan',
    subtitle: 'Zirve ve en yüksek aylık performans',
    badgeClass: 'bg-amber-50 text-amber-950 border-amber-300',
    cardHeaderClass: 'bg-gradient-to-r from-amber-50 via-yellow-50 to-emerald-50 border-amber-300',
    softSurfaceClass: 'bg-amber-50/80 border-amber-300',
    accentTextClass: 'text-amber-900',
    progressBarClass: 'bg-gradient-to-r from-amber-500 to-emerald-600'
  }
};

export const TURKISH_MONTH_NAMES = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık'
];

export interface MonthlyLeagueEvaluation {
  year: number;
  month: number; // 1..12
  monthKey: string; // YYYY-MM
  monthLabel: string; // e.g. "Aralık 2026"
  league: RahleLeagueMeta;
  nextLeague: RahleLeagueMeta | null;
  monthlyPoints: number;
  lessonsCount: number;
  activeDaysCount: number;
  pagesRead: number;
  yuzuneDays: number;
  avgQuality: number; // 0 or 1.0..4.0
  completedTurnsInMonth: number;
  idealTurnBonus: number;
  pointsNeededForNext: number;
  estimatedLessonsForNext: number;
  progressToNextPct: number;
  studentGuidance: string;
}

export interface CustomLeagueThresholds {
  yildizMin?: number;
  bedirMin?: number;
}

export function getLeaguesWithThresholds(
  customThresholds?: CustomLeagueThresholds
): Record<RahleLeagueId, RahleLeagueMeta> {
  const yildizMin = Math.max(
    10,
    Math.round(customThresholds?.yildizMin ?? RAHLE_LEAGUE_THRESHOLDS.YILDIZ_MIN)
  );
  const bedirMin = Math.max(
    yildizMin + 10,
    Math.round(customThresholds?.bedirMin ?? RAHLE_LEAGUE_THRESHOLDS.BEDIR_MIN)
  );

  return {
    hilal: {
      ...RAHLE_LEAGUES.hilal,
      minPoints: 0,
      maxPointsLabel: `0–${Math.max(0, yildizMin - 1)} Puan`
    },
    yildiz: {
      ...RAHLE_LEAGUES.yildiz,
      minPoints: yildizMin,
      maxPointsLabel: `${yildizMin}–${Math.max(yildizMin, bedirMin - 1)} Puan`
    },
    bedir: {
      ...RAHLE_LEAGUES.bedir,
      minPoints: bedirMin,
      maxPointsLabel: `${bedirMin}+ Puan`
    }
  };
}

export function evaluateStudentMonthlyLeague(
  profile: RahleStudentProfile,
  yearRaw?: number,
  monthRaw?: number,
  customThresholds?: CustomLeagueThresholds
): MonthlyLeagueEvaluation {
  const now = new Date();
  const year = yearRaw || now.getFullYear();
  const month = monthRaw || now.getMonth() + 1;
  const monthKey = `${year}-${String(month).padStart(2, '0')}`;
  const monthLabel = `${TURKISH_MONTH_NAMES[month - 1] || ''} ${year}`;

  const leagueDefs = getLeaguesWithThresholds(customThresholds);
  const yildizMin = leagueDefs.yildiz.minPoints;
  const bedirMin = leagueDefs.bedir.minPoints;

  const entries = Object.values(profile.dailyEntries || {}).filter(
    (e) => e && typeof e.date === 'string' && e.date.startsWith(`${monthKey}-`)
  );

  let lessonsCount = 0;
  let activeDaysCount = 0;
  let pagesRead = 0;
  let yuzuneDays = 0;
  let qualitySum = 0;
  let qualityCount = 0;
  const donusSet = new Set<number>();

  entries.forEach((entry) => {
    if (entry.status === 'okudu') {
      activeDaysCount++;
      const dayLessons = getDayLessons(entry);
      lessonsCount += dayLessons.length;
      dayLessons.forEach((lesson) => {
        pagesRead += Math.max(1, Number(lesson.pageCount) || 1);
        donusSet.add(Math.max(1, Math.round(Number(lesson.donusNo) || 1)));
        const qp = getQualityPoint(lesson.score, lesson.scoreLevel, 'okudu');
        if (qp) {
          qualitySum += qp;
          qualityCount++;
        }
      });
    } else if (entry.status === 'yuzune_okudu') {
      yuzuneDays++;
    }
  });

  const avgQuality =
    qualityCount > 0 ? Math.round((qualitySum / qualityCount) * 100) / 100 : 0;

  // Detect turns completed within this month from synced history or turn progression
  const history = buildSyncedDonusHistory(profile);
  const completedInMonthRecords = history.filter(
    (rec) =>
      rec.status === 'tamamlandi' &&
      typeof rec.endDate === 'string' &&
      rec.endDate.startsWith(`${monthKey}-`)
  );
  const inferredTurnJump = donusSet.size > 1 ? donusSet.size - 1 : 0;
  const completedTurnsInMonth = Math.max(completedInMonthRecords.length, inferredTurnJump);

  const hasIdealTurnInMonth = completedInMonthRecords.some(
    (r) => r.totalDays > 0 && r.totalDays <= 45
  );
  const turnPoints = completedTurnsInMonth * 15;
  const idealTurnBonus = hasIdealTurnInMonth ? 5 : 0;

  // Transparent Monthly League Points Formula:
  // - 4 pts per lesson given in the month
  // - Up to +20 pts quality bonus (avgQuality * 5) when at least 1 lesson is given
  // - +15 pts per turn completed in the month (+5 extra if completed in <= 45 ideal days)
  // - +1 pt per yuzune_okudu day (max +5)
  const lessonPoints = lessonsCount * 4;
  const qualityPoints = lessonsCount > 0 ? Math.round(avgQuality * 5) : 0;
  const yuzunePoints = Math.min(5, yuzuneDays);
  const monthlyPoints = lessonPoints + qualityPoints + turnPoints + idealTurnBonus + yuzunePoints;

  let leagueId: RahleLeagueId = 'hilal';
  if (monthlyPoints >= bedirMin) {
    leagueId = 'bedir';
  } else if (monthlyPoints >= yildizMin) {
    leagueId = 'yildiz';
  }

  const league = leagueDefs[leagueId];
  const nextLeague: RahleLeagueMeta | null =
    leagueId === 'hilal'
      ? leagueDefs.yildiz
      : leagueId === 'yildiz'
      ? leagueDefs.bedir
      : null;

  const pointsNeededForNext = nextLeague
    ? Math.max(0, nextLeague.minPoints - monthlyPoints)
    : 0;
  // ~4 points per lesson (even better with high quality)
  const estimatedLessonsForNext =
    pointsNeededForNext > 0 ? Math.max(1, Math.ceil(pointsNeededForNext / 4)) : 0;

  let progressToNextPct = 100;
  if (leagueId === 'hilal') {
    progressToNextPct = Math.min(
      99,
      Math.round((monthlyPoints / Math.max(1, yildizMin)) * 100)
    );
  } else if (leagueId === 'yildiz') {
    const span = Math.max(1, bedirMin - yildizMin);
    progressToNextPct = Math.min(
      99,
      Math.round(((monthlyPoints - yildizMin) / span) * 100)
    );
  }

  let studentGuidance = '';
  if (leagueId === 'bedir') {
    studentGuidance =
      'Tebrikler! Bu ayın en yüksek seviyesi olan Bedir Ligi\'ndesin. Düzenli ders temponu koruyarak zirvedeki yerini güçlendir.';
  } else if (leagueId === 'yildiz') {
    studentGuidance = `Bedir Ligi'ne yükselmek için ${pointsNeededForNext} puan (yaklaşık ${estimatedLessonsForNext} kaliteli ders) daha gerekiyor.`;
  } else {
    studentGuidance = `Yıldız Ligi'ne yükselmek için ${pointsNeededForNext} puan (yaklaşık ${estimatedLessonsForNext} ders) daha gerekiyor.`;
  }

  return {
    year,
    month,
    monthKey,
    monthLabel,
    league,
    nextLeague,
    monthlyPoints,
    lessonsCount,
    activeDaysCount,
    pagesRead,
    yuzuneDays,
    avgQuality,
    completedTurnsInMonth,
    idealTurnBonus,
    pointsNeededForNext,
    estimatedLessonsForNext,
    progressToNextPct,
    studentGuidance
  };
}
