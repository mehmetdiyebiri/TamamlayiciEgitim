import { addDoc, collection } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { maskSensitivePii } from './piiSanitizer';
import { trackFirestoreWrite } from './firebaseUsageTracker';

export interface ErrorLogEntryInput {
  componentName: string;
  moduleLabel?: string;
  schoolId?: string;
  userRole?: string;
  errorName?: string;
  errorMessage?: string;
}

export interface ErrorLogRecord {
  id: string;
  componentName: string;
  moduleLabel: string;
  schoolId: string;
  userRole: string;
  errorName: string;
  errorSummary: string;
  appPath: string;
  createdAt: string;
}

// Kısa sürede tekrar eden aynı hatanın Firestore kotasını tüketmesini önler
const recentSignatures = new Map<string, number>();
const DEDUPE_WINDOW_MS = 10_000;

/**
 * ErrorBoundary yakaladığı çalışma zamanı hatasının kişisel veri içermeyen özetini
 * sessizce Firestore `error_logs` koleksiyonuna kaydeder.
 */
export async function logBoundaryError(input: ErrorLogEntryInput): Promise<void> {
  try {
    const componentName = String(input.componentName || input.moduleLabel || 'Uygulama').slice(0, 120);
    const moduleLabel = String(input.moduleLabel || '').slice(0, 80);
    const schoolId = String(input.schoolId || 'genel').slice(0, 80);
    const userRole = String(input.userRole || 'bilinmiyor').slice(0, 40);
    const errorName = String(input.errorName || 'Error').slice(0, 60);
    const rawMsg = String(input.errorMessage || 'Beklenmeyen çalışma zamanı hatası');
    const errorSummary = maskSensitivePii(rawMsg).slice(0, 240);

    const signature = `${schoolId}|${componentName}|${errorName}|${errorSummary.slice(0, 80)}`;
    const now = Date.now();
    const lastLoggedAt = recentSignatures.get(signature) || 0;
    if (now - lastLoggedAt < DEDUPE_WINDOW_MS) {
      return;
    }
    recentSignatures.set(signature, now);

    // Bellekte aşırı büyümeyi önle
    if (recentSignatures.size > 50) {
      const oldestKey = recentSignatures.keys().next().value;
      if (oldestKey) recentSignatures.delete(oldestKey);
    }

    const appPath =
      typeof window !== 'undefined'
        ? String(window.location.hash || window.location.pathname || '/').slice(0, 120)
        : '/';

    await addDoc(collection(db, 'error_logs'), {
      componentName,
      moduleLabel,
      schoolId,
      userRole,
      errorName,
      errorSummary,
      appPath,
      createdAt: new Date().toISOString()
    });
    trackFirestoreWrite(1);
  } catch {
    // Hata kaydı sessizdir; kullanıcı arayüzünü veya yedek ekranı asla bozmaz
  }
}
