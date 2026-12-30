import React, { ComponentType, LazyExoticComponent } from 'react';

const RELOAD_STORAGE_KEY = 'maarif_chunk_reload_at';
const RELOAD_COOLDOWN_MS = 15_000;
const RETRY_DELAY_MS = 350;

const CHUNK_ERROR_PATTERNS = [
  /failed to fetch dynamically imported module/i,
  /importing a module script failed/i,
  /error loading dynamically imported module/i,
  /loading (css )?chunk [\w-]+ failed/i,
  /unable to preload css/i,
  /failed to load module script/i,
];

/**
 * Tarayıcıların (Chrome, Safari/iOS, Firefox) yeni dağıtım sonrası eski JS/CSS
 * chunk dosyaları bulunamadığında fırlattığı dinamik yükleme hatalarını tespit eder.
 */
export function isChunkLoadError(error: unknown): boolean {
  if (!error) return false;
  const errObj = error as { name?: unknown; message?: unknown };
  const name = String(errObj.name || '');
  if (name === 'ChunkLoadError') return true;
  const message =
    typeof error === 'string' ? error : String(errObj.message || '');
  if (!message) return false;
  return CHUNK_ERROR_PATTERNS.some((pattern) => pattern.test(message));
}

function getLastReloadTimestamp(): number {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return 0;
    const raw = window.sessionStorage.getItem(RELOAD_STORAGE_KEY);
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : 0;
  } catch {
    return 0;
  }
}

function markReloadTimestamp(now: number): void {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(RELOAD_STORAGE_KEY, String(now));
    }
  } catch {
    // sessionStorage kısıtlıysa (gizli sekme vb.) sessizce geç
  }
}

/**
 * Yeni sürüm yayınlandığında eski sekmede kalan kullanıcıyı sonsuz döngüye sokmadan
 * (15 sn bekleme penceresiyle) bir kez otomatik yeniler.
 * Yenileme başlatıldıysa `true`, bekleme süresinde olduğu için atlandıysa `false` döner.
 */
export function reloadOnceForChunkError(): boolean {
  if (typeof window === 'undefined') return false;
  const now = Date.now();
  const last = getLastReloadTimestamp();
  if (now - last < RELOAD_COOLDOWN_MS) {
    return false;
  }
  markReloadTimestamp(now);
  window.location.reload();
  return true;
}

/**
 * `React.lazy` için güvenli sarmalayıcı:
 * 1) Geçici ağ kopmalarına karşı dinamik import'u kısa gecikmeyle 1 kez yeniden dener.
 * 2) Hâlâ chunk/modül yükleme hatası alıyorsa (ör. Vercel yeni dağıtım sonrası eski hash)
 *    sayfayı tek seferlik otomatik yeniler.
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): LazyExoticComponent<T> {
  return React.lazy(async () => {
    try {
      return await importer();
    } catch (firstError) {
      if (!isChunkLoadError(firstError)) {
        throw firstError;
      }

      // Anlık Wi-Fi / mobil veri kopmalarına karşı kısa gecikmeli tek yeniden deneme
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));

      try {
        return await importer();
      } catch (retryError) {
        if (isChunkLoadError(retryError)) {
          const didReload = reloadOnceForChunkError();
          if (didReload) {
            // Sayfa yenilenirken ErrorBoundary flaşını ve gereksiz hata kaydını önle
            return new Promise<{ default: T }>(() => {});
          }
        }
        throw retryError;
      }
    }
  });
}

let globalHandlerInstalled = false;

/**
 * Vite'ın dinamik ön yükleme (preload) hatalarını global olarak yakalar ve
 * eski sürüm kalıntısı oluştuğunda kullanıcıyı tek seferlik yeni sürüme geçirir.
 */
export function installGlobalChunkErrorRecovery(): void {
  if (typeof window === 'undefined' || globalHandlerInstalled) return;
  globalHandlerInstalled = true;

  window.addEventListener('vite:preloadError', (event) => {
    if (reloadOnceForChunkError()) {
      event.preventDefault();
    }
  });
}
