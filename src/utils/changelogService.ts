import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { ChangeLogCategory, ChangeLogEntry } from '../data/projectChangelog';
import {
  trackFirestoreDelete,
  trackFirestoreRead,
  trackFirestoreWrite,
} from './firebaseUsageTracker';

const CHANGELOG_COLLECTION = 'platform_changelog';

export interface ChangeLogInput {
  date: string;
  title: string;
  summary: string;
  category: ChangeLogCategory;
  module: string;
  version?: string;
  author?: string;
}

const VALID_CATEGORIES: ReadonlySet<ChangeLogCategory> = new Set([
  'feature',
  'improvement',
  'security',
  'fix',
  'performance',
]);

function normalizeCategory(raw: any): ChangeLogCategory {
  if (typeof raw === 'string' && VALID_CATEGORIES.has(raw as ChangeLogCategory)) {
    return raw as ChangeLogCategory;
  }
  return 'improvement';
}

function sanitizeInput(input: ChangeLogInput) {
  const title = String(input.title || '').trim().slice(0, 140);
  const summary = String(input.summary || '').trim().slice(0, 900);
  const module = String(input.module || 'Sistem & Altyapı').trim().slice(0, 80);
  const version = String(input.version || '').trim().slice(0, 24);
  const author = String(input.author || 'Süper Yönetici').trim().slice(0, 80);
  const parsedDate = input.date ? new Date(input.date) : new Date();
  const date = Number.isNaN(parsedDate.getTime()) ? new Date().toISOString() : parsedDate.toISOString();

  if (!title) throw new Error('Lütfen değişiklik başlığı girin.');
  if (!summary) throw new Error('Lütfen 2-3 cümlelik açıklama girin.');

  return {
    date,
    title,
    summary,
    category: normalizeCategory(input.category),
    module,
    ...(version ? { version } : {}),
    author,
    source: 'custom' as const,
  };
}

export async function fetchCustomChangelogEntries(): Promise<ChangeLogEntry[]> {
  const q = query(collection(db, CHANGELOG_COLLECTION), orderBy('date', 'desc'), limit(200));
  const snap = await getDocs(q);
  trackFirestoreRead(Math.max(1, snap.docs.length));
  return snap.docs.map((d) => {
    const data = d.data() || {};
    return {
      id: d.id,
      date: String(data.date || new Date().toISOString()),
      title: String(data.title || 'Güncelleme'),
      summary: String(data.summary || ''),
      category: normalizeCategory(data.category),
      module: String(data.module || 'Sistem & Altyapı'),
      version: data.version ? String(data.version) : undefined,
      author: data.author ? String(data.author) : 'Süper Yönetici',
      source: 'custom' as const,
    };
  });
}

export async function createCustomChangelogEntry(input: ChangeLogInput): Promise<ChangeLogEntry> {
  const payload = sanitizeInput(input);
  const ref = await addDoc(collection(db, CHANGELOG_COLLECTION), {
    ...payload,
    createdAt: new Date().toISOString(),
  });
  trackFirestoreWrite(1);
  return {
    id: ref.id,
    ...payload,
  };
}

export async function updateCustomChangelogEntry(id: string, input: ChangeLogInput): Promise<ChangeLogEntry> {
  const cleanId = String(id || '').trim();
  if (!cleanId) throw new Error('Geçersiz kayıt kimliği.');
  const payload = sanitizeInput(input);
  await updateDoc(doc(db, CHANGELOG_COLLECTION, cleanId), {
    ...payload,
    updatedAt: new Date().toISOString(),
  });
  trackFirestoreWrite(1);
  return {
    id: cleanId,
    ...payload,
  };
}

export async function deleteCustomChangelogEntry(id: string): Promise<void> {
  const cleanId = String(id || '').trim();
  if (!cleanId) throw new Error('Geçersiz kayıt kimliği.');
  await deleteDoc(doc(db, CHANGELOG_COLLECTION, cleanId));
  trackFirestoreDelete(1);
}
