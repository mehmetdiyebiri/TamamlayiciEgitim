import { doc, onSnapshot, setDoc, Unsubscribe } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  ANNUAL_REPORT_10_SECTIONS,
  AnnualReportSectionId,
  AnnualSchoolReportDoc,
  DATA_STATUS_META,
  TeacherAnnualReport,
  WorkProgramTask,
} from '../types/okulGelisim';
import {
  BranchNeedsSummary,
  InterdisciplinaryOpportunity,
  MULTI_YEAR_7_INDICATORS,
  MultiYearAnalysisSummary,
  MultiYearIndicatorKey,
  MultiYearIndicatorPoint,
  MultiYearIndicatorSeries,
  MultiYearIndicatorsDoc,
  RecurringProblemCluster,
  StrategicActionPlanItem,
  StrategicPlanDoc,
  StrongPracticeItem,
  UnmetGoalReasonItem,
  YearlyIndicatorMetric,
  ZumreNeedsAnalysis,
} from '../types/okulGelisimPhase2';
import {
  analyzeWorkProgramBalance,
  fetchAnnualSchoolReportOnce,
  getPreviousAcademicYear,
  getSystemCollectionName,
  normalizeDataStatus,
  sanitizeAcademicYearKey,
} from './okulGelisimService';
import { maskSensitivePii } from './piiSanitizer';

export const OKUL_GELISIM_INDICATORS_DOC_ID = 'okul_gelisim_indicators';

export const getStrategicPlanDocId = (academicYear: string): string =>
  `okul_gelisim_strategy_${sanitizeAcademicYearKey(academicYear)}`;

const clampStr = (val: unknown, maxLen = 2500): string =>
  typeof val === 'string' ? val.trim().slice(0, maxLen) : '';

export const createEmptyYearIndicatorsRow = (): Record<
  MultiYearIndicatorKey,
  YearlyIndicatorMetric
> => {
  const row = {} as Record<MultiYearIndicatorKey, YearlyIndicatorMetric>;
  MULTI_YEAR_7_INDICATORS.forEach((ind) => {
    row[ind.key] = {
      value: null,
      status: 'pending_data',
      unitLabel: ind.defaultUnit,
      note: '',
    };
  });
  return row;
};

/**
 * Generates an ordered chronological list of up to `count` academic years ending at `endYear`
 * (merged with any existing saved years).
 */
export const buildChronologicalYearWindow = (
  endYear: string,
  extraYears: string[] = [],
  windowSize = 5
): string[] => {
  const set = new Set<string>();
  let cursor: string | null = endYear;
  for (let i = 0; i < windowSize && cursor; i += 1) {
    set.add(cursor);
    cursor = getPreviousAcademicYear(cursor);
  }
  extraYears.forEach((y) => {
    if (y && /^\d{4}-\d{4}$/.test(y.trim())) set.add(y.trim());
  });
  return Array.from(set).sort().slice(-Math.max(windowSize, 5));
};

/**
 * Computes multi-year 7-indicator trend series, recurring problems, strong practices,
 * and unmet development goals with probable causes from saved reports and indicator data.
 */
export const computeMultiYearAnalysis = (params: {
  yearsOrder: string[];
  indicatorsDoc: MultiYearIndicatorsDoc;
  reportsByYear: Record<string, AnnualSchoolReportDoc | null>;
  currentWorkProgramTasks?: WorkProgramTask[];
  activeAcademicYear?: string;
}): MultiYearAnalysisSummary => {
  const { yearsOrder, indicatorsDoc, reportsByYear, currentWorkProgramTasks, activeAcademicYear } =
    params;

  const sortedYears = [...yearsOrder].sort();

  // Compute live institutional completion % for active year if indicator is pending & tasks exist
  const activeTaskList = (currentWorkProgramTasks || []).filter((t) => t.status !== 'cancelled');
  const liveWorkCompletionPct =
    activeTaskList.length > 0
      ? Math.round(
          (activeTaskList.filter((t) => t.status === 'completed').length / activeTaskList.length) *
            100
        )
      : null;

  const series: MultiYearIndicatorSeries[] = MULTI_YEAR_7_INDICATORS.map((ind) => {
    const points: MultiYearIndicatorPoint[] = sortedYears.map((year) => {
      const saved = indicatorsDoc.years?.[year]?.[ind.key];
      if (saved) {
        return {
          year,
          value:
            saved.status === 'measured' && typeof saved.value === 'number' && Number.isFinite(saved.value)
              ? saved.value
              : null,
          status: normalizeDataStatus(saved.status),
          unitLabel: saved.unitLabel || ind.defaultUnit,
          note: saved.note || '',
        };
      }
      // Auto-suggest institutional completion % for active academic year if tasks exist and no manual override yet
      if (
        ind.key === 'kurumsalGelisim' &&
        year === activeAcademicYear &&
        liveWorkCompletionPct !== null
      ) {
        return {
          year,
          value: liveWorkCompletionPct,
          status: 'measured',
          unitLabel: '% Tamamlama',
          note: 'Yıllık Çalışma Programı görev tamamlama oranından otomatik hesaplandı',
        };
      }
      return {
        year,
        value: null,
        status: 'pending_data',
        unitLabel: ind.defaultUnit,
        note: '',
      };
    });

    const measuredPoints = points.filter((p) => p.status === 'measured' && p.value !== null);
    const latestMeasured = measuredPoints.length > 0 ? measuredPoints[measuredPoints.length - 1] : null;
    const previousMeasured =
      measuredPoints.length > 1 ? measuredPoints[measuredPoints.length - 2] : null;
    const delta =
      latestMeasured &&
      previousMeasured &&
      latestMeasured.value !== null &&
      previousMeasured.value !== null
        ? Math.round((latestMeasured.value - previousMeasured.value) * 10) / 10
        : null;

    const trend: MultiYearIndicatorSeries['trend'] =
      delta === null
        ? 'insufficient_data'
        : delta > 0.5
        ? 'up'
        : delta < -0.5
        ? 'down'
        : 'stable';

    return {
      indicator: ind,
      points,
      latestMeasured,
      previousMeasured,
      delta,
      trend,
    };
  });

  // Extract recurring problems across years by section
  const problemMap = new Map<AnnualReportSectionId, RecurringProblemCluster>();
  const strongPractices: StrongPracticeItem[] = [];
  const unmetGoals: UnmetGoalReasonItem[] = [];

  sortedYears.forEach((year) => {
    const rep = reportsByYear[year];
    if (!rep) return;

    ANNUAL_REPORT_10_SECTIONS.forEach((sec) => {
      const secData = rep.sections?.[sec.id];
      if (!secData) return;

      const prob = secData.fields?.karsilasilanSorunlar;
      const cause = secData.fields?.sorununMuhtemelNedeni;
      if (prob?.status === 'measured' && prob.value.trim().length >= 5) {
        const existing = problemMap.get(sec.id);
        const excerpt = {
          year,
          text: prob.value.trim(),
          rootCause:
            cause?.status === 'measured' && cause.value.trim() ? cause.value.trim() : undefined,
        };
        if (existing) {
          if (!existing.yearsObserved.includes(year)) existing.yearsObserved.push(year);
          existing.excerpts.push(excerpt);
        } else {
          problemMap.set(sec.id, {
            id: `prob_${sec.id}`,
            themeLabel: sec.shortTitle,
            sectionTitle: `${sec.number}. ${sec.title}`,
            yearsObserved: [year],
            excerpts: [excerpt],
          });
        }
      }

      const resultField = secData.fields?.eldeEdilenSonuc;
      if (resultField?.status === 'measured' && resultField.value.trim().length >= 10) {
        strongPractices.push({
          id: `sp_${year}_${sec.id}`,
          year,
          sectionTitle: `${sec.number}. ${sec.shortTitle}`,
          text: resultField.value.trim(),
        });
      }
    });

    // Unmet or partially achieved goals with linked section root-cause
    (rep.localGoals || []).forEach((goal) => {
      if (!goal.title.trim()) return;
      if (goal.status !== 'achieved') {
        const secDef = ANNUAL_REPORT_10_SECTIONS.find((s) => s.id === goal.relatedSectionId);
        const linkedSec = rep.sections?.[goal.relatedSectionId];
        const causeVal = linkedSec?.fields?.sorununMuhtemelNedeni;
        const probVal = linkedSec?.fields?.karsilasilanSorunlar;
        const possibleReason =
          causeVal?.status === 'measured' && causeVal.value.trim()
            ? causeVal.value.trim()
            : probVal?.status === 'measured' && probVal.value.trim()
            ? probVal.value.trim()
            : 'İlgili rapor başlığında kök neden henüz girilmemiş.';

        unmetGoals.push({
          id: `ug_${year}_${goal.id}`,
          year,
          goal,
          sectionTitle: secDef ? `${secDef.number}. ${secDef.shortTitle}` : 'Genel',
          possibleReason,
        });
      }
    });
  });

  // Prioritize problems observed in 2+ years first, then recent single-year problems
  const recurringProblems = Array.from(problemMap.values()).sort(
    (a, b) => b.yearsObserved.length - a.yearsObserved.length
  );

  return {
    yearsOrder: sortedYears,
    series,
    recurringProblems,
    strongPractices: strongPractices.reverse().slice(0, 12),
    unmetGoals: unmetGoals.reverse(),
  };
};

// ---------------- Zümre Gelişim Panosu & Okul İhtiyaç Analizi ----------------

const MATERIAL_KEYWORDS = [
  'materyal',
  'kaynak',
  'kitap',
  'deney',
  'laboratuvar',
  'akıllı tahta',
  'projeksiyon',
  'atölye',
  'donanım',
  'fotokopi',
  'yazıcı',
  'kütüphane',
  'araç',
  'gereç',
  'dijital',
  'uygulama',
];

const TRAINING_KEYWORDS = [
  'hizmet içi',
  'hizmetici',
  'seminer',
  'eğitim',
  'atölye',
  'çalıştay',
  'yöntem',
  'teknik',
  'rehberlik',
  'koçluk',
  'ölçme',
  'yapay zeka',
  'yapay zekâ',
];

const INTERDISCIPLINARY_THEMES: Array<{ theme: string; keywords: string[] }> = [
  {
    theme: 'Okuduğunu Anlama ve Problem Çözme (Türkçe – Matematik – Fen)',
    keywords: ['okuma', 'anlama', 'paragraf', 'problem', 'yorum', 'okuryazar'],
  },
  {
    theme: 'Değerler Eğitimi, Kültür ve Sosyal Sorumluluk Projeleri',
    keywords: ['değer', 'kültür', 'yardım', 'sosyal', 'gönüllü', 'ramazan', 'sergi', 'tiyatro'],
  },
  {
    theme: 'Bilim, Teknoloji, TÜBİTAK ve TEKNOFEST Çalışmaları',
    keywords: ['tübitak', 'tubitak', 'teknofest', 'bilim', 'robotik', 'kodlama', 'proje', 'deney'],
  },
  {
    theme: 'Dil Becerileri, Konuşma ve Uluslararası/eTwinning Projeleri',
    keywords: ['etwinning', 'dil', 'konuşma', 'kelime', 'ingilizce', 'arapça', 'sunum', 'münazara'],
  },
  {
    theme: 'Sağlıklı Yaşam, Spor ve Çevre Bilinci',
    keywords: ['spor', 'turnuva', 'çevre', 'doğa', 'sıfır atık', 'gezi', 'sağlık'],
  },
];

const normTr = (s: string) => s.trim().toLocaleLowerCase('tr-TR');

export const computeZumreNeedsAnalysis = (
  reports: TeacherAnnualReport[]
): ZumreNeedsAnalysis => {
  const submittedOrApproved = reports.filter(
    (r) => r.status === 'submitted' || r.status === 'approved'
  );
  // Analyze submitted/approved primarily; if none yet, analyze drafts too so panel isn't silent during drafting
  const sourceReports = submittedOrApproved.length > 0 ? submittedOrApproved : reports;

  const branchMap = new Map<string, BranchNeedsSummary>();
  const commonTeachingNeeds: Array<{ branch: string; text: string }> = [];
  const learningOutcomeGaps: Array<{ branch: string; text: string }> = [];
  const materialAndTrainingNeeds: Array<{
    branch: string;
    text: string;
    category: 'materyal' | 'hizmet_ici' | 'genel';
  }> = [];

  sourceReports.forEach((rep) => {
    const branchLabel = (rep.branch || 'Genel / Branş Belirtilmedi').trim();
    const key = normTr(branchLabel);
    if (!branchMap.has(key)) {
      branchMap.set(key, {
        branchName: branchLabel,
        reportCount: 0,
        approvedOrSubmittedCount: 0,
        reporters: [],
        teachingNeeds: [],
        learningOutcomeGaps: [],
        materialAndTrainingNeeds: [],
        projectOpportunities: [],
      });
    }
    const bucket = branchMap.get(key)!;
    bucket.reportCount += 1;
    if (rep.status === 'submitted' || rep.status === 'approved') {
      bucket.approvedOrSubmittedCount += 1;
    }
    if (rep.teacherName && !bucket.reporters.includes(rep.teacherName)) {
      bucket.reporters.push(rep.teacherName);
    }

    const pushUnique = (arr: string[], text: string) => {
      const cleaned = text.trim();
      if (cleaned && !arr.includes(cleaned)) arr.push(cleaned);
    };

    const mufredat = rep.sections?.mufredatGerceklesme;
    const destek = rep.sections?.ogrenciDestekTelafi;
    const akademik = rep.sections?.akademikAnaliz;
    const sosyal = rep.sections?.sosyalProjeKatki;
    const sorun = rep.sections?.sorunlarCozumler;
    const oneri = rep.sections?.gelecekYilOnerileri;

    if (destek?.status === 'measured' && destek.value.trim()) {
      pushUnique(bucket.teachingNeeds, destek.value);
      commonTeachingNeeds.push({ branch: branchLabel, text: destek.value.trim() });
    }
    if (mufredat?.status === 'measured' && mufredat.value.trim()) {
      pushUnique(bucket.teachingNeeds, mufredat.value);
    }

    if (akademik?.status === 'measured' && akademik.value.trim()) {
      pushUnique(bucket.learningOutcomeGaps, akademik.value);
      learningOutcomeGaps.push({ branch: branchLabel, text: akademik.value.trim() });
    }

    // Material & in-service training extraction from problems & recommendations
    [sorun, oneri].forEach((f) => {
      if (f?.status !== 'measured' || !f.value.trim()) return;
      const val = f.value.trim();
      const lower = normTr(val);
      const hasMat = MATERIAL_KEYWORDS.some((kw) => lower.includes(kw));
      const hasTrain = TRAINING_KEYWORDS.some((kw) => lower.includes(kw));
      if (hasMat || hasTrain || f === oneri) {
        pushUnique(bucket.materialAndTrainingNeeds, val);
        materialAndTrainingNeeds.push({
          branch: branchLabel,
          text: val,
          category: hasMat ? 'materyal' : hasTrain ? 'hizmet_ici' : 'genel',
        });
      }
    });

    if (sosyal?.status === 'measured' && sosyal.value.trim()) {
      pushUnique(bucket.projectOpportunities, sosyal.value);
    }
  });

  // Detect interdisciplinary project opportunities across branches
  const branches = Array.from(branchMap.values()).sort((a, b) =>
    a.branchName.localeCompare(b.branchName, 'tr-TR')
  );
  const interdisciplinaryOpportunities: InterdisciplinaryOpportunity[] = [];

  INTERDISCIPLINARY_THEMES.forEach((themeDef, idx) => {
    const matchedBranches = new Set<string>();
    const excerpts: string[] = [];

    sourceReports.forEach((rep) => {
      const combined = [
        rep.sections?.sosyalProjeKatki?.value,
        rep.sections?.gelecekYilOnerileri?.value,
        rep.sections?.ogrenciDestekTelafi?.value,
        rep.sections?.akademikAnaliz?.value,
      ]
        .filter(Boolean)
        .join(' ');
      const lower = normTr(combined);
      if (themeDef.keywords.some((kw) => lower.includes(kw))) {
        const bName = (rep.branch || 'Genel').trim();
        matchedBranches.add(bName);
        const snippet = (
          rep.sections?.sosyalProjeKatki?.value ||
          rep.sections?.gelecekYilOnerileri?.value ||
          rep.sections?.akademikAnaliz?.value ||
          ''
        )
          .trim()
          .slice(0, 180);
        if (snippet && excerpts.length < 3) {
          excerpts.push(`${bName}: ${snippet}`);
        }
      }
    });

    if (matchedBranches.size >= 2 || (matchedBranches.size === 1 && branches.length === 1)) {
      interdisciplinaryOpportunities.push({
        id: `inter_${idx + 1}`,
        theme: themeDef.theme,
        branches: Array.from(matchedBranches),
        evidenceExcerpts: excerpts,
      });
    }
  });

  return {
    totalReports: reports.length,
    submittedOrApprovedReports: submittedOrApproved.length,
    branchCount: branches.length,
    branches,
    commonTeachingNeeds: commonTeachingNeeds.slice(0, 15),
    learningOutcomeGaps: learningOutcomeGaps.slice(0, 15),
    materialAndTrainingNeeds: materialAndTrainingNeeds.slice(0, 18),
    interdisciplinaryOpportunities,
  };
};

// ---------------- Strategic Action Plan Draft Generator ----------------

export const generateDraftStrategicPlansFromReport = (params: {
  annualReport: AnnualSchoolReportDoc;
  multiYearAnalysis: MultiYearAnalysisSummary;
  existingItems: StrategicActionPlanItem[];
}): StrategicActionPlanItem[] => {
  const { annualReport, multiYearAnalysis, existingItems } = params;
  const now = new Date().toISOString();
  const existingTitles = new Set(existingItems.map((i) => normTr(i.title)));
  const generated: StrategicActionPlanItem[] = [];

  ANNUAL_REPORT_10_SECTIONS.forEach((sec) => {
    const secData = annualReport.sections?.[sec.id];
    const prob = secData?.fields?.karsilasilanSorunlar;
    if (!prob || prob.status !== 'measured' || prob.value.trim().length < 5) return;

    const title = `${sec.number}. ${sec.shortTitle} Gelişim Eylemi`;
    if (existingTitles.has(normTr(title))) return;

    const recurringMatch = multiYearAnalysis.recurringProblems.find(
      (rp) => rp.id === `prob_${sec.id}`
    );
    const durationText =
      recurringMatch && recurringMatch.yearsObserved.length > 1
        ? `${recurringMatch.yearsObserved.length} yıldır (${recurringMatch.yearsObserved.join(', ')})`
        : `${annualReport.academicYear} eğitim-öğretim yılı`;

    const indicatorMatch =
      MULTI_YEAR_7_INDICATORS.find((ind) => ind.relatedSectionId === sec.id)?.key ||
      'kurumsalGelisim';

    generated.push({
      id: `sp_auto_${Date.now()}_${sec.number}`,
      title,
      indicatorKey: indicatorMatch,
      relatedSectionId: sec.id,
      sorunNedir: prob.value.trim(),
      neZamandirDevamEdiyor: durationText,
      hangiGruplariEtkiliyor: sec.ownerHint,
      olasiNedenler:
        secData.fields.sorununMuhtemelNedeni?.status === 'measured'
          ? secData.fields.sorununMuhtemelNedeni.value.trim()
          : '',
      dahaOnceNeYapildi:
        secData.fields.yapilanCalismalar?.status === 'measured'
          ? secData.fields.yapilanCalismalar.value.trim()
          : '',
      uygulanabilirCozum:
        secData.fields.gelecekYilOnerisi?.status === 'measured'
          ? secData.fields.gelecekYilOnerisi.value.trim()
          : secData.fields.gelisimIhtiyaci?.status === 'measured'
          ? secData.fields.gelisimIhtiyaci.value.trim()
          : '',
      basariGostergesi:
        secData.fields.eldeEdilenSonuc?.status === 'measured'
          ? `Önceki sonuç (${secData.fields.eldeEdilenSonuc.value.trim().slice(0, 120)}) üzerine ölçülebilir iyileşme`
          : 'Dönem sonu ölçümünde belirlenen hedefe ulaşılması',
      sorumlu: sec.ownerHint,
      takvim: `${annualReport.academicYear} (Eylül – Haziran)`,
      status: 'planned',
      progressPercent: null,
      monitoringLogs: [],
      source: 'from_report',
      createdAt: now,
      updatedAt: now,
    });
  });

  return generated;
};

// ---------------- PII-Sanitized Institutional Context Builder for ARİF Assistant ----------------

/**
 * Builds a strictly aggregated, PII-masked institutional snapshot for the ARİF Gelişim Asistanı.
 * Guarantees ZERO individual student names, TC numbers, phones, emails, or personal student records leave the browser.
 */
export const buildSanitizedInstitutionalContext = (params: {
  schoolName: string;
  schoolType: string;
  academicYear: string;
  schoolLiveStats: {
    classCount: number;
    studentCount: number;
    teacherCount: number;
    clubCount: number;
  };
  annualReport: AnnualSchoolReportDoc;
  multiYearAnalysis: MultiYearAnalysisSummary;
  zumreAnalysis: ZumreNeedsAnalysis;
  workProgramTasks: WorkProgramTask[];
  staffUsers: Array<{ id?: string; username?: string; name?: string; role?: string; branch?: string }>;
  strategicItems: StrategicActionPlanItem[];
  knownStudentNames: string[];
}): string => {
  const {
    schoolName,
    schoolType,
    academicYear,
    schoolLiveStats,
    annualReport,
    multiYearAnalysis,
    zumreAnalysis,
    workProgramTasks,
    staffUsers,
    strategicItems,
    knownStudentNames,
  } = params;

  const workBalance = analyzeWorkProgramBalance({
    tasks: workProgramTasks,
    staffUsers,
    annualReport,
  });

  const lines: string[] = [];
  lines.push(`KURUM ÖZETİ: ${schoolName} (${schoolType}) | Dönem: ${academicYear}`);
  lines.push(
    `TOPLULAŞTIRILMIŞ SAYILAR: ${schoolLiveStats.classCount} şube, ${schoolLiveStats.studentCount} öğrenci, ${schoolLiveStats.teacherCount} öğretmen, ${schoolLiveStats.clubCount} kulüp.`
  );

  // 7 Multi-Year Indicators
  lines.push('\n--- 7 ANA GÖSTERGE (SON YILLAR) ---');
  multiYearAnalysis.series.forEach((s) => {
    const pointStr = s.points
      .map(
        (p) =>
          `${p.year}: ${
            p.status === 'measured' && p.value !== null
              ? `${p.value} ${p.unitLabel || ''}`.trim()
              : DATA_STATUS_META[p.status].shortLabel
          }`
      )
      .join(' | ');
    lines.push(`• ${s.indicator.label}: ${pointStr}`);
  });

  // Annual Report Summary (problems, needs, next-year proposals)
  lines.push('\n--- YILLIK OKUL RAPORU ÖZETİ ---');
  ANNUAL_REPORT_10_SECTIONS.forEach((sec) => {
    const sData = annualReport.sections?.[sec.id];
    if (!sData) return;
    const parts: string[] = [];
    if (sData.fields.mevcutDurum?.status === 'measured' && sData.fields.mevcutDurum.value.trim()) {
      parts.push(`Mevcut: ${sData.fields.mevcutDurum.value.trim().slice(0, 220)}`);
    }
    if (
      sData.fields.karsilasilanSorunlar?.status === 'measured' &&
      sData.fields.karsilasilanSorunlar.value.trim()
    ) {
      parts.push(`Sorun: ${sData.fields.karsilasilanSorunlar.value.trim().slice(0, 220)}`);
    }
    if (
      sData.fields.sorununMuhtemelNedeni?.status === 'measured' &&
      sData.fields.sorununMuhtemelNedeni.value.trim()
    ) {
      parts.push(`Neden: ${sData.fields.sorununMuhtemelNedeni.value.trim().slice(0, 180)}`);
    }
    if (
      sData.fields.gelecekYilOnerisi?.status === 'measured' &&
      sData.fields.gelecekYilOnerisi.value.trim()
    ) {
      parts.push(`Öneri: ${sData.fields.gelecekYilOnerisi.value.trim().slice(0, 180)}`);
    }
    if (parts.length > 0) {
      lines.push(`${sec.number}. ${sec.shortTitle}: ${parts.join(' // ')}`);
    }
  });

  // Local Goals
  if (annualReport.localGoals.length > 0) {
    lines.push('\n--- YEREL GELİŞİM HEDEFLERİ ---');
    annualReport.localGoals.forEach((g, idx) => {
      lines.push(
        `${idx + 1}. ${g.title} (Gösterge: ${g.indicator || '—'}, Hedef: ${g.target || '—'}, Durum: ${g.status})`
      );
    });
  }

  // Recurring Problems & Unmet Goals
  if (multiYearAnalysis.recurringProblems.length > 0) {
    lines.push('\n--- TEKRARLAYAN SORUNLAR ---');
    multiYearAnalysis.recurringProblems.slice(0, 6).forEach((rp) => {
      lines.push(
        `• ${rp.sectionTitle} (${rp.yearsObserved.join(', ')}): ${rp.excerpts[rp.excerpts.length - 1]?.text.slice(0, 180)}`
      );
    });
  }

  // Zümre Needs
  if (zumreAnalysis.branches.length > 0) {
    lines.push('\n--- ZÜMRE İHTİYAÇ ÖZETİ ---');
    zumreAnalysis.branches.slice(0, 8).forEach((b) => {
      const gap = b.learningOutcomeGaps[0]?.slice(0, 140) || '';
      const need = b.materialAndTrainingNeeds[0]?.slice(0, 140) || '';
      lines.push(`• ${b.branchName} (${b.reportCount} rapor): ${[gap, need].filter(Boolean).join(' | ')}`);
    });
  }

  // Work Program Summary
  lines.push('\n--- YILLIK ÇALIŞMA PROGRAMI ---');
  lines.push(
    `Toplam ${workBalance.totalTasks} görev, ${workBalance.completedTasks} tamamlandı, ortalama ${workBalance.meanTasksPerTeacher} görev/öğretmen, ${workBalance.sectionGaps.length} rapor başlığında görev eksik.`
  );

  // Existing Strategic Action Plans
  if (strategicItems.length > 0) {
    lines.push('\n--- MEVCUT STRATEJİK EYLEM PLANLARI ---');
    strategicItems.slice(0, 8).forEach((st, i) => {
      lines.push(`${i + 1}. ${st.title} (${st.status}): ${st.uygulanabilirCozum.slice(0, 160)}`);
    });
  }

  // Collect all teacher names too if needed? Wait: keeping generic role/branch is even safer,
  // and ALWAYS run maskSensitivePii with all known student names!
  const rawContext = lines.join('\n').slice(0, 12000);
  return maskSensitivePii(rawContext, knownStudentNames);
};

// ---------------- Firestore Layer (`system_{schoolId}`) ----------------

export const subscribeMultiYearIndicators = (
  schoolId: string,
  onData: (docData: MultiYearIndicatorsDoc) => void,
  onError?: (err: unknown) => void
): Unsubscribe => {
  const colName = getSystemCollectionName(schoolId);
  const ref = doc(db, colName, OKUL_GELISIM_INDICATORS_DOC_ID);
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        const d = snap.data() as Partial<MultiYearIndicatorsDoc>;
        onData({
          schoolId: d.schoolId || schoolId,
          years: d.years && typeof d.years === 'object' ? d.years : {},
          updatedAt: d.updatedAt || '',
          updatedBy: d.updatedBy || '',
        });
      } else {
        onData({
          schoolId,
          years: {},
          updatedAt: '',
          updatedBy: '',
        });
      }
    },
    (error) => {
      console.error('subscribeMultiYearIndicators error:', error);
      onError?.(error);
    }
  );
};

export const saveMultiYearIndicators = async (
  schoolId: string,
  years: Record<string, Record<MultiYearIndicatorKey, YearlyIndicatorMetric>>,
  actorName: string
): Promise<void> => {
  const colName = getSystemCollectionName(schoolId);
  const sanitizedYears: Record<string, Record<MultiYearIndicatorKey, YearlyIndicatorMetric>> = {};

  Object.entries(years).forEach(([yearKey, row]) => {
    const cleanRow = createEmptyYearIndicatorsRow();
    MULTI_YEAR_7_INDICATORS.forEach((ind) => {
      const rawMetric = row?.[ind.key];
      const status = normalizeDataStatus(rawMetric?.status);
      const val =
        status === 'measured' &&
        typeof rawMetric?.value === 'number' &&
        Number.isFinite(rawMetric.value)
          ? Math.round(rawMetric.value * 100) / 100
          : null;
      cleanRow[ind.key] = {
        value: val,
        status: status === 'measured' && val === null ? 'pending_data' : status,
        unitLabel: clampStr(rawMetric?.unitLabel || ind.defaultUnit, 40),
        note: clampStr(rawMetric?.note || '', 300),
      };
    });
    sanitizedYears[yearKey] = cleanRow;
  });

  await setDoc(doc(db, colName, OKUL_GELISIM_INDICATORS_DOC_ID), {
    schoolId,
    years: sanitizedYears,
    updatedAt: new Date().toISOString(),
    updatedBy: clampStr(actorName, 120) || 'Kullanıcı',
  });
};

export const fetchMultiYearAnnualReports = async (
  schoolId: string,
  years: string[],
  fallback: { schoolName: string; schoolType?: string }
): Promise<Record<string, AnnualSchoolReportDoc | null>> => {
  const entries = await Promise.all(
    years.map(async (y) => {
      try {
        const rep = await fetchAnnualSchoolReportOnce(schoolId, y, fallback);
        return [y, rep] as const;
      } catch {
        return [y, null] as const;
      }
    })
  );
  const out: Record<string, AnnualSchoolReportDoc | null> = {};
  entries.forEach(([y, rep]) => {
    out[y] = rep;
  });
  return out;
};

export const subscribeStrategicPlan = (
  schoolId: string,
  academicYear: string,
  onData: (planDoc: StrategicPlanDoc) => void,
  onError?: (err: unknown) => void
): Unsubscribe => {
  const colName = getSystemCollectionName(schoolId);
  const ref = doc(db, colName, getStrategicPlanDocId(academicYear));
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        const d = snap.data() as Partial<StrategicPlanDoc>;
        onData({
          academicYear: d.academicYear || academicYear,
          schoolId: d.schoolId || schoolId,
          items: Array.isArray(d.items) ? d.items : [],
          updatedAt: d.updatedAt || '',
          updatedBy: d.updatedBy || '',
        });
      } else {
        onData({
          academicYear,
          schoolId,
          items: [],
          updatedAt: '',
          updatedBy: '',
        });
      }
    },
    (error) => {
      console.error('subscribeStrategicPlan error:', error);
      onError?.(error);
    }
  );
};

export const saveStrategicPlan = async (
  schoolId: string,
  academicYear: string,
  items: StrategicActionPlanItem[],
  actorName: string
): Promise<void> => {
  const colName = getSystemCollectionName(schoolId);
  const now = new Date().toISOString();
  const sanitized: StrategicActionPlanItem[] = items.slice(0, 80).map((item) => ({
    id: clampStr(item.id, 80) || `sp_${Date.now()}`,
    title: clampStr(item.title, 240),
    indicatorKey: MULTI_YEAR_7_INDICATORS.some((i) => i.key === item.indicatorKey)
      ? item.indicatorKey
      : 'kurumsalGelisim',
    relatedSectionId: ANNUAL_REPORT_10_SECTIONS.some((s) => s.id === item.relatedSectionId)
      ? item.relatedSectionId
      : 'sec_1_genel_durum',
    ...(item.linkedGoalId ? { linkedGoalId: clampStr(item.linkedGoalId, 80) } : {}),
    sorunNedir: clampStr(item.sorunNedir, 1200),
    neZamandirDevamEdiyor: clampStr(item.neZamandirDevamEdiyor, 240),
    hangiGruplariEtkiliyor: clampStr(item.hangiGruplariEtkiliyor, 400),
    olasiNedenler: clampStr(item.olasiNedenler, 1200),
    dahaOnceNeYapildi: clampStr(item.dahaOnceNeYapildi, 1200),
    uygulanabilirCozum: clampStr(item.uygulanabilirCozum, 1500),
    basariGostergesi: clampStr(item.basariGostergesi, 600),
    sorumlu: clampStr(item.sorumlu, 240),
    takvim: clampStr(item.takvim, 240),
    status:
      item.status === 'planned' ||
      item.status === 'in_progress' ||
      item.status === 'monitoring' ||
      item.status === 'completed' ||
      item.status === 'revised'
        ? item.status
        : 'planned',
    progressPercent:
      typeof item.progressPercent === 'number' && Number.isFinite(item.progressPercent)
        ? Math.max(0, Math.min(100, Math.round(item.progressPercent)))
        : null,
    monitoringLogs: Array.isArray(item.monitoringLogs)
      ? item.monitoringLogs.slice(-20).map((log) => ({
          id: clampStr(log.id, 80) || `ml_${Date.now()}`,
          date: clampStr(log.date, 40) || now,
          note: clampStr(log.note, 800),
          progressPercent:
            typeof log.progressPercent === 'number' && Number.isFinite(log.progressPercent)
              ? Math.max(0, Math.min(100, Math.round(log.progressPercent)))
              : null,
          author: clampStr(log.author, 120),
        }))
      : [],
    source:
      item.source === 'from_report' || item.source === 'from_assistant'
        ? item.source
        : 'manual',
    createdAt: item.createdAt || now,
    updatedAt: item.updatedAt || now,
    updatedBy: clampStr(item.updatedBy || actorName, 120),
  }));

  await setDoc(
    doc(db, colName, getStrategicPlanDocId(academicYear)),
    JSON.parse(
      JSON.stringify({
        academicYear,
        schoolId,
        items: sanitized,
        updatedAt: now,
        updatedBy: clampStr(actorName, 120) || 'Kullanıcı',
      })
    )
  );
};
