import { collection, doc, getDoc, getDocs, query, setDoc, where, deleteDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { trackFirestoreDelete, trackFirestoreRead, trackFirestoreWrite } from './firebaseUsageTracker';

const MAX_PDF_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB
const CHUNK_CHAR_SIZE = 450_000; // Safe under Firestore 1 MiB document limit

// In-memory cache so re-opening the same PDF homework is instantaneous
const pdfBytesMemoryCache = new Map<string, Uint8Array>();

export const getPdfChunksCollectionName = (activeSchoolId?: string | null): string =>
  !activeSchoolId || activeSchoolId === 'default'
    ? 'homework_pdf_chunks'
    : `homework_pdf_chunks_${activeSchoolId}`;

let cachedPdfJsModule: any = null;

export async function loadPdfJsLib() {
  if (cachedPdfJsModule) return cachedPdfJsModule;
  const pdfjsLib = await import('pdfjs-dist');
  if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url
    ).toString();
  }
  cachedPdfJsModule = pdfjsLib;
  return pdfjsLib;
}

export async function openPdfDocumentFromBytes(bytes: Uint8Array) {
  const pdfjsLib = await loadPdfJsLib();
  // Always pass a copy so pdf.js worker transfer doesn't detach the cached buffer
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return pdfjsLib.getDocument({ data: copy }).promise;
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    parts.push(String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + chunkSize))));
  }
  return btoa(parts.join(''));
}

export function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export interface UploadedPdfMeta {
  fileId: string;
  fileName: string;
  fileSize: number;
  pageCount: number;
  chunkCount: number;
}

export async function inspectLocalPdfFile(
  file: File,
  options?: { maxSizeMb?: number; maxPages?: number }
): Promise<{
  bytes: Uint8Array;
  pageCount: number;
  fileSize: number;
  fileName: string;
}> {
  if (!file) {
    throw new Error('Lütfen bir PDF dosyası seçin.');
  }
  const isPdfName = file.name.toLowerCase().endsWith('.pdf');
  const isPdfMime = file.type === 'application/pdf';
  if (!isPdfName && !isPdfMime) {
    throw new Error('Sadece PDF (.pdf) formatındaki dosyalar yüklenebilir.');
  }
  const maxMb =
    options?.maxSizeMb && Number.isFinite(options.maxSizeMb) && options.maxSizeMb > 0
      ? Math.round(options.maxSizeMb)
      : MAX_PDF_SIZE_BYTES / (1024 * 1024);
  const maxBytes = maxMb * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(`PDF dosyası en fazla ${maxMb} MB boyutunda olabilir.`);
  }

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  // Check PDF magic header %PDF-
  const header = String.fromCharCode(bytes[0] || 0, bytes[1] || 0, bytes[2] || 0, bytes[3] || 0, bytes[4] || 0);
  if (header !== '%PDF-') {
    throw new Error('Seçilen dosya geçerli bir PDF belgesi değil.');
  }

  const pdfDoc = await openPdfDocumentFromBytes(bytes);
  const pageCount = pdfDoc.numPages || 1;
  try {
    await pdfDoc.destroy();
  } catch {
    // ignore cleanup error
  }

  if (options?.maxPages && Number.isFinite(options.maxPages) && options.maxPages > 0 && pageCount > options.maxPages) {
    throw new Error(`PDF dosyası en fazla ${Math.round(options.maxPages)} sayfa olabilir (seçilen dosya: ${pageCount} sayfa).`);
  }

  return {
    bytes,
    pageCount,
    fileSize: file.size,
    fileName: file.name,
  };
}

/**
 * Splits PDF bytes into safe Firestore chunks under `homework_pdf_chunks[_schoolId]`
 * so the main `assignments` collection stays tiny and fast.
 */
export async function savePdfHomeworkBytesToFirestore({
  activeSchoolId,
  bytes,
  fileName,
  pageCount,
  onProgress,
}: {
  activeSchoolId?: string | null;
  bytes: Uint8Array;
  fileName: string;
  pageCount: number;
  onProgress?: (percent: number) => void;
}): Promise<UploadedPdfMeta> {
  const fileId = `pdf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const colName = getPdfChunksCollectionName(activeSchoolId);
  const base64 = arrayBufferToBase64(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  const totalChunks = Math.max(1, Math.ceil(base64.length / CHUNK_CHAR_SIZE));

  for (let i = 0; i < totalChunks; i++) {
    const slice = base64.slice(i * CHUNK_CHAR_SIZE, (i + 1) * CHUNK_CHAR_SIZE);
    const chunkDocId = `${fileId}_${String(i).padStart(4, '0')}`;
    await setDoc(doc(db, colName, chunkDocId), {
      fileId,
      chunkIndex: i,
      totalChunks,
      fileName,
      pageCount,
      data: slice,
      createdAt: new Date().toISOString(),
    });
    if (onProgress) {
      onProgress(Math.round(((i + 1) / totalChunks) * 100));
    }
  }

  trackFirestoreWrite(totalChunks);
  const cacheKey = `${colName}::${fileId}`;
  pdfBytesMemoryCache.set(cacheKey, bytes);

  return {
    fileId,
    fileName,
    fileSize: bytes.byteLength,
    pageCount,
    chunkCount: totalChunks,
  };
}

export async function loadPdfHomeworkBytesFromFirestore(
  activeSchoolId: string | null | undefined,
  fileId: string,
  expectedChunkCount?: number
): Promise<Uint8Array> {
  const colName = getPdfChunksCollectionName(activeSchoolId);
  const cacheKey = `${colName}::${fileId}`;
  const cached = pdfBytesMemoryCache.get(cacheKey);
  if (cached) return cached;

  let chunks: Array<{ chunkIndex: number; data: string }> = [];

  try {
    const q = query(collection(db, colName), where('fileId', '==', fileId));
    const snap = await getDocs(q);
    if (!snap.empty) {
      trackFirestoreRead(snap.docs.length);
      chunks = snap.docs
        .map((d) => d.data() as { chunkIndex: number; data: string })
        .sort((a, b) => (a.chunkIndex || 0) - (b.chunkIndex || 0));
    }
  } catch (err) {
    console.warn('PDF chunk query fallback triggered:', err);
  }

  // Fallback: direct deterministic document IDs (`${fileId}_0000`, ...)
  if (chunks.length === 0) {
    const firstSnap = await getDoc(doc(db, colName, `${fileId}_0000`));
    if (firstSnap.exists()) {
      trackFirestoreRead(1);
      const firstData = firstSnap.data() as { chunkIndex?: number; totalChunks?: number; data?: string };
      const total = Math.max(1, Number(firstData.totalChunks || expectedChunkCount || 1));
      chunks.push({ chunkIndex: 0, data: firstData.data || '' });
      if (total > 1) {
        const restSnaps = await Promise.all(
          Array.from({ length: total - 1 }, (_, idx) =>
            getDoc(doc(db, colName, `${fileId}_${String(idx + 1).padStart(4, '0')}`))
          )
        );
        trackFirestoreRead(restSnaps.length);
        restSnaps.forEach((s, idx) => {
          if (s.exists()) {
            const d = s.data() as { chunkIndex?: number; data?: string };
            chunks.push({ chunkIndex: d.chunkIndex ?? idx + 1, data: d.data || '' });
          }
        });
      }
      chunks.sort((a, b) => (a.chunkIndex || 0) - (b.chunkIndex || 0));
    }
  }

  if (chunks.length === 0) {
    throw new Error('PDF dosyası veritabanında bulunamadı.');
  }

  const fullBase64 = chunks.map((c) => c.data || '').join('');
  const bytes = base64ToUint8Array(fullBase64);
  pdfBytesMemoryCache.set(cacheKey, bytes);
  return bytes;
}

export async function deletePdfHomeworkBytesFromFirestore(
  activeSchoolId: string | null | undefined,
  fileId?: string | null
): Promise<void> {
  if (!fileId) return;
  try {
    const colName = getPdfChunksCollectionName(activeSchoolId);
    const q = query(collection(db, colName), where('fileId', '==', fileId));
    const snap = await getDocs(q);
    await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
    if (snap.docs.length > 0) trackFirestoreDelete(snap.docs.length);
    pdfBytesMemoryCache.delete(`${colName}::${fileId}`);
  } catch (err) {
    console.error('PDF parçaları silinirken hata:', err);
  }
}

export function triggerPdfDownload(bytes: Uint8Array, fileName: string) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
