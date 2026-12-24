import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { PusulaExam, PusulaStudentProfile } from '../types/pusula';

const LGS_SUBJECT_MATCH_KEYS: Record<string, string[]> = {
  tur: ['türkçe', 'turkce', 'tür', 'tur'],
  sos: ['sosyal', 'inkılap', 'inkilap', 'tarih', 'sos'],
  din: ['din', 'dkab'],
  ing: ['ingilizce', 'yabancı', 'ing'],
  mat: ['matematik', 'mat'],
  fen: ['fen']
};

export interface BranchExamSummary {
  name: string;
  date: string;
  avgNet: number;
  avgScore: number;
  studentCount: number;
}

export interface BranchAcademicScoreResult {
  className: string;
  hasExamData: boolean;
  examCount: number;
  recommendedScore: 1 | 2 | 3;
  recommendedMode: 'ilk_deneme' | 'ortalama_ustu' | 'ortalama_alti';
  trend: 'no_data' | 'first_exam' | 'up' | 'neutral' | 'down';
  latestExam: BranchExamSummary | null;
  previousExam: BranchExamSummary | null;
  netDelta: number | null;
  scoreDelta: number | null;
  summaryText: string;
}

export const normalizeBranchKey = (str: string): string =>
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

export const formatTrNumber = (val: number | undefined | null, digits = 2): string => {
  if (val === undefined || val === null || Number.isNaN(val)) return '0,00';
  return Number(val).toFixed(digits).replace('.', ',');
};

const getSubjectNetFromExam = (exam: PusulaExam, matchKeys: string[]): number => {
  const scores = exam.scores || {};
  for (const [subName, netVal] of Object.entries(scores)) {
    const low = subName.toLocaleLowerCase('tr-TR');
    if (matchKeys.some((mk) => low.includes(mk))) {
      return Number(netVal || 0);
    }
  }
  return 0;
};

const estimateLgsScore = (exam: PusulaExam): number => {
  if (exam.score && Number(exam.score) > 0) return Number(exam.score);
  const tur = getSubjectNetFromExam(exam, LGS_SUBJECT_MATCH_KEYS.tur);
  const sos = getSubjectNetFromExam(exam, LGS_SUBJECT_MATCH_KEYS.sos);
  const din = getSubjectNetFromExam(exam, LGS_SUBJECT_MATCH_KEYS.din);
  const ing = getSubjectNetFromExam(exam, LGS_SUBJECT_MATCH_KEYS.ing);
  const mat = getSubjectNetFromExam(exam, LGS_SUBJECT_MATCH_KEYS.mat);
  const fen = getSubjectNetFromExam(exam, LGS_SUBJECT_MATCH_KEYS.fen);
  const raw = 194.75 + tur * 4.34 + mat * 4.25 + fen * 4.12 + sos * 1.66 + din * 1.89 + ing * 1.5;
  return Math.max(100, Math.min(500, Number(raw.toFixed(3))));
};

const parseExamDateMs = (dateStr?: string): number => {
  if (!dateStr) return 0;
  const trimmed = String(dateStr).trim();
  if (!trimmed) return 0;

  // YYYY-MM-DD or ISO
  const isoMatch = trimmed.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]) - 1;
    const d = Number(isoMatch[3]);
    const ts = Date.UTC(y, m, d);
    return Number.isNaN(ts) ? 0 : ts;
  }

  // DD.MM.YYYY or DD/MM/YYYY
  const trMatch = trimmed.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})/);
  if (trMatch) {
    const d = Number(trMatch[1]);
    const m = Number(trMatch[2]) - 1;
    const y = Number(trMatch[3]);
    const ts = Date.UTC(y, m, d);
    return Number.isNaN(ts) ? 0 : ts;
  }

  const parsed = Date.parse(trimmed);
  return Number.isNaN(parsed) ? 0 : parsed;
};

/**
 * Loads all Pusula coaching profiles for a school from Firestore (`pusula_coaching/{schoolId}`
 * and optional `_part_N` overflow docs), with localStorage cache fallback.
 */
export async function fetchSchoolPusulaProfiles(
  schoolId: string
): Promise<Record<string, PusulaStudentProfile>> {
  const safeSchool = schoolId || 'default';
  const merged: Record<string, PusulaStudentProfile> = {};

  try {
    const mainSnap = await getDoc(doc(db, 'pusula_coaching', safeSchool));
    if (mainSnap.exists()) {
      const data = mainSnap.data() as Record<string, any>;
      if (data?.profiles && typeof data.profiles === 'object') {
        Object.assign(merged, data.profiles);
      }
      const partCount = Number(data?.partCount || 0);
      if (partCount > 0) {
        const partPromises = Array.from({ length: Math.min(partCount, 12) }, (_, idx) =>
          getDoc(doc(db, 'pusula_coaching', `${safeSchool}_part_${idx + 1}`)).catch(() => null)
        );
        const partSnaps = await Promise.all(partPromises);
        partSnaps.forEach((ps) => {
          if (ps && ps.exists()) {
            const pdata = ps.data() as Record<string, any>;
            if (pdata?.profiles && typeof pdata.profiles === 'object') {
              Object.assign(merged, pdata.profiles);
            }
          }
        });
      }
    }
  } catch (err) {
    console.warn('[PusulaAcademicScore] Firestore fetch warning:', err);
  }

  if (Object.keys(merged).length === 0) {
    try {
      const raw = localStorage.getItem(`pusula_coaching_v1_${safeSchool}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.profiles && typeof parsed.profiles === 'object') {
          Object.assign(merged, parsed.profiles);
        }
      }
    } catch {
      // ignore cache parse errors
    }
  }

  return merged;
}

/**
 * Deduplicates profiles per student (identical to PusulaBranchReportSection) and calculates
 * the branch's `Önceki Sınava Göre Şube Değişimi` and recommended `4. Akademik Süreç` score (1-3).
 */
export function computeBranchAcademicProcessScore(
  allProfiles: Record<string, PusulaStudentProfile> | null | undefined,
  className: string,
  options?: { netEps?: number; scoreEps?: number }
): BranchAcademicScoreResult {
  const targetBranchKey = normalizeBranchKey(className);
  if (!targetBranchKey || !allProfiles) {
    return {
      className,
      hasExamData: false,
      examCount: 0,
      recommendedScore: 2,
      recommendedMode: 'ilk_deneme',
      trend: 'no_data',
      latestExam: null,
      previousExam: null,
      netDelta: null,
      scoreDelta: null,
      summaryText: 'Bu şube için kayıtlı kurumsal deneme verisi bulunamadı.'
    };
  }

  // Deduplicate student profiles across keys so exams are never double-counted
  const byStudent = new Map<string, PusulaStudentProfile>();
  Object.values(allProfiles).forEach((p) => {
    if (!p || !p.studentName) return;
    const branchKey = normalizeBranchKey(p.className || '');
    if (branchKey !== targetBranchKey) return;

    const cleanName = p.studentName.replace(/^\d+\s*[-–.]+\s*/, '').trim();
    const key = `${branchKey}_${normalizeBranchKey(cleanName)}`;
    const existing = byStudent.get(key);
    if (!existing) {
      byStudent.set(key, p);
    } else {
      const examMap = new Map<string, PusulaExam>();
      (existing.exams || []).forEach((e) => {
        if (e?.name) examMap.set(e.name, e);
      });
      (p.exams || []).forEach((e) => {
        if (e?.name) examMap.set(e.name, e);
      });
      byStudent.set(key, { ...existing, ...p, exams: Array.from(examMap.values()) });
    }
  });

  const branchStudents = Array.from(byStudent.values());

  // Prefer institutional full exams (exclude single-subject 'Branş' tests when institutional exams exist)
  const hasNonBranchExam = branchStudents.some((p) =>
    (p.exams || []).some((ex) => Boolean(ex?.name) && ex.type !== 'Branş')
  );

  const examBuckets = new Map<
    string,
    { name: string; latestDate: string; latestDateMs: number; totalNetSum: number; scoreSum: number; count: number }
  >();

  branchStudents.forEach((student) => {
    (student.exams || []).forEach((ex) => {
      if (!ex?.name) return;
      if (hasNonBranchExam && ex.type === 'Branş') return;

      const dateMs = parseExamDateMs(ex.date);
      const totalNet = Number(ex.totalNet || 0);
      const score = estimateLgsScore(ex);

      const cur = examBuckets.get(ex.name);
      if (!cur) {
        examBuckets.set(ex.name, {
          name: ex.name,
          latestDate: ex.date || '',
          latestDateMs: dateMs,
          totalNetSum: totalNet,
          scoreSum: score,
          count: 1
        });
      } else {
        cur.totalNetSum += totalNet;
        cur.scoreSum += score;
        cur.count += 1;
        if (dateMs > cur.latestDateMs || (!cur.latestDate && ex.date)) {
          cur.latestDate = ex.date || cur.latestDate;
          cur.latestDateMs = Math.max(cur.latestDateMs, dateMs);
        }
      }
    });
  });

  const sortedExams: BranchExamSummary[] = Array.from(examBuckets.values())
    .sort((a, b) => {
      if (b.latestDateMs !== a.latestDateMs) return b.latestDateMs - a.latestDateMs;
      return (b.latestDate || '').localeCompare(a.latestDate || '') || b.name.localeCompare(a.name, 'tr-TR', { numeric: true });
    })
    .map((b) => ({
      name: b.name,
      date: b.latestDate,
      avgNet: Number((b.totalNetSum / b.count).toFixed(2)),
      avgScore: Number((b.scoreSum / b.count).toFixed(3)),
      studentCount: b.count
    }));

  if (sortedExams.length === 0) {
    return {
      className,
      hasExamData: false,
      examCount: 0,
      recommendedScore: 2,
      recommendedMode: 'ilk_deneme',
      trend: 'no_data',
      latestExam: null,
      previousExam: null,
      netDelta: null,
      scoreDelta: null,
      summaryText: 'Bu şube için kayıtlı kurumsal deneme verisi bulunamadı.'
    };
  }

  // Only 1 exam recorded -> standard 2 Puan
  if (sortedExams.length === 1) {
    const first = sortedExams[0];
    return {
      className,
      hasExamData: true,
      examCount: 1,
      recommendedScore: 2,
      recommendedMode: 'ilk_deneme',
      trend: 'first_exam',
      latestExam: first,
      previousExam: null,
      netDelta: null,
      scoreDelta: null,
      summaryText: `İlk deneme (${first.name} · Ort. ${formatTrNumber(first.avgNet, 2)} Net) → Standart 2 Puan`
    };
  }

  // 2+ exams -> compare latest exam vs previous exam (Önceki Sınava Göre Şube Değişimi)
  const latest = sortedExams[0];
  const previous = sortedExams[1];
  const netDelta = Number((latest.avgNet - previous.avgNet).toFixed(2));
  const scoreDelta = Number((latest.avgScore - previous.avgScore).toFixed(3));

  const NET_EPS =
    options?.netEps !== undefined && Number.isFinite(options.netEps) && options.netEps >= 0
      ? options.netEps
      : 0.05;
  const SCORE_EPS =
    options?.scoreEps !== undefined && Number.isFinite(options.scoreEps) && options.scoreEps >= 0
      ? options.scoreEps
      : 0.25;

  let recommendedScore: 1 | 2 | 3 = 2;
  let recommendedMode: 'ilk_deneme' | 'ortalama_ustu' | 'ortalama_alti' = 'ilk_deneme';
  let trend: 'up' | 'neutral' | 'down' = 'neutral';

  if (netDelta > NET_EPS || (Math.abs(netDelta) <= NET_EPS && scoreDelta > SCORE_EPS)) {
    recommendedScore = 3;
    recommendedMode = 'ortalama_ustu';
    trend = 'up';
  } else if (netDelta < -NET_EPS || (Math.abs(netDelta) <= NET_EPS && scoreDelta < -SCORE_EPS)) {
    recommendedScore = 1;
    recommendedMode = 'ortalama_alti';
    trend = 'down';
  }

  const netSign = netDelta >= 0 ? '+' : '';
  const scoreSign = scoreDelta >= 0 ? '+' : '';
  const trendLabel =
    trend === 'up' ? 'Yükseliş' : trend === 'down' ? 'Düşüş' : 'Nötr / Eşit';

  return {
    className,
    hasExamData: true,
    examCount: sortedExams.length,
    recommendedScore,
    recommendedMode,
    trend,
    latestExam: latest,
    previousExam: previous,
    netDelta,
    scoreDelta,
    summaryText: `${previous.name} → ${latest.name}: ${netSign}${formatTrNumber(netDelta, 2)} Net (${scoreSign}${formatTrNumber(scoreDelta, 2)} Puan · ${trendLabel})`
  };
}
