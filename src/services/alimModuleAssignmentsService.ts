import {
    addDoc,
    collection,
    deleteDoc,
    doc,
    getDocs,
    limit,
    onSnapshot,
    query,
    updateDoc,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
    trackFirestoreDelete,
    trackFirestoreRead,
    trackFirestoreWrite,
} from '../utils/firebaseUsageTracker';

export interface MakaleTeacherAssignment {
    id: string;
    schoolId: string;
    title: string;
    category: 'makale' | 'sozel_mantik' | 'paragraf';
    articleId?: number;
    articleTitle?: string;
    workshopId?: number;
    customInstructions?: string;
    customQuestions?: Array<{
        id: string;
        prompt: string;
        answer?: string;
    }>;
    targetType: 'class' | 'student';
    targetClasses: string[];
    targetClass?: string;
    targetStudent?: string;
    dueDate?: string;
    createdAt: string;
    createdBy: string;
}

export interface HizliOkumaTeacherAssignment {
    id: string;
    schoolId: string;
    title: string;
    exerciseType:
        | 'speed_test'
        | 'block'
        | 'shadow_reading'
        | 'tachistoscope'
        | 'eye_exercises'
        | 'smart_course';
    exerciseLabel: string;
    textTitle?: string;
    customText?: string;
    targetWpm: number;
    targetCompPct: number;
    instructions?: string;
    targetType: 'class' | 'student';
    targetClasses: string[];
    targetClass?: string;
    targetStudent?: string;
    dueDate?: string;
    createdAt: string;
    createdBy: string;
}

export const MAKALE_ASSIGNMENTS_UPDATED_EVENT = 'alim_makale_assignments_updated';
export const HIZLI_OKUMA_ASSIGNMENTS_UPDATED_EVENT = 'alim_hizli_okuma_assignments_updated';

function getMakaleColName(schoolId: string): string {
    return !schoolId || schoolId === 'default'
        ? 'makale_assignments'
        : `makale_assignments_${schoolId}`;
}

function getHizliOkumaColName(schoolId: string): string {
    return !schoolId || schoolId === 'default'
        ? 'hizli_okuma_assignments'
        : `hizli_okuma_assignments_${schoolId}`;
}

function readLocalList<T>(key: string): T[] {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function writeLocalList<T>(key: string, items: T[]): void {
    try {
        localStorage.setItem(key, JSON.stringify(items));
    } catch {
        // ignore storage quota errors
    }
}

function emitEvent(name: string): void {
    try {
        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent(name));
        }
    } catch {
        // ignore
    }
}

function sortByCreatedDesc<T extends { createdAt?: string }>(list: T[]): T[] {
    return [...list].sort(
        (a, b) =>
            new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );
}

// ==========================================
// MAKALE & SÖZEL MANTIK ASSIGNMENTS
// ==========================================

export function getLocalMakaleAssignments(schoolId: string): MakaleTeacherAssignment[] {
    return sortByCreatedDesc(readLocalList<MakaleTeacherAssignment>(`local_${getMakaleColName(schoolId)}`));
}

export async function fetchMakaleAssignments(schoolId: string): Promise<MakaleTeacherAssignment[]> {
    const colName = getMakaleColName(schoolId);
    const localKey = `local_${colName}`;
    const localList = readLocalList<MakaleTeacherAssignment>(localKey);
    try {
        if (db) {
            const snap = await getDocs(query(collection(db, colName), limit(200)));
            trackFirestoreRead(Math.max(1, snap.size));
            const remote = snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<MakaleTeacherAssignment, 'id'>),
            }));
            const sorted = sortByCreatedDesc(remote);
            writeLocalList(localKey, sorted);
            return sorted;
        }
    } catch (err) {
        console.warn('fetchMakaleAssignments fallback to local:', err);
    }
    return sortByCreatedDesc(localList);
}

export function subscribeMakaleAssignments(
    schoolId: string,
    onChange: (items: MakaleTeacherAssignment[]) => void
): () => void {
    const colName = getMakaleColName(schoolId);
    const localKey = `local_${colName}`;
    onChange(getLocalMakaleAssignments(schoolId));

    let unsub: (() => void) | null = null;
    try {
        if (db) {
            unsub = onSnapshot(
                query(collection(db, colName), limit(200)),
                (snap) => {
                    const list = sortByCreatedDesc(
                        snap.docs.map((d) => ({
                            id: d.id,
                            ...(d.data() as Omit<MakaleTeacherAssignment, 'id'>),
                        }))
                    );
                    writeLocalList(localKey, list);
                    onChange(list);
                },
                (err) => {
                    console.warn('subscribeMakaleAssignments error:', err);
                }
            );
        }
    } catch {
        // ignore
    }

    const onLocal = () => onChange(getLocalMakaleAssignments(schoolId));
    if (typeof window !== 'undefined') {
        window.addEventListener(MAKALE_ASSIGNMENTS_UPDATED_EVENT, onLocal);
    }

    return () => {
        if (unsub) unsub();
        if (typeof window !== 'undefined') {
            window.removeEventListener(MAKALE_ASSIGNMENTS_UPDATED_EVENT, onLocal);
        }
    };
}

export async function createMakaleAssignment(
    schoolId: string,
    input: Omit<MakaleTeacherAssignment, 'id' | 'schoolId' | 'createdAt'>
): Promise<MakaleTeacherAssignment> {
    const colName = getMakaleColName(schoolId);
    const localKey = `local_${colName}`;
    const payload = JSON.parse(
        JSON.stringify({
            ...input,
            schoolId: schoolId || 'default',
            createdAt: new Date().toISOString(),
        })
    );

    let createdId = `makale_asgn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    try {
        if (db) {
            const ref = await addDoc(collection(db, colName), payload);
            createdId = ref.id;
            trackFirestoreWrite(1);
        }
    } catch (err) {
        console.warn('createMakaleAssignment Firestore error, saved locally:', err);
    }

    const record: MakaleTeacherAssignment = { id: createdId, ...payload };
    const next = sortByCreatedDesc([record, ...readLocalList<MakaleTeacherAssignment>(localKey).filter((x) => x.id !== createdId)]);
    writeLocalList(localKey, next);
    emitEvent(MAKALE_ASSIGNMENTS_UPDATED_EVENT);
    return record;
}

export async function updateMakaleAssignment(
    schoolId: string,
    id: string,
    updates: Partial<Omit<MakaleTeacherAssignment, 'id'>>
): Promise<void> {
    const colName = getMakaleColName(schoolId);
    const localKey = `local_${colName}`;
    const cleanUpdates = JSON.parse(JSON.stringify(updates));

    try {
        if (db) {
            await updateDoc(doc(db, colName, id), cleanUpdates);
            trackFirestoreWrite(1);
        }
    } catch (err) {
        console.warn('updateMakaleAssignment Firestore error:', err);
    }

    const next = readLocalList<MakaleTeacherAssignment>(localKey).map((item) =>
        item.id === id ? { ...item, ...cleanUpdates } : item
    );
    writeLocalList(localKey, next);
    emitEvent(MAKALE_ASSIGNMENTS_UPDATED_EVENT);
}

export async function deleteMakaleAssignment(schoolId: string, id: string): Promise<void> {
    const colName = getMakaleColName(schoolId);
    const localKey = `local_${colName}`;
    try {
        if (db) {
            await deleteDoc(doc(db, colName, id));
            trackFirestoreDelete(1);
        }
    } catch (err) {
        console.warn('deleteMakaleAssignment Firestore error:', err);
    }

    const next = readLocalList<MakaleTeacherAssignment>(localKey).filter((item) => item.id !== id);
    writeLocalList(localKey, next);
    emitEvent(MAKALE_ASSIGNMENTS_UPDATED_EVENT);
}

// ==========================================
// HIZLI OKUMA ASSIGNMENTS
// ==========================================

export function getLocalHizliOkumaAssignments(schoolId: string): HizliOkumaTeacherAssignment[] {
    return sortByCreatedDesc(
        readLocalList<HizliOkumaTeacherAssignment>(`local_${getHizliOkumaColName(schoolId)}`)
    );
}

export function subscribeHizliOkumaAssignments(
    schoolId: string,
    onChange: (items: HizliOkumaTeacherAssignment[]) => void
): () => void {
    const colName = getHizliOkumaColName(schoolId);
    const localKey = `local_${colName}`;
    onChange(getLocalHizliOkumaAssignments(schoolId));

    let unsub: (() => void) | null = null;
    try {
        if (db) {
            unsub = onSnapshot(
                query(collection(db, colName), limit(200)),
                (snap) => {
                    const list = sortByCreatedDesc(
                        snap.docs.map((d) => ({
                            id: d.id,
                            ...(d.data() as Omit<HizliOkumaTeacherAssignment, 'id'>),
                        }))
                    );
                    writeLocalList(localKey, list);
                    onChange(list);
                },
                (err) => {
                    console.warn('subscribeHizliOkumaAssignments error:', err);
                }
            );
        }
    } catch {
        // ignore
    }

    const onLocal = () => onChange(getLocalHizliOkumaAssignments(schoolId));
    if (typeof window !== 'undefined') {
        window.addEventListener(HIZLI_OKUMA_ASSIGNMENTS_UPDATED_EVENT, onLocal);
    }

    return () => {
        if (unsub) unsub();
        if (typeof window !== 'undefined') {
            window.removeEventListener(HIZLI_OKUMA_ASSIGNMENTS_UPDATED_EVENT, onLocal);
        }
    };
}

export async function createHizliOkumaAssignment(
    schoolId: string,
    input: Omit<HizliOkumaTeacherAssignment, 'id' | 'schoolId' | 'createdAt'>
): Promise<HizliOkumaTeacherAssignment> {
    const colName = getHizliOkumaColName(schoolId);
    const localKey = `local_${colName}`;
    const payload = JSON.parse(
        JSON.stringify({
            ...input,
            schoolId: schoolId || 'default',
            createdAt: new Date().toISOString(),
        })
    );

    let createdId = `ho_asgn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    try {
        if (db) {
            const ref = await addDoc(collection(db, colName), payload);
            createdId = ref.id;
            trackFirestoreWrite(1);
        }
    } catch (err) {
        console.warn('createHizliOkumaAssignment Firestore error, saved locally:', err);
    }

    const record: HizliOkumaTeacherAssignment = { id: createdId, ...payload };
    const next = sortByCreatedDesc([
        record,
        ...readLocalList<HizliOkumaTeacherAssignment>(localKey).filter((x) => x.id !== createdId),
    ]);
    writeLocalList(localKey, next);
    emitEvent(HIZLI_OKUMA_ASSIGNMENTS_UPDATED_EVENT);
    return record;
}

export async function updateHizliOkumaAssignment(
    schoolId: string,
    id: string,
    updates: Partial<Omit<HizliOkumaTeacherAssignment, 'id'>>
): Promise<void> {
    const colName = getHizliOkumaColName(schoolId);
    const localKey = `local_${colName}`;
    const cleanUpdates = JSON.parse(JSON.stringify(updates));

    try {
        if (db) {
            await updateDoc(doc(db, colName, id), cleanUpdates);
            trackFirestoreWrite(1);
        }
    } catch (err) {
        console.warn('updateHizliOkumaAssignment Firestore error:', err);
    }

    const next = readLocalList<HizliOkumaTeacherAssignment>(localKey).map((item) =>
        item.id === id ? { ...item, ...cleanUpdates } : item
    );
    writeLocalList(localKey, next);
    emitEvent(HIZLI_OKUMA_ASSIGNMENTS_UPDATED_EVENT);
}

export async function deleteHizliOkumaAssignment(schoolId: string, id: string): Promise<void> {
    const colName = getHizliOkumaColName(schoolId);
    const localKey = `local_${colName}`;
    try {
        if (db) {
            await deleteDoc(doc(db, colName, id));
            trackFirestoreDelete(1);
        }
    } catch (err) {
        console.warn('deleteHizliOkumaAssignment Firestore error:', err);
    }

    const next = readLocalList<HizliOkumaTeacherAssignment>(localKey).filter((item) => item.id !== id);
    writeLocalList(localKey, next);
    emitEvent(HIZLI_OKUMA_ASSIGNMENTS_UPDATED_EVENT);
}
