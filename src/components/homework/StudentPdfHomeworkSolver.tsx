import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileText,
  CheckCircle,
  X,
  Save,
  Send,
  Loader2,
  AlertCircle,
  RotateCcw,
  Check,
  Download
} from 'lucide-react';
import {
  PdfInteractiveField,
  PdfStudentAnswersMap,
  evaluatePdfAnswers
} from '../../types/pdfHomework';
import {
  loadPdfHomeworkBytesFromFirestore,
  triggerPdfDownload
} from '../../utils/pdfHomeworkStore';
import { PdfPageCanvasViewer } from './PdfPageCanvasViewer';

interface StudentPdfHomeworkSolverProps {
  assignment: any;
  activeSchoolId?: string | null;
  existingProgress?: any;
  isAlim?: boolean;
  onSaveProgress: (payload: {
    completed: boolean;
    remainingIndices: number[];
    deltaCorrect: number;
    correctCount: number;
    incorrectCount: number;
    pdfAnswers: PdfStudentAnswersMap;
    pdfScoreSummary: {
      totalFields: number;
      answeredFields: number;
      gradableCount: number;
      correctCount: number;
      incorrectCount: number;
      unansweredCount: number;
      accuracyPercent: number;
    };
    studentNote?: string;
    totalItems: number;
    answeredCount: number;
    sessionFinished?: boolean;
    sessionSolvedCount?: number;
  }) => Promise<void> | void;
  onClose: () => void;
  showToast?: (msg: string, type?: string) => void;
}

/** Deterministic shuffle per field so right-side options don't jump on re-render */
function deterministicShuffle<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  for (let i = arr.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export const StudentPdfHomeworkSolver: React.FC<StudentPdfHomeworkSolverProps> = ({
  assignment,
  activeSchoolId,
  existingProgress,
  isAlim = true,
  onSaveProgress,
  onClose,
  showToast,
}) => {
  const fields: PdfInteractiveField[] = useMemo(() => {
    const raw = Array.isArray(assignment?.pdfFields)
      ? assignment.pdfFields
      : Array.isArray(assignment?.questions)
        ? assignment.questions
        : [];
    return [...raw].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }, [assignment]);

  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [isLoadingPdf, setIsLoadingPdf] = useState<boolean>(true);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(assignment?.pdfPageCount || 1);

  const [answers, setAnswers] = useState<PdfStudentAnswersMap>(() => {
    if (existingProgress?.pdfAnswers && typeof existingProgress.pdfAnswers === 'object') {
      return { ...existingProgress.pdfAnswers };
    }
    return {};
  });
  const [studentNote, setStudentNote] = useState<string>(existingProgress?.studentNote || '');
  const [fieldFilterMode, setFieldFilterMode] = useState<'all' | 'page'>('all');
  const [activeFieldId, setActiveFieldId] = useState<string | null>(fields[0]?.id || null);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isSubmittedView, setIsSubmittedView] = useState<boolean>(false);

  const fieldCardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Load PDF bytes once
  const loadPdf = async () => {
    if (!assignment?.pdfFileId) {
      setPdfError('Bu ödev için PDF dosya referansı bulunamadı.');
      setIsLoadingPdf(false);
      return;
    }
    setIsLoadingPdf(true);
    setPdfError(null);
    try {
      const bytes = await loadPdfHomeworkBytesFromFirestore(activeSchoolId, assignment.pdfFileId);
      setPdfBytes(bytes);
    } catch (err: any) {
      console.error('Öğrenci PDF yükleme hatası:', err);
      setPdfError(err?.message || 'PDF dosyası yüklenirken bir hata oluştu.');
    } finally {
      setIsLoadingPdf(false);
    }
  };

  useEffect(() => {
    loadPdf();
  }, [assignment?.pdfFileId, activeSchoolId]);

  const grading = useMemo(() => evaluatePdfAnswers(fields, answers), [fields, answers]);

  const answeredFieldIds = useMemo(() => {
    const set = new Set<string>();
    grading.details.forEach((d) => {
      if (d.answered) set.add(d.fieldId);
    });
    return set;
  }, [grading]);

  const visibleFields = useMemo(() => {
    if (fieldFilterMode === 'page') {
      return fields.filter((f) => (f.pageNumber || 1) === currentPage);
    }
    return fields;
  }, [fields, fieldFilterMode, currentPage]);

  const handleSelectPinFromPdf = (fieldId: string) => {
    setActiveFieldId(fieldId);
    setFieldFilterMode('all');
    setTimeout(() => {
      fieldCardRefs.current[fieldId]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  const setFieldValue = (fieldId: string, val: string) => {
    setAnswers((prev) => ({ ...prev, [fieldId]: val }));
  };

  const setMatchingPairAnswer = (fieldId: string, pairId: string, rightVal: string) => {
    setAnswers((prev) => {
      const curr =
        prev[fieldId] && typeof prev[fieldId] === 'object' && !Array.isArray(prev[fieldId])
          ? { ...(prev[fieldId] as Record<string, string>) }
          : {};
      curr[pairId] = rightVal;
      return { ...prev, [fieldId]: curr };
    });
  };

  const buildProgressPayload = (completed: boolean) => {
    const evalRes = evaluatePdfAnswers(fields, answers);
    const totalItems = fields.length > 0 ? fields.length : 1;
    const answeredCount = fields.length > 0 ? evalRes.answeredFields : completed ? 1 : 0;

    // Remaining indices represent unanswered interactive fields (0-based)
    const remainingIndices = completed
      ? []
      : fields
          .map((f, idx) => ({ f, idx }))
          .filter(({ f }) => !evalRes.details.find((d) => d.fieldId === f.id)?.answered)
          .map(({ idx }) => idx);

    const prevCorrect = Number(existingProgress?.correctCount || 0);
    const computedCorrect =
      fields.length > 0
        ? evalRes.gradableCount > 0
          ? evalRes.correctCount
          : answeredCount
        : completed
          ? 1
          : 0;
    const deltaCorrect = completed ? Math.max(0, computedCorrect - prevCorrect) : 0;

    return {
      completed,
      remainingIndices,
      deltaCorrect,
      correctCount: computedCorrect,
      incorrectCount: fields.length > 0 ? evalRes.incorrectCount : 0,
      pdfAnswers: answers,
      pdfScoreSummary: {
        totalFields: evalRes.totalFields,
        answeredFields: evalRes.answeredFields,
        gradableCount: evalRes.gradableCount,
        correctCount: evalRes.correctCount,
        incorrectCount: evalRes.incorrectCount,
        unansweredCount: evalRes.unansweredCount,
        accuracyPercent: evalRes.accuracyPercent,
      },
      studentNote: studentNote.trim(),
      totalItems,
      answeredCount,
      sessionFinished: !completed,
      sessionSolvedCount: answeredCount,
    };
  };

  const handleSaveDraft = async () => {
    setIsSaving(true);
    try {
      await onSaveProgress(buildProgressPayload(false));
      showToast?.('Yanıtlarınız taslak olarak kaydedildi.', 'success');
    } catch {
      showToast?.('Kaydetme sırasında hata oluştu.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCompleteAndSubmit = async () => {
    if (fields.length > 0 && grading.answeredFields === 0) {
      showToast?.('Ödevi göndermeden önce en az bir soruyu yanıtlayın.', 'warning');
      return;
    }
    setIsSaving(true);
    try {
      await onSaveProgress(buildProgressPayload(true));
      setIsSubmittedView(true);
    } catch {
      showToast?.('Ödev gönderilirken hata oluştu.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const accentBtn = isAlim
    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
    : 'bg-blue-600 hover:bg-blue-700 text-white';

  const accentBadge = isAlim
    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
    : 'bg-blue-50 text-blue-700 border-blue-200';

  const progressPct =
    fields.length > 0
      ? Math.round((grading.answeredFields / fields.length) * 100)
      : existingProgress?.completed
        ? 100
        : 0;

  return (
    <div className="max-w-7xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-300 space-y-4">
      {/* Top Bar */}
      <div className="bg-white rounded-3xl border border-gray-200 shadow-sm px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${accentBadge}`}
          >
            <FileText size={20} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md border ${accentBadge}`}>
                PDF Ödev
              </span>
              <span className="text-xs font-bold text-gray-500 tabular-nums">
                {totalPages} Sayfa
              </span>
              {fields.length > 0 && (
                <span className="text-xs font-bold text-gray-700 tabular-nums">
                  · {grading.answeredFields} / {fields.length} Yanıtlandı (%{progressPct})
                </span>
              )}
            </div>
            <h2 className="text-lg font-black text-gray-900 truncate mt-0.5">
              {assignment?.title || 'PDF Ödevi'}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {pdfBytes && (
            <button
              type="button"
              onClick={() => triggerPdfDownload(pdfBytes, assignment?.pdfFileName || assignment?.title || 'odev.pdf')}
              className="px-3 py-2 rounded-xl bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              title="PDF dosyasını indir"
            >
              <Download size={14} /> PDF İndir
            </button>
          )}
          {!isSubmittedView && (
            <button
              type="button"
              disabled={isSaving}
              onClick={handleSaveDraft}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Save size={14} /> Taslağı Kaydet
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <X size={14} /> Kapat
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Crisp High-DPI PDF Viewer */}
        <div className="lg:col-span-7">
          {isLoadingPdf ? (
            <div className="bg-white rounded-3xl border border-gray-200 min-h-[460px] flex flex-col items-center justify-center gap-3 text-gray-500">
              <Loader2 size={32} className="animate-spin text-emerald-600" />
              <p className="text-sm font-bold text-gray-700">PDF ödevi yükleniyor...</p>
              <p className="text-xs text-gray-400">Sayfalar net görüntü için hazırlanıyor.</p>
            </div>
          ) : pdfError ? (
            <div className="bg-white rounded-3xl border border-rose-200 min-h-[380px] p-8 flex flex-col items-center justify-center text-center gap-3">
              <AlertCircle size={36} className="text-rose-500" />
              <p className="text-sm font-bold text-rose-800">{pdfError}</p>
              <button
                type="button"
                onClick={loadPdf}
                className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw size={14} /> Tekrar Dene
              </button>
            </div>
          ) : (
            <PdfPageCanvasViewer
              pdfBytes={pdfBytes}
              currentPage={currentPage}
              onPageChange={setCurrentPage}
              onTotalPagesLoaded={setTotalPages}
              fields={fields}
              activeFieldId={activeFieldId}
              onSelectField={handleSelectPinFromPdf}
              answeredFieldIds={answeredFieldIds}
              accent={isAlim ? 'emerald' : 'blue'}
              maxHeightClass="max-h-[75vh]"
            />
          )}
        </div>

        {/* Right: Interactive Answer Panel */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden flex flex-col max-h-[82vh]">
          <div className="px-5 py-4 border-b border-gray-100 bg-gray-50/70 flex items-center justify-between gap-2 shrink-0">
            <div>
              <h3 className="text-sm font-black text-gray-900">
                {isSubmittedView ? 'Gönderilen Yanıt Özeti' : 'Etkileşimli Cevap Paneli'}
              </h3>
              <p className="text-[11px] font-medium text-gray-500">
                {fields.length > 0
                  ? 'PDF sayfalarını inceleyip yanıtlarınızı aşağıdan girin.'
                  : 'PDF içeriğini inceledikten sonra ödevi tamamlayabilirsiniz.'}
              </p>
            </div>

            {fields.length > 0 && !isSubmittedView && totalPages > 1 && (
              <div className="flex items-center bg-white border border-gray-200 rounded-xl p-0.5 text-[11px] font-bold shrink-0">
                <button
                  type="button"
                  onClick={() => setFieldFilterMode('all')}
                  className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                    fieldFilterMode === 'all' ? 'bg-gray-900 text-white' : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  Tümü ({fields.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFieldFilterMode('page')}
                  className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                    fieldFilterMode === 'page' ? 'bg-gray-900 text-white' : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  S.{currentPage}
                </button>
              </div>
            )}
          </div>

          {/* Scrollable Body */}
          <div className="p-5 overflow-y-auto flex-1 space-y-4">
            {isSubmittedView ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <CheckCircle size={22} />
                  </div>
                  <div>
                    <div className="text-sm font-black text-emerald-950">Ödevin Başarıyla Gönderildi!</div>
                    <div className="text-xs font-semibold text-emerald-800 tabular-nums mt-0.5">
                      {grading.gradableCount > 0
                        ? `Doğru: ${grading.correctCount} · Yanlış: ${grading.incorrectCount} · Doğruluk: %${grading.accuracyPercent}`
                        : 'Yanıtların öğretmenin rapor ekranına kaydedildi.'}
                    </div>
                  </div>
                </div>

                {grading.details.length > 0 && (
                  <div className="space-y-2.5">
                    {grading.details.map((d) => (
                      <div
                        key={d.fieldId}
                        className={`p-3.5 rounded-2xl border text-xs space-y-1 ${
                          d.isCorrect === true
                            ? 'bg-emerald-50/50 border-emerald-200'
                            : d.isCorrect === false
                              ? 'bg-rose-50/50 border-rose-200'
                              : 'bg-gray-50 border-gray-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-black text-gray-900">
                            {d.order}. {d.label}
                          </span>
                          {d.isCorrect === true ? (
                            <span className="text-[10px] font-black text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-md">
                              Doğru
                            </span>
                          ) : d.isCorrect === false ? (
                            <span className="text-[10px] font-black text-rose-700 bg-rose-100 px-2 py-0.5 rounded-md">
                              {d.subTotal ? `${d.subCorrect}/${d.subTotal} Doğru` : 'Yanlış'}
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold text-gray-600 bg-white border border-gray-200 px-2 py-0.5 rounded-md">
                              Kaydedildi
                            </span>
                          )}
                        </div>
                        <div className="text-gray-700 font-semibold">
                          Senin Yanıtın: <span className="text-gray-950">{d.studentDisplay}</span>
                        </div>
                        {d.hasKey && d.isCorrect === false && (
                          <div className="text-emerald-700 font-bold">
                            Doğru Cevap: {d.expectedDisplay}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsSubmittedView(false)}
                    className="flex-1 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold cursor-pointer"
                  >
                    Yanıtları Düzenle
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className={`flex-1 py-2.5 rounded-xl text-xs font-bold cursor-pointer ${accentBtn}`}
                  >
                    Ödev Listesine Dön
                  </button>
                </div>
              </div>
            ) : (
              <>
                {fields.length === 0 ? (
                  <div className="p-5 rounded-2xl bg-gray-50 border border-gray-200 space-y-2">
                    <p className="text-xs font-bold text-gray-800">
                      Bu PDF ödevinde ek soru anahtarı bulunmuyor.
                    </p>
                    <p className="text-xs text-gray-500 leading-relaxed">
                      PDF sayfalarını dikkatlice inceledikten sonra isterseniz aşağıya kısa bir not yazıp ödevi tamamlandı olarak gönderebilirsiniz.
                    </p>
                  </div>
                ) : visibleFields.length === 0 ? (
                  <div className="p-5 rounded-2xl bg-gray-50 border border-dashed border-gray-200 text-center space-y-2">
                    <p className="text-xs font-bold text-gray-600">
                      Sayfa {currentPage} için tanımlı soru yok.
                    </p>
                    <button
                      type="button"
                      onClick={() => setFieldFilterMode('all')}
                      className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
                    >
                      Tüm soruları göster ({fields.length})
                    </button>
                  </div>
                ) : (
                  visibleFields.map((field) => {
                    const isActive = activeFieldId === field.id;
                    const isAnswered = answeredFieldIds.has(field.id);
                    const rawVal = answers[field.id];

                    return (
                      <div
                        key={field.id}
                        ref={(el) => {
                          fieldCardRefs.current[field.id] = el;
                        }}
                        onClick={() => {
                          setActiveFieldId(field.id);
                          if (field.pageNumber && field.pageNumber !== currentPage) {
                            setCurrentPage(field.pageNumber);
                          }
                        }}
                        className={`p-4 rounded-2xl border transition-all space-y-3 ${
                          isActive
                            ? isAlim
                              ? 'border-emerald-400 bg-emerald-50/20 shadow-xs'
                              : 'border-blue-400 bg-blue-50/20 shadow-xs'
                            : isAnswered
                              ? 'border-emerald-200 bg-white'
                              : 'border-gray-200 bg-white hover:border-gray-300'
                        }`}
                      >
                        {/* Question Header */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-6 h-6 rounded-lg text-[11px] font-black flex items-center justify-center shrink-0 tabular-nums ${
                                isAnswered
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-gray-900 text-white'
                              }`}
                            >
                              {isAnswered ? <Check size={12} /> : field.order}
                            </span>
                            <span className="text-xs font-black text-gray-900 truncate">
                              {field.label || `Soru ${field.order}`}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCurrentPage(field.pageNumber || 1);
                            }}
                            className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-gray-100 hover:bg-gray-200 text-gray-600 shrink-0 cursor-pointer tabular-nums"
                            title="İlgili PDF sayfasına git"
                          >
                            Sayfa {field.pageNumber || 1}
                          </button>
                        </div>

                        {/* 1) Çoktan Seçmeli */}
                        {field.type === 'coktanSecmeli' && (
                          <div className="flex items-center gap-2 flex-wrap">
                            {(field.options || ['A', 'B', 'C', 'D']).map((opt) => {
                              const selected = typeof rawVal === 'string' && rawVal === opt;
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setFieldValue(field.id, selected ? '' : opt);
                                  }}
                                  className={`min-w-[44px] h-10 px-3 rounded-xl font-black text-sm border-2 transition-all cursor-pointer ${
                                    selected
                                      ? isAlim
                                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                                        : 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                      : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-gray-400 hover:bg-white'
                                  }`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {/* 2) Boşluk Doldurma */}
                        {field.type === 'bosluk' && (
                          <input
                            type="text"
                            value={typeof rawVal === 'string' ? rawVal : ''}
                            onChange={(e) => setFieldValue(field.id, e.target.value)}
                            placeholder="Cevabınızı buraya yazın..."
                            className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-sm font-semibold text-gray-900 outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
                          />
                        )}

                        {/* 3) Eşleştirme */}
                        {field.type === 'eslestirme' && (() => {
                          const pairs = (field.pairs || []).filter((p) => p.left?.trim() && p.right?.trim());
                          const shuffledRights = deterministicShuffle(
                            Array.from(new Set(pairs.map((p) => p.right.trim()))),
                            `${assignment?.id || 'pdf'}_${field.id}`
                          );
                          const ansMap =
                            rawVal && typeof rawVal === 'object' && !Array.isArray(rawVal)
                              ? (rawVal as Record<string, string>)
                              : {};

                          return (
                            <div className="space-y-2">
                              {pairs.map((pair) => (
                                <div
                                  key={pair.id}
                                  className="grid grid-cols-12 items-center gap-2 bg-gray-50 p-2 rounded-xl border border-gray-100"
                                >
                                  <div className="col-span-5 text-xs font-bold text-gray-800 break-words">
                                    {pair.left}
                                  </div>
                                  <div className="col-span-1 text-center text-gray-400 font-bold text-xs">→</div>
                                  <div className="col-span-6">
                                    <select
                                      value={ansMap[pair.id] || ''}
                                      onChange={(e) =>
                                        setMatchingPairAnswer(field.id, pair.id, e.target.value)
                                      }
                                      className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-gray-200 text-xs font-bold text-gray-800 outline-none focus:border-emerald-500 cursor-pointer"
                                    >
                                      <option value="">Seçiniz...</option>
                                      {shuffledRights.map((rOpt) => (
                                        <option key={rOpt} value={rOpt}>
                                          {rOpt}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>
                              ))}
                            </div>
                          );
                        })()}
                      </div>
                    );
                  })
                )}

                {/* Optional Student Note */}
                <div className="pt-2 space-y-1.5">
                  <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block">
                    Öğretmene Not (İsteğe Bağlı)
                  </label>
                  <textarea
                    rows={2}
                    value={studentNote}
                    onChange={(e) => setStudentNote(e.target.value)}
                    placeholder="Ödevle ilgili eklemek istediğiniz bir not varsa yazabilirsiniz..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-xs font-medium text-gray-800 outline-none focus:bg-white focus:border-emerald-500 resize-none"
                  />
                </div>
              </>
            )}
          </div>

          {/* Sticky Footer Submit */}
          {!isSubmittedView && (
            <div className="p-4 border-t border-gray-100 bg-gray-50/70 shrink-0">
              <button
                type="button"
                disabled={isSaving}
                onClick={handleCompleteAndSubmit}
                className={`w-full py-3.5 rounded-2xl font-black text-sm flex items-center justify-center gap-2 transition-all shadow-sm cursor-pointer disabled:opacity-50 ${accentBtn}`}
              >
                {isSaving ? (
                  <>
                    <Loader2 size={16} className="animate-spin" /> Kaydediliyor...
                  </>
                ) : (
                  <>
                    <Send size={16} />
                    {fields.length > 0 ? 'Ödevi Tamamla ve Gönder' : 'PDF’i İnceledim · Ödevi Tamamla'}
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
