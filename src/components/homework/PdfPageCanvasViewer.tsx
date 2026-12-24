import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Loader2,
  FileWarning,
  Maximize2,
  MapPin
} from 'lucide-react';
import { openPdfDocumentFromBytes } from '../../utils/pdfHomeworkStore';
import { PdfInteractiveField } from '../../types/pdfHomework';

interface PdfPageCanvasViewerProps {
  pdfBytes: Uint8Array | null;
  currentPage: number;
  onPageChange: (page: number) => void;
  onTotalPagesLoaded?: (total: number) => void;
  fields?: PdfInteractiveField[];
  activeFieldId?: string | null;
  onSelectField?: (fieldId: string) => void;
  /** When enabled (teacher mode), clicking on the PDF page sets pin coordinates for a field */
  pinPlacementMode?: boolean;
  onPlacePin?: (coords: { pageNumber: number; pinX: number; pinY: number }) => void;
  answeredFieldIds?: Set<string>;
  accent?: 'orange' | 'emerald' | 'blue';
  maxHeightClass?: string;
}

export const PdfPageCanvasViewer: React.FC<PdfPageCanvasViewerProps> = ({
  pdfBytes,
  currentPage,
  onPageChange,
  onTotalPagesLoaded,
  fields = [],
  activeFieldId = null,
  onSelectField,
  pinPlacementMode = false,
  onPlacePin,
  answeredFieldIds,
  accent = 'emerald',
  maxHeightClass = 'max-h-[74vh]',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfDocRef = useRef<any>(null);
  const renderTaskRef = useRef<any>(null);

  const [numPages, setNumPages] = useState<number>(0);
  const [zoom, setZoom] = useState<number>(1);
  const [fitWidthMode, setFitWidthMode] = useState<boolean>(true);
  const [containerWidth, setContainerWidth] = useState<number>(0);
  const [isLoadingDoc, setIsLoadingDoc] = useState<boolean>(false);
  const [isRenderingPage, setIsRenderingPage] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [renderedSize, setRenderedSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 });

  // Track container width for crisp responsive fit-to-width rendering
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateWidth = () => {
      const next = Math.max(260, el.clientWidth - 28);
      setContainerWidth(next);
    };
    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Load PDF document when bytes change
  useEffect(() => {
    let cancelled = false;

    const loadDoc = async () => {
      if (!pdfBytes || pdfBytes.byteLength === 0) {
        pdfDocRef.current = null;
        setNumPages(0);
        setErrorMsg(null);
        return;
      }

      setIsLoadingDoc(true);
      setErrorMsg(null);

      try {
        if (pdfDocRef.current) {
          try {
            await pdfDocRef.current.destroy();
          } catch {
            // ignore
          }
          pdfDocRef.current = null;
        }

        const doc = await openPdfDocumentFromBytes(pdfBytes);
        if (cancelled) {
          try {
            await doc.destroy();
          } catch {
            // ignore
          }
          return;
        }

        pdfDocRef.current = doc;
        setNumPages(doc.numPages);
        onTotalPagesLoaded?.(doc.numPages);
        if (currentPage > doc.numPages) {
          onPageChange(1);
        }
      } catch (err: any) {
        if (!cancelled) {
          console.error('PDF yükleme hatası:', err);
          setErrorMsg(err?.message || 'PDF belgesi görüntülenirken hata oluştu.');
        }
      } finally {
        if (!cancelled) setIsLoadingDoc(false);
      }
    };

    loadDoc();

    return () => {
      cancelled = true;
    };
  }, [pdfBytes]);

  // Cleanup PDF doc on unmount
  useEffect(() => {
    return () => {
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
      }
      if (pdfDocRef.current) {
        try {
          pdfDocRef.current.destroy();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  // Render active page at high DPI
  const renderActivePage = useCallback(async () => {
    const doc = pdfDocRef.current;
    const canvas = canvasRef.current;
    if (!doc || !canvas || numPages === 0) return;

    const safePage = Math.min(Math.max(1, currentPage), numPages);

    if (renderTaskRef.current) {
      try {
        renderTaskRef.current.cancel();
      } catch {
        // ignore
      }
      renderTaskRef.current = null;
    }

    setIsRenderingPage(true);
    try {
      const page = await doc.getPage(safePage);
      const baseViewport = page.getViewport({ scale: 1 });
      const availableW = containerWidth > 0 ? containerWidth : 680;
      const baseFitScale = Math.min(2.2, Math.max(0.5, availableW / baseViewport.width));
      const effectiveScale = fitWidthMode ? baseFitScale * zoom : Math.max(0.5, Math.min(2.5, zoom));

      const cssViewport = page.getViewport({ scale: effectiveScale });
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const renderViewport = page.getViewport({ scale: effectiveScale * dpr });

      canvas.width = Math.floor(renderViewport.width);
      canvas.height = Math.floor(renderViewport.height);
      canvas.style.width = `${Math.floor(cssViewport.width)}px`;
      canvas.style.height = `${Math.floor(cssViewport.height)}px`;

      setRenderedSize({
        width: Math.floor(cssViewport.width),
        height: Math.floor(cssViewport.height),
      });

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const renderTask = page.render({
        canvasContext: ctx,
        viewport: renderViewport,
      });
      renderTaskRef.current = renderTask;
      await renderTask.promise;
      renderTaskRef.current = null;
    } catch (err: any) {
      if (err?.name !== 'RenderingCancelledException') {
        console.error('PDF sayfa çizim hatası:', err);
      }
    } finally {
      setIsRenderingPage(false);
    }
  }, [currentPage, numPages, zoom, fitWidthMode, containerWidth]);

  useEffect(() => {
    renderActivePage();
  }, [renderActivePage]);

  const handleCanvasContainerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!pinPlacementMode || !onPlacePin || renderedSize.width <= 0 || renderedSize.height <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * 100;
    const relY = ((e.clientY - rect.top) / rect.height) * 100;
    const clampedX = Math.max(2, Math.min(98, Number(relX.toFixed(1))));
    const clampedY = Math.max(2, Math.min(98, Number(relY.toFixed(1))));
    onPlacePin({ pageNumber: currentPage, pinX: clampedX, pinY: clampedY });
  };

  const pagePins = fields.filter(
    (f) =>
      (f.pageNumber || 1) === currentPage &&
      typeof f.pinX === 'number' &&
      typeof f.pinY === 'number'
  );

  const accentBadge =
    accent === 'orange'
      ? 'bg-orange-500 text-white border-orange-600'
      : accent === 'blue'
        ? 'bg-blue-600 text-white border-blue-700'
        : 'bg-emerald-600 text-white border-emerald-700';

  const zoomPct = Math.round(zoom * 100);

  return (
    <div className="flex flex-col bg-slate-100/90 rounded-2xl border border-gray-200 overflow-hidden">
      {/* Toolbar */}
      <div className="px-3.5 py-2.5 bg-white border-b border-gray-200 flex flex-wrap items-center justify-between gap-2">
        {/* Page Navigation */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={currentPage <= 1 || numPages === 0}
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
            className="p-1.5 rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
            title="Önceki Sayfa"
          >
            <ChevronLeft size={16} />
          </button>

          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gray-50 border border-gray-200 text-xs font-bold text-gray-700 tabular-nums">
            <span>Sayfa</span>
            <select
              value={currentPage}
              disabled={numPages === 0}
              onChange={(e) => onPageChange(Number(e.target.value))}
              className="bg-transparent font-black text-gray-900 outline-none cursor-pointer"
            >
              {Array.from({ length: Math.max(1, numPages) }, (_, i) => i + 1).map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <span className="text-gray-400">/ {numPages || 1}</span>
          </div>

          <button
            type="button"
            disabled={currentPage >= numPages || numPages === 0}
            onClick={() => onPageChange(Math.min(numPages, currentPage + 1))}
            className="p-1.5 rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
            title="Sonraki Sayfa"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        {/* Zoom Controls */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
            className="p-1.5 rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 cursor-pointer"
            title="Uzaklaştır"
          >
            <ZoomOut size={15} />
          </button>
          <span className="px-2 py-1 text-xs font-bold text-gray-700 tabular-nums min-w-[48px] text-center">
            %{zoomPct}
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
            className="p-1.5 rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 cursor-pointer"
            title="Yakınlaştır"
          >
            <ZoomIn size={15} />
          </button>
          <button
            type="button"
            onClick={() => {
              setFitWidthMode(true);
              setZoom(1);
            }}
            className="px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            title="Genişliğe Sığdır"
          >
            <Maximize2 size={12} /> Sığdır
          </button>
          {zoom !== 1 && (
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="p-1.5 rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 cursor-pointer"
              title="Yakınlaştırmayı Sıfırla"
            >
              <RotateCcw size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Pin mode hint */}
      {pinPlacementMode && (
        <div className="px-3.5 py-2 bg-orange-50 border-b border-orange-200 text-xs font-bold text-orange-800 flex items-center gap-2">
          <MapPin size={14} className="text-orange-600 shrink-0" />
          <span>PDF sayfasında sorunun bulunduğu noktaya tıklayarak işaretçiyi yerleştirebilirsiniz.</span>
        </div>
      )}

      {/* Scrollable Canvas Viewport */}
      <div
        ref={containerRef}
        className={`relative overflow-auto p-3.5 flex flex-col items-center ${maxHeightClass} min-h-[380px]`}
      >
        {isLoadingDoc ? (
          <div className="flex flex-col items-center justify-center py-20 text-gray-500 gap-3">
            <Loader2 size={28} className="animate-spin text-orange-500" />
            <span className="text-xs font-bold">PDF sayfaları hazırlanıyor...</span>
          </div>
        ) : errorMsg ? (
          <div className="flex flex-col items-center justify-center py-16 text-center text-rose-600 gap-2 max-w-sm">
            <FileWarning size={32} />
            <p className="text-sm font-bold">{errorMsg}</p>
          </div>
        ) : !pdfBytes ? (
          <div className="flex flex-col items-center justify-center py-16 text-gray-400 text-xs font-semibold">
            Önizlemek için bir PDF dosyası yükleyin.
          </div>
        ) : (
          <div
            onClick={handleCanvasContainerClick}
            className={`relative bg-white shadow-md rounded-lg border border-gray-200 select-none ${
              pinPlacementMode ? 'cursor-crosshair ring-2 ring-orange-400' : ''
            }`}
            style={{
              width: renderedSize.width > 0 ? `${renderedSize.width}px` : undefined,
              height: renderedSize.height > 0 ? `${renderedSize.height}px` : undefined,
            }}
          >
            <canvas ref={canvasRef} className="block rounded-lg" />

            {isRenderingPage && (
              <div className="absolute inset-0 bg-white/50 flex items-center justify-center rounded-lg pointer-events-none">
                <Loader2 size={24} className="animate-spin text-gray-600" />
              </div>
            )}

            {/* Numbered Interactive Field Pins on Page */}
            {pagePins.map((field) => {
              const isActive = activeFieldId === field.id;
              const isAnswered = answeredFieldIds?.has(field.id);
              return (
                <button
                  key={field.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectField?.(field.id);
                  }}
                  title={`${field.order}. ${field.label}`}
                  style={{
                    left: `${field.pinX}%`,
                    top: `${field.pinY}%`,
                  }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full border-2 font-black text-[11px] flex items-center justify-center shadow-md transition-transform cursor-pointer tabular-nums ${
                    isActive
                      ? `${accentBadge} scale-125 ring-4 ring-white/80 z-20`
                      : isAnswered
                        ? 'bg-emerald-500 text-white border-white z-10 hover:scale-110'
                        : 'bg-gray-900/90 text-white border-white z-10 hover:scale-110'
                  }`}
                >
                  {field.order}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick Page Thumbnails Strip for multi-page PDFs */}
      {numPages > 1 && (
        <div className="px-3.5 py-2 bg-white border-t border-gray-200 flex items-center gap-1.5 overflow-x-auto">
          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mr-1 shrink-0">
            Sayfalar:
          </span>
          {Array.from({ length: numPages }, (_, i) => i + 1).map((p) => {
            const pageFieldCount = fields.filter((f) => (f.pageNumber || 1) === p).length;
            const isCurr = p === currentPage;
            return (
              <button
                key={p}
                type="button"
                onClick={() => onPageChange(p)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors shrink-0 flex items-center gap-1 cursor-pointer tabular-nums ${
                  isCurr
                    ? accent === 'orange'
                      ? 'bg-orange-500 text-white'
                      : accent === 'blue'
                        ? 'bg-blue-600 text-white'
                        : 'bg-emerald-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                <span>{p}</span>
                {pageFieldCount > 0 && (
                  <span
                    className={`text-[9px] px-1 rounded ${
                      isCurr ? 'bg-white/25 text-white' : 'bg-white text-gray-500'
                    }`}
                  >
                    {pageFieldCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
