import { RahleDailyEntry, RahleStudentProfile } from '../types/rahle';
import {
  buildSyncedDonusHistory,
  calculateHafizlikStats,
  getDayLessonCount,
  getDayLessons,
  SyncedDonusHistoryItem
} from './rahleData';

export type RahleQualityPoint = 1 | 2 | 3 | 4;
export type RahleScoreLevel = 'zayif' | 'orta' | 'iyi' | 'pekiyi';

export interface QualityRatingMeta {
  point: RahleQualityPoint;
  level: RahleScoreLevel;
  label: string; // "1: Zayıf"
  shortLabel: string; // "Zayıf"
  numericScore: number; // 50 | 70 | 85 | 100
  badgeClass: string;
  activeButtonClass: string;
  idleButtonClass: string;
  barClass: string;
  textClass: string;
  dotClass: string;
}

export const QUALITY_RATING_LIST: QualityRatingMeta[] = [
  {
    point: 1,
    level: 'zayif',
    label: '1: Zayıf',
    shortLabel: 'Zayıf',
    numericScore: 50,
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    activeButtonClass: 'bg-rose-600 text-white border-rose-600 shadow-xs',
    idleButtonClass: 'bg-rose-50/70 text-rose-700 border-rose-200 hover:bg-rose-100',
    barClass: 'bg-rose-500',
    textClass: 'text-rose-700',
    dotClass: 'bg-rose-500'
  },
  {
    point: 2,
    level: 'orta',
    label: '2: Orta',
    shortLabel: 'Orta',
    numericScore: 70,
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    activeButtonClass: 'bg-amber-500 text-white border-amber-500 shadow-xs',
    idleButtonClass: 'bg-amber-50/70 text-amber-800 border-amber-200 hover:bg-amber-100',
    barClass: 'bg-amber-500',
    textClass: 'text-amber-700',
    dotClass: 'bg-amber-500'
  },
  {
    point: 3,
    level: 'iyi',
    label: '3: İyi',
    shortLabel: 'İyi',
    numericScore: 85,
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    activeButtonClass: 'bg-sky-600 text-white border-sky-600 shadow-xs',
    idleButtonClass: 'bg-sky-50/70 text-sky-800 border-sky-200 hover:bg-sky-100',
    barClass: 'bg-sky-500',
    textClass: 'text-sky-700',
    dotClass: 'bg-sky-500'
  },
  {
    point: 4,
    level: 'pekiyi',
    label: '4: Pekiyi',
    shortLabel: 'Pekiyi',
    numericScore: 100,
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    activeButtonClass: 'bg-emerald-600 text-white border-emerald-600 shadow-xs',
    idleButtonClass: 'bg-emerald-50/70 text-emerald-800 border-emerald-200 hover:bg-emerald-100',
    barClass: 'bg-emerald-500',
    textClass: 'text-emerald-700',
    dotClass: 'bg-emerald-500'
  }
];

export function getQualityMetaByPoint(point: RahleQualityPoint): QualityRatingMeta {
  return QUALITY_RATING_LIST[point - 1] || QUALITY_RATING_LIST[3];
}

export function getQualityMetaByLevel(level?: RahleScoreLevel | null): QualityRatingMeta {
  const found = QUALITY_RATING_LIST.find((m) => m.level === level);
  return found || QUALITY_RATING_LIST[3];
}

export function getScoreLevelFromQuality(point: RahleQualityPoint): RahleScoreLevel {
  return getQualityMetaByPoint(point).level;
}

export function getScoreFromQuality(point: RahleQualityPoint): number {
  return getQualityMetaByPoint(point).numericScore;
}

export function getQualityPoint(
  score?: number,
  scoreLevel?: RahleScoreLevel,
  status?: RahleDailyEntry['status']
): RahleQualityPoint | null {
  if (scoreLevel === 'zayif') return 1;
  if (scoreLevel === 'orta') return 2;
  if (scoreLevel === 'iyi') return 3;
  if (scoreLevel === 'pekiyi') return 4;

  if (typeof score === 'number' && !Number.isNaN(score) && score > 0) {
    if (score < 60) return 1;
    if (score < 78) return 2;
    if (score < 92) return 3;
    return 4;
  }

  if (status === 'kaldi') return 1;
  return null;
}

// ============================================================================
// 1. HAFTALIK ÖĞRENCİ DURUMU PARAMETRELERİ
//    ≤ 2  -> Yüksek Risk (Kırmızı)
//    3–4  -> Orta Risk (Sarı)
//    5–6  -> İyi (Yeşil)
//    > 6  -> Çok İyi (Turkuaz)
// ============================================================================
export type WeeklyStatusLevel = 'yuksek_risk' | 'orta_risk' | 'iyi' | 'cok_iyi';

export interface WeeklyLessonStatusResult {
  level: WeeklyStatusLevel;
  lessonCount: number;
  label: string;
  studentLabel: string;
  rangeText: string;
  badgeClass: string;
  softCardClass: string;
  dotClass: string;
  textClass: string;
  studentTitle: string;
  studentMessage: string;
}

export interface RahleRiskThresholdParams {
  highRiskMaxLessons?: number;
  mediumRiskMaxLessons?: number;
  goodMaxLessons?: number;
  turnIdealDays?: number;
  turnRiskDays?: number;
  haslamaWeakTurnsThreshold?: number;
  haslamaMaxScorePoint?: number;
}

export function evaluateWeeklyLessonStatus(
  lessonCountRaw: number,
  params?: RahleRiskThresholdParams
): WeeklyLessonStatusResult {
  const lessonCount = Math.max(0, Math.round(Number(lessonCountRaw) || 0));
  const highMax = params?.highRiskMaxLessons ?? 2;
  const medMax = Math.max(highMax + 1, params?.mediumRiskMaxLessons ?? 4);
  const goodMax = Math.max(medMax + 1, params?.goodMaxLessons ?? 6);

  if (lessonCount <= highMax) {
    return {
      level: 'yuksek_risk',
      lessonCount,
      label: 'Yüksek Risk',
      studentLabel: 'Birlikte Güçlendirelim',
      rangeText: `≤ ${highMax} Ders`,
      badgeClass: 'bg-rose-100 text-rose-800 border-rose-300',
      softCardClass: 'bg-rose-50/70 border-rose-200',
      dotClass: 'bg-rose-500',
      textClass: 'text-rose-700',
      studentTitle: 'Haftalık Hedef: Tempo Artırma Zamanı',
      studentMessage: 'Bu hafta henüz az ders verdin. Her gün düzenli bir ders ekleyerek ritmini hızlıca güçlendirebilirsin.'
    };
  }

  if (lessonCount <= medMax) {
    return {
      level: 'orta_risk',
      lessonCount,
      label: 'Orta Risk',
      studentLabel: 'Ritmi Güçlendirelim',
      rangeText: `${highMax + 1}–${medMax} Ders`,
      badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
      softCardClass: 'bg-amber-50/70 border-amber-200',
      dotClass: 'bg-amber-500',
      textClass: 'text-amber-800',
      studentTitle: 'Haftalık Hedef: İyi Yoldasın',
      studentMessage: `Güzel bir başlangıç yaptın! Haftayı ${medMax + 1}–${goodMax} dersle kapatarak ideal hedefine ulaşabilirsin.`
    };
  }

  if (lessonCount <= goodMax) {
    return {
      level: 'iyi',
      lessonCount,
      label: 'İyi',
      studentLabel: 'Harika Gidişat',
      rangeText: `${medMax + 1}–${goodMax} Ders`,
      badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
      softCardClass: 'bg-emerald-50/70 border-emerald-200',
      dotClass: 'bg-emerald-500',
      textClass: 'text-emerald-700',
      studentTitle: 'Haftalık Başarı: Harika Tempo',
      studentMessage: 'Maşallah! Bu hafta düzenli ve istikrarlı bir çalışma grafiği sergiledin.'
    };
  }

  return {
    level: 'cok_iyi',
    lessonCount,
    label: 'Çok İyi',
    studentLabel: 'Üstün Gayret',
    rangeText: `> ${goodMax} Ders`,
    badgeClass: 'bg-teal-100 text-teal-900 border-teal-300',
    softCardClass: 'bg-teal-50/70 border-teal-200',
    dotClass: 'bg-teal-500',
    textClass: 'text-teal-700',
    studentTitle: 'Haftalık Başarı: Üstün Gayret',
    studentMessage: 'Tebrikler! Haftalık hedefin üzerine çıkarak çok güçlü bir hafızlık temposu yakaladın.'
  };
}

function formatIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getWeekBoundsForDate(referenceDateStr?: string): {
  mondayIso: string;
  sundayIso: string;
  dates: string[];
  label: string;
} {
  const base = referenceDateStr ? new Date(`${referenceDateStr}T12:00:00`) : new Date();
  const day = base.getDay(); // 0 = Sun, 1 = Mon ...
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(base);
  monday.setDate(base.getDate() + diffToMonday);

  const dates: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    dates.push(formatIsoDate(d));
  }

  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  const label = `${monday.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' })} – ${sunday.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' })}`;

  return {
    mondayIso: dates[0],
    sundayIso: dates[6],
    dates,
    label
  };
}

export function getWeekLessonCount(
  profile: RahleStudentProfile,
  referenceDateStr?: string,
  params?: RahleRiskThresholdParams
): {
  lessonCount: number;
  weekLabel: string;
  mondayIso: string;
  sundayIso: string;
  status: WeeklyLessonStatusResult;
} {
  const bounds = getWeekBoundsForDate(referenceDateStr);
  const entries = profile.dailyEntries || {};
  let lessonCount = 0;
  bounds.dates.forEach((dStr) => {
    lessonCount += getDayLessonCount(entries[dStr]);
  });

  return {
    lessonCount,
    weekLabel: bounds.label,
    mondayIso: bounds.mondayIso,
    sundayIso: bounds.sundayIso,
    status: evaluateWeeklyLessonStatus(lessonCount, params)
  };
}

// ============================================================================
// 2. RİSKLİ CÜZ ANALİZİ VE ÖNCEKİ DÖNÜŞ UYARISI
//    1: Zayıf veya 2: Orta alınan cüzler Riskli Cüz olarak işaretlenir.
//    Sonraki dönüşlerde aynı cüze gelindiğinde hocaya otomatik uyarı verilir.
// ============================================================================
export interface RiskyCuzRecord {
  cuzNo: number;
  donusNo: number;
  date: string;
  pageNo?: number;
  qualityPoint: RahleQualityPoint; // 1 or 2
  scoreLevel: RahleScoreLevel;
  mistakeCount: number;
  mistakeNotes?: string;
  teacherNote?: string;
  status: RahleDailyEntry['status'];
}

export interface RiskyCuzSummaryItem {
  cuzNo: number;
  occurrenceCount: number;
  worstQuality: RahleQualityPoint;
  latestDonusNo: number;
  latestDate: string;
  totalMistakes: number;
  latestNote?: string;
  records: RiskyCuzRecord[];
}

export interface PriorRiskyCuzWarning {
  isRiskyInPreviousTurn: boolean;
  cuzNo: number;
  headline: string;
  previousRecords: RiskyCuzRecord[];
  previousTurns: number[];
  totalPastMistakes: number;
  worstPastQuality: RahleQualityPoint;
  latestNote?: string;
}

export function analyzeRiskyCuzMap(profile: RahleStudentProfile): {
  byCuz: Record<number, RiskyCuzRecord[]>;
  summaryList: RiskyCuzSummaryItem[];
  allRiskyCuzNumbers: number[];
} {
  const byCuz: Record<number, RiskyCuzRecord[]> = {};
  const entries = Object.values(profile.dailyEntries || {}).sort((a, b) =>
    (a.date || '').localeCompare(b.date || '')
  );

  entries.forEach((entry) => {
    if (!entry) return;

    if (entry.status === 'okudu') {
      const lessons = getDayLessons(entry);
      lessons.forEach((lesson) => {
        const qp = getQualityPoint(lesson.score, lesson.scoreLevel, 'okudu');
        if (qp !== null && qp <= 2 && lesson.cuzNo >= 1 && lesson.cuzNo <= 30) {
          const rec: RiskyCuzRecord = {
            cuzNo: lesson.cuzNo,
            donusNo: Math.max(1, Math.round(Number(lesson.donusNo) || 1)),
            date: lesson.date,
            pageNo: lesson.pageNo,
            qualityPoint: qp,
            scoreLevel: getScoreLevelFromQuality(qp),
            mistakeCount: Math.max(0, Number(lesson.mistakeCount) || 0),
            mistakeNotes: lesson.mistakeNotes,
            teacherNote: lesson.teacherNote,
            status: 'okudu'
          };
          if (!byCuz[rec.cuzNo]) byCuz[rec.cuzNo] = [];
          byCuz[rec.cuzNo].push(rec);
        }
      });
    } else if (entry.status === 'kaldi' && entry.cuzNo && entry.cuzNo >= 1 && entry.cuzNo <= 30) {
      const qp = getQualityPoint(entry.score, entry.scoreLevel, 'kaldi') || 1;
      const clampedQp: RahleQualityPoint = qp <= 2 ? qp : 1;
      const rec: RiskyCuzRecord = {
        cuzNo: entry.cuzNo,
        donusNo: Math.max(1, Math.round(Number(entry.donusNo) || 1)),
        date: entry.date,
        pageNo: entry.pageNo,
        qualityPoint: clampedQp,
        scoreLevel: getScoreLevelFromQuality(clampedQp),
        mistakeCount: Math.max(0, Number(entry.mistakeCount) || 0),
        mistakeNotes: entry.mistakeNotes,
        teacherNote: entry.teacherNote,
        status: 'kaldi'
      };
      if (!byCuz[rec.cuzNo]) byCuz[rec.cuzNo] = [];
      byCuz[rec.cuzNo].push(rec);
    }
  });

  const summaryList: RiskyCuzSummaryItem[] = Object.keys(byCuz)
    .map((k) => Number(k))
    .sort((a, b) => a - b)
    .map((cuzNo) => {
      const recs = byCuz[cuzNo];
      const latest = recs[recs.length - 1];
      const worstQuality = recs.reduce<RahleQualityPoint>(
        (min, r) => (r.qualityPoint < min ? r.qualityPoint : min),
        2
      );
      const totalMistakes = recs.reduce((s, r) => s + r.mistakeCount, 0);
      const latestNote = [...recs].reverse().find((r) => r.mistakeNotes || r.teacherNote);

      return {
        cuzNo,
        occurrenceCount: recs.length,
        worstQuality,
        latestDonusNo: latest.donusNo,
        latestDate: latest.date,
        totalMistakes,
        latestNote: latestNote?.mistakeNotes || latestNote?.teacherNote,
        records: recs
      };
    });

  return {
    byCuz,
    summaryList,
    allRiskyCuzNumbers: summaryList.map((s) => s.cuzNo)
  };
}

export function getPriorRiskyCuzWarning(
  profile: RahleStudentProfile,
  cuzNo: number | undefined | null,
  currentDonusNo: number,
  excludeDate?: string
): PriorRiskyCuzWarning | null {
  if (!cuzNo || cuzNo < 1 || cuzNo > 30) return null;
  const { byCuz } = analyzeRiskyCuzMap(profile);
  const allForCuz = byCuz[cuzNo] || [];

  // Strictly match previous turns (donusNo < currentDonusNo)
  const previousRecords = allForCuz.filter(
    (rec) => rec.donusNo < currentDonusNo && (!excludeDate || rec.date !== excludeDate)
  );

  if (previousRecords.length === 0) return null;

  const previousTurns = Array.from(new Set(previousRecords.map((r) => r.donusNo))).sort((a, b) => a - b);
  const totalPastMistakes = previousRecords.reduce((s, r) => s + r.mistakeCount, 0);
  const worstPastQuality = previousRecords.reduce<RahleQualityPoint>(
    (min, r) => (r.qualityPoint < min ? r.qualityPoint : min),
    2
  );
  const noteCarrier = [...previousRecords].reverse().find((r) => r.mistakeNotes || r.teacherNote);

  return {
    isRiskyInPreviousTurn: true,
    cuzNo,
    headline: 'Bu cüz önceki dönüşte riskliydi',
    previousRecords,
    previousTurns,
    totalPastMistakes,
    worstPastQuality,
    latestNote: noteCarrier?.mistakeNotes || noteCarrier?.teacherNote
  };
}

// ============================================================================
// 3. DÖNÜŞ SONUÇ GRAFİĞİ İSTATİSTİKLERİ & HASLAMA UYARISI KURALI
// ============================================================================
export interface DonusResultStat {
  donusNo: number;
  zayifCount: number; // 1
  ortaCount: number; // 2
  iyiCount: number; // 3
  pekiyiCount: number; // 4
  totalEvaluated: number;
  avgQuality: number; // 1.0 - 4.0
  totalMistakes: number;
  avgMistakes: number;
  riskyCuzNumbers: number[];
  status: 'devam_ediyor' | 'tamamlandi';
  totalDays: number;
  startDate?: string;
  endDate?: string;
  pagesPerTurn: number;
}

export function buildDonusResultStats(profile: RahleStudentProfile): DonusResultStat[] {
  const syncedHistory = buildSyncedDonusHistory(profile);
  const historyMap = new Map<number, SyncedDonusHistoryItem>();
  syncedHistory.forEach((item) => historyMap.set(item.siraNo, item));

  const stats = calculateHafizlikStats(profile);

  interface Bucket {
    zayif: number;
    orta: number;
    iyi: number;
    pekiyi: number;
    qualitySum: number;
    evaluated: number;
    mistakes: number;
    riskyCuzSet: Set<number>;
  }

  const buckets = new Map<number, Bucket>();
  const ensureBucket = (donusNo: number): Bucket => {
    const key = Math.max(1, Math.round(donusNo || 1));
    let b = buckets.get(key);
    if (!b) {
      b = {
        zayif: 0,
        orta: 0,
        iyi: 0,
        pekiyi: 0,
        qualitySum: 0,
        evaluated: 0,
        mistakes: 0,
        riskyCuzSet: new Set<number>()
      };
      buckets.set(key, b);
    }
    return b;
  };

  Object.values(profile.dailyEntries || {}).forEach((entry) => {
    if (!entry) return;
    if (entry.status === 'okudu') {
      const lessons = getDayLessons(entry);
      lessons.forEach((lesson) => {
        const qp = getQualityPoint(lesson.score, lesson.scoreLevel, 'okudu');
        if (!qp) return;
        const b = ensureBucket(lesson.donusNo);
        if (qp === 1) b.zayif++;
        else if (qp === 2) b.orta++;
        else if (qp === 3) b.iyi++;
        else b.pekiyi++;
        b.qualitySum += qp;
        b.evaluated++;
        b.mistakes += Math.max(0, Number(lesson.mistakeCount) || 0);
        if (qp <= 2 && lesson.cuzNo >= 1 && lesson.cuzNo <= 30) {
          b.riskyCuzSet.add(lesson.cuzNo);
        }
      });
    } else if (entry.status === 'kaldi') {
      const qp = getQualityPoint(entry.score, entry.scoreLevel, 'kaldi') || 1;
      const b = ensureBucket(entry.donusNo);
      if (qp === 1) b.zayif++;
      else if (qp === 2) b.orta++;
      else if (qp === 3) b.iyi++;
      else b.pekiyi++;
      b.qualitySum += qp;
      b.evaluated++;
      b.mistakes += Math.max(0, Number(entry.mistakeCount) || 0);
      if (entry.cuzNo && entry.cuzNo >= 1 && entry.cuzNo <= 30) {
        b.riskyCuzSet.add(entry.cuzNo);
      }
    }
  });

  // Also include turns present in history
  historyMap.forEach((_, siraNo) => ensureBucket(siraNo));

  const turnNumbers = Array.from(buckets.keys()).sort((a, b) => a - b);

  return turnNumbers.map((donusNo) => {
    const b = buckets.get(donusNo)!;
    const hist = historyMap.get(donusNo);
    const avgQuality = b.evaluated > 0 ? Math.round((b.qualitySum / b.evaluated) * 100) / 100 : 0;
    const avgMistakes = b.evaluated > 0 ? Math.round((b.mistakes / b.evaluated) * 10) / 10 : 0;

    return {
      donusNo,
      zayifCount: b.zayif,
      ortaCount: b.orta,
      iyiCount: b.iyi,
      pekiyiCount: b.pekiyi,
      totalEvaluated: b.evaluated,
      avgQuality,
      totalMistakes: b.mistakes,
      avgMistakes,
      riskyCuzNumbers: Array.from(b.riskyCuzSet).sort((a, b2) => a - b2),
      status: hist?.status || (donusNo < stats.effectiveDonus ? 'tamamlandi' : 'devam_ediyor'),
      totalDays: hist?.totalDays || 0,
      startDate: hist?.startDate,
      endDate: hist?.endDate,
      pagesPerTurn: hist?.pagesPerTurn || stats.effectivePagesPerTurn
    };
  });
}

export interface HaslamaWarningResult {
  shouldHaslama: boolean;
  message: string;
  detailText: string;
  affectedTurns: number[];
  avgQualityAcrossTurns: number;
  mistakeTrendLabel: string;
}

export function evaluateHaslamaWarning(
  profile: RahleStudentProfile,
  params?: RahleRiskThresholdParams
): HaslamaWarningResult {
  const requiredWeakTurns = Math.max(2, Math.round(params?.haslamaWeakTurnsThreshold ?? 3));
  const maxWeakScore = Math.max(1, Math.min(3, Number(params?.haslamaMaxScorePoint ?? 2.0)));
  const turnStats = buildDonusResultStats(profile).filter((t) => t.totalEvaluated > 0);
  const weakTurns = turnStats.filter((t) => t.avgQuality > 0 && t.avgQuality <= maxWeakScore);

  if (weakTurns.length < requiredWeakTurns) {
    return {
      shouldHaslama: false,
      message: 'Yeni ham almayıp haslama yap',
      detailText: '',
      affectedTurns: weakTurns.map((t) => t.donusNo),
      avgQualityAcrossTurns: 0,
      mistakeTrendLabel: ''
    };
  }

  // Evaluate the most recent N weak turns (≤ 2: Orta veya Zayıf)
  const latestTurns = weakTurns.slice(-requiredWeakTurns);
  const firstAvgMistakes = latestTurns[0].avgMistakes;
  const lastAvgMistakes = latestTurns[latestTurns.length - 1].avgMistakes;
  const mistakesNotDecreasing = lastAvgMistakes >= firstAvgMistakes;

  if (!mistakesNotDecreasing) {
    return {
      shouldHaslama: false,
      message: 'Yeni ham almayıp haslama yap',
      detailText: '',
      affectedTurns: latestTurns.map((t) => t.donusNo),
      avgQualityAcrossTurns:
        Math.round((latestTurns.reduce((s, t) => s + t.avgQuality, 0) / latestTurns.length) * 100) / 100,
      mistakeTrendLabel: 'Hata ortalaması düşüş eğiliminde'
    };
  }

  const avgQualityAcrossTurns =
    Math.round((latestTurns.reduce((s, t) => s + t.avgQuality, 0) / latestTurns.length) * 100) / 100;
  const turnsLabel = latestTurns.map((t) => `${t.donusNo}. Dönüş`).join(', ');
  const mistakeTrendLabel =
    firstAvgMistakes === 0 && lastAvgMistakes === 0
      ? `${requiredWeakTurns} dönüş boyunca kalite puanı Orta ve altında (≤ ${maxWeakScore})`
      : `Ortalama hata düşmedi (${firstAvgMistakes.toFixed(1)} → ${lastAvgMistakes.toFixed(1)})`;

  return {
    shouldHaslama: true,
    message: 'Yeni ham almayıp haslama yap',
    detailText: `${turnsLabel} dönemlerinde ortalama kalite ${avgQualityAcrossTurns.toFixed(1)}/4 seviyesinde kaldı. ${mistakeTrendLabel}.`,
    affectedTurns: latestTurns.map((t) => t.donusNo),
    avgQualityAcrossTurns,
    mistakeTrendLabel
  };
}

// ============================================================================
// 4. DÖNÜŞ HATİM SÜRESİ KURALLARI (İDEAL 45 GÜN)
//    ≤ 45 gün     (Yeşil)   : "İdeal dönüş — Ham sayısı artırılabilir."
//    45–60 gün    (Sarı)    : "Dikkat — Ham sayısı 2 ise 1'e düşürülmeli."
//    > 60 gün     (Kırmızı) : "Riskli — Ham sayısı düşmeli; eğer 1 hamla gidiyorsa ve kırmızı uyarı alıyorsa öğrencinin hafızlık durumu gözden geçirilmeli."
// ============================================================================
export type DonusDurationStatus = 'ideal' | 'dikkat' | 'riskli';

export interface DonusDurationRuleResult {
  status: DonusDurationStatus;
  days: number;
  pagesPerTurn: number;
  isOneHamCritical: boolean;
  badgeLabel: string;
  studentBadgeLabel: string;
  shortLabel: string;
  badgeClass: string;
  cardClass: string;
  barClass: string;
  textClass: string;
  teacherRecommendation: string;
  studentTitle: string;
  studentMessage: string;
}

export function evaluateDonusDurationRule(
  daysRaw: number,
  pagesPerTurnRaw: number = 1,
  params?: RahleRiskThresholdParams
): DonusDurationRuleResult {
  const days = Math.max(0, Math.round(Number(daysRaw) || 0));
  const pagesPerTurn = Math.max(1, Math.round(Number(pagesPerTurnRaw) || 1));
  const idealDays = Math.max(15, Math.round(params?.turnIdealDays ?? 45));
  const riskDays = Math.max(idealDays + 5, Math.round(params?.turnRiskDays ?? 60));

  if (days <= idealDays) {
    return {
      status: 'ideal',
      days,
      pagesPerTurn,
      isOneHamCritical: false,
      badgeLabel: `İdeal (≤ ${idealDays} Gün)`,
      studentBadgeLabel: 'Dengeli Tempo',
      shortLabel: 'İdeal Süre',
      badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
      cardClass: 'bg-emerald-50/70 border-emerald-200',
      barClass: 'bg-emerald-500',
      textClass: 'text-emerald-800',
      teacherRecommendation: 'İdeal dönüş — Ham sayısı artırılabilir.',
      studentTitle: `İdeal ${idealDays} Günlük Hedefin İçindesin`,
      studentMessage: 'Dönüş tempon çok dengeli ilerliyor. Günlük ders düzenini koruyarak bu dönüşü ideal sürede tamamlayabilirsin.'
    };
  }

  if (days <= riskDays) {
    return {
      status: 'dikkat',
      days,
      pagesPerTurn,
      isOneHamCritical: false,
      badgeLabel: `Dikkat (${idealDays}–${riskDays} Gün)`,
      studentBadgeLabel: 'Tempo Güçlendirme',
      shortLabel: 'Dikkat',
      badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
      cardClass: 'bg-amber-50/80 border-amber-200',
      barClass: 'bg-amber-500',
      textClass: 'text-amber-900',
      teacherRecommendation: "Dikkat — Ham sayısı 2 ise 1'e düşürülmeli.",
      studentTitle: 'Dönüş Süresinde Tempo Güçlendirme',
      studentMessage: `${idealDays} günlük ideal süreyi biraz aştık ama hedefe çok yakınsın. Düzenli tekrarlarla bu dönüşü kısa sürede bitirebilirsin.`
    };
  }

  const isOneHamCritical = pagesPerTurn <= 1;
  return {
    status: 'riskli',
    days,
    pagesPerTurn,
    isOneHamCritical,
    badgeLabel: `Riskli (> ${riskDays} Gün)`,
    studentBadgeLabel: 'Birlikte Planlayalım',
    shortLabel: 'Riskli',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-300',
    cardClass: 'bg-rose-50/80 border-rose-200',
    barClass: 'bg-rose-500',
    textClass: 'text-rose-800',
    teacherRecommendation:
      'Riskli — Ham sayısı düşmeli; eğer 1 hamla gidiyorsa ve kırmızı uyarı alıyorsa öğrencinin hafızlık durumu gözden geçirilmeli.',
    studentTitle: 'Hocanla Yeni Plan Yapma Zamanı',
    studentMessage: 'Bu dönüş biraz uzun sürdü; merak etme, hocanla birlikte sana en uygun tempoyu belirleyip daha rahat ilerleyebilirsin.'
  };
}

export interface ActiveTurnDurationAnalysis {
  donusNo: number;
  days: number;
  startDate: string | null;
  status: 'devam_ediyor' | 'tamamlandi';
  pagesPerTurn: number;
  progressPctOf45: number;
  remainingTo45: number;
  rule: DonusDurationRuleResult;
}

export function getActiveTurnDurationAnalysis(
  profile: RahleStudentProfile,
  params?: RahleRiskThresholdParams
): ActiveTurnDurationAnalysis {
  const stats = calculateHafizlikStats(profile);
  const history = buildSyncedDonusHistory(profile);
  const idealDays = Math.max(15, Math.round(params?.turnIdealDays ?? 45));

  const activeTurnRecord =
    history.find((h) => h.siraNo === stats.effectiveDonus) ||
    (history.length > 0 ? history[history.length - 1] : null);

  let days = activeTurnRecord?.totalDays || 0;
  const startDate = activeTurnRecord?.startDate && activeTurnRecord.startDate !== '-'
    ? activeTurnRecord.startDate
    : stats.effectiveDonusStartDate || null;

  // If current turn is ongoing and has a valid startDate, ensure elapsed calendar days up to today are reflected
  if (activeTurnRecord?.status !== 'tamamlandi' && startDate) {
    const startMs = new Date(`${startDate}T12:00:00`).getTime();
    const todayMs = new Date().setHours(12, 0, 0, 0);
    if (!Number.isNaN(startMs) && todayMs >= startMs) {
      const elapsedCalendarDays = Math.floor((todayMs - startMs) / (1000 * 60 * 60 * 24)) + 1;
      days = Math.max(days, elapsedCalendarDays);
    }
  }

  const pagesPerTurn = activeTurnRecord?.pagesPerTurn || stats.effectivePagesPerTurn || 1;
  const rule = evaluateDonusDurationRule(days, pagesPerTurn, params);
  const progressPctOf45 = Math.min(100, Math.round((days / idealDays) * 100));
  const remainingTo45 = Math.max(0, idealDays - days);

  return {
    donusNo: activeTurnRecord?.siraNo || stats.effectiveDonus,
    days,
    startDate,
    status: activeTurnRecord?.status || 'devam_ediyor',
    pagesPerTurn,
    progressPctOf45,
    remainingTo45,
    rule
  };
}
