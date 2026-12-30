import {
  DocumentData,
  DocumentReference,
  Query,
  CollectionReference,
  getDoc,
  getDocs,
} from 'firebase/firestore';
import { trackFirestoreRead } from './firebaseUsageTracker';

interface CacheEntry<T> {
  value: T;
  fetchedAt: number;
  expiresAt: number;
}

const DEFAULT_TTL_MS = 15 * 60 * 1000; // 15 minutes
const memoryCache = new Map<string, CacheEntry<any>>();
const inFlightRequests = new Map<string, Promise<any>>();

/**
 * Fetches a Firestore document once and caches it in memory until TTL expires
 * or `forceRefresh` / `invalidateFirestoreCache` is called.
 * Concurrent calls for the same key share a single Firestore read.
 */
export async function getCachedDoc<T = DocumentData>(
  cacheKey: string,
  ref: DocumentReference<DocumentData>,
  options?: { ttlMs?: number; forceRefresh?: boolean }
): Promise<{ exists: boolean; data: T | null; fromCache: boolean }> {
  const ttlMs = options?.ttlMs ?? DEFAULT_TTL_MS;
  const forceRefresh = Boolean(options?.forceRefresh);
  const now = Date.now();

  if (!forceRefresh) {
    const cached = memoryCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      return { exists: cached.value.exists, data: cached.value.data, fromCache: true };
    }
    const existingPromise = inFlightRequests.get(cacheKey);
    if (existingPromise) {
      return existingPromise;
    }
  }

  const req = getDoc(ref)
    .then((snap) => {
      trackFirestoreRead(1);
      const result = {
        exists: snap.exists(),
        data: snap.exists() ? (snap.data() as T) : null,
      };
      memoryCache.set(cacheKey, {
        value: result,
        fetchedAt: Date.now(),
        expiresAt: Date.now() + ttlMs,
      });
      return { ...result, fromCache: false };
    })
    .finally(() => {
      inFlightRequests.delete(cacheKey);
    });

  inFlightRequests.set(cacheKey, req);
  return req;
}

/**
 * Fetches a Firestore collection/query once and caches the resulting items in memory
 * until TTL expires or `forceRefresh` / `invalidateFirestoreCache` is called.
 */
export async function getCachedCollection<T = Record<string, any>>(
  cacheKey: string,
  colOrQuery: CollectionReference<DocumentData> | Query<DocumentData>,
  options?: { ttlMs?: number; forceRefresh?: boolean }
): Promise<{ items: Array<{ id: string } & T>; fromCache: boolean }> {
  const ttlMs = options?.ttlMs ?? DEFAULT_TTL_MS;
  const forceRefresh = Boolean(options?.forceRefresh);
  const now = Date.now();

  if (!forceRefresh) {
    const cached = memoryCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      return { items: cached.value, fromCache: true };
    }
    const existingPromise = inFlightRequests.get(cacheKey);
    if (existingPromise) {
      return existingPromise;
    }
  }

  const req = getDocs(colOrQuery)
    .then((snap) => {
      trackFirestoreRead(Math.max(1, snap.size));
      const items: Array<{ id: string } & T> = [];
      snap.forEach((d) => {
        items.push({ id: d.id, ...(d.data() as T) });
      });
      memoryCache.set(cacheKey, {
        value: items,
        fetchedAt: Date.now(),
        expiresAt: Date.now() + ttlMs,
      });
      return { items, fromCache: false };
    })
    .finally(() => {
      inFlightRequests.delete(cacheKey);
    });

  inFlightRequests.set(cacheKey, req);
  return req;
}

/**
 * Invalidates a specific cache key, all keys matching a prefix, or the entire cache.
 */
export function invalidateFirestoreCache(keyOrPrefix?: string): void {
  if (!keyOrPrefix) {
    memoryCache.clear();
    return;
  }
  for (const key of Array.from(memoryCache.keys())) {
    if (key === keyOrPrefix || key.startsWith(keyOrPrefix)) {
      memoryCache.delete(key);
    }
  }
}

/**
 * Manually updates an in-memory cached doc entry after a local mutation so UI stays
 * fresh without needing an extra Firestore read.
 */
export function primeCachedDoc<T = DocumentData>(
  cacheKey: string,
  data: T | null,
  ttlMs = DEFAULT_TTL_MS
): void {
  const now = Date.now();
  memoryCache.set(cacheKey, {
    value: { exists: data !== null, data },
    fetchedAt: now,
    expiresAt: now + ttlMs,
  });
}

/**
 * Manually updates an in-memory cached collection entry after a local mutation.
 */
export function primeCachedCollection<T = Record<string, any>>(
  cacheKey: string,
  items: Array<{ id: string } & T>,
  ttlMs = DEFAULT_TTL_MS
): void {
  const now = Date.now();
  memoryCache.set(cacheKey, {
    value: items,
    fetchedAt: now,
    expiresAt: now + ttlMs,
  });
}
