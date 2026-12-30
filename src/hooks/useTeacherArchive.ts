import { useCallback, useEffect, useState } from 'react';
import {
    AlimModuleId,
    TeacherArchiveItem,
    makeNoteKey,
    resolveTeacherDisplayName,
    resolveTeacherKeyFromUser,
} from '../utils/teacherImpactArchiveEngine';
import {
    TEACHER_ARCHIVE_UPDATED_EVENT,
    TeacherArchiveDocument,
    loadTeacherArchiveFromFirestore,
    readTeacherArchiveLocal,
    removeItemFromTeacherArchive,
    saveTeacherEfficiencyNote,
    togglePinTeacherArchiveItem,
} from '../services/teacherArchiveService';

export function useTeacherArchive(schoolId: string | undefined, currentUser: any) {
    const safeSchoolId = schoolId || 'default';
    const teacherKey = resolveTeacherKeyFromUser(currentUser);
    const teacherName = resolveTeacherDisplayName(currentUser);

    const [archiveDoc, setArchiveDoc] = useState<TeacherArchiveDocument>(() =>
        readTeacherArchiveLocal(safeSchoolId, teacherKey, teacherName)
    );

    useEffect(() => {
        let active = true;
        setArchiveDoc(readTeacherArchiveLocal(safeSchoolId, teacherKey, teacherName));
        loadTeacherArchiveFromFirestore(safeSchoolId, teacherKey, teacherName).then((loaded) => {
            if (active) setArchiveDoc(loaded);
        });

        const handleUpdate = () => {
            if (active) {
                setArchiveDoc(readTeacherArchiveLocal(safeSchoolId, teacherKey, teacherName));
            }
        };

        if (typeof window !== 'undefined') {
            window.addEventListener(TEACHER_ARCHIVE_UPDATED_EVENT, handleUpdate);
        }
        return () => {
            active = false;
            if (typeof window !== 'undefined') {
                window.removeEventListener(TEACHER_ARCHIVE_UPDATED_EVENT, handleUpdate);
            }
        };
    }, [safeSchoolId, teacherKey, teacherName]);

    const getNote = useCallback(
        (module: AlimModuleId, itemId: string): string => {
            const key = makeNoteKey(module, itemId);
            return archiveDoc.notesByKey[key]?.note || '';
        },
        [archiveDoc.notesByKey]
    );

    const saveNote = useCallback(
        async (module: AlimModuleId, itemId: string, note: string) => {
            const updated = await saveTeacherEfficiencyNote({
                schoolId: safeSchoolId,
                teacherKey,
                teacherName,
                module,
                itemId,
                note,
            });
            setArchiveDoc(updated);
            return updated;
        },
        [safeSchoolId, teacherKey, teacherName]
    );

    const isPinned = useCallback(
        (archiveItemId: string): boolean => {
            return archiveDoc.pinnedIds.includes(archiveItemId);
        },
        [archiveDoc.pinnedIds]
    );

    const togglePin = useCallback(
        async (item: TeacherArchiveItem) => {
            const updated = await togglePinTeacherArchiveItem({
                schoolId: safeSchoolId,
                teacherKey,
                teacherName,
                item,
            });
            setArchiveDoc(updated);
            return updated;
        },
        [safeSchoolId, teacherKey, teacherName]
    );

    const removeSaved = useCallback(
        async (archiveItemId: string) => {
            const updated = await removeItemFromTeacherArchive({
                schoolId: safeSchoolId,
                teacherKey,
                teacherName,
                archiveItemId,
            });
            setArchiveDoc(updated);
            return updated;
        },
        [safeSchoolId, teacherKey, teacherName]
    );

    return {
        teacherKey,
        teacherName,
        archiveDoc,
        getNote,
        saveNote,
        isPinned,
        togglePin,
        removeSaved,
    };
}
