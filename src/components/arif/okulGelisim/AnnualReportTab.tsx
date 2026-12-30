import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Download,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  FileUp,
  History,
  Info,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  ShieldCheck,
  Target,
  Trash2,
  Unlock,
} from 'lucide-react';
import {
  ANNUAL_REPORT_10_SECTIONS,
  ANNUAL_REPORT_8_FIELDS,
  ANNUAL_REPORT_STATUS_META,
  AnnualReportFieldKey,
  AnnualReportSectionId,
  AnnualSchoolReportDoc,
  DATA_STATUS_META,
  DataAvailabilityStatus,
  LocalDevelopmentGoal,
  LocalGoalStatus,
  MAX_LOCAL_DEVELOPMENT_GOALS,
  RECOMMENDED_MIN_LOCAL_GOALS,
  SCHOOL_TYPE_PRESET_FIELDS,
  SchoolSpecificField,
  TeacherAnnualReport,
} from '../../../types/okulGelisim';
import {
  buildSection3SummaryFromTeacherReports,
  computeAnnualReportCompletion,
  isBareZeroPlaceholder,
  resolveSchoolTypePresetFields,
} from '../../../utils/okulGelisimService';
import { ExternalReportImportModal } from './ExternalReportImportModal';

type EditorViewId = AnnualReportSectionId | 'school_specific' | 'local_goals';

interface AnnualReportTabProps {
  report: AnnualSchoolReportDoc;
  isDirty: boolean;
  isSaving: boolean;
  isExportingPdf: boolean;
  isFetchingPrevYear: boolean;
  isPastYearArchive: boolean;
  isAdmin: boolean;
  previousAcademicYear: string | null;
  schoolLiveStats: {
    classCount: number;
    studentCount: number;
    teacherCount: number;
    clubCount: number;
  };
  teacherReports: TeacherAnnualReport[];
  onChangeReport: (updater: (prev: AnnualSchoolReportDoc) => AnnualSchoolReportDoc) => void;
  onSaveDraft: () => void;
  onSubmitForApproval: () => void;
  onApproveReport: () => void;
  onRequestRevision: () => void;
  onOpenNewRevision: () => void;
  onFetchPreviousYear: () => void;
  onOpenGuide: () => void;
  onRunValidationAudit: () => void;
  onOpenVersionHistory: () => void;
  onDownloadWord: (blankTemplate: boolean) => void;
  onDownloadExcel: (blankTemplate: boolean) => void;
  onDownloadPdf: () => void;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  activeSectionJump?: AnnualReportSectionId | null;
  onConsumedSectionJump?: () => void;
}

const DATA_STATUS_OPTIONS: DataAvailabilityStatus[] = [
  'measured',
  'not_measured',
  'not_applicable',
  'pending_data',
];

const LOCAL_GOAL_STATUS_LABELS: Record<LocalGoalStatus, string> = {
  planned: 'Planlandı',
  in_progress: 'Devam Ediyor',
  partially_achieved: 'Kısmen Gerçekleşti',
  achieved: 'Gerçekleşti',
};

export const AnnualReportTab: React.FC<AnnualReportTabProps> = ({
  report,
  isDirty,
  isSaving,
  isExportingPdf,
  isFetchingPrevYear,
  isPastYearArchive,
  isAdmin,
  previousAcademicYear,
  schoolLiveStats,
  teacherReports,
  onChangeReport,
  onSaveDraft,
  onSubmitForApproval,
  onApproveReport,
  onRequestRevision,
  onOpenNewRevision,
  onFetchPreviousYear,
  onOpenGuide,
  onRunValidationAudit,
  onOpenVersionHistory,
  onDownloadWord,
  onDownloadExcel,
  onDownloadPdf,
  onToast,
  activeSectionJump,
  onConsumedSectionJump,
}) => {
  const [selectedView, setSelectedView] = useState<EditorViewId>('sec_1_genel_durum');
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);
  const [externalImportOpen, setExternalImportOpen] = useState(false);

  React.useEffect(() => {
    if (activeSectionJump) {
      setSelectedView(activeSectionJump);
      onConsumedSectionJump?.();
    }
  }, [activeSectionJump, onConsumedSectionJump]);

  const isLocked = isPastYearArchive || report.status === 'approved' || Boolean(report.lockedForArchive);
  const canEdit = !isLocked;

  const completion = useMemo(() => computeAnnualReportCompletion(report), [report]);
  const statusMeta = ANNUAL_REPORT_STATUS_META[report.status] || ANNUAL_REPORT_STATUS_META.draft;

  const activeSectionDef = useMemo(
    () => ANNUAL_REPORT_10_SECTIONS.find((s) => s.id === selectedView) || null,
    [selectedView]
  );

  const submittedTeacherReportCount = useMemo(
    () => teacherReports.filter((r) => r.status === 'submitted' || r.status === 'approved').length,
    [teacherReports]
  );

  const updateSectionField = (
    sectionId: AnnualReportSectionId,
    fieldKey: AnnualReportFieldKey,
    patch: { value?: string; status?: DataAvailabilityStatus }
  ) => {
    if (!canEdit) return;
    onChangeReport((prev) => {
      const currentSec = prev.sections[sectionId];
      const currentField = currentSec.fields[fieldKey];
      const nextValue = patch.value !== undefined ? patch.value : currentField.value;
      let nextStatus = patch.status !== undefined ? patch.status : currentField.status;
      // When typing real content while status is pending_data, promote automatically to measured
      if (
        patch.value !== undefined &&
        patch.status === undefined &&
        currentField.status === 'pending_data' &&
        nextValue.trim().length > 0 &&
        !isBareZeroPlaceholder(nextValue)
      ) {
        nextStatus = 'measured';
      }
      return {
        ...prev,
        sections: {
          ...prev.sections,
          [sectionId]: {
            ...currentSec,
            fields: {
              ...currentSec.fields,
              [fieldKey]: {
                ...currentField,
                value: nextValue,
                status: nextStatus,
              },
            },
          },
        },
      };
    });
  };

  const handleApplyLiveSchoolStats = () => {
    if (!canEdit) return;
    const summaryText = `Aktif şube sayısı: ${schoolLiveStats.classCount}, kayıtlı öğrenci sayısı: ${schoolLiveStats.studentCount}, görevli öğretmen sayısı: ${schoolLiveStats.teacherCount}, aktif sosyal kulüp/grup sayısı: ${schoolLiveStats.clubCount}.`;
    updateSectionField('sec_1_genel_durum', 'mevcutDurum', {
      status: 'measured',
      value: report.sections.sec_1_genel_durum.fields.mevcutDurum.value.trim()
        ? `${report.sections.sec_1_genel_durum.fields.mevcutDurum.value.trim()}\n${summaryText}`
        : summaryText,
    });
    onToast('ARİF sistemindeki güncel okul verileri 1. başlığa eklendi.', 'success');
  };

  const handlePullTeacherReportsIntoSection3 = () => {
    if (!canEdit) return;
    const summary = buildSection3SummaryFromTeacherReports(teacherReports);
    if (summary.includedCount === 0) {
      onToast(
        'Aktarılacak gönderilmiş veya onaylı öğretmen/zümre raporu bulunamadı.',
        'info'
      );
      return;
    }
    onChangeReport((prev) => {
      const sec3 = prev.sections.sec_3_ogretmen_zumre;
      return {
        ...prev,
        sections: {
          ...prev.sections,
          sec_3_ogretmen_zumre: {
            ...sec3,
            fields: {
              ...sec3.fields,
              mevcutDurum: summary.mevcutDurum
                ? { ...sec3.fields.mevcutDurum, status: 'measured', value: summary.mevcutDurum }
                : sec3.fields.mevcutDurum,
              karsilasilanSorunlar: summary.karsilasilanSorunlar
                ? {
                    ...sec3.fields.karsilasilanSorunlar,
                    status: 'measured',
                    value: summary.karsilasilanSorunlar,
                  }
                : sec3.fields.karsilasilanSorunlar,
              gelecekYilOnerisi: summary.gelecekYilOnerisi
                ? {
                    ...sec3.fields.gelecekYilOnerisi,
                    status: 'measured',
                    value: summary.gelecekYilOnerisi,
                  }
                : sec3.fields.gelecekYilOnerisi,
            },
          },
        },
      };
    });
    onToast(
      `${summary.includedCount} öğretmen/zümre raporu 3. başlığa özet olarak aktarıldı.`,
      'success'
    );
  };

  const handleAddSchoolSpecificField = () => {
    if (!canEdit) return;
    if (report.schoolSpecificFields.length >= 20) {
      onToast('En fazla 20 okula özgü alan eklenebilir.', 'info');
      return;
    }
    const newField: SchoolSpecificField = {
      id: `sf_${Date.now()}`,
      label: '',
      category: `${report.schoolType} Özgün Alanı`,
      value: '',
      status: 'pending_data',
      note: '',
    };
    onChangeReport((prev) => ({
      ...prev,
      schoolSpecificFields: [...prev.schoolSpecificFields, newField],
    }));
  };

  const handleUpdateSchoolSpecificField = (
    id: string,
    patch: Partial<SchoolSpecificField>
  ) => {
    if (!canEdit) return;
    onChangeReport((prev) => ({
      ...prev,
      schoolSpecificFields: prev.schoolSpecificFields.map((sf) => {
        if (sf.id !== id) return sf;
        const nextVal = patch.value !== undefined ? patch.value : sf.value;
        let nextStatus = patch.status !== undefined ? patch.status : sf.status;
        if (
          patch.value !== undefined &&
          patch.status === undefined &&
          sf.status === 'pending_data' &&
          nextVal.trim().length > 0 &&
          !isBareZeroPlaceholder(nextVal)
        ) {
          nextStatus = 'measured';
        }
        return { ...sf, ...patch, value: nextVal, status: nextStatus };
      }),
    }));
  };

  const handleRemoveSchoolSpecificField = (id: string) => {
    if (!canEdit) return;
    onChangeReport((prev) => ({
      ...prev,
      schoolSpecificFields: prev.schoolSpecificFields.filter((sf) => sf.id !== id),
    }));
  };

  const handleApplySchoolTypePresets = (newType: string) => {
    if (!canEdit) return;
    const presets = resolveSchoolTypePresetFields(newType);
    onChangeReport((prev) => ({
      ...prev,
      schoolType: newType,
      schoolSpecificFields:
        prev.schoolSpecificFields.every((sf) => !sf.value.trim())
          ? presets
          : prev.schoolSpecificFields,
    }));
  };

  const handleAddLocalGoal = () => {
    if (!canEdit) return;
    if (report.localGoals.length >= MAX_LOCAL_DEVELOPMENT_GOALS) {
      onToast(
        `Kurumsal odaklanma için en fazla ${MAX_LOCAL_DEVELOPMENT_GOALS} yerel gelişim hedefi eklenebilir.`,
        'info'
      );
      return;
    }
    const newGoal: LocalDevelopmentGoal = {
      id: `goal_${Date.now()}`,
      title: '',
      indicator: '',
      baseline: '',
      baselineStatus: 'pending_data',
      target: '',
      relatedSectionId: 'sec_2_akademik',
      responsible: '',
      status: 'planned',
    };
    onChangeReport((prev) => ({
      ...prev,
      localGoals: [...prev.localGoals, newGoal],
    }));
  };

  const handleUpdateLocalGoal = (id: string, patch: Partial<LocalDevelopmentGoal>) => {
    if (!canEdit) return;
    onChangeReport((prev) => ({
      ...prev,
      localGoals: prev.localGoals.map((g) => (g.id === id ? { ...g, ...patch } : g)),
    }));
  };

  const handleRemoveLocalGoal = (id: string) => {
    if (!canEdit) return;
    onChangeReport((prev) => ({
      ...prev,
      localGoals: prev.localGoals.filter((g) => g.id !== id),
    }));
  };

  return (
    <div className="space-y-5">
      {/* Version Protection / Approval State Banner */}
      {isLocked && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Lock size={17} className="text-emerald-700 shrink-0 mt-0.5" />
            <div className="text-xs text-emerald-950">
              <span className="font-bold">
                {isPastYearArchive
                  ? `${report.academicYear} geçmiş dönem raporu sürüm korumalı arşivdedir.`
                  : `Bu rapor onaylanmıştır (v${report.version}) ve sürüm koruması altındadır.`}
              </span>{' '}
              {report.approvedBy && report.approvedAt && (
                <span className="text-emerald-800">
                  Onaylayan: {report.approvedBy} ({new Date(report.approvedAt).toLocaleDateString('tr-TR')})
                </span>
              )}
            </div>
          </div>
          {!isPastYearArchive && isAdmin && report.status === 'approved' && (
            <button
              type="button"
              onClick={onOpenNewRevision}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Unlock size={14} /> Yeni Revizyon Aç (v{report.version + 1})
            </button>
          )}
        </div>
      )}

      {report.status === 'revision_requested' && report.approvalNote && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 flex items-start gap-2.5 text-xs text-rose-900">
          <AlertCircle size={16} className="text-rose-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">Revizyon Notu:</span> {report.approvalNote}
          </div>
        </div>
      )}

      {/* Command Toolbar (All 7 Required Action Buttons) */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span className="font-bold text-slate-900 text-sm">
              Yıllık Okul Raporu ({report.academicYear})
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="font-semibold text-slate-800">{statusMeta.label}</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="tabular-nums">Sürüm v{report.version}</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="tabular-nums font-medium text-blue-700">
              Tamamlanma: %{completion.percent} ({completion.resolvedFields}/{completion.totalFields} alan)
            </span>
            {isDirty && canEdit && (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="font-semibold text-amber-700">Kaydedilmemiş değişiklik var</span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenVersionHistory}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            <History size={14} /> Sürüm Geçmişi ({report.versionHistory.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* 1. Şablonu Word/Excel İndir */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setTemplateMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download size={14} className="text-slate-500" />
              Şablonu Word/Excel İndir
              <ChevronDown size={13} className="text-slate-400" />
            </button>
            {templateMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={() => setTemplateMenuOpen(false)}
                />
                <div className="absolute left-0 mt-1.5 w-60 rounded-xl border border-slate-200 bg-white shadow-lg py-1.5 z-30">
                  <button
                    type="button"
                    onClick={() => {
                      setTemplateMenuOpen(false);
                      onDownloadWord(true);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <FileText size={14} className="text-blue-600" />
                    Boş Standart Şablon (.doc / Word)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTemplateMenuOpen(false);
                      onDownloadExcel(true);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <FileSpreadsheet size={14} className="text-emerald-600" />
                    Boş Standart Şablon (.xlsx / Excel)
                  </button>
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    onClick={() => {
                      setTemplateMenuOpen(false);
                      onDownloadWord(false);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <FileText size={14} className="text-indigo-600" />
                    Mevcut Raporu Word İndir (.doc)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTemplateMenuOpen(false);
                      onDownloadExcel(false);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <FileSpreadsheet size={14} className="text-teal-600" />
                    Mevcut Raporu Excel İndir (.xlsx)
                  </button>
                </div>
              </>
            )}
          </div>

          {/* 2. Doldurma Kılavuzunu Gör */}
          <button
            type="button"
            onClick={onOpenGuide}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <BookOpen size={14} className="text-blue-600" />
            Doldurma Kılavuzunu Gör
          </button>

          {/* 3. Önceki Yılın Verilerini Getir */}
          <button
            type="button"
            disabled={!canEdit || isFetchingPrevYear || !previousAcademicYear}
            onClick={onFetchPreviousYear}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
            title={
              previousAcademicYear
                ? `${previousAcademicYear} yılı raporundan karşılaştırma verilerini getir`
                : 'Önceki yıl hesaplanamadı'
            }
          >
            <RefreshCw
              size={14}
              className={`text-indigo-600 ${isFetchingPrevYear ? 'animate-spin' : ''}`}
            />
            Önceki Yılın Verilerini Getir
          </button>

          {/* 4. Eksik/Tutarsız Alanları Kontrol Et */}
          <button
            type="button"
            onClick={onRunValidationAudit}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-amber-200 bg-amber-50/70 text-xs font-semibold text-amber-900 hover:bg-amber-100/70 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ShieldCheck size={14} className="text-amber-700" />
            Eksik/Tutarsız Alanları Kontrol Et
          </button>

          {/* 4b. Dışarıdan Rapor Ekle (Word / PDF / Excel) */}
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => setExternalImportOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-blue-200 bg-blue-50/70 text-xs font-semibold text-blue-800 hover:bg-blue-100/70 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
            title="Mevcut Word, PDF veya Excel okul raporunu yükleyip alanları otomatik doldurun"
          >
            <FileUp size={14} className="text-blue-600" />
            Dışarıdan Rapor Ekle
          </button>

          <div className="flex-1" />

          {/* 5. Taslak Kaydet */}
          {canEdit && (
            <button
              type="button"
              disabled={isSaving}
              onClick={onSaveDraft}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-blue-200 bg-blue-50 text-xs font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Save size={14} />
              {isSaving ? 'Kaydediliyor...' : 'Taslak Kaydet'}
            </button>
          )}

          {/* 6. Onaya Gönder / Yönetici Onayı */}
          {canEdit && report.status !== 'pending_approval' && (
            <button
              type="button"
              disabled={isSaving}
              onClick={onSubmitForApproval}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Send size={14} />
              Onaya Gönder
            </button>
          )}

          {canEdit && isAdmin && report.status === 'pending_approval' && (
            <>
              <button
                type="button"
                disabled={isSaving}
                onClick={onRequestRevision}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw size={14} />
                Revizyon İste
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={onApproveReport}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2 size={14} />
                Onayla ve Kilitle
              </button>
            </>
          )}

          {/* 7. Onaylı Raporu PDF İndir */}
          <button
            type="button"
            disabled={isExportingPdf}
            onClick={onDownloadPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            title={
              report.status === 'approved'
                ? 'Onaylı Yıllık Okul Raporunu PDF olarak indir'
                : 'Mevcut raporu PDF önizleme/çıktı olarak indir'
            }
          >
            <FileCheck2 size={14} />
            {isExportingPdf ? 'PDF Hazırlanıyor...' : 'Onaylı Raporu PDF İndir'}
          </button>
        </div>
      </div>

      {/* Main 2-Column Workspace: Left 10-Section Index + Right Structured Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-5 items-start">
        {/* Left Navigation Index */}
        <aside className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70">
            <div className="text-xs font-bold text-slate-900">10 Standart Rapor Başlığı</div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Ağustos başına hazır yapılandırılmış form
            </div>
          </div>

          <nav className="divide-y divide-slate-100">
            {ANNUAL_REPORT_10_SECTIONS.map((sec) => {
              const stat = completion.perSection[sec.id];
              const isSelected = selectedView === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setSelectedView(sec.id)}
                  className={`w-full text-left px-3.5 py-2.5 flex items-start justify-between gap-2 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-blue-50/80 text-blue-900'
                      : 'bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <span
                      className={`text-xs font-bold tabular-nums shrink-0 mt-0.5 ${
                        isSelected ? 'text-blue-700' : 'text-slate-400'
                      }`}
                    >
                      {String(sec.number).padStart(2, '0')}.
                    </span>
                    <span className="text-xs font-medium leading-snug">{sec.title}</span>
                  </div>
                  <span
                    className={`text-[11px] font-semibold tabular-nums shrink-0 mt-0.5 ${
                      stat.resolved === stat.total
                        ? 'text-emerald-600'
                        : stat.resolved > 0
                        ? 'text-blue-600'
                        : 'text-slate-400'
                    }`}
                  >
                    {stat.resolved}/{stat.total}
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="border-t border-slate-200 divide-y divide-slate-100 bg-slate-50/40">
            <button
              type="button"
              onClick={() => setSelectedView('school_specific')}
              className={`w-full text-left px-3.5 py-3 flex items-center justify-between gap-2 text-xs font-semibold transition-colors cursor-pointer ${
                selectedView === 'school_specific'
                  ? 'bg-blue-50/80 text-blue-900'
                  : 'text-slate-700 hover:bg-slate-100/70'
              }`}
            >
              <span>Okul Türüne Özgü Alanlar</span>
              <span className="text-[11px] tabular-nums text-slate-500">
                {report.schoolSpecificFields.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedView('local_goals')}
              className={`w-full text-left px-3.5 py-3 flex items-center justify-between gap-2 text-xs font-semibold transition-colors cursor-pointer ${
                selectedView === 'local_goals'
                  ? 'bg-blue-50/80 text-blue-900'
                  : 'text-slate-700 hover:bg-slate-100/70'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <Target size={14} className="text-teal-600" />
                Yerel Gelişim Hedefleri
              </span>
              <span
                className={`text-[11px] tabular-nums font-bold ${
                  report.localGoals.length >= RECOMMENDED_MIN_LOCAL_GOALS &&
                  report.localGoals.length <= MAX_LOCAL_DEVELOPMENT_GOALS
                    ? 'text-emerald-600'
                    : 'text-amber-600'
                }`}
              >
                {report.localGoals.length}/{MAX_LOCAL_DEVELOPMENT_GOALS}
              </span>
            </button>
          </div>
        </aside>

        {/* Right Active Section Editor */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 md:p-6 space-y-5 min-w-0">
          {activeSectionDef && (
            <>
              {/* Section Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200">
                <div>
                  <div className="text-xs font-semibold text-blue-700">
                    Başlık {activeSectionDef.number} / 10 · Sorumlu Birim: {activeSectionDef.ownerHint}
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 mt-1">
                    {activeSectionDef.number}. {activeSectionDef.title}
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {activeSectionDef.id === 'sec_1_genel_durum' && canEdit && (
                    <button
                      type="button"
                      onClick={handleApplyLiveSchoolStats}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-xs font-semibold text-blue-800 hover:bg-blue-100 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Info size={13} /> ARİF Okul Sayılarını Ekle
                    </button>
                  )}
                  {activeSectionDef.id === 'sec_3_ogretmen_zumre' && canEdit && (
                    <button
                      type="button"
                      onClick={handlePullTeacherReportsIntoSection3}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <FileText size={13} /> Öğretmen/Zümre Raporlarından Özet Çek ({submittedTeacherReportCount})
                    </button>
                  )}
                </div>
              </div>

              {/* Contextual Guidance Strip */}
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-1.5">
                <div className="text-xs font-bold text-slate-800">
                  Bu Başlık İçin Doldurma İpuçları
                </div>
                <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600">
                  {activeSectionDef.guidanceTips.map((tip, i) => (
                    <li key={i}>{tip}</li>
                  ))}
                </ul>
              </div>

              {/* 8 Standard Fields */}
              <div className="space-y-4">
                {ANNUAL_REPORT_8_FIELDS.map((fieldDef) => {
                  const fieldData = report.sections[activeSectionDef.id].fields[fieldDef.key];
                  const showZeroWarning =
                    fieldData.status === 'measured' && isBareZeroPlaceholder(fieldData.value);
                  const isNonMeasured =
                    fieldData.status === 'not_measured' || fieldData.status === 'not_applicable';

                  return (
                    <div
                      key={fieldDef.key}
                      className="rounded-xl border border-slate-200 p-4 space-y-2.5 bg-white"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <label className="text-sm font-bold text-slate-900">
                            {fieldDef.order}. {fieldDef.label}
                          </label>
                          <p className="text-xs text-slate-500 mt-0.5">{fieldDef.guideQuestion}</p>
                        </div>

                        {/* Data Availability Segmented Selector */}
                        <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-lg">
                          {DATA_STATUS_OPTIONS.map((st) => {
                            const active = fieldData.status === st;
                            return (
                              <button
                                key={st}
                                type="button"
                                disabled={!canEdit}
                                onClick={() =>
                                  updateSectionField(activeSectionDef.id, fieldDef.key, {
                                    status: st,
                                  })
                                }
                                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:cursor-default ${
                                  active
                                    ? st === 'measured'
                                      ? 'bg-emerald-600 text-white shadow-xs'
                                      : st === 'pending_data'
                                      ? 'bg-amber-600 text-white shadow-xs'
                                      : 'bg-slate-800 text-white shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                {DATA_STATUS_META[st].shortLabel}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <textarea
                        rows={3}
                        disabled={!canEdit}
                        value={fieldData.value}
                        onChange={(e) =>
                          updateSectionField(activeSectionDef.id, fieldDef.key, {
                            value: e.target.value,
                          })
                        }
                        placeholder={
                          isNonMeasured
                            ? `${DATA_STATUS_META[fieldData.status].label} olarak işaretlendi (isteğe bağlı kısa gerekçe yazabilirsiniz)...`
                            : fieldDef.placeholder
                        }
                        className={`w-full rounded-lg border px-3 py-2.5 text-sm outline-none transition-colors resize-y ${
                          showZeroWarning
                            ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500'
                            : isNonMeasured
                            ? 'border-slate-200 bg-slate-50 text-slate-600 focus:bg-white focus:border-blue-500'
                            : 'border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15'
                        } disabled:bg-slate-50 disabled:text-slate-600`}
                      />

                      {showZeroWarning && (
                        <div className="flex items-center justify-between gap-2 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                          <span className="flex items-center gap-1.5">
                            <AlertTriangle size={14} className="shrink-0" />
                            Veri yoksa "0" veya "yok" yazılmaz; lütfen Ölçülmedi / Uygulanamaz / Veri Bekleniyor seçiniz.
                          </span>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() =>
                                updateSectionField(activeSectionDef.id, fieldDef.key, {
                                  status: 'not_measured',
                                  value: '',
                                })
                              }
                              className="px-2 py-1 rounded bg-white border border-rose-300 text-rose-800 font-semibold hover:bg-rose-100 whitespace-nowrap cursor-pointer"
                            >
                              Ölçülmedi Yap
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Section Step Navigation */}
              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={activeSectionDef.number === 1}
                  onClick={() => {
                    const prevSec = ANNUAL_REPORT_10_SECTIONS[activeSectionDef.number - 2];
                    if (prevSec) setSelectedView(prevSec.id);
                  }}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  Önceki Başlık
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextSec = ANNUAL_REPORT_10_SECTIONS[activeSectionDef.number];
                    if (nextSec) setSelectedView(nextSec.id);
                    else setSelectedView('school_specific');
                  }}
                  className="px-3.5 py-2 rounded-lg bg-slate-900 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  {activeSectionDef.number < 10 ? 'Sonraki Başlık' : 'Okula Özgü Alanlara Geç'}
                </button>
              </div>
            </>
          )}

          {/* School-Type Specific Fields View */}
          {selectedView === 'school_specific' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Okul Türüne Özgü Alanlar
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Okulunuzun türüne (İHO, İHL, Ortaokul, İlkokul, Lise, Özel Eğitim, Kur&apos;an Kursu) özel ek göstergeleri ve verileri yönetin.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    disabled={!canEdit}
                    value={report.schoolType}
                    onChange={(e) => handleApplySchoolTypePresets(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500"
                  >
                    {Object.keys(SCHOOL_TYPE_PRESET_FIELDS).map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={handleAddSchoolSpecificField}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer whitespace-nowrap"
                    >
                      <Plus size={14} /> Özel Alan Ekle
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                {report.schoolSpecificFields.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
                    Okul türüne özgü ek alan bulunmuyor. Yukarıdan yeni alan ekleyebilirsiniz.
                  </div>
                ) : (
                  report.schoolSpecificFields.map((sf, idx) => (
                    <div
                      key={sf.id}
                      className="rounded-xl border border-slate-200 p-4 space-y-3 bg-white"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-1 min-w-[220px]">
                          <span className="text-xs font-bold text-slate-400 tabular-nums">
                            {idx + 1}.
                          </span>
                          <input
                            type="text"
                            disabled={!canEdit}
                            value={sf.label}
                            onChange={(e) =>
                              handleUpdateSchoolSpecificField(sf.id, { label: e.target.value })
                            }
                            placeholder="Alan / Gösterge başlığı..."
                            className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-900 outline-none focus:border-blue-500 disabled:bg-slate-50"
                          />
                        </div>

                        <div className="flex items-center gap-2">
                          <select
                            disabled={!canEdit}
                            value={sf.status}
                            onChange={(e) =>
                              handleUpdateSchoolSpecificField(sf.id, {
                                status: e.target.value as DataAvailabilityStatus,
                              })
                            }
                            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-blue-500"
                          >
                            {DATA_STATUS_OPTIONS.map((st) => (
                              <option key={st} value={st}>
                                {DATA_STATUS_META[st].label}
                              </option>
                            ))}
                          </select>

                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => handleRemoveSchoolSpecificField(sf.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              title="Alanı Sil"
                            >
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>
                      </div>

                      <textarea
                        rows={2}
                        disabled={!canEdit}
                        value={sf.value}
                        onChange={(e) =>
                          handleUpdateSchoolSpecificField(sf.id, { value: e.target.value })
                        }
                        placeholder="Ölçülen veri veya gözlem açıklaması (veri yoksa 0 yazmadan durumu Ölçülmedi / Uygulanamaz / Veri Bekleniyor seçiniz)..."
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 disabled:bg-slate-50"
                      />
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Local Development Goals (3–5 Goals) View */}
          {selectedView === 'local_goals' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Yerel Gelişim Hedefleri (3–5 Hedef)
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Okulun gelecek yıl odaklanacağı en az {RECOMMENDED_MIN_LOCAL_GOALS}, en fazla{' '}
                    {MAX_LOCAL_DEVELOPMENT_GOALS} ölçülebilir yerel gelişim hedefini tanımlayın.
                    Hedefler Yıllık Çalışma Programı görevleriyle ilişkilendirilebilir.
                  </p>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    disabled={report.localGoals.length >= MAX_LOCAL_DEVELOPMENT_GOALS}
                    onClick={handleAddLocalGoal}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-600 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                  >
                    <Plus size={14} /> Hedef Ekle ({report.localGoals.length}/{MAX_LOCAL_DEVELOPMENT_GOALS})
                  </button>
                )}
              </div>

              {report.localGoals.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center space-y-2">
                  <Target size={26} className="text-slate-400 mx-auto" />
                  <div className="text-sm font-semibold text-slate-700">
                    Henüz yerel gelişim hedefi eklenmedi
                  </div>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Kurumsal gelişimin somutlaşması için yeni eğitim-öğretim yılına yönelik 3 ila 5
                    odaklı yerel hedef tanımlayınız.
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {report.localGoals.map((goal, idx) => (
                    <div
                      key={goal.id}
                      className="rounded-xl border border-slate-200 p-4 space-y-3 bg-white"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-teal-700 tabular-nums">
                          Hedef #{idx + 1}
                        </span>
                        <div className="flex items-center gap-2">
                          <select
                            disabled={!canEdit}
                            value={goal.status}
                            onChange={(e) =>
                              handleUpdateLocalGoal(goal.id, {
                                status: e.target.value as LocalGoalStatus,
                              })
                            }
                            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700"
                          >
                            {(Object.keys(LOCAL_GOAL_STATUS_LABELS) as LocalGoalStatus[]).map(
                              (st) => (
                                <option key={st} value={st}>
                                  {LOCAL_GOAL_STATUS_LABELS[st]}
                                </option>
                              )
                            )}
                          </select>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => handleRemoveLocalGoal(goal.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Hedefi Kaldır"
                            >
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="md:col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Hedef Başlığı
                          </label>
                          <input
                            type="text"
                            disabled={!canEdit}
                            value={goal.title}
                            onChange={(e) =>
                              handleUpdateLocalGoal(goal.id, { title: e.target.value })
                            }
                            placeholder="Örn: 6. ve 7. sınıflarda okuduğunu anlama başarı oranını artırmak"
                            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-500 disabled:bg-slate-50"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Başarı Göstergesi
                          </label>
                          <input
                            type="text"
                            disabled={!canEdit}
                            value={goal.indicator}
                            onChange={(e) =>
                              handleUpdateLocalGoal(goal.id, { indicator: e.target.value })
                            }
                            placeholder="Örn: Türkçe ortak sınav ortalaması / okuma hızı"
                            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 outline-none focus:border-teal-500 disabled:bg-slate-50"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            İlgili Rapor Başlığı
                          </label>
                          <select
                            disabled={!canEdit}
                            value={goal.relatedSectionId}
                            onChange={(e) =>
                              handleUpdateLocalGoal(goal.id, {
                                relatedSectionId: e.target.value as AnnualReportSectionId,
                              })
                            }
                            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 bg-white outline-none focus:border-teal-500 disabled:bg-slate-50"
                          >
                            {ANNUAL_REPORT_10_SECTIONS.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.number}. {s.title}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Başlangıç Değeri (Veri yoksa 0 yazmayınız)
                          </label>
                          <div className="flex gap-1.5">
                            <select
                              disabled={!canEdit}
                              value={goal.baselineStatus}
                              onChange={(e) =>
                                handleUpdateLocalGoal(goal.id, {
                                  baselineStatus: e.target.value as DataAvailabilityStatus,
                                })
                              }
                              className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-2 text-xs font-medium text-slate-700"
                            >
                              {DATA_STATUS_OPTIONS.map((st) => (
                                <option key={st} value={st}>
                                  {DATA_STATUS_META[st].shortLabel}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              disabled={!canEdit}
                              value={goal.baseline}
                              onChange={(e) =>
                                handleUpdateLocalGoal(goal.id, { baseline: e.target.value })
                              }
                              placeholder="Örn: %68 veya 185 K/dk"
                              className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 outline-none focus:border-teal-500 disabled:bg-slate-50"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Hedef Değer &amp; Sorumlu
                          </label>
                          <div className="grid grid-cols-2 gap-1.5">
                            <input
                              type="text"
                              disabled={!canEdit}
                              value={goal.target}
                              onChange={(e) =>
                                handleUpdateLocalGoal(goal.id, { target: e.target.value })
                              }
                              placeholder="Hedef: Örn. %78"
                              className="rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 outline-none focus:border-teal-500 disabled:bg-slate-50"
                            />
                            <input
                              type="text"
                              disabled={!canEdit}
                              value={goal.responsible}
                              onChange={(e) =>
                                handleUpdateLocalGoal(goal.id, { responsible: e.target.value })
                              }
                              placeholder="Sorumlu kişi/zümre"
                              className="rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 outline-none focus:border-teal-500 disabled:bg-slate-50"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <ExternalReportImportModal
        isOpen={externalImportOpen}
        report={report}
        onClose={() => setExternalImportOpen(false)}
        onApply={(updater, summary) => {
          onChangeReport(updater);
          const parts: string[] = [];
          if (summary.appliedCount > 0) {
            parts.push(`${summary.appliedCount} standart alan rapora aktarıldı`);
          }
          if (summary.goalsAddedCount > 0) {
            parts.push(`${summary.goalsAddedCount} yerel gelişim hedefi eklendi`);
          }
          if (summary.skippedExistingCount > 0) {
            parts.push(`${summary.skippedExistingCount} dolu alan korundu`);
          }
          onToast(
            parts.length > 0
              ? `Dış rapor aktarımı tamamlandı: ${parts.join(', ')}. Kaydetmek için "Taslak Kaydet" butonuna basın.`
              : 'Aktarılacak yeni alan seçilmedi.',
            summary.appliedCount > 0 || summary.goalsAddedCount > 0 ? 'success' : 'info'
          );
        }}
      />
    </div>
  );
};
