import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  RotateCcw,
  Save,
  Send,
  Users,
} from 'lucide-react';
import {
  DATA_STATUS_META,
  DataAvailabilityStatus,
  TEACHER_REPORT_SECTIONS,
  TEACHER_REPORT_STATUS_META,
  TeacherAnnualReport,
  TeacherReportSectionKey,
  TeacherReportType,
} from '../../../types/okulGelisim';
import {
  createEmptyTeacherAnnualReport,
  isBareZeroPlaceholder,
} from '../../../utils/okulGelisimService';

interface TeacherReportsTabProps {
  academicYear: string;
  schoolName: string;
  currentUser: any;
  isAdmin: boolean;
  isPastYearArchive: boolean;
  isSaving: boolean;
  reportsMap: Record<string, TeacherAnnualReport>;
  onSaveReport: (report: TeacherAnnualReport) => Promise<void>;
  onReviewReport: (
    report: TeacherAnnualReport,
    decision: 'approved' | 'revision_requested',
    note: string
  ) => Promise<void>;
  onDownloadWord: (report: TeacherAnnualReport, blankTemplate: boolean) => void;
  onDownloadExcel: (report: TeacherAnnualReport, blankTemplate: boolean) => void;
  onDownloadPdf: (report: TeacherAnnualReport) => void;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const DATA_STATUS_OPTIONS: DataAvailabilityStatus[] = [
  'measured',
  'not_measured',
  'not_applicable',
  'pending_data',
];

export const TeacherReportsTab: React.FC<TeacherReportsTabProps> = ({
  academicYear,
  currentUser,
  isAdmin,
  isPastYearArchive,
  isSaving,
  reportsMap,
  onSaveReport,
  onReviewReport,
  onDownloadWord,
  onDownloadExcel,
  onDownloadPdf,
  onToast,
}) => {
  const teacherId = String(currentUser?.id || currentUser?.username || currentUser?.name || 'user');
  const teacherName = String(currentUser?.name || currentUser?.username || 'Öğretmen');
  const teacherBranch = String(currentUser?.branch || '');

  const [viewMode, setViewMode] = useState<'my_form' | 'all_submissions'>(
    isAdmin ? 'all_submissions' : 'my_form'
  );
  const [reportType, setReportType] = useState<TeacherReportType>('bireysel');
  const [selectedAdminReportId, setSelectedAdminReportId] = useState<string | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const activeOwnReportId = `tr_${teacherId}_${reportType}`;
  const existingOwnReport = reportsMap[activeOwnReportId];

  const [draft, setDraft] = useState<TeacherAnnualReport>(() =>
    existingOwnReport
      ? existingOwnReport
      : createEmptyTeacherAnnualReport({
          academicYear,
          teacherId,
          teacherName,
          branch: teacherBranch,
          reportType,
        })
  );

  React.useEffect(() => {
    if (existingOwnReport) {
      setDraft(existingOwnReport);
    } else {
      setDraft(
        createEmptyTeacherAnnualReport({
          academicYear,
          teacherId,
          teacherName,
          branch: teacherBranch,
          reportType,
        })
      );
    }
  }, [existingOwnReport, academicYear, teacherId, teacherName, teacherBranch, reportType]);

  const allReports = useMemo(
    () =>
      Object.values(reportsMap).sort((a, b) =>
        String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))
      ),
    [reportsMap]
  );

  const filteredSubmissions = useMemo(
    () => allReports.filter((r) => statusFilter === 'all' || r.status === statusFilter),
    [allReports, statusFilter]
  );

  const selectedReportForReview = selectedAdminReportId
    ? reportsMap[selectedAdminReportId] || null
    : null;

  const canEditOwn = !isPastYearArchive && draft.status !== 'approved';

  const updateSectionField = (
    key: TeacherReportSectionKey,
    patch: { value?: string; status?: DataAvailabilityStatus }
  ) => {
    if (!canEditOwn) return;
    setDraft((prev) => {
      const cur = prev.sections[key];
      const nextValue = patch.value !== undefined ? patch.value : cur.value;
      let nextStatus = patch.status !== undefined ? patch.status : cur.status;
      if (
        patch.value !== undefined &&
        patch.status === undefined &&
        cur.status === 'pending_data' &&
        nextValue.trim().length > 0 &&
        !isBareZeroPlaceholder(nextValue)
      ) {
        nextStatus = 'measured';
      }
      return {
        ...prev,
        sections: {
          ...prev.sections,
          [key]: { ...cur, value: nextValue, status: nextStatus },
        },
      };
    });
  };

  const handleSaveOwn = async (submit: boolean) => {
    if (submit) {
      const hasZeroViolation = TEACHER_REPORT_SECTIONS.some((sec) => {
        const f = draft.sections[sec.key];
        return f.status === 'measured' && isBareZeroPlaceholder(f.value);
      });
      if (hasZeroViolation) {
        onToast(
          'Veri olmayan alanlara "0" yazmayınız; Ölçülmedi / Uygulanamaz / Veri Bekleniyor seçiniz.',
          'error'
        );
        return;
      }
    }

    const now = new Date().toISOString();
    const payload: TeacherAnnualReport = {
      ...draft,
      id: activeOwnReportId,
      academicYear,
      reportType,
      teacherId,
      teacherName,
      status: submit ? 'submitted' : 'draft',
      submittedAt: submit ? now : draft.submittedAt,
      updatedAt: now,
    };
    await onSaveReport(payload);
  };

  return (
    <div className="space-y-5">
      {/* Mode Switcher Header */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Öğretmen / Zümre Yıllık Rapor Merkezi — {academicYear}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Standart şablonu Word/Excel indirip hazırlayabilir veya doğrudan sistem içinde doldurup
            yönetime gönderebilirsiniz
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => setViewMode('all_submissions')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  viewMode === 'all_submissions'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Gelen Raporlar ({allReports.length})
              </button>
              <button
                type="button"
                onClick={() => setViewMode('my_form')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  viewMode === 'my_form'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Rapor Formu / Şablon
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => onDownloadWord(draft, true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Download size={14} className="text-blue-600" /> Boş Word Şablonu
          </button>
          <button
            type="button"
            onClick={() => onDownloadExcel(draft, true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet size={14} className="text-emerald-600" /> Boş Excel Şablonu
          </button>
        </div>
      </div>

      {/* Teacher / Zümre Editable Form View */}
      {viewMode === 'my_form' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 md:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
                <button
                  type="button"
                  onClick={() => setReportType('bireysel')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                    reportType === 'bireysel'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Bireysel Öğretmen Raporu
                </button>
                <button
                  type="button"
                  onClick={() => setReportType('zumre')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                    reportType === 'zumre'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Zümre Yıllık Raporu
                </button>
              </div>
              <span className="text-xs font-semibold text-slate-600">
                Durum: {TEACHER_REPORT_STATUS_META[draft.status]?.label || draft.status}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onDownloadWord(draft, false)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                <FileText size={14} className="text-blue-600" /> Word İndir
              </button>
              <button
                type="button"
                onClick={() => onDownloadPdf(draft)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                <FileCheck2 size={14} className="text-slate-700" /> PDF İndir
              </button>
              {canEditOwn && (
                <>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleSaveOwn(false)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-xs font-semibold text-blue-800 hover:bg-blue-100 cursor-pointer whitespace-nowrap"
                  >
                    <Save size={14} /> Taslak Kaydet
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleSaveOwn(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer whitespace-nowrap"
                  >
                    <Send size={14} /> Yönetime Gönder
                  </button>
                </>
              )}
            </div>
          </div>

          {draft.status === 'revision_requested' && draft.adminReviewNote && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900">
              <strong>Yönetici Revizyon Notu:</strong> {draft.adminReviewNote}
            </div>
          )}

          {/* Teacher / Branch Metadata */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-600 mb-1">
                Öğretmen / Zümre Başkanı
              </label>
              <input
                type="text"
                disabled
                value={draft.teacherName}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-700 font-medium"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Branş / Zümre</label>
              <input
                type="text"
                disabled={!canEditOwn}
                value={draft.branch}
                onChange={(e) => setDraft((p) => ({ ...p, branch: e.target.value }))}
                placeholder="Örn: Türkçe Zümresi"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-slate-900 disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">
                Okutulan Sınıflar / Şubeler
              </label>
              <input
                type="text"
                disabled={!canEditOwn}
                value={draft.classesTaught}
                onChange={(e) => setDraft((p) => ({ ...p, classesTaught: e.target.value }))}
                placeholder="Örn: 5-A, 6-B, 7-A, 8-A"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-slate-900 disabled:bg-slate-50"
              />
            </div>
          </div>

          {/* 7 Standard Teacher / Zümre Sections */}
          <div className="space-y-4">
            {TEACHER_REPORT_SECTIONS.map((sec) => {
              const field = draft.sections[sec.key];
              const zeroWarn =
                field.status === 'measured' && isBareZeroPlaceholder(field.value);
              return (
                <div
                  key={sec.key}
                  className="rounded-xl border border-slate-200 p-4 space-y-2.5 bg-white"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <label className="text-sm font-bold text-slate-900">
                        {sec.order}. {sec.label}
                      </label>
                      <p className="text-xs text-slate-500 mt-0.5">{sec.guideHint}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-lg">
                      {DATA_STATUS_OPTIONS.map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={!canEditOwn}
                          onClick={() => updateSectionField(sec.key, { status: st })}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer disabled:cursor-default ${
                            field.status === st
                              ? st === 'measured'
                                ? 'bg-emerald-600 text-white'
                                : st === 'pending_data'
                                ? 'bg-amber-600 text-white'
                                : 'bg-slate-800 text-white'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {DATA_STATUS_META[st].shortLabel}
                        </button>
                      ))}
                    </div>
                  </div>

                  <textarea
                    rows={3}
                    disabled={!canEditOwn}
                    value={field.value}
                    onChange={(e) => updateSectionField(sec.key, { value: e.target.value })}
                    placeholder={sec.placeholder}
                    className={`w-full rounded-lg border px-3 py-2 text-sm outline-none resize-y ${
                      zeroWarn
                        ? 'border-rose-400 bg-rose-50/40'
                        : 'border-slate-200 focus:border-blue-500'
                    } disabled:bg-slate-50`}
                  />

                  {zeroWarn && (
                    <div className="flex items-center gap-1.5 text-xs text-rose-700">
                      <AlertTriangle size={14} /> Veri yoksa &quot;0&quot; yazılmaz; Ölçülmedi /
                      Uygulanamaz / Veri Bekleniyor seçiniz.
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Admin Submissions Review View */}
      {viewMode === 'all_submissions' && isAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-5 items-start">
          {/* Submissions List */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <Users size={15} className="text-blue-600" />
                Öğretmen &amp; Zümre Raporları
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700"
              >
                <option value="all">Tümü ({allReports.length})</option>
                <option value="submitted">Onay Bekleyen</option>
                <option value="approved">Onaylanan</option>
                <option value="draft">Taslak</option>
                <option value="revision_requested">Revizyon</option>
              </select>
            </div>

            <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
              {filteredSubmissions.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  Henüz bu filtrede öğretmen/zümre raporu bulunmuyor.
                </div>
              ) : (
                filteredSubmissions.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setSelectedAdminReportId(r.id);
                      setReviewNote(r.adminReviewNote || '');
                    }}
                    className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                      selectedAdminReportId === r.id ? 'bg-blue-50/80' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 truncate">
                        {r.teacherName}
                      </span>
                      <span
                        className={`text-[11px] font-semibold shrink-0 ${
                          r.status === 'approved'
                            ? 'text-emerald-700'
                            : r.status === 'submitted'
                            ? 'text-amber-700'
                            : r.status === 'revision_requested'
                            ? 'text-rose-700'
                            : 'text-slate-500'
                        }`}
                      >
                        {TEACHER_REPORT_STATUS_META[r.status]?.label}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {r.branch || 'Branş belirtilmedi'} ·{' '}
                      {r.reportType === 'zumre' ? 'Zümre Raporu' : 'Bireysel Rapor'}
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Selected Report Detail & Approval */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-5 min-w-0">
            {!selectedReportForReview ? (
              <div className="py-16 text-center space-y-2 text-slate-500">
                <Eye size={28} className="mx-auto text-slate-300" />
                <div className="text-sm font-semibold text-slate-700">
                  İncelemek için soldan bir öğretmen veya zümre raporu seçin
                </div>
                <p className="text-xs max-w-md mx-auto">
                  Onayladığınız öğretmen ve zümre raporlarını Yıllık Okul Raporu 3. Başlığına
                  (&quot;Öğretmen ve zümre raporları&quot;) tek tıkla özetleyebilirsiniz.
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      {selectedReportForReview.teacherName} —{' '}
                      {selectedReportForReview.reportType === 'zumre'
                        ? 'Zümre Yıllık Raporu'
                        : 'Öğretmen Yıllık Raporu'}
                    </h3>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Branş: {selectedReportForReview.branch || '—'} · Sınıflar:{' '}
                      {selectedReportForReview.classesTaught || '—'} · Durum:{' '}
                      <strong>
                        {TEACHER_REPORT_STATUS_META[selectedReportForReview.status]?.label}
                      </strong>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onDownloadWord(selectedReportForReview, false)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <FileText size={13} /> Word
                    </button>
                    <button
                      type="button"
                      onClick={() => onDownloadPdf(selectedReportForReview)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <FileCheck2 size={13} /> PDF
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  {TEACHER_REPORT_SECTIONS.map((sec) => {
                    const f = selectedReportForReview.sections[sec.key];
                    return (
                      <div
                        key={sec.key}
                        className="rounded-lg border border-slate-200 p-3.5 bg-slate-50/40 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900">
                            {sec.order}. {sec.label}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-600">
                            {DATA_STATUS_META[f?.status || 'pending_data']?.shortLabel}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed">
                          {f?.value?.trim()
                            ? f.value
                            : `[${DATA_STATUS_META[f?.status || 'pending_data']?.label}]`}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {!isPastYearArchive && (
                  <div className="pt-4 border-t border-slate-200 space-y-3">
                    <label className="block text-xs font-semibold text-slate-700">
                      İdare İnceleme / Revizyon Notu
                    </label>
                    <textarea
                      rows={2}
                      value={reviewNote}
                      onChange={(e) => setReviewNote(e.target.value)}
                      placeholder="Onay notu veya revizyon talebi açıklaması..."
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                    />
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() =>
                          onReviewReport(selectedReportForReview, 'revision_requested', reviewNote)
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                      >
                        <RotateCcw size={14} /> Revizyon İste
                      </button>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() =>
                          onReviewReport(selectedReportForReview, 'approved', reviewNote)
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        <CheckCircle2 size={14} /> Raporu Onayla
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
