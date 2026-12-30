import { collection, doc, getDoc, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { extractStudentNoAndName, isSameStudent } from '../lib/utils';
import { matchesStudentRecord } from './studentIdentity';
import type { PusulaCoachingNote, PusulaExam, PusulaPlanItem, PusulaStudentProfile } from '../types/pusula';

export interface ParentWrittenExamItem {
  id: string;
  subject: string;
  examNumber?: number | string;
  term?: string;
  academicYear?: string;
  score: number;
  date: string;
  teacherName?: string;
}

export interface ParentPusulaReportData {
  exams: PusulaExam[];
  writtenExams: ParentWrittenExamItem[];
  latestExam?: PusulaExam;
  averageNet: number | null;
  averageScore: number | null;
  writtenAverage: number | null;
  planItems: PusulaPlanItem[];
  planTotal: number;
  planCompleted: number;
  weeklyQuestionGoal?: number;
  targetSchool?: string;
  targetScoreOrNet?: string;
  currentCategory?: string;
  coachingNotes: PusulaCoachingNote[];
}

export interface DeletedExamTombstone {
  name: string;
  date?: string;
}

const normalizeKeyStr = (str: unknown): string =>
  String(str || '')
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

const cleanPlaceholderGoal = (val?: string): string | undefined => {
  const t = String(val || '').trim();
  if (!t) return undefined;
  const low = t.toLocaleLowerCase('tr-TR');
  if (low === 'hedef belirlenmedi' || low === 'belirlenmedi' || low.includes('örnek')) {
    return undefined;
  }
  return t;
};

const parseExamDateMs = (raw?: string): number => {
  if (!raw) return 0;
  const s = String(raw).trim();
  if (!s) return 0;

  // YYYY-MM-DD or ISO
  const iso = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (iso) {
    const ts = Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return Number.isNaN(ts) ? 0 : ts;
  }

  // DD.MM.YYYY or DD/MM/YYYY
  const tr = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})/);
  if (tr) {
    const ts = Date.UTC(Number(tr[3]), Number(tr[2]) - 1, Number(tr[1]));
    return Number.isNaN(ts) ? 0 : ts;
  }

  const parsed = Date.parse(s);
  return Number.isNaN(parsed) ? 0 : parsed;
};

const isExamTombstoned = (exam: PusulaExam, tombstones: DeletedExamTombstone[]): boolean => {
  if (!exam || !exam.name || tombstones.length === 0) return false;
  const exNameNorm = normalizeKeyStr(exam.name);
  const exDate = String(exam.date || '').trim();
  return tombstones.some((t) => {
    if (!t || !t.name) return false;
    if (normalizeKeyStr(t.name) !== exNameNorm) return false;
    const tDate = String(t.date || '').trim();
    if (tDate && exDate) return tDate === exDate;
    return true;
  });
};

/**
 * Decodes `pusula_coaching/{schoolId}` supporting ALL storage formats used across the app:
 * 1) Sharded JSON chunks (`profilesChunks` + `overflowDocCount` pointing to `_part_1`, `_part_2`, ...)
 * 2) Single JSON string (`profilesJson`)
 * 3) Legacy object map (`profiles` + optional `partCount`)
 */
export function decodePusulaProfilesPayload(
  mainDocData: Record<string, any> | null | undefined,
  partDocsData: Array<Record<string, any> | null | undefined> = []
): { profiles: Record<string, PusulaStudentProfile>; deletedExams: DeletedExamTombstone[] } {
  if (!mainDocData || typeof mainDocData !== 'object') {
    return { profiles: {}, deletedExams: [] };
  }

  const deletedExams: DeletedExamTombstone[] = Array.isArray(mainDocData.deletedExams)
    ? mainDocData.deletedExams
        .filter((t: any) => t && t.name)
        .map((t: any) => ({ name: String(t.name).trim(), date: String(t.date || '').trim() }))
    : [];

  // Format 1: Sharded JSON chunks (primary format written by PusulaPanel.tsx & trashBinService.ts)
  if (Array.isArray(mainDocData.profilesChunks) && mainDocData.profilesChunks.length > 0) {
    try {
      const allChunks: string[] = [...mainDocData.profilesChunks];
      partDocsData.forEach((pd) => {
        if (pd && Array.isArray(pd.profilesChunks)) {
          allChunks.push(...pd.profilesChunks);
        }
      });
      const parsed = JSON.parse(allChunks.join(''));
      if (parsed && typeof parsed === 'object') {
        return { profiles: parsed as Record<string, PusulaStudentProfile>, deletedExams };
      }
    } catch (err) {
      console.warn('[parentPusulaLoader] profilesChunks parse warning:', err);
    }
  }

  // Format 2: Single serialized JSON string
  if (typeof mainDocData.profilesJson === 'string' && mainDocData.profilesJson.trim()) {
    try {
      const parsed = JSON.parse(mainDocData.profilesJson);
      if (parsed && typeof parsed === 'object') {
        return { profiles: parsed as Record<string, PusulaStudentProfile>, deletedExams };
      }
    } catch (err) {
      console.warn('[parentPusulaLoader] profilesJson parse warning:', err);
    }
  }

  // Format 3: Legacy plain object map (+ optional overflow part docs with `profiles`)
  const merged: Record<string, PusulaStudentProfile> = {};
  if (mainDocData.profiles && typeof mainDocData.profiles === 'object') {
    Object.assign(merged, mainDocData.profiles);
  }
  partDocsData.forEach((pd) => {
    if (pd && pd.profiles && typeof pd.profiles === 'object') {
      Object.assign(merged, pd.profiles);
    }
  });

  return { profiles: merged, deletedExams };
}

/**
 * Matches and merges all alias profile keys belonging to a single student
 * (e.g., "6-A_MEDİNE NUR TAN" and "6A_123 - MEDİNE NUR TAN") without leaking other students.
 */
export function extractSingleStudentPusulaProfile(
  allProfiles: Record<string, PusulaStudentProfile>,
  student: {
    studentName: string;
    studentId?: string;
    studentNo?: string;
    className?: string;
  },
  deletedExams: DeletedExamTombstone[] = []
): PusulaStudentProfile | null {
  const { studentName, studentId, studentNo, className } = student;
  if (!allProfiles || (!studentName && !studentId)) return null;

  const matched: PusulaStudentProfile[] = [];
  for (const [rawKey, prof] of Object.entries(allProfiles)) {
    if (!prof || typeof prof !== 'object') continue;

    // 1. Strict ID match if both present
    if (studentId && prof.studentId) {
      if (String(prof.studentId).trim() === String(studentId).trim()) {
        matched.push(prof);
      }
      continue;
    }

    const fallbackClass = rawKey.includes('_') ? rawKey.split('_')[0] : '';
    const fallbackName = rawKey.includes('_') ? rawKey.split('_').slice(1).join('_') : rawKey;
    const recName = prof.studentName || fallbackName;
    const recClass = prof.className || fallbackClass;

    if (
      matchesStudentRecord(
        {
          ...prof,
          studentName: recName,
          className: recClass,
        },
        {
          studentId: studentId || undefined,
          studentNo: studentNo || undefined,
          studentName,
          className: className || undefined,
        },
        rawKey
      )
    ) {
      matched.push(prof);
      continue;
    }

    // Fallback: exact Turkish-normalized pure name match.
    // If both records carry a school number, require them to agree; if only one side has a number
    // (common when `users` stores "AD SOYAD" and Pusula stores "123 - AD SOYAD"), allow match when
    // class agrees (or one side omits class).
    if (studentName) {
      const targetParsed = extractStudentNoAndName(studentName);
      const recParsed = extractStudentNoAndName(recName);
      const targetPure = normalizeKeyStr(targetParsed.name);
      const recPure = normalizeKeyStr(recParsed.name);
      if (targetPure && recPure && targetPure === recPure) {
        const effTargetNo = String(studentNo || targetParsed.no || '').trim();
        const effRecNo = String(prof.studentNo || recParsed.no || '').trim();
        const numbersConflict = Boolean(effTargetNo && effRecNo && effTargetNo !== effRecNo);
        const targetClsNorm = normalizeKeyStr(className);
        const recClsNorm = normalizeKeyStr(recClass);
        const classesConflict = Boolean(
          targetClsNorm && recClsNorm && recClsNorm !== 'genel' && targetClsNorm !== recClsNorm
        );
        if (!numbersConflict && !classesConflict) {
          matched.push(prof);
          continue;
        }
      }
      if (isSameStudent(recName, studentName) || isSameStudent(fallbackName, studentName)) {
        matched.push(prof);
      }
    }
  }

  if (matched.length === 0) return null;

  // Merge all matched alias entries (keep richer exam records and deduplicate by name + date)
  const examMap = new Map<string, PusulaExam>();
  let planItems: PusulaPlanItem[] = [];
  const notesMap = new Map<string, PusulaCoachingNote>();
  let targetSchool: string | undefined;
  let targetScoreOrNet: string | undefined;
  let weeklyQuestionGoal: number | undefined;
  let currentCategory: PusulaStudentProfile['currentCategory'] | undefined;

  for (const mp of matched) {
    (Array.isArray(mp.exams) ? mp.exams : []).forEach((ex) => {
      if (!ex || isExamTombstoned(ex, deletedExams)) return;
      const dedupKey = `${normalizeKeyStr(ex.name)}_${String(ex.date || '').trim()}`;
      const existing = examMap.get(dedupKey);
      const exWeight = (ex.outcomes?.length || 0) * 10 + Object.keys(ex.detailedScores || {}).length;
      const curWeight = existing
        ? (existing.outcomes?.length || 0) * 10 + Object.keys(existing.detailedScores || {}).length
        : -1;
      if (!existing || exWeight >= curWeight) {
        examMap.set(dedupKey, ex);
      }
    });

    if (Array.isArray(mp.weeklyPlan) && mp.weeklyPlan.length >= planItems.length) {
      planItems = mp.weeklyPlan;
    }

    (Array.isArray(mp.coachingNotes) ? mp.coachingNotes : []).forEach((note) => {
      if (!note) return;
      const nKey = note.id || `${note.date}_${note.title}`;
      if (!notesMap.has(nKey)) notesMap.set(nKey, note);
    });

    if (!targetSchool) targetSchool = cleanPlaceholderGoal(mp.targetSchool);
    if (!targetScoreOrNet) targetScoreOrNet = cleanPlaceholderGoal(mp.targetScoreOrNet);
    if (!weeklyQuestionGoal && mp.weeklyQuestionGoal) weeklyQuestionGoal = mp.weeklyQuestionGoal;
    if (!currentCategory && mp.currentCategory) currentCategory = mp.currentCategory;
  }

  return {
    ...matched[0],
    studentName: matched[0].studentName || studentName,
    className: matched[0].className || className || '',
    targetSchool,
    targetScoreOrNet,
    weeklyQuestionGoal: weeklyQuestionGoal ?? matched[0].weeklyQuestionGoal ?? 0,
    currentCategory: currentCategory ?? matched[0].currentCategory,
    exams: Array.from(examMap.values()),
    weeklyPlan: planItems,
    coachingNotes: Array.from(notesMap.values()),
  };
}

export const isStudentEnrolledInRahle = (params: {
  studentName?: string;
  studentUser?: any;
  hafizlikStudents?: any;
  rahleOnlyStudents?: any;
  rahleClasses?: any;
  activeProjects?: string[];
}): boolean => {
  const {
    studentName = '',
    studentUser,
    hafizlikStudents = [],
    rahleOnlyStudents = [],
    rahleClasses = {},
    activeProjects = [],
  } = params;

  if (!studentName && !studentUser) return false;
  if (Array.isArray(activeProjects) && activeProjects.length > 0 && !activeProjects.includes('rahle')) {
    return false;
  }

  if (studentUser?.isHafizlik === true) return true;

  if (
    studentName &&
    Array.isArray(hafizlikStudents) &&
    hafizlikStudents.some((s: any) => s && isSameStudent(String(s), studentName))
  ) {
    return true;
  }

  if (
    studentName &&
    Array.isArray(rahleOnlyStudents) &&
    rahleOnlyStudents.some((s: any) => s && isSameStudent(String(s), studentName))
  ) {
    return true;
  }

  if (studentName && rahleClasses && typeof rahleClasses === 'object') {
    const foundInClass = Object.values(rahleClasses).some(
      (list: any) =>
        Array.isArray(list) && list.some((s: any) => s && isSameStudent(String(s), studentName))
    );
    if (foundInClass) return true;
  }

  return false;
};

/**
 * Loads strictly the single linked student's PUSULA profile (deneme exams, weekly plan, coaching notes)
 * and written exam analysis results from Firestore.
 */
export async function fetchSingleStudentPusulaData(
  schoolId: string | null | undefined,
  studentName: string,
  studentId?: string,
  options?: { className?: string; studentNo?: string }
): Promise<ParentPusulaReportData | null> {
  if (!studentName && !studentId) return null;
  const schoolKey = (schoolId || 'default').trim() || 'default';

  const coachingSnap = await getDoc(doc(db, 'pusula_coaching', schoolKey));
  let matchedProfile: PusulaStudentProfile | null = null;

  if (coachingSnap.exists()) {
    const mainData = coachingSnap.data() as Record<string, any>;
    const overflowCount = Math.max(
      Number(mainData?.overflowDocCount || 0),
      Number(mainData?.partCount || 0)
    );
    const partDocsData: Array<Record<string, any> | null> =
      overflowCount > 0
        ? await Promise.all(
            Array.from({ length: Math.min(overflowCount, 20) }, (_, idx) =>
              getDoc(doc(db, 'pusula_coaching', `${schoolKey}_part_${idx + 1}`))
                .then((ps) => (ps.exists() ? (ps.data() as Record<string, any>) : null))
                .catch(() => null)
            )
          )
        : [];

    const { profiles: decodedProfiles, deletedExams } = decodePusulaProfilesPayload(
      mainData,
      partDocsData
    );

    matchedProfile = extractSingleStudentPusulaProfile(
      decodedProfiles,
      {
        studentName,
        studentId,
        studentNo: options?.studentNo,
        className: options?.className,
      },
      deletedExams
    );
  }

  // Written exam analyses (sinav_analizleri)
  const writtenExams: ParentWrittenExamItem[] = [];
  try {
    const sinavCol = schoolKey === 'default' ? 'sinav_analizleri' : `sinav_analizleri_${schoolKey}`;
    const sinavSnap = await getDocs(collection(db, sinavCol));
    sinavSnap.forEach((d) => {
      const examDoc = d.data() as any;
      const rows = Array.isArray(examDoc?.students) ? examDoc.students : [];
      const row = rows.find(
        (r: any) =>
          r &&
          r.status === 'girdi' &&
          studentName &&
          isSameStudent(r.studentName || '', studentName)
      );
      if (row) {
        writtenExams.push({
          id: d.id,
          subject: String(examDoc.subject || 'Yazılı'),
          examNumber: examDoc.examNumber || '',
          term: examDoc.term ? String(examDoc.term) : undefined,
          academicYear: examDoc.academicYear ? String(examDoc.academicYear) : undefined,
          score: Number(row.totalScore) || 0,
          date: String(examDoc.updatedAt || examDoc.createdAt || ''),
          teacherName: examDoc.teacherName ? String(examDoc.teacherName) : undefined,
        });
      }
    });
    writtenExams.sort((a, b) => parseExamDateMs(b.date) - parseExamDateMs(a.date));
  } catch {
    // optional written exams
  }

  const exams = Array.isArray(matchedProfile?.exams)
    ? [...matchedProfile!.exams]
        .filter(Boolean)
        .sort((a, b) => {
          const diff = parseExamDateMs(b.date) - parseExamDateMs(a.date);
          if (diff !== 0) return diff;
          return String(b.date || '').localeCompare(String(a.date || ''));
        })
    : [];

  const planItems = Array.isArray(matchedProfile?.weeklyPlan) ? matchedProfile!.weeklyPlan : [];
  const planCompleted = planItems.filter((p) => p?.completed).length;

  const coachingNotes = Array.isArray(matchedProfile?.coachingNotes)
    ? [...matchedProfile!.coachingNotes]
        .filter(Boolean)
        .sort((a, b) => parseExamDateMs(b.date) - parseExamDateMs(a.date))
    : [];

  if (!matchedProfile && writtenExams.length === 0) return null;

  const netValues = exams
    .map((e) => Number(e.totalNet))
    .filter((v) => Number.isFinite(v));
  const scoreValues = exams
    .map((e) => Number(e.score))
    .filter((v) => Number.isFinite(v) && v > 0);
  const writtenValues = writtenExams
    .map((w) => Number(w.score))
    .filter((v) => Number.isFinite(v));

  return {
    exams,
    writtenExams,
    latestExam: exams[0],
    averageNet:
      netValues.length > 0
        ? Number((netValues.reduce((a, b) => a + b, 0) / netValues.length).toFixed(2))
        : null,
    averageScore:
      scoreValues.length > 0
        ? Number((scoreValues.reduce((a, b) => a + b, 0) / scoreValues.length).toFixed(2))
        : null,
    writtenAverage:
      writtenValues.length > 0
        ? Number((writtenValues.reduce((a, b) => a + b, 0) / writtenValues.length).toFixed(1))
        : null,
    planItems,
    planTotal: planItems.length,
    planCompleted,
    weeklyQuestionGoal: matchedProfile?.weeklyQuestionGoal,
    targetSchool: cleanPlaceholderGoal(matchedProfile?.targetSchool),
    targetScoreOrNet: cleanPlaceholderGoal(matchedProfile?.targetScoreOrNet),
    currentCategory: matchedProfile?.currentCategory || undefined,
    coachingNotes,
  };
}
