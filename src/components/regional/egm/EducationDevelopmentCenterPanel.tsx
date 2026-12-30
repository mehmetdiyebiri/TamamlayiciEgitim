import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  FolderKanban,
  Layers,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Target,
  Trash2,
} from 'lucide-react';
import {
  OKDS_WORKFLOW_STAGES,
  OkdsSchoolEvaluationDoc,
} from '../../../data/arifOkdsCriteria';
import {
  computeEvaluationTotals,
  evaluateMandatoryControls,
  generateThreeTierStrategyOutputs,
  resolveWorkflowStage,
  saveOkdsSchoolEvaluation,
  transitionOkdsWorkflowStage,
} from '../../../utils/arifOkdsService';
import {
  aggregateCommonNeedsByCriterion,
  AnnualReportLightSummary,
  buildMinistry9SectionReportData,
  classifySchoolTypeCategory,
  computeDistrictEgmKpis,
  computeProvincialDistrictDisparities,
  computeSchoolTypeBreakdown,
  createEmptyEgmGovernanceDoc,
  EgmDistrictStrategyItem,
  EgmGoodPracticeItem,
  EgmGovernanceRecordsDoc,
  EgmSupportInterventionItem,
  fetchAuthorityOkdsEvaluationsMultiYear,
  fetchSchoolAnnualReportsSummaryBatch,
  OkdsEvalWithSource,
  sanitizeForUpperTier,
  saveEgmGovernanceRecords,
  SchoolTypeCategory,
  subscribeEgmGovernanceRecords,
} from '../../../utils/educationDevelopmentCenterService';
import { getPreviousAcademicYear } from '../../../utils/okulGelisimService';
import {
  exportMinistry9SectionReportExcel,
  exportMinistry9SectionReportPdf,
} from '../../../utils/ministryStrategicReportExport';
import { SchoolRealMetrics } from '../../../services/regionalAnalyticsService';
import { ArifOkdsEvaluationPanel } from '../ArifOkdsEvaluationPanel';
import { ExcelExportButton, PdfExportButton } from '../../ui/ActionExportButton';
import { FiveYearSchoolDossierModal } from './FiveYearSchoolDossierModal';

type DistrictEgmTab =
  | 'schools'
  | 'okds'
  | 'profiles'
  | 'needs'
  | 'strategies'
  | 'interventions'
  | 'provincial_reports'
  | 'monitoring';

type ProvincialEgmTab =
  | 'districts'
  | 'types_needs'
  | 'good_practices'
  | 'verification_audit'
  | 'ministry_report';

interface EducationDevelopmentCenterPanelProps {
  authorityId: string;
  orgTitle: string;
  currentUser: any;
  isProvincial: boolean;
  authoritySchools: any[];
  districts: Array<{ id: string; name: string }>;
  metricsMap: Record<string, SchoolRealMetrics>;
  activeAcademicYear?: string;
  aiEnabled?: boolean;
  onToast?: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const ACADEMIC_YEAR_OPTIONS = ['2026-2027', '2025-2026', '2024-2025'];

const DISTRICT_TABS: Array<{ id: DistrictEgmTab; label: string }> = [
  { id: 'schools', label: 'Okul Listesi' },
  { id: 'okds', label: 'Komisyon Değerlendirmesi (ARİF-OKDS)' },
  { id: 'profiles', label: 'Okul Gelişim Profili' },
  { id: 'needs', label: 'İhtiyaç Analizi' },
  { id: 'strategies', label: 'İlçe Stratejileri' },
  { id: 'interventions', label: 'Destek ve Müdahale' },
  { id: 'provincial_reports', label: 'İl Müdürlüğüne Raporlar' },
  { id: 'monitoring', label: 'İzleme ve Sonuçlar' },
];

const PROVINCIAL_TABS: Array<{ id: ProvincialEgmTab; label: string }> = [
  { id: 'districts', label: 'İlçe Durumu & Farklılıklar' },
  { id: 'types_needs', label: 'Okul Türü & Ortak İhtiyaçlar' },
  { id: 'good_practices', label: 'İyi Uygulamalar Havuzu' },
  { id: 'verification_audit', label: 'İl Komisyonu Doğrulama Denetimi' },
  { id: 'ministry_report', label: 'Bakanlığa 9 Başlıklı Stratejik Rapor' },
];

export const EducationDevelopmentCenterPanel: React.FC<
  EducationDevelopmentCenterPanelProps
> = ({
  authorityId,
  orgTitle,
  currentUser,
  isProvincial,
  authoritySchools,
  districts,
  metricsMap,
  activeAcademicYear = '2025-2026',
  aiEnabled = true,
  onToast,
}) => {
  const [selectedYear, setSelectedYear] = useState<string>(activeAcademicYear || '2025-2026');
  const [districtTab, setDistrictTab] = useState<DistrictEgmTab>('schools');
  const [provincialTab, setProvincialTab] = useState<ProvincialEgmTab>('districts');

  const [loading, setLoading] = useState(false);
  const [evalsWithSource, setEvalsWithSource] = useState<OkdsEvalWithSource[]>([]);
  const [prevYearEvals, setPrevYearEvals] = useState<OkdsSchoolEvaluationDoc[]>([]);
  const [annualReportsMap, setAnnualReportsMap] = useState<
    Record<string, AnnualReportLightSummary>
  >({});
  const [governanceDoc, setGovernanceDoc] = useState<EgmGovernanceRecordsDoc>(() =>
    createEmptyEgmGovernanceDoc(authorityId)
  );

  // Filters & interactive states
  const [schoolSearch, setSchoolSearch] = useState('');
  const [schoolTypeFilter, setSchoolTypeFilter] = useState<SchoolTypeCategory | 'all'>('all');
  const [dossierSchool, setDossierSchool] = useState<any | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [auditRationaleMap, setAuditRationaleMap] = useState<Record<string, string>>({});

  // District strategy creation form
  const [newStrategyTitle, setNewStrategyTitle] = useState('');
  const [newStrategyScope, setNewStrategyScope] = useState('');
  const [newStrategyAction, setNewStrategyAction] = useState('');
  const [newStrategyIndicator, setNewStrategyIndicator] = useState('');

  // Support intervention creation form
  const [newIntSchoolId, setNewIntSchoolId] = useState('');
  const [newIntTier, setNewIntTier] = useState<'ilce' | 'il'>('ilce');
  const [newIntCategory, setNewIntCategory] = useState('Akademik / Zümre Desteği');
  const [newIntProblem, setNewIntProblem] = useState('');
  const [newIntPlan, setNewIntPlan] = useState('');
  const [newIntResource, setNewIntResource] = useState('');
  const [newIntTargetDate, setNewIntTargetDate] = useState('');

  // Good practice creation form (Provincial)
  const [gpTitle, setGpTitle] = useState('');
  const [gpSchoolId, setGpSchoolId] = useState('');
  const [gpArea, setGpArea] = useState<'A' | 'B' | 'C' | 'D'>('B');
  const [gpSummary, setGpSummary] = useState('');
  const [gpImpact, setGpImpact] = useState('');

  const actorName = String(currentUser?.name || currentUser?.username || 'Komisyon');
  const actorRoleLabel = isProvincial
    ? 'İl Değerlendirme Komisyonu'
    : 'İlçe Değerlendirme Komisyonu';

  const authorityIdsToQuery = useMemo(() => {
    const ids = [authorityId];
    if (isProvincial) {
      districts.forEach((d) => {
        if (d.id) ids.push(d.id);
      });
    }
    return Array.from(new Set(ids.filter(Boolean)));
  }, [authorityId, isProvincial, districts]);

  const loadCenterData = useCallback(async () => {
    if (!authorityId) return;
    setLoading(true);
    try {
      const prevYear = getPreviousAcademicYear(selectedYear);
      const years = prevYear ? [selectedYear, prevYear] : [selectedYear];
      const [allEvals, repMap] = await Promise.all([
        fetchAuthorityOkdsEvaluationsMultiYear(authorityIdsToQuery, years),
        fetchSchoolAnnualReportsSummaryBatch(authoritySchools, selectedYear),
      ]);
      setEvalsWithSource(allEvals.filter((e) => e.evaluation.academicYear === selectedYear));
      setPrevYearEvals(
        prevYear
          ? allEvals
              .filter((e) => e.evaluation.academicYear === prevYear)
              .map((e) => e.evaluation)
          : []
      );
      setAnnualReportsMap(repMap);
    } catch (err) {
      console.error('loadCenterData error:', err);
      onToast?.('Eğitim Gelişim Merkezi verileri yüklenirken hata oluştu.', 'error');
    } finally {
      setLoading(false);
    }
  }, [authorityId, authorityIdsToQuery, authoritySchools, selectedYear, onToast]);

  useEffect(() => {
    loadCenterData();
  }, [loadCenterData]);

  useEffect(() => {
    if (!authorityId) return;
    const unsub = subscribeEgmGovernanceRecords(authorityId, setGovernanceDoc);
    return () => unsub();
  }, [authorityId]);

  const evaluations = useMemo(
    () => evalsWithSource.map((e) => e.evaluation),
    [evalsWithSource]
  );

  const evalMapBySchool = useMemo(() => {
    const map = new Map<string, OkdsEvalWithSource>();
    evalsWithSource.forEach((item) => map.set(item.evaluation.schoolId, item));
    return map;
  }, [evalsWithSource]);

  const districtNameById = useMemo(() => {
    const map = new Map<string, string>();
    districts.forEach((d) => map.set(d.id, d.name));
    return map;
  }, [districts]);

  const resolveDistrictName = useCallback(
    (sch: any): string => {
      const id = sch?.districtId || sch?.parentIlceId || sch?.parentId || '';
      return districtNameById.get(id) || sch?.districtName || (isProvincial ? 'Merkez' : orgTitle);
    },
    [districtNameById, isProvincial, orgTitle]
  );

  // Core analytics
  const districtKpis = useMemo(
    () =>
      computeDistrictEgmKpis({
        schools: authoritySchools,
        currentYearEvaluations: evaluations,
        previousYearEvaluations: prevYearEvals,
        annualReportsMap,
      }),
    [authoritySchools, evaluations, prevYearEvals, annualReportsMap]
  );

  const commonNeeds = useMemo(
    () => aggregateCommonNeedsByCriterion(evaluations),
    [evaluations]
  );

  const districtDisparities = useMemo(
    () =>
      computeProvincialDistrictDisparities({
        districts,
        schools: authoritySchools,
        evaluations,
        annualReportsMap,
      }),
    [districts, authoritySchools, evaluations, annualReportsMap]
  );

  const schoolTypeRows = useMemo(
    () => computeSchoolTypeBreakdown({ schools: authoritySchools, evaluations }),
    [authoritySchools, evaluations]
  );

  const ministry9Report = useMemo(
    () =>
      buildMinistry9SectionReportData({
        provinceName: orgTitle,
        authorityId,
        academicYear: selectedYear,
        districts,
        schools: authoritySchools,
        evaluations,
        annualReportsMap,
        goodPractices: governanceDoc.goodPractices,
      }),
    [
      orgTitle,
      authorityId,
      selectedYear,
      districts,
      authoritySchools,
      evaluations,
      annualReportsMap,
      governanceDoc.goodPractices,
    ]
  );

  // Filtered school list for District Tab 1 & 3
  const filteredSchools = useMemo(() => {
    const q = schoolSearch.trim().toLocaleLowerCase('tr-TR');
    return authoritySchools.filter((s) => {
      const cat = classifySchoolTypeCategory(s);
      if (schoolTypeFilter !== 'all' && cat !== schoolTypeFilter) return false;
      if (!q) return true;
      return `${s.name || ''} ${cat} ${resolveDistrictName(s)}`
        .toLocaleLowerCase('tr-TR')
        .includes(q);
    });
  }, [authoritySchools, schoolSearch, schoolTypeFilter, resolveDistrictName]);

  // All provincial escalations for District Tab 7
  const districtProvincialEscalations = useMemo(() => {
    const list: Array<{
      schoolId: string;
      schoolName: string;
      problem: string;
      evidence: string;
      expectedOutcome: string;
      resourceNeed: string;
      responsible: string;
      monitoringDate: string;
    }> = [];
    evaluations.forEach((ev) => {
      const strat =
        ev.strategyOutputs ||
        generateThreeTierStrategyOutputs({ evaluation: ev, districtEvaluations: evaluations });
      strat.provincialSupportRequests.forEach((req) => {
        list.push({
          schoolId: ev.schoolId,
          schoolName: ev.schoolName || ev.schoolId,
          problem: req.problem,
          evidence: req.evidence,
          expectedOutcome: req.expectedOutcome,
          resourceNeed: req.resourceNeed,
          responsible: req.responsible,
          monitoringDate: req.monitoringDate,
        });
      });
    });
    return list;
  }, [evaluations]);

  // Governance CRUD handlers
  const handleAddDistrictStrategy = async () => {
    if (!newStrategyTitle.trim() || !newStrategyAction.trim()) {
      onToast?.('Strateji başlığı ve eylem planı alanlarını doldurun.', 'info');
      return;
    }
    const item: EgmDistrictStrategyItem = {
      id: `dstrat_${Date.now()}`,
      academicYear: selectedYear,
      title: newStrategyTitle.trim(),
      targetScope: newStrategyScope.trim() || 'İlçe Geneli Okullar',
      linkedCriteria: commonNeeds.slice(0, 3).map((n) => n.criterionCode),
      actionPlan: newStrategyAction.trim(),
      indicator: newStrategyIndicator.trim() || 'Yıl sonu ARİF-OKDS düzey artışı',
      status: 'planlandi',
      updatedAt: new Date().toISOString(),
    };
    const next: EgmGovernanceRecordsDoc = {
      ...governanceDoc,
      districtStrategies: [item, ...governanceDoc.districtStrategies],
    };
    await saveEgmGovernanceRecords(authorityId, next, actorName);
    setNewStrategyTitle('');
    setNewStrategyScope('');
    setNewStrategyAction('');
    setNewStrategyIndicator('');
    onToast?.('İlçe stratejisi kaydedildi.', 'success');
  };

  const handleToggleStrategyStatus = async (id: string) => {
    const order: EgmDistrictStrategyItem['status'][] = [
      'planlandi',
      'devam_ediyor',
      'tamamlandi',
    ];
    const next: EgmGovernanceRecordsDoc = {
      ...governanceDoc,
      districtStrategies: governanceDoc.districtStrategies.map((st) => {
        if (st.id !== id) return st;
        const idx = (order.indexOf(st.status) + 1) % order.length;
        return { ...st, status: order[idx], updatedAt: new Date().toISOString() };
      }),
    };
    await saveEgmGovernanceRecords(authorityId, next, actorName);
  };

  const handleDeleteStrategy = async (id: string) => {
    const next: EgmGovernanceRecordsDoc = {
      ...governanceDoc,
      districtStrategies: governanceDoc.districtStrategies.filter((s) => s.id !== id),
    };
    await saveEgmGovernanceRecords(authorityId, next, actorName);
  };

  const handleAddIntervention = async () => {
    const sch = authoritySchools.find((s) => s.id === newIntSchoolId);
    if (!sch || !newIntProblem.trim()) {
      onToast?.('Lütfen okul seçin ve sorun/destek özetini girin.', 'info');
      return;
    }
    const now = new Date().toISOString();
    const item: EgmSupportInterventionItem = {
      id: `int_${Date.now()}`,
      schoolId: sch.id,
      schoolName: sch.name || sch.id,
      districtName: resolveDistrictName(sch),
      academicYear: selectedYear,
      tier: newIntTier,
      category: newIntCategory.trim() || 'Kurumsal Destek',
      problemSummary: sanitizeForUpperTier(newIntProblem),
      interventionPlan: sanitizeForUpperTier(newIntPlan || newIntProblem),
      resourceNeed: sanitizeForUpperTier(newIntResource || 'İlçe mevcut imkânları'),
      responsibleUnit: newIntTier === 'il' ? 'İl MEM Destek Birimi' : 'İlçe MEM Şube Müdürlüğü',
      targetDate: newIntTargetDate || now.slice(0, 10),
      status: 'planlandi',
      postSupportOutcome: '',
      createdAt: now,
      updatedAt: now,
    };
    const next: EgmGovernanceRecordsDoc = {
      ...governanceDoc,
      interventions: [item, ...governanceDoc.interventions],
    };
    await saveEgmGovernanceRecords(authorityId, next, actorName);
    setNewIntProblem('');
    setNewIntPlan('');
    setNewIntResource('');
    onToast?.('Destek ve müdahale kaydı oluşturuldu.', 'success');
  };

  const handleUpdateIntervention = async (
    id: string,
    patch: Partial<EgmSupportInterventionItem>
  ) => {
    const next: EgmGovernanceRecordsDoc = {
      ...governanceDoc,
      interventions: governanceDoc.interventions.map((it) =>
        it.id === id ? { ...it, ...patch, updatedAt: new Date().toISOString() } : it
      ),
    };
    await saveEgmGovernanceRecords(authorityId, next, actorName);
  };

  const handleAddGoodPractice = async () => {
    const sch = authoritySchools.find((s) => s.id === gpSchoolId);
    if (!gpTitle.trim() || !gpSummary.trim()) {
      onToast?.('Uygulama başlığı ve özetini girin.', 'info');
      return;
    }
    const item: EgmGoodPracticeItem = {
      id: `gp_${Date.now()}`,
      title: sanitizeForUpperTier(gpTitle),
      schoolId: sch?.id || '',
      schoolName: sch?.name || 'İl Geneli Ortak Uygulama',
      districtName: sch ? resolveDistrictName(sch) : orgTitle,
      schoolType: sch ? classifySchoolTypeCategory(sch) : 'Ortaokul',
      areaCode: gpArea,
      summary: sanitizeForUpperTier(gpSummary),
      measurableImpact: sanitizeForUpperTier(gpImpact || 'ARİF-OKDS düzey artışı ile doğrulandı.'),
      scalabilityStatus: 'il_havuzunda',
      createdAt: new Date().toISOString(),
      createdByRole: actorRoleLabel,
    };
    const next: EgmGovernanceRecordsDoc = {
      ...governanceDoc,
      goodPractices: [item, ...governanceDoc.goodPractices],
    };
    await saveEgmGovernanceRecords(authorityId, next, actorName);
    setGpTitle('');
    setGpSummary('');
    setGpImpact('');
    onToast?.('İyi uygulama İl Havuzuna eklendi (KVKK uyumlu).', 'success');
  };

  const handleToggleGoodPracticeStatus = async (id: string) => {
    const order: EgmGoodPracticeItem['scalabilityStatus'][] = [
      'aday',
      'il_havuzunda',
      'yayginlastirildi',
    ];
    const next: EgmGovernanceRecordsDoc = {
      ...governanceDoc,
      goodPractices: governanceDoc.goodPractices.map((gp) => {
        if (gp.id !== id) return gp;
        const idx = (order.indexOf(gp.scalabilityStatus) + 1) % order.length;
        return { ...gp, scalabilityStatus: order[idx] };
      }),
    };
    await saveEgmGovernanceRecords(authorityId, next, actorName);
  };

  const handleDeleteGoodPractice = async (id: string) => {
    const next: EgmGovernanceRecordsDoc = {
      ...governanceDoc,
      goodPractices: governanceDoc.goodPractices.filter((g) => g.id !== id),
    };
    await saveEgmGovernanceRecords(authorityId, next, actorName);
  };

  // Provincial Commission Verification Audit Action
  const handleProvincialVerifyAction = async (
    item: OkdsEvalWithSource,
    targetStage: 'provincial_verified' | 'district_revision_requested'
  ) => {
    const rationale = (auditRationaleMap[item.evaluation.id] || '').trim();
    if (targetStage === 'district_revision_requested' && rationale.length < 10) {
      onToast?.('Düzeltme talebi için en az 10 karakterlik gerekçe yazın.', 'info');
      return;
    }
    setVerifyingId(item.evaluation.id);
    try {
      const res = transitionOkdsWorkflowStage({
        evaluation: item.evaluation,
        targetStage,
        actorName: actorRoleLabel,
        actorRole: 'il_komisyonu',
        rationale:
          rationale ||
          'İl Değerlendirme Komisyonu tarafından kanıt tutarlılığı ve il desteği talepleri doğrulandı.',
        appealOrRevisionNote:
          targetStage === 'district_revision_requested' ? rationale : undefined,
        districtEvaluations: evaluations,
      });
      if (res.error) {
        onToast?.(res.error, 'error');
        return;
      }
      await saveOkdsSchoolEvaluation(item.sourceAuthorityId, res.evaluation, actorRoleLabel);
      onToast?.(
        targetStage === 'provincial_verified'
          ? `${item.evaluation.schoolName} İl Komisyonunca doğrulandı.`
          : `${item.evaluation.schoolName} için düzeltme kaydı açıldı.`,
        'success'
      );
      await loadCenterData();
    } catch (err) {
      console.error('handleProvincialVerifyAction error:', err);
      onToast?.('Doğrulama işlemi kaydedilemedi.', 'error');
    } finally {
      setVerifyingId(null);
    }
  };

  const handleExportMinistryPdf = async () => {
    setIsExportingPdf(true);
    try {
      const file = await exportMinistry9SectionReportPdf(ministry9Report);
      onToast?.(`Bakanlık raporu PDF olarak indirildi: ${file}`, 'success');
    } catch (err) {
      console.error(err);
      onToast?.('PDF dışa aktarımında hata oluştu.', 'error');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleExportMinistryExcel = async () => {
    setIsExportingExcel(true);
    try {
      const file = await exportMinistry9SectionReportExcel(ministry9Report);
      onToast?.(`Bakanlık raporu Excel olarak indirildi: ${file}`, 'success');
    } catch (err) {
      console.error(err);
      onToast?.('Excel dışa aktarımında hata oluştu.', 'error');
    } finally {
      setIsExportingExcel(false);
    }
  };

  const handleExportDistrictProvincialEscalationExcel = async () => {
    setIsExportingExcel(true);
    try {
      const XLSX = await import('xlsx');
      const wb = XLSX.utils.book_new();
      const rows = [
        ['İLÇE MEM → İL MİLLİ EĞİTİM MÜDÜRLÜĞÜ DESTEK VE RAPOR DOSYASI'],
        [`İlçe: ${orgTitle} | Dönem: ${selectedYear}`],
        [],
        [
          'Okul',
          'Sorun',
          'Kanıt',
          'Beklenen Sonuç',
          'Kaynak İhtiyacı',
          'Sorumlu',
          'İzleme Tarihi',
        ],
        ...districtProvincialEscalations.map((e) => [
          e.schoolName,
          e.problem,
          e.evidence,
          e.expectedOutcome,
          e.resourceNeed,
          e.responsible,
          e.monitoringDate,
        ]),
      ];
      const ws = XLSX.utils.aoa_to_sheet(rows);
      XLSX.utils.book_append_sheet(wb, ws, 'Il_Destek_Talepleri');
      XLSX.writeFile(wb, `Ilce_Il_Raporu_${selectedYear}.xlsx`);
      onToast?.('İl Müdürlüğüne rapor dosyası Excel olarak indirildi.', 'success');
    } catch (err) {
      console.error(err);
      onToast?.('Excel indirilemedi.', 'error');
    } finally {
      setIsExportingExcel(false);
    }
  };

  // =========================================================================
  // RENDER: PROVINCIAL MEM VIEW (İL MEM EĞİTİM GELİŞİM MERKEZİ)
  // =========================================================================

  const renderProvincialView = () => {
    const ov = ministry9Report.section1ProvinceOverview;
    const verificationQueue = evalsWithSource.filter((item) => {
      const st = resolveWorkflowStage(item.evaluation);
      return (
        st === 'district_approved' ||
        st === 'provincial_verified' ||
        st === 'district_revision_requested' ||
        st === 'regional_audit'
      );
    });

    return (
      <div className="space-y-5">
        {/* KVKK Privacy Banner */}
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-slate-700">
            <ShieldCheck size={16} className="text-emerald-600 shrink-0" />
            <span>
              <strong className="text-slate-900">KVKK ve Gizlilik Sınırı:</strong> İl MEM görünümünde
              yalnızca toplulaştırılmış kurumsal göstergeler ve anonimleştirilmiş kanıt özetleri
              işlenir; öğrenci veya personel kişisel verisi yer almaz.
            </span>
          </div>
          <span className="text-slate-500 font-medium">A/B/C/D + Ayrı 60 Puan Güçlük Profili</span>
        </div>

        {/* Provincial Top KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {[
            { label: 'Toplam İlçe', value: ov.totalDistricts, tone: 'text-slate-900' },
            { label: 'Toplam Okul', value: ov.totalSchools, tone: 'text-slate-900' },
            { label: 'Değerlendirilen', value: ov.evaluatedSchools, tone: 'text-blue-700' },
            { label: 'İl Doğrulanan', value: ov.verifiedSchools, tone: 'text-emerald-700' },
            {
              label: 'Doğrulama Bekleyen',
              value: ministry9Report.section8ProvincialVerificationAudit.awaitingProvincialVerification,
              tone: 'text-amber-700',
            },
            {
              label: 'Yüksek Güçlük (≥30)',
              value: ministry9Report.section6DifficultyProfileAndSupportPriorities.highDifficultySchoolCount,
              tone: 'text-rose-700',
            },
            {
              label: 'İyi Uygulama Havuzu',
              value: governanceDoc.goodPractices.length,
              tone: 'text-indigo-700',
            },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="bg-white rounded-xl border border-slate-200 px-3.5 py-3"
            >
              <div className="text-[11px] font-medium text-slate-500 truncate">{kpi.label}</div>
              <div className={`text-xl font-bold mt-1 tabular-nums ${kpi.tone}`}>{kpi.value}</div>
            </div>
          ))}
        </div>

        {/* Provincial Tabs */}
        <div className="bg-white rounded-xl border border-slate-200 p-1.5 flex flex-wrap gap-1">
          {PROVINCIAL_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setProvincialTab(t.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                provincialTab === t.id
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab 1: District Status & Disparities */}
        {provincialTab === 'districts' && (
          <div className="space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    İlçe Değerlendirme Durumu ve İlçeler Arası Gelişim / İhtiyaç Farklılıkları
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Okullar ve ilçeler tek toplam puanla sıralanmaz; A/B/C/D ortalamaları ayrı 60 puanlık güçlük profiliyle birlikte okunur.
                  </p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <th className="py-2.5 px-3 font-semibold">İlçe</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Okul</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Değerl.</th>
                      <th className="py-2.5 px-3 font-semibold text-right">İl Onaylı</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Rapor Tamam</th>
                      <th className="py-2.5 px-3 font-semibold text-right">A / B / C / D</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Kurumsal (400)</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Güçlük (60)</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Destek / İl Talebi</th>
                      <th className="py-2.5 px-3 font-semibold">Öncelikli Ortak İhtiyaç</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {districtDisparities.map((d) => (
                      <tr key={d.districtId} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3 font-bold text-slate-900">{d.districtName}</td>
                        <td className="py-2.5 px-3 text-right">{d.schoolCount}</td>
                        <td className="py-2.5 px-3 text-right">{d.evaluatedCount}</td>
                        <td className="py-2.5 px-3 text-right text-emerald-700 font-semibold">
                          {d.verifiedCount}
                        </td>
                        <td className="py-2.5 px-3 text-right">{d.reportCompletedCount}</td>
                        <td className="py-2.5 px-3 text-right text-slate-600">
                          {d.avgAreaA ?? '—'} · {d.avgAreaB ?? '—'} · {d.avgAreaC ?? '—'} · {d.avgAreaD ?? '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-blue-700">
                          {d.avgCoreTotal ?? '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-amber-700">
                          {d.avgDifficultyScore ?? '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {d.supportRequiredCount} / {d.provincialEscalationCount}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 max-w-[240px] truncate">
                          {d.topNeedTitle}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {ministry9Report.section3InterDistrictDisparities.gapObservations.length > 0 && (
              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <h4 className="text-xs font-bold text-slate-900 mb-2">
                  İlçeler Arası Farklılık Gözlemleri
                </h4>
                <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                  {ministry9Report.section3InterDistrictDisparities.gapObservations.map((obs, idx) => (
                    <li key={idx}>{obs}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Quick access to 5-Year Dossier from Provincial view */}
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    Okul Bazlı 5 Yıllık ARİF Gelişim ve Destek Takip Dosyası Erişimi
                  </h4>
                  <p className="text-xs text-slate-500">
                    Herhangi bir okulun son 5 yıllık gelişimini, karar tarihçesini ve destek etkisini tek ekranda inceleyin.
                  </p>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={schoolSearch}
                    onChange={(e) => setSchoolSearch(e.target.value)}
                    placeholder="Okul veya ilçe ara..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-slate-50 focus:bg-white focus:border-slate-900 outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto">
                {filteredSchools.slice(0, 30).map((sch) => {
                  const ev = evalMapBySchool.get(sch.id)?.evaluation;
                  const totals = ev ? computeEvaluationTotals(ev.criteria, ev.weightsSnapshot) : null;
                  return (
                    <div
                      key={sch.id}
                      className="rounded-lg border border-slate-200 px-3 py-2.5 flex items-center justify-between gap-2 hover:border-slate-300"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">{sch.name}</div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {resolveDistrictName(sch)} · {classifySchoolTypeCategory(sch)}
                          {totals ? ` · ${totals.coreTotal}/400 · G:${totals.supportTotal}/60` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDossierSchool({
                            ...sch,
                            districtName: resolveDistrictName(sch),
                            provinceName: orgTitle,
                          })
                        }
                        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-900 hover:text-white text-[11px] font-semibold text-slate-700 transition-colors cursor-pointer"
                      >
                        <FolderKanban size={12} />
                        <span>5 Yıllık Dosya</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: School Type Breakdown & Common Teacher/Instructional Needs */}
        {provincialTab === 'types_needs' && (
          <div className="space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200">
                <h3 className="text-sm font-bold text-slate-900">
                  Okul Türlerine Göre Analiz (İlkokul / Ortaokul / İHO / Lise / Özel Eğitim)
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <th className="py-2.5 px-3 font-semibold">Okul Türü</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Okul / Değerl.</th>
                      <th className="py-2.5 px-3 font-semibold text-right">A (105)</th>
                      <th className="py-2.5 px-3 font-semibold text-right">B (175)</th>
                      <th className="py-2.5 px-3 font-semibold text-right">C (80)</th>
                      <th className="py-2.5 px-3 font-semibold text-right">D (40)</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Kurumsal (400)</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Güçlük (60)</th>
                      <th className="py-2.5 px-3 font-semibold">Öne Çıkan İhtiyaç</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {schoolTypeRows.map((row) => (
                      <tr key={row.category} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3 font-bold text-slate-900">{row.category}</td>
                        <td className="py-2.5 px-3 text-right">
                          {row.schoolCount} / {row.evaluatedCount}
                        </td>
                        <td className="py-2.5 px-3 text-right">{row.avgAreaA ?? '—'}</td>
                        <td className="py-2.5 px-3 text-right">{row.avgAreaB ?? '—'}</td>
                        <td className="py-2.5 px-3 text-right">{row.avgAreaC ?? '—'}</td>
                        <td className="py-2.5 px-3 text-right">{row.avgAreaD ?? '—'}</td>
                        <td className="py-2.5 px-3 text-right font-bold text-blue-700">
                          {row.avgCoreTotal ?? '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-amber-700">
                          {row.avgDifficultyScore ?? '—'}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">{row.topNeedSummary}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200">
                <h3 className="text-sm font-bold text-slate-900">
                  İl Geneli Ortak Öğretmen ve Eğitim/Öğretim İhtiyaçları
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Branş/zümre iş birliği, öğretim planları, öğrenme desteği, kütüphane, rehberlik ve hizmet içi eğitim öncelikleri.
                </p>
              </div>
              {ministry9Report.section5CommonTeacherInstructionNeeds.length === 0 ? (
                <div className="p-6 text-xs text-slate-500">
                  Henüz ortak öğretmen/öğretim ihtiyacı birikmemiştir.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {ministry9Report.section5CommonTeacherInstructionNeeds.map((need) => (
                    <div key={need.criterionCode} className="p-4 flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-slate-900">
                          {need.criterionCode} · {need.criterionTitle}
                        </div>
                        <div className="text-xs text-slate-600 mt-1">{need.recommendedAction}</div>
                      </div>
                      <div className="text-right text-xs tabular-nums shrink-0">
                        <div className="font-bold text-blue-700">
                          {need.affectedSchoolCount} okul etkilendi
                        </div>
                        <div className="text-slate-500">Ort. Düzey: {need.avgLevel ?? '—'} / 4</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 3: Good Practices Pool */}
        {provincialTab === 'good_practices' && (
          <div className="space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Award size={15} className="text-indigo-600" />
                Yaygınlaştırılabilir İyi Uygulamalar Havuzuna Ekle
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={gpTitle}
                  onChange={(e) => setGpTitle(e.target.value)}
                  placeholder="İyi uygulama başlığı..."
                  className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-slate-50 focus:bg-white focus:border-slate-900 outline-none"
                />
                <select
                  value={gpSchoolId}
                  onChange={(e) => setGpSchoolId(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-slate-50 focus:bg-white outline-none"
                >
                  <option value="">Okul Seçin (Opsiyonel)</option>
                  {authoritySchools.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({resolveDistrictName(s)})
                    </option>
                  ))}
                </select>
                <select
                  value={gpArea}
                  onChange={(e) => setGpArea(e.target.value as 'A' | 'B' | 'C' | 'D')}
                  className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-slate-50 focus:bg-white outline-none"
                >
                  <option value="A">Alan A · Kurumsal Yönetim</option>
                  <option value="B">Alan B · Eğitim Ortamı ve Akademik</option>
                  <option value="C">Alan C · Öğrenci Gelişimi ve Değerler</option>
                  <option value="D">Alan D · Öğretmen ve Dijital Olgunluk</option>
                </select>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <textarea
                  rows={2}
                  value={gpSummary}
                  onChange={(e) => setGpSummary(e.target.value)}
                  placeholder="Uygulama özeti (öğrenci/kişi adı olmadan)..."
                  className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-slate-50 focus:bg-white outline-none"
                />
                <textarea
                  rows={2}
                  value={gpImpact}
                  onChange={(e) => setGpImpact(e.target.value)}
                  placeholder="Ölçülebilir etki ve yaygınlaştırma potansiyeli..."
                  className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-slate-50 focus:bg-white outline-none"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleAddGoodPractice}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus size={14} />
                  <span>İl Havuzuna Ekle</span>
                </button>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200">
                <h3 className="text-sm font-bold text-slate-900">
                  Kayıtlı İyi Uygulamalar ({governanceDoc.goodPractices.length})
                </h3>
              </div>
              {governanceDoc.goodPractices.length === 0 ? (
                <div className="p-6 text-xs text-slate-500">
                  Henüz iyi uygulama kaydı eklenmedi. İlçelerden öne çıkan ve doğrulanmış uygulamaları buradan havuza alabilirsiniz.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {governanceDoc.goodPractices.map((gp) => (
                    <div key={gp.id} className="p-4 flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="text-xs text-slate-500">
                          <span className="font-bold text-slate-900">{gp.title}</span>
                          <span> · {gp.schoolName}</span>
                          <span> · {gp.districtName}</span>
                          <span> · Alan {gp.areaCode}</span>
                        </div>
                        <p className="text-xs text-slate-700">{gp.summary}</p>
                        <p className="text-xs text-emerald-700 font-medium">
                          Etki: {gp.measurableImpact}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleGoodPracticeStatus(gp.id)}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer"
                        >
                          {gp.scalabilityStatus === 'yayginlastirildi'
                            ? 'Yaygınlaştırıldı'
                            : gp.scalabilityStatus === 'il_havuzunda'
                            ? 'İl Havuzunda'
                            : 'Aday'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteGoodPractice(gp.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                          aria-label="Sil"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 4: Provincial Commission Verification Audit */}
        {provincialTab === 'verification_audit' && (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                İl Komisyonu Doğrulama Denetimi ({verificationQueue.length} dosya)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                İlçe Komisyonu tarafından onaylanan ARİF-OKDS dosyalarını inceleyip doğrulayın veya eksik kanıt/çelişki durumunda düzeltmeye açın.
              </p>
            </div>
            {verificationQueue.length === 0 ? (
              <div className="p-6 text-xs text-slate-500">
                İl doğrulama kuyruğunda değerlendirme kaydı bulunmuyor.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {verificationQueue.map((item) => {
                  const ev = item.evaluation;
                  const stage = resolveWorkflowStage(ev);
                  const totals = computeEvaluationTotals(ev.criteria, ev.weightsSnapshot);
                  const issues = evaluateMandatoryControls(ev);
                  const schObj = authoritySchools.find((s) => s.id === ev.schoolId) || {
                    id: ev.schoolId,
                    name: ev.schoolName,
                    districtName: ev.districtName,
                  };
                  return (
                    <div key={ev.id} className="p-4 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-900">{ev.schoolName}</div>
                          <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                            {ev.districtName || resolveDistrictName(schObj)} ·{' '}
                            <span className={`font-semibold ${OKDS_WORKFLOW_STAGES[stage].textClass}`}>
                              {OKDS_WORKFLOW_STAGES[stage].label}
                            </span>{' '}
                            · Sürüm: {ev.criteriaVersionLabel} · Kurumsal: {totals.coreTotal}/{totals.coreMax} ·
                            Güçlük: {totals.supportTotal}/{totals.supportMax}
                            {issues.length > 0 && (
                              <span className="text-amber-700 font-semibold">
                                {' '}· {issues.length} kontrol uyarısı
                              </span>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setDossierSchool({
                              ...schObj,
                              districtName: ev.districtName || resolveDistrictName(schObj),
                              provinceName: orgTitle,
                            })
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                        >
                          <FolderKanban size={13} />
                          <span>5 Yıllık Dosya</span>
                        </button>
                      </div>

                      {stage === 'district_approved' && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <input
                            type="text"
                            value={auditRationaleMap[ev.id] || ''}
                            onChange={(e) =>
                              setAuditRationaleMap((p) => ({ ...p, [ev.id]: e.target.value }))
                            }
                            placeholder="İl Komisyonu doğrulama veya düzeltme gerekçesi..."
                            className="flex-1 min-w-[240px] px-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-slate-50 focus:bg-white outline-none"
                          />
                          <button
                            type="button"
                            disabled={verifyingId === ev.id}
                            onClick={() => handleProvincialVerifyAction(item, 'provincial_verified')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                          >
                            <CheckCircle2 size={13} />
                            <span>İl Komisyonu Doğrula</span>
                          </button>
                          <button
                            type="button"
                            disabled={verifyingId === ev.id}
                            onClick={() =>
                              handleProvincialVerifyAction(item, 'district_revision_requested')
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-300 text-amber-800 hover:bg-amber-50 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                          >
                            <RotateCcw size={13} />
                            <span>Düzeltme İste</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab 5: 9-Section Strategic Report to Ministry */}
        {provincialTab === 'ministry_report' && (
          <div className="space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Bakanlığa 9 Başlıklı Stratejik Rapor ({orgTitle} · {selectedYear})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  KVKK uyumlu, toplulaştırılmış kurumsal göstergeler ve anonimleştirilmiş kanıt özetleriyle A4 PDF ve çok sekmeli Excel çıktısı.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <PdfExportButton
                  onClick={handleExportMinistryPdf}
                  loading={isExportingPdf}
                  label="9 Başlıklı PDF İndir"
                />
                <ExcelExportButton
                  onClick={handleExportMinistryExcel}
                  loading={isExportingExcel}
                  label="Excel Çalışma Kitabı"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[
                {
                  num: '1',
                  title: 'İl Genel Eğitim ve Değerlendirme Görünümü',
                  summary: `${ov.totalDistricts} ilçe · ${ov.totalSchools} okul · ${ov.evaluatedSchools} değerlendirme · Ort. ${ov.avgCoreTotal ?? '—'}/400 · Güçlük ${ov.avgDifficultyScore ?? '—'}/60`,
                },
                {
                  num: '2',
                  title: 'İlçe Değerlendirme Durumu',
                  summary: `${ministry9Report.section2DistrictEvaluationStatus.length} ilçe/bölge bazında tamamlanma ve İl doğrulama metrikleri`,
                },
                {
                  num: '3',
                  title: 'İlçeler Arası Gelişim ve İhtiyaç Farklılıkları',
                  summary:
                    ministry9Report.section3InterDistrictDisparities.gapObservations[0] ||
                    'İlçeler arası karşılaştırma verileri derlendi.',
                },
                {
                  num: '4',
                  title: 'Okul Türlerine Göre Analiz',
                  summary: `${ministry9Report.section4SchoolTypeAnalysis.length} okul türü (İlkokul / Ortaokul / İHO / Lise) dağılımı`,
                },
                {
                  num: '5',
                  title: 'Ortak Öğretmen ve Öğretim İhtiyaçları',
                  summary: `${ministry9Report.section5CommonTeacherInstructionNeeds.length} ortak öğretim/zümre kriteri tespit edildi.`,
                },
                {
                  num: '6',
                  title: 'Güçlük Profili (60 Puan) ve İl Talepleri',
                  summary: `${ministry9Report.section6DifficultyProfileAndSupportPriorities.highDifficultySchoolCount} yüksek güçlük okulu · ${ministry9Report.section6DifficultyProfileAndSupportPriorities.provincialEscalationItems.length} İl desteği talebi`,
                },
                {
                  num: '7',
                  title: 'Yaygınlaştırılabilir İyi Uygulamalar Havuzu',
                  summary: `${ministry9Report.section7GoodPracticesPool.length} doğrulanmış iyi uygulama kaydı`,
                },
                {
                  num: '8',
                  title: 'İl Komisyonu Doğrulama Denetimi',
                  summary: `${ministry9Report.section8ProvincialVerificationAudit.provinciallyVerifiedCount} doğrulanan · ${ministry9Report.section8ProvincialVerificationAudit.contradictoryEvidenceCount} çelişkili kanıt kaydı`,
                },
                {
                  num: '9',
                  title: 'Bakanlık Politika ve Müdahale Önerileri',
                  summary: `${ministry9Report.section9MinistryPolicyProposals.length} önceliklendirilmiş politika/yatırım önerisi hazır`,
                },
              ].map((sec) => (
                <div
                  key={sec.num}
                  className="bg-white rounded-xl border border-slate-200 p-4 space-y-1.5"
                >
                  <div className="text-[11px] font-bold text-blue-700">BÖLÜM {sec.num}</div>
                  <div className="text-xs font-bold text-slate-900">{sec.title}</div>
                  <p className="text-xs text-slate-600 leading-relaxed">{sec.summary}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  // =========================================================================
  // RENDER: DISTRICT MEM VIEW (İLÇE MEM 8 SEKMELİ EĞİTİM GELİŞİM MERKEZİ)
  // =========================================================================

  const renderDistrictView = () => {
    const districtSolvable = commonNeeds.filter(
      (n) => n.escalationTier === 'district_solvable'
    );
    const provincialNeeds = commonNeeds.filter(
      (n) => n.escalationTier === 'provincial_escalation'
    );

    return (
      <div className="space-y-5">
        {/* Exact 8-KPI Top Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
          {[
            { label: 'Toplam Okul', value: districtKpis.totalSchools, tone: 'text-slate-900' },
            {
              label: 'Raporunu Tamamlayan',
              value: districtKpis.completedAnnualReportCount,
              tone: 'text-sky-700',
            },
            {
              label: 'Değerlendirmesi Biten',
              value: districtKpis.completedEvaluationCount,
              tone: 'text-emerald-700',
            },
            {
              label: 'Doğrulama Bekleyen',
              value: districtKpis.awaitingVerificationCount,
              tone: 'text-amber-700',
            },
            {
              label: 'Destek Gereken',
              value: districtKpis.supportRequiredCount,
              tone: 'text-rose-700',
            },
            {
              label: 'İlçede Çözülebilecek',
              value: districtKpis.districtSolvableNeedsCount,
              tone: 'text-blue-700',
            },
            {
              label: 'İl Desteğine Gidecek',
              value: districtKpis.provincialEscalationCount,
              tone: 'text-indigo-700',
            },
            {
              label: 'Geçen Yıla Göre Gelişen',
              value: districtKpis.improvedYoYCount,
              tone: 'text-emerald-700',
            },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="bg-white rounded-xl border border-slate-200 px-3 py-2.5"
            >
              <div className="text-[11px] font-medium text-slate-500 leading-tight min-h-[28px]">
                {kpi.label}
              </div>
              <div className={`text-xl font-bold mt-1 tabular-nums ${kpi.tone}`}>{kpi.value}</div>
            </div>
          ))}
        </div>

        {/* Exact 8 Tabs Navigation */}
        <div className="bg-white rounded-xl border border-slate-200 p-1.5 flex flex-wrap gap-1">
          {DISTRICT_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setDistrictTab(t.id)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                districtTab === t.id
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab 1: Okul Listesi */}
        {districtTab === 'schools' && (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2 flex-1">
                <div className="relative min-w-[200px] max-w-xs flex-1">
                  <Search
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    value={schoolSearch}
                    onChange={(e) => setSchoolSearch(e.target.value)}
                    placeholder="Okul adı veya tür ara..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-slate-50 focus:bg-white focus:border-slate-900 outline-none"
                  />
                </div>
                <select
                  value={schoolTypeFilter}
                  onChange={(e) => setSchoolTypeFilter(e.target.value as any)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-slate-50 font-medium text-slate-700 outline-none"
                >
                  <option value="all">Tüm Okul Türleri</option>
                  <option value="İlkokul">İlkokul</option>
                  <option value="Ortaokul">Ortaokul</option>
                  <option value="İHO">İHO</option>
                  <option value="Lise">Lise</option>
                  <option value="Özel Eğitim">Özel Eğitim</option>
                </select>
              </div>
              <span className="text-xs text-slate-500 tabular-nums">
                {filteredSchools.length} okul listeleniyor
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <th className="py-2.5 px-3 font-semibold">Okul</th>
                    <th className="py-2.5 px-3 font-semibold">Tür</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Yıllık Rapor</th>
                    <th className="py-2.5 px-3 font-semibold">OKDS Aşaması</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Kurumsal (400)</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Güçlük (Ayrı 60)</th>
                    <th className="py-2.5 px-3 font-semibold text-right">İşlem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {filteredSchools.map((sch) => {
                    const ev = evalMapBySchool.get(sch.id)?.evaluation;
                    const rep = annualReportsMap[sch.id];
                    const stage = ev ? resolveWorkflowStage(ev) : null;
                    const totals = ev ? computeEvaluationTotals(ev.criteria, ev.weightsSnapshot) : null;
                    return (
                      <tr key={sch.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3 font-bold text-slate-900">{sch.name}</td>
                        <td className="py-2.5 px-3 text-slate-600">
                          {classifySchoolTypeCategory(sch)}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {rep ? `%${rep.completionPercent}` : '—'}
                        </td>
                        <td className="py-2.5 px-3">
                          {stage ? (
                            <span className={`font-semibold ${OKDS_WORKFLOW_STAGES[stage].textClass}`}>
                              {OKDS_WORKFLOW_STAGES[stage].shortLabel}
                            </span>
                          ) : (
                            <span className="text-slate-400">Başlanmadı</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-blue-700">
                          {totals && totals.coreEvaluatedCount > 0 ? totals.coreTotal : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-amber-700">
                          {totals && totals.supportEvaluatedCount > 0 ? totals.supportTotal : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setDossierSchool({
                                  ...sch,
                                  districtName: orgTitle,
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-900 hover:text-white text-[11px] font-semibold text-slate-700 transition-colors cursor-pointer"
                            >
                              <FolderKanban size={12} />
                              <span>5 Yıllık Dosya</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setDistrictTab('okds')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-blue-200 text-blue-700 hover:bg-blue-50 text-[11px] font-semibold cursor-pointer"
                            >
                              <ClipboardCheck size={12} />
                              <span>OKDS</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 2: Komisyon Değerlendirmesi (ARİF-OKDS) */}
        {districtTab === 'okds' && (
          <ArifOkdsEvaluationPanel
            authorityId={authorityId}
            orgTitle={orgTitle}
            currentUser={currentUser}
            isProvincial={false}
            schools={authoritySchools}
            metricsMap={metricsMap}
            activeAcademicYear={selectedYear}
            aiEnabled={aiEnabled}
            onToast={onToast}
          />
        )}

        {/* Tab 3: Okul Gelişim Profili */}
        {districtTab === 'profiles' && (
          <div className="space-y-3">
            <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 text-xs text-slate-600">
              <strong className="text-slate-900">Sıralama Yasağı İlkesi:</strong> Okul Gelişim
              Profilleri tek bir toplam puanla sıralama yapmaz; A/B/C/D kurumsal alanları ayrı 60
              puanlık Okulun Güçlük Profili ve 5 yıllık takip dosyasıyla birlikte gösterilir.
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredSchools.map((sch) => {
                const ev = evalMapBySchool.get(sch.id)?.evaluation;
                const rep = annualReportsMap[sch.id];
                const totals = ev ? computeEvaluationTotals(ev.criteria, ev.weightsSnapshot) : null;
                return (
                  <div
                    key={sch.id}
                    className="bg-white rounded-xl border border-slate-200 p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-slate-900 truncate">{sch.name}</h4>
                        <div className="text-xs text-slate-500">
                          {classifySchoolTypeCategory(sch)} · Yıllık Rapor:{' '}
                          {rep ? `%${rep.completionPercent}` : 'Henüz girilmedi'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDossierSchool({
                            ...sch,
                            districtName: orgTitle,
                          })
                        }
                        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-900 hover:text-white text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                      >
                        <FolderKanban size={13} />
                        <span>5 Yıllık Dosya</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-5 gap-2 text-center tabular-nums">
                      {[
                        { k: 'A (105)', v: totals ? totals.areaA : '—' },
                        { k: 'B (175)', v: totals ? totals.areaB : '—' },
                        { k: 'C (80)', v: totals ? totals.areaC : '—' },
                        { k: 'D (40)', v: totals ? totals.areaD : '—' },
                        { k: 'Güçlük (60)', v: totals ? totals.supportTotal : '—', warn: true },
                      ].map((cell) => (
                        <div
                          key={cell.k}
                          className="rounded-lg bg-slate-50 border border-slate-200/80 py-2 px-1"
                        >
                          <div className="text-[10px] text-slate-500 font-medium">{cell.k}</div>
                          <div
                            className={`text-sm font-bold mt-0.5 ${
                              cell.warn ? 'text-amber-700' : 'text-slate-900'
                            }`}
                          >
                            {cell.v}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 4: İhtiyaç Analizi */}
        {districtTab === 'needs' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200">
                <h3 className="text-sm font-bold text-slate-900">
                  İlçede Çözülebilecek İhtiyaçlar ({districtSolvable.length})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  İlçe komisyonu, zümre koordinasyonu ve yerel rehberlik ile karşılanabilecek ortak alanlar.
                </p>
              </div>
              {districtSolvable.length === 0 ? (
                <div className="p-5 text-xs text-slate-500">
                  İlçe düzeyinde ortak ihtiyaç kaydı henüz oluşmadı.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {districtSolvable.map((n) => (
                    <div key={n.criterionCode} className="p-4 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">
                          {n.criterionCode} · {n.criterionTitle}
                        </span>
                        <span className="text-xs font-bold text-blue-700 tabular-nums">
                          {n.affectedSchoolCount} okul
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">{n.recommendedAction}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200">
                <h3 className="text-sm font-bold text-slate-900">
                  İl Desteğine Yükselecek Talepler ({provincialNeeds.length})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Fiziksel altyapı, güvenlik (B7), veri güvenliği (D4) ve yüksek güçlük profili (E1–E4) alanları.
                </p>
              </div>
              {provincialNeeds.length === 0 ? (
                <div className="p-5 text-xs text-slate-500">
                  İl desteğine yükselmesi gereken ortak ihtiyaç kaydı bulunmuyor.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {provincialNeeds.map((n) => (
                    <div key={n.criterionCode} className="p-4 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">
                          {n.criterionCode} · {n.criterionTitle}
                        </span>
                        <span className="text-xs font-bold text-indigo-700 tabular-nums">
                          {n.affectedSchoolCount} okul
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">{n.recommendedAction}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 5: İlçe Stratejileri */}
        {districtTab === 'strategies' && (
          <div className="space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Compass size={15} className="text-blue-600" />
                Yeni İlçe Gelişim Stratejisi Ekle
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={newStrategyTitle}
                  onChange={(e) => setNewStrategyTitle(e.target.value)}
                  placeholder="Strateji başlığı (Örn. İlçe Ortak Zümre & Okuma Seferberliği)"
                  className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-slate-50 focus:bg-white outline-none"
                />
                <input
                  type="text"
                  value={newStrategyScope}
                  onChange={(e) => setNewStrategyScope(e.target.value)}
                  placeholder="Hedef okul kapsamı (Örn. Tüm Ortaokullar ve İHO'lar)"
                  className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-slate-50 focus:bg-white outline-none"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <textarea
                  rows={2}
                  value={newStrategyAction}
                  onChange={(e) => setNewStrategyAction(e.target.value)}
                  placeholder="Somut ilçe eylem planı..."
                  className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-slate-50 focus:bg-white outline-none"
                />
                <textarea
                  rows={2}
                  value={newStrategyIndicator}
                  onChange={(e) => setNewStrategyIndicator(e.target.value)}
                  placeholder="Başarı / izleme göstergesi..."
                  className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-slate-50 focus:bg-white outline-none"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleAddDistrictStrategy}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus size={14} />
                  <span>Stratejiyi Kaydet</span>
                </button>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200">
                <h3 className="text-sm font-bold text-slate-900">
                  Aktif İlçe Stratejileri ({governanceDoc.districtStrategies.length})
                </h3>
              </div>
              {governanceDoc.districtStrategies.length === 0 ? (
                <div className="p-6 text-xs text-slate-500">
                  Henüz kaydedilmiş ilçe stratejisi bulunmuyor.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {governanceDoc.districtStrategies.map((st) => (
                    <div key={st.id} className="p-4 flex items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="text-xs text-slate-500">
                          <span className="font-bold text-slate-900">{st.title}</span>
                          <span> · {st.academicYear}</span>
                          <span> · {st.targetScope}</span>
                        </div>
                        <p className="text-xs text-slate-700">{st.actionPlan}</p>
                        <p className="text-xs text-slate-500">Gösterge: {st.indicator}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleStrategyStatus(st.id)}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          {st.status === 'tamamlandi'
                            ? 'Tamamlandı'
                            : st.status === 'devam_ediyor'
                            ? 'Devam Ediyor'
                            : 'Planlandı'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteStrategy(st.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                          aria-label="Stratejiyi sil"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 6: Destek ve Müdahale */}
        {districtTab === 'interventions' && (
          <div className="space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Target size={15} className="text-rose-600" />
                Okul Destek ve Müdahale Planı Oluştur
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
                <select
                  value={newIntSchoolId}
                  onChange={(e) => setNewIntSchoolId(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-slate-50 outline-none"
                >
                  <option value="">Okul Seçin...</option>
                  {authoritySchools.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <select
                  value={newIntTier}
                  onChange={(e) => setNewIntTier(e.target.value as 'ilce' | 'il')}
                  className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-slate-50 outline-none"
                >
                  <option value="ilce">İlçe Desteği</option>
                  <option value="il">İl Desteği Talebi</option>
                </select>
                <input
                  type="text"
                  value={newIntCategory}
                  onChange={(e) => setNewIntCategory(e.target.value)}
                  placeholder="Destek kategorisi"
                  className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-slate-50 outline-none"
                />
                <input
                  type="date"
                  value={newIntTargetDate}
                  onChange={(e) => setNewIntTargetDate(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-slate-50 outline-none"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                <textarea
                  rows={2}
                  value={newIntProblem}
                  onChange={(e) => setNewIntProblem(e.target.value)}
                  placeholder="Sorun / ihtiyaç özeti..."
                  className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-slate-50 outline-none"
                />
                <textarea
                  rows={2}
                  value={newIntPlan}
                  onChange={(e) => setNewIntPlan(e.target.value)}
                  placeholder="Uygulanacak müdahale planı..."
                  className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-slate-50 outline-none"
                />
                <textarea
                  rows={2}
                  value={newIntResource}
                  onChange={(e) => setNewIntResource(e.target.value)}
                  placeholder="Kaynak ihtiyacı..."
                  className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-slate-50 outline-none"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleAddIntervention}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus size={14} />
                  <span>Müdahale Kaydı Ekle</span>
                </button>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200">
                <h3 className="text-sm font-bold text-slate-900">
                  Aktif Destek ve Müdahale Kayıtları ({governanceDoc.interventions.length})
                </h3>
              </div>
              {governanceDoc.interventions.length === 0 ? (
                <div className="p-6 text-xs text-slate-500">
                  Henüz destek ve müdahale kaydı eklenmedi.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {governanceDoc.interventions.map((it) => (
                    <div key={it.id} className="p-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs text-slate-500">
                          <span className="font-bold text-slate-900">{it.schoolName}</span>
                          <span> · {it.category}</span>
                          <span> · {it.tier === 'il' ? 'İl Talebi' : 'İlçe Desteği'}</span>
                          <span> · Hedef: {it.targetDate}</span>
                        </div>
                        <select
                          value={it.status}
                          onChange={(e) =>
                            handleUpdateIntervention(it.id, {
                              status: e.target.value as EgmSupportInterventionItem['status'],
                            })
                          }
                          className="px-2.5 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold bg-white"
                        >
                          <option value="planlandi">Planlandı</option>
                          <option value="uygulaniyor">Uygulanıyor</option>
                          <option value="izlemede">İzlemede</option>
                          <option value="tamamlandi">Tamamlandı</option>
                        </select>
                      </div>
                      <p className="text-xs text-slate-700">
                        <strong>Sorun:</strong> {it.problemSummary} · <strong>Plan:</strong>{' '}
                        {it.interventionPlan} · <strong>Kaynak:</strong> {it.resourceNeed}
                      </p>
                      <input
                        type="text"
                        defaultValue={it.postSupportOutcome}
                        onBlur={(e) => {
                          if (e.target.value !== it.postSupportOutcome) {
                            handleUpdateIntervention(it.id, {
                              postSupportOutcome: sanitizeForUpperTier(e.target.value),
                            });
                          }
                        }}
                        placeholder="Destek sonrası gözlemlenen değişimi buraya not edip çıkın..."
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-slate-50 focus:bg-white outline-none"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 7: İl Müdürlüğüne Raporlar */}
        {districtTab === 'provincial_reports' && (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Send size={14} className="text-indigo-600" />
                  İl Milli Eğitim Müdürlüğüne Yükseltilen Destek Talepleri ve Raporlar (
                  {districtProvincialEscalations.length})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  ARİF-OKDS değerlendirmelerinden otomatik türetilen ilçe kapasitesi üstü talepler (sorun, kanıt, beklenen sonuç, kaynak, sorumlu, izleme tarihi).
                </p>
              </div>
              <ExcelExportButton
                onClick={handleExportDistrictProvincialEscalationExcel}
                loading={isExportingExcel}
                label="İl Raporu Excel"
              />
            </div>
            {districtProvincialEscalations.length === 0 ? (
              <div className="p-6 text-xs text-slate-500">
                İl düzeyine yükseltilecek destek talebi bulunmuyor.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <th className="py-2.5 px-3 font-semibold">Okul</th>
                      <th className="py-2.5 px-3 font-semibold">Sorun</th>
                      <th className="py-2.5 px-3 font-semibold">Kanıt</th>
                      <th className="py-2.5 px-3 font-semibold">Beklenen Sonuç</th>
                      <th className="py-2.5 px-3 font-semibold">Kaynak İhtiyacı</th>
                      <th className="py-2.5 px-3 font-semibold">Sorumlu / İzleme</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {districtProvincialEscalations.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/70 align-top">
                        <td className="py-2.5 px-3 font-bold text-slate-900">{row.schoolName}</td>
                        <td className="py-2.5 px-3 text-slate-700">{row.problem}</td>
                        <td className="py-2.5 px-3 text-slate-600">{row.evidence}</td>
                        <td className="py-2.5 px-3 text-slate-700">{row.expectedOutcome}</td>
                        <td className="py-2.5 px-3 text-slate-700">{row.resourceNeed}</td>
                        <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                          {row.responsible} · {row.monitoringDate}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Tab 8: İzleme ve Sonuçlar */}
        {districtTab === 'monitoring' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <div className="text-xs font-semibold text-slate-500">
                  Geçen Yıla Göre Gelişen Okul
                </div>
                <div className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
                  {districtKpis.improvedYoYCount} / {districtKpis.totalSchools}
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Önceki yıl OKDS puanları ve kriter düzey değişimleri esas alınarak hesaplanır.
                </p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <div className="text-xs font-semibold text-slate-500">
                  Tamamlanan Destek Müdahalesi
                </div>
                <div className="text-2xl font-bold text-blue-700 mt-1 tabular-nums">
                  {governanceDoc.interventions.filter((i) => i.status === 'tamamlandi').length} /{' '}
                  {governanceDoc.interventions.length}
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Destek sonrası değişim kayıtları ilgili okulun 5 yıllık dosyasına yansıtılabilir.
                </p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <div className="text-xs font-semibold text-slate-500">
                  Açık Güvenlik / KVKK Özel Kaydı
                </div>
                <div className="text-2xl font-bold text-rose-700 mt-1 tabular-nums">
                  {
                    evaluations.filter(
                      (ev) =>
                        ev.criteria?.B7?.criticalSafetyDeficiency ||
                        ev.criteria?.D4?.personalDataBreachFlag ||
                        (ev.specialRecords || []).some((r) => r.status !== 'closed')
                    ).length
                  }
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  B7 kritik güvenlik veya D4 kişisel veri güvenliği özel kayıtları öncelikli izlenir.
                </p>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200">
                <h3 className="text-sm font-bold text-slate-900">
                  Okul Bazlı 5 Yıllık Gelişim ve Destek Takip Dosyaları
                </h3>
              </div>
              <div className="divide-y divide-slate-100">
                {authoritySchools.map((sch) => {
                  const ev = evalMapBySchool.get(sch.id)?.evaluation;
                  const totals = ev ? computeEvaluationTotals(ev.criteria, ev.weightsSnapshot) : null;
                  const schInterventions = governanceDoc.interventions.filter(
                    (i) => i.schoolId === sch.id
                  );
                  return (
                    <div
                      key={sch.id}
                      className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 hover:bg-slate-50/70"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900">{sch.name}</div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {classifySchoolTypeCategory(sch)} · Güncel Kurumsal:{' '}
                          {totals && totals.coreEvaluatedCount > 0 ? `${totals.coreTotal}/400` : '—'} ·
                          Güçlük:{' '}
                          {totals && totals.supportEvaluatedCount > 0
                            ? `${totals.supportTotal}/60`
                            : '—'}{' '}
                          · Müdahale Kaydı: {schInterventions.length}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDossierSchool({
                            ...sch,
                            districtName: orgTitle,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-900 hover:text-white text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                      >
                        <FolderKanban size={13} />
                        <span>5 Yıllık Takip Dosyasını Aç</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Top Panel Title Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
            <Layers size={15} />
            <span>
              {isProvincial
                ? 'İL MEM · EĞİTİM GELİŞİM MERKEZİ'
                : 'İLÇE MEM · EĞİTİM GELİŞİM MERKEZİ'}
            </span>
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5">
            {orgTitle} — Eğitim Gelişim ve Kurumsal Takip Merkezi
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {isProvincial
              ? 'İlçe değerlendirme durumu, ilçeler arası farklılıklar, okul türü analizi, iyi uygulamalar havuzu ve Bakanlığa 9 başlıklı stratejik rapor.'
              : '8 sekmeli ilçe izleme merkezi, ARİF-OKDS komisyon değerlendirmesi, strateji/müdahale yönetimi ve okul bazlı 5 yıllık kurumsal takip dosyası.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Eğitim-Öğretim Yılı"
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800 outline-none cursor-pointer"
          >
            {ACADEMIC_YEAR_OPTIONS.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={loadCenterData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Yenile</span>
          </button>
        </div>
      </div>

      {isProvincial ? renderProvincialView() : renderDistrictView()}

      {/* 5-Year ARİF Development & Support Tracking Dossier Modal */}
      <FiveYearSchoolDossierModal
        school={dossierSchool}
        authorityIds={authorityIdsToQuery}
        currentAcademicYear={selectedYear}
        actorRoleLabel={actorRoleLabel}
        canEdit={true}
        sanitizeText={isProvincial}
        onClose={() => setDossierSchool(null)}
        onToast={onToast}
      />
    </div>
  );
};
