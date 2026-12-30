import React, { useMemo, useState, useEffect } from 'react';
import {
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  ArrowDownRight,
  BarChart3,
  Award,
  FileText,
  ArrowLeftRight
} from 'lucide-react';
import { PusulaStudentProfile, PusulaExam } from '../../types/pusula';
import {
  PusulaClassificationConfig,
  PusulaLevelClass
} from '../../lib/pusulaClassificationConfig';

interface PusulaAcademyChangeAnalyticsProps {
  uniqueStudents: Array<{ student: string; className: string }>;
  findProfileForStudent?: (
    studentName?: string | null,
    className?: string | null
  ) => PusulaStudentProfile | null;
  config: PusulaClassificationConfig;
  allConfiguredClasses: PusulaLevelClass[];
  availableClassList: string[];
  /** Currently active branch filter from parent PusulaDashboard ('ALL' or branch name) */
  parentClassFilter: string;
  isStudent?: boolean;
}

interface TimelineExamPoint {
  key: string;
  name: string;
  date: string;
  timestamp: number;
  studentCount: number;
  avgScore: number;
  avgNet: number;
  akademiCount: number;
  akademiRate: number;
  gelisimCount: number;
  gelisimRate: number;
  deltaScoreFromPrev: number | null;
  deltaNetFromPrev: number | null;
  deltaAkademiFromPrev: number | null;
  byStudent: Map<
    string,
    {
      studentName: string;
      className: string;
      score: number;
      totalNet: number;
      classId: string;
      isAkademi: boolean;
    }
  >;
}

const normalizeToken = (str: string): string =>
  (str || '')
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .replace(/ı/g, 'i')
    .replace(/Ğ/g, 'g')
    .replace(/ğ/g, 'g')
    .replace(/Ü/g, 'u')
    .replace(/ü/g, 'u')
    .replace(/Ş/g, 's')
    .replace(/ş/g, 's')
    .replace(/Ö/g, 'o')
    .replace(/ö/g, 'o')
    .replace(/Ç/g, 'c')
    .replace(/ç/g, 'c')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .trim();

const extractGradeLevel = (className: string): string | null => {
  const match = String(className || '').match(/\d+/);
  return match ? match[0] : null;
};

const parseExamTs = (dateStr?: string | null): number => {
  if (!dateStr) return 0;
  const trimmed = String(dateStr).trim();
  const dmy = trimmed.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (dmy) {
    const [, dd, mm, yyyy] = dmy;
    const t = Date.UTC(Number(yyyy), Number(mm) - 1, Number(dd));
    return Number.isNaN(t) ? 0 : t;
  }
  const iso = trimmed.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})/);
  if (iso) {
    const [, yyyy, mm, dd] = iso;
    const t = Date.UTC(Number(yyyy), Number(mm) - 1, Number(dd));
    return Number.isNaN(t) ? 0 : t;
  }
  const parsed = Date.parse(trimmed);
  return Number.isNaN(parsed) ? 0 : parsed;
};

const getExamScoreVal = (exam: PusulaExam): number | null => {
  if (!exam) return null;
  if (typeof exam.score === 'number' && !Number.isNaN(exam.score) && exam.score > 0) {
    return Number(exam.score);
  }
  const scores = exam.scores || {};
  const hasAnyNet =
    Object.values(scores).some((v) => Number(v) !== 0) ||
    (typeof exam.totalNet === 'number' && exam.totalNet > 0);
  if (!hasAnyNet) return null;

  const getSubNet = (matchKeys: string[]) => {
    for (const [subName, netVal] of Object.entries(scores)) {
      const low = subName.toLocaleLowerCase('tr-TR');
      if (matchKeys.some((mk) => low.includes(mk))) {
        return Number(netVal || 0);
      }
    }
    return 0;
  };

  const tur = getSubNet(['türkçe', 'turkce', 'tür']);
  const sos = getSubNet(['sosyal', 'inkılap', 'inkilap', 'tarih', 'sos']);
  const din = getSubNet(['din', 'dkab']);
  const ing = getSubNet(['ingilizce', 'yabancı', 'ing']);
  const mat = getSubNet(['matematik', 'mat']);
  const fen = getSubNet(['fen']);
  const raw = 194.75 + tur * 4.34 + mat * 4.25 + fen * 4.12 + sos * 1.66 + din * 1.89 + ing * 1.5;
  return Math.max(100, Math.min(500, Number(raw.toFixed(3))));
};

const formatTr = (val: number, digits = 2): string =>
  Number(val || 0).toLocaleString('tr-TR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  });

const formatSigned = (val: number, digits = 2): string =>
  `${val >= 0 ? '+' : ''}${formatTr(val, digits)}`;

const shortenExamLabel = (name: string, maxLen = 16): string => {
  const clean = (name || '').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1)}…`;
};

export const PusulaAcademyChangeAnalytics: React.FC<PusulaAcademyChangeAnalyticsProps> = ({
  uniqueStudents,
  findProfileForStudent,
  config,
  allConfiguredClasses,
  availableClassList,
  parentClassFilter,
  isStudent = false
}) => {
  // Local interactive filters: Grade level, Branch, and Two-Exam Comparison
  const [gradeFilter, setGradeFilter] = useState<string>('ALL');
  const [branchFilter, setBranchFilter] = useState<string>(
    parentClassFilter && parentClassFilter !== 'ALL' ? parentClassFilter : 'ALL'
  );
  const [chartMetric, setChartMetric] = useState<'score_academy' | 'net'>('score_academy');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  // Sync branch filter when user clicks a branch pill in parent PusulaDashboard
  useEffect(() => {
    if (parentClassFilter && parentClassFilter !== 'ALL') {
      setBranchFilter(parentClassFilter);
      const inferredGrade = extractGradeLevel(parentClassFilter);
      if (inferredGrade) setGradeFilter(inferredGrade);
    } else if (!isStudent) {
      setBranchFilter('ALL');
    }
  }, [parentClassFilter, isStudent]);

  const gradeLevels = useMemo(() => {
    const set = new Set<string>();
    availableClassList
      .filter((c) => c !== 'Hafızlık Havuzu')
      .forEach((c) => {
        const g = extractGradeLevel(c);
        if (g) set.add(g);
      });
    uniqueStudents.forEach((s) => {
      const g = extractGradeLevel(s.className);
      if (g) set.add(g);
    });
    return Array.from(set).sort((a, b) => Number(a) - Number(b));
  }, [availableClassList, uniqueStudents]);

  const branchesForGrade = useMemo(() => {
    const cleanBranches = availableClassList.filter((c) => c !== 'Hafızlık Havuzu');
    if (gradeFilter === 'ALL') return cleanBranches;
    return cleanBranches.filter((c) => extractGradeLevel(c) === gradeFilter);
  }, [availableClassList, gradeFilter]);

  // Reset branchFilter if gradeFilter no longer contains it
  useEffect(() => {
    if (
      branchFilter !== 'ALL' &&
      gradeFilter !== 'ALL' &&
      extractGradeLevel(branchFilter) !== gradeFilter
    ) {
      setBranchFilter('ALL');
    }
  }, [gradeFilter, branchFilter]);

  // Identify Akademi class IDs and vertical rank map (0 = highest level class)
  const { akademiClassIds, classRankById, sortedClassesDesc, unenteredClassId } = useMemo(() => {
    const akIds = new Set<string>();
    const categories = config.categories || [];
    const akademiCat =
      categories.find((c) => c.name.toLocaleLowerCase('tr-TR').includes('akademi')) ||
      categories[0];
    (akademiCat?.classes || []).forEach((cls) => akIds.add(cls.id));

    const sortedDesc = [...allConfiguredClasses].sort(
      (a, b) => Number(b.minScore || 0) - Number(a.minScore || 0)
    );
    const rankMap: Record<string, number> = {};
    sortedDesc.forEach((cls, idx) => {
      rankMap[cls.id] = idx;
    });

    const explicitUnentered = allConfiguredClasses.find((c) => c.includeUnentered)?.id;
    const fallbackUnentered =
      sortedDesc[sortedDesc.length - 1]?.id || 'cls_gelisim_c';

    return {
      akademiClassIds: akIds,
      classRankById: rankMap,
      sortedClassesDesc: sortedDesc,
      unenteredClassId: explicitUnentered || fallbackUnentered
    };
  }, [config, allConfiguredClasses]);

  const resolveClassId = (score: number | null): string => {
    if (score === null) return unenteredClassId;
    for (const cls of sortedClassesDesc) {
      const min = Number(cls.minScore || 0);
      const max =
        cls.maxScore !== null && cls.maxScore !== undefined && String(cls.maxScore) !== ''
          ? Number(cls.maxScore)
          : null;
      if (score >= min && (max === null || score < max)) {
        return cls.id;
      }
    }
    if (sortedClassesDesc.length === 0) return unenteredClassId;
    return score >= Number(sortedClassesDesc[0].minScore || 0)
      ? sortedClassesDesc[0].id
      : sortedClassesDesc[sortedClassesDesc.length - 1].id;
  };

  // Filtered students according to grade & branch selection
  const scopedStudents = useMemo(() => {
    return uniqueStudents.filter(({ className }) => {
      if (branchFilter !== 'ALL') {
        return (
          normalizeToken(className.replace('_', '')) ===
          normalizeToken(branchFilter.replace('_', ''))
        );
      }
      if (gradeFilter !== 'ALL') {
        return extractGradeLevel(className) === gradeFilter;
      }
      return true;
    });
  }, [uniqueStudents, gradeFilter, branchFilter]);

  // Build chronological exam timeline (oldest -> newest) for scoped students
  const examTimeline = useMemo<TimelineExamPoint[]>(() => {
    type Bucket = {
      key: string;
      name: string;
      date: string;
      timestamp: number;
      byStudent: TimelineExamPoint['byStudent'];
    };

    const buckets = new Map<string, Bucket>();

    scopedStudents.forEach(({ student, className }) => {
      const prof = findProfileForStudent ? findProfileForStudent(student, className) : null;
      const exams = prof?.exams || [];
      const hasFullExams = exams.some((e) => Boolean(e?.name) && e.type !== 'Branş');
      const studentKey = `${normalizeToken(className)}_${normalizeToken(
        student.replace(/^\d+\s*[-–.]+\s*/, '').trim()
      )}`;

      exams.forEach((ex) => {
        if (!ex?.name) return;
        if (hasFullExams && ex.type === 'Branş') return;
        const scoreVal = getExamScoreVal(ex);
        if (scoreVal === null || scoreVal <= 0) return;

        const cleanName = ex.name.trim();
        const examKey = normalizeToken(cleanName);
        if (!examKey) return;

        const ts = parseExamTs(ex.date);
        const classId = resolveClassId(scoreVal);
        const isAkademi = akademiClassIds.has(classId);

        let bucket = buckets.get(examKey);
        if (!bucket) {
          bucket = {
            key: examKey,
            name: cleanName,
            date: ex.date || '',
            timestamp: ts,
            byStudent: new Map()
          };
          buckets.set(examKey, bucket);
        } else if (ts > bucket.timestamp || (!bucket.date && ex.date)) {
          bucket.date = ex.date || bucket.date;
          bucket.timestamp = Math.max(bucket.timestamp, ts);
        }

        bucket.byStudent.set(studentKey, {
          studentName: student,
          className,
          score: scoreVal,
          totalNet: Number(ex.totalNet || 0),
          classId,
          isAkademi
        });
      });
    });

    const sorted = Array.from(buckets.values())
      .filter((b) => b.byStudent.size > 0)
      .sort((a, b) => {
        if (a.timestamp !== b.timestamp) return a.timestamp - b.timestamp;
        return (
          (a.date || '').localeCompare(b.date || '') ||
          a.name.localeCompare(b.name, 'tr-TR', { numeric: true })
        );
      });

    const points: TimelineExamPoint[] = [];
    sorted.forEach((b, idx) => {
      const entries = Array.from(b.byStudent.values());
      const count = entries.length;
      const scoreSum = entries.reduce((s, r) => s + r.score, 0);
      const netSum = entries.reduce((s, r) => s + r.totalNet, 0);
      const akademiCount = entries.filter((r) => r.isAkademi).length;
      const gelisimCount = count - akademiCount;

      const avgScore = Number((scoreSum / count).toFixed(2));
      const avgNet = Number((netSum / count).toFixed(2));
      const akademiRate = Number(((akademiCount / count) * 100).toFixed(1));
      const gelisimRate = Number(((gelisimCount / count) * 100).toFixed(1));

      const prev = idx > 0 ? points[idx - 1] : null;
      points.push({
        key: b.key,
        name: b.name,
        date: b.date,
        timestamp: b.timestamp,
        studentCount: count,
        avgScore,
        avgNet,
        akademiCount,
        akademiRate,
        gelisimCount,
        gelisimRate,
        deltaScoreFromPrev: prev ? Number((avgScore - prev.avgScore).toFixed(2)) : null,
        deltaNetFromPrev: prev ? Number((avgNet - prev.avgNet).toFixed(2)) : null,
        deltaAkademiFromPrev: prev ? Number((akademiRate - prev.akademiRate).toFixed(1)) : null,
        byStudent: b.byStudent
      });
    });

    return points;
  }, [scopedStudents, findProfileForStudent, akademiClassIds, sortedClassesDesc, unenteredClassId]);

  // Two-exam selector state (defaults to first exam vs latest exam when timeline loads/changes)
  const [baseExamKey, setBaseExamKey] = useState<string>('');
  const [targetExamKey, setTargetExamKey] = useState<string>('');

  useEffect(() => {
    if (examTimeline.length < 2) {
      setBaseExamKey(examTimeline[0]?.key || '');
      setTargetExamKey(examTimeline[0]?.key || '');
      return;
    }
    const keys = new Set(examTimeline.map((e) => e.key));
    const validBase = keys.has(baseExamKey) ? baseExamKey : examTimeline[0].key;
    const validTarget =
      keys.has(targetExamKey) && targetExamKey !== validBase
        ? targetExamKey
        : examTimeline[examTimeline.length - 1].key;

    if (validBase !== baseExamKey) setBaseExamKey(validBase);
    if (validTarget !== targetExamKey) setTargetExamKey(validTarget);
  }, [examTimeline, baseExamKey, targetExamKey]);

  const baseExam = useMemo(
    () => examTimeline.find((e) => e.key === baseExamKey) || examTimeline[0] || null,
    [examTimeline, baseExamKey]
  );

  const targetExam = useMemo(
    () =>
      examTimeline.find((e) => e.key === targetExamKey) ||
      examTimeline[examTimeline.length - 1] ||
      null,
    [examTimeline, targetExamKey]
  );

  // Detailed pairwise comparison between baseExam and targetExam
  const comparison = useMemo(() => {
    if (!baseExam || !targetExam || baseExam.key === targetExam.key) return null;

    let pairedCount = 0;
    let upgradedLevelCount = 0;
    let downgradedLevelCount = 0;
    let stableLevelCount = 0;
    let gelisimToAkademiCount = 0;
    let akademiToGelisimCount = 0;
    let pairedScoreDeltaSum = 0;
    let pairedNetDeltaSum = 0;

    // Per-branch aggregation for paired comparison (fallback to overall branch average if needed)
    const branchBase = new Map<string, { label: string; scoreSum: number; netSum: number; akCount: number; count: number }>();
    const branchTarget = new Map<string, { label: string; scoreSum: number; netSum: number; akCount: number; count: number }>();

    baseExam.byStudent.forEach((row) => {
      const bKey = normalizeToken(row.className);
      const label = row.className.replace('_', '-');
      const cur = branchBase.get(bKey) || { label, scoreSum: 0, netSum: 0, akCount: 0, count: 0 };
      cur.scoreSum += row.score;
      cur.netSum += row.totalNet;
      if (row.isAkademi) cur.akCount += 1;
      cur.count += 1;
      branchBase.set(bKey, cur);
    });

    targetExam.byStudent.forEach((row, studentKey) => {
      const bKey = normalizeToken(row.className);
      const label = row.className.replace('_', '-');
      const cur = branchTarget.get(bKey) || { label, scoreSum: 0, netSum: 0, akCount: 0, count: 0 };
      cur.scoreSum += row.score;
      cur.netSum += row.totalNet;
      if (row.isAkademi) cur.akCount += 1;
      cur.count += 1;
      branchTarget.set(bKey, cur);

      const prevRow = baseExam.byStudent.get(studentKey);
      if (prevRow) {
        pairedCount += 1;
        pairedScoreDeltaSum += row.score - prevRow.score;
        pairedNetDeltaSum += row.totalNet - prevRow.totalNet;

        const currRank = classRankById[row.classId] ?? 0;
        const prevRank = classRankById[prevRow.classId] ?? 0;
        if (row.classId === prevRow.classId) {
          stableLevelCount += 1;
        } else if (prevRank - currRank > 0) {
          upgradedLevelCount += 1;
        } else {
          downgradedLevelCount += 1;
        }

        if (!prevRow.isAkademi && row.isAkademi) gelisimToAkademiCount += 1;
        if (prevRow.isAkademi && !row.isAkademi) akademiToGelisimCount += 1;
      }
    });

    const branchDeltas: Array<{
      branchLabel: string;
      baseScore: number;
      targetScore: number;
      scoreDelta: number;
      netDelta: number;
      akademiRateDelta: number;
      studentCount: number;
    }> = [];

    branchTarget.forEach((tStats, bKey) => {
      const bStats = branchBase.get(bKey);
      if (!bStats || bStats.count === 0 || tStats.count === 0) return;
      const baseAvgScore = bStats.scoreSum / bStats.count;
      const targetAvgScore = tStats.scoreSum / tStats.count;
      const baseAvgNet = bStats.netSum / bStats.count;
      const targetAvgNet = tStats.netSum / tStats.count;
      const baseAkRate = (bStats.akCount / bStats.count) * 100;
      const targetAkRate = (tStats.akCount / tStats.count) * 100;

      branchDeltas.push({
        branchLabel: tStats.label,
        baseScore: Number(baseAvgScore.toFixed(2)),
        targetScore: Number(targetAvgScore.toFixed(2)),
        scoreDelta: Number((targetAvgScore - baseAvgScore).toFixed(2)),
        netDelta: Number((targetAvgNet - baseAvgNet).toFixed(2)),
        akademiRateDelta: Number((targetAkRate - baseAkRate).toFixed(1)),
        studentCount: tStats.count
      });
    });

    branchDeltas.sort((a, b) => b.scoreDelta - a.scoreDelta || b.netDelta - a.netDelta);

    const topRisingBranch = branchDeltas.length > 0 ? branchDeltas[0] : null;
    const lowestBranch =
      branchDeltas.length > 1 ? branchDeltas[branchDeltas.length - 1] : null;

    const avgScoreDelta = Number((targetExam.avgScore - baseExam.avgScore).toFixed(2));
    const avgNetDelta = Number((targetExam.avgNet - baseExam.avgNet).toFixed(2));
    const akademiRateDelta = Number((targetExam.akademiRate - baseExam.akademiRate).toFixed(1));
    const upgradeRate = pairedCount > 0 ? Number(((upgradedLevelCount / pairedCount) * 100).toFixed(1)) : 0;
    const downgradeRate = pairedCount > 0 ? Number(((downgradedLevelCount / pairedCount) * 100).toFixed(1)) : 0;

    return {
      pairedCount,
      upgradedLevelCount,
      downgradedLevelCount,
      stableLevelCount,
      upgradeRate,
      downgradeRate,
      gelisimToAkademiCount,
      akademiToGelisimCount,
      avgScoreDelta,
      avgNetDelta,
      akademiRateDelta,
      pairedAvgScoreDelta: pairedCount > 0 ? Number((pairedScoreDeltaSum / pairedCount).toFixed(2)) : avgScoreDelta,
      pairedAvgNetDelta: pairedCount > 0 ? Number((pairedNetDeltaSum / pairedCount).toFixed(2)) : avgNetDelta,
      topRisingBranch,
      lowestBranch,
      branchCount: branchDeltas.length
    };
  }, [baseExam, targetExam, classRankById]);

  const scopeTitle = useMemo(() => {
    if (branchFilter !== 'ALL') return `${branchFilter.replace('_', '-')} Şubesi`;
    if (gradeFilter !== 'ALL') return `${gradeFilter}. Sınıflar`;
    return 'Tüm Şubeler';
  }, [branchFilter, gradeFilter]);

  // Automatic short Değişim Analiz Notu generated from active filter + comparison
  const autoAnalysisNote = useMemo(() => {
    if (examTimeline.length === 0) {
      return `${scopeTitle} kapsamında değerlendirilebilecek kayıtlı deneme sınavı bulunmamaktadır.`;
    }
    if (examTimeline.length === 1) {
      const only = examTimeline[0];
      return `${scopeTitle} için yalnızca 1 deneme (${only.name}) kayıtlıdır. Mevcut başlangıç ortalaması ${formatTr(only.avgScore, 2)} puan (${formatTr(only.avgNet, 2)} net) ve Akademi sınıfı oranı %${formatTr(only.akademiRate, 1)} düzeyindedir; 2. deneme yüklendiğinde geçiş oranları ve değişim trendi otomatik hesaplanacaktır.`;
    }
    if (!comparison || !baseExam || !targetExam) {
      return `Karşılaştırma için birbirinden farklı iki deneme seçiniz.`;
    }

    const scoreDirection =
      comparison.avgScoreDelta > 0.5
        ? `${formatSigned(comparison.avgScoreDelta, 2)} puan (${formatSigned(comparison.avgNetDelta, 2)} net) artış`
        : comparison.avgScoreDelta < -0.5
        ? `${formatSigned(comparison.avgScoreDelta, 2)} puan (${formatSigned(comparison.avgNetDelta, 2)} net) düşüş`
        : `yatay bir seyir (${formatSigned(comparison.avgScoreDelta, 2)} puan / ${formatSigned(comparison.avgNetDelta, 2)} net)`;

    const parts: string[] = [
      `${scopeTitle} özelinde "${baseExam.name}" ile "${targetExam.name}" denemeleri kıyaslandığında genel ortalamada ${scoreDirection} kaydedilmiştir.`
    ];

    if (comparison.pairedCount > 0) {
      const akTransitionNote =
        comparison.gelisimToAkademiCount > 0 || comparison.akademiToGelisimCount > 0
          ? ` Gelişim sınıflarından Akademi'ye ${comparison.gelisimToAkademiCount} öğrenci yükselirken, Akademi'den Gelişim'e ${comparison.akademiToGelisimCount} öğrenci geçiş yapmıştır.`
          : '';
      parts.push(
        `Her iki denemeye katılan ${comparison.pairedCount} öğrencinin %${formatTr(comparison.upgradeRate, 1)}'i (${comparison.upgradedLevelCount} kişi) bir üst seviye sınıfına yükselmiş, %${formatTr(comparison.downgradeRate, 1)}'i (${comparison.downgradedLevelCount} kişi) alt seviyeye gerilemiştir.${akTransitionNote}`
      );
    }

    if (comparison.branchCount > 1 && comparison.topRisingBranch) {
      const top = comparison.topRisingBranch;
      const low = comparison.lowestBranch;
      const lowSnippet =
        low && low.branchLabel !== top.branchLabel && low.scoreDelta < 0
          ? ` ${low.branchLabel} şubesindeki ${formatSigned(low.scoreDelta, 2)} puanlık gerileme için yakın takip önerilir.`
          : '';
      parts.push(
        `En güçlü ilerlemeyi ${top.branchLabel} şubesi (${formatSigned(top.scoreDelta, 2)} puan, ${formatSigned(top.netDelta, 2)} net) göstermiştir.${lowSnippet}`
      );
    }

    return parts.join(' ');
  }, [examTimeline, comparison, baseExam, targetExam, scopeTitle]);

  // SVG chart scaling
  const chartData = useMemo(() => {
    if (examTimeline.length === 0) return null;
    const values = examTimeline.map((pt) =>
      chartMetric === 'score_academy' ? pt.avgScore : pt.avgNet
    );
    const maxVal = Math.max(...values, chartMetric === 'score_academy' ? 350 : 50);
    const minVal =
      chartMetric === 'score_academy'
        ? Math.max(0, Math.floor((Math.min(...values) - 35) / 25) * 25)
        : 0;
    const upperBound =
      chartMetric === 'score_academy'
        ? Math.min(500, Math.ceil((maxVal + 25) / 25) * 25)
        : Math.ceil((maxVal + 8) / 10) * 10;
    const range = Math.max(1, upperBound - minVal);
    return { minVal, upperBound, range };
  }, [examTimeline, chartMetric]);

  const activeHoverPoint =
    hoveredIdx !== null && examTimeline[hoveredIdx]
      ? examTimeline[hoveredIdx]
      : examTimeline[examTimeline.length - 1] || null;

  return (
    <div className="bg-white rounded-3xl p-5 sm:p-6 border border-purple-100 shadow-xs space-y-5">
      {/* Section Header + Dynamic Filter Bar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-gray-100 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-purple-700">
            <span>Deneme Değişim Analizi</span>
            <span aria-hidden="true" className="text-gray-300">·</span>
            <span className="text-gray-500">{scopeTitle}</span>
            <span aria-hidden="true" className="text-gray-300">·</span>
            <span className="text-gray-500 tabular-nums">{examTimeline.length} Deneme</span>
          </div>
          <h3 className="text-base sm:text-lg font-black text-gray-900 tracking-tight flex items-center gap-2">
            <BarChart3 size={19} className="text-purple-600 shrink-0" />
            Akademi &amp; Gelişim — Denemeler Arası Değişim İstatistikleri ve Grafiği
          </h3>
          <p className="text-xs font-medium text-gray-500">
            İlk denemeden sonraki her denemede Akademi/Gelişim geçiş oranlarını, puan/net ivmesini ve şube yükselişlerini dinamik olarak kıyaslayın.
          </p>
        </div>

        {/* Dynamic Filters: Grade Level, Branch, Exam A -> Exam B */}
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          {!isStudent && gradeLevels.length > 1 && (
            <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-1.5">
              <span className="text-[11px] font-bold text-gray-500 whitespace-nowrap">Seviye:</span>
              <select
                value={gradeFilter}
                onChange={(e) => setGradeFilter(e.target.value)}
                className="bg-transparent text-xs font-bold text-gray-900 outline-none cursor-pointer"
              >
                <option value="ALL">Tüm Seviyeler</option>
                {gradeLevels.map((g) => (
                  <option key={g} value={g}>
                    {g}. Sınıf
                  </option>
                ))}
              </select>
            </div>
          )}

          {!isStudent && branchesForGrade.length > 1 && (
            <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-1.5">
              <span className="text-[11px] font-bold text-gray-500 whitespace-nowrap">Şube:</span>
              <select
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
                className="bg-transparent text-xs font-bold text-purple-900 outline-none cursor-pointer"
              >
                <option value="ALL">Tüm Şubeler</option>
                {branchesForGrade.map((b) => (
                  <option key={b} value={b}>
                    {b.replace('_', '-')}
                  </option>
                ))}
              </select>
            </div>
          )}

          {examTimeline.length >= 2 && (
            <div className="flex flex-wrap items-center gap-1.5 bg-purple-50/70 border border-purple-200 rounded-xl px-2.5 py-1.5">
              <span className="text-[11px] font-bold text-purple-700 whitespace-nowrap">Kıyas:</span>
              <select
                value={baseExam?.key || ''}
                onChange={(e) => {
                  const nextBase = e.target.value;
                  setBaseExamKey(nextBase);
                  if (nextBase === targetExamKey) {
                    const alt = examTimeline.find((x) => x.key !== nextBase);
                    if (alt) setTargetExamKey(alt.key);
                  }
                }}
                className="bg-transparent text-xs font-bold text-purple-950 outline-none cursor-pointer max-w-[140px]"
                title="Referans (Önceki / İlk) Deneme"
              >
                {examTimeline.map((ex, i) => (
                  <option key={`base_${ex.key}`} value={ex.key}>
                    {i + 1}. {ex.name}
                  </option>
                ))}
              </select>
              <span className="text-purple-400 text-xs font-black">→</span>
              <select
                value={targetExam?.key || ''}
                onChange={(e) => {
                  const nextTarget = e.target.value;
                  setTargetExamKey(nextTarget);
                  if (nextTarget === baseExamKey) {
                    const alt = examTimeline.find((x) => x.key !== nextTarget);
                    if (alt) setBaseExamKey(alt.key);
                  }
                }}
                className="bg-transparent text-xs font-bold text-purple-950 outline-none cursor-pointer max-w-[140px]"
                title="Karşılaştırılan (Sonraki) Deneme"
              >
                {examTimeline.map((ex, i) => (
                  <option key={`target_${ex.key}`} value={ex.key}>
                    {i + 1}. {ex.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Empty or Single Exam Notice vs Full Comparison Dashboard */}
      {examTimeline.length < 2 ? (
        <div className="rounded-2xl border border-dashed border-gray-200 bg-gray-50/60 p-5 text-center space-y-1.5">
          <div className="text-sm font-bold text-gray-800">
            {examTimeline.length === 0
              ? 'Seçili filtre için kayıtlı deneme sınavı bulunamadı'
              : `Tek deneme kayıtlı (${examTimeline[0].name})`}
          </div>
          <p className="text-xs text-gray-500 max-w-xl mx-auto leading-relaxed">
            {autoAnalysisNote}
          </p>
        </div>
      ) : (
        <>
          {/* 4 Change Statistics KPI Cards */}
          {comparison && baseExam && targetExam && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {/* KPI 1: Akademi / Gelişim Geçiş Oranı */}
              <div className="p-4 rounded-2xl border border-emerald-100 bg-emerald-50/40 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-emerald-800">
                    Akademi / Gelişim Geçişi
                  </span>
                  <ArrowLeftRight size={15} className="text-emerald-600 shrink-0" />
                </div>
                <div className="flex items-baseline gap-2 tabular-nums">
                  <span className="text-xl font-black text-gray-900">
                    %{formatTr(targetExam.akademiRate, 1)}
                  </span>
                  <span
                    className={`text-xs font-bold ${
                      comparison.akademiRateDelta >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    ({formatSigned(comparison.akademiRateDelta, 1)} puan)
                  </span>
                </div>
                <div className="text-[11px] font-medium text-gray-600 tabular-nums">
                  Gelişim → Akademi: <strong className="text-emerald-700">+{comparison.gelisimToAkademiCount}</strong>
                  {' · '}
                  Seviye atlayan: <strong className="text-gray-900">%{formatTr(comparison.upgradeRate, 1)}</strong>
                </div>
              </div>

              {/* KPI 2: Ortalama Puan Artışı */}
              <div className="p-4 rounded-2xl border border-purple-100 bg-purple-50/40 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-purple-800">
                    Ortalama Puan Değişimi
                  </span>
                  {comparison.avgScoreDelta >= 0 ? (
                    <TrendingUp size={15} className="text-emerald-600 shrink-0" />
                  ) : (
                    <TrendingDown size={15} className="text-rose-600 shrink-0" />
                  )}
                </div>
                <div
                  className={`text-xl font-black tabular-nums ${
                    comparison.avgScoreDelta > 0.05
                      ? 'text-emerald-700'
                      : comparison.avgScoreDelta < -0.05
                      ? 'text-rose-700'
                      : 'text-gray-900'
                  }`}
                >
                  {formatSigned(comparison.avgScoreDelta, 2)} Puan
                </div>
                <div className="text-[11px] font-medium text-gray-600 tabular-nums">
                  {formatTr(baseExam.avgScore, 2)} → {formatTr(targetExam.avgScore, 2)} ({comparison.pairedCount} ortak öğr.)
                </div>
              </div>

              {/* KPI 3: Ortalama Net Artışı */}
              <div className="p-4 rounded-2xl border border-indigo-100 bg-indigo-50/40 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-indigo-800">
                    Ortalama Net Değişimi
                  </span>
                  {comparison.avgNetDelta >= 0 ? (
                    <ArrowUpRight size={15} className="text-emerald-600 shrink-0" />
                  ) : (
                    <ArrowDownRight size={15} className="text-rose-600 shrink-0" />
                  )}
                </div>
                <div
                  className={`text-xl font-black tabular-nums ${
                    comparison.avgNetDelta > 0.05
                      ? 'text-emerald-700'
                      : comparison.avgNetDelta < -0.05
                      ? 'text-rose-700'
                      : 'text-gray-900'
                  }`}
                >
                  {formatSigned(comparison.avgNetDelta, 2)} Net
                </div>
                <div className="text-[11px] font-medium text-gray-600 tabular-nums">
                  {formatTr(baseExam.avgNet, 2)} → {formatTr(targetExam.avgNet, 2)} Net
                </div>
              </div>

              {/* KPI 4: En Çok Yükselen Şube (or Single-Branch Level Breakdown) */}
              <div className="p-4 rounded-2xl border border-amber-100 bg-amber-50/40 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-amber-900">
                    {comparison.branchCount > 1 ? 'En Çok Yükselen Şube' : 'Şube Seviye Hareketi'}
                  </span>
                  <Award size={15} className="text-amber-600 shrink-0" />
                </div>
                {comparison.branchCount > 1 && comparison.topRisingBranch ? (
                  <>
                    <div className="flex items-baseline gap-2 tabular-nums">
                      <span className="text-xl font-black text-gray-900">
                        {comparison.topRisingBranch.branchLabel}
                      </span>
                      <span
                        className={`text-xs font-bold ${
                          comparison.topRisingBranch.scoreDelta >= 0
                            ? 'text-emerald-700'
                            : 'text-rose-700'
                        }`}
                      >
                        {formatSigned(comparison.topRisingBranch.scoreDelta, 2)} Puan
                      </span>
                    </div>
                    <div className="text-[11px] font-medium text-gray-600 tabular-nums">
                      {formatSigned(comparison.topRisingBranch.netDelta, 2)} Net · Akademi{' '}
                      {formatSigned(comparison.topRisingBranch.akademiRateDelta, 1)} puan
                    </div>
                  </>
                ) : (
                  <>
                    <div className="text-xl font-black text-gray-900 tabular-nums">
                      ↑{comparison.upgradedLevelCount} / ↓{comparison.downgradedLevelCount}
                    </div>
                    <div className="text-[11px] font-medium text-gray-600 tabular-nums">
                      {comparison.stableLevelCount} öğrenci aynı seviyede kaldı
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Multi-Exam Comparison Chart (Clean Interactive Inline SVG) */}
          {chartData && (
            <div className="rounded-2xl border border-gray-200/90 bg-gray-50/40 p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="text-xs sm:text-sm font-black text-gray-900">
                    Denemeler Arası Gelişim Grafiği (1. Denemeden İtibaren)
                  </h4>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-gray-500 mt-0.5">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-purple-600 inline-block" />
                      {chartMetric === 'score_academy' ? 'Ortalama Puan' : 'Ortalama Net'}
                    </span>
                    {chartMetric === 'score_academy' && (
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" />
                        Akademi Oranı (%)
                      </span>
                    )}
                    <span aria-hidden="true" className="text-gray-300">·</span>
                    <span className="text-gray-500">
                      Sütunların üzerinde bir önceki denemeye göre fark gösterilir
                    </span>
                  </div>
                </div>

                {/* Segmented Metric Switch */}
                <div className="inline-flex items-center p-1 bg-white border border-gray-200 rounded-xl self-start sm:self-auto print:hidden">
                  <button
                    type="button"
                    onClick={() => setChartMetric('score_academy')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      chartMetric === 'score_academy'
                        ? 'bg-purple-600 text-white'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    Puan &amp; Akademi %
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMetric('net')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      chartMetric === 'net'
                        ? 'bg-purple-600 text-white'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    Ortalama Net
                  </button>
                </div>
              </div>

              {/* Active Exam Inspection Strip */}
              {activeHoverPoint && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-white border border-gray-200/80 text-xs tabular-nums">
                  <div className="font-bold text-gray-900">
                    {activeHoverPoint.name}
                    {activeHoverPoint.date && (
                      <span className="text-gray-400 font-medium ml-1.5">
                        ({activeHoverPoint.date})
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-gray-600 font-semibold">
                    <span>
                      Puan: <strong className="text-purple-800">{formatTr(activeHoverPoint.avgScore, 2)}</strong>
                    </span>
                    <span aria-hidden="true" className="text-gray-300">·</span>
                    <span>
                      Net: <strong className="text-indigo-800">{formatTr(activeHoverPoint.avgNet, 2)}</strong>
                    </span>
                    <span aria-hidden="true" className="text-gray-300">·</span>
                    <span>
                      Akademi: <strong className="text-emerald-700">%{formatTr(activeHoverPoint.akademiRate, 1)}</strong> ({activeHoverPoint.akademiCount}/{activeHoverPoint.studentCount})
                    </span>
                    {activeHoverPoint.deltaScoreFromPrev !== null && (
                      <>
                        <span aria-hidden="true" className="text-gray-300">·</span>
                        <span
                          className={
                            activeHoverPoint.deltaScoreFromPrev >= 0
                              ? 'text-emerald-700 font-bold'
                              : 'text-rose-700 font-bold'
                          }
                        >
                          Öncekiye göre: {formatSigned(activeHoverPoint.deltaScoreFromPrev, 2)} Puan /{' '}
                          {formatSigned(activeHoverPoint.deltaNetFromPrev ?? 0, 2)} Net
                        </span>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Responsive SVG Chart */}
              <div className="w-full overflow-x-auto">
                {(() => {
                  const n = examTimeline.length;
                  const svgWidth = Math.max(640, n * 118 + 90);
                  const svgHeight = 252;
                  const padLeft = 52;
                  const padRight = chartMetric === 'score_academy' ? 48 : 24;
                  const padTop = 32;
                  const padBottom = 46;
                  const plotW = svgWidth - padLeft - padRight;
                  const plotH = svgHeight - padTop - padBottom;
                  const stepX = plotW / Math.max(n, 1);
                  const barW = Math.min(46, Math.max(22, stepX * 0.44));

                  const yForVal = (val: number) =>
                    padTop + plotH - ((val - chartData.minVal) / chartData.range) * plotH;
                  const yForPct = (pct: number) =>
                    padTop + plotH - (Math.max(0, Math.min(100, pct)) / 100) * plotH;

                  const gridTicks = 4;
                  const linePoints = examTimeline
                    .map((pt, idx) => {
                      const cx = padLeft + stepX * idx + stepX / 2;
                      const cy = yForPct(pt.akademiRate);
                      return `${cx},${cy}`;
                    })
                    .join(' ');

                  return (
                    <svg
                      viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                      className="w-full h-auto min-w-[540px] select-none"
                      role="img"
                      aria-label="Denemeler arası ortalama puan, net ve Akademi oranı karşılaştırma grafiği"
                    >
                      {/* Horizontal gridlines + Y-axis labels */}
                      {Array.from({ length: gridTicks + 1 }, (_, i) => {
                        const frac = i / gridTicks;
                        const y = padTop + plotH * (1 - frac);
                        const tickVal = chartData.minVal + chartData.range * frac;
                        const pctVal = Math.round(frac * 100);
                        return (
                          <g key={`grid_${i}`}>
                            <line
                              x1={padLeft}
                              x2={svgWidth - padRight}
                              y1={y}
                              y2={y}
                              stroke="#e5e7eb"
                              strokeDasharray={i === 0 ? undefined : '3 3'}
                            />
                            <text
                              x={padLeft - 8}
                              y={y + 3.5}
                              textAnchor="end"
                              fill="#6b7280"
                              fontSize="10"
                              fontWeight="600"
                            >
                              {Math.round(tickVal)}
                            </text>
                            {chartMetric === 'score_academy' && (
                              <text
                                x={svgWidth - padRight + 8}
                                y={y + 3.5}
                                textAnchor="start"
                                fill="#059669"
                                fontSize="10"
                                fontWeight="600"
                              >
                                %{pctVal}
                              </text>
                            )}
                          </g>
                        );
                      })}

                      {/* Bars for each exam */}
                      {examTimeline.map((pt, idx) => {
                        const cx = padLeft + stepX * idx + stepX / 2;
                        const val = chartMetric === 'score_academy' ? pt.avgScore : pt.avgNet;
                        const delta =
                          chartMetric === 'score_academy'
                            ? pt.deltaScoreFromPrev
                            : pt.deltaNetFromPrev;
                        const yTop = yForVal(val);
                        const h = Math.max(4, padTop + plotH - yTop);
                        const isSelectedPair =
                          pt.key === baseExam?.key || pt.key === targetExam?.key;
                        const isHovered = hoveredIdx === idx;

                        return (
                          <g
                            key={pt.key}
                            onMouseEnter={() => setHoveredIdx(idx)}
                            onMouseLeave={() => setHoveredIdx(null)}
                            className="cursor-pointer"
                          >
                            {/* Subtle column highlight for hovered or selected pair */}
                            {(isHovered || isSelectedPair) && (
                              <rect
                                x={cx - stepX * 0.42}
                                y={padTop - 8}
                                width={stepX * 0.84}
                                height={plotH + 14}
                                rx={8}
                                fill={isHovered ? '#f3e8ff' : '#faf5ff'}
                                opacity={isHovered ? 0.75 : 0.6}
                              />
                            )}

                            {/* Main Bar */}
                            <rect
                              x={cx - barW / 2}
                              y={yTop}
                              width={barW}
                              height={h}
                              rx={6}
                              fill={
                                pt.key === targetExam?.key
                                  ? '#6d28d9'
                                  : pt.key === baseExam?.key
                                  ? '#8b5cf6'
                                  : '#a78bfa'
                              }
                            />

                            {/* Value & Delta label above bar */}
                            <text
                              x={cx}
                              y={Math.max(12, yTop - 16)}
                              textAnchor="middle"
                              fill="#1f2937"
                              fontSize="10.5"
                              fontWeight="800"
                            >
                              {formatTr(val, chartMetric === 'score_academy' ? 1 : 2)}
                            </text>
                            {delta !== null && (
                              <text
                                x={cx}
                                y={Math.max(23, yTop - 5)}
                                textAnchor="middle"
                                fill={delta > 0.05 ? '#047857' : delta < -0.05 ? '#be123c' : '#6b7280'}
                                fontSize="9.5"
                                fontWeight="700"
                              >
                                {formatSigned(delta, chartMetric === 'score_academy' ? 1 : 2)}
                              </text>
                            )}

                            {/* X-Axis Exam Name + Index */}
                            <text
                              x={cx}
                              y={padTop + plotH + 16}
                              textAnchor="middle"
                              fill={isSelectedPair ? '#5b21b6' : '#374151'}
                              fontSize="10"
                              fontWeight={isSelectedPair ? '800' : '600'}
                            >
                              {shortenExamLabel(`${idx + 1}. ${pt.name}`, 16)}
                            </text>
                            <text
                              x={cx}
                              y={padTop + plotH + 30}
                              textAnchor="middle"
                              fill="#9ca3af"
                              fontSize="9"
                              fontWeight="600"
                            >
                              {pt.date || `${pt.studentCount} öğr.`}
                            </text>
                          </g>
                        );
                      })}

                      {/* Akademi Rate Overlay Polyline (when score_academy mode active) */}
                      {chartMetric === 'score_academy' && examTimeline.length >= 2 && (
                        <g pointerEvents="none">
                          <polyline
                            fill="none"
                            stroke="#059669"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            points={linePoints}
                          />
                          {examTimeline.map((pt, idx) => {
                            const cx = padLeft + stepX * idx + stepX / 2;
                            const cy = yForPct(pt.akademiRate);
                            return (
                              <g key={`ak_pt_${pt.key}`}>
                                <circle
                                  cx={cx}
                                  cy={cy}
                                  r={4.5}
                                  fill="#ffffff"
                                  stroke="#059669"
                                  strokeWidth="2.5"
                                />
                                <text
                                  x={cx}
                                  y={cy - 8}
                                  textAnchor="middle"
                                  fill="#065f46"
                                  fontSize="9.5"
                                  fontWeight="800"
                                >
                                  %{Math.round(pt.akademiRate)}
                                </text>
                              </g>
                            );
                          })}
                        </g>
                      )}
                    </svg>
                  );
                })()}
              </div>
            </div>
          )}

          {/* Auto-Generated Değişim Analiz Notu Box */}
          <div className="rounded-2xl border border-purple-200/80 bg-purple-50/40 p-4 sm:p-5 flex items-start gap-3">
            <div className="w-8 h-8 rounded-xl bg-purple-600 text-white flex items-center justify-center shrink-0 mt-0.5">
              <FileText size={16} />
            </div>
            <div className="space-y-1 min-w-0">
              <div className="text-xs font-black text-purple-950">
                Değişim Analiz Notu ({scopeTitle})
              </div>
              <p className="text-xs sm:text-[13px] text-gray-700 font-medium leading-relaxed">
                {autoAnalysisNote}
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
