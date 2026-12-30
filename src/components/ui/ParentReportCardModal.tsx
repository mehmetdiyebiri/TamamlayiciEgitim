import { collection, doc, getDoc, getDocs } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Compass,
  FileText,
  GraduationCap,
  Heart,
  Loader2,
  MessageSquareText,
  PenLine,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  User,
  X,
} from 'lucide-react';
import { ModalBackdrop } from './Modals';
import { PdfExportButton, PrintButton } from './ActionExportButton';
import { formatClassLabel, isSameStudent, normStudentIdentityStr } from '../../lib/utils';
import type { PusulaExam } from '../../types/pusula';
import type { RahleStudentProfile, SureDuaStudentRecord } from '../../types/rahle';
import {
  fetchSingleStudentPusulaData,
  isStudentEnrolledInRahle,
  type ParentPusulaReportData,
} from '../../utils/parentPusulaLoader';
import {
  getStudentEvaluationRecord,
  getCategoryEvaluations,
} from '../../utils/evaluationHelpers';
import {
  calculateTalebeMetrics,
  formatTrScore,
  type TalebeStudentRecord,
} from '../../data/talebeProfiliData';
import {
  formatShortTrDate,
  isCompetencyPekistirildi,
  type YasamStudentRecord,
} from '../../data/yasamBecerileriData';

interface ParentReportCardModalProps {
  isOpen: boolean;
  onClose?: () => void;
  studentName: string;
  className?: string;
  state: any;
  portfolioData?: any;
  pusulaDataOverride?: ParentPusulaReportData | null;
  yasamRecord?: YasamStudentRecord | null;
  talebeRecord?: TalebeStudentRecord | null;
  showToast?: (msg: string, type?: any) => void;
  embedded?: boolean;
  readOnlyNote?: boolean;
}

interface RemoteReportData {
  loading: boolean;
  hizliOkuma: {
    currentWpm: number;
    bestWpm: number;
    avgComp: number;
    level: string;
    totalExercises: number;
    courseDay: number;
  } | null;
  edebiyat: {
    memorizedCount: number;
    likedCount: number;
    scenarioCount: number;
    creativeCount: number;
    avgScore: number | null;
    badgesCount: number;
  } | null;
  pusula: ParentPusulaReportData | null;
  rahle: {
    isHafizlik: boolean;
    kacinciDonuste: number;
    kacSayfaylaGidiyor: number;
    hamSayisi: number;
    hasSayisi: number;
    completedPages: number;
    status: string;
    sureDuaDone: number;
    sureDuaTotal: number;
  } | null;
}

const RATING_CRITERIA_ORDER = [
  'Not Tutma',
  'Dinleme/Anlama',
  'Tekrar Yapma',
  'Soru Çözme',
  'Akran Çalışması',
  'Ek Kaynak Kullanımı',
  'Pekiştirme',
  'Başarma Çabası',
];

const SPEECH_LANG_META = [
  { key: 'tr', label: 'Türkçe' },
  { key: 'en', label: 'İngilizce' },
  { key: 'ar', label: 'Arapça' },
] as const;

const hasNonEmptyText = (val: unknown): boolean => String(val ?? '').trim().length > 0;

const formatDateTrShort = (raw?: string): string => {
  if (!raw) return '—';
  const s = String(raw).trim();
  if (!s) return '—';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return formatShortTrDate(s);
  }
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  return d.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

const formatExamSubjectBreakdown = (exam: PusulaExam): string => {
  if (exam.detailedScores && Object.keys(exam.detailedScores).length > 0) {
    return Object.entries(exam.detailedScores)
      .slice(0, 6)
      .map(([subj, detail]) => {
        const netVal = Number(detail?.net);
        const label = subj.length > 10 ? subj.slice(0, 10) : subj;
        return `${label}: ${Number.isFinite(netVal) ? netVal.toFixed(1).replace('.', ',') : '-'}`;
      })
      .join(' · ');
  }
  if (exam.scores && Object.keys(exam.scores).length > 0) {
    return Object.entries(exam.scores)
      .slice(0, 6)
      .map(([subj, val]) => {
        const n = Number(val);
        const label = subj.length > 10 ? subj.slice(0, 10) : subj;
        return `${label}: ${Number.isFinite(n) ? n.toFixed(1).replace('.', ',') : '-'}`;
      })
      .join(' · ');
  }
  return '—';
};

const formatExamRankCompact = (exam: PusulaExam): string => {
  const parts: string[] = [];
  if (exam.rankInClass) parts.push(`Snf: ${exam.rankInClass}`);
  if (exam.rankInSchool) parts.push(`Okl: ${exam.rankInSchool}`);
  if (exam.rankGeneral) parts.push(`Gnl: ${exam.rankGeneral}`);
  if (!parts.length && exam.rankInDistrict) parts.push(`İlçe: ${exam.rankInDistrict}`);
  if (!parts.length && exam.rankInProvince) parts.push(`İl: ${exam.rankInProvince}`);
  return parts.length > 0 ? parts.join(' / ') : '—';
};

const stripStudentNumber = (raw: string): { no: string; name: string } => {
  const s = String(raw || '').trim();
  const m = s.match(/^(\d+)\s*[-–.]\s*(.+)$/);
  if (m) return { no: m[1].trim(), name: m[2].trim() };
  return { no: '', name: s };
};

const toSafeArray = <T = any>(val: unknown): T[] => {
  if (Array.isArray(val)) return val as T[];
  if (val && typeof val === 'object') return Object.values(val as Record<string, T>);
  return [];
};

const normalizeClassToken = (cls: unknown): string =>
  String(cls || '')
    .replace(/[\s_-]/g, '')
    .toUpperCase();

export const ParentReportCardModal: React.FC<ParentReportCardModalProps> = ({
  isOpen,
  onClose,
  studentName,
  className,
  state,
  portfolioData,
  pusulaDataOverride,
  yasamRecord,
  talebeRecord,
  showToast,
  embedded = false,
  readOnlyNote = false,
}) => {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const {
    activeSchoolId = 'default',
    currentSchool,
    platformLogo,
    currentUser,
    users = [],
    schoolPrincipal = '',
    classAdvisors = {},
    activeAcademicYear = '2025-2026',
    categories = [],
    tasks = {},
    evaluations = {},
    behaviorLog = [],
    getBehaviorScore,
    devCardData,
    devCardConfig,
    assignments = [],
    hwProgress = {},
    gkProgress = {},
    hafizlikStudents = [],
    rahleClasses = {},
    rahleOnlyStudents = [],
    classes = {},
  } = state || {};

  const activeProjects: string[] = useMemo(() => {
    if (Array.isArray(currentSchool?.activeProjects) && currentSchool.activeProjects.length > 0) {
      return currentSchool.activeProjects;
    }
    return ['arif', 'alim', 'pusula', 'rahle'];
  }, [currentSchool]);

  const hasArif = activeProjects.includes('arif');
  const hasAlim = activeProjects.includes('alim');
  const hasPusula = activeProjects.includes('pusula');
  const hasRahle = activeProjects.includes('rahle');

  const resolvedClassName = useMemo(() => {
    if (className) return className;
    if (portfolioData?.classLevel) return portfolioData.classLevel;
    for (const [cls, list] of Object.entries(classes || {})) {
      if (Array.isArray(list) && list.some((s) => isSameStudent(String(s), studentName))) {
        return cls;
      }
    }
    return '';
  }, [className, portfolioData?.classLevel, classes, studentName]);

  const parsedIdentity = useMemo(() => stripStudentNumber(studentName), [studentName]);
  const displayStudentNo = parsedIdentity.no || portfolioData?.studentNo || '';
  const displayStudentName = parsedIdentity.name || studentName;
  const displayClassLabel = resolvedClassName ? formatClassLabel(resolvedClassName) : '-';

  const advisorTeacherName = useMemo(() => {
    const clsStr = String(resolvedClassName || '');
    if (clsStr && classAdvisors?.[clsStr]) {
      return classAdvisors[clsStr];
    }
    const cleanCls = clsStr.replace('_', '');
    if (cleanCls && classAdvisors?.[cleanCls]) {
      return classAdvisors[cleanCls];
    }
    return currentUser?.name || 'Sınıf Öğretmeni';
  }, [resolvedClassName, classAdvisors, currentUser?.name]);

  const defaultTeacherNote = useMemo(() => {
    const pos = String(portfolioData?.obsPositive || '').trim();
    const guid = String(portfolioData?.guidanceNotes || '').trim();
    if (pos && guid) return `${pos} ${guid}`.slice(0, 320);
    if (pos) return pos.slice(0, 320);
    if (guid) return guid.slice(0, 320);
    return `${displayStudentName} öğrencimizin dönem içi akademik, değerler eğitimi ve beceri gelişimi düzenli olarak takip edilmektedir. Ev ortamında günlük okuma ve düzenli tekrar alışkanlığının desteklenmesi başarısını daha da güçlendirecektir.`;
  }, [portfolioData?.obsPositive, portfolioData?.guidanceNotes, displayStudentName]);

  const [teacherNote, setTeacherNote] = useState(defaultTeacherNote);
  const [showNoteEditor, setShowNoteEditor] = useState(false);

  useEffect(() => {
    setTeacherNote(defaultTeacherNote);
  }, [defaultTeacherNote, studentName]);

  const matchedStudentUser = useMemo(() => {
    const safeUsers = toSafeArray<any>(users);
    return (
      safeUsers.find(
        (u: any) =>
          u &&
          (isSameStudent(u.name || u.fullName || '', studentName) ||
            isSameStudent(u.username || '', studentName))
      ) || null
    );
  }, [users, studentName]);

  // Determine strictly whether this student belongs to Rahle / Hafızlık
  const isStudentInRahle = useMemo(
    () =>
      isStudentEnrolledInRahle({
        studentName,
        studentUser: matchedStudentUser,
        hafizlikStudents,
        rahleOnlyStudents,
        rahleClasses,
        activeProjects,
      }),
    [studentName, matchedStudentUser, hafizlikStudents, rahleOnlyStudents, rahleClasses, activeProjects]
  );

  // 1) ARİF Summary (synchronous from state, defensively handling object maps & arrays)
  const arifSummary = useMemo(() => {
    const studentUserId = matchedStudentUser?.id || null;

    // Values & Task Evaluations (normalized across aliases & Unicode variants)
    const studentEvals = getStudentEvaluationRecord(evaluations, studentName);

    let totalEvaluated = 0;
    let totalDone = 0;
    let totalScoreSum = 0;
    const categoryStats: { name: string; pct: number; avg: number; count: number }[] = [];

    toSafeArray<string>(categories).forEach((cat: string) => {
      const catTasks = toSafeArray<any>(tasks?.[cat]);
      const catEvals = getCategoryEvaluations(studentEvals, cat);
      let catEvalCount = 0;
      let catDoneCount = 0;
      let catScoreSum = 0;

      if (catTasks.length > 0) {
        catTasks.forEach((_: any, idx: number) => {
          const ev = catEvals[idx] ?? catEvals[String(idx)];
          if (ev && ev.status !== undefined && ev.status !== null && ev.status !== '') {
            catEvalCount++;
            if (ev.status === 'YAPTI' || ev.status === true) catDoneCount++;
            catScoreSum += Number(ev.score) || 1;
          }
        });
      } else if (catEvals && typeof catEvals === 'object') {
        Object.values(catEvals).forEach((ev: any) => {
          if (ev && ev.status !== undefined && ev.status !== null && ev.status !== '') {
            catEvalCount++;
            if (ev.status === 'YAPTI' || ev.status === true) catDoneCount++;
            catScoreSum += Number(ev.score) || 1;
          }
        });
      }

      if (catEvalCount > 0) {
        totalEvaluated += catEvalCount;
        totalDone += catDoneCount;
        totalScoreSum += catScoreSum;
        categoryStats.push({
          name: cat,
          pct: Math.round((catDoneCount / catEvalCount) * 100),
          avg: Number((catScoreSum / catEvalCount).toFixed(1)),
          count: catEvalCount,
        });
      }
    });

    const evalCompletionPct = totalEvaluated > 0 ? Math.round((totalDone / totalEvaluated) * 100) : null;
    const evalAvgScore = totalEvaluated > 0 ? Number((totalScoreSum / totalEvaluated).toFixed(1)) : null;

    // Behavior summary + latest 5 entries
    const safeBehaviorLogs = toSafeArray<any>(behaviorLog).filter(
      (log: any) => log && !log.isDeleted && (!log.student || isSameStudent(log.student, studentName))
    );
    let positiveBehaviors = 0;
    let warningBehaviors = 0;
    safeBehaviorLogs.forEach((log: any) => {
      const cardId = String(log.cardId || '');
      const pts = Number(log.score ?? log.points ?? 0);
      if (cardId === 'white' || cardId === 'green' || cardId === 'struggle_pos' || pts > 0) {
        positiveBehaviors++;
      } else if (cardId === 'yellow' || cardId === 'red' || cardId === 'struggle_neg' || pts < 0) {
        warningBehaviors++;
      }
    });

    const recentBehaviors = [...safeBehaviorLogs]
      .sort((a: any, b: any) =>
        String(b.date || b.createdAt || '').localeCompare(String(a.date || a.createdAt || ''))
      )
      .slice(0, 5)
      .map((log: any, idx: number) => {
        const cardId = String(log.cardId || '');
        const pts = Number(log.score ?? log.points ?? 0);
        const isPositive = cardId === 'white' || cardId === 'green' || cardId === 'struggle_pos' || pts > 0;
        const isWarning = cardId === 'yellow' || cardId === 'red' || cardId === 'struggle_neg' || pts < 0;
        return {
          id: String(log.id || `beh_${idx}`),
          date: formatDateTrShort(log.date || log.createdAt),
          text: String(log.reason || log.description || log.label || log.category || 'Davranış kaydı'),
          points: pts,
          isPositive,
          isWarning,
          teacherName: String(log.teacherName || log.addedBy || '').trim(),
        };
      });

    let behaviorScore = 0;
    if (typeof getBehaviorScore === 'function') {
      try {
        behaviorScore = Number(getBehaviorScore()) || 0;
      } catch {
        behaviorScore = 0;
      }
    } else if (typeof getBehaviorScore === 'number' && Number.isFinite(getBehaviorScore)) {
      behaviorScore = getBehaviorScore;
    }

    // DevCard total score & title
    const activities = toSafeArray<any>(devCardData?.activities);
    const devLevels = toSafeArray<any>(devCardConfig?.levels);
    const devRubrics = toSafeArray<any>(devCardConfig?.rubrics);
    const devCardScore = activities.reduce((acc: number, act: any) => {
      const level = devLevels.find((l: any) => String(l.id) === String(act?.levelId));
      const rubric = devRubrics.find((r: any) => String(r.id) === String(act?.rubricId));
      const pts = act?.score || (level?.score || 0) * (rubric?.multiplier || 0);
      return acc + (Number(pts) || 0);
    }, 0);
    const sortedTitles = [...toSafeArray<any>(devCardConfig?.titles)].sort(
      (a: any, b: any) => (b?.minScore || 0) - (a?.minScore || 0)
    );
    const currentTitle =
      sortedTitles.find((t: any) => devCardScore >= (t?.minScore || 0))?.name ||
      (devCardScore > 0 ? 'Gelişim Yolcusu' : '');

    // Homework completion (supports both map hwProgress[`${studentId}_${assignmentId}`] and array records)
    const normCls = normalizeClassToken(resolvedClassName);
    const safeAssignments = toSafeArray<any>(assignments);
    const hwProgressMap =
      hwProgress && typeof hwProgress === 'object' && !Array.isArray(hwProgress) ? hwProgress : {};
    const hwProgressList = toSafeArray<any>(hwProgress);

    const assignmentMatchesStudent = (a: any) => {
      if (!a) return false;
      if (a.targetType === 'student' || a.targetStudent) {
        const target = String(a.targetStudent || '');
        if (!target) return false;
        if (studentUserId && target === String(studentUserId)) return true;
        if (matchedStudentUser?.username && normalizeClassToken(matchedStudentUser.username) === normalizeClassToken(target)) return true;
        return isSameStudent(target, studentName);
      }
      if (Array.isArray(a.classes) && a.classes.length > 0) {
        return Boolean(normCls && a.classes.some((c: any) => normalizeClassToken(c) === normCls));
      }
      if (a.targetType === 'class' || a.targetClass || a.className) {
        const aCls = normalizeClassToken(a.targetClass || a.className);
        return Boolean(normCls && aCls && aCls === normCls);
      }
      return false;
    };

    const isKelimeType = (a: any) =>
      a?.type === 'kelime' ||
      a?.type === 'kelimelik' ||
      (!a?.type && ((Array.isArray(a?.words) && a.words.length > 0) || Boolean(a?.questions?.[0]?.word)));

    const regularAssignments = safeAssignments.filter(
      (a: any) => a && !isKelimeType(a) && assignmentMatchesStudent(a)
    );

    const matchesStudentProgress = (p: any) => {
      if (!p) return false;
      const pUid = String(p.userId || p.studentId || '').trim();
      if (studentUserId && pUid === String(studentUserId)) return true;
      if (matchedStudentUser?.username && pUid === String(matchedStudentUser.username)) return true;
      const pName = p.userName || p.studentName || p.student || '';
      return isSameStudent(pName, studentName) || isSameStudent(pUid, studentName);
    };

    const findHwProg = (assignmentId: string) => {
      if (studentUserId && hwProgressMap[`${studentUserId}_${assignmentId}`]) {
        return hwProgressMap[`${studentUserId}_${assignmentId}`];
      }
      if (matchedStudentUser?.username && hwProgressMap[`${matchedStudentUser.username}_${assignmentId}`]) {
        return hwProgressMap[`${matchedStudentUser.username}_${assignmentId}`];
      }
      return hwProgressList.find(
        (p: any) =>
          p &&
          String(p.homeworkId || p.assignmentId || '') === String(assignmentId) &&
          matchesStudentProgress(p)
      );
    };

    let hwDone = 0;
    let hwTotalCorrect = 0;
    let hwTotalIncorrect = 0;
    regularAssignments.forEach((a: any) => {
      const found = findHwProg(String(a.id));
      if (found && (found.completed || found.status === 'completed' || Number(found.score) >= 0)) {
        hwDone++;
      }
      if (found) {
        hwTotalCorrect += Number(found.correctCount) || 0;
        hwTotalIncorrect += Number(found.incorrectCount) || 0;
      }
    });

    const hwTotal = regularAssignments.length;
    const hwRate = hwTotal > 0 ? Math.round((hwDone / hwTotal) * 100) : null;
    const hwAnsweredSum = hwTotalCorrect + hwTotalIncorrect;
    const hwCorrectPct = hwAnsweredSum > 0 ? Math.round((hwTotalCorrect / hwAnsweredSum) * 100) : null;
    const hwIncorrectPct = hwAnsweredSum > 0 ? Math.round((hwTotalIncorrect / hwAnsweredSum) * 100) : null;

    // Kelimelik & Genel Kültür (used in ALİM)
    const kelimelikAssignments = safeAssignments.filter(
      (a: any) => a && isKelimeType(a) && assignmentMatchesStudent(a)
    );
    const studentKelimelikRecords: any[] = [];
    kelimelikAssignments.forEach((a: any) => {
      const rec = findHwProg(String(a.id));
      if (rec) studentKelimelikRecords.push(rec);
    });
    const kelimelikScoreVals = studentKelimelikRecords
      .map((r: any) => {
        if (typeof r?.score === 'number' && Number.isFinite(r.score)) return r.score;
        const c = Number(r?.correctCount || 0);
        const i = Number(r?.incorrectCount || 0);
        if (c + i > 0) return Math.round((c / (c + i)) * 100);
        if (r?.completed) return 100;
        return null;
      })
      .filter((v): v is number => v !== null);
    const kelimelikAvgScore =
      kelimelikScoreVals.length > 0
        ? Math.round(kelimelikScoreVals.reduce((acc, v) => acc + v, 0) / kelimelikScoreVals.length)
        : null;

    const studentGk = toSafeArray<any>(gkProgress).filter((p: any) => matchesStudentProgress(p));
    const gkAvgScore =
      studentGk.length > 0
        ? Math.round(
            studentGk.reduce((acc: number, r: any) => acc + (Number(r?.score) || 0), 0) / studentGk.length
          )
        : null;

    const sortedCategories = [...categoryStats].sort((a, b) => b.pct - a.pct);

    return {
      totalEvaluated,
      totalDone,
      evalCompletionPct,
      evalAvgScore,
      topCategories: sortedCategories.slice(0, 3),
      allCategories: sortedCategories,
      behaviorScore,
      positiveBehaviors,
      warningBehaviors,
      recentBehaviors,
      devCardScore,
      currentTitle,
      activitiesCount: activities.length,
      hwTotal,
      hwDone,
      hwRate,
      hwTotalCorrect,
      hwTotalIncorrect,
      hwCorrectPct,
      hwIncorrectPct,
      kelimelikCount: studentKelimelikRecords.length,
      kelimelikAvgScore,
      gkCount: studentGk.length,
      gkAvgScore,
    };
  }, [
    matchedStudentUser,
    evaluations,
    studentName,
    categories,
    tasks,
    behaviorLog,
    getBehaviorScore,
    devCardData,
    devCardConfig,
    assignments,
    hwProgress,
    gkProgress,
    resolvedClassName,
  ]);

  // Extra portfolio details (interests, skills, ratings, speech, observations)
  const portfolioExtras = useMemo(() => {
    const p = portfolioData || {};
    const profileItems = [
      { label: 'İlgi Alanları', value: p.interest },
      { label: 'En Başarılı Ders', value: p.bestSubject },
      { label: 'Öğrenme Stili', value: p.learningStyle },
      { label: 'Çoklu Zeka', value: p.multiIntelligence },
      { label: 'Hobiler / Hassasiyetler', value: p.hobbiesAndPhobias },
      { label: 'Eğitim & Sertifikalar', value: p.trainingsAndCertificates },
      { label: 'Müzik Yeteneği', value: p.skillMusic },
      { label: 'Resim Yeteneği', value: p.skillArt },
      { label: 'Spor Yeteneği', value: p.skillSports },
      { label: 'El Becerisi', value: p.skillHand },
      { label: 'Şiir ve Kompozisyon Yeteneği', value: p.skillPoetry },
    ].filter((item) => hasNonEmptyText(item.value));

    const ratingsObj = p.ratings && typeof p.ratings === 'object' ? p.ratings : {};
    const ratingsList = RATING_CRITERIA_ORDER.map((label) => ({
      label,
      score: Number(ratingsObj[label]) || 0,
    })).filter((item) => item.score > 0);
    const ratingsAvg =
      ratingsList.length > 0
        ? Number((ratingsList.reduce((acc, r) => acc + r.score, 0) / ratingsList.length).toFixed(1))
        : null;

    const speechMap = p.speechSkills && typeof p.speechSkills === 'object' ? p.speechSkills : {};
    const speechList = SPEECH_LANG_META.map(({ key, label }) => {
      const rec = speechMap[key] || {};
      const t1Dur = Number(rec.term1Duration) || 0;
      const t1Tot = Number(rec.term1TotalWords) || 0;
      const t1Unq = Number(rec.term1UniqueWords) || 0;
      const t2Dur = Number(rec.term2Duration) || 0;
      const t2Tot = Number(rec.term2TotalWords) || 0;
      const t2Unq = Number(rec.term2UniqueWords) || 0;
      const t1Wpm = t1Dur > 0 && t1Tot > 0 ? Math.round((t1Tot / t1Dur) * 60) : null;
      const t2Wpm = t2Dur > 0 && t2Tot > 0 ? Math.round((t2Tot / t2Dur) * 60) : null;
      const t1Div = t1Tot > 0 && t1Unq > 0 ? Math.round((t1Unq / t1Tot) * 100) : null;
      const t2Div = t2Tot > 0 && t2Unq > 0 ? Math.round((t2Unq / t2Tot) * 100) : null;
      const hasData = t1Wpm !== null || t2Wpm !== null;
      return { key, label, t1Wpm, t2Wpm, t1Div, t2Div, hasData };
    }).filter((s) => s.hasData);

    const hasReadingPages =
      Number(p.totalPageSum) > 0 || Number(p.term1Pages) > 0 || Number(p.term2Pages) > 0;

    return {
      profileItems,
      ratingsList,
      ratingsAvg,
      speechList,
      hasReadingPages,
      totalPageSum: Number(p.totalPageSum) || 0,
      calculatedWeeklyAvg: Number(p.calculatedWeeklyAvg) || 0,
      term1Pages: Number(p.term1Pages) || 0,
      term2Pages: Number(p.term2Pages) || 0,
      term1Wpm: Number(p.term1WordsPerMin) || 0,
      term2Wpm: Number(p.term2WordsPerMin) || 0,
      term1Comp: Number(p.term1Comprehension) || 0,
      term2Comp: Number(p.term2Comprehension) || 0,
      obsPositive: String(p.obsPositive || '').trim(),
      obsNegative: String(p.obsNegative || '').trim(),
      guidanceNotes: String(p.guidanceNotes || '').trim(),
    };
  }, [portfolioData]);

  // Yaşam Becerileri summary (optional prop)
  const yasamSummary = useMemo(() => {
    if (!yasamRecord) return null;
    const obsList = Object.values(yasamRecord.observations || {});
    const observedCount = obsList.length;
    const pekistirildiCount = obsList.filter((o) => isCompetencyPekistirildi(o)).length;
    const activeGoals = Array.isArray(yasamRecord.activeGoals) ? yasamRecord.activeGoals : [];
    const completedGoals = Array.isArray(yasamRecord.completedGoals) ? yasamRecord.completedGoals : [];
    if (observedCount === 0 && activeGoals.length === 0 && completedGoals.length === 0) return null;
    return {
      observedCount,
      pekistirildiCount,
      activeCount: activeGoals.length,
      completedCount: completedGoals.length,
      activeTitles: activeGoals.slice(0, 3).map((g) => g.competencyTitle || g.taskTitle),
    };
  }, [yasamRecord]);

  // Talebe Profili 360° summary (optional prop)
  const talebeSummary = useMemo(() => {
    if (!talebeRecord) return null;
    const metrics = calculateTalebeMetrics(talebeRecord);
    if (metrics.teacherRatedCount === 0 && metrics.weightedScore === null) return null;
    return metrics;
  }, [talebeRecord]);

  // 2) Remote data for ALİM (Hızlı Okuma, Edebiyat), PUSULA, RAHLE loaded on modal open
  const [remote, setRemote] = useState<RemoteReportData>({
    loading: false,
    hizliOkuma: null,
    edebiyat: null,
    pusula: null,
    rahle: null,
  });

  useEffect(() => {
    if (!isOpen || !studentName) return;
    let cancelled = false;

    const fetchCrossProjectData = async () => {
      setRemote((prev) => ({ ...prev, loading: true }));

      try {
        

        const schoolKey = activeSchoolId || 'default';

        // Parallel fetches only for active projects
        const [hoResult, edebiyatResult, pusulaResult, rahleResult] = await Promise.all([
          // A. ALİM - Hızlı Okuma
          hasAlim
            ? (async () => {
                try {
                  const colName =
                    schoolKey === 'default' ? 'hizli_okuma_records' : `hizli_okuma_records_${schoolKey}`;
                  const snap = await getDocs(collection(db, colName));
                  let matched: any = null;
                  snap.forEach((d) => {
                    const data = d.data() as any;
                    if (
                      data &&
                      (isSameStudent(data.studentName || '', studentName) ||
                        isSameStudent(d.id || '', studentName))
                    ) {
                      matched = data;
                    }
                  });
                  if (!matched) {
                    const { loadStoredRecordsMap } = await import('../../data/hizliOkumaService');
                    const localMap = loadStoredRecordsMap(schoolKey);
                    matched =
                      Object.values(localMap || {}).find((r: any) =>
                        isSameStudent(r.studentName || '', studentName)
                      ) || null;
                  }
                  if (matched && (Number(matched.currentWpm) > 0 || Number(matched.bestWpm) > 0)) {
                    return {
                      currentWpm: Number(matched.currentWpm) || 0,
                      bestWpm: Number(matched.bestWpm) || Number(matched.currentWpm) || 0,
                      avgComp: Number(matched.avgComp || matched.currentComp) || 0,
                      level: matched.level || 'Gelişiyor',
                      totalExercises: Number(matched.exerciseCounts?.total) || 0,
                      courseDay: Number(matched.courseDay) || 1,
                    };
                  }
                  // Fallback to PortfolioPanel's manual speed-reading fields if filled
                  const pWpm =
                    Number(portfolioData?.term2WordsPerMin) || Number(portfolioData?.term1WordsPerMin) || 0;
                  const pComp =
                    Number(portfolioData?.term2Comprehension) || Number(portfolioData?.term1Comprehension) || 0;
                  if (pWpm > 0) {
                    return {
                      currentWpm: pWpm,
                      bestWpm: Math.max(
                        Number(portfolioData?.term1WordsPerMin) || 0,
                        Number(portfolioData?.term2WordsPerMin) || 0
                      ),
                      avgComp: pComp,
                      level: pWpm >= 200 ? 'İyi' : pWpm >= 140 ? 'Orta' : 'Gelişiyor',
                      totalExercises: 0,
                      courseDay: 1,
                    };
                  }
                  return null;
                } catch {
                  return null;
                }
              })()
            : Promise.resolve(null),

          // B. ALİM - Edebiyat
          hasAlim
            ? (async () => {
                try {
                  const snap = await getDoc(doc(db, 'edebiyat_school_data', schoolKey));
                  const store = snap.exists() ? (snap.data() as any) : null;
                  const studentsMap = store?.students || {};
                  const matched: any = Object.values(studentsMap).find(
                    (rec: any) =>
                      rec &&
                      (isSameStudent(rec.studentName || '', studentName) ||
                        isSameStudent(rec.studentKey || '', studentName))
                  );
                  if (!matched) return null;
                  const worksVals = Object.values(matched.works || {}) as any[];
                  const memorizedCount = worksVals.filter((w) => w?.memorized).length;
                  const likedCount = worksVals.filter((w) => w?.liked).length;
                  const scenarioCount = worksVals.filter((w) => String(w?.scenarioText || '').trim()).length;
                  const creatives = Array.isArray(matched.creativeWorks) ? matched.creativeWorks : [];
                  const scores: number[] = [];
                  worksVals.forEach((w) => {
                    if (w?.scenarioReview?.totalScore) scores.push(Number(w.scenarioReview.totalScore));
                  });
                  creatives.forEach((c: any) => {
                    if (c?.review?.totalScore) scores.push(Number(c.review.totalScore));
                  });
                  const avgScore =
                    scores.length > 0
                      ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
                      : null;
                  return {
                    memorizedCount,
                    likedCount,
                    scenarioCount,
                    creativeCount: creatives.length,
                    avgScore,
                    badgesCount: Array.isArray(matched.earnedBadges) ? matched.earnedBadges.length : 0,
                  };
                } catch {
                  return null;
                }
              })()
            : Promise.resolve(null),

          // C. PUSULA - Reuse override from ParentPortalPanel if provided, else load single student
          hasPusula && pusulaDataOverride === undefined
            ? fetchSingleStudentPusulaData(schoolKey, studentName, matchedStudentUser?.id, {
                className: resolvedClassName || undefined,
                studentNo: displayStudentNo ? String(displayStudentNo) : undefined,
              }).catch(() => null)
            : Promise.resolve(null),

          // D. RAHLE - Hafızlık & Sure-Dua (STRICTLY only when student is enrolled in Rahle/Hafızlık)
          hasRahle && isStudentInRahle
            ? (async () => {
                try {
                  let rahleProf: RahleStudentProfile | null = null;
                  const perStuCol =
                    schoolKey === 'default' ? 'rahle_profiles' : `rahle_profiles_${schoolKey}`;
                  try {
                    const perSnap = await getDocs(collection(db, perStuCol));
                    perSnap.forEach((d) => {
                      const data = d.data() as any;
                      if (data && isSameStudent(data.studentName || '', studentName)) {
                        rahleProf = data as RahleStudentProfile;
                      }
                    });
                  } catch {
                    // fallback to legacy doc
                  }

                  if (!rahleProf) {
                    const legacySnap = await getDoc(doc(db, 'rahle_hafizlik', schoolKey));
                    if (legacySnap.exists() && legacySnap.data()?.profiles) {
                      const profilesObj = legacySnap.data().profiles as Record<string, RahleStudentProfile>;
                      const found = Object.entries(profilesObj).find(
                        ([k, p]) =>
                          isSameStudent(p?.studentName || '', studentName) ||
                          isSameStudent(k.split('_').slice(1).join('_'), studentName)
                      );
                      if (found) rahleProf = found[1];
                    }
                  }

                  // Sure-Dua board
                  let sureDuaDone = 0;
                  let sureDuaTotal = 46;
                  try {
                    const sdSnap = await getDoc(doc(db, 'rahle_sure_dua', schoolKey));
                    if (sdSnap.exists() && Array.isArray(sdSnap.data()?.students)) {
                      const sdList = sdSnap.data().students as SureDuaStudentRecord[];
                      const sdStudent = sdList.find((s) => isSameStudent(s.studentName || '', studentName));
                      if (sdStudent) {
                        const itemsObj = sdStudent.items || {};
                        sureDuaDone = Object.values(itemsObj).filter((it) => it?.completed).length;
                        const extraOpt = Array.isArray(sdStudent.assignedOptionalIds)
                          ? sdStudent.assignedOptionalIds.length
                          : 0;
                        sureDuaTotal = 46 + extraOpt;
                      }
                    }
                  } catch {
                    // ignore sure-dua fetch error
                  }

                  // Count memorized pages across cuzPageProgress (max 600)
                  let completedPages = 0;
                  if (rahleProf?.cuzPageProgress) {
                    Object.values(rahleProf.cuzPageProgress).forEach((pagesMap) => {
                      if (pagesMap && typeof pagesMap === 'object') {
                        Object.values(pagesMap).forEach((st) => {
                          if (st === 'ham' || st === 'has') completedPages++;
                        });
                      }
                    });
                  }

                  return {
                    isHafizlik: true,
                    kacinciDonuste: Number(rahleProf?.kacinciDonuste) || 1,
                    kacSayfaylaGidiyor: Number(rahleProf?.kacSayfaylaGidiyor) || 1,
                    hamSayisi: Number(rahleProf?.hamSayisi) || 0,
                    hasSayisi: Number(rahleProf?.hasSayisi) || 0,
                    completedPages,
                    status: rahleProf?.status || 'devam_ediyor',
                    sureDuaDone,
                    sureDuaTotal,
                  };
                } catch {
                  return null;
                }
              })()
            : Promise.resolve(null),
        ]);

        if (!cancelled) {
          setRemote({
            loading: false,
            hizliOkuma: hoResult,
            edebiyat: edebiyatResult,
            pusula: pusulaResult,
            rahle: rahleResult,
          });
        }
      } catch (err) {
        console.error('[ParentReportCardModal] Veri yükleme hatası:', err);
        if (!cancelled) {
          setRemote((prev) => ({ ...prev, loading: false }));
        }
      }
    };

    fetchCrossProjectData();
    return () => {
      cancelled = true;
    };
  }, [
    isOpen,
    studentName,
    activeSchoolId,
    hasAlim,
    hasPusula,
    hasRahle,
    isStudentInRahle,
    matchedStudentUser?.id,
    resolvedClassName,
    displayStudentNo,
    pusulaDataOverride === undefined,
    portfolioData?.term1WordsPerMin,
    portfolioData?.term2WordsPerMin,
    portfolioData?.term1Comprehension,
    portfolioData?.term2Comprehension,
  ]);

  const effectivePusula = pusulaDataOverride !== undefined ? pusulaDataOverride : remote.pusula;
  const showRahleSection = Boolean(hasRahle && isStudentInRahle);

  const todayFormatted = useMemo(
    () =>
      new Date().toLocaleDateString('tr-TR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      }),
    []
  );

  // Print using isolated hidden UTF-8 iframe (guarantees Turkish characters & single A4 fit without window.open)
  const handlePrint = () => {
    const el = sheetRef.current;
    if (!el) return;

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const docObj = iframe.contentWindow?.document;
    if (!docObj) {
      if (document.body.contains(iframe)) document.body.removeChild(iframe);
      return;
    }

    const styleTags = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
      .map((node) => node.outerHTML)
      .join('\n');

    const printCss = `
      @page { size: A4 portrait; margin: 8mm; }
      html, body {
        margin: 0 !important;
        padding: 0 !important;
        background: #ffffff !important;
        font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      .veli-karne-sheet {
        width: 100% !important;
        max-width: 100% !important;
        box-shadow: none !important;
        border: 1px solid #e2e8f0 !important;
        border-radius: 12px !important;
      }
      .karne-section {
        break-inside: avoid !important;
        page-break-inside: avoid !important;
      }
    `;

    docObj.open();
    docObj.write(
      `<!doctype html><html lang="tr"><head><meta charset="utf-8" /><title>Veli Bilgilendirme Karnesi - ${displayStudentName}</title>${styleTags}<style>${printCss}</style></head><body>${el.outerHTML}</body></html>`
    );
    docObj.close();

    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        if (document.body.contains(iframe)) document.body.removeChild(iframe);
      }, 1200);
    }, 350);
  };

  // Adaptive A4 PDF export: single page when compact, clean sliced multi-page A4 when detailed
  const handleDownloadPdf = async () => {
    const el = sheetRef.current;
    if (!el || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      const [{ toPng }, { jsPDF }] = await Promise.all([
        import('html-to-image'),
        import('jspdf'),
      ]);

      const dataUrl = await toPng(el, {
        cacheBust: true,
        backgroundColor: '#ffffff',
        pixelRatio: 2.2,
      });

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pageW = pdf.internal.pageSize.getWidth(); // 210mm
      const pageH = pdf.internal.pageSize.getHeight(); // 297mm
      const margin = 8;
      const maxW = pageW - margin * 2;
      const maxH = pageH - margin * 2 - 4; // reserve 4mm for subtle page number when multi-page

      const img = new Image();
      img.src = dataUrl;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Karne görseli hazırlanamadı'));
      });

      const fullWidthHeightMm = (img.height * maxW) / img.width;

      if (fullWidthHeightMm <= (pageH - margin * 2) * 1.15) {
        // Fits comfortably on a single A4 page
        const ratio = Math.min(maxW / img.width, (pageH - margin * 2) / img.height);
        const renderW = img.width * ratio;
        const renderH = img.height * ratio;
        const offsetX = (pageW - renderW) / 2;
        pdf.addImage(dataUrl, 'PNG', offsetX, margin, renderW, renderH, undefined, 'FAST');
      } else {
        // Multi-page A4 slicing at full readable width
        const sliceHeightPx = Math.floor((img.width * maxH) / maxW);
        const totalPages = Math.ceil(img.height / sliceHeightPx);
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');

        for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
          const sy = pageIdx * sliceHeightPx;
          const sh = Math.min(sliceHeightPx, img.height - sy);
          canvas.width = img.width;
          canvas.height = sh;
          if (ctx) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, sy, img.width, sh, 0, 0, img.width, sh);
          }
          const sliceUrl = canvas.toDataURL('image/png');
          const sliceHeightMm = (sh * maxW) / img.width;

          if (pageIdx > 0) pdf.addPage();
          pdf.addImage(sliceUrl, 'PNG', margin, margin, maxW, sliceHeightMm, undefined, 'FAST');
          pdf.setFontSize(8);
          pdf.setTextColor(148, 163, 184);
          pdf.text(`${displayStudentName} · Sayfa ${pageIdx + 1} / ${totalPages}`, pageW - margin, pageH - 4, {
            align: 'right',
          });
        }
      }

      const safeFile = normStudentIdentityStr(displayStudentName) || 'ogrenci';
      pdf.save(`Veli_Bilgilendirme_Karnesi_${safeFile}.pdf`);
      showToast?.('Veli Bilgilendirme Karnesi PDF olarak indirildi.', 'success');
    } catch (err) {
      console.error('[ParentReportCardModal] PDF error:', err);
      showToast?.('PDF oluşturulurken bir sorun oluştu. Yazdır seçeneğini kullanabilirsiniz.', 'error');
    } finally {
      setIsExportingPdf(false);
    }
  };

  if (!isOpen) return null;

  const schoolLogoUrl = currentSchool?.logo || platformLogo || '';
  const schoolTitle = currentSchool?.name || 'MaarifMerkezi Eğitim Kurumu';

  const visibleModulesLabel = [
    hasArif ? 'ARİF' : null,
    hasAlim ? 'ALİM' : null,
    hasPusula ? 'PUSULA' : null,
    showRahleSection ? 'RAHLE' : null,
  ]
    .filter(Boolean)
    .join(', ');

  const cardContent = (
      <div className={embedded ? "bg-slate-100/80 rounded-3xl border border-slate-200 w-full flex flex-col overflow-hidden" : "bg-slate-100 rounded-3xl shadow-2xl border border-slate-200 w-full max-w-[920px] max-h-[94dvh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"}>
        {/* Top Action Bar */}
        <div className="bg-white px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center">
              <FileText size={18} />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 leading-tight">
                Veli Bilgilendirme Karnesi {embedded ? '' : '(A4 Önizleme)'}
              </h3>
              <p className="text-[11px] font-medium text-slate-500">
                {displayStudentName} · {displayClassLabel} · Detaylı A4 PDF &amp; Yazdırma
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {!readOnlyNote && (
              <button
                type="button"
                onClick={() => setShowNoteEditor((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  showNoteEditor
                    ? 'bg-blue-50 text-blue-700 border-blue-200'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <PenLine size={14} />
                Öğretmen Notu Düzenle
              </button>
            )}

            <PrintButton
              onClick={handlePrint}
              disabled={remote.loading}
              label="Yazdır"
              title="Veli karnesini A4 olarak yazdır"
            />
            <PdfExportButton
              onClick={handleDownloadPdf}
              loading={isExportingPdf}
              disabled={remote.loading}
              label="PDF İndir"
              title="Veli karnesini A4 PDF olarak indir"
            />
            {!embedded && onClose && (
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-500 hover:text-slate-800 border border-slate-200 flex items-center justify-center transition-colors cursor-pointer"
                title="Kapat"
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Teacher Note Editor */}
        {!readOnlyNote && showNoteEditor && (
          <div className="bg-blue-50/70 border-b border-blue-100 px-5 py-3 shrink-0">
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[11px] font-black uppercase tracking-wider text-blue-800">
                Öğretmen Kısa Değerlendirme Notu (Karnede Görünür)
              </label>
              <span className="text-[11px] font-semibold text-blue-600 tabular-nums">
                {teacherNote.length} / 360 karakter
              </span>
            </div>
            <textarea
              value={teacherNote}
              onChange={(e) => setTeacherNote(e.target.value.slice(0, 360))}
              rows={2}
              placeholder="Veliye iletmek istediğiniz kısa değerlendirme ve öneri notunu yazın..."
              className="w-full bg-white border border-blue-200 rounded-xl px-3.5 py-2 text-xs font-medium text-slate-700 outline-none focus:border-blue-500 resize-none"
            />
          </div>
        )}

        {/* Scrollable A4 Preview Canvas */}
        <div className="flex-1 overflow-auto p-4 sm:p-6 flex justify-center">
          {remote.loading ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 flex flex-col items-center justify-center gap-3 w-full max-w-[794px] min-h-[360px]">
              <Loader2 size={28} className="animate-spin text-blue-600" />
              <p className="text-sm font-bold text-slate-700">Öğrencinin tüm proje verileri derleniyor...</p>
              <p className="text-xs text-slate-400">
                {visibleModulesLabel ? `${visibleModulesLabel} kayıtları kontrol ediliyor.` : 'Öğrenci kayıtları kontrol ediliyor.'}
              </p>
            </div>
          ) : (
            <div
              ref={sheetRef}
              className="veli-karne-sheet bg-white w-full max-w-[794px] rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-7 text-slate-800 flex flex-col gap-4"
              style={{ fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" }}
            >
              {/* A4 HEADER */}
              <div className="karne-section flex items-center justify-between gap-4 pb-3.5 border-b-2 border-slate-900">
                <div className="flex items-center gap-3.5 min-w-0">
                  {schoolLogoUrl ? (
                    <img
                      src={schoolLogoUrl}
                      alt={schoolTitle}
                      crossOrigin="anonymous"
                      className="w-12 h-12 rounded-xl object-contain bg-slate-50 border border-slate-200 p-1 shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                      <GraduationCap size={24} />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-[10px] font-black uppercase tracking-[0.14em] text-blue-700">
                      {schoolTitle}
                    </p>
                    <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight leading-tight">
                      VELİ BİLGİLENDİRME KARNESİ
                    </h1>
                    <p className="text-[11px] font-semibold text-slate-500">
                      {activeAcademicYear} Eğitim-Öğretim Yılı · Detaylı Bütüncül Gelişim Raporu
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="inline-block px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-600">
                    Düzenleme Tarihi
                  </span>
                  <p className="text-xs font-bold text-slate-900 mt-1 tabular-nums">{todayFormatted}</p>
                </div>
              </div>

              {/* STUDENT IDENTITY STRIP */}
              <div className="karne-section grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-slate-50 rounded-xl p-3 border border-slate-200/80">
                <div>
                  <span className="block text-[9px] font-black uppercase tracking-wider text-slate-400">
                    Öğrenci Adı Soyadı
                  </span>
                  <span className="text-sm font-black text-slate-900">{displayStudentName}</span>
                </div>
                <div>
                  <span className="block text-[9px] font-black uppercase tracking-wider text-slate-400">
                    Sınıfı / Şubesi
                  </span>
                  <span className="text-sm font-extrabold text-slate-800">{displayClassLabel}</span>
                </div>
                <div>
                  <span className="block text-[9px] font-black uppercase tracking-wider text-slate-400">
                    Okul No
                  </span>
                  <span className="text-sm font-extrabold text-slate-800 tabular-nums">
                    {displayStudentNo || '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-[9px] font-black uppercase tracking-wider text-slate-400">
                    Rehber / Sınıf Öğretmeni
                  </span>
                  <span className="text-xs font-extrabold text-slate-800 truncate block mt-0.5">
                    {advisorTeacherName}
                  </span>
                </div>
              </div>

              {/* PORTFOLIO PROFILE & TALENTS STRIP (Conditional) */}
              {portfolioExtras.profileItems.length > 0 && (
                <div className="karne-section rounded-xl border border-slate-200/90 bg-white overflow-hidden">
                  <div className="px-3.5 py-1.5 bg-slate-50 border-b border-slate-200/80 flex items-center gap-2">
                    <User size={13} className="text-slate-600" />
                    <h2 className="text-[11px] font-black uppercase tracking-wider text-slate-700">
                      Öğrenci Profili, İlgi Alanları &amp; Yetenekler
                    </h2>
                  </div>
                  <div className="p-3 grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2 text-[11px]">
                    {portfolioExtras.profileItems.map((item) => (
                      <div key={item.label} className="min-w-0">
                        <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-400">
                          {item.label}
                        </span>
                        <span className="font-semibold text-slate-800 break-words leading-snug">
                          {String(item.value)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 1. ARİF — Değerler, Davranış, Ödev, Tutum & Gelişim */}
              {hasArif && (
                <div className="karne-section rounded-xl border border-blue-200/80 bg-white overflow-hidden">
                  <div className="px-3.5 py-2 bg-blue-50/90 border-b border-blue-100 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-blue-600" />
                      <h2 className="text-xs font-black uppercase tracking-wider text-blue-900">
                        ARİF · Değerler, Davranış, Ödev &amp; Tutum Özeti
                      </h2>
                    </div>
                    <Heart size={13} className="text-blue-600" />
                  </div>
                  <div className="p-3.5 space-y-3 text-xs">
                    {/* Top KPIs */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                        <span className="block text-[9px] font-bold text-slate-400 uppercase">Değerler</span>
                        <div className="flex items-baseline gap-1.5 flex-wrap">
                          <span className="text-sm font-black text-blue-700 tabular-nums">
                            {arifSummary.evalCompletionPct !== null ? `%${arifSummary.evalCompletionPct}` : '—'}
                          </span>
                          <span className="text-[10px] font-bold text-amber-700 tabular-nums">
                            {arifSummary.evalAvgScore !== null ? `${arifSummary.evalAvgScore}/5` : '—/5'}
                          </span>
                        </div>
                        <span className="block text-[9px] font-semibold text-slate-500">
                          {arifSummary.totalEvaluated > 0
                            ? `${arifSummary.totalDone}/${arifSummary.totalEvaluated} görev`
                            : 'Henüz kayıt yok'}
                        </span>
                      </div>
                      <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                        <span className="block text-[9px] font-bold text-slate-400 uppercase">Davranış</span>
                        <span className="text-sm font-black text-slate-900 tabular-nums">
                          {arifSummary.behaviorScore >= 0 ? `+${arifSummary.behaviorScore}` : arifSummary.behaviorScore}
                        </span>
                        <span className="block text-[10px] font-semibold text-slate-500 tabular-nums">
                          {arifSummary.positiveBehaviors} olumlu · {arifSummary.warningBehaviors} uyarı
                        </span>
                      </div>
                      <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                        <span className="block text-[9px] font-bold text-slate-400 uppercase">Ödev Oranı</span>
                        <span className="text-sm font-black text-emerald-700 tabular-nums">
                          {arifSummary.hwRate !== null ? `%${arifSummary.hwRate}` : '—'}
                        </span>
                        <span className="block text-[10px] font-semibold text-slate-500 tabular-nums">
                          {arifSummary.hwTotal > 0 ? `${arifSummary.hwDone}/${arifSummary.hwTotal} ödev` : 'Kayıt yok'}
                          {arifSummary.hwCorrectPct !== null ? ` · D:%${arifSummary.hwCorrectPct}` : ''}
                        </span>
                      </div>
                      <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                        <span className="block text-[9px] font-bold text-slate-400 uppercase">Gelişim Kartı</span>
                        <span className="text-sm font-black text-indigo-700 tabular-nums">
                          {arifSummary.devCardScore} puan
                        </span>
                        <span className="block text-[10px] font-semibold text-slate-500 truncate">
                          {arifSummary.currentTitle || `${arifSummary.activitiesCount} etkinlik`}
                        </span>
                      </div>
                    </div>

                    {/* All evaluated value categories */}
                    {arifSummary.allCategories.length > 0 && (
                      <div className="pt-2 border-t border-slate-100 space-y-1.5">
                        <h3 className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                          Değerler Eğitimi Kategori Dağılımı ({arifSummary.allCategories.length} Kategori)
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
                          {arifSummary.allCategories.map((cat) => (
                            <div key={cat.name} className="space-y-0.5">
                              <div className="flex justify-between text-[10px] font-bold text-slate-600 gap-2">
                                <span className="truncate">{cat.name}</span>
                                <span className="tabular-nums shrink-0 flex items-center gap-1">
                                  <span className="text-blue-700">%{cat.pct}</span>
                                  <span className="text-slate-300">·</span>
                                  <span className="text-amber-700">{cat.avg}/5</span>
                                </span>
                              </div>
                              <div className="grid grid-cols-2 gap-1">
                                <div className="h-[4px] bg-blue-100 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-blue-500 rounded-full"
                                    style={{ width: `${Math.min(100, cat.pct)}%` }}
                                  />
                                </div>
                                <div className="h-[4px] bg-amber-100 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-amber-500 rounded-full"
                                    style={{ width: `${Math.min(100, Math.round((cat.avg / 5) * 100))}%` }}
                                  />
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Ders İçi Tutum Ratings (from Portfolio) */}
                    {portfolioExtras.ratingsList.length > 0 && (
                      <div className="pt-2 border-t border-slate-100 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <h3 className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                            Ders İçi Tutum Değerlendirmesi (1–5 Rubrik)
                          </h3>
                          {portfolioExtras.ratingsAvg !== null && (
                            <span className="text-[10px] font-extrabold text-blue-700 tabular-nums">
                              Ortalama: {portfolioExtras.ratingsAvg}/5
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {portfolioExtras.ratingsList.map((r) => (
                            <div key={r.label} className="bg-slate-50/80 border border-slate-100 rounded-lg px-2 py-1.5">
                              <div className="flex justify-between items-center text-[10px] font-bold text-slate-600 gap-1">
                                <span className="truncate">{r.label}</span>
                                <span className="text-slate-900 tabular-nums">{r.score}/5</span>
                              </div>
                              <div className="h-[4px] bg-slate-200 rounded-full overflow-hidden mt-1">
                                <div
                                  className={`h-full rounded-full ${
                                    r.score >= 4 ? 'bg-emerald-500' : r.score >= 3 ? 'bg-blue-500' : 'bg-amber-500'
                                  }`}
                                  style={{ width: `${Math.min(100, Math.round((r.score / 5) * 100))}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Yaşam Becerileri & Talebe Profili 360° Strips */}
                    {(yasamSummary || talebeSummary) && (
                      <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {yasamSummary && (
                          <div className="bg-emerald-50/60 border border-emerald-200/70 rounded-lg p-2.5 space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800">
                                Yaşam Becerileri
                              </span>
                              <span className="text-[10px] font-bold text-emerald-700 tabular-nums">
                                {yasamSummary.observedCount} gözlem · {yasamSummary.pekistirildiCount} pekiştirildi
                              </span>
                            </div>
                            <p className="text-[10px] text-slate-600 font-semibold">
                              Aktif hedef: {yasamSummary.activeCount} · Tamamlanan: {yasamSummary.completedCount}
                            </p>
                            {yasamSummary.activeTitles.length > 0 && (
                              <p className="text-[10px] text-slate-500 truncate">
                                Odak: {yasamSummary.activeTitles.join(', ')}
                              </p>
                            )}
                          </div>
                        )}
                        {talebeSummary && (
                          <div className="bg-blue-50/60 border border-blue-200/70 rounded-lg p-2.5 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-black uppercase tracking-wider text-blue-800">
                                Talebe Profili 360°
                              </span>
                              <span className="text-[10px] font-extrabold text-blue-900">
                                {talebeSummary.level.shortLabel} ({formatTrScore(talebeSummary.weightedScore)})
                              </span>
                            </div>
                            <p className="text-[10px] text-slate-600 font-semibold tabular-nums">
                              Öğretmen: {formatTrScore(talebeSummary.teacherAvg)} · Veli:{' '}
                              {formatTrScore(talebeSummary.parentScoreEffective)} · Öğrenci:{' '}
                              {formatTrScore(talebeSummary.studentScoreEffective)}
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Recent Behavior Logs */}
                    {arifSummary.recentBehaviors.length > 0 && (
                      <div className="pt-2 border-t border-slate-100 space-y-1.5">
                        <h3 className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                          Son Davranış Kayıtları
                        </h3>
                        <div className="divide-y divide-slate-100 border border-slate-100 rounded-lg overflow-hidden">
                          {arifSummary.recentBehaviors.map((b) => (
                            <div key={b.id} className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-[10px] bg-slate-50/40">
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className={`px-1.5 py-0.5 rounded font-black tabular-nums shrink-0 ${
                                    b.isPositive
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                      : b.isWarning
                                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                        : 'bg-slate-100 text-slate-600 border border-slate-200'
                                  }`}
                                >
                                  {b.points > 0 ? `+${b.points}` : b.points}
                                </span>
                                <span className="font-semibold text-slate-700 truncate">{b.text}</span>
                              </div>
                              <span className="text-slate-400 font-semibold tabular-nums shrink-0">{b.date}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 2. ALİM & RAHLE ROW */}
              {(hasAlim || showRahleSection) && (
                <div className={`karne-section grid gap-3 ${hasAlim && showRahleSection ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
                  {/* ALİM — Hızlı Okuma, Kelimelik, Edebiyat & Kitap Okuma */}
                  {hasAlim && (
                    <div className="rounded-xl border border-emerald-200/80 bg-white overflow-hidden flex flex-col">
                      <div className="px-3.5 py-2 bg-emerald-50/90 border-b border-emerald-100 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-emerald-600" />
                          <h2 className="text-xs font-black uppercase tracking-wider text-emerald-900">
                            ALİM · Okuma, Kelimelik &amp; Edebiyat
                          </h2>
                        </div>
                        <BookOpen size={13} className="text-emerald-600" />
                      </div>
                      <div className="p-3.5 space-y-2.5 text-xs flex-1">
                        <div className="grid grid-cols-3 gap-2">
                          <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                            <span className="block text-[9px] font-bold text-slate-400 uppercase">Hızlı Okuma</span>
                            <span className="text-sm font-black text-emerald-700 tabular-nums">
                              {remote.hizliOkuma ? `${remote.hizliOkuma.currentWpm}` : '—'}
                            </span>
                            <span className="block text-[10px] font-semibold text-slate-500">
                              {remote.hizliOkuma ? `K/dk · %${remote.hizliOkuma.avgComp}` : 'Ölçüm yok'}
                            </span>
                          </div>
                          <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                            <span className="block text-[9px] font-bold text-slate-400 uppercase">Kelimelik</span>
                            <span className="text-sm font-black text-slate-900 tabular-nums">
                              {arifSummary.kelimelikAvgScore !== null ? `%${arifSummary.kelimelikAvgScore}` : '—'}
                            </span>
                            <span className="block text-[10px] font-semibold text-slate-500 tabular-nums">
                              {arifSummary.kelimelikCount > 0 ? `${arifSummary.kelimelikCount} çalışma` : 'Kayıt yok'}
                            </span>
                          </div>
                          <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                            <span className="block text-[9px] font-bold text-slate-400 uppercase">Edebiyat</span>
                            <span className="text-sm font-black text-teal-700 tabular-nums">
                              {remote.edebiyat ? `${remote.edebiyat.memorizedCount}` : '—'}
                            </span>
                            <span className="block text-[10px] font-semibold text-slate-500 tabular-nums">
                              {remote.edebiyat ? `ezber · ${remote.edebiyat.creativeCount} eser` : 'Çalışma yok'}
                            </span>
                          </div>
                        </div>

                        <div className="pt-1.5 border-t border-slate-100 text-[10.5px] text-slate-600 space-y-1">
                          {remote.hizliOkuma && (
                            <p className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-500">Seviye / En İyi Hız:</span>
                              <span className="font-bold text-slate-800 tabular-nums">
                                {remote.hizliOkuma.level} · {remote.hizliOkuma.bestWpm} K/dk
                                {remote.hizliOkuma.totalExercises > 0 ? ` (${remote.hizliOkuma.totalExercises} egz.)` : ''}
                              </span>
                            </p>
                          )}
                          {(portfolioExtras.term1Wpm > 0 || portfolioExtras.term2Wpm > 0) && (
                            <p className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-500">Dönem Okuma Hızı:</span>
                              <span className="font-bold text-slate-800 tabular-nums">
                                {portfolioExtras.term1Wpm > 0 ? `1.D: ${portfolioExtras.term1Wpm} K/dk` : ''}
                                {portfolioExtras.term1Wpm > 0 && portfolioExtras.term2Wpm > 0 ? ' · ' : ''}
                                {portfolioExtras.term2Wpm > 0 ? `2.D: ${portfolioExtras.term2Wpm} K/dk` : ''}
                              </span>
                            </p>
                          )}
                          {portfolioExtras.hasReadingPages && (
                            <p className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-500">Kitap Okuma Toplamı:</span>
                              <span className="font-bold text-slate-800 tabular-nums">
                                {portfolioExtras.totalPageSum > 0
                                  ? `${portfolioExtras.totalPageSum} sayfa`
                                  : `1.D: ${portfolioExtras.term1Pages} / 2.D: ${portfolioExtras.term2Pages} syf`}
                                {portfolioExtras.calculatedWeeklyAvg > 0
                                  ? ` (Haft. ${Math.round(portfolioExtras.calculatedWeeklyAvg)} syf)`
                                  : ''}
                              </span>
                            </p>
                          )}
                          {arifSummary.gkCount > 0 && (
                            <p className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-500">Genel Kültür:</span>
                              <span className="font-bold text-slate-800 tabular-nums">
                                {arifSummary.gkCount} etkinlik · Ort. %{arifSummary.gkAvgScore}
                              </span>
                            </p>
                          )}
                          {remote.edebiyat && (
                            <p className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-500">Edebiyat Katılımı:</span>
                              <span className="font-bold text-slate-800 tabular-nums">
                                {remote.edebiyat.scenarioCount} senaryo · {remote.edebiyat.badgesCount} rozet
                                {remote.edebiyat.avgScore !== null ? ` · Ort. %${remote.edebiyat.avgScore}` : ''}
                              </span>
                            </p>
                          )}
                          {portfolioExtras.speechList.length > 0 && (
                            <div className="pt-1.5 mt-1 border-t border-slate-100 space-y-0.5">
                              <span className="block text-[9px] font-black uppercase tracking-wider text-slate-400">
                                Konuşma Becerileri (Akıcılık &amp; Kelime Çeşitliliği)
                              </span>
                              {portfolioExtras.speechList.map((sp) => (
                                <p key={sp.key} className="flex items-center justify-between gap-2 text-[10px]">
                                  <span className="font-semibold text-slate-500">{sp.label}:</span>
                                  <span className="font-bold text-slate-800 tabular-nums">
                                    {sp.t1Wpm !== null ? `1.D ${sp.t1Wpm} K/dk (%${sp.t1Div ?? '-'})` : ''}
                                    {sp.t1Wpm !== null && sp.t2Wpm !== null ? ' · ' : ''}
                                    {sp.t2Wpm !== null ? `2.D ${sp.t2Wpm} K/dk (%${sp.t2Div ?? '-'})` : ''}
                                  </span>
                                </p>
                              ))}
                            </div>
                          )}
                          {!remote.hizliOkuma &&
                            !remote.edebiyat &&
                            !portfolioExtras.hasReadingPages &&
                            arifSummary.gkCount === 0 &&
                            portfolioExtras.speechList.length === 0 && (
                              <p className="text-slate-400 italic">
                                Hızlı Okuma, Kitap Okuma ve Edebiyat etkinlikleri tamamlandıkça veriler burada otomatik güncellenir.
                              </p>
                            )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* RAHLE — STRICTLY only for Rahle / Hafızlık students */}
                  {showRahleSection && (
                    <div className="rounded-xl border border-amber-200/80 bg-white overflow-hidden flex flex-col">
                      <div className="px-3.5 py-2 bg-amber-50/90 border-b border-amber-100 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-amber-600" />
                          <h2 className="text-xs font-black uppercase tracking-wider text-amber-900">
                            RAHLE · Hafızlık &amp; Sure-Dua İlerlemesi
                          </h2>
                        </div>
                        <Sparkles size={13} className="text-amber-600" />
                      </div>
                      <div className="p-3.5 space-y-2.5 text-xs flex-1">
                        {remote.rahle ? (
                          <>
                            <div className="grid grid-cols-3 gap-2">
                              <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                                <span className="block text-[9px] font-bold text-slate-400 uppercase">Dönüş / Hız</span>
                                <span className="text-sm font-black text-amber-700 tabular-nums">
                                  {remote.rahle.kacinciDonuste}. Dönüş
                                </span>
                                <span className="block text-[10px] font-semibold text-slate-500 tabular-nums">
                                  {remote.rahle.kacSayfaylaGidiyor} sayfa/gün
                                </span>
                              </div>
                              <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                                <span className="block text-[9px] font-bold text-slate-400 uppercase">Ham / Has</span>
                                <span className="text-sm font-black text-slate-900 tabular-nums">
                                  {remote.rahle.hamSayisi} / {remote.rahle.hasSayisi}
                                </span>
                                <span className="block text-[10px] font-semibold text-slate-500 tabular-nums">
                                  {remote.rahle.completedPages}/600 sayfa
                                </span>
                              </div>
                              <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                                <span className="block text-[9px] font-bold text-slate-400 uppercase">Sure &amp; Dua</span>
                                <span className="text-sm font-black text-emerald-700 tabular-nums">
                                  %{Math.round((remote.rahle.sureDuaDone / Math.max(1, remote.rahle.sureDuaTotal)) * 100)}
                                </span>
                                <span className="block text-[10px] font-semibold text-slate-500 tabular-nums">
                                  {remote.rahle.sureDuaDone}/{remote.rahle.sureDuaTotal} tamam
                                </span>
                              </div>
                            </div>

                            <div className="space-y-1 pt-1 border-t border-slate-100">
                              <div className="flex justify-between text-[10px] font-bold text-slate-600">
                                <span>Kur&apos;an-ı Kerim Sayfa İlerlemesi</span>
                                <span className="tabular-nums text-amber-700">
                                  %{Math.min(100, Math.round((remote.rahle.completedPages / 600) * 100))}
                                </span>
                              </div>
                              <div className="h-[4px] bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-amber-500 rounded-full"
                                  style={{
                                    width: `${Math.min(100, Math.round((remote.rahle.completedPages / 600) * 100))}%`,
                                  }}
                                />
                              </div>
                            </div>
                          </>
                        ) : (
                          <p className="text-[11px] text-slate-400 italic py-2">
                            Hafızlık ve Sure-Dua takip verileri girildikçe bu alanda otomatik olarak yer alacaktır.
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 3. PUSULA — Full-Width Practice Exam & Written Exam Section */}
              {hasPusula && (
                <div className="karne-section rounded-xl border border-purple-200/80 bg-white overflow-hidden">
                  <div className="px-3.5 py-2 bg-purple-50/90 border-b border-purple-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-purple-600" />
                      <h2 className="text-xs font-black uppercase tracking-wider text-purple-900">
                        PUSULA · Deneme Sınavları, Yazılı Sonuçları &amp; Akademik Hedef
                      </h2>
                    </div>
                    <Compass size={13} className="text-purple-600 shrink-0" />
                  </div>
                  <div className="p-3.5 space-y-3 text-xs">
                    {effectivePusula ? (
                      <>
                        {/* Pusula KPI Strip */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                            <span className="block text-[9px] font-bold text-slate-400 uppercase">Son Deneme</span>
                            <span className="text-sm font-black text-purple-700 tabular-nums">
                              {effectivePusula.latestExam
                                ? `${Number(effectivePusula.latestExam.totalNet).toFixed(2).replace('.', ',')} Net`
                                : '—'}
                            </span>
                            <span className="block text-[9.5px] font-semibold text-slate-500 truncate">
                              {effectivePusula.latestExam?.score
                                ? `${Number(effectivePusula.latestExam.score).toFixed(1).replace('.', ',')} puan`
                                : `${effectivePusula.exams.length} deneme girildi`}
                            </span>
                          </div>
                          <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                            <span className="block text-[9px] font-bold text-slate-400 uppercase">Deneme Ortalaması</span>
                            <span className="text-sm font-black text-slate-900 tabular-nums">
                              {effectivePusula.averageNet !== null
                                ? `${effectivePusula.averageNet.toFixed(2).replace('.', ',')} Net`
                                : '—'}
                            </span>
                            <span className="block text-[9.5px] font-semibold text-slate-500 tabular-nums">
                              {effectivePusula.averageScore !== null
                                ? `Ort. ${effectivePusula.averageScore.toFixed(1).replace('.', ',')} p`
                                : `${effectivePusula.exams.length} sınav`}
                            </span>
                          </div>
                          <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                            <span className="block text-[9px] font-bold text-slate-400 uppercase">Yazılı Ortalaması</span>
                            <span className="text-sm font-black text-indigo-700 tabular-nums">
                              {effectivePusula.writtenAverage !== null
                                ? `${effectivePusula.writtenAverage.toFixed(1).replace('.', ',')} Puan`
                                : '—'}
                            </span>
                            <span className="block text-[9.5px] font-semibold text-slate-500 tabular-nums">
                              {effectivePusula.writtenExams.length} yazılı sınav
                            </span>
                          </div>
                          <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                            <span className="block text-[9px] font-bold text-slate-400 uppercase">Haftalık Plan</span>
                            {effectivePusula.planTotal > 0 ? (
                              <>
                                <span className="text-sm font-black text-emerald-700 tabular-nums">
                                  %{Math.round((effectivePusula.planCompleted / effectivePusula.planTotal) * 100)}
                                </span>
                                <span className="block text-[9.5px] font-semibold text-slate-500 tabular-nums">
                                  {effectivePusula.planCompleted}/{effectivePusula.planTotal} görev tamam
                                </span>
                              </>
                            ) : (
                              <>
                                <span className="text-sm font-black text-slate-900 tabular-nums">
                                  {effectivePusula.weeklyQuestionGoal || 0} Soru
                                </span>
                                <span className="block text-[9.5px] font-semibold text-slate-500">Haftalık hedef</span>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Target School Row */}
                        {(effectivePusula.targetSchool || effectivePusula.targetScoreOrNet || effectivePusula.currentCategory) && (
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-2.5 py-1.5 rounded-lg bg-purple-50/60 border border-purple-100 text-[10.5px]">
                            {effectivePusula.targetSchool && (
                              <span className="inline-flex items-center gap-1 font-bold text-purple-900">
                                <Target size={11} className="text-purple-600" />
                                Hedef: {effectivePusula.targetSchool}
                              </span>
                            )}
                            {effectivePusula.targetScoreOrNet && (
                              <span className="font-semibold text-purple-800">
                                Hedef Puan/Net: {effectivePusula.targetScoreOrNet}
                              </span>
                            )}
                            {effectivePusula.currentCategory && (
                              <span className="font-semibold text-slate-600">
                                Düzey: {effectivePusula.currentCategory}
                              </span>
                            )}
                          </div>
                        )}

                        {/* Practice Exams Results Table */}
                        {effectivePusula.exams.length > 0 && (
                          <div className="space-y-1.5">
                            <h3 className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                              Deneme Sınavı Sonuçları (Son {Math.min(8, effectivePusula.exams.length)} Sınav)
                            </h3>
                            <div className="overflow-x-auto rounded-lg border border-slate-200">
                              <table className="w-full text-[10px] border-collapse">
                                <thead>
                                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-black">
                                    <th className="py-1.5 px-2 text-left">Tarih</th>
                                    <th className="py-1.5 px-2 text-left">Sınav Adı</th>
                                    <th className="py-1.5 px-2 text-left">Tür</th>
                                    <th className="py-1.5 px-2 text-right">Net</th>
                                    <th className="py-1.5 px-2 text-right">Puan</th>
                                    <th className="py-1.5 px-2 text-left">Ders Netleri</th>
                                    <th className="py-1.5 px-2 text-left">Derece</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {effectivePusula.exams.slice(0, 8).map((exam, idx, arr) => {
                                    const prevExam = arr[idx + 1];
                                    const delta =
                                      prevExam && Number.isFinite(Number(exam.totalNet)) && Number.isFinite(Number(prevExam.totalNet))
                                        ? Number((Number(exam.totalNet) - Number(prevExam.totalNet)).toFixed(2))
                                        : null;
                                    return (
                                      <tr key={exam.id || `${exam.name}_${idx}`} className="hover:bg-slate-50/70">
                                        <td className="py-1.5 px-2 text-slate-500 font-semibold tabular-nums whitespace-nowrap">
                                          {formatDateTrShort(exam.date)}
                                        </td>
                                        <td className="py-1.5 px-2 font-bold text-slate-800 max-w-[130px] truncate">
                                          {exam.name}
                                        </td>
                                        <td className="py-1.5 px-2 text-slate-500 font-semibold whitespace-nowrap">
                                          {exam.type || 'Genel'}
                                        </td>
                                        <td className="py-1.5 px-2 text-right font-black text-purple-700 tabular-nums whitespace-nowrap">
                                          {Number(exam.totalNet).toFixed(2).replace('.', ',')}
                                          {delta !== null && delta !== 0 && (
                                            <span
                                              className={`ml-1 inline-flex items-center text-[8.5px] font-bold ${
                                                delta > 0 ? 'text-emerald-600' : 'text-rose-600'
                                              }`}
                                            >
                                              {delta > 0 ? (
                                                <TrendingUp size={9} className="mr-0.5" />
                                              ) : (
                                                <TrendingDown size={9} className="mr-0.5" />
                                              )}
                                              {delta > 0 ? `+${delta}` : delta}
                                            </span>
                                          )}
                                        </td>
                                        <td className="py-1.5 px-2 text-right font-bold text-slate-800 tabular-nums whitespace-nowrap">
                                          {exam.score !== undefined && Number(exam.score) > 0
                                            ? Number(exam.score).toFixed(1).replace('.', ',')
                                            : '—'}
                                        </td>
                                        <td className="py-1.5 px-2 text-slate-600 font-medium leading-snug max-w-[200px]">
                                          {formatExamSubjectBreakdown(exam)}
                                        </td>
                                        <td className="py-1.5 px-2 text-slate-600 font-semibold whitespace-nowrap tabular-nums">
                                          {formatExamRankCompact(exam)}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}

                        {/* Written Exams Grid */}
                        {effectivePusula.writtenExams.length > 0 && (
                          <div className="space-y-1.5 pt-1">
                            <h3 className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                              Yazılı Sınav Analiz Sonuçları
                            </h3>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                              {effectivePusula.writtenExams.slice(0, 8).map((w) => (
                                <div
                                  key={w.id}
                                  className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2 text-[10px]"
                                >
                                  <div className="min-w-0">
                                    <p className="font-bold text-slate-800 truncate">
                                      {w.subject}
                                      {w.examNumber ? ` (${w.examNumber}.)` : ''}
                                    </p>
                                    <p className="text-[9px] text-slate-400 font-semibold tabular-nums">
                                      {formatDateTrShort(w.date)}
                                    </p>
                                  </div>
                                  <span
                                    className={`font-black tabular-nums shrink-0 ${
                                      w.score >= 85
                                        ? 'text-emerald-700'
                                        : w.score >= 60
                                          ? 'text-blue-700'
                                          : 'text-rose-700'
                                    }`}
                                  >
                                    {w.score}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Latest Coaching Note / Weak Areas */}
                        {(effectivePusula.coachingNotes.length > 0 ||
                          (effectivePusula.latestExam?.weakAreas &&
                            effectivePusula.latestExam.weakAreas.length > 0)) && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                            {effectivePusula.latestExam?.weakAreas &&
                              effectivePusula.latestExam.weakAreas.length > 0 && (
                                <div className="px-2.5 py-2 rounded-lg bg-amber-50/70 border border-amber-200/70 text-[10px]">
                                  <span className="block font-black uppercase tracking-wider text-amber-800 mb-0.5">
                                    Son Denemede Güçlendirilecek Konular
                                  </span>
                                  <p className="font-semibold text-slate-700 leading-snug">
                                    {effectivePusula.latestExam.weakAreas.slice(0, 6).join(', ')}
                                  </p>
                                </div>
                              )}
                            {effectivePusula.coachingNotes[0] && (
                              <div className="px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-200/80 text-[10px]">
                                <span className="block font-black uppercase tracking-wider text-slate-500 mb-0.5">
                                  Son Koçluk Notu · {effectivePusula.coachingNotes[0].title} ({formatDateTrShort(effectivePusula.coachingNotes[0].date)})
                                </span>
                                <p className="font-medium text-slate-700 leading-snug">
                                  {effectivePusula.coachingNotes[0].summary}
                                </p>
                              </div>
                            )}
                          </div>
                        )}
                      </>
                    ) : (
                      <p className="text-[11px] text-slate-400 italic py-2">
                        Öğrenci için henüz deneme sınavı, yazılı sınav analizi veya haftalık koçluk planı kaydı bulunmuyor.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* PORTFOLIO OBSERVATION & GUIDANCE NOTES (Conditional) */}
              {(portfolioExtras.obsPositive || portfolioExtras.obsNegative || portfolioExtras.guidanceNotes) && (
                <div className="karne-section rounded-xl border border-slate-200/90 bg-white overflow-hidden">
                  <div className="px-3.5 py-1.5 bg-slate-50 border-b border-slate-200/80 flex items-center gap-2">
                    <MessageSquareText size={13} className="text-slate-600" />
                    <h2 className="text-[11px] font-black uppercase tracking-wider text-slate-700">
                      Portfolyo Gözlem ve Rehberlik Notları
                    </h2>
                  </div>
                  <div className="p-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[10.5px]">
                    {portfolioExtras.obsPositive && (
                      <div className="bg-emerald-50/60 border border-emerald-200/70 rounded-lg p-2.5">
                        <span className="block text-[9px] font-black uppercase tracking-wider text-emerald-800 mb-1">
                          Güçlü Yönler &amp; Olumlu Gözlemler
                        </span>
                        <p className="text-slate-700 font-medium leading-snug whitespace-pre-line">
                          {portfolioExtras.obsPositive}
                        </p>
                      </div>
                    )}
                    {portfolioExtras.obsNegative && (
                      <div className="bg-amber-50/60 border border-amber-200/70 rounded-lg p-2.5">
                        <span className="block text-[9px] font-black uppercase tracking-wider text-amber-800 mb-1">
                          Geliştirilmesi Önerilen Alanlar
                        </span>
                        <p className="text-slate-700 font-medium leading-snug whitespace-pre-line">
                          {portfolioExtras.obsNegative}
                        </p>
                      </div>
                    )}
                    {portfolioExtras.guidanceNotes && (
                      <div className="bg-blue-50/60 border border-blue-200/70 rounded-lg p-2.5">
                        <span className="block text-[9px] font-black uppercase tracking-wider text-blue-800 mb-1">
                          Rehberlik Notları
                        </span>
                        <p className="text-slate-700 font-medium leading-snug whitespace-pre-line">
                          {portfolioExtras.guidanceNotes}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* EXTRA HIGHLIGHT STRIP: DevCard + Reading Summary if Portfolio filled */}
              {(arifSummary.devCardScore > 0 || portfolioExtras.totalPageSum > 0) && (
                <div className="karne-section flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px]">
                  <div className="flex items-center gap-2 font-bold text-slate-700">
                    <Award size={14} className="text-blue-600" />
                    <span>
                      Gelişim Kartı:{' '}
                      <strong className="text-blue-700 tabular-nums">{arifSummary.devCardScore} puan</strong>
                      {arifSummary.currentTitle ? ` · ${arifSummary.currentTitle}` : ''}
                    </span>
                  </div>
                  {portfolioExtras.totalPageSum > 0 && (
                    <span className="font-bold text-slate-600 tabular-nums">
                      Dönem Okuma Toplamı: <strong className="text-slate-900">{portfolioExtras.totalPageSum} sayfa</strong>
                    </span>
                  )}
                </div>
              )}

              {/* TEACHER EVALUATION NOTE */}
              <div className="karne-section rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-1.5">
                <h3 className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                  Öğretmen Değerlendirme ve Veli Bilgilendirme Notu
                </h3>
                <p className="text-xs leading-relaxed text-slate-700 font-medium whitespace-pre-line min-h-[38px]">
                  {teacherNote || '—'}
                </p>
              </div>

              {/* A4 FOOTER — SIGNATURES */}
              <div className="karne-section pt-4 mt-1 border-t border-slate-200 grid grid-cols-3 gap-6 text-center">
                <div className="space-y-1">
                  <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                    Sınıf / Rehber Öğretmeni
                  </p>
                  <p className="text-xs font-extrabold text-slate-800">{advisorTeacherName}</p>
                  <div className="h-7 border-b border-dashed border-slate-300 mx-4" />
                  <p className="text-[9px] font-semibold text-slate-400">İmza</p>
                </div>

                <div className="space-y-1">
                  <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                    Veli Bilgilendirme Onayı
                  </p>
                  <p className="text-xs font-extrabold text-slate-800">Öğrenci Velisi</p>
                  <div className="h-7 border-b border-dashed border-slate-300 mx-4" />
                  <p className="text-[9px] font-semibold text-slate-400">Ad Soyad / İmza</p>
                </div>

                <div className="space-y-1">
                  <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                    Okul Müdürü
                  </p>
                  <p className="text-xs font-extrabold text-slate-800">
                    {schoolPrincipal || 'Okul Müdürlüğü'}
                  </p>
                  <div className="h-7 border-b border-dashed border-slate-300 mx-4" />
                  <p className="text-[9px] font-semibold text-slate-400">Mühür / İmza</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
  );

  if (embedded) {
    return cardContent;
  }

  return (
    <ModalBackdrop
      onClose={onClose}
      className="fixed inset-0 z-[80] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
    >
      {cardContent}
    </ModalBackdrop>
  );
};
