import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  History,
  Lock,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldAlert,
  Sliders,
  Table2,
  X,
} from 'lucide-react';
import {
  DEFAULT_OKDS_CRITERIA_VERSION,
  OKDS_AREAS,
  OKDS_CRITERIA,
  OKDS_EVALUATION_STATUS_META,
  OKDS_WORKFLOW_STAGES,
  OkdsAreaKey,
  OkdsCommissionDecision,
  OkdsCriteriaVersion,
  OkdsCriterionCode,
  OkdsCriterionEvaluation,
  OkdsLevel,
  OkdsSchoolEvaluationDoc,
  OkdsSpecialRecord,
  OkdsWorkflowRole,
  OkdsWorkflowStage,
} from '../../data/arifOkdsCriteria';
import {
  applyCriterionRevisionWithHistory,
  buildAutoArifDataForCriteria,
  buildOkds15SectionReportData,
  checkCrossVersionComparability,
  computeEvaluationTotals,
  createEmptyOkdsEvaluation,
  evaluateMandatoryControls,
  fetchPreviousYearOkdsEvaluation,
  fetchSchoolOkulGelisimSummaryForOkds,
  openAppealOnEvaluation,
  resolveWorkflowStage,
  saveOkdsSchoolEvaluation,
  saveOkdsVersionsList,
  subscribeOkdsEvaluationsForYear,
  subscribeOkdsVersions,
  syncSpecialRecordsForFlags,
  transitionOkdsWorkflowStage,
} from '../../utils/arifOkdsService';
import {
  exportOkds15SectionReportExcel,
  exportOkds15SectionReportPdf,
} from '../../utils/arifOkdsReportExport';
import { SchoolRealMetrics } from '../../services/regionalAnalyticsService';
import { maskSensitivePii } from '../../utils/piiSanitizer';
import { ModalBackdrop } from '../ui/Modals';
import { ExcelExportButton, PdfExportButton } from '../ui/ActionExportButton';
import { OkdsCriterionCard } from './okds/OkdsCriterionCard';
import { OkdsCalibrationTab } from './okds/OkdsCalibrationTab';
import { OkdsWorkflowBar } from './okds/OkdsWorkflowBar';
import { OkdsStrategyAndReportTab } from './okds/OkdsStrategyAndReportTab';

type OkdsWorkspaceView = 'evaluate' | 'strategy_report' | 'district_summary' | 'calibration';

interface ArifOkdsEvaluationPanelProps {
  authorityId: string;
  orgTitle: string;
  currentUser: any;
  isProvincial: boolean;
  schools: any[];
  metricsMap: Record<string, SchoolRealMetrics>;
  activeAcademicYear?: string;
  aiEnabled?: boolean;
  onToast?: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const DEFAULT_ACADEMIC_YEARS = ['2026-2027', '2025-2026', '2024-2025'];

export const ArifOkdsEvaluationPanel: React.FC<ArifOkdsEvaluationPanelProps> = ({
  authorityId,
  orgTitle,
  currentUser,
  isProvincial,
  schools,
  metricsMap,
  activeAcademicYear = '2025-2026',
  aiEnabled = true,
  onToast,
}) => {
  const actorName = String(currentUser?.name || currentUser?.username || 'Komisyon Üyesi');
  const canManageCalibration =
    currentUser?.role === 'district_admin' ||
    currentUser?.role === 'provincial_admin' ||
    currentUser?.role === 'superadmin';

  const yearOptions = useMemo(() => {
    const set = new Set<string>([activeAcademicYear, ...DEFAULT_ACADEMIC_YEARS]);
    return Array.from(set).sort().reverse();
  }, [activeAcademicYear]);

  const sortedSchools = useMemo(
    () =>
      [...(schools || [])].sort((a, b) =>
        String(a?.name || '').localeCompare(String(b?.name || ''), 'tr-TR')
      ),
    [schools]
  );

  const [view, setView] = useState<OkdsWorkspaceView>('evaluate');
  const [selectedYear, setSelectedYear] = useState<string>(activeAcademicYear);
  const [selectedSchoolId, setSelectedSchoolId] = useState<string>(
    sortedSchools[0]?.id ? String(sortedSchools[0].id) : ''
  );
  const [selectedArea, setSelectedArea] = useState<OkdsAreaKey>('A');

  const [versions, setVersions] = useState<OkdsCriteriaVersion[]>([DEFAULT_OKDS_CRITERIA_VERSION]);
  const [evaluationsList, setEvaluationsList] = useState<OkdsSchoolEvaluationDoc[]>([]);
  const [draftEvaluation, setDraftEvaluation] = useState<OkdsSchoolEvaluationDoc | null>(null);
  const [previousYearEvalDoc, setPreviousYearEvalDoc] = useState<OkdsSchoolEvaluationDoc | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSavingVersion, setIsSavingVersion] = useState(false);
  const [isLoadingAutoData, setIsLoadingAutoData] = useState(false);
  const [loadingAiCode, setLoadingAiCode] = useState<OkdsCriterionCode | null>(null);

  // Modals
  const [controlsModalOpen, setControlsModalOpen] = useState(false);
  const [appealModalOpen, setAppealModalOpen] = useState(false);
  const [appealReason, setAppealReason] = useState('');

  const notify = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    onToast?.(message, type);
  };

  // Keep selectedSchoolId valid when schools load
  useEffect(() => {
    if (!selectedSchoolId && sortedSchools.length > 0) {
      setSelectedSchoolId(String(sortedSchools[0].id));
    }
  }, [sortedSchools, selectedSchoolId]);

  // Subscribe to criteria versions & current academic year's evaluations in Firestore
  useEffect(() => {
    if (!authorityId) return;
    const unsubVersions = subscribeOkdsVersions(authorityId, setVersions);
    return () => unsubVersions();
  }, [authorityId]);

  useEffect(() => {
    if (!authorityId || !selectedYear) return;
    const unsubEvals = subscribeOkdsEvaluationsForYear(authorityId, selectedYear, setEvaluationsList);
    return () => unsubEvals();
  }, [authorityId, selectedYear]);

  const activeVersion = useMemo(
    () => versions.find((v) => v.isActive) || versions[0] || DEFAULT_OKDS_CRITERIA_VERSION,
    [versions]
  );

  const selectedSchoolObj = useMemo(
    () => sortedSchools.find((s) => String(s.id) === selectedSchoolId) || null,
    [sortedSchools, selectedSchoolId]
  );

  const savedEvaluationForSelected = useMemo(
    () => evaluationsList.find((e) => e.schoolId === selectedSchoolId) || null,
    [evaluationsList, selectedSchoolId]
  );

  // Load / hydrate selected school evaluation with live ARİF data + previous year levels
  useEffect(() => {
    if (!selectedSchoolId || !selectedSchoolObj || !authorityId) {
      setDraftEvaluation(null);
      return;
    }

    let cancelled = false;
    setIsLoadingAutoData(true);

    const schoolName = String(selectedSchoolObj.name || 'Okul');
    const schoolMetrics = metricsMap?.[selectedSchoolId] || null;

    Promise.all([
      fetchSchoolOkulGelisimSummaryForOkds(selectedSchoolId, schoolName, selectedYear),
      fetchPreviousYearOkdsEvaluation(authorityId, selectedSchoolId, selectedYear),
    ])
      .then(([okulGelisimSummary, prevYearEval]) => {
        if (cancelled) return;
        setPreviousYearEvalDoc(prevYearEval);
        const autoArifMap = buildAutoArifDataForCriteria({
          metrics: schoolMetrics,
          ...okulGelisimSummary,
        });

        if (savedEvaluationForSelected) {
          // Preserve all saved commission work while refreshing live auto ARİF summary & prev year reference
          const mergedCriteria = { ...savedEvaluationForSelected.criteria };
          OKDS_CRITERIA.forEach((def) => {
            const existing = mergedCriteria[def.code];
            const prevCrit = prevYearEval?.criteria?.[def.code];
            if (existing) {
              mergedCriteria[def.code] = {
                ...existing,
                autoArifDataSummary: autoArifMap[def.code] || existing.autoArifDataSummary,
                previousYearLevel:
                  existing.previousYearLevel !== null
                    ? existing.previousYearLevel
                    : prevCrit?.commissionLevel ?? null,
                previousYearScore:
                  existing.previousYearScore !== null
                    ? existing.previousYearScore
                    : prevCrit?.computedScore ?? null,
              };
            }
          });
          setDraftEvaluation({
            ...savedEvaluationForSelected,
            criteria: mergedCriteria,
            totals: computeEvaluationTotals(mergedCriteria, savedEvaluationForSelected.weightsSnapshot),
          });
          setIsDirty(false);
        } else {
          const fresh = createEmptyOkdsEvaluation({
            schoolId: selectedSchoolId,
            schoolName,
            districtId: String(selectedSchoolObj.districtId || authorityId),
            districtName: schoolMetrics?.districtName || orgTitle,
            academicYear: selectedYear,
            version: activeVersion,
            autoArifMap,
            previousEvaluation: prevYearEval,
            actorName,
          });
          setDraftEvaluation(fresh);
          setIsDirty(false);
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingAutoData(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    selectedSchoolId,
    selectedSchoolObj,
    selectedYear,
    authorityId,
    savedEvaluationForSelected?.id,
    savedEvaluationForSelected?.updatedAt,
    activeVersion.versionId,
  ]);

  const controlIssues = useMemo(
    () => (draftEvaluation ? evaluateMandatoryControls(draftEvaluation) : []),
    [draftEvaluation]
  );
  const blockingIssues = useMemo(
    () => controlIssues.filter((i) => i.severity === 'blocking'),
    [controlIssues]
  );
  const warningIssues = useMemo(
    () => controlIssues.filter((i) => i.severity === 'warning'),
    [controlIssues]
  );

  // Version-grouped district summary (Control #5: NEVER directly rank across different versions!)
  const crossVersionCheck = useMemo(
    () => checkCrossVersionComparability(evaluationsList),
    [evaluationsList]
  );

  const evaluationsByVersion = useMemo(() => {
    const groups = new Map<string, { versionLabel: string; items: OkdsSchoolEvaluationDoc[] }>();
    evaluationsList.forEach((ev) => {
      const key = ev.criteriaVersionId || 'okds_v1_0';
      if (!groups.has(key)) {
        groups.set(key, {
          versionLabel: ev.criteriaVersionLabel || key,
          items: [],
        });
      }
      groups.get(key)!.items.push(ev);
    });
    // Sort schools alphabetically by name (ARİF-OKDS principle: NEVER rank schools solely by total score)
    groups.forEach((g) => {
      g.items.sort((a, b) => a.schoolName.localeCompare(b.schoolName, 'tr-TR'));
    });
    return Array.from(groups.entries());
  }, [evaluationsList]);

  const activeWorkflowStage = draftEvaluation ? resolveWorkflowStage(draftEvaluation) : 'school_draft';
  const isLocked =
    draftEvaluation?.status === 'finalized' ||
    activeWorkflowStage === 'district_approved' ||
    activeWorkflowStage === 'provincial_verified' ||
    activeWorkflowStage === 'regional_audit';
  const isAppealMode =
    draftEvaluation?.status === 'appealed' ||
    activeWorkflowStage === 'district_revision_requested';

  const handleUpdateCriterion = (
    code: OkdsCriterionCode,
    updater: (prev: OkdsCriterionEvaluation) => OkdsCriterionEvaluation
  ) => {
    setDraftEvaluation((prev) => {
      if (!prev) return prev;
      const nextCrit = updater(prev.criteria[code]);
      const nextCriteria = { ...prev.criteria, [code]: nextCrit };
      const tempDoc: OkdsSchoolEvaluationDoc = {
        ...prev,
        criteria: nextCriteria,
        totals: computeEvaluationTotals(nextCriteria, prev.weightsSnapshot),
      };
      return {
        ...tempDoc,
        specialRecords: syncSpecialRecordsForFlags(tempDoc, actorName),
      };
    });
    setIsDirty(true);
  };

  const handleRecordCriterionRevision = (
    code: OkdsCriterionCode,
    nextLevel: OkdsLevel | null,
    nextDecision: OkdsCommissionDecision,
    nextRationale: string,
    reason: string
  ) => {
    setDraftEvaluation((prev) => {
      if (!prev) return prev;
      const maxPts = prev.weightsSnapshot?.[code] ?? 15;
      const updatedCrit = applyCriterionRevisionWithHistory({
        existing: prev.criteria[code],
        nextLevel,
        nextDecision,
        nextRationale,
        maxPoints: maxPts,
        actorName,
        changeType: prev.status === 'appealed' ? 'appeal' : 'revision',
        changeReason: reason,
      });
      const nextCriteria = { ...prev.criteria, [code]: updatedCrit };
      return {
        ...prev,
        criteria: nextCriteria,
        totals: computeEvaluationTotals(nextCriteria, prev.weightsSnapshot),
      };
    });
    setIsDirty(true);
    notify(`${code} kararı önceki kayıt korunarak tarihçeye işlendi.`, 'info');
  };

  const handleSaveDraft = async () => {
    if (!draftEvaluation || !authorityId) return;
    setIsSaving(true);
    try {
      const saved = await saveOkdsSchoolEvaluation(authorityId, draftEvaluation, actorName);
      setDraftEvaluation(saved);
      setIsDirty(false);
      notify(`${saved.schoolName} ARİF-OKDS değerlendirmesi Firestore'a kaydedildi.`, 'success');
    } catch (err) {
      console.error(err);
      notify('Değerlendirme kaydedilirken bir hata oluştu.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleFinalizeEvaluation = async () => {
    if (!draftEvaluation || !authorityId) return;
    const synced: OkdsSchoolEvaluationDoc = {
      ...draftEvaluation,
      specialRecords: syncSpecialRecordsForFlags(draftEvaluation, actorName),
    };
    const issues = evaluateMandatoryControls(synced);
    const blockers = issues.filter((i) => i.severity === 'blocking');
    if (blockers.length > 0) {
      setDraftEvaluation(synced);
      setControlsModalOpen(true);
      notify(
        `İlçe onayı için ${blockers.length} zorunlu kontrol eksikliğini tamamlayınız.`,
        'error'
      );
      return;
    }

    setIsSaving(true);
    try {
      // Ensure evaluation enters district_review before district_approved if still in school_draft/school_approved
      let working = synced;
      const curStage = resolveWorkflowStage(working);
      if (curStage === 'school_draft' || curStage === 'school_approved') {
        const toReview = transitionOkdsWorkflowStage({
          evaluation: working,
          targetStage: 'district_review',
          actorName,
          actorRole: 'ilce_komisyonu',
          rationale: 'İlçe Değerlendirme Komisyonu dosya incelemesi tamamlandı.',
          districtEvaluations: evaluationsList,
          schoolMetrics: metricsMap?.[working.schoolId] || null,
        });
        if (!toReview.error) working = toReview.evaluation;
      }

      const res = transitionOkdsWorkflowStage({
        evaluation: working,
        targetStage: 'district_approved',
        actorName,
        actorRole: 'ilce_komisyonu',
        rationale:
          working.commissionReasonedDecision?.trim() ||
          (working.status === 'appealed'
            ? 'İtiraz/düzeltme sonrası değerlendirme ilçe komisyonunca yeniden onaylandı.'
            : '7 zorunlu kontrol tamamlanarak ilçe komisyonu tarafından onaylandı ve 3 kademeli strateji üretildi.'),
        districtEvaluations: evaluationsList,
        schoolMetrics: metricsMap?.[working.schoolId] || null,
      });

      if (res.error) {
        notify(res.error, 'error');
        return;
      }

      const saved = await saveOkdsSchoolEvaluation(authorityId, res.evaluation, actorName);
      setDraftEvaluation(saved);
      setIsDirty(false);
      notify(
        `${saved.schoolName} ilçe komisyonu tarafından onaylandı; 3 kademeli strateji ve 15 bölümlü rapor hazırlandı.`,
        'success'
      );
    } catch (err) {
      console.error(err);
      notify('Kesinleştirme sırasında hata oluştu.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleWorkflowTransition = async (params: {
    targetStage: OkdsWorkflowStage;
    actorRole: OkdsWorkflowRole;
    rationale: string;
    appealOrRevisionNote?: string;
  }) => {
    if (!draftEvaluation || !authorityId) return;
    const res = transitionOkdsWorkflowStage({
      evaluation: draftEvaluation,
      targetStage: params.targetStage,
      actorName,
      actorRole: params.actorRole,
      rationale: params.rationale,
      appealOrRevisionNote: params.appealOrRevisionNote,
      districtEvaluations: evaluationsList,
      schoolMetrics: metricsMap?.[draftEvaluation.schoolId] || null,
    });

    if (res.error) {
      setDraftEvaluation(res.evaluation);
      if (res.blockingIssues && res.blockingIssues.length > 0) {
        setControlsModalOpen(true);
      }
      notify(res.error, 'error');
      return;
    }

    setIsSaving(true);
    try {
      const saved = await saveOkdsSchoolEvaluation(authorityId, res.evaluation, actorName);
      setDraftEvaluation(saved);
      setIsDirty(false);
      notify(
        `${saved.schoolName} aşaması "${OKDS_WORKFLOW_STAGES[params.targetStage].label}" olarak kaydedildi.`,
        'success'
      );
    } catch (err) {
      console.error(err);
      notify('İş akışı aşaması kaydedilirken hata oluştu.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleQuickExport15Pdf = async () => {
    if (!draftEvaluation) return;
    try {
      const report = buildOkds15SectionReportData({
        evaluation: draftEvaluation,
        authorityOrgTitle: orgTitle,
        schoolMetrics: metricsMap?.[draftEvaluation.schoolId] || null,
        previousEvaluation: previousYearEvalDoc,
        districtEvaluations: evaluationsList,
      });
      const fileName = await exportOkds15SectionReportPdf(report);
      notify(`15 bölümlü resmi A4 PDF raporu indirildi (${fileName}).`, 'success');
    } catch (err) {
      console.error(err);
      notify('15 bölümlü PDF raporu oluşturulurken hata oluştu.', 'error');
    }
  };

  const handleQuickExport15Excel = async () => {
    if (!draftEvaluation) return;
    try {
      const report = buildOkds15SectionReportData({
        evaluation: draftEvaluation,
        authorityOrgTitle: orgTitle,
        schoolMetrics: metricsMap?.[draftEvaluation.schoolId] || null,
        previousEvaluation: previousYearEvalDoc,
        districtEvaluations: evaluationsList,
      });
      const fileName = await exportOkds15SectionReportExcel(report);
      notify(`15 bölümlü çok sekmeli Excel raporu indirildi (${fileName}).`, 'success');
    } catch (err) {
      console.error(err);
      notify('15 bölümlü Excel raporu oluşturulurken hata oluştu.', 'error');
    }
  };

  const handleOpenAppeal = async () => {
    if (!draftEvaluation || !authorityId) return;
    if (!appealReason.trim()) {
      notify('İtiraz veya düzeltme gerekçesi boş bırakılamaz.', 'error');
      return;
    }
    setIsSaving(true);
    try {
      const res = transitionOkdsWorkflowStage({
        evaluation: draftEvaluation,
        targetStage: 'district_revision_requested',
        actorName,
        actorRole: isProvincial ? 'il_komisyonu' : 'ilce_komisyonu',
        rationale: appealReason.trim(),
        appealOrRevisionNote: appealReason.trim(),
        districtEvaluations: evaluationsList,
        schoolMetrics: metricsMap?.[draftEvaluation.schoolId] || null,
      });
      const reopened = res.error
        ? openAppealOnEvaluation(draftEvaluation, actorName, appealReason)
        : res.evaluation;
      const saved = await saveOkdsSchoolEvaluation(authorityId, reopened, actorName);
      setDraftEvaluation(saved);
      setAppealModalOpen(false);
      setAppealReason('');
      notify(
        'İtiraz / düzeltme süreci açıldı. Önceki kesinleştirilmiş karar tarihçede korundu.',
        'success'
      );
    } catch (err) {
      console.error(err);
      notify('İtiraz açılırken hata oluştu.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleRequestAiSuggestion = async (code: OkdsCriterionCode) => {
    if (!draftEvaluation || !aiEnabled) return;
    const def = OKDS_CRITERIA.find((c) => c.code === code);
    const entry = draftEvaluation.criteria[code];
    if (!def || !entry) return;

    setLoadingAiCode(code);
    try {
      const resp = await fetch('/api/okds/criterion-suggestion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          criterionCode: def.code,
          criterionTitle: def.title,
          evaluationFocus: def.evaluationFocus,
          specialRuleNote: def.specialRuleNote || '',
          schoolStatement: maskSensitivePii(entry.schoolStatement || ''),
          autoArifData: maskSensitivePii(entry.autoArifDataSummary || ''),
          evidenceTitles: (entry.evidenceDocs || []).map((d) => maskSensitivePii(d.title)),
          previousYearLevel: entry.previousYearLevel,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || data.error) {
        throw new Error(data.error || 'AI danışma önerisi alınamadı.');
      }

      // Strictly update ONLY the separate aiSuggestion field — NEVER overwrite commission fields!
      handleUpdateCriterion(code, (prev) => ({
        ...prev,
        aiSuggestion: data.suggestion,
      }));
      notify(`${code} için ayrı AI danışma önerisi oluşturuldu.`, 'success');
    } catch (err: any) {
      console.error(err);
      notify(err?.message || 'AI önerisi alınırken hata oluştu.', 'error');
    } finally {
      setLoadingAiCode(null);
    }
  };

  const handleUpdateSpecialRecordStatus = (
    recordId: string,
    nextStatus: OkdsSpecialRecord['status'],
    resolutionNote?: string
  ) => {
    setDraftEvaluation((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        specialRecords: prev.specialRecords.map((r) =>
          r.id === recordId
            ? {
                ...r,
                status: nextStatus,
                ...(resolutionNote !== undefined ? { resolutionNote } : {}),
              }
            : r
        ),
      };
    });
    setIsDirty(true);
  };

  const handlePublishNewVersion = async (nextVersions: OkdsCriteriaVersion[]) => {
    setIsSavingVersion(true);
    try {
      await saveOkdsVersionsList(authorityId, nextVersions, actorName);
      notify('Yeni kriter kalibrasyon sürümü yayımlandı ve etkinleştirildi.', 'success');
    } catch (err) {
      console.error(err);
      notify('Kriter sürümü kaydedilirken hata oluştu.', 'error');
    } finally {
      setIsSavingVersion(false);
    }
  };

  const handleActivateVersion = async (versionId: string) => {
    setIsSavingVersion(true);
    try {
      const next = versions.map((v) => ({ ...v, isActive: v.versionId === versionId }));
      await saveOkdsVersionsList(authorityId, next, actorName);
      notify('Seçili kriter sürümü yeni değerlendirmeler için etkinleştirildi.', 'success');
    } catch (err) {
      console.error(err);
      notify('Sürüm değiştirilirken hata oluştu.', 'error');
    } finally {
      setIsSavingVersion(false);
    }
  };

  const areaCriteriaList = useMemo(
    () => OKDS_CRITERIA.filter((c) => c.area === selectedArea),
    [selectedArea]
  );

  const selectedAreaDef = useMemo(
    () => OKDS_AREAS.find((a) => a.key === selectedArea) || OKDS_AREAS[0],
    [selectedArea]
  );

  return (
    <div className="space-y-6 pb-12">
      {/* Executive Header Strip */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 md:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
              <ClipboardCheck size={15} />
              <span>
                ARİF-OKDS · Okul Kurumsal Değerlendirme Sistemi ({isProvincial ? 'İl' : 'İlçe'} Değerlendirme Komisyonu)
              </span>
            </div>
            <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
              {orgTitle} — Dijital Okul Değerlendirme Merkezi
            </h1>
            <p className="text-xs text-slate-500 max-w-3xl">
              400 puanlık 4 ana kurumsal alan (22 kriter) ve 400 puana eklenmeyen ayrı 60 puanlık
              Okulun Güçlük Koşulları Destek Profili (4 koşul) ile kanıta dayalı, sürüm korumalı
              komisyon değerlendirmesi.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Eğitim-Öğretim Yılı"
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-900 tabular-nums outline-none focus:bg-white focus:border-blue-500 cursor-pointer"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y} Dönemi
                </option>
              ))}
            </select>

            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setView('evaluate')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  view === 'evaluate'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ClipboardCheck size={14} /> Değerlendirme Formu
              </button>
              <button
                type="button"
                onClick={() => setView('strategy_report')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  view === 'strategy_report'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileText size={14} /> Strateji &amp; 15 Bölümlü Rapor
              </button>
              <button
                type="button"
                onClick={() => setView('district_summary')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  view === 'district_summary'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Table2 size={14} /> İlçe Özeti ({evaluationsList.length})
              </button>
              <button
                type="button"
                onClick={() => setView('calibration')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  view === 'calibration'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Sliders size={14} /> Kalibrasyon &amp; Sürümler
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* VIEW 1: DIGITAL EVALUATION WORKSPACE */}
      {view === 'evaluate' && (
        <>
          {sortedSchools.length === 0 ? (
            <div className="bg-white rounded-xl border border-dashed border-slate-300 p-10 text-center space-y-2">
              <Building2 size={28} className="mx-auto text-slate-400" />
              <div className="text-sm font-bold text-slate-800">
                Bu yönetim kapsamına bağlı okul bulunamadı
              </div>
              <p className="text-xs text-slate-500">
                Okul bağlama ekranından ilçe/il kapsamına okul bağladığınızda OKDS değerlendirme formu
                otomatik açılır.
              </p>
            </div>
          ) : (
            draftEvaluation && (
              <div className="space-y-5">
                {/* School Selector, Version Binding & Action Bar */}
                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
                      <div className="min-w-[240px] flex-1 max-w-md">
                        <label className="block text-[11px] font-bold text-slate-500 mb-1">
                          Değerlendirilen Okul
                        </label>
                        <select
                          value={selectedSchoolId}
                          onChange={(e) => setSelectedSchoolId(e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:bg-white focus:border-blue-500 cursor-pointer"
                        >
                          {sortedSchools.map((s) => {
                            const ev = evaluationsList.find((item) => item.schoolId === String(s.id));
                            return (
                              <option key={s.id} value={String(s.id)}>
                                {s.name}{' '}
                                {ev
                                  ? `— ${ev.totals.coreTotal}/${ev.totals.coreMax} (${
                                      OKDS_EVALUATION_STATUS_META[ev.status]?.label
                                    })`
                                  : '— Yeni Değerlendirme'}
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      <div className="text-xs space-y-0.5 pt-4">
                        <div className="flex flex-wrap items-center gap-2 text-slate-600">
                          <span className="font-semibold text-slate-900">
                            Kriter Sürümü: {draftEvaluation.criteriaVersionLabel}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-bold ${
                              OKDS_EVALUATION_STATUS_META[draftEvaluation.status].textClass
                            }`}
                          >
                            {OKDS_EVALUATION_STATUS_META[draftEvaluation.status].label}
                          </span>
                          {isLoadingAutoData && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-blue-600">
                                <RefreshCw size={12} className="animate-spin" /> ARİF verileri güncelleniyor
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setControlsModalOpen(true)}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                          blockingIssues.length > 0
                            ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        }`}
                      >
                        <ShieldAlert size={14} /> 7 Zorunlu Kontrol ({blockingIssues.length} engel ·{' '}
                        {warningIssues.length} uyarı)
                      </button>

                      <ExcelExportButton
                        onClick={handleQuickExport15Excel}
                        label="15 Bölümlü Excel"
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-semibold transition-all cursor-pointer"
                        iconSize={14}
                      />

                      <PdfExportButton
                        onClick={handleQuickExport15Pdf}
                        label="15 Bölümlü PDF"
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold transition-all cursor-pointer"
                        iconSize={14}
                      />

                      {!isLocked ? (
                        <>
                          <button
                            type="button"
                            onClick={handleSaveDraft}
                            disabled={isSaving}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                          >
                            <Save size={14} /> {isSaving ? 'Kaydediliyor...' : isDirty ? 'Kaydet *' : 'Taslak Kaydet'}
                          </button>
                          <button
                            type="button"
                            onClick={handleFinalizeEvaluation}
                            disabled={isSaving}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                          >
                            <CheckCircle2 size={14} /> İlçe Onayla
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setAppealModalOpen(true)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-amber-300 bg-amber-50 text-xs font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer"
                        >
                          <RotateCcw size={14} /> İtiraz / Düzeltme Aç (Tarihçe Korumalı)
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 10-STEP OFFICIAL VERIFICATION WORKFLOW BAR */}
                  <div className="pt-3 border-t border-slate-100">
                    <OkdsWorkflowBar
                      evaluation={draftEvaluation}
                      isProvincial={isProvincial}
                      isSaving={isSaving}
                      onExecuteTransition={handleWorkflowTransition}
                    />
                  </div>

                  {/* SEPARATED SCORE DASHBOARD: 400-pt Core vs SEPARATE 60-pt Difficulty Support Profile */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-4 border-t border-slate-100">
                    {/* 400-pt Core Breakdown (8 cols) */}
                    <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-bold text-slate-500">
                            KURUMSAL DEĞERLENDİRME PUANI (4 ANA ALAN · 22 KRİTER)
                          </div>
                          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-0.5">
                            {draftEvaluation.totals.coreTotal}{' '}
                            <span className="text-sm font-medium text-slate-500">
                              / {draftEvaluation.totals.coreMax} puan
                            </span>
                          </div>
                        </div>
                        <div className="text-xs text-slate-600 tabular-nums">
                          Değerlendirilen: <strong>{draftEvaluation.totals.coreEvaluatedCount}</strong> /{' '}
                          {draftEvaluation.totals.coreTotalCount} kriter
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs tabular-nums">
                        <div className="rounded-lg border border-slate-200/80 bg-white px-3 py-2">
                          <div className="text-[11px] text-slate-500">A · Yönetim</div>
                          <div className="font-bold text-blue-700">
                            {draftEvaluation.totals.areaA} / {draftEvaluation.totals.areaAMax}
                          </div>
                        </div>
                        <div className="rounded-lg border border-slate-200/80 bg-white px-3 py-2">
                          <div className="text-[11px] text-slate-500">B · Akademik</div>
                          <div className="font-bold text-teal-700">
                            {draftEvaluation.totals.areaB} / {draftEvaluation.totals.areaBMax}
                          </div>
                        </div>
                        <div className="rounded-lg border border-slate-200/80 bg-white px-3 py-2">
                          <div className="text-[11px] text-slate-500">C · Sosyal</div>
                          <div className="font-bold text-amber-700">
                            {draftEvaluation.totals.areaC} / {draftEvaluation.totals.areaCMax}
                          </div>
                        </div>
                        <div className="rounded-lg border border-slate-200/80 bg-white px-3 py-2">
                          <div className="text-[11px] text-slate-500">D · Teknoloji</div>
                          <div className="font-bold text-indigo-700">
                            {draftEvaluation.totals.areaD} / {draftEvaluation.totals.areaDMax}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* SEPARATE 60-pt Difficulty Support Profile (4 cols — NEVER ADDED TO 400!) */}
                    <div className="lg:col-span-4 rounded-xl border border-rose-200 bg-rose-50/40 p-4 flex flex-col justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-bold text-rose-800">
                          E · OKULUN GÜÇLÜK DESTEK PROFİLİ (AYRI)
                        </div>
                        <div className="text-2xl font-bold text-rose-950 tabular-nums mt-0.5">
                          {draftEvaluation.totals.supportTotal}{' '}
                          <span className="text-sm font-medium text-rose-700">
                            / {draftEvaluation.totals.supportMax} puan
                          </span>
                        </div>
                      </div>
                      <p className="text-[11px] text-rose-900/90 leading-snug">
                        Bu 60 puanlık destek profili <strong>400 puanlık başarı puanına eklenmez</strong>;
                        ilçe kaynak ve destek önceliklendirmesinde ayrı değerlendirilir (
                        {draftEvaluation.totals.supportEvaluatedCount}/{draftEvaluation.totals.supportTotalCount}{' '}
                        koşul).
                      </p>
                    </div>
                  </div>
                </div>

                {/* Special Mandatory Incident / Corrective Action Records Panel (B7 & D4) */}
                {draftEvaluation.specialRecords.length > 0 && (
                  <div className="bg-white rounded-xl border border-rose-200 p-4 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-rose-900">
                      <AlertOctagon size={16} className="text-rose-600" />
                      Otomatik Açılan Kritik Düzeltici Faaliyet &amp; Güvenlik Olayı Kayıtları (
                      {draftEvaluation.specialRecords.length})
                    </div>
                    <div className="space-y-2">
                      {draftEvaluation.specialRecords.map((rec) => (
                        <div
                          key={rec.id}
                          className="rounded-lg border border-rose-200/80 bg-rose-50/40 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                        >
                          <div className="space-y-0.5 flex-1 min-w-[240px]">
                            <div className="font-bold text-rose-950">
                              [{rec.criterionCode}] {rec.title}
                            </div>
                            <p className="text-rose-900/90">{rec.description}</p>
                            <div className="text-[11px] text-rose-700">
                              Oluşturan: {rec.createdBy} · {rec.createdAt.slice(0, 10)}
                            </div>
                          </div>
                          <select
                            disabled={isLocked}
                            value={rec.status}
                            onChange={(e) =>
                              handleUpdateSpecialRecordStatus(
                                rec.id,
                                e.target.value as OkdsSpecialRecord['status']
                              )
                            }
                            className="rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-900"
                          >
                            <option value="open">Açık (Acil Takip)</option>
                            <option value="in_progress">Giderilme Sürecinde</option>
                            <option value="closed">Kapatıldı / Doğrulandı</option>
                          </select>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Area Navigation Tabs (A, B, C, D + Separate E) */}
                <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-100 rounded-xl">
                  {OKDS_AREAS.map((area) => {
                    const active = selectedArea === area.key;
                    const areaMax = OKDS_CRITERIA.filter((c) => c.area === area.key).reduce(
                      (acc, c) => acc + (draftEvaluation.weightsSnapshot?.[c.code] ?? c.defaultMaxPoints),
                      0
                    );
                    return (
                      <button
                        key={area.key}
                        type="button"
                        onClick={() => setSelectedArea(area.key)}
                        className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? area.isSupportProfile
                              ? 'bg-rose-700 text-white shadow-xs'
                              : 'bg-white text-blue-700 shadow-xs'
                            : area.isSupportProfile
                            ? 'text-rose-800 hover:bg-rose-100/70'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {area.shortTitle} ({areaMax}p)
                      </button>
                    );
                  })}
                </div>

                {/* Selected Area Intro */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">{selectedAreaDef.title}</h2>
                    <p className="text-xs text-slate-500">{selectedAreaDef.description}</p>
                  </div>
                  {isLocked && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                      <Lock size={13} /> Kesinleştirildi (Salt Okunur — Değişiklik İçin İtiraz Açın)
                    </span>
                  )}
                </div>

                {/* Criteria Cards for Selected Area */}
                <div className="space-y-4">
                  {areaCriteriaList.map((def) => {
                    const entry = draftEvaluation.criteria[def.code];
                    if (!entry) return null;
                    const maxPts =
                      draftEvaluation.weightsSnapshot?.[def.code] ?? def.defaultMaxPoints;
                    return (
                      <OkdsCriterionCard
                        key={def.code}
                        def={def}
                        entry={entry}
                        maxPoints={maxPts}
                        isLocked={Boolean(isLocked)}
                        isAppealMode={Boolean(isAppealMode)}
                        aiEnabled={aiEnabled}
                        isLoadingAi={loadingAiCode === def.code}
                        onUpdateEntry={(updater) => handleUpdateCriterion(def.code, updater)}
                        onRequestAiSuggestion={() => handleRequestAiSuggestion(def.code)}
                        onRecordRevisionWithReason={(lvl, dec, rat, reason) =>
                          handleRecordCriterionRevision(def.code, lvl, dec, rat, reason)
                        }
                      />
                    );
                  })}
                </div>

                {/* Evaluation-Level Appeal & Finalization Audit Trail */}
                {draftEvaluation.appealAndRevisionHistory &&
                  draftEvaluation.appealAndRevisionHistory.length > 0 && (
                    <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                        <History size={14} className="text-blue-600" />
                        Değerlendirme Kesinleştirme ve İtiraz Arşivi (
                        {draftEvaluation.appealAndRevisionHistory.length})
                      </div>
                      <div className="space-y-1.5 text-xs">
                        {[...draftEvaluation.appealAndRevisionHistory].reverse().map((aud) => (
                          <div
                            key={aud.id}
                            className="rounded-lg border border-slate-200/80 bg-slate-50/50 px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                          >
                            <div>
                              <span className="font-bold text-slate-900">{aud.actor}</span> ·{' '}
                              <span className="text-slate-700">{aud.note}</span>
                            </div>
                            <div className="text-[11px] text-slate-500 tabular-nums">
                              Kayıt Anı Puan: {aud.previousCoreTotal}/400 · Güçlük:{' '}
                              {aud.previousSupportTotal}/60 ·{' '}
                              {aud.timestamp.slice(0, 16).replace('T', ' ')}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
              </div>
            )
          )}
        </>
      )}

      {/* VIEW 2: 3-TIER AUTOMATIC STRATEGY & 15-SECTION OFFICIAL REPORT */}
      {view === 'strategy_report' && draftEvaluation && (
        <div className="space-y-5">
          <OkdsWorkflowBar
            evaluation={draftEvaluation}
            isProvincial={isProvincial}
            isSaving={isSaving}
            onExecuteTransition={handleWorkflowTransition}
          />
          <OkdsStrategyAndReportTab
            evaluation={draftEvaluation}
            authorityOrgTitle={orgTitle}
            schoolMetrics={metricsMap?.[draftEvaluation.schoolId] || null}
            previousEvaluation={previousYearEvalDoc}
            districtEvaluations={evaluationsList}
            isSaving={isSaving}
            onUpdateEvaluationMeta={(updater) => {
              setDraftEvaluation((prev) => (prev ? updater(prev) : prev));
              setIsDirty(true);
            }}
            onSaveEvaluation={handleSaveDraft}
            onToast={notify}
          />
        </div>
      )}

      {/* VIEW 2: DISTRICT SUMMARY (STRICTLY GROUPED BY CRITERIA VERSION — NEVER CROSS-RANKED!) */}
      {view === 'district_summary' && (
        <div className="space-y-5">
          {!crossVersionCheck.comparable && crossVersionCheck.warning && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/60 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-950">
              <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
              <div>
                <strong>Sürüm Bütünlüğü Koruması:</strong> {crossVersionCheck.warning}
              </div>
            </div>
          )}

          {evaluationsByVersion.length === 0 ? (
            <div className="bg-white rounded-xl border border-dashed border-slate-300 p-10 text-center space-y-2">
              <Table2 size={28} className="mx-auto text-slate-400" />
              <div className="text-sm font-bold text-slate-700">
                {selectedYear} dönemi için henüz kayıtlı OKDS değerlendirmesi bulunmuyor
              </div>
              <p className="text-xs text-slate-500">
                &quot;Değerlendirme Formu&quot; sekmesinden okulları seçip değerlendirme kaydettiğinizde
                sürüm bazlı özet tablosu burada listelenir.
              </p>
            </div>
          ) : (
            evaluationsByVersion.map(([versionId, group]) => (
              <div
                key={versionId}
                className="bg-white rounded-xl border border-slate-200 overflow-hidden"
              >
                <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Kriter Sürümü: {group.versionLabel}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Yalnızca aynı kriter sürümü içinde değerlendirilen okullar birlikte listelenir;
                      E. Güçlük Destek Profili 400 puana eklenmeden ayrı sütunda gösterilir.
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-slate-600 tabular-nums">
                    {group.items.length} okul
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/40 text-slate-600">
                        <th className="py-2.5 px-4 font-semibold">Okul</th>
                        <th className="py-2.5 px-3 font-semibold text-right">A (105)</th>
                        <th className="py-2.5 px-3 font-semibold text-right">B (175)</th>
                        <th className="py-2.5 px-3 font-semibold text-right">C (80)</th>
                        <th className="py-2.5 px-3 font-semibold text-right">D (40)</th>
                        <th className="py-2.5 px-3 font-bold text-right text-slate-900">
                          Toplam (400)
                        </th>
                        <th className="py-2.5 px-3 font-bold text-right text-rose-800">
                          Güçlük Profili (Ayrı 60)
                        </th>
                        <th className="py-2.5 px-3 font-semibold">Durum &amp; Özel Kayıt</th>
                        <th className="py-2.5 px-4 font-semibold text-right">İşlem</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {group.items.map((ev) => {
                        const openSpecials = (ev.specialRecords || []).filter(
                          (r) => r.status !== 'closed'
                        ).length;
                        return (
                          <tr key={ev.id} className="hover:bg-slate-50/70">
                            <td className="py-3 px-4 font-semibold text-slate-900">
                              <div>{ev.schoolName}</div>
                              <div className="text-[11px] font-normal text-slate-500">
                                {ev.districtName}
                              </div>
                            </td>
                            <td className="py-3 px-3 text-right">{ev.totals.areaA}</td>
                            <td className="py-3 px-3 text-right">{ev.totals.areaB}</td>
                            <td className="py-3 px-3 text-right">{ev.totals.areaC}</td>
                            <td className="py-3 px-3 text-right">{ev.totals.areaD}</td>
                            <td className="py-3 px-3 text-right font-bold text-slate-900">
                              {ev.totals.coreTotal} / {ev.totals.coreMax}
                            </td>
                            <td className="py-3 px-3 text-right font-bold text-rose-800">
                              {ev.totals.supportTotal} / {ev.totals.supportMax}
                            </td>
                            <td className="py-3 px-3">
                              <div
                                className={`font-semibold ${
                                  OKDS_WORKFLOW_STAGES[resolveWorkflowStage(ev)]?.textClass ||
                                  OKDS_EVALUATION_STATUS_META[ev.status]?.textClass ||
                                  'text-slate-700'
                                }`}
                              >
                                {OKDS_WORKFLOW_STAGES[resolveWorkflowStage(ev)]?.label ||
                                  OKDS_EVALUATION_STATUS_META[ev.status]?.label ||
                                  ev.status}
                              </div>
                              {openSpecials > 0 && (
                                <div className="text-[11px] font-semibold text-rose-600">
                                  {openSpecials} açık acil/güvenlik kaydı
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedSchoolId(ev.schoolId);
                                  setView('evaluate');
                                }}
                                className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer mr-3"
                              >
                                Formu Aç
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedSchoolId(ev.schoolId);
                                  setView('strategy_report');
                                }}
                                className="text-xs font-semibold text-slate-700 hover:underline cursor-pointer"
                              >
                                15 Bölümlü Rapor
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* VIEW 3: CRITERIA WEIGHT CALIBRATION & VERSION MANAGEMENT */}
      {view === 'calibration' && (
        <OkdsCalibrationTab
          versions={versions}
          canManageCalibration={canManageCalibration}
          isSaving={isSavingVersion}
          actorName={actorName}
          onPublishNewVersion={handlePublishNewVersion}
          onActivateVersion={handleActivateVersion}
          onToast={notify}
        />
      )}

      {/* 7 MANDATORY CONTROLS AUDIT MODAL */}
      {controlsModalOpen && draftEvaluation && (
        <ModalBackdrop onClose={() => setControlsModalOpen(false)}>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[86vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  ARİF-OKDS 7 Zorunlu Kontrol Özeti
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {blockingIssues.length} kesinleştirme engeli · {warningIssues.length} komisyon uyarısı
                </p>
              </div>
              <button
                type="button"
                onClick={() => setControlsModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-3 text-xs">
              {controlIssues.length === 0 ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-5 text-center space-y-1">
                  <CheckCircle2 size={24} className="mx-auto text-emerald-600" />
                  <div className="font-bold text-emerald-900">
                    Tüm 7 zorunlu kontrol eksiksiz sağlandı!
                  </div>
                  <p className="text-emerald-800">
                    Değerlendirme ilçe komisyonu tarafından kesinleştirilmeye hazırdır.
                  </p>
                </div>
              ) : (
                controlIssues.map((issue) => (
                  <div
                    key={issue.id}
                    className={`rounded-lg border px-3.5 py-2.5 flex items-start justify-between gap-3 ${
                      issue.severity === 'blocking'
                        ? 'border-rose-200 bg-rose-50/50 text-rose-950'
                        : 'border-amber-200 bg-amber-50/50 text-amber-950'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <div className="font-bold">
                        {issue.severity === 'blocking' ? 'Kesinleştirme Engeli' : 'Komisyon Uyarısı'} ·
                        Kontrol {issue.controlNumber}
                      </div>
                      <div>{issue.message}</div>
                    </div>
                    {issue.criterionCode && (
                      <button
                        type="button"
                        onClick={() => {
                          const targetDef = OKDS_CRITERIA.find(
                            (c) => c.code === issue.criterionCode
                          );
                          if (targetDef) setSelectedArea(targetDef.area);
                          setControlsModalOpen(false);
                        }}
                        className="text-xs font-bold text-blue-700 hover:underline shrink-0 cursor-pointer"
                      >
                        Git ({issue.criterionCode})
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end">
              <button
                type="button"
                onClick={() => setControlsModalOpen(false)}
                className="px-4 py-2 rounded-lg bg-slate-900 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                Kapat
              </button>
            </div>
          </div>
        </ModalBackdrop>
      )}

      {/* APPEAL / REVISION MODAL (Control 6: Never deletes prior decision) */}
      {appealModalOpen && draftEvaluation && (
        <ModalBackdrop onClose={() => setAppealModalOpen(false)}>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  İtiraz / Düzeltme Süreci Başlat
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Önceki kesinleştirilmiş karar silinmez; tarihçe kaydında kalıcı olarak saklanır.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAppealModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-3">
              <label className="block text-xs font-bold text-slate-700">
                İtiraz / Yeniden İnceleme Gerekçesi *
              </label>
              <textarea
                rows={4}
                value={appealReason}
                onChange={(e) => setAppealReason(e.target.value)}
                placeholder="Örn: Okul yönetimi B5 ve C2 kriterleri için ek resmi belge sundu; yeniden komisyon incelemesi açıldı."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-500"
              />
            </div>

            <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setAppealModalOpen(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={handleOpenAppeal}
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50 cursor-pointer"
              >
                <RotateCcw size={14} /> İtiraz Sürecini Aç
              </button>
            </div>
          </div>
        </ModalBackdrop>
      )}
    </div>
  );
};
