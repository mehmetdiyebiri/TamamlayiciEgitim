import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Compass,
  Edit3,
  FileSpreadsheet,
  History,
  Plus,
  Save,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  ANNUAL_REPORT_10_SECTIONS,
  AnnualReportSectionId,
  AnnualSchoolReportDoc,
} from '../../../types/okulGelisim';
import {
  MULTI_YEAR_7_INDICATORS,
  MultiYearAnalysisSummary,
  MultiYearIndicatorKey,
  STRATEGIC_STATUS_META,
  StrategicActionPlanItem,
  StrategicActionStatus,
  StrategicMonitoringLog,
} from '../../../types/okulGelisimPhase2';
import { generateDraftStrategicPlansFromReport } from '../../../utils/okulGelisimPhase2Service';
import { ModalBackdrop } from '../../ui/Modals';

export interface StrategyDraftPreset {
  title?: string;
  indicatorKey?: MultiYearIndicatorKey;
  relatedSectionId?: AnnualReportSectionId;
  sorunNedir?: string;
  neZamandirDevamEdiyor?: string;
  hangiGruplariEtkiliyor?: string;
  olasiNedenler?: string;
  dahaOnceNeYapildi?: string;
  uygulanabilirCozum?: string;
  basariGostergesi?: string;
  sorumlu?: string;
  takvim?: string;
  source?: 'manual' | 'from_report' | 'from_assistant';
}

interface StrategicPlanningTabProps {
  academicYear: string;
  schoolName: string;
  items: StrategicActionPlanItem[];
  annualReport: AnnualSchoolReportDoc;
  multiYearAnalysis: MultiYearAnalysisSummary;
  actorName: string;
  isAdmin: boolean;
  isPastYearArchive: boolean;
  isSaving: boolean;
  onSaveItems: (nextItems: StrategicActionPlanItem[]) => Promise<void>;
  onDownloadExcel: () => void;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  pendingPreset?: StrategyDraftPreset | null;
  onConsumedPreset?: () => void;
}

const STATUS_OPTIONS: StrategicActionStatus[] = [
  'planned',
  'in_progress',
  'monitoring',
  'completed',
  'revised',
];

const SOURCE_LABELS: Record<StrategicActionPlanItem['source'], string> = {
  manual: 'Manuel Plan',
  from_report: 'Yıllık Rapordan',
  from_assistant: 'ARİF Asistandan',
};

const createEmptyForm = (academicYear: string, preset?: StrategyDraftPreset | null) => ({
  id: '',
  title: preset?.title || '',
  indicatorKey: preset?.indicatorKey || ('akademikGelisim' as MultiYearIndicatorKey),
  relatedSectionId: preset?.relatedSectionId || ('sec_2_akademik' as AnnualReportSectionId),
  linkedGoalId: '',
  sorunNedir: preset?.sorunNedir || '',
  neZamandirDevamEdiyor: preset?.neZamandirDevamEdiyor || `${academicYear} eğitim-öğretim yılı`,
  hangiGruplariEtkiliyor: preset?.hangiGruplariEtkiliyor || '',
  olasiNedenler: preset?.olasiNedenler || '',
  dahaOnceNeYapildi: preset?.dahaOnceNeYapildi || '',
  uygulanabilirCozum: preset?.uygulanabilirCozum || '',
  basariGostergesi: preset?.basariGostergesi || '',
  sorumlu: preset?.sorumlu || '',
  takvim: preset?.takvim || `${academicYear} (Eylül – Haziran)`,
  status: 'planned' as StrategicActionStatus,
  progressInput: '',
  source: preset?.source || ('manual' as StrategicActionPlanItem['source']),
});

export const StrategicPlanningTab: React.FC<StrategicPlanningTabProps> = ({
  academicYear,
  items,
  annualReport,
  multiYearAnalysis,
  actorName,
  isAdmin,
  isPastYearArchive,
  isSaving,
  onSaveItems,
  onDownloadExcel,
  onToast,
  pendingPreset,
  onConsumedPreset,
}) => {
  const [search, setSearch] = useState('');
  const [indicatorFilter, setIndicatorFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  // Create / Edit modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<StrategicActionPlanItem | null>(null);
  const [form, setForm] = useState(() => createEmptyForm(academicYear));

  // Monitoring log modal
  const [logModalItem, setLogModalItem] = useState<StrategicActionPlanItem | null>(null);
  const [logDate, setLogDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [logProgress, setLogProgress] = useState('');
  const [logStatus, setLogStatus] = useState<StrategicActionStatus>('monitoring');
  const [logNote, setLogNote] = useState('');

  const canEdit = isAdmin && !isPastYearArchive;

  // Consume cross-tab preset (from MultiYearDashboard, ZumreNeeds, or ARİF Assistant)
  useEffect(() => {
    if (!pendingPreset || !canEdit) return;
    setEditingItem(null);
    setForm(createEmptyForm(academicYear, pendingPreset));
    setFormOpen(true);
    onConsumedPreset?.();
  }, [pendingPreset, canEdit, academicYear, onConsumedPreset]);

  const kpis = useMemo(() => {
    const total = items.length;
    const active = items.filter((i) => i.status === 'in_progress' || i.status === 'monitoring').length;
    const completed = items.filter((i) => i.status === 'completed').length;
    const measuredProgress = items.filter(
      (i) => typeof i.progressPercent === 'number' && Number.isFinite(i.progressPercent)
    );
    const avgProgress =
      measuredProgress.length > 0
        ? Math.round(
            measuredProgress.reduce((sum, i) => sum + (i.progressPercent || 0), 0) /
              measuredProgress.length
          )
        : null;
    return { total, active, completed, avgProgress };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr-TR');
    return items.filter((item) => {
      if (indicatorFilter !== 'all' && item.indicatorKey !== indicatorFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      const hay = [
        item.title,
        item.sorunNedir,
        item.olasiNedenler,
        item.uygulanabilirCozum,
        item.basariGostergesi,
        item.sorumlu,
        item.takvim,
      ]
        .join(' ')
        .toLocaleLowerCase('tr-TR');
      return hay.includes(q);
    });
  }, [items, search, indicatorFilter, statusFilter]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const openCreateModal = () => {
    setEditingItem(null);
    setForm(createEmptyForm(academicYear));
    setFormOpen(true);
  };

  const openEditModal = (item: StrategicActionPlanItem) => {
    setEditingItem(item);
    setForm({
      id: item.id,
      title: item.title,
      indicatorKey: item.indicatorKey,
      relatedSectionId: item.relatedSectionId,
      linkedGoalId: item.linkedGoalId || '',
      sorunNedir: item.sorunNedir,
      neZamandirDevamEdiyor: item.neZamandirDevamEdiyor,
      hangiGruplariEtkiliyor: item.hangiGruplariEtkiliyor,
      olasiNedenler: item.olasiNedenler,
      dahaOnceNeYapildi: item.dahaOnceNeYapildi,
      uygulanabilirCozum: item.uygulanabilirCozum,
      basariGostergesi: item.basariGostergesi,
      sorumlu: item.sorumlu,
      takvim: item.takvim,
      status: item.status,
      progressInput: item.progressPercent !== null ? String(item.progressPercent) : '',
      source: item.source,
    });
    setFormOpen(true);
  };

  const handleSaveForm = async () => {
    if (!form.title.trim() || !form.sorunNedir.trim()) {
      onToast('Eylem planı başlığı ve "Sorun nedir?" alanı zorunludur.', 'error');
      return;
    }
    const now = new Date().toISOString();
    const trimmedProgress = form.progressInput.trim();
    const parsedProgress =
      trimmedProgress === '' ? null : Math.max(0, Math.min(100, Math.round(Number(trimmedProgress))));
    const validProgress =
      parsedProgress !== null && Number.isFinite(parsedProgress) ? parsedProgress : null;

    if (editingItem) {
      const next = items.map((it) =>
        it.id === editingItem.id
          ? {
              ...it,
              title: form.title.trim(),
              indicatorKey: form.indicatorKey,
              relatedSectionId: form.relatedSectionId,
              ...(form.linkedGoalId ? { linkedGoalId: form.linkedGoalId } : { linkedGoalId: undefined }),
              sorunNedir: form.sorunNedir.trim(),
              neZamandirDevamEdiyor: form.neZamandirDevamEdiyor.trim(),
              hangiGruplariEtkiliyor: form.hangiGruplariEtkiliyor.trim(),
              olasiNedenler: form.olasiNedenler.trim(),
              dahaOnceNeYapildi: form.dahaOnceNeYapildi.trim(),
              uygulanabilirCozum: form.uygulanabilirCozum.trim(),
              basariGostergesi: form.basariGostergesi.trim(),
              sorumlu: form.sorumlu.trim(),
              takvim: form.takvim.trim(),
              status: form.status,
              progressPercent: validProgress,
              updatedAt: now,
              updatedBy: actorName,
            }
          : it
      );
      await onSaveItems(next);
    } else {
      const created: StrategicActionPlanItem = {
        id: `sp_${Date.now()}`,
        title: form.title.trim(),
        indicatorKey: form.indicatorKey,
        relatedSectionId: form.relatedSectionId,
        ...(form.linkedGoalId ? { linkedGoalId: form.linkedGoalId } : {}),
        sorunNedir: form.sorunNedir.trim(),
        neZamandirDevamEdiyor: form.neZamandirDevamEdiyor.trim(),
        hangiGruplariEtkiliyor: form.hangiGruplariEtkiliyor.trim(),
        olasiNedenler: form.olasiNedenler.trim(),
        dahaOnceNeYapildi: form.dahaOnceNeYapildi.trim(),
        uygulanabilirCozum: form.uygulanabilirCozum.trim(),
        basariGostergesi: form.basariGostergesi.trim(),
        sorumlu: form.sorumlu.trim(),
        takvim: form.takvim.trim(),
        status: form.status,
        progressPercent: validProgress,
        monitoringLogs: [],
        source: form.source,
        createdAt: now,
        updatedAt: now,
        updatedBy: actorName,
      };
      await onSaveItems([created, ...items]);
      setExpandedIds((prev) => ({ ...prev, [created.id]: true }));
    }
    setFormOpen(false);
  };

  const handleDeleteItem = async (id: string) => {
    const next = items.filter((it) => it.id !== id);
    await onSaveItems(next);
  };

  const handleAutoGenerateFromReport = async () => {
    if (!canEdit) return;
    const drafts = generateDraftStrategicPlansFromReport({
      annualReport,
      multiYearAnalysis,
      existingItems: items,
    });
    if (drafts.length === 0) {
      onToast(
        'Yıllık Okul Raporunda henüz eylem planına dönüştürülmemiş yeni bir sorun kaydı bulunamadı.',
        'info'
      );
      return;
    }
    await onSaveItems([...drafts, ...items]);
    onToast(
      `Yıllık Okul Raporu ve çok yıllık verilerden ${drafts.length} yapılandırılmış stratejik eylem taslağı oluşturuldu.`,
      'success'
    );
  };

  const openLogModal = (item: StrategicActionPlanItem) => {
    setLogModalItem(item);
    setLogDate(new Date().toISOString().slice(0, 10));
    setLogProgress(item.progressPercent !== null ? String(item.progressPercent) : '');
    setLogStatus(item.status === 'planned' ? 'in_progress' : item.status);
    setLogNote('');
  };

  const handleSaveMonitoringLog = async () => {
    if (!logModalItem || !logNote.trim()) {
      onToast('İzleme ve değerlendirme notu boş bırakılamaz.', 'error');
      return;
    }
    const parsedPct =
      logProgress.trim() === ''
        ? logModalItem.progressPercent
        : Math.max(0, Math.min(100, Math.round(Number(logProgress))));
    const validPct = parsedPct !== null && Number.isFinite(parsedPct) ? parsedPct : null;

    const newLog: StrategicMonitoringLog = {
      id: `ml_${Date.now()}`,
      date: logDate || new Date().toISOString().slice(0, 10),
      note: logNote.trim(),
      progressPercent: validPct,
      author: actorName,
    };

    const next = items.map((it) =>
      it.id === logModalItem.id
        ? {
            ...it,
            status: logStatus,
            progressPercent: validPct,
            monitoringLogs: [...(it.monitoringLogs || []), newLog],
            updatedAt: new Date().toISOString(),
            updatedBy: actorName,
          }
        : it
    );
    await onSaveItems(next);
    setExpandedIds((prev) => ({ ...prev, [logModalItem.id]: true }));
    setLogModalItem(null);
  };

  return (
    <div className="space-y-6">
      {/* Header & KPI Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Stratejik Planlama, Eylem Planları ve İzleme / Değerlendirme ({academicYear})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Yıllık okul raporu, sınav ve gelişim verilerini 9 maddelik kanıta dayalı stratejik eylem
              planlarına dönüştürün ve yıl boyu izleme kayıtlarıyla takip edin.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canEdit && (
              <button
                type="button"
                onClick={handleAutoGenerateFromReport}
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-blue-200 bg-blue-50 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50 cursor-pointer"
              >
                <Sparkles size={14} /> Rapor &amp; Verilerden Taslak Oluştur
              </button>
            )}
            <button
              type="button"
              onClick={onDownloadExcel}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <FileSpreadsheet size={14} /> Excel İndir
            </button>
            {canEdit && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
              >
                <Plus size={14} /> Yeni Stratejik Eylem Planı
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-100">
          <div className="rounded-lg border border-slate-200 bg-slate-50/50 px-3.5 py-2.5">
            <div className="text-[11px] text-slate-500 font-medium">Toplam Eylem Planı</div>
            <div className="text-lg font-bold text-slate-900 tabular-nums">{kpis.total}</div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/50 px-3.5 py-2.5">
            <div className="text-[11px] text-slate-500 font-medium">Uygulama / İzlemede</div>
            <div className="text-lg font-bold text-blue-700 tabular-nums">{kpis.active}</div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/50 px-3.5 py-2.5">
            <div className="text-[11px] text-slate-500 font-medium">Tamamlanan</div>
            <div className="text-lg font-bold text-emerald-700 tabular-nums">{kpis.completed}</div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/50 px-3.5 py-2.5">
            <div className="text-[11px] text-slate-500 font-medium">Ortalama Gerçekleşme</div>
            <div className="text-lg font-bold text-slate-900 tabular-nums">
              {kpis.avgProgress !== null ? `%${kpis.avgProgress}` : 'Ölçülmedi'}
            </div>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-2 pt-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search
              size={14}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Sorun, çözüm, sorumlu veya başarı göstergesinde ara..."
              className="w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs outline-none focus:border-blue-500"
            />
          </div>
          <select
            value={indicatorFilter}
            onChange={(e) => setIndicatorFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="all">Tüm 7 Gösterge</option>
            {MULTI_YEAR_7_INDICATORS.map((ind) => (
              <option key={ind.key} value={ind.key}>
                {ind.order}. {ind.shortLabel}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="all">Tüm Durumlar</option>
            {STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {STRATEGIC_STATUS_META[st].label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Action Plans List */}
      {filteredItems.length === 0 ? (
        <div className="bg-white rounded-xl border border-dashed border-slate-300 p-10 text-center space-y-2">
          <Compass size={28} className="mx-auto text-slate-400" />
          <div className="text-sm font-bold text-slate-700">
            {items.length === 0
              ? 'Henüz stratejik eylem planı eklenmemiş'
              : 'Seçili filtrelere uygun eylem planı bulunamadı'}
          </div>
          <p className="text-xs text-slate-500 max-w-lg mx-auto">
            Yıllık Okul Raporu bulgularından otomatik taslak oluşturabilir, ARİF Gelişim Asistanı
            10 soruluk karar çıktısını tek tıkla aktarabilir veya yeni bir stratejik eylem planı
            tanımlayabilirsiniz.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredItems.map((item) => {
            const isExpanded = expandedIds[item.id] ?? true;
            const indDef = MULTI_YEAR_7_INDICATORS.find((i) => i.key === item.indicatorKey);
            const secDef = ANNUAL_REPORT_10_SECTIONS.find((s) => s.id === item.relatedSectionId);
            const statusMeta = STRATEGIC_STATUS_META[item.status] || STRATEGIC_STATUS_META.planned;

            return (
              <div
                key={item.id}
                className="bg-white rounded-xl border border-slate-200 overflow-hidden"
              >
                {/* Plan Header */}
                <div className="px-5 py-4 bg-slate-50/60 border-b border-slate-200 flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 flex-1 min-w-[240px]">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                      <span
                        className="inline-block w-2 h-2 rounded-full"
                        style={{ backgroundColor: indDef?.colorHex || '#2563eb' }}
                      />
                      <span className="text-slate-600">{indDef?.label || 'Kurumsal Gelişim'}</span>
                      <span className="text-slate-300">·</span>
                      <span className="text-slate-500">
                        {secDef ? `${secDef.number}. ${secDef.shortTitle}` : 'Genel'}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span className="text-slate-500">{SOURCE_LABELS[item.source]}</span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="text-right">
                      <div className={`text-xs font-bold ${statusMeta.colorClass}`}>
                        {statusMeta.label}
                      </div>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        İlerleme:{' '}
                        <strong className="text-slate-800">
                          {item.progressPercent !== null ? `%${item.progressPercent}` : 'Ölçülmedi'}
                        </strong>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      {canEdit && (
                        <>
                          <button
                            type="button"
                            onClick={() => openLogModal(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-indigo-700 hover:bg-indigo-50 cursor-pointer"
                            title="İzleme ve değerlendirme kaydı ekle"
                          >
                            <History size={13} /> İzleme Ekle
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
                            title="Düzenle"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(item.id)}
                            className="p-1.5 rounded-lg border border-slate-200 bg-white text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Sil"
                          >
                            <Trash2 size={14} />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => toggleExpand(item.id)}
                        className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
                        title={isExpanded ? 'Daralt' : 'Genişlet'}
                      >
                        {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Progress Bar */}
                {item.progressPercent !== null && (
                  <div className="h-1.5 bg-slate-100 w-full">
                    <div
                      className="h-full bg-blue-600 transition-all"
                      style={{ width: `${item.progressPercent}%` }}
                    />
                  </div>
                )}

                {/* 9 Structured Fields Grid */}
                {isExpanded && (
                  <div className="p-5 space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                      <div className="rounded-lg border border-slate-200/80 bg-slate-50/40 p-3 space-y-1">
                        <div className="text-[11px] font-bold text-slate-800">1. Sorun Nedir?</div>
                        <p className="text-slate-700 whitespace-pre-wrap">
                          {item.sorunNedir || '—'}
                        </p>
                      </div>
                      <div className="rounded-lg border border-slate-200/80 bg-slate-50/40 p-3 space-y-1">
                        <div className="text-[11px] font-bold text-slate-800">
                          2. Ne Zamandır Devam Ediyor?
                        </div>
                        <p className="text-slate-700 whitespace-pre-wrap">
                          {item.neZamandirDevamEdiyor || '—'}
                        </p>
                      </div>
                      <div className="rounded-lg border border-slate-200/80 bg-slate-50/40 p-3 space-y-1">
                        <div className="text-[11px] font-bold text-slate-800">
                          3. Hangi Grupları Etkiliyor?
                        </div>
                        <p className="text-slate-700 whitespace-pre-wrap">
                          {item.hangiGruplariEtkiliyor || '—'}
                        </p>
                      </div>

                      <div className="rounded-lg border border-slate-200/80 bg-slate-50/40 p-3 space-y-1">
                        <div className="text-[11px] font-bold text-slate-800">4. Olası Nedenler</div>
                        <p className="text-slate-700 whitespace-pre-wrap">
                          {item.olasiNedenler || '—'}
                        </p>
                      </div>
                      <div className="rounded-lg border border-slate-200/80 bg-slate-50/40 p-3 space-y-1">
                        <div className="text-[11px] font-bold text-slate-800">
                          5. Daha Önce Ne Yapıldı?
                        </div>
                        <p className="text-slate-700 whitespace-pre-wrap">
                          {item.dahaOnceNeYapildi || '—'}
                        </p>
                      </div>
                      <div className="rounded-lg border border-blue-200/80 bg-blue-50/30 p-3 space-y-1">
                        <div className="text-[11px] font-bold text-blue-900">
                          6. Uygulanabilir Çözüm
                        </div>
                        <p className="text-slate-800 whitespace-pre-wrap">
                          {item.uygulanabilirCozum || '—'}
                        </p>
                      </div>

                      <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/30 p-3 space-y-1">
                        <div className="text-[11px] font-bold text-emerald-900">
                          7. Başarı Göstergesi
                        </div>
                        <p className="text-slate-800 whitespace-pre-wrap">
                          {item.basariGostergesi || '—'}
                        </p>
                      </div>
                      <div className="rounded-lg border border-slate-200/80 bg-slate-50/40 p-3 space-y-1">
                        <div className="text-[11px] font-bold text-slate-800">8. Sorumlu</div>
                        <p className="text-slate-700 whitespace-pre-wrap">{item.sorumlu || '—'}</p>
                      </div>
                      <div className="rounded-lg border border-slate-200/80 bg-slate-50/40 p-3 space-y-1">
                        <div className="text-[11px] font-bold text-slate-800">9. Takvim</div>
                        <p className="text-slate-700 whitespace-pre-wrap">{item.takvim || '—'}</p>
                      </div>
                    </div>

                    {/* Monitoring & Evaluation Logs */}
                    <div className="pt-3 border-t border-slate-100 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                          <ClipboardList size={14} className="text-indigo-600" />
                          İzleme ve Değerlendirme Günlüğü ({item.monitoringLogs?.length || 0})
                        </div>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => openLogModal(item)}
                            className="text-xs font-semibold text-indigo-700 hover:underline cursor-pointer"
                          >
                            + Yeni İzleme Notu
                          </button>
                        )}
                      </div>
                      {!item.monitoringLogs || item.monitoringLogs.length === 0 ? (
                        <p className="text-xs text-slate-400">
                          Henüz dönemsel izleme / ara değerlendirme kaydı girilmemiş.
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          {[...item.monitoringLogs].reverse().map((log) => (
                            <div
                              key={log.id}
                              className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-slate-200/70 bg-slate-50/40 px-3 py-2 text-xs"
                            >
                              <div className="space-y-0.5 flex-1">
                                <div className="text-slate-800">{log.note}</div>
                                <div className="text-[11px] text-slate-500">
                                  {log.author} · {log.date}
                                </div>
                              </div>
                              {log.progressPercent !== null && (
                                <span className="text-xs font-bold text-blue-700 tabular-nums">
                                  %{log.progressPercent}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Strategic Action Plan Modal */}
      {formOpen && (
        <ModalBackdrop onClose={() => setFormOpen(false)}>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {editingItem ? 'Stratejik Eylem Planını Düzenle' : 'Yeni Stratejik Eylem Planı'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                9 standart soruyu doldurarak ölçülebilir ve takip edilebilir bir eylem planı oluşturun.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>

          <div className="p-6 overflow-y-auto max-h-[75vh] space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Stratejik Hedef / Eylem Planı Başlığı *
                </label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="Örn: 8. Sınıf Okuduğunu Anlama ve Paragraf Performansını Artırma Eylemi"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  İlgili Ana Gösterge (7 Gösterge)
                </label>
                <select
                  value={form.indicatorKey}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, indicatorKey: e.target.value as MultiYearIndicatorKey }))
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs bg-white outline-none focus:border-blue-500"
                >
                  {MULTI_YEAR_7_INDICATORS.map((ind) => (
                    <option key={ind.key} value={ind.key}>
                      {ind.order}. {ind.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  İlgili Yıllık Rapor Başlığı
                </label>
                <select
                  value={form.relatedSectionId}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      relatedSectionId: e.target.value as AnnualReportSectionId,
                    }))
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs bg-white outline-none focus:border-blue-500"
                >
                  {ANNUAL_REPORT_10_SECTIONS.map((sec) => (
                    <option key={sec.id} value={sec.id}>
                      {sec.number}. {sec.title}
                    </option>
                  ))}
                </select>
              </div>

              {annualReport.localGoals.length > 0 && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Bağlı Yerel Gelişim Hedefi (Opsiyonel)
                  </label>
                  <select
                    value={form.linkedGoalId}
                    onChange={(e) => setForm((f) => ({ ...f, linkedGoalId: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs bg-white outline-none focus:border-blue-500"
                  >
                    <option value="">Seçilmedi</option>
                    {annualReport.localGoals.map((g, i) => (
                      <option key={g.id} value={g.id}>
                        {i + 1}. {g.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Durum</label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, status: e.target.value as StrategicActionStatus }))
                    }
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs bg-white outline-none focus:border-blue-500"
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {STRATEGIC_STATUS_META[st].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    İlerleme % (Boş = Ölçülmedi)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={form.progressInput}
                    onChange={(e) => setForm((f) => ({ ...f, progressInput: e.target.value }))}
                    placeholder="Ölçülmedi"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-500 tabular-nums"
                  />
                </div>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  1. Sorun Nedir? *
                </label>
                <textarea
                  rows={2}
                  value={form.sorunNedir}
                  onChange={(e) => setForm((f) => ({ ...f, sorunNedir: e.target.value }))}
                  placeholder="Gözlemlenen ve veriye dayalı sorun tanımı..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  2. Ne Zamandır Devam Ediyor?
                </label>
                <input
                  type="text"
                  value={form.neZamandirDevamEdiyor}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, neZamandirDevamEdiyor: e.target.value }))
                  }
                  placeholder="Örn: Son 2 eğitim-öğretim yılıdır (2024-2025, 2025-2026)"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  3. Hangi Grupları Etkiliyor?
                </label>
                <input
                  type="text"
                  value={form.hangiGruplariEtkiliyor}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, hangiGruplariEtkiliyor: e.target.value }))
                  }
                  placeholder="Örn: 7. ve 8. sınıf şubeleri, Türkçe zümresi"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  4. Olası Nedenler
                </label>
                <textarea
                  rows={2}
                  value={form.olasiNedenler}
                  onChange={(e) => setForm((f) => ({ ...f, olasiNedenler: e.target.value }))}
                  placeholder="Kök neden analizi..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  5. Daha Önce Ne Yapıldı?
                </label>
                <textarea
                  rows={2}
                  value={form.dahaOnceNeYapildi}
                  onChange={(e) => setForm((f) => ({ ...f, dahaOnceNeYapildi: e.target.value }))}
                  placeholder="Önceki yıllarda denenen uygulamalar ve sonuçları..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-500"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  6. Uygulanabilir Çözüm
                </label>
                <textarea
                  rows={3}
                  value={form.uygulanabilirCozum}
                  onChange={(e) => setForm((f) => ({ ...f, uygulanabilirCozum: e.target.value }))}
                  placeholder="Somut, okulun mevcut kaynaklarıyla uygulanabilir çözüm adımları..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-500"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  7. Başarı Göstergesi
                </label>
                <input
                  type="text"
                  value={form.basariGostergesi}
                  onChange={(e) => setForm((f) => ({ ...f, basariGostergesi: e.target.value }))}
                  placeholder="Örn: Dönem sonu ortak deneme net ortalamasında +2,5 net artış"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">8. Sorumlu</label>
                <input
                  type="text"
                  value={form.sorumlu}
                  onChange={(e) => setForm((f) => ({ ...f, sorumlu: e.target.value }))}
                  placeholder="Örn: Müdür Yardımcısı + Türkçe Zümre Başkanı"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">9. Takvim</label>
                <input
                  type="text"
                  value={form.takvim}
                  onChange={(e) => setForm((f) => ({ ...f, takvim: e.target.value }))}
                  placeholder="Örn: Ekim – Mayıs (Aylık ara değerlendirme)"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-500"
                />
              </div>
            </div>
          </div>

          <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Vazgeç
            </button>
            <button
              type="button"
              onClick={handleSaveForm}
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
            >
              <Save size={14} /> {isSaving ? 'Kaydediliyor...' : 'Kaydet'}
            </button>
          </div>
          </div>
        </ModalBackdrop>
      )}

      {/* Monitoring / Evaluation Log Modal */}
      {logModalItem && (
        <ModalBackdrop onClose={() => setLogModalItem(null)}>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                İzleme ve Değerlendirme Kaydı Ekle
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{logModalItem.title}</p>
            </div>
            <button
              type="button"
              onClick={() => setLogModalItem(null)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>

          <div className="p-6 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Tarih</label>
                <input
                  type="date"
                  value={logDate}
                  onChange={(e) => setLogDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Güncel İlerleme %
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={logProgress}
                  onChange={(e) => setLogProgress(e.target.value)}
                  placeholder="Boş = Ölçülmedi"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-500 tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Güncel Durum</label>
              <select
                value={logStatus}
                onChange={(e) => setLogStatus(e.target.value as StrategicActionStatus)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs bg-white outline-none focus:border-blue-500"
              >
                {STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {STRATEGIC_STATUS_META[st].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Ara Değerlendirme / Uygulama Notu *
              </label>
              <textarea
                rows={4}
                value={logNote}
                onChange={(e) => setLogNote(e.target.value)}
                placeholder="Yapılan ara ölçüm, gözlenen gelişim, karşılaşılan engel veya revizyon kararı..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setLogModalItem(null)}
              className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              İptal
            </button>
            <button
              type="button"
              onClick={handleSaveMonitoringLog}
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 size={14} /> Kaydı Ekle
            </button>
          </div>
          </div>
        </ModalBackdrop>
      )}
    </div>
  );
};
