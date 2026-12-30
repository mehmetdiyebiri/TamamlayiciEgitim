import {
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  Unsubscribe,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  ANNUAL_REPORT_10_SECTIONS,
  ANNUAL_REPORT_8_FIELDS,
  AnnualReportFieldKey,
  AnnualReportSectionData,
  AnnualReportSectionId,
  AnnualReportStatus,
  AnnualSchoolReportDoc,
  AnnualWorkProgramDoc,
  DataAvailabilityStatus,
  LocalDevelopmentGoal,
  MAX_LOCAL_DEVELOPMENT_GOALS,
  OkulGelisimMetaDoc,
  RECOMMENDED_MIN_LOCAL_GOALS,
  ReportProgramGapItem,
  ReportValidationIssue,
  SCHOOL_TYPE_PRESET_FIELDS,
  SchoolSpecificField,
  StructuredReportField,
  TEACHER_REPORT_SECTIONS,
  TeacherAnnualReport,
  TeacherAnnualReportsDoc,
  TeacherReportSectionKey,
  TeacherReportType,
  TeacherWorkloadStat,
  WorkProgramBalanceAnalysis,
  WorkProgramTask,
} from '../types/okulGelisim';

const MAX_TEXT_LENGTH = 4000;
const MAX_SHORT_LENGTH = 300;
const MAX_VERSION_HISTORY = 25;

export const getSystemCollectionName = (schoolId: string): string =>
  !schoolId || schoolId === 'default' ? 'system' : `system_${schoolId}`;

export const sanitizeAcademicYearKey = (academicYear: string): string => {
  const cleaned = String(academicYear || '')
    .trim()
    .replace(/[^0-9a-zA-Z]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || '2025_2026';
};

export const getPreviousAcademicYear = (academicYear: string): string | null => {
  const match = String(academicYear || '').trim().match(/^(\d{4})\s*[-/]\s*(\d{4})$/);
  if (!match) return null;
  const start = parseInt(match[1], 10);
  const end = parseInt(match[2], 10);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start <= 2000) return null;
  return `${start - 1}-${end - 1}`;
};

export const getAnnualReportDocId = (academicYear: string): string =>
  `okul_gelisim_annual_${sanitizeAcademicYearKey(academicYear)}`;

export const getWorkProgramDocId = (academicYear: string): string =>
  `okul_gelisim_workplan_${sanitizeAcademicYearKey(academicYear)}`;

export const getTeacherReportsDocId = (academicYear: string): string =>
  `okul_gelisim_teacher_reports_${sanitizeAcademicYearKey(academicYear)}`;

export const OKUL_GELISIM_META_DOC_ID = 'okul_gelisim_meta';

const clampStr = (val: unknown, maxLen = MAX_TEXT_LENGTH): string =>
  typeof val === 'string' ? val.trim().slice(0, maxLen) : '';

export const normalizeDataStatus = (val: unknown): DataAvailabilityStatus => {
  if (
    val === 'measured' ||
    val === 'not_measured' ||
    val === 'not_applicable' ||
    val === 'pending_data'
  ) {
    return val;
  }
  return 'pending_data';
};

/**
 * Checks whether a value looks like a placeholder "0" entered when no real data exists.
 * Per institutional rule: if data does not exist, never write "0"; use Ölçülmedi / Uygulanamaz / Veri Bekleniyor.
 */
export const isBareZeroPlaceholder = (rawValue: string): boolean => {
  const trimmed = String(rawValue || '').trim();
  if (!trimmed) return false;
  return /^([%₺]?\s*0+([.,]0+)?\s*[%₺]?|-+|yok|n\/a|na)$/i.test(trimmed);
};

export const createEmptyStructuredField = (
  defaultStatus: DataAvailabilityStatus = 'pending_data'
): StructuredReportField => ({
  value: '',
  status: defaultStatus,
});

export const createDefaultSectionData = (
  sectionId: AnnualReportSectionId
): AnnualReportSectionData => {
  const fields = {} as Record<AnnualReportFieldKey, StructuredReportField>;
  ANNUAL_REPORT_8_FIELDS.forEach((f) => {
    fields[f.key] = createEmptyStructuredField('pending_data');
  });
  return {
    sectionId,
    fields,
    sectionNote: '',
  };
};

export const resolveSchoolTypePresetFields = (schoolType: string): SchoolSpecificField[] => {
  const normalized = String(schoolType || '').trim();
  const matchedKey = Object.keys(SCHOOL_TYPE_PRESET_FIELDS).find(
    (k) => k.toLocaleLowerCase('tr-TR') === normalized.toLocaleLowerCase('tr-TR')
  );
  const fallbackKey =
    matchedKey ||
    (normalized.toLocaleLowerCase('tr-TR').includes('imam hatip') &&
    normalized.toLocaleLowerCase('tr-TR').includes('lise')
      ? 'İmam Hatip Lisesi'
      : normalized.toLocaleLowerCase('tr-TR').includes('imam hatip')
      ? 'İmam Hatip Ortaokulu'
      : normalized.toLocaleLowerCase('tr-TR').includes('kurs')
      ? "Kur'an Kursu"
      : normalized.toLocaleLowerCase('tr-TR').includes('özel eğitim')
      ? 'Özel Eğitim'
      : normalized.toLocaleLowerCase('tr-TR').includes('ilkokul')
      ? 'İlkokul'
      : normalized.toLocaleLowerCase('tr-TR').includes('lise')
      ? 'Lise'
      : 'Ortaokul');

  const presets = SCHOOL_TYPE_PRESET_FIELDS[fallbackKey] || SCHOOL_TYPE_PRESET_FIELDS['Ortaokul'];
  return presets.map((item, index) => ({
    id: `sf_preset_${index + 1}`,
    label: item.label,
    category: item.category,
    value: '',
    status: 'pending_data',
    note: '',
  }));
};

export const createDefaultAnnualSchoolReport = (params: {
  academicYear: string;
  schoolId: string;
  schoolName: string;
  schoolType?: string;
  updatedBy?: string;
}): AnnualSchoolReportDoc => {
  const now = new Date().toISOString();
  const sections = {} as Record<AnnualReportSectionId, AnnualReportSectionData>;
  ANNUAL_REPORT_10_SECTIONS.forEach((sec) => {
    sections[sec.id] = createDefaultSectionData(sec.id);
  });
  const schoolType = params.schoolType?.trim() || 'İmam Hatip Ortaokulu';
  return {
    academicYear: params.academicYear,
    schoolId: params.schoolId,
    schoolName: params.schoolName || 'Okul',
    schoolType,
    status: 'draft',
    version: 1,
    lockedForArchive: false,
    sections,
    schoolSpecificFields: resolveSchoolTypePresetFields(schoolType),
    localGoals: [],
    versionHistory: [],
    createdAt: now,
    updatedAt: now,
    updatedBy: params.updatedBy || '',
  };
};

export const normalizeAnnualSchoolReport = (
  raw: Partial<AnnualSchoolReportDoc> | null | undefined,
  fallback: { academicYear: string; schoolId: string; schoolName: string; schoolType?: string }
): AnnualSchoolReportDoc => {
  const base = createDefaultAnnualSchoolReport(fallback);
  if (!raw || typeof raw !== 'object') return base;

  const sections = {} as Record<AnnualReportSectionId, AnnualReportSectionData>;
  ANNUAL_REPORT_10_SECTIONS.forEach((sec) => {
    const rawSec = raw.sections?.[sec.id];
    const fields = {} as Record<AnnualReportFieldKey, StructuredReportField>;
    ANNUAL_REPORT_8_FIELDS.forEach((f) => {
      const rf = rawSec?.fields?.[f.key];
      const val = clampStr(rf?.value ?? '', MAX_TEXT_LENGTH);
      const status = rf?.status
        ? normalizeDataStatus(rf.status)
        : val
        ? 'measured'
        : 'pending_data';
      fields[f.key] = {
        value: val,
        status,
        ...(rf?.updatedAt ? { updatedAt: String(rf.updatedAt) } : {}),
        ...(rf?.updatedBy ? { updatedBy: clampStr(rf.updatedBy, 120) } : {}),
      };
    });
    sections[sec.id] = {
      sectionId: sec.id,
      fields,
      sectionNote: clampStr(rawSec?.sectionNote ?? '', MAX_TEXT_LENGTH),
      ...(rawSec?.lastUpdatedAt ? { lastUpdatedAt: String(rawSec.lastUpdatedAt) } : {}),
      ...(rawSec?.lastUpdatedBy ? { lastUpdatedBy: clampStr(rawSec.lastUpdatedBy, 120) } : {}),
    };
  });

  const validStatus: AnnualReportStatus =
    raw.status === 'draft' ||
    raw.status === 'pending_approval' ||
    raw.status === 'approved' ||
    raw.status === 'revision_requested'
      ? raw.status
      : 'draft';

  const schoolSpecificFields: SchoolSpecificField[] = Array.isArray(raw.schoolSpecificFields)
    ? raw.schoolSpecificFields.slice(0, 20).map((sf, idx) => ({
        id: clampStr(sf?.id, 80) || `sf_${idx + 1}`,
        label: clampStr(sf?.label, MAX_SHORT_LENGTH),
        category: clampStr(sf?.category, 100) || 'Okula Özgü Alan',
        value: clampStr(sf?.value, MAX_TEXT_LENGTH),
        status: normalizeDataStatus(sf?.status),
        note: clampStr(sf?.note, 500),
      }))
    : base.schoolSpecificFields;

  const localGoals: LocalDevelopmentGoal[] = Array.isArray(raw.localGoals)
    ? raw.localGoals.slice(0, MAX_LOCAL_DEVELOPMENT_GOALS).map((g, idx) => ({
        id: clampStr(g?.id, 80) || `goal_${idx + 1}`,
        title: clampStr(g?.title, MAX_SHORT_LENGTH),
        indicator: clampStr(g?.indicator, MAX_SHORT_LENGTH),
        baseline: clampStr(g?.baseline, MAX_SHORT_LENGTH),
        baselineStatus: normalizeDataStatus(g?.baselineStatus),
        target: clampStr(g?.target, MAX_SHORT_LENGTH),
        relatedSectionId: ANNUAL_REPORT_10_SECTIONS.some((s) => s.id === g?.relatedSectionId)
          ? (g.relatedSectionId as AnnualReportSectionId)
          : 'sec_2_akademik',
        responsible: clampStr(g?.responsible, 140),
        status:
          g?.status === 'planned' ||
          g?.status === 'in_progress' ||
          g?.status === 'achieved' ||
          g?.status === 'partially_achieved'
            ? g.status
            : 'planned',
      }))
    : [];

  return {
    ...base,
    academicYear: clampStr(raw.academicYear, 40) || fallback.academicYear,
    schoolId: clampStr(raw.schoolId, 120) || fallback.schoolId,
    schoolName: clampStr(raw.schoolName, 200) || fallback.schoolName,
    schoolType: clampStr(raw.schoolType, 120) || base.schoolType,
    status: validStatus,
    version: typeof raw.version === 'number' && raw.version >= 1 ? Math.floor(raw.version) : 1,
    lockedForArchive: Boolean(raw.lockedForArchive),
    sections,
    schoolSpecificFields,
    localGoals,
    versionHistory: Array.isArray(raw.versionHistory)
      ? raw.versionHistory.slice(-MAX_VERSION_HISTORY)
      : [],
    approvalNote: clampStr(raw.approvalNote, 1000),
    submittedAt: raw.submittedAt ? String(raw.submittedAt) : undefined,
    submittedBy: raw.submittedBy ? clampStr(raw.submittedBy, 120) : undefined,
    approvedAt: raw.approvedAt ? String(raw.approvedAt) : undefined,
    approvedBy: raw.approvedBy ? clampStr(raw.approvedBy, 120) : undefined,
    createdAt: raw.createdAt ? String(raw.createdAt) : base.createdAt,
    updatedAt: raw.updatedAt ? String(raw.updatedAt) : base.updatedAt,
    updatedBy: clampStr(raw.updatedBy, 120),
  };
};

export const computeAnnualReportCompletion = (
  report: AnnualSchoolReportDoc
): {
  resolvedFields: number;
  measuredFields: number;
  pendingFields: number;
  totalFields: number;
  percent: number;
  perSection: Record<
    AnnualReportSectionId,
    { resolved: number; total: number; pending: number; percent: number }
  >;
} => {
  let resolvedFields = 0;
  let measuredFields = 0;
  let pendingFields = 0;
  const totalFields = ANNUAL_REPORT_10_SECTIONS.length * ANNUAL_REPORT_8_FIELDS.length;
  const perSection = {} as Record<
    AnnualReportSectionId,
    { resolved: number; total: number; pending: number; percent: number }
  >;

  ANNUAL_REPORT_10_SECTIONS.forEach((sec) => {
    const secData = report.sections[sec.id];
    let sResolved = 0;
    let sPending = 0;
    const sTotal = ANNUAL_REPORT_8_FIELDS.length;

    ANNUAL_REPORT_8_FIELDS.forEach((f) => {
      const field = secData?.fields?.[f.key];
      const status = field?.status || 'pending_data';
      const val = (field?.value || '').trim();
      if (status === 'measured') {
        if (val.length > 0 && !isBareZeroPlaceholder(val)) {
          sResolved += 1;
          resolvedFields += 1;
          measuredFields += 1;
        } else {
          sPending += 1;
          pendingFields += 1;
        }
      } else if (status === 'not_measured' || status === 'not_applicable') {
        sResolved += 1;
        resolvedFields += 1;
      } else {
        sPending += 1;
        pendingFields += 1;
      }
    });

    perSection[sec.id] = {
      resolved: sResolved,
      total: sTotal,
      pending: sPending,
      percent: Math.round((sResolved / sTotal) * 100),
    };
  });

  return {
    resolvedFields,
    measuredFields,
    pendingFields,
    totalFields,
    percent: Math.round((resolvedFields / totalFields) * 100),
    perSection,
  };
};

/**
 * Validates the Annual School Report for missing fields, invalid bare "0" entries,
 * pending data warnings, logical gaps (problem without root cause/suggestion), and local goal count (3–5).
 */
export const validateAnnualSchoolReport = (
  report: AnnualSchoolReportDoc
): ReportValidationIssue[] => {
  const issues: ReportValidationIssue[] = [];

  ANNUAL_REPORT_10_SECTIONS.forEach((sec) => {
    const secData = report.sections[sec.id];
    ANNUAL_REPORT_8_FIELDS.forEach((f) => {
      const field = secData?.fields?.[f.key];
      const status = field?.status || 'pending_data';
      const val = (field?.value || '').trim();

      if (status === 'measured' && val.length === 0) {
        issues.push({
          id: `missing_${sec.id}_${f.key}`,
          severity: 'error',
          code: 'missing_value',
          sectionId: sec.id,
          fieldKey: f.key,
          title: `${sec.number}. ${sec.shortTitle} — ${f.label}`,
          message:
            '"Veri Var" seçili ancak açıklama boş bırakılmış. Veri yoksa 0 yazmadan "Ölçülmedi", "Uygulanamaz" veya "Veri Bekleniyor" seçiniz.',
        });
      } else if (status === 'measured' && isBareZeroPlaceholder(val)) {
        issues.push({
          id: `zero_${sec.id}_${f.key}`,
          severity: 'error',
          code: 'zero_placeholder',
          sectionId: sec.id,
          fieldKey: f.key,
          title: `${sec.number}. ${sec.shortTitle} — ${f.label}`,
          message: `Veri yoksa "${val}" (sıfır/yok) yazılmaz; bunun yerine "Ölçülmedi", "Uygulanamaz" veya "Veri Bekleniyor" durumunu işaretleyiniz.`,
        });
      } else if (status === 'pending_data') {
        issues.push({
          id: `pending_${sec.id}_${f.key}`,
          severity: 'warning',
          code: 'pending_data',
          sectionId: sec.id,
          fieldKey: f.key,
          title: `${sec.number}. ${sec.shortTitle} — ${f.label}`,
          message:
            'Bu alan "Veri Bekleniyor" durumunda. Onay öncesi ölçüm verisini giriniz veya "Ölçülmedi / Uygulanamaz" olarak netleştiriniz.',
        });
      }
    });

    // Logical consistency: If "Karşılaşılan sorunlar" has measured text, expect root cause or next-year suggestion
    const problemField = secData?.fields?.karsilasilanSorunlar;
    const causeField = secData?.fields?.sorununMuhtemelNedeni;
    const nextSuggestion = secData?.fields?.gelecekYilOnerisi;
    if (
      problemField?.status === 'measured' &&
      problemField.value.trim().length >= 5 &&
      !isBareZeroPlaceholder(problemField.value)
    ) {
      const hasCause =
        (causeField?.status === 'measured' && causeField.value.trim().length > 0) ||
        causeField?.status === 'not_applicable';
      const hasSuggestion =
        (nextSuggestion?.status === 'measured' && nextSuggestion.value.trim().length > 0) ||
        nextSuggestion?.status === 'not_applicable';
      if (!hasCause || !hasSuggestion) {
        issues.push({
          id: `logic_${sec.id}`,
          severity: 'warning',
          code: 'logic_gap',
          sectionId: sec.id,
          title: `${sec.number}. ${sec.shortTitle} — Sorun / Öneri Tutarsızlığı`,
          message:
            '"Karşılaşılan sorunlar" girilmiş ancak "Sorunun muhtemel nedeni" veya "Gelecek yıl önerisi" tamamlanmamış.',
        });
      }
    }
  });

  // School-specific fields check
  (report.schoolSpecificFields || []).forEach((sf) => {
    if (sf.status === 'measured' && (!sf.value.trim() || isBareZeroPlaceholder(sf.value))) {
      issues.push({
        id: `sf_zero_${sf.id}`,
        severity: 'error',
        code: 'zero_placeholder',
        title: `Okula Özgü Alan — ${sf.label || 'Adsız Alan'}`,
        message:
          'Veri bulunmayan okula özgü alanda 0/boş değer yerine "Ölçülmedi", "Uygulanamaz" veya "Veri Bekleniyor" seçiniz.',
      });
    }
  });

  // Local goals count (recommended 3-5, hard cap 5)
  const validGoals = (report.localGoals || []).filter((g) => g.title.trim().length > 0);
  if (validGoals.length < RECOMMENDED_MIN_LOCAL_GOALS) {
    issues.push({
      id: 'goal_count_low',
      severity: 'warning',
      code: 'goal_count',
      title: 'Yerel Gelişim Hedefleri (Önerilen: 3–5 Hedef)',
      message: `Şu an ${validGoals.length} yerel gelişim hedefi tanımlı. Kurumsal odak için en az ${RECOMMENDED_MIN_LOCAL_GOALS}, en fazla ${MAX_LOCAL_DEVELOPMENT_GOALS} hedef belirlenmesi önerilir.`,
    });
  } else if (validGoals.length > MAX_LOCAL_DEVELOPMENT_GOALS) {
    issues.push({
      id: 'goal_count_high',
      severity: 'error',
      code: 'goal_count',
      title: 'Yerel Gelişim Hedefleri Sınırı Aşıldı',
      message: `En fazla ${MAX_LOCAL_DEVELOPMENT_GOALS} yerel gelişim hedefi eklenebilir.`,
    });
  }

  validGoals.forEach((g) => {
    if (g.baselineStatus === 'measured' && isBareZeroPlaceholder(g.baseline)) {
      issues.push({
        id: `goal_zero_${g.id}`,
        severity: 'error',
        code: 'zero_placeholder',
        title: `Yerel Hedef — ${g.title}`,
        message:
          'Başlangıç değerinde veri yoksa "0" yerine "Ölçülmedi" veya "Veri Bekleniyor" seçiniz.',
      });
    }
  });

  return issues;
};

/**
 * Brings previous academic year's summary data into current report's "Geçen yılla karşılaştırma"
 * and school-specific field references without overwriting any already-filled current-year values
 * and without mutating the previous year's archived record.
 */
export const mergePreviousYearIntoReport = (
  currentReport: AnnualSchoolReportDoc,
  previousReport: AnnualSchoolReportDoc
): { updatedReport: AnnualSchoolReportDoc; importedCount: number } => {
  let importedCount = 0;
  const nextSections = { ...currentReport.sections };

  ANNUAL_REPORT_10_SECTIONS.forEach((sec) => {
    const prevSec = previousReport.sections?.[sec.id];
    const currSec = currentReport.sections[sec.id] || createDefaultSectionData(sec.id);
    if (!prevSec) return;

    const prevCurrent = prevSec.fields?.mevcutDurum;
    const prevSuggestion = prevSec.fields?.gelecekYilOnerisi;
    const lines: string[] = [];

    if (prevCurrent?.status === 'measured' && prevCurrent.value.trim()) {
      lines.push(`[${previousReport.academicYear} Mevcut Durum]: ${prevCurrent.value.trim()}`);
    } else if (prevCurrent?.status === 'not_measured' || prevCurrent?.status === 'not_applicable') {
      lines.push(
        `[${previousReport.academicYear} Mevcut Durum]: ${
          prevCurrent.status === 'not_measured' ? 'Ölçülmedi' : 'Uygulanamaz'
        }`
      );
    }

    if (prevSuggestion?.status === 'measured' && prevSuggestion.value.trim()) {
      lines.push(`[${previousReport.academicYear} Gelecek Yıl Önerisi]: ${prevSuggestion.value.trim()}`);
    }

    if (lines.length === 0) return;

    const existingComparison = currSec.fields.gecenYillaKarsilastirma;
    const existingVal = (existingComparison?.value || '').trim();
    const referenceBlock = lines.join('\n');

    if (!existingVal) {
      nextSections[sec.id] = {
        ...currSec,
        fields: {
          ...currSec.fields,
          gecenYillaKarsilastirma: {
            ...existingComparison,
            value: referenceBlock,
            status: 'measured',
          },
        },
      };
      importedCount += 1;
    } else if (!existingVal.includes(`[${previousReport.academicYear}`)) {
      nextSections[sec.id] = {
        ...currSec,
        fields: {
          ...currSec.fields,
          gecenYillaKarsilastirma: {
            ...existingComparison,
            value: `${existingVal}\n\n${referenceBlock}`,
            status: 'measured',
          },
        },
      };
      importedCount += 1;
    }
  });

  // Also carry over custom school-specific field definitions if missing
  const existingLabels = new Set(
    (currentReport.schoolSpecificFields || []).map((sf) =>
      sf.label.trim().toLocaleLowerCase('tr-TR')
    )
  );
  const mergedSpecificFields = [...(currentReport.schoolSpecificFields || [])];
  (previousReport.schoolSpecificFields || []).forEach((prevSf) => {
    const key = prevSf.label.trim().toLocaleLowerCase('tr-TR');
    if (key && !existingLabels.has(key) && mergedSpecificFields.length < 20) {
      mergedSpecificFields.push({
        id: `sf_prev_${Date.now()}_${mergedSpecificFields.length}`,
        label: prevSf.label,
        category: prevSf.category,
        value: '',
        status: 'pending_data',
        note: prevSf.value
          ? `${previousReport.academicYear} verisi: ${prevSf.value.slice(0, 200)}`
          : '',
      });
      existingLabels.add(key);
      importedCount += 1;
    }
  });

  return {
    updatedReport: {
      ...currentReport,
      sections: nextSections,
      schoolSpecificFields: mergedSpecificFields,
    },
    importedCount,
  };
};

/**
 * Analyzes teacher task load balance and cross-checks Annual Work Program against Annual School Report.
 */
export const analyzeWorkProgramBalance = (params: {
  tasks: WorkProgramTask[];
  staffUsers: Array<{ id?: string; username?: string; name?: string; role?: string; branch?: string }>;
  annualReport?: AnnualSchoolReportDoc | null;
}): WorkProgramBalanceAnalysis => {
  const { tasks, staffUsers, annualReport } = params;
  const activeTasks = tasks.filter((t) => t.status !== 'cancelled');
  const unassignedTasks = activeTasks.filter(
    (t) => !t.responsibleTeacherId?.trim() && !t.responsibleTeacherName?.trim()
  );

  // Build map of teachers (role === 'teacher' primarily, plus any admin who has tasks assigned)
  const statMap = new Map<string, TeacherWorkloadStat>();
  const nameToKey = new Map<string, string>();

  const normKey = (s: string) => s.trim().toLocaleLowerCase('tr-TR');

  staffUsers
    .filter((u) => {
      const r = normKey(String(u.role || ''));
      return r === 'teacher' || r === 'öğretmen' || r === 'ogretmen';
    })
    .forEach((u) => {
      const key = String(u.id || u.username || u.name || '').trim();
      const name = String(u.name || u.username || '').trim();
      if (!key || !name) return;
      statMap.set(key, {
        teacherKey: key,
        teacherName: name,
        branch: u.branch || '',
        total: 0,
        completed: 0,
        inProgress: 0,
        planned: 0,
        delayed: 0,
        loadLevel: 'balanced',
        deltaFromMean: 0,
      });
      nameToKey.set(normKey(name), key);
      if (u.username) nameToKey.set(normKey(u.username), key);
    });

  // Accumulate tasks per teacher
  activeTasks.forEach((t) => {
    const rawId = (t.responsibleTeacherId || '').trim();
    const rawName = (t.responsibleTeacherName || '').trim();
    if (!rawId && !rawName) return;

    let resolvedKey = statMap.has(rawId)
      ? rawId
      : nameToKey.get(normKey(rawName)) || nameToKey.get(normKey(rawId)) || rawId || normKey(rawName);

    if (!statMap.has(resolvedKey)) {
      statMap.set(resolvedKey, {
        teacherKey: resolvedKey,
        teacherName: rawName || rawId,
        total: 0,
        completed: 0,
        inProgress: 0,
        planned: 0,
        delayed: 0,
        loadLevel: 'balanced',
        deltaFromMean: 0,
      });
    }

    const entry = statMap.get(resolvedKey)!;
    entry.total += 1;
    if (t.status === 'completed') entry.completed += 1;
    else if (t.status === 'in_progress') entry.inProgress += 1;
    else if (t.status === 'delayed') entry.delayed += 1;
    else entry.planned += 1;
  });

  const teacherStats = Array.from(statMap.values());
  const assignedTaskCount = teacherStats.reduce((sum, s) => sum + s.total, 0);
  const mean =
    teacherStats.length > 0
      ? Math.round((assignedTaskCount / teacherStats.length) * 10) / 10
      : 0;

  // Thresholds for meaningful imbalance detection (avoid noise when school has < 2 tasks)
  const highThreshold = mean > 0 ? Math.max(mean + 2, mean * 1.45) : 999;
  const lowThreshold = mean >= 2 ? Math.min(mean - 1.5, mean * 0.5) : -1;

  teacherStats.forEach((stat) => {
    stat.deltaFromMean = Math.round((stat.total - mean) * 10) / 10;
    if (assignedTaskCount >= 3 && stat.total >= highThreshold) {
      stat.loadLevel = 'overloaded';
    } else if (
      assignedTaskCount >= 3 &&
      ((stat.total === 0 && mean >= 1) || (lowThreshold >= 0 && stat.total <= lowThreshold))
    ) {
      stat.loadLevel = 'underloaded';
    } else {
      stat.loadLevel = 'balanced';
    }
  });

  teacherStats.sort((a, b) => b.total - a.total || a.teacherName.localeCompare(b.teacherName, 'tr-TR'));

  // Cross-check 10 Annual Report sections vs Work Program tasks
  const sectionGaps: ReportProgramGapItem[] = [];
  ANNUAL_REPORT_10_SECTIONS.forEach((sec) => {
    const secTasks = activeTasks.filter((t) => t.relatedSectionId === sec.id);
    const completedCount = secTasks.filter((t) => t.status === 'completed').length;
    const repSec = annualReport?.sections?.[sec.id];
    const hasNeed = Boolean(
      (repSec?.fields?.gelisimIhtiyaci?.status === 'measured' &&
        repSec.fields.gelisimIhtiyaci.value.trim().length > 0) ||
        (repSec?.fields?.gelecekYilOnerisi?.status === 'measured' &&
          repSec.fields.gelecekYilOnerisi.value.trim().length > 0)
    );

    if (secTasks.length === 0) {
      sectionGaps.push({
        sectionId: sec.id,
        sectionNumber: sec.number,
        sectionTitle: sec.title,
        taskCount: 0,
        completedTaskCount: 0,
        hasImprovementNeedInReport: hasNeed,
        gapReason: hasNeed ? 'unaddressed_need' : 'no_tasks',
      });
    }
  });

  const linkedGoalIds = new Set(activeTasks.map((t) => t.linkedGoalId).filter(Boolean));
  const unlinkedGoals = (annualReport?.localGoals || []).filter(
    (g) => g.title.trim().length > 0 && !linkedGoalIds.has(g.id)
  );

  return {
    totalTasks: activeTasks.length,
    completedTasks: activeTasks.filter((t) => t.status === 'completed').length,
    unassignedTasks,
    meanTasksPerTeacher: mean,
    teacherStats,
    overloadedTeachers: teacherStats.filter((s) => s.loadLevel === 'overloaded'),
    underloadedTeachers: teacherStats.filter((s) => s.loadLevel === 'underloaded'),
    sectionGaps,
    unlinkedGoals,
  };
};

/**
 * Matches Annual Work Program tasks belonging to a specific teacher (used by TeacherPerfPanel).
 */
export const getTeacherWorkProgramSummary = (
  tasks: WorkProgramTask[],
  teacher: { id?: string; username?: string; name?: string } | string
): {
  total: number;
  completed: number;
  inProgress: number;
  planned: number;
  delayed: number;
  completionRate: number;
  completedTasks: WorkProgramTask[];
  allTasks: WorkProgramTask[];
} => {
  const norm = (s: unknown) => String(s || '').trim().toLocaleLowerCase('tr-TR');
  const candidates = new Set<string>();
  if (typeof teacher === 'string') {
    if (norm(teacher)) candidates.add(norm(teacher));
  } else if (teacher) {
    [teacher.id, teacher.username, teacher.name].forEach((v) => {
      if (norm(v)) candidates.add(norm(v));
    });
  }

  const matched = tasks.filter((t) => {
    if (t.status === 'cancelled') return false;
    const tid = norm(t.responsibleTeacherId);
    const tname = norm(t.responsibleTeacherName);
    return (tid && candidates.has(tid)) || (tname && candidates.has(tname));
  });

  const completedTasks = matched.filter((t) => t.status === 'completed');
  const inProgress = matched.filter((t) => t.status === 'in_progress').length;
  const planned = matched.filter((t) => t.status === 'planned').length;
  const delayed = matched.filter((t) => t.status === 'delayed').length;
  const completionRate =
    matched.length > 0 ? Math.round((completedTasks.length / matched.length) * 100) : 0;

  return {
    total: matched.length,
    completed: completedTasks.length,
    inProgress,
    planned,
    delayed,
    completionRate,
    completedTasks,
    allTasks: matched,
  };
};

export const createEmptyTeacherAnnualReport = (params: {
  academicYear: string;
  teacherId: string;
  teacherName: string;
  branch?: string;
  reportType?: TeacherReportType;
}): TeacherAnnualReport => {
  const now = new Date().toISOString();
  const sections = {} as Record<TeacherReportSectionKey, StructuredReportField>;
  TEACHER_REPORT_SECTIONS.forEach((sec) => {
    sections[sec.key] = createEmptyStructuredField('pending_data');
  });
  return {
    id: `tr_${params.teacherId}_${params.reportType || 'bireysel'}`,
    academicYear: params.academicYear,
    reportType: params.reportType || 'bireysel',
    teacherId: params.teacherId,
    teacherName: params.teacherName,
    branch: params.branch || '',
    classesTaught: '',
    status: 'draft',
    sections,
    createdAt: now,
    updatedAt: now,
  };
};

/**
 * Generates a consolidated summary text from submitted/approved Teacher & Zümre reports
 * so school admins can pull it directly into Section 3 ("Öğretmen ve zümre raporları") of the Annual School Report.
 */
export const buildSection3SummaryFromTeacherReports = (
  reports: TeacherAnnualReport[]
): {
  mevcutDurum: string;
  karsilasilanSorunlar: string;
  gelecekYilOnerisi: string;
  includedCount: number;
} => {
  const eligible = reports.filter((r) => r.status === 'approved' || r.status === 'submitted');
  if (eligible.length === 0) {
    return {
      mevcutDurum: '',
      karsilasilanSorunlar: '',
      gelecekYilOnerisi: '',
      includedCount: 0,
    };
  }

  const mevcutLines: string[] = [];
  const sorunLines: string[] = [];
  const oneriLines: string[] = [];

  eligible.forEach((r) => {
    const header = `${r.branch || 'Genel'} (${r.teacherName} - ${
      r.reportType === 'zumre' ? 'Zümre' : 'Bireysel'
    })`;
    const mufredat = r.sections.mufredatGerceklesme;
    const akademik = r.sections.akademikAnaliz;
    if (mufredat?.status === 'measured' && mufredat.value.trim()) {
      mevcutLines.push(`• ${header}: ${mufredat.value.trim().slice(0, 260)}`);
    } else if (akademik?.status === 'measured' && akademik.value.trim()) {
      mevcutLines.push(`• ${header}: ${akademik.value.trim().slice(0, 260)}`);
    }

    const sorun = r.sections.sorunlarCozumler;
    if (sorun?.status === 'measured' && sorun.value.trim()) {
      sorunLines.push(`• ${header}: ${sorun.value.trim().slice(0, 260)}`);
    }

    const oneri = r.sections.gelecekYilOnerileri;
    if (oneri?.status === 'measured' && oneri.value.trim()) {
      oneriLines.push(`• ${header}: ${oneri.value.trim().slice(0, 260)}`);
    }
  });

  return {
    mevcutDurum: mevcutLines.join('\n'),
    karsilasilanSorunlar: sorunLines.join('\n'),
    gelecekYilOnerisi: oneriLines.join('\n'),
    includedCount: eligible.length,
  };
};

// ---------------- Firestore Layer (`system_{schoolId}`) ----------------

export const subscribeOkulGelisimMeta = (
  schoolId: string,
  onData: (meta: OkulGelisimMetaDoc) => void,
  onError?: (err: unknown) => void
): Unsubscribe => {
  const colName = getSystemCollectionName(schoolId);
  const ref = doc(db, colName, OKUL_GELISIM_META_DOC_ID);
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        const d = snap.data() as Partial<OkulGelisimMetaDoc>;
        onData({
          savedReportYears: Array.isArray(d.savedReportYears) ? d.savedReportYears : [],
          savedWorkPlanYears: Array.isArray(d.savedWorkPlanYears) ? d.savedWorkPlanYears : [],
          savedTeacherReportYears: Array.isArray(d.savedTeacherReportYears)
            ? d.savedTeacherReportYears
            : [],
          defaultSchoolType: d.defaultSchoolType,
          updatedAt: d.updatedAt || '',
          updatedBy: d.updatedBy,
        });
      } else {
        onData({
          savedReportYears: [],
          savedWorkPlanYears: [],
          savedTeacherReportYears: [],
          updatedAt: '',
        });
      }
    },
    (error) => {
      console.error('subscribeOkulGelisimMeta error:', error);
      onError?.(error);
    }
  );
};

export const subscribeAnnualSchoolReport = (
  schoolId: string,
  academicYear: string,
  fallback: { schoolName: string; schoolType?: string },
  onData: (report: AnnualSchoolReportDoc, existsInDb: boolean) => void,
  onError?: (err: unknown) => void
): Unsubscribe => {
  const colName = getSystemCollectionName(schoolId);
  const ref = doc(db, colName, getAnnualReportDocId(academicYear));
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        onData(
          normalizeAnnualSchoolReport(snap.data() as Partial<AnnualSchoolReportDoc>, {
            academicYear,
            schoolId,
            schoolName: fallback.schoolName,
            schoolType: fallback.schoolType,
          }),
          true
        );
      } else {
        onData(
          createDefaultAnnualSchoolReport({
            academicYear,
            schoolId,
            schoolName: fallback.schoolName,
            schoolType: fallback.schoolType,
          }),
          false
        );
      }
    },
    (error) => {
      console.error('subscribeAnnualSchoolReport error:', error);
      onError?.(error);
    }
  );
};

export const fetchAnnualSchoolReportOnce = async (
  schoolId: string,
  academicYear: string,
  fallback: { schoolName: string; schoolType?: string }
): Promise<AnnualSchoolReportDoc | null> => {
  const colName = getSystemCollectionName(schoolId);
  const ref = doc(db, colName, getAnnualReportDocId(academicYear));
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  return normalizeAnnualSchoolReport(snap.data() as Partial<AnnualSchoolReportDoc>, {
    academicYear,
    schoolId,
    schoolName: fallback.schoolName,
    schoolType: fallback.schoolType,
  });
};

const registerYearInMeta = async (
  schoolId: string,
  field: 'savedReportYears' | 'savedWorkPlanYears' | 'savedTeacherReportYears',
  academicYear: string,
  updatedBy: string
) => {
  try {
    const colName = getSystemCollectionName(schoolId);
    const metaRef = doc(db, colName, OKUL_GELISIM_META_DOC_ID);
    const snap = await getDoc(metaRef);
    const existing = snap.exists() ? (snap.data() as Partial<OkulGelisimMetaDoc>) : {};
    const list = new Set<string>(Array.isArray(existing[field]) ? existing[field] : []);
    list.add(academicYear);
    await setDoc(
      metaRef,
      {
        [field]: Array.from(list).sort().reverse(),
        updatedAt: new Date().toISOString(),
        updatedBy: clampStr(updatedBy, 120),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn('registerYearInMeta warning:', err);
  }
};

export const saveAnnualSchoolReport = async (
  schoolId: string,
  report: AnnualSchoolReportDoc,
  options: {
    actorName: string;
    summaryNote?: string;
    createSnapshot?: boolean;
    incrementVersion?: boolean;
  }
): Promise<AnnualSchoolReportDoc> => {
  const colName = getSystemCollectionName(schoolId);
  const now = new Date().toISOString();
  const normalized = normalizeAnnualSchoolReport(report, {
    academicYear: report.academicYear,
    schoolId,
    schoolName: report.schoolName,
    schoolType: report.schoolType,
  });

  const nextVersion = options.incrementVersion
    ? Math.max(1, normalized.version) + 1
    : Math.max(1, normalized.version);

  const completion = computeAnnualReportCompletion(normalized);
  let nextHistory = [...(normalized.versionHistory || [])];

  if (options.createSnapshot) {
    nextHistory.push({
      version: nextVersion,
      savedAt: now,
      savedBy: clampStr(options.actorName, 120) || 'Kullanıcı',
      status: normalized.status,
      summaryNote: clampStr(options.summaryNote || 'Sürüm kaydı', 240),
      completedFieldCount: completion.resolvedFields,
      totalFieldCount: completion.totalFields,
      sectionsSnapshot: normalized.sections,
      localGoalsSnapshot: normalized.localGoals,
      schoolSpecificFieldsSnapshot: normalized.schoolSpecificFields,
    });
    if (nextHistory.length > MAX_VERSION_HISTORY) {
      nextHistory = nextHistory.slice(-MAX_VERSION_HISTORY);
    }
  }

  const payload: AnnualSchoolReportDoc = {
    ...normalized,
    version: nextVersion,
    versionHistory: nextHistory,
    updatedAt: now,
    updatedBy: clampStr(options.actorName, 120) || 'Kullanıcı',
  };

  // Strip undefined keys cleanly for Firestore
  const cleanPayload = JSON.parse(JSON.stringify(payload));
  await setDoc(doc(db, colName, getAnnualReportDocId(report.academicYear)), cleanPayload);
  await registerYearInMeta(schoolId, 'savedReportYears', report.academicYear, options.actorName);
  return payload;
};

export const subscribeAnnualWorkProgram = (
  schoolId: string,
  academicYear: string,
  onData: (program: AnnualWorkProgramDoc) => void,
  onError?: (err: unknown) => void
): Unsubscribe => {
  const colName = getSystemCollectionName(schoolId);
  const ref = doc(db, colName, getWorkProgramDocId(academicYear));
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        const d = snap.data() as Partial<AnnualWorkProgramDoc>;
        onData({
          academicYear: d.academicYear || academicYear,
          schoolId: d.schoolId || schoolId,
          tasks: Array.isArray(d.tasks) ? d.tasks : [],
          updatedAt: d.updatedAt || '',
          updatedBy: d.updatedBy || '',
        });
      } else {
        onData({
          academicYear,
          schoolId,
          tasks: [],
          updatedAt: '',
          updatedBy: '',
        });
      }
    },
    (error) => {
      console.error('subscribeAnnualWorkProgram error:', error);
      onError?.(error);
    }
  );
};

export const saveAnnualWorkProgram = async (
  schoolId: string,
  academicYear: string,
  tasks: WorkProgramTask[],
  actorName: string
): Promise<void> => {
  const colName = getSystemCollectionName(schoolId);
  const now = new Date().toISOString();
  const sanitizedTasks: WorkProgramTask[] = tasks.slice(0, 250).map((t) => ({
    id: clampStr(t.id, 80) || `wp_${Date.now()}`,
    month: clampStr(t.month, 40) || 'Eylül',
    dateRange: clampStr(t.dateRange, 80),
    title: clampStr(t.title, 300),
    description: clampStr(t.description || '', 1000),
    relatedSectionId: ANNUAL_REPORT_10_SECTIONS.some((s) => s.id === t.relatedSectionId)
      ? t.relatedSectionId
      : 'sec_1_genel_durum',
    ...(t.linkedGoalId ? { linkedGoalId: clampStr(t.linkedGoalId, 80) } : {}),
    responsibleTeacherId: clampStr(t.responsibleTeacherId, 120),
    responsibleTeacherName: clampStr(t.responsibleTeacherName, 160),
    coResponsibleNames: clampStr(t.coResponsibleNames || '', 240),
    status:
      t.status === 'planned' ||
      t.status === 'in_progress' ||
      t.status === 'completed' ||
      t.status === 'delayed' ||
      t.status === 'cancelled'
        ? t.status
        : 'planned',
    priority: t.priority === 'high' ? 'high' : 'normal',
    ...(t.completedAt ? { completedAt: String(t.completedAt) } : {}),
    completionNote: clampStr(t.completionNote || '', 600),
    createdAt: t.createdAt || now,
    updatedAt: t.updatedAt || now,
    updatedBy: clampStr(t.updatedBy || actorName, 120),
  }));

  const payload = JSON.parse(
    JSON.stringify({
      academicYear,
      schoolId,
      tasks: sanitizedTasks,
      updatedAt: now,
      updatedBy: clampStr(actorName, 120) || 'Kullanıcı',
    })
  );

  await setDoc(doc(db, colName, getWorkProgramDocId(academicYear)), payload);
  await registerYearInMeta(schoolId, 'savedWorkPlanYears', academicYear, actorName);
};

export const subscribeTeacherAnnualReports = (
  schoolId: string,
  academicYear: string,
  onData: (reportsDoc: TeacherAnnualReportsDoc) => void,
  onError?: (err: unknown) => void
): Unsubscribe => {
  const colName = getSystemCollectionName(schoolId);
  const ref = doc(db, colName, getTeacherReportsDocId(academicYear));
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        const d = snap.data() as Partial<TeacherAnnualReportsDoc>;
        onData({
          academicYear: d.academicYear || academicYear,
          schoolId: d.schoolId || schoolId,
          reports: d.reports && typeof d.reports === 'object' ? d.reports : {},
          updatedAt: d.updatedAt || '',
          updatedBy: d.updatedBy || '',
        });
      } else {
        onData({
          academicYear,
          schoolId,
          reports: {},
          updatedAt: '',
          updatedBy: '',
        });
      }
    },
    (error) => {
      console.error('subscribeTeacherAnnualReports error:', error);
      onError?.(error);
    }
  );
};

export const saveTeacherAnnualReport = async (
  schoolId: string,
  academicYear: string,
  report: TeacherAnnualReport,
  actorName: string
): Promise<void> => {
  const colName = getSystemCollectionName(schoolId);
  const now = new Date().toISOString();

  const sections = {} as Record<TeacherReportSectionKey, StructuredReportField>;
  TEACHER_REPORT_SECTIONS.forEach((sec) => {
    const raw = report.sections?.[sec.key];
    sections[sec.key] = {
      value: clampStr(raw?.value || '', MAX_TEXT_LENGTH),
      status: normalizeDataStatus(raw?.status),
      updatedAt: now,
      updatedBy: clampStr(actorName, 120),
    };
  });

  const cleanReport: TeacherAnnualReport = {
    id: clampStr(report.id, 120) || `tr_${Date.now()}`,
    academicYear,
    reportType: report.reportType === 'zumre' ? 'zumre' : 'bireysel',
    teacherId: clampStr(report.teacherId, 120),
    teacherName: clampStr(report.teacherName, 160),
    branch: clampStr(report.branch, 120),
    classesTaught: clampStr(report.classesTaught, 200),
    status:
      report.status === 'draft' ||
      report.status === 'submitted' ||
      report.status === 'approved' ||
      report.status === 'revision_requested'
        ? report.status
        : 'draft',
    sections,
    ...(report.adminReviewNote ? { adminReviewNote: clampStr(report.adminReviewNote, 1000) } : {}),
    ...(report.submittedAt ? { submittedAt: String(report.submittedAt) } : {}),
    ...(report.reviewedAt ? { reviewedAt: String(report.reviewedAt) } : {}),
    ...(report.reviewedBy ? { reviewedBy: clampStr(report.reviewedBy, 120) } : {}),
    createdAt: report.createdAt || now,
    updatedAt: now,
  };

  await setDoc(
    doc(db, colName, getTeacherReportsDocId(academicYear)),
    {
      academicYear,
      schoolId,
      reports: {
        [cleanReport.id]: JSON.parse(JSON.stringify(cleanReport)),
      },
      updatedAt: now,
      updatedBy: clampStr(actorName, 120),
    },
    { merge: true }
  );
  await registerYearInMeta(schoolId, 'savedTeacherReportYears', academicYear, actorName);
};
