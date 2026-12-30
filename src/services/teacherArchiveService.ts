import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { trackFirestoreRead, trackFirestoreWrite } from '../utils/firebaseUsageTracker';
import {
    AlimModuleId,
    TeacherArchiveItem,
    TeacherEfficiencyNote,
    makeNoteKey,
    normalizeTeacherKey,
} from '../utils/teacherImpactArchiveEngine';

export interface TeacherArchiveDocument {
    schoolId: string;
    teacherKey: string;
    teacherName: string;
    updatedAt: string;
    notesByKey: Record<string, TeacherEfficiencyNote>;
    pinnedIds: string[];
    savedItems: TeacherArchiveItem[];
}

const LOCAL_PREFIX = 'alim_teacher_archive_v1_';
export const TEACHER_ARCHIVE_UPDATED_EVENT = 'alim_teacher_archive_updated';

function buildDocId(schoolId: string, teacherKey: string): string {
    const safeSchool = (schoolId || 'default').replace(/[^a-zA-Z0-9_-]/g, '_');
    const safeTeacher = normalizeTeacherKey(teacherKey);
    return `${safeSchool}__${safeTeacher}`;
}

function emptyArchiveDoc(schoolId: string, teacherKey: string, teacherName: string): TeacherArchiveDocument {
    return {
        schoolId: schoolId || 'default',
        teacherKey: normalizeTeacherKey(teacherKey),
        teacherName: teacherName || 'Öğretmen',
        updatedAt: new Date().toISOString(),
        notesByKey: {},
        pinnedIds: [],
        savedItems: [],
    };
}

export function readTeacherArchiveLocal(
    schoolId: string,
    teacherKey: string,
    teacherName: string = 'Öğretmen'
): TeacherArchiveDocument {
    const docId = buildDocId(schoolId, teacherKey);
    try {
        const raw = localStorage.getItem(`${LOCAL_PREFIX}${docId}`);
        if (raw) {
            const parsed = JSON.parse(raw);
            return {
                ...emptyArchiveDoc(schoolId, teacherKey, teacherName),
                ...parsed,
                notesByKey: parsed?.notesByKey && typeof parsed.notesByKey === 'object' ? parsed.notesByKey : {},
                pinnedIds: Array.isArray(parsed?.pinnedIds) ? parsed.pinnedIds : [],
                savedItems: Array.isArray(parsed?.savedItems) ? parsed.savedItems : [],
            };
        }
    } catch {
        // ignore localStorage read errors
    }
    return emptyArchiveDoc(schoolId, teacherKey, teacherName);
}

function writeTeacherArchiveLocal(archiveDoc: TeacherArchiveDocument): void {
    const docId = buildDocId(archiveDoc.schoolId, archiveDoc.teacherKey);
    try {
        localStorage.setItem(`${LOCAL_PREFIX}${docId}`, JSON.stringify(archiveDoc));
    } catch {
        // ignore quota errors
    }
}

function emitArchiveUpdate(docId: string): void {
    try {
        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent(TEACHER_ARCHIVE_UPDATED_EVENT, { detail: { docId } }));
        }
    } catch {
        // ignore SSR/test env
    }
}

function sanitizeForFirestore<T>(payload: T): T {
    return JSON.parse(JSON.stringify(payload));
}

export async function loadTeacherArchiveFromFirestore(
    schoolId: string,
    teacherKey: string,
    teacherName: string = 'Öğretmen'
): Promise<TeacherArchiveDocument> {
    const localDoc = readTeacherArchiveLocal(schoolId, teacherKey, teacherName);
    const docId = buildDocId(schoolId, teacherKey);

    try {
        if (db) {
            const snap = await getDoc(doc(db, 'teacher_study_archive', docId));
            trackFirestoreRead(1);
            if (snap.exists()) {
                const remote = snap.data() as Partial<TeacherArchiveDocument>;
                const mergedNotes: Record<string, TeacherEfficiencyNote> = {
                    ...localDoc.notesByKey,
                    ...(remote.notesByKey || {}),
                };
                // Keep the newer timestamp if both local and remote have a note for the same key
                Object.keys(localDoc.notesByKey).forEach((k) => {
                    const localNote = localDoc.notesByKey[k];
                    const remoteNote = remote.notesByKey?.[k];
                    if (localNote && remoteNote && localNote.updatedAt > remoteNote.updatedAt) {
                        mergedNotes[k] = localNote;
                    }
                });

                const mergedPinned = Array.from(
                    new Set([...(localDoc.pinnedIds || []), ...(Array.isArray(remote.pinnedIds) ? remote.pinnedIds : [])])
                );

                const itemMap = new Map<string, TeacherArchiveItem>();
                (localDoc.savedItems || []).forEach((it) => itemMap.set(it.id, it));
                (Array.isArray(remote.savedItems) ? remote.savedItems : []).forEach((it) => {
                    if (it?.id) itemMap.set(it.id, it);
                });

                const merged: TeacherArchiveDocument = {
                    schoolId: schoolId || 'default',
                    teacherKey: normalizeTeacherKey(teacherKey),
                    teacherName: remote.teacherName || teacherName || localDoc.teacherName,
                    updatedAt: remote.updatedAt || localDoc.updatedAt,
                    notesByKey: mergedNotes,
                    pinnedIds: mergedPinned,
                    savedItems: Array.from(itemMap.values()).slice(0, 250),
                };
                writeTeacherArchiveLocal(merged);
                return merged;
            }
        }
    } catch (err) {
        console.warn('Firestore loadTeacherArchiveFromFirestore fallback to local:', err);
    }

    return localDoc;
}

async function persistTeacherArchiveDoc(nextDoc: TeacherArchiveDocument): Promise<TeacherArchiveDocument> {
    const clean = sanitizeForFirestore({
        ...nextDoc,
        updatedAt: new Date().toISOString(),
        savedItems: (nextDoc.savedItems || []).slice(0, 250),
    });
    const docId = buildDocId(clean.schoolId, clean.teacherKey);
    writeTeacherArchiveLocal(clean);
    emitArchiveUpdate(docId);

    try {
        if (db) {
            await setDoc(doc(db, 'teacher_study_archive', docId), clean, { merge: true });
            trackFirestoreWrite(1);
        }
    } catch (err) {
        console.warn('Firestore persistTeacherArchiveDoc failed (saved locally):', err);
    }

    return clean;
}

export async function saveTeacherEfficiencyNote(params: {
    schoolId: string;
    teacherKey: string;
    teacherName: string;
    module: AlimModuleId;
    itemId: string;
    note: string;
}): Promise<TeacherArchiveDocument> {
    const current = readTeacherArchiveLocal(params.schoolId, params.teacherKey, params.teacherName);
    const key = makeNoteKey(params.module, params.itemId);
    const trimmed = params.note.trim();

    const nextNotes = { ...current.notesByKey };
    if (!trimmed) {
        delete nextNotes[key];
    } else {
        nextNotes[key] = {
            key,
            module: params.module,
            itemId: params.itemId,
            note: trimmed,
            updatedAt: new Date().toISOString(),
            updatedBy: params.teacherName || params.teacherKey,
        };
    }

    const nextSavedItems = current.savedItems.map((it) =>
        it.id === key ? { ...it, personalNote: trimmed || undefined } : it
    );

    return persistTeacherArchiveDoc({
        ...current,
        teacherName: params.teacherName || current.teacherName,
        notesByKey: nextNotes,
        savedItems: nextSavedItems,
    });
}

export async function togglePinTeacherArchiveItem(params: {
    schoolId: string;
    teacherKey: string;
    teacherName: string;
    item: TeacherArchiveItem;
}): Promise<TeacherArchiveDocument> {
    const current = readTeacherArchiveLocal(params.schoolId, params.teacherKey, params.teacherName);
    const alreadyPinned = current.pinnedIds.includes(params.item.id);

    const nextPinned = alreadyPinned
        ? current.pinnedIds.filter((id) => id !== params.item.id)
        : [params.item.id, ...current.pinnedIds];

    const existingIdx = current.savedItems.findIndex((it) => it.id === params.item.id);
    const nextSavedItems = [...current.savedItems];
    const snapshot: TeacherArchiveItem = {
        ...params.item,
        pinned: !alreadyPinned,
    };

    if (existingIdx >= 0) {
        nextSavedItems[existingIdx] = snapshot;
    } else if (!alreadyPinned) {
        nextSavedItems.unshift(snapshot);
    }

    return persistTeacherArchiveDoc({
        ...current,
        teacherName: params.teacherName || current.teacherName,
        pinnedIds: nextPinned,
        savedItems: nextSavedItems,
    });
}

export async function saveSnapshotToTeacherArchive(params: {
    schoolId: string;
    teacherKey: string;
    teacherName: string;
    item: TeacherArchiveItem;
}): Promise<TeacherArchiveDocument> {
    const current = readTeacherArchiveLocal(params.schoolId, params.teacherKey, params.teacherName);
    const existingIdx = current.savedItems.findIndex((it) => it.id === params.item.id);
    const nextSavedItems = [...current.savedItems];
    if (existingIdx >= 0) {
        nextSavedItems[existingIdx] = { ...nextSavedItems[existingIdx], ...params.item };
    } else {
        nextSavedItems.unshift(params.item);
    }
    return persistTeacherArchiveDoc({
        ...current,
        teacherName: params.teacherName || current.teacherName,
        savedItems: nextSavedItems,
    });
}

export async function removeItemFromTeacherArchive(params: {
    schoolId: string;
    teacherKey: string;
    teacherName: string;
    archiveItemId: string;
}): Promise<TeacherArchiveDocument> {
    const current = readTeacherArchiveLocal(params.schoolId, params.teacherKey, params.teacherName);
    return persistTeacherArchiveDoc({
        ...current,
        pinnedIds: current.pinnedIds.filter((id) => id !== params.archiveItemId),
        savedItems: current.savedItems.filter((it) => it.id !== params.archiveItemId),
    });
}
