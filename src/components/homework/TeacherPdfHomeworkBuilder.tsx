import React, { useState } from 'react';
import {
  Upload,
  FileText,
  Plus,
  Trash2,
  MapPin,
  CheckCircle,
  ListChecks,
  Type,
  ArrowLeftRight,
  Sparkles,
  X,
  Loader2
} from 'lucide-react';
import {
  PdfFieldType,
  PdfInteractiveField,
  PdfMatchingPair
} from '../../types/pdfHomework';
import { inspectLocalPdfFile } from '../../utils/pdfHomeworkStore';
import { PdfPageCanvasViewer } from './PdfPageCanvasViewer';

export interface LocalPdfDraft {
  bytes: Uint8Array;
  fileName: string;
  fileSize: number;
  pageCount: number;
}

interface TeacherPdfHomeworkBuilderProps {
  pdfDraft: LocalPdfDraft | null;
  onPdfDraftChange: (draft: LocalPdfDraft | null) => void;
  fields: PdfInteractiveField[];
  onFieldsChange: (next: PdfInteractiveField[]) => void;
  onErrorToast?: (msg: string) => void;
  onSuccessToast?: (msg: string) => void;
  maxSizeMb?: number;
  maxPages?: number;
}

const OPTION_PRESETS: Record<'4' | '5', string[]> = {
  '4': ['A', 'B', 'C', 'D'],
  '5': ['A', 'B', 'C', 'D', 'E'],
};

const formatBytes = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const createId = (prefix: string) =>
  `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

export const TeacherPdfHomeworkBuilder: React.FC<TeacherPdfHomeworkBuilderProps> = ({
  pdfDraft,
  onPdfDraftChange,
  fields,
  onFieldsChange,
  onErrorToast,
  onSuccessToast,
  maxSizeMb = 15,
  maxPages,
}) => {
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [isReadingPdf, setIsReadingPdf] = useState<boolean>(false);
  const [pinningFieldId, setPinningFieldId] = useState<string | null>(null);
  const [activeFieldId, setActiveFieldId] = useState<string | null>(null);

  // Quick bulk optical answer key state
  const [showBulkMcq, setShowBulkMcq] = useState<boolean>(false);
  const [bulkCount, setBulkCount] = useState<number>(10);
  const [bulkOptionSet, setBulkOptionSet] = useState<'4' | '5'>('4');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsReadingPdf(true);
    try {
      const inspected = await inspectLocalPdfFile(file, { maxSizeMb, maxPages });
      onPdfDraftChange(inspected);
      setCurrentPage(1);
      setPinningFieldId(null);
      onSuccessToast?.(`${inspected.fileName} (${inspected.pageCount} sayfa) yüklendi.`);
    } catch (err: any) {
      onErrorToast?.(err?.message || 'PDF dosyası okunamadı.');
    } finally {
      setIsReadingPdf(false);
    }
  };

  const reindexFields = (list: PdfInteractiveField[]): PdfInteractiveField[] =>
    list.map((f, idx) => ({ ...f, order: idx + 1 }));

  const addField = (type: PdfFieldType) => {
    const nextNum = fields.length + 1;
    const base: PdfInteractiveField = {
      id: createId('pf'),
      order: nextNum,
      pageNumber: currentPage,
      type,
      label:
        type === 'coktanSecmeli'
          ? `Soru ${nextNum}`
          : type === 'bosluk'
            ? `Boşluk ${nextNum}`
            : `Eşleştirme ${nextNum}`,
    };

    if (type === 'coktanSecmeli') {
      base.options = ['A', 'B', 'C', 'D'];
      base.correctOption = '';
    } else if (type === 'bosluk') {
      base.correctAnswer = '';
    } else if (type === 'eslestirme') {
      base.pairs = [
        { id: createId('pair'), left: '1.', right: '' },
        { id: createId('pair'), left: '2.', right: '' },
        { id: createId('pair'), left: '3.', right: '' },
      ];
    }

    const updated = reindexFields([...fields, base]);
    onFieldsChange(updated);
    setActiveFieldId(base.id);
  };

  const addBulkMcqFields = () => {
    const safeCount = Math.max(1, Math.min(50, Number(bulkCount) || 5));
    const opts = OPTION_PRESETS[bulkOptionSet];
    const startNum = fields.length + 1;
    const added: PdfInteractiveField[] = Array.from({ length: safeCount }, (_, idx) => ({
      id: createId(`mcq_${idx}`),
      order: startNum + idx,
      pageNumber: currentPage,
      type: 'coktanSecmeli',
      label: `Soru ${startNum + idx}`,
      options: [...opts],
      correctOption: '',
    }));
    onFieldsChange(reindexFields([...fields, ...added]));
    setShowBulkMcq(false);
    onSuccessToast?.(`${safeCount} adet çoktan seçmeli yanıt alanı eklendi.`);
  };

  const updateField = (fieldId: string, patch: Partial<PdfInteractiveField>) => {
    onFieldsChange(fields.map((f) => (f.id === fieldId ? { ...f, ...patch } : f)));
  };

  const removeField = (fieldId: string) => {
    if (pinningFieldId === fieldId) setPinningFieldId(null);
    if (activeFieldId === fieldId) setActiveFieldId(null);
    onFieldsChange(reindexFields(fields.filter((f) => f.id !== fieldId)));
  };

  const updateMatchingPair = (
    fieldId: string,
    pairId: string,
    patch: Partial<PdfMatchingPair>
  ) => {
    const target = fields.find((f) => f.id === fieldId);
    if (!target) return;
    const nextPairs = (target.pairs || []).map((p) =>
      p.id === pairId ? { ...p, ...patch } : p
    );
    updateField(fieldId, { pairs: nextPairs });
  };

  const addMatchingPair = (fieldId: string) => {
    const target = fields.find((f) => f.id === fieldId);
    if (!target) return;
    const curr = target.pairs || [];
    updateField(fieldId, {
      pairs: [...curr, { id: createId('pair'), left: `${curr.length + 1}.`, right: '' }],
    });
  };

  const removeMatchingPair = (fieldId: string, pairId: string) => {
    const target = fields.find((f) => f.id === fieldId);
    if (!target) return;
    updateField(fieldId, {
      pairs: (target.pairs || []).filter((p) => p.id !== pairId),
    });
  };

  const handlePlacePin = ({
    pageNumber,
    pinX,
    pinY,
  }: {
    pageNumber: number;
    pinX: number;
    pinY: number;
  }) => {
    if (!pinningFieldId) return;
    updateField(pinningFieldId, { pageNumber, pinX, pinY });
    setPinningFieldId(null);
  };

  const fieldTypeMeta: Record<PdfFieldType, { label: string; badgeClass: string }> = {
    coktanSecmeli: { label: 'Çoktan Seçmeli', badgeClass: 'bg-blue-50 text-blue-700 border-blue-200' },
    bosluk: { label: 'Boşluk Doldurma', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    eslestirme: { label: 'Eşleştirme', badgeClass: 'bg-purple-50 text-purple-700 border-purple-200' },
  };

  return (
    <div className="space-y-5 pt-6 border-t border-gray-100 border-dashed">
      {/* PDF Upload Dropzone / Summary */}
      {!pdfDraft ? (
        <label className="relative flex flex-col items-center justify-center w-full h-36 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-300 hover:border-orange-400 hover:bg-orange-50/40 transition-all cursor-pointer group">
          {isReadingPdf ? (
            <>
              <Loader2 className="text-orange-500 animate-spin mb-2" size={28} />
              <span className="text-sm font-bold text-orange-700">PDF dosyası inceleniyor...</span>
            </>
          ) : (
            <>
              <Upload className="text-gray-400 group-hover:text-orange-500 mb-2" size={28} />
              <span className="text-sm font-bold text-gray-700 group-hover:text-orange-700">
                PDF dosyasını yükle (.pdf)
              </span>
              <span className="text-[11px] text-gray-400 font-medium mt-1">
                Maksimum {maxSizeMb} MB{maxPages ? ` / ${maxPages} sayfa` : ''} · Yükledikten sonra önizleyip etkileşimli yanıt alanları ekleyebilirsiniz
              </span>
            </>
          )}
          <input
            type="file"
            accept=".pdf,application/pdf"
            onChange={handleFileChange}
            disabled={isReadingPdf}
            className="hidden"
          />
        </label>
      ) : (
        <div className="space-y-5">
          {/* Loaded PDF File Info Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-emerald-50/80 border border-emerald-200 px-4 py-3 rounded-xl">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <FileText size={18} />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-emerald-950 truncate flex items-center gap-1.5">
                  <CheckCircle size={15} className="text-emerald-600 shrink-0" />
                  <span className="truncate">{pdfDraft.fileName}</span>
                </div>
                <div className="text-[11px] font-semibold text-emerald-700 tabular-nums">
                  {pdfDraft.pageCount} Sayfa · {formatBytes(pdfDraft.fileSize)} · {fields.length} Etkileşimli Alan
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <label className="px-3 py-1.5 rounded-lg bg-white border border-emerald-200 text-emerald-800 hover:bg-emerald-100 text-xs font-bold cursor-pointer transition-colors">
                PDF Değiştir
                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  onPdfDraftChange(null);
                  setPinningFieldId(null);
                  setCurrentPage(1);
                }}
                className="p-1.5 rounded-lg bg-white border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                title="PDF dosyasını kaldır"
              >
                <X size={15} />
              </button>
            </div>
          </div>

          {/* Split Preview + Interactive Answer Key Builder */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            {/* Left: Live PDF Preview */}
            <div className="xl:col-span-7 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                  PDF Önizleme
                </span>
                {pinningFieldId && (
                  <button
                    type="button"
                    onClick={() => setPinningFieldId(null)}
                    className="text-xs font-bold text-orange-700 bg-orange-50 border border-orange-200 px-2.5 py-1 rounded-lg hover:bg-orange-100 cursor-pointer"
                  >
                    İşaretlemeyi İptal Et
                  </button>
                )}
              </div>
              <PdfPageCanvasViewer
                pdfBytes={pdfDraft.bytes}
                currentPage={currentPage}
                onPageChange={setCurrentPage}
                fields={fields}
                activeFieldId={pinningFieldId || activeFieldId}
                onSelectField={(fid) => setActiveFieldId(fid)}
                pinPlacementMode={Boolean(pinningFieldId)}
                onPlacePin={handlePlacePin}
                accent="orange"
                maxHeightClass="max-h-[620px]"
              />
            </div>

            {/* Right: Interactive Answer Fields Editor */}
            <div className="xl:col-span-5 bg-gray-50 rounded-2xl border border-gray-200 p-4 space-y-4">
              <div className="space-y-1">
                <h4 className="text-sm font-black text-gray-900">
                  Etkileşimli Yanıt Alanları (İsteğe Bağlı)
                </h4>
                <p className="text-[11px] font-medium text-gray-500 leading-relaxed">
                  Öğrencinin PDF’i incelerken aynı ekranda yanıtlayabileceği çoktan seçmeli şık anahtarı, boşluk doldurma veya eşleştirme alanları ekleyin.
                </p>
              </div>

              {/* Quick Add Buttons */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => addField('coktanSecmeli')}
                  className="px-2.5 py-2 rounded-xl bg-white border border-blue-200 text-blue-700 hover:bg-blue-50 text-[11px] font-bold flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer"
                >
                  <ListChecks size={16} />
                  <span>Çoktan Seçmeli</span>
                </button>
                <button
                  type="button"
                  onClick={() => addField('bosluk')}
                  className="px-2.5 py-2 rounded-xl bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-50 text-[11px] font-bold flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer"
                >
                  <Type size={16} />
                  <span>Boşluk Doldur</span>
                </button>
                <button
                  type="button"
                  onClick={() => addField('eslestirme')}
                  className="px-2.5 py-2 rounded-xl bg-white border border-purple-200 text-purple-700 hover:bg-purple-50 text-[11px] font-bold flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer"
                >
                  <ArrowLeftRight size={16} />
                  <span>Eşleştirme</span>
                </button>
              </div>

              {/* Bulk Optical Answer Key Generator */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowBulkMcq((v) => !v)}
                  className="w-full py-2 px-3 rounded-xl bg-orange-50 hover:bg-orange-100 border border-orange-200 text-orange-800 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Sparkles size={14} />
                  Hızlı Toplu Şık Anahtarı Ekle (Örn: 10 Soru)
                </button>

                {showBulkMcq && (
                  <div className="mt-2 p-3 bg-white rounded-xl border border-orange-200 space-y-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                          Soru Sayısı
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={50}
                          value={bulkCount}
                          onChange={(e) => setBulkCount(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-gray-200 text-xs font-bold text-gray-800 bg-gray-50 focus:bg-white focus:border-orange-500 outline-none tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                          Şık Sayısı
                        </label>
                        <select
                          value={bulkOptionSet}
                          onChange={(e) => setBulkOptionSet(e.target.value as '4' | '5')}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-gray-200 text-xs font-bold text-gray-800 bg-gray-50 focus:bg-white focus:border-orange-500 outline-none cursor-pointer"
                        >
                          <option value="4">4 Şık (A - D)</option>
                          <option value="5">5 Şık (A - E)</option>
                        </select>
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowBulkMcq(false)}
                        className="px-3 py-1.5 rounded-lg bg-gray-100 text-gray-600 text-xs font-bold cursor-pointer"
                      >
                        İptal
                      </button>
                      <button
                        type="button"
                        onClick={addBulkMcqFields}
                        className="px-3.5 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold cursor-pointer"
                      >
                        Ekle
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Fields List */}
              {fields.length === 0 ? (
                <div className="p-5 bg-white rounded-xl border border-dashed border-gray-200 text-center space-y-1">
                  <p className="text-xs font-bold text-gray-600">Henüz etkileşimli alan eklenmedi</p>
                  <p className="text-[11px] text-gray-400">
                    Alan eklemeden atarsanız öğrenci PDF’i inceleyip tamamlandı olarak işaretleyebilir.
                  </p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[430px] overflow-y-auto pr-1">
                  {fields.map((field) => {
                    const meta = fieldTypeMeta[field.type];
                    const isPinning = pinningFieldId === field.id;
                    const isActive = activeFieldId === field.id;
                    const hasPin = typeof field.pinX === 'number' && typeof field.pinY === 'number';

                    return (
                      <div
                        key={field.id}
                        onClick={() => {
                          setActiveFieldId(field.id);
                          if (field.pageNumber && field.pageNumber !== currentPage) {
                            setCurrentPage(field.pageNumber);
                          }
                        }}
                        className={`bg-white p-3.5 rounded-xl border transition-all space-y-2.5 ${
                          isPinning
                            ? 'border-orange-500 ring-2 ring-orange-200'
                            : isActive
                              ? 'border-gray-400 shadow-xs'
                              : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        {/* Field Header */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="w-6 h-6 rounded-lg bg-gray-900 text-white text-[11px] font-black flex items-center justify-center shrink-0 tabular-nums">
                              {field.order}
                            </span>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${meta.badgeClass}`}>
                              {meta.label}
                            </span>
                            <span className="text-[10px] font-bold text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded tabular-nums">
                              S.{field.pageNumber || 1}
                            </span>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (field.pageNumber && field.pageNumber !== currentPage) {
                                  setCurrentPage(field.pageNumber);
                                }
                                setPinningFieldId(isPinning ? null : field.id);
                              }}
                              title={
                                hasPin
                                  ? 'PDF sayfasındaki işareti yeniden konumlandır'
                                  : 'PDF sayfasında sorunun yerini işaretle'
                              }
                              className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 border transition-colors cursor-pointer ${
                                isPinning
                                  ? 'bg-orange-500 text-white border-orange-500'
                                  : hasPin
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-orange-50 hover:text-orange-700'
                              }`}
                            >
                              <MapPin size={11} />
                              {isPinning ? 'Tıkla...' : hasPin ? 'İşaretli' : 'İşaretle'}
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                removeField(field.id);
                              }}
                              className="p-1 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                              title="Alanı Sil"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>

                        {/* Label + Page Row */}
                        <div className="grid grid-cols-12 gap-2">
                          <input
                            type="text"
                            value={field.label}
                            onChange={(e) => updateField(field.id, { label: e.target.value })}
                            placeholder="Soru başlığı / yönerge"
                            className="col-span-9 px-2.5 py-1.5 rounded-lg bg-gray-50 border border-gray-200 text-xs font-semibold text-gray-800 outline-none focus:bg-white focus:border-orange-500"
                          />
                          <select
                            value={field.pageNumber || 1}
                            onChange={(e) => {
                              const p = Number(e.target.value);
                              updateField(field.id, { pageNumber: p });
                              setCurrentPage(p);
                            }}
                            title="Bağlı PDF Sayfası"
                            className="col-span-3 px-2 py-1.5 rounded-lg bg-gray-50 border border-gray-200 text-xs font-bold text-gray-700 outline-none focus:bg-white focus:border-orange-500 cursor-pointer"
                          >
                            {Array.from({ length: Math.max(1, pdfDraft.pageCount) }, (_, i) => i + 1).map((p) => (
                              <option key={p} value={p}>
                                S.{p}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Type-Specific Key Editor */}
                        {field.type === 'coktanSecmeli' && (
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-bold text-gray-500 uppercase">
                                Doğru Şık Anahtarı:
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  const hasE = (field.options || []).includes('E');
                                  updateField(field.id, {
                                    options: hasE ? ['A', 'B', 'C', 'D'] : ['A', 'B', 'C', 'D', 'E'],
                                    correctOption: hasE && field.correctOption === 'E' ? '' : field.correctOption,
                                  });
                                }}
                                className="text-[10px] font-bold text-blue-600 hover:underline cursor-pointer"
                              >
                                {(field.options || []).includes('E') ? '4 Şık (A-D)' : '+ E Şıkkı'}
                              </button>
                            </div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {(field.options || ['A', 'B', 'C', 'D']).map((opt) => {
                                const selected = field.correctOption === opt;
                                return (
                                  <button
                                    key={opt}
                                    type="button"
                                    onClick={() =>
                                      updateField(field.id, { correctOption: selected ? '' : opt })
                                    }
                                    className={`w-9 h-8 rounded-lg font-black text-xs border transition-colors cursor-pointer ${
                                      selected
                                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                                        : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-blue-50 hover:border-blue-300'
                                    }`}
                                  >
                                    {opt}
                                  </button>
                                );
                              })}
                              {!field.correctOption && (
                                <span className="text-[10px] text-amber-600 font-semibold ml-1">
                                  Doğru şıkkı seçin
                                </span>
                              )}
                            </div>
                          </div>
                        )}

                        {field.type === 'bosluk' && (
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold text-gray-500 uppercase block">
                              Doğru Cevap (Alternatifler için / kullanabilirsiniz):
                            </label>
                            <input
                              type="text"
                              value={field.correctAnswer || ''}
                              onChange={(e) => updateField(field.id, { correctAnswer: e.target.value })}
                              placeholder="Örn: Ankara veya güneş / Güneş"
                              className="w-full px-2.5 py-1.5 rounded-lg bg-emerald-50/40 border border-emerald-200 text-xs font-semibold text-gray-800 outline-none focus:bg-white focus:border-emerald-500"
                            />
                          </div>
                        )}

                        {field.type === 'eslestirme' && (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-bold text-gray-500 uppercase">
                                Eşleştirme Çiftleri (Sol → Doğru Sağ Karşılık)
                              </span>
                              <button
                                type="button"
                                onClick={() => addMatchingPair(field.id)}
                                className="text-[10px] font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 px-2 py-0.5 rounded-md flex items-center gap-0.5 cursor-pointer"
                              >
                                <Plus size={11} /> Çift Ekle
                              </button>
                            </div>
                            <div className="space-y-1.5">
                              {(field.pairs || []).map((pair) => (
                                <div key={pair.id} className="flex items-center gap-1.5">
                                  <input
                                    type="text"
                                    value={pair.left}
                                    onChange={(e) =>
                                      updateMatchingPair(field.id, pair.id, { left: e.target.value })
                                    }
                                    placeholder="Sol (Örn: 1 / Kavram)"
                                    className="flex-1 min-w-0 px-2 py-1.5 rounded-lg bg-gray-50 border border-gray-200 text-xs font-semibold text-gray-800 outline-none focus:bg-white focus:border-purple-500"
                                  />
                                  <span className="text-gray-400 font-bold text-xs">→</span>
                                  <input
                                    type="text"
                                    value={pair.right}
                                    onChange={(e) =>
                                      updateMatchingPair(field.id, pair.id, { right: e.target.value })
                                    }
                                    placeholder="Doğru Karşılık"
                                    className="flex-1 min-w-0 px-2 py-1.5 rounded-lg bg-purple-50/40 border border-purple-200 text-xs font-semibold text-gray-800 outline-none focus:bg-white focus:border-purple-500"
                                  />
                                  {(field.pairs || []).length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => removeMatchingPair(field.id, pair.id)}
                                      className="p-1 text-gray-400 hover:text-red-500 cursor-pointer"
                                      title="Çifti sil"
                                    >
                                      <X size={13} />
                                    </button>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
