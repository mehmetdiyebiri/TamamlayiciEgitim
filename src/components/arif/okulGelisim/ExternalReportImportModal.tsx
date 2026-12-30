import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  FileUp,
  Info,
  Loader2,
  RotateCcw,
  Sparkles,
  Target,
  Upload,
  X,
} from 'lucide-react';
import { AnnualSchoolReportDoc } from '../../../types/okulGelisim';
import {
  applyExternalReportToDoc,
  ExternalReportParseResult,
  summarizeExternalReportCoverage,
} from '../../../utils/annualReportImportHelper';

interface ExternalReportImportModalProps {
  isOpen: boolean;
  report: AnnualSchoolReportDoc;
  onClose: () => void;
  onApply: (
    updater: (prev: AnnualSchoolReportDoc) => AnnualSchoolReportDoc,
    summary: { appliedCount: number; skippedExistingCount: number; goalsAddedCount: number }
  ) => void;
}

type PreviewTab = 'filled' | 'empty' | 'overview';

const MAX_CLIENT_BYTES = 15 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['.docx', '.doc', '.pdf', '.xlsx', '.xls', '.csv'];

export const ExternalReportImportModal: React.FC<ExternalReportImportModalProps> = ({
  isOpen,
  report,
  onClose,
  onApply,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [parseResult, setParseResult] = useState<ExternalReportParseResult | null>(null);

  const [previewTab, setPreviewTab] = useState<PreviewTab>('filled');
  const [applyMode, setApplyMode] = useState<'fill_empty' | 'overwrite'>('fill_empty');
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [editedValues, setEditedValues] = useState<Record<string, string>>({});
  const [includeLocalGoals, setIncludeLocalGoals] = useState(true);

  const coverage = useMemo(() => {
    if (!parseResult) return null;
    return summarizeExternalReportCoverage(parseResult.sections, report);
  }, [parseResult, report]);

  const effectiveApplyCount = useMemo(() => {
    if (!coverage) return 0;
    return coverage.flatFilledItems.filter((item) => {
      if (!selectedKeys.has(item.keyPath)) return false;
      const val = (editedValues[item.keyPath] ?? item.extractedValue).trim();
      if (!val) return false;
      if (applyMode === 'fill_empty' && item.hasExistingValue) return false;
      return true;
    }).length;
  }, [coverage, selectedKeys, editedValues, applyMode]);

  if (!isOpen) return null;

  const resetState = () => {
    setErrorMessage(null);
    setParseResult(null);
    setSelectedKeys(new Set());
    setEditedValues({});
    setPreviewTab('filled');
    setApplyMode('fill_empty');
    setIncludeLocalGoals(true);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleClose = () => {
    if (isUploading) return;
    resetState();
    onClose();
  };

  const processFile = async (file: File) => {
    setErrorMessage(null);
    const lowerName = file.name.toLowerCase();
    const hasAllowedExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    if (!hasAllowedExt) {
      setErrorMessage(
        'Desteklenmeyen dosya biçimi. Lütfen Word (.docx, .doc), PDF (.pdf) veya Excel (.xlsx, .xls, .csv) dosyası seçin.'
      );
      return;
    }
    if (file.size > MAX_CLIENT_BYTES) {
      setErrorMessage('Dosya boyutu en fazla 15 MB olabilir.');
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/okul-gelisim/parse-external-report', {
        method: 'POST',
        body: formData,
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload?.success || !payload?.result) {
        throw new Error(
          payload?.error || 'Dosya ayrıştırılamadı. Lütfen dosyanın metin içeriğini kontrol edin.'
        );
      }

      const result = payload.result as ExternalReportParseResult;
      const summary = summarizeExternalReportCoverage(result.sections, report);

      const initialSelected = new Set<string>();
      const initialEdits: Record<string, string> = {};
      summary.flatFilledItems.forEach((item) => {
        initialSelected.add(item.keyPath);
        initialEdits[item.keyPath] = item.extractedValue;
      });

      setParseResult(result);
      setSelectedKeys(initialSelected);
      setEditedValues(initialEdits);
      setIncludeLocalGoals((result.localGoals?.length || 0) > 0);
      setPreviewTab(summary.filledCount > 0 ? 'filled' : 'empty');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Rapor işlenirken bir hata oluştu.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (isUploading) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const toggleKey = (keyPath: string) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(keyPath)) next.delete(keyPath);
      else next.add(keyPath);
      return next;
    });
  };

  const selectAllFilled = () => {
    if (!coverage) return;
    setSelectedKeys(new Set(coverage.flatFilledItems.map((i) => i.keyPath)));
  };

  const clearAllFilled = () => {
    setSelectedKeys(new Set());
  };

  const handleConfirmApply = () => {
    if (!parseResult) return;
    const dryRun = applyExternalReportToDoc(report, parseResult.sections, {
      mode: applyMode,
      selectedKeys,
      editedValues,
      localGoals: parseResult.localGoals,
      includeLocalGoals,
    });

    onApply(
      (prev) =>
        applyExternalReportToDoc(prev, parseResult.sections, {
          mode: applyMode,
          selectedKeys,
          editedValues,
          localGoals: parseResult.localGoals,
          includeLocalGoals,
        }).nextReport,
      {
        appliedCount: dryRun.appliedCount,
        skippedExistingCount: dryRun.skippedExistingCount,
        goalsAddedCount: dryRun.goalsAddedCount,
      }
    );

    resetState();
    onClose();
  };

  const methodLabel =
    parseResult?.method === 'ai_and_rules'
      ? 'Yapay Zekâ + Kural Tabanlı'
      : parseResult?.method === 'ai'
      ? 'Yapay Zekâ Eşleştirme'
      : 'Kural Tabanlı Eşleştirme';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="external-report-modal-title"
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 bg-slate-50/70">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
              <FileUp size={18} />
            </div>
            <div className="min-w-0">
              <h3
                id="external-report-modal-title"
                className="text-sm font-bold text-slate-900 truncate"
              >
                Dışarıdan Yıllık Okul Raporu Ekle
              </h3>
              <p className="text-xs text-slate-500 truncate">
                Mevcut Word (.docx/.doc), PDF veya Excel raporunu yükleyin; 10 standart başlığa otomatik eşleştirilsin.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isUploading}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer disabled:opacity-50"
            aria-label="Kapat"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {errorMessage && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 flex items-start gap-2.5 text-xs text-rose-800">
              <AlertCircle size={16} className="text-rose-600 shrink-0 mt-0.5" />
              <div>{errorMessage}</div>
            </div>
          )}

          {!parseResult ? (
            /* STEP 1: FILE UPLOAD */
            <div className="space-y-4">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => !isUploading && fileInputRef.current?.click()}
                className={`rounded-2xl border-2 border-dashed p-10 text-center transition-all cursor-pointer ${
                  isDragging
                    ? 'border-blue-500 bg-blue-50/70'
                    : 'border-slate-300 bg-slate-50/60 hover:border-blue-400 hover:bg-blue-50/30'
                } ${isUploading ? 'pointer-events-none opacity-80' : ''}`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".docx,.doc,.pdf,.xlsx,.xls,.csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
                {isUploading ? (
                  <div className="flex flex-col items-center gap-3">
                    <Loader2 size={34} className="text-blue-600 animate-spin" />
                    <div className="text-sm font-bold text-slate-900">
                      Rapor metni ayrıştırılıyor ve 10 başlığa eşleştiriliyor...
                    </div>
                    <p className="text-xs text-slate-500 max-w-md">
                      Belgedeki veriler okunup standart alt alanlara yerleştiriliyor. Onayınız olmadan mevcut raporunuz değiştirilmez.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-center text-blue-600">
                      <Upload size={22} />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-slate-900">
                        Rapor dosyasını buraya sürükleyin veya seçmek için tıklayın
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        Desteklenen formatlar: Word (.docx, .doc), PDF (.pdf), Excel (.xlsx, .xls, .csv) · Maks. 15 MB
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-slate-700">
                        <FileText size={13} className="text-blue-600" /> Word (.docx / .doc)
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-slate-700">
                        <FileText size={13} className="text-rose-600" /> PDF (.pdf)
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-slate-700">
                        <FileSpreadsheet size={13} className="text-emerald-600" /> Excel (.xlsx / .xls)
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2 text-xs text-slate-600">
                <div className="font-bold text-slate-800 flex items-center gap-1.5">
                  <Info size={14} className="text-blue-600" /> Nasıl Çalışır?
                </div>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    Okulunuzda önceden hazırlanan faaliyet, öz değerlendirme veya ARİF şablon raporları otomatik ayrıştırılır.
                  </li>
                  <li>
                    Doldurulan ve boş kalan tüm alanlar rapora aktarılmadan önce önizleme ekranında size sunulur; her alanı düzenleyebilir veya seçimden çıkarabilirsiniz.
                  </li>
                  <li>
                    Kişisel veriler (TCKN, telefon, e-posta vb.) analiz öncesi maskelenir ve mevcut verileriniz varsayılan olarak korunur.
                  </li>
                </ul>
              </div>
            </div>
          ) : (
            /* STEP 2: PREVIEW & CONFIRMATION */
            coverage && (
              <div className="space-y-4">
                {/* File + Coverage Summary Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                    <div className="text-[11px] font-semibold text-emerald-800">Otomatik Doldurulan</div>
                    <div className="text-lg font-bold text-emerald-950 tabular-nums mt-0.5">
                      {coverage.filledCount} <span className="text-xs font-medium text-emerald-700">/ {coverage.totalFields} alan</span>
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div className="text-[11px] font-semibold text-slate-600">Boş Kalan Alan</div>
                    <div className="text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                      {coverage.emptyCount} <span className="text-xs font-medium text-slate-500">/ {coverage.totalFields} alan</span>
                    </div>
                  </div>
                  <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3">
                    <div className="text-[11px] font-semibold text-blue-800">Kapsanan Başlık</div>
                    <div className="text-lg font-bold text-blue-950 tabular-nums mt-0.5">
                      {coverage.coveredSectionsCount} <span className="text-xs font-medium text-blue-700">/ 10 başlık</span>
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-3">
                    <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                      <Sparkles size={12} className="text-indigo-600" /> Eşleştirme
                    </div>
                    <div className="text-xs font-bold text-slate-900 mt-1 truncate" title={methodLabel}>
                      {methodLabel}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate mt-0.5" title={parseResult.fileName}>
                      {parseResult.fileName}
                    </div>
                  </div>
                </div>

                {parseResult.aiWarning && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 flex items-start gap-2 text-xs text-amber-900">
                    <AlertTriangle size={15} className="text-amber-600 shrink-0 mt-0.5" />
                    <span>{parseResult.aiWarning}</span>
                  </div>
                )}

                {parseResult.summaryNote && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 text-xs text-slate-700">
                    <span className="font-semibold text-slate-900">Analiz Özeti: </span>
                    {parseResult.summaryNote}
                  </div>
                )}

                {/* Controls: Apply Mode + Preview Tabs */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-b border-slate-200 pb-3">
                  <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setPreviewTab('filled')}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                        previewTab === 'filled'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Doldurulan Alanlar ({coverage.filledCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewTab('empty')}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                        previewTab === 'empty'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Boş Kalanlar ({coverage.emptyCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewTab('overview')}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                        previewTab === 'overview'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      10 Başlık Dağılımı
                    </button>
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-500 font-medium">Aktarım Modu:</span>
                    <select
                      value={applyMode}
                      onChange={(e) => setApplyMode(e.target.value as 'fill_empty' | 'overwrite')}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="fill_empty">Yalnızca Boş Alanları Doldur (Mevcutları Koru)</option>
                      <option value="overwrite">Seçili Tüm Alanların Üzerine Yaz</option>
                    </select>
                  </div>
                </div>

                {/* Tab 1: Filled Fields (Editable & Selectable) */}
                {previewTab === 'filled' && (
                  <div className="space-y-4">
                    {coverage.filledCount === 0 ? (
                      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-6 text-center space-y-2">
                        <AlertTriangle size={24} className="text-amber-600 mx-auto" />
                        <div className="text-sm font-bold text-slate-900">
                          Standart başlıklarla eşleşen alan bulunamadı
                        </div>
                        <p className="text-xs text-slate-600 max-w-md mx-auto">
                          Yüklenen dosya metin olarak ayrıştırıldı ancak 10 standart başlığa doğrudan eşleşen bölüm tespit edilemedi. Daha düzenli başlıklar içeren bir Word/Excel dosyası deneyebilirsiniz.
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-600">
                            Seçili alan sayısı: <strong className="text-slate-900 tabular-nums">{selectedKeys.size}</strong> / {coverage.filledCount}
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={selectAllFilled}
                              className="text-blue-600 hover:text-blue-800 font-semibold cursor-pointer"
                            >
                              Tümünü Seç
                            </button>
                            <span className="text-slate-300">|</span>
                            <button
                              type="button"
                              onClick={clearAllFilled}
                              className="text-slate-500 hover:text-slate-800 font-semibold cursor-pointer"
                            >
                              Seçimi Temizle
                            </button>
                          </div>
                        </div>

                        {coverage.perSection
                          .filter((s) => s.filledFields.length > 0)
                          .map((sec) => (
                            <div
                              key={sec.sectionId}
                              className="rounded-xl border border-slate-200 overflow-hidden"
                            >
                              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-slate-900">
                                  {sec.order}. {sec.title}
                                </span>
                                <span className="text-[11px] font-semibold text-emerald-700 tabular-nums">
                                  {sec.filledFields.length} / 8 alan dolduruldu
                                </span>
                              </div>
                              <div className="divide-y divide-slate-100">
                                {sec.filledFields.map((item) => {
                                  const isChecked = selectedKeys.has(item.keyPath);
                                  const willSkip =
                                    isChecked && applyMode === 'fill_empty' && item.hasExistingValue;
                                  return (
                                    <div
                                      key={item.keyPath}
                                      className={`p-3.5 space-y-2 ${
                                        !isChecked ? 'bg-slate-50/50 opacity-65' : 'bg-white'
                                      }`}
                                    >
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                                          <input
                                            type="checkbox"
                                            checked={isChecked}
                                            onChange={() => toggleKey(item.keyPath)}
                                            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                          />
                                          {item.fieldLabel}
                                        </label>
                                        {item.hasExistingValue && (
                                          <span
                                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${
                                              willSkip
                                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                                : 'bg-blue-50 text-blue-800 border-blue-200'
                                            }`}
                                          >
                                            {willSkip
                                              ? 'Raporda mevcut veri var — korunacak'
                                              : 'Mevcut verinin üzerine yazılacak'}
                                          </span>
                                        )}
                                      </div>
                                      <textarea
                                        rows={2}
                                        value={editedValues[item.keyPath] ?? item.extractedValue}
                                        onChange={(e) =>
                                          setEditedValues((prev) => ({
                                            ...prev,
                                            [item.keyPath]: e.target.value,
                                          }))
                                        }
                                        disabled={!isChecked}
                                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100"
                                      />
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          ))}

                        {parseResult.localGoals && parseResult.localGoals.length > 0 && (
                          <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-2.5">
                            <label className="flex items-center justify-between gap-2 cursor-pointer">
                              <span className="inline-flex items-center gap-2 text-xs font-bold text-indigo-950">
                                <input
                                  type="checkbox"
                                  checked={includeLocalGoals}
                                  onChange={(e) => setIncludeLocalGoals(e.target.checked)}
                                  className="rounded border-indigo-300 text-indigo-600 focus:ring-indigo-500"
                                />
                                <Target size={14} className="text-indigo-600" />
                                Belgede Tespit Edilen Yerel Gelişim Hedefleri ({parseResult.localGoals.length})
                              </span>
                            </label>
                            <ul className="space-y-1.5 pl-6 text-xs text-slate-700 list-disc">
                              {parseResult.localGoals.map((g, idx) => (
                                <li key={`${g.title}_${idx}`}>
                                  <span className="font-semibold text-slate-900">{g.title}</span>
                                  {g.target ? <span className="text-slate-600"> — Hedef: {g.target}</span> : null}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* Tab 2: Empty Fields */}
                {previewTab === 'empty' && (
                  <div className="space-y-3">
                    <p className="text-xs text-slate-600">
                      Aşağıdaki alt alanlar için yüklenen belgede eşleşen bilgi bulunamadı; aktarım sonrasında dilerseniz manuel olarak doldurabilirsiniz.
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {coverage.perSection
                        .filter((s) => s.emptyFields.length > 0)
                        .map((sec) => (
                          <div
                            key={sec.sectionId}
                            className="rounded-xl border border-slate-200 p-3.5 space-y-2 bg-white"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-slate-900">
                                {sec.order}. {sec.title}
                              </span>
                              <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                                {sec.emptyFields.length} boş
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {sec.emptyFields.map((ef) => (
                                <span
                                  key={ef.keyPath}
                                  className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[11px] text-slate-600"
                                >
                                  {ef.fieldLabel}
                                </span>
                              ))}
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {/* Tab 3: 10-Section Overview */}
                {previewTab === 'overview' && (
                  <div className="rounded-xl border border-slate-200 overflow-hidden">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                          <th className="py-2.5 px-3.5 font-semibold">Başlık</th>
                          <th className="py-2.5 px-3.5 font-semibold text-right">Doldurulan</th>
                          <th className="py-2.5 px-3.5 font-semibold text-right">Boş Kalan</th>
                          <th className="py-2.5 px-3.5 font-semibold w-36">Kapsam</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {coverage.perSection.map((sec) => {
                          const pct = Math.round((sec.filledFields.length / 8) * 100);
                          return (
                            <tr key={sec.sectionId} className="hover:bg-slate-50/70">
                              <td className="py-2.5 px-3.5 font-medium text-slate-900">
                                {sec.order}. {sec.title}
                              </td>
                              <td className="py-2.5 px-3.5 text-right font-semibold text-emerald-700 tabular-nums">
                                {sec.filledFields.length}
                              </td>
                              <td className="py-2.5 px-3.5 text-right text-slate-500 tabular-nums">
                                {sec.emptyFields.length}
                              </td>
                              <td className="py-2.5 px-3.5">
                                <div className="flex items-center gap-2">
                                  <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                    <div
                                      className={`h-full rounded-full ${
                                        pct >= 60
                                          ? 'bg-emerald-500'
                                          : pct > 0
                                          ? 'bg-blue-500'
                                          : 'bg-slate-300'
                                      }`}
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                  <span className="text-[11px] font-semibold text-slate-600 tabular-nums w-8 text-right">
                                    %{pct}
                                  </span>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
          <div>
            {parseResult && (
              <button
                type="button"
                onClick={resetState}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <RotateCcw size={13} /> Başka Dosya Yükle
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClose}
              disabled={isUploading}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
            >
              Vazgeç
            </button>
            {parseResult && (
              <button
                type="button"
                onClick={handleConfirmApply}
                disabled={
                  effectiveApplyCount === 0 &&
                  !(includeLocalGoals && (parseResult.localGoals?.length || 0) > 0)
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <CheckCircle2 size={14} />
                Onayla ve Rapora Aktar ({effectiveApplyCount} alan)
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
