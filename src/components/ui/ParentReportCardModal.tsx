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
  PenLine,
  Sparkles,
  X,
} from 'lucide-react';
import { ModalBackdrop } from './Modals';
import { PdfExportButton, PrintButton } from './ActionExportButton';
import { formatClassLabel, isSameStudent, normStudentIdentityStr } from '../../lib/utils';
import type { PusulaStudentProfile } from '../../types/pusula';
import type { RahleStudentProfile, SureDuaStudentRecord } from '../../types/rahle';

interface ParentReportCardModalProps {
  isOpen: boolean;
  onClose?: () => void;
  studentName: string;
  className?: string;
  state: any;
  portfolioData?: any;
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
  pusula: {
    latestExamName?: string;
    latestExamType?: string;
    latestExamDate?: string;
    latestExamNet?: number;
    latestExamScore?: number;
    latestExamRank?: string;
    examCount: number;
    latestWrittenSubject?: string;
    latestWrittenScore?: number;
    writtenCount: number;
    planTotal: number;
    planCompleted: number;
    weeklyQuestionGoal?: number;
    targetSchool?: string;
  } | null;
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

  // Determine if student belongs to Rahle / Hafızlık
  const isStudentInRahle = useMemo(() => {
    if (!hasRahle || !studentName) return false;
    if (Array.isArray(hafizlikStudents) && hafizlikStudents.some((s: string) => isSameStudent(s, studentName))) {
      return true;
    }
    if (Array.isArray(rahleOnlyStudents) && rahleOnlyStudents.some((s: string) => isSameStudent(s, studentName))) {
      return true;
    }
    return Object.values(rahleClasses || {}).some(
      (list: any) => Array.isArray(list) && list.some((s: string) => isSameStudent(s, studentName))
    );
  }, [hasRahle, hafizlikStudents, rahleOnlyStudents, rahleClasses, studentName]);

  // 1) ARİF Summary (synchronous from state, defensively handling object maps & arrays)
  const arifSummary = useMemo(() => {
    const safeUsers = toSafeArray<any>(users);
    const matchedStudentUser = safeUsers.find(
      (u: any) =>
        u &&
        (isSameStudent(u.name || u.fullName || '', studentName) ||
          isSameStudent(u.username || '', studentName))
    );
    const studentUserId = matchedStudentUser?.id || null;

    // Values & Task Evaluations
    const studentEvals =
      evaluations?.[studentName] ||
      Object.entries(evaluations || {}).find(([k]) => isSameStudent(k, studentName))?.[1] ||
      {};

    let totalEvaluated = 0;
    let totalDone = 0;
    let totalScoreSum = 0;
    const categoryStats: { name: string; pct: number; avg: number; count: number }[] = [];

    toSafeArray<string>(categories).forEach((cat: string) => {
      const catTasks = toSafeArray<any>(tasks?.[cat]);
      const catEvals = (studentEvals as any)?.[cat] || {};
      let catEvalCount = 0;
      let catDoneCount = 0;
      let catScoreSum = 0;

      if (catTasks.length > 0) {
        catTasks.forEach((_: any, idx: number) => {
          const ev = catEvals[idx];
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

    // Behavior summary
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
      if (Array.isArray(a.classes) && a.classes.length > 0) {
        if (!normCls) return true;
        return a.classes.some((c: any) => normalizeClassToken(c) === normCls);
      }
      if (a.targetType === 'class' || a.targetClass) {
        const aCls = normalizeClassToken(a.targetClass || a.className);
        return !normCls || !aCls || aCls === normCls;
      }
      if (a.targetStudent) return isSameStudent(a.targetStudent, studentName);
      return true;
    };

    const regularAssignments = safeAssignments.filter(
      (a: any) => a && a.type !== 'kelimelik' && assignmentMatchesStudent(a)
    );

    const matchesStudentProgress = (p: any) => {
      if (!p) return false;
      if (studentUserId && String(p.studentId || '') === String(studentUserId)) return true;
      return (
        isSameStudent(p.studentName || p.student || '', studentName) ||
        isSameStudent(p.studentId || '', studentName)
      );
    };

    let hwDone = 0;
    regularAssignments.forEach((a: any) => {
      const keyed = studentUserId ? hwProgressMap[`${studentUserId}_${a.id}`] : null;
      if (keyed && (keyed.completed || keyed.status === 'completed' || Number(keyed.score) >= 0)) {
        hwDone++;
        return;
      }
      const found = hwProgressList.find(
        (p: any) =>
          p &&
          String(p.assignmentId || '') === String(a.id) &&
          matchesStudentProgress(p) &&
          (p.completed || p.status === 'completed' || Number(p.score) >= 0)
      );
      if (found) hwDone++;
    });

    const hwTotal = regularAssignments.length;
    const hwRate = hwTotal > 0 ? Math.round((hwDone / hwTotal) * 100) : null;

    // Kelimelik & Genel Kültür (used in ALİM)
    const kelimelikAssignments = safeAssignments.filter((a: any) => a && a.type === 'kelimelik');
    const kelimelikIds = new Set(kelimelikAssignments.map((a: any) => String(a.id)));
    const studentKelimelikRecords: any[] = [];
    kelimelikAssignments.forEach((a: any) => {
      const keyed = studentUserId ? hwProgressMap[`${studentUserId}_${a.id}`] : null;
      if (keyed) studentKelimelikRecords.push(keyed);
    });
    if (studentKelimelikRecords.length === 0) {
      hwProgressList.forEach((p: any) => {
        if (
          p &&
          matchesStudentProgress(p) &&
          (p.type === 'kelimelik' || kelimelikIds.has(String(p.assignmentId || '')))
        ) {
          studentKelimelikRecords.push(p);
        }
      });
    }
    const kelimelikAvgScore =
      studentKelimelikRecords.length > 0
        ? Math.round(
            studentKelimelikRecords.reduce((acc: number, r: any) => acc + (Number(r?.score) || 0), 0) /
              studentKelimelikRecords.length
          )
        : null;

    const studentGk = toSafeArray<any>(gkProgress).filter((p: any) => matchesStudentProgress(p));
    const gkAvgScore =
      studentGk.length > 0
        ? Math.round(
            studentGk.reduce((acc: number, r: any) => acc + (Number(r?.score) || 0), 0) / studentGk.length
          )
        : null;

    return {
      totalEvaluated,
      totalDone,
      evalCompletionPct,
      evalAvgScore,
      topCategories: categoryStats.sort((a, b) => b.pct - a.pct).slice(0, 3),
      behaviorScore,
      positiveBehaviors,
      warningBehaviors,
      devCardScore,
      currentTitle,
      activitiesCount: activities.length,
      hwTotal,
      hwDone,
      hwRate,
      kelimelikCount: studentKelimelikRecords.length,
      kelimelikAvgScore,
      gkCount: studentGk.length,
      gkAvgScore,
    };
  }, [
    users,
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

          // C. PUSULA - Coaching & Written Exam Analyses
          hasPusula
            ? (async () => {
                try {
                  const coachingSnap = await getDoc(doc(db, 'pusula_coaching', schoolKey));
                  let mergedProfiles: Record<string, PusulaStudentProfile> = {};
                  if (coachingSnap.exists()) {
                    const data = coachingSnap.data() as any;
                    if (data?.profiles) mergedProfiles = { ...data.profiles };
                    const partCount = Number(data?.partCount) || 0;
                    if (partCount > 0) {
                      const partSnaps = await Promise.all(
                        Array.from({ length: partCount }, (_, idx) =>
                          getDoc(doc(db, 'pusula_coaching', `${schoolKey}_part_${idx + 1}`))
                        )
                      );
                      partSnaps.forEach((ps) => {
                        if (ps.exists() && ps.data()?.profiles) {
                          mergedProfiles = { ...mergedProfiles, ...ps.data().profiles };
                        }
                      });
                    }
                  }

                  let matchedProfile: PusulaStudentProfile | null = null;
                  for (const [k, prof] of Object.entries(mergedProfiles)) {
                    if (
                      isSameStudent(prof?.studentName || '', studentName) ||
                      isSameStudent(k.split('_').slice(1).join('_'), studentName)
                    ) {
                      matchedProfile = prof;
                      break;
                    }
                  }

                  // Written exam analysis (sinav_analizleri)
                  let latestWrittenSubject: string | undefined;
                  let latestWrittenScore: number | undefined;
                  let writtenCount = 0;
                  try {
                    const sinavCol =
                      schoolKey === 'default' ? 'sinav_analizleri' : `sinav_analizleri_${schoolKey}`;
                    const sinavSnap = await getDocs(collection(db, sinavCol));
                    const foundWritten: { subject: string; score: number; date: string }[] = [];
                    sinavSnap.forEach((d) => {
                      const examDoc = d.data() as any;
                      const rows = Array.isArray(examDoc?.students) ? examDoc.students : [];
                      const row = rows.find(
                        (r: any) =>
                          r &&
                          r.status === 'girdi' &&
                          isSameStudent(r.studentName || '', studentName)
                      );
                      if (row) {
                        foundWritten.push({
                          subject: `${examDoc.subject || 'Yazılı'}${examDoc.examNumber ? ` (${examDoc.examNumber}. Sınav)` : ''}`,
                          score: Number(row.totalScore) || 0,
                          date: examDoc.updatedAt || examDoc.createdAt || '',
                        });
                      }
                    });
                    writtenCount = foundWritten.length;
                    if (foundWritten.length > 0) {
                      foundWritten.sort((a, b) => String(b.date).localeCompare(String(a.date)));
                      latestWrittenSubject = foundWritten[0].subject;
                      latestWrittenScore = foundWritten[0].score;
                    }
                  } catch {
                    // ignore written exam fetch errors
                  }

                  const exams = Array.isArray(matchedProfile?.exams) ? [...matchedProfile.exams] : [];
                  exams.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
                  const latestExam = exams[0];
                  const plan = Array.isArray(matchedProfile?.weeklyPlan) ? matchedProfile.weeklyPlan : [];
                  const planCompleted = plan.filter((p) => p.completed).length;

                  if (!matchedProfile && writtenCount === 0) return null;

                  return {
                    latestExamName: latestExam?.name,
                    latestExamType: latestExam?.type,
                    latestExamDate: latestExam?.date,
                    latestExamNet: latestExam ? Number(latestExam.totalNet) : undefined,
                    latestExamScore: latestExam?.score !== undefined ? Number(latestExam.score) : undefined,
                    latestExamRank: latestExam?.rankInClass || latestExam?.rankInSchool,
                    examCount: exams.length,
                    latestWrittenSubject,
                    latestWrittenScore,
                    writtenCount,
                    planTotal: plan.length,
                    planCompleted,
                    weeklyQuestionGoal: matchedProfile?.weeklyQuestionGoal,
                    targetSchool:
                      matchedProfile?.targetSchool &&
                      !String(matchedProfile.targetSchool).toLowerCase().includes('örnek')
                        ? matchedProfile.targetSchool
                        : undefined,
                  };
                } catch {
                  return null;
                }
              })()
            : Promise.resolve(null),

          // D. RAHLE - Hafızlık & Sure-Dua
          hasRahle
            ? (async () => {
                try {
                  let rahleProf: RahleStudentProfile | null = null;
                  const perStuCol =
                    schoolKey === 'default' ? 'rahle_hafizlik_students' : `rahle_hafizlik_students_${schoolKey}`;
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
                  let hasSureDuaRecord = false;
                  try {
                    const sdSnap = await getDoc(doc(db, 'rahle_sure_dua', schoolKey));
                    if (sdSnap.exists() && Array.isArray(sdSnap.data()?.students)) {
                      const sdList = sdSnap.data().students as SureDuaStudentRecord[];
                      const sdStudent = sdList.find((s) => isSameStudent(s.studentName || '', studentName));
                      if (sdStudent) {
                        hasSureDuaRecord = true;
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

                  if (!rahleProf && !hasSureDuaRecord && !isStudentInRahle) return null;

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
                    isHafizlik: Boolean(rahleProf || isStudentInRahle),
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
    portfolioData?.term1WordsPerMin,
    portfolioData?.term2WordsPerMin,
    portfolioData?.term1Comprehension,
    portfolioData?.term2Comprehension,
  ]);

  const showRahleSection = Boolean(hasRahle && (isStudentInRahle || remote.rahle));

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
        page-break-inside: avoid !important;
        break-inside: avoid !important;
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

  // Single-page A4 PDF export via html-to-image + jsPDF (preserves Turkish glyphs 100% accurately)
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
      const maxH = pageH - margin * 2;

      const img = new Image();
      img.src = dataUrl;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Karne görseli hazırlanamadı'));
      });

      // Fit proportionally onto a single clean A4 page
      const ratio = Math.min(maxW / img.width, maxH / img.height);
      const renderW = img.width * ratio;
      const renderH = img.height * ratio;
      const offsetX = (pageW - renderW) / 2;
      const offsetY = margin;

      pdf.addImage(dataUrl, 'PNG', offsetX, offsetY, renderW, renderH, undefined, 'FAST');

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

  const visibleProjectCount =
    (hasArif ? 1 : 0) + (hasAlim ? 1 : 0) + (hasPusula ? 1 : 0) + (showRahleSection ? 1 : 0);

  const cardContent = (
      <div className={embedded ? "bg-slate-100/80 rounded-3xl border border-slate-200 w-full flex flex-col overflow-hidden" : "bg-slate-100 rounded-3xl shadow-2xl border border-slate-200 w-full max-w-[900px] max-h-[94dvh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"}>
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
                {displayStudentName} · {displayClassLabel} · Tek Sayfa A4 PDF &amp; Yazdırma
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
              title="Veli karnesini tek sayfa A4 PDF olarak indir"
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
              <p className="text-xs text-slate-400">ARİF, ALİM, PUSULA ve RAHLE kayıtları kontrol ediliyor.</p>
            </div>
          ) : (
            <div
              ref={sheetRef}
              className="veli-karne-sheet bg-white w-full max-w-[794px] rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-7 text-slate-800 flex flex-col justify-between gap-4"
              style={{ fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" }}
            >
              {/* A4 HEADER */}
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-4 pb-3.5 border-b-2 border-slate-900">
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
                        {activeAcademicYear} Eğitim-Öğretim Yılı · Bütüncül Gelişim Özeti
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
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-slate-50 rounded-xl p-3 border border-slate-200/80">
                  <div className="col-span-2">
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
                </div>

                {/* PROJECT SUMMARY CARDS GRID */}
                <div
                  className={`grid gap-3 ${
                    visibleProjectCount === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
                  }`}
                >
                  {/* 1. ARİF — Değerler, Davranış & Ödev */}
                  {hasArif && (
                    <div className="rounded-xl border border-blue-200/80 bg-white overflow-hidden flex flex-col">
                      <div className="px-3.5 py-2 bg-blue-50/90 border-b border-blue-100 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-blue-600" />
                          <h2 className="text-xs font-black uppercase tracking-wider text-blue-900">
                            ARİF · Değerler, Davranış &amp; Ödev
                          </h2>
                        </div>
                        <Heart size={13} className="text-blue-600" />
                      </div>
                      <div className="p-3.5 space-y-2.5 text-xs flex-1">
                        <div className="grid grid-cols-3 gap-2">
                          <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                            <span className="block text-[9px] font-bold text-slate-400 uppercase">Tamamlama · Nitelik</span>
                            <div className="flex items-baseline gap-1.5 flex-wrap">
                              <span className="text-sm font-black text-blue-700 tabular-nums">
                                {arifSummary.evalCompletionPct !== null ? `%${arifSummary.evalCompletionPct}` : '—'}
                              </span>
                              <span className="text-[10px] font-bold text-amber-700 tabular-nums">
                                {arifSummary.evalAvgScore !== null ? `${arifSummary.evalAvgScore}/5` : '—/5'}
                              </span>
                            </div>
                            <span className="block text-[9px] font-semibold text-slate-500">
                              Tamamlama / Rubrik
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
                            </span>
                          </div>
                        </div>

                        {arifSummary.topCategories.length > 0 ? (
                          <div className="space-y-1.5 pt-1 border-t border-slate-100">
                            {arifSummary.topCategories.map((cat) => (
                              <div key={cat.name} className="space-y-0.5">
                                <div className="flex justify-between text-[10px] font-bold text-slate-600 gap-2">
                                  <span className="truncate">{cat.name}</span>
                                  <span className="tabular-nums shrink-0 flex items-center gap-1.5">
                                    <span className="text-blue-700">Tamamlama %{cat.pct}</span>
                                    <span className="text-slate-300">·</span>
                                    <span className="text-amber-700">Nitelik {cat.avg}/5</span>
                                  </span>
                                </div>
                                <div className="grid grid-cols-2 gap-1.5">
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
                        ) : (
                          <p className="text-[11px] text-slate-400 italic">
                            Gelişim Kartı Puanı: <strong className="text-slate-700 not-italic tabular-nums">{arifSummary.devCardScore} puan</strong>
                            {arifSummary.currentTitle ? ` (${arifSummary.currentTitle})` : ''}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* 2. ALİM — Hızlı Okuma, Kelimelik & Edebiyat */}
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
                              {remote.hizliOkuma ? `kelime/dk · %${remote.hizliOkuma.avgComp}` : 'Ölçüm yok'}
                            </span>
                          </div>
                          <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                            <span className="block text-[9px] font-bold text-slate-400 uppercase">Kelimelik</span>
                            <span className="text-sm font-black text-slate-900 tabular-nums">
                              {arifSummary.kelimelikAvgScore !== null ? `%${arifSummary.kelimelikAvgScore}` : '—'}
                            </span>
                            <span className="block text-[10px] font-semibold text-slate-500 tabular-nums">
                              {arifSummary.kelimelikCount > 0
                                ? `${arifSummary.kelimelikCount} çalışma`
                                : arifSummary.gkCount > 0
                                  ? `GK: %${arifSummary.gkAvgScore}`
                                  : 'Kayıt yok'}
                            </span>
                          </div>
                          <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                            <span className="block text-[9px] font-bold text-slate-400 uppercase">Edebiyat</span>
                            <span className="text-sm font-black text-teal-700 tabular-nums">
                              {remote.edebiyat ? `${remote.edebiyat.memorizedCount}` : '—'}
                            </span>
                            <span className="block text-[10px] font-semibold text-slate-500 tabular-nums">
                              {remote.edebiyat
                                ? `ezber · ${remote.edebiyat.creativeCount} eser`
                                : 'Çalışma yok'}
                            </span>
                          </div>
                        </div>

                        <div className="pt-1 border-t border-slate-100 text-[11px] text-slate-600 space-y-1">
                          {remote.hizliOkuma ? (
                            <p className="flex items-center justify-between">
                              <span className="font-semibold text-slate-500">Okuma Seviyesi / En İyi Hız:</span>
                              <span className="font-bold text-slate-800 tabular-nums">
                                {remote.hizliOkuma.level} · {remote.hizliOkuma.bestWpm} K/dk
                              </span>
                            </p>
                          ) : null}
                          {remote.edebiyat ? (
                            <p className="flex items-center justify-between">
                              <span className="font-semibold text-slate-500">Edebiyat Katılımı:</span>
                              <span className="font-bold text-slate-800 tabular-nums">
                                {remote.edebiyat.scenarioCount} senaryo
                                {remote.edebiyat.avgScore !== null ? ` · Ort. %${remote.edebiyat.avgScore}` : ''}
                              </span>
                            </p>
                          ) : null}
                          {!remote.hizliOkuma && !remote.edebiyat && (
                            <p className="text-slate-400 italic">
                              Hızlı Okuma ve Edebiyat etkinlikleri tamamlandıkça veriler burada otomatik güncellenir.
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 3. PUSULA — Deneme / Yazılı Sınav & Haftalık Hedef */}
                  {hasPusula && (
                    <div className="rounded-xl border border-purple-200/80 bg-white overflow-hidden flex flex-col">
                      <div className="px-3.5 py-2 bg-purple-50/90 border-b border-purple-100 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-purple-600" />
                          <h2 className="text-xs font-black uppercase tracking-wider text-purple-900">
                            PUSULA · Sınav Analizi &amp; Haftalık Hedef
                          </h2>
                        </div>
                        <Compass size={13} className="text-purple-600" />
                      </div>
                      <div className="p-3.5 space-y-2.5 text-xs flex-1">
                        {remote.pusula ? (
                          <>
                            <div className="grid grid-cols-2 gap-2">
                              <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                                <span className="block text-[9px] font-bold text-slate-400 uppercase">
                                  Son Deneme Sınavı
                                </span>
                                {remote.pusula.latestExamName ? (
                                  <>
                                    <span className="text-sm font-black text-purple-700 tabular-nums">
                                      {Number.isFinite(remote.pusula.latestExamNet)
                                        ? `${Number(remote.pusula.latestExamNet).toFixed(2)} Net`
                                        : '—'}
                                    </span>
                                    <span className="block text-[10px] font-semibold text-slate-500 truncate">
                                      {remote.pusula.latestExamName}
                                      {Number.isFinite(remote.pusula.latestExamScore) && Number(remote.pusula.latestExamScore) > 0
                                        ? ` · ${Number(remote.pusula.latestExamScore).toFixed(1)} p`
                                        : ''}
                                    </span>
                                  </>
                                ) : remote.pusula.latestWrittenSubject ? (
                                  <>
                                    <span className="text-sm font-black text-purple-700 tabular-nums">
                                      {remote.pusula.latestWrittenScore} Puan
                                    </span>
                                    <span className="block text-[10px] font-semibold text-slate-500 truncate">
                                      {remote.pusula.latestWrittenSubject}
                                    </span>
                                  </>
                                ) : (
                                  <span className="text-xs font-bold text-slate-400">Henüz kayıt yok</span>
                                )}
                              </div>

                              <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                                <span className="block text-[9px] font-bold text-slate-400 uppercase">
                                  Haftalık Plan Hedefi
                                </span>
                                {remote.pusula.planTotal > 0 ? (
                                  <>
                                    <span className="text-sm font-black text-slate-900 tabular-nums">
                                      %{Math.round((remote.pusula.planCompleted / remote.pusula.planTotal) * 100)}
                                    </span>
                                    <span className="block text-[10px] font-semibold text-slate-500 tabular-nums">
                                      {remote.pusula.planCompleted}/{remote.pusula.planTotal} görev tamam
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <span className="text-sm font-black text-slate-900 tabular-nums">
                                      {remote.pusula.weeklyQuestionGoal || 0} Soru
                                    </span>
                                    <span className="block text-[10px] font-semibold text-slate-500">
                                      Haftalık soru hedefi
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>

                            <div className="pt-1 border-t border-slate-100 text-[11px] text-slate-600 space-y-1">
                              {remote.pusula.targetSchool && (
                                <p className="flex items-center justify-between">
                                  <span className="font-semibold text-slate-500">Akademik Hedef:</span>
                                  <span className="font-bold text-purple-800 truncate max-w-[190px]">
                                    {remote.pusula.targetSchool}
                                  </span>
                                </p>
                              )}
                              {remote.pusula.latestWrittenSubject && remote.pusula.latestExamName && (
                                <p className="flex items-center justify-between">
                                  <span className="font-semibold text-slate-500">Son Yazılı Analizi:</span>
                                  <span className="font-bold text-slate-800 tabular-nums">
                                    {remote.pusula.latestWrittenSubject} · {remote.pusula.latestWrittenScore} p
                                  </span>
                                </p>
                              )}
                              {remote.pusula.latestExamRank && (
                                <p className="flex items-center justify-between">
                                  <span className="font-semibold text-slate-500">Sınav Derecesi:</span>
                                  <span className="font-bold text-slate-800 tabular-nums">
                                    {remote.pusula.latestExamRank}
                                  </span>
                                </p>
                              )}
                            </div>
                          </>
                        ) : (
                          <p className="text-[11px] text-slate-400 italic py-2">
                            Öğrenci için henüz deneme, yazılı sınav analizi veya haftalık koçluk planı kaydı bulunmuyor.
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* 4. RAHLE — Hafızlık Cüz & Sure-Dua İlerlemesi (Conditional) */}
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

                {/* EXTRA HIGHLIGHT STRIP: DevCard + Reading Summary if Portfolio filled */}
                {(arifSummary.devCardScore > 0 || Number(portfolioData?.totalPageSum) > 0) && (
                  <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px]">
                    <div className="flex items-center gap-2 font-bold text-slate-700">
                      <Award size={14} className="text-blue-600" />
                      <span>
                        Gelişim Kartı:{' '}
                        <strong className="text-blue-700 tabular-nums">{arifSummary.devCardScore} puan</strong>
                        {arifSummary.currentTitle ? ` · ${arifSummary.currentTitle}` : ''}
                      </span>
                    </div>
                    {Number(portfolioData?.totalPageSum) > 0 && (
                      <span className="font-bold text-slate-600 tabular-nums">
                        Dönem Okuma Toplamı: <strong className="text-slate-900">{portfolioData.totalPageSum} sayfa</strong>
                      </span>
                    )}
                  </div>
                )}

                {/* TEACHER EVALUATION NOTE */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                      Öğretmen Değerlendirme ve Veli Bilgilendirme Notu
                    </h3>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-700 font-medium whitespace-pre-line min-h-[42px]">
                    {teacherNote || '—'}
                  </p>
                </div>
              </div>

              {/* A4 FOOTER — SIGNATURES */}
              <div className="pt-4 mt-2 border-t border-slate-200 grid grid-cols-3 gap-6 text-center">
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
