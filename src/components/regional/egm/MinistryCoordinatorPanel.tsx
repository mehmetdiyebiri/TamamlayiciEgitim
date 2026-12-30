import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FolderKanban,
  Globe2,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { OKDS_WORKFLOW_STAGES } from '../../../data/arifOkdsCriteria';
import {
  saveOkdsSchoolEvaluation,
  transitionOkdsWorkflowStage,
} from '../../../utils/arifOkdsService';
import {
  computeMinistryAuditSummary,
  createEmptyEgmGovernanceDoc,
  EgmGovernanceRecordsDoc,
  EgmMinistryPolicyOutcome,
  fetchAuthorityOkdsEvaluationsMultiYear,
  OkdsEvalWithSource,
  sanitizeForUpperTier,
  saveEgmGovernanceRecords,
  subscribeEgmGovernanceRecords,
} from '../../../utils/educationDevelopmentCenterService';
import { FiveYearSchoolDossierModal } from './FiveYearSchoolDossierModal';

type MinistrySubTab =
  | 'overview'
  | 'data_quality'
  | 'provincial_audit'
  | 'support_priorities'
  | 'policy_outcomes';

interface MinistryCoordinatorPanelProps {
  schools: any[];
  currentUser?: any;
  onToast?: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const MINISTRY_AUTHORITY_ID = 'ministry_coordinator';
const ACADEMIC_YEAR_OPTIONS = ['2026-2027', '2025-2026', '2024-2025'];

const SUB_TABS: Array<{ id: MinistrySubTab; label: string }> = [
  { id: 'overview', label: 'Ulusal / Bölgesel Gelişim Görünümü' },
  { id: 'data_quality', label: 'Veri Kalitesi & Standartlaşma Denetimi' },
  { id: 'provincial_audit', label: 'İl Doğrulama Denetimi' },
  { id: 'support_priorities', label: 'Destek Öncelikleri' },
  { id: 'policy_outcomes', label: 'Politika & Müdahale Sonuçları' },
];

export const MinistryCoordinatorPanel: React.FC<MinistryCoordinatorPanelProps> = ({
  schools = [],
  currentUser,
  onToast,
}) => {
  const [selectedYear, setSelectedYear] = useState<string>('2025-2026');
  const [activeSubTab, setActiveSubTab] = useState<MinistrySubTab>('overview');
  const [selectedProvinceIds, setSelectedProvinceIds] = useState<string[]>([]);

  const [loading, setLoading] = useState(false);
  const [evalsWithSource, setEvalsWithSource] = useState<OkdsEvalWithSource[]>([]);
  const [governanceDoc, setGovernanceDoc] = useState<EgmGovernanceRecordsDoc>(() =>
    createEmptyEgmGovernanceDoc(MINISTRY_AUTHORITY_ID)
  );
  const [auditRationaleMap, setAuditRationaleMap] = useState<Record<string, string>>({});
  const [auditingId, setAuditingId] = useState<string | null>(null);
  const [dossierSchool, setDossierSchool] = useState<any | null>(null);

  // Policy outcome form
  const [policyTitle, setPolicyTitle] = useState('');
  const [policyScope, setPolicyScope] = useState('Tüm Yetkilendirilen İller');
  const [policyTarget, setPolicyTarget] = useState('');
  const [policyIntervention, setPolicyIntervention] = useState('');
  const [policyResult, setPolicyResult] = useState('');

  const provinces = useMemo(
    () =>
      schools
        .filter((s) => s?.type === 'il')
        .map((s) => ({ id: s.id, name: s.name || s.id })),
    [schools]
  );

  const districts = useMemo(
    () =>
      schools
        .filter((s) => s?.type === 'ilce')
        .map((s) => ({
          id: s.id,
          name: s.name || s.id,
          parentId: s.parentId,
          parentIlId: s.parentIlId,
        })),
    [schools]
  );

  const actualSchools = useMemo(
    () => schools.filter((s) => !s?.type || s.type === 'okul'),
    [schools]
  );

  const allAuthorityIds = useMemo(() => {
    const ids = [
      ...provinces.map((p) => p.id),
      ...districts.map((d) => d.id),
      'default',
    ];
    return Array.from(new Set(ids.filter(Boolean)));
  }, [provinces, districts]);

  const loadMinistryData = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchAuthorityOkdsEvaluationsMultiYear(allAuthorityIds, [selectedYear]);
      setEvalsWithSource(list);
    } catch (err) {
      console.error('loadMinistryData error:', err);
      onToast?.('Bakanlık / Bölge verileri yüklenirken hata oluştu.', 'error');
    } finally {
      setLoading(false);
    }
  }, [allAuthorityIds, selectedYear, onToast]);

  useEffect(() => {
    loadMinistryData();
  }, [loadMinistryData]);

  useEffect(() => {
    const unsub = subscribeEgmGovernanceRecords(MINISTRY_AUTHORITY_ID, setGovernanceDoc);
    return () => unsub();
  }, []);

  const summary = useMemo(
    () =>
      computeMinistryAuditSummary({
        academicYear: selectedYear,
        provinces,
        selectedProvinceIds,
        districts,
        schools: actualSchools,
        evaluationsWithSource: evalsWithSource,
      }),
    [selectedYear, provinces, selectedProvinceIds, districts, actualSchools, evalsWithSource]
  );

  const toggleProvinceSelection = (provinceId: string) => {
    setSelectedProvinceIds((prev) =>
      prev.includes(provinceId)
        ? prev.filter((id) => id !== provinceId)
        : [...prev, provinceId]
    );
  };

  const handleAuditAction = async (
    row: (typeof summary.verificationAuditQueue)[number],
    targetStage: 'regional_audit' | 'district_revision_requested'
  ) => {
    const rationale = (auditRationaleMap[row.evaluation.id] || '').trim();
    if (targetStage === 'district_revision_requested' && rationale.length < 10) {
      onToast?.('Denetim düzeltmesi için en az 10 karakterlik gerekçe girin.', 'info');
      return;
    }
    setAuditingId(row.evaluation.id);
    try {
      const res = transitionOkdsWorkflowStage({
        evaluation: row.evaluation,
        targetStage,
        actorName: 'Bölge Koordinatörü / Bakanlık Denetimi',
        actorRole: 'bolge_koordinatoru',
        rationale:
          rationale ||
          'Bölge Koordinatörü / Bakanlık üst denetimi, kriter sürümü kalibrasyonu ve KVKK sınırı doğrulandı.',
        appealOrRevisionNote:
          targetStage === 'district_revision_requested' ? rationale : undefined,
        districtEvaluations: evalsWithSource.map((e) => e.evaluation),
      });
      if (res.error) {
        onToast?.(res.error, 'error');
        return;
      }
      await saveOkdsSchoolEvaluation(
        row.sourceAuthorityId,
        res.evaluation,
        'Bölge Koordinatörü / Bakanlık'
      );
      onToast?.(
        targetStage === 'regional_audit'
          ? `${row.schoolName} Bölge/Bakanlık denetiminden geçirildi.`
          : `${row.schoolName} için denetim düzeltme kaydı açıldı.`,
        'success'
      );
      await loadMinistryData();
    } catch (err) {
      console.error('handleAuditAction error:', err);
      onToast?.('Üst denetim kaydı işlenemedi.', 'error');
    } finally {
      setAuditingId(null);
    }
  };

  const handleAddPolicyOutcome = async () => {
    if (!policyTitle.trim() || !policyIntervention.trim()) {
      onToast?.('Politika başlığı ve müdahale özetini doldurun.', 'info');
      return;
    }
    const item: EgmMinistryPolicyOutcome = {
      id: `pol_${Date.now()}`,
      academicYear: selectedYear,
      provinceScope: sanitizeForUpperTier(policyScope || 'Tüm İller'),
      policyTitle: sanitizeForUpperTier(policyTitle),
      targetNeedArea: sanitizeForUpperTier(policyTarget || 'Genel Kurumsal Gelişim'),
      interventionSummary: sanitizeForUpperTier(policyIntervention),
      observedResult: sanitizeForUpperTier(policyResult || 'İzleme sürecinde'),
      status: 'uygulamada',
      updatedAt: new Date().toISOString(),
    };
    const next: EgmGovernanceRecordsDoc = {
      ...governanceDoc,
      policyOutcomes: [item, ...governanceDoc.policyOutcomes],
    };
    await saveEgmGovernanceRecords(
      MINISTRY_AUTHORITY_ID,
      next,
      String(currentUser?.name || 'Bakanlık Koordinatörü')
    );
    setPolicyTitle('');
    setPolicyTarget('');
    setPolicyIntervention('');
    setPolicyResult('');
    onToast?.('Politika ve müdahale sonucu kaydedildi.', 'success');
  };

  const handleCyclePolicyStatus = async (id: string) => {
    const order: EgmMinistryPolicyOutcome['status'][] = [
      'planlandi',
      'uygulamada',
      'dogrulandi',
    ];
    const next: EgmGovernanceRecordsDoc = {
      ...governanceDoc,
      policyOutcomes: governanceDoc.policyOutcomes.map((p) => {
        if (p.id !== id) return p;
        const idx = (order.indexOf(p.status) + 1) % order.length;
        return { ...p, status: order[idx], updatedAt: new Date().toISOString() };
      }),
    };
    await saveEgmGovernanceRecords(
      MINISTRY_AUTHORITY_ID,
      next,
      String(currentUser?.name || 'Bakanlık Koordinatörü')
    );
  };

  const handleDeletePolicy = async (id: string) => {
    const next: EgmGovernanceRecordsDoc = {
      ...governanceDoc,
      policyOutcomes: governanceDoc.policyOutcomes.filter((p) => p.id !== id),
    };
    await saveEgmGovernanceRecords(
      MINISTRY_AUTHORITY_ID,
      next,
      String(currentUser?.name || 'Bakanlık Koordinatörü')
    );
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-indigo-700">
            <Globe2 size={15} />
            <span>BAKANLIK & BÖLGE KOORDİNATÖRÜ · EĞİTİM GELİŞİM MERKEZİ</span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5">
            Ulusal / Bölgesel Gelişim, Veri Kalitesi ve Doğrulama Denetimi
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Yetkilendirilen iller bazında toplulaştırılmış kurumsal göstergeler, standartlaşma denetimi, il doğrulama kuyruğu ve politika sonuçları.
          </p>
        </div>
        <div className="flex items-center gap-2">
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
            onClick={loadMinistryData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Yenile</span>
          </button>
        </div>
      </div>

      {/* Strict KVKK Boundary Banner */}
      <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-slate-700">
          <ShieldCheck size={16} className="text-emerald-600 shrink-0" />
          <span>
            <strong className="text-slate-900">KVKK ve Gizlilik Sınırı Aktif:</strong> Bakanlık /
            Bölge görünümüne bireysel öğrenci veya hassas personel kişisel verileri aktarılmaz;
            yalnızca toplulaştırılmış kurumsal göstergeler ve anonimleştirilmiş kanıt özetleri görüntülenir.
          </span>
        </div>
        <span className="text-slate-500 font-medium tabular-nums">
          Kapsam: {summary.selectedProvinceCount} İl · {summary.totalSchools} Okul
        </span>
      </div>

      {/* Authorized Provinces Selector */}
      {provinces.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-700 mr-1">Yetkilendirilen İller:</span>
          <button
            type="button"
            onClick={() => setSelectedProvinceIds([])}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
              selectedProvinceIds.length === 0
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            Tüm İller ({provinces.length})
          </button>
          {provinces.map((prov) => {
            const active = selectedProvinceIds.includes(prov.id);
            return (
              <button
                key={prov.id}
                type="button"
                onClick={() => toggleProvinceSelection(prov.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {prov.name}
              </button>
            );
          })}
        </div>
      )}

      {/* National / Regional KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {[
          { label: 'Kapsam Okul', value: summary.totalSchools, tone: 'text-slate-900' },
          { label: 'Değerlendirilen', value: summary.evaluatedCount, tone: 'text-blue-700' },
          { label: 'İl Doğrulanan', value: summary.provincialVerifiedCount, tone: 'text-indigo-700' },
          { label: 'Bölge/Bakanlık Onaylı', value: summary.regionalAuditedCount, tone: 'text-violet-700' },
          {
            label: 'Kurumsal Ort. (400)',
            value: summary.avgCoreTotal ?? '—',
            tone: 'text-slate-900',
          },
          {
            label: 'Güçlük Ort. (Ayrı 60)',
            value: summary.avgDifficultyScore ?? '—',
            tone: 'text-amber-700',
          },
          {
            label: 'Veri Kalitesi Uyarısı',
            value: summary.dataQualityIssues.length,
            tone: summary.dataQualityIssues.length > 0 ? 'text-rose-700' : 'text-emerald-700',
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

      {/* Sub-Tabs */}
      <div className="bg-white rounded-xl border border-slate-200 p-1.5 flex flex-wrap gap-1">
        {SUB_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveSubTab(t.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeSubTab === t.id
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* View 1: Ulusal / Bölgesel Gelişim Görünümü */}
      {activeSubTab === 'overview' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                İllere Göre Toplulaştırılmış Kurumsal Gelişim ve Güçlük Profili
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <th className="py-2.5 px-3 font-semibold">İl</th>
                    <th className="py-2.5 px-3 font-semibold text-right">İlçe / Okul</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Değerl.</th>
                    <th className="py-2.5 px-3 font-semibold text-right">İl / Bakanlık Onay</th>
                    <th className="py-2.5 px-3 font-semibold text-right">A / B / C / D</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Kurumsal (400)</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Güçlük (60)</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Destek / Uyarı</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {summary.provinceRows.map((row) => (
                    <tr key={row.provinceId} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-bold text-slate-900">{row.provinceName}</td>
                      <td className="py-2.5 px-3 text-right">
                        {row.districtCount} / {row.schoolCount}
                      </td>
                      <td className="py-2.5 px-3 text-right">{row.evaluatedCount}</td>
                      <td className="py-2.5 px-3 text-right">
                        {row.provincialVerifiedCount} / {row.regionalAuditedCount}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-600">
                        {row.avgAreaA ?? '—'} · {row.avgAreaB ?? '—'} · {row.avgAreaC ?? '—'} · {row.avgAreaD ?? '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-blue-700">
                        {row.avgCoreTotal ?? '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold text-amber-700">
                        {row.avgDifficultyScore ?? '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {row.supportPriorityCount} /{' '}
                        <span
                          className={
                            row.dataQualityIssueCount > 0 ? 'text-rose-700 font-bold' : 'text-slate-500'
                          }
                        >
                          {row.dataQualityIssueCount}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                Okul Türlerine Göre Ulusal / Bölgesel Dağılım
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <th className="py-2.5 px-3 font-semibold">Okul Türü</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Okul / Değerl.</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Kurumsal (400)</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Güçlük (60)</th>
                    <th className="py-2.5 px-3 font-semibold">Öne Çıkan Ortak İhtiyaç</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {summary.schoolTypeRows.map((row) => (
                    <tr key={row.category} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-bold text-slate-900">{row.category}</td>
                      <td className="py-2.5 px-3 text-right">
                        {row.schoolCount} / {row.evaluatedCount}
                      </td>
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
        </div>
      )}

      {/* View 2: Veri Kalitesi & Standartlaşma Denetimi */}
      {activeSubTab === 'data_quality' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <AlertTriangle size={15} className="text-amber-600" />
              Veri Kalitesi ve Standartlaşma Denetimi ({summary.dataQualityIssues.length} bulgu)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Kanıt incelemesi eksik, beyan-kanıt çelişkisi bulunan, gerekçesiz istisnai puanlı veya sürüm uyumsuzluğu gösteren dosyalar.
            </p>
          </div>
          {summary.dataQualityIssues.length === 0 ? (
            <div className="p-6 text-xs text-emerald-700 font-medium">
              Seçili illerde veri kalitesi veya standartlaşma hatası tespit edilmedi.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {summary.dataQualityIssues.map((issue) => (
                <div
                  key={issue.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs text-slate-500">
                      <span
                        className={`font-bold ${
                          issue.severity === 'kritik' ? 'text-rose-700' : 'text-amber-700'
                        }`}
                      >
                        {issue.severity === 'kritik' ? 'KRİTİK' : 'UYARI'}
                      </span>
                      <span> · {issue.provinceName}</span>
                      <span> · {issue.districtName}</span>
                      <span className="font-bold text-slate-900"> · {issue.schoolName}</span>
                    </div>
                    <p className="text-xs text-slate-700 mt-1">{issue.summary}</p>
                  </div>
                  {issue.schoolId && (
                    <button
                      type="button"
                      onClick={() =>
                        setDossierSchool({
                          id: issue.schoolId,
                          name: issue.schoolName,
                          districtName: issue.districtName,
                          provinceName: issue.provinceName,
                        })
                      }
                      className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-900 hover:text-white text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                    >
                      <FolderKanban size={13} />
                      <span>5 Yıllık Dosya</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* View 3: İl Doğrulama Denetimi */}
      {activeSubTab === 'provincial_audit' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">
              İl Doğrulama ve Bölge / Bakanlık Üst Denetim Kuyruğu (
              {summary.verificationAuditQueue.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              İl Komisyonunca doğrulanan dosyaları Bölge/Bakanlık denetiminden geçirin veya eksiklik halinde düzeltmeye açın.
            </p>
          </div>
          {summary.verificationAuditQueue.length === 0 ? (
            <div className="p-6 text-xs text-slate-500">
              Seçili dönemde denetim kuyruğunda değerlendirme bulunmuyor.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {summary.verificationAuditQueue.map((row) => (
                <div key={row.evaluation.id} className="p-4 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900">{row.schoolName}</div>
                      <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        {row.provinceName} · {row.districtName} ·{' '}
                        <span
                          className={`font-semibold ${
                            OKDS_WORKFLOW_STAGES[row.workflowStage].textClass
                          }`}
                        >
                          {row.workflowStageLabel}
                        </span>{' '}
                        · Sürüm: {row.criteriaVersionLabel} · Kurumsal: {row.coreTotal}/{row.coreMax} ·
                        Güçlük: {row.difficultyTotal}/{row.difficultyMax}
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        Son Gerekçe (Anonim): {row.sanitizedLatestRationale}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setDossierSchool({
                          id: row.schoolId,
                          name: row.schoolName,
                          districtName: row.districtName,
                          provinceName: row.provinceName,
                        })
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      <FolderKanban size={13} />
                      <span>5 Yıllık Dosya</span>
                    </button>
                  </div>

                  {row.workflowStage === 'provincial_verified' && (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={auditRationaleMap[row.evaluation.id] || ''}
                        onChange={(e) =>
                          setAuditRationaleMap((p) => ({
                            ...p,
                            [row.evaluation.id]: e.target.value,
                          }))
                        }
                        placeholder="Bölge / Bakanlık denetim notu veya düzeltme gerekçesi..."
                        className="flex-1 min-w-[240px] px-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-slate-50 focus:bg-white outline-none"
                      />
                      <button
                        type="button"
                        disabled={auditingId === row.evaluation.id}
                        onClick={() => handleAuditAction(row, 'regional_audit')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-violet-700 hover:bg-violet-800 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        <CheckCircle2 size={13} />
                        <span>Bölge / Bakanlık Denetimini Tamamla</span>
                      </button>
                      <button
                        type="button"
                        disabled={auditingId === row.evaluation.id}
                        onClick={() => handleAuditAction(row, 'district_revision_requested')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-300 text-amber-800 hover:bg-amber-50 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        <RotateCcw size={13} />
                        <span>Denetim Düzeltmesi İste</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* View 4: Destek Öncelikleri */}
      {activeSubTab === 'support_priorities' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">
              Ulusal / Bölgesel Destek Öncelikleri ({summary.supportPriorities.length} alan)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Yetkilendirilen illerde en çok okulu etkileyen ortak kriter ve yapısal güçlük alanları.
            </p>
          </div>
          {summary.supportPriorities.length === 0 ? (
            <div className="p-6 text-xs text-slate-500">
              Henüz destek önceliği birikmemiştir.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {summary.supportPriorities.map((need) => (
                <div
                  key={need.criterionCode}
                  className="p-4 flex flex-wrap items-start justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-900">
                      {need.criterionCode} · {need.criterionTitle}
                      <span className="ml-2 font-medium text-indigo-700">
                        ·{' '}
                        {need.escalationTier === 'provincial_escalation'
                          ? 'Bakanlık / İl Önceliği'
                          : 'İlçe Koordinasyonu'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{need.recommendedAction}</p>
                  </div>
                  <div className="text-right text-xs tabular-nums shrink-0">
                    <div className="font-bold text-slate-900">
                      {need.affectedSchoolCount} okul
                    </div>
                    <div className="text-slate-500">Ort. Düzey: {need.avgLevel ?? '—'}/4</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* View 5: Politika & Müdahale Sonuçları */}
      {activeSubTab === 'policy_outcomes' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              Yeni Politika / Müdahale Sonucu Kaydet
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              <input
                type="text"
                value={policyTitle}
                onChange={(e) => setPolicyTitle(e.target.value)}
                placeholder="Politika / Müdahale başlığı..."
                className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-slate-50 focus:bg-white outline-none"
              />
              <input
                type="text"
                value={policyScope}
                onChange={(e) => setPolicyScope(e.target.value)}
                placeholder="İl / Bölge kapsamı..."
                className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-slate-50 focus:bg-white outline-none"
              />
              <input
                type="text"
                value={policyTarget}
                onChange={(e) => setPolicyTarget(e.target.value)}
                placeholder="Hedef ihtiyaç alanı (Örn. E1-E4, B4, D2)"
                className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-slate-50 focus:bg-white outline-none"
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <textarea
                rows={2}
                value={policyIntervention}
                onChange={(e) => setPolicyIntervention(e.target.value)}
                placeholder="Uygulanan politika / kaynak müdahalesi..."
                className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-slate-50 focus:bg-white outline-none"
              />
              <textarea
                rows={2}
                value={policyResult}
                onChange={(e) => setPolicyResult(e.target.value)}
                placeholder="Ölçülen sonuç ve illere yansıması..."
                className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-slate-50 focus:bg-white outline-none"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleAddPolicyOutcome}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
              >
                <Plus size={14} />
                <span>Politika Sonucunu Kaydet</span>
              </button>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                İzlenen Politika ve Müdahale Sonuçları ({governanceDoc.policyOutcomes.length})
              </h3>
            </div>
            {governanceDoc.policyOutcomes.length === 0 ? (
              <div className="p-6 text-xs text-slate-500">
                Henüz kaydedilmiş politika ve müdahale sonucu bulunmuyor.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {governanceDoc.policyOutcomes.map((pol) => (
                  <div key={pol.id} className="p-4 flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="text-xs text-slate-500">
                        <span className="font-bold text-slate-900">{pol.policyTitle}</span>
                        <span> · {pol.provinceScope}</span>
                        <span> · {pol.targetNeedArea}</span>
                        <span> · {pol.academicYear}</span>
                      </div>
                      <p className="text-xs text-slate-700">{pol.interventionSummary}</p>
                      <p className="text-xs text-emerald-700 font-medium">
                        Sonuç: {pol.observedResult}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCyclePolicyStatus(pol.id)}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        {pol.status === 'dogrulandi'
                          ? 'Doğrulandı'
                          : pol.status === 'uygulamada'
                          ? 'Uygulamada'
                          : 'Planlandı'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePolicy(pol.id)}
                        aria-label="Sil"
                        className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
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

      {/* 5-Year Institutional Memory Dossier Modal (KVKK Sanitized) */}
      <FiveYearSchoolDossierModal
        school={dossierSchool}
        authorityIds={allAuthorityIds}
        currentAcademicYear={selectedYear}
        actorRoleLabel="Bölge Koordinatörü / Bakanlık"
        canEdit={true}
        sanitizeText={true}
        onClose={() => setDossierSchool(null)}
        onToast={onToast}
      />
    </div>
  );
};
