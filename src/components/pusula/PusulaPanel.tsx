import { deleteDoc, doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import React, { useState, useEffect, useMemo } from 'react';
import { 
  Compass, 
  LayoutDashboard, 
  BookOpen, 
  Award, 
  Calendar, 
  FileText, 
  Users, 
  Search, 
  ChevronRight, 
  Target, 
  Sparkles,
  Printer,
  Plus
} from 'lucide-react';
import { PusulaStudentProfile, PusulaExam, PusulaPlanItem, PusulaCoachingNote } from '../../types/pusula';
import { isSameStudent } from '../../lib/utils';
import { matchesStudentRecord, resolveStudentUserFromList } from '../../utils/studentIdentity';
import { PusulaDashboard } from './PusulaDashboard';
import { PusulaResources } from './PusulaResources';
import { PusulaExams } from './PusulaExams';
import { PusulaPlan } from './PusulaPlan';
import { PusulaNotes } from './PusulaNotes';
import { PusulaPdfExamImportModal, PdfImportMode } from './PusulaPdfExamImportModal';
import { normalizeExamNameKey } from '../../utils/examPdfParser';
import { inferCurriculumCategoryFromClass } from '../../data/pusulaTopicContent';
import { upsertWeeklyPlanHistory, getCurrentIsoWeekKey } from '../../utils/pusulaPlanScore';
import {
  DEFAULT_WEEKLY_QUESTION_TARGETS,
  resolvePusulaGradeFromClass,
} from '../../utils/pusulaModuleSettingsService';
import { ModalBackdrop } from '../ui/Modals';
import { EmptyState } from '../ui/EmptyState';
import {
  moveToTrashBin,
  restoreFromTrashBin,
  TRASH_RESTORED_EVENT,
  TrashBinItem
} from '../../utils/trashBinService';

interface PusulaPanelProps {
  state: any;
  actions: any;
  selectedClass: string | null;
  selectedStudent: string | null;
  onSelectStudent: (student: string) => void;
  onSelectClass: (className: string) => void;
  classes: Record<string, string[]>;
  activeSchoolId: string;
  activeTab?: string;
  onSelectTab?: (tab: 'dashboard' | 'resources' | 'exams' | 'plan' | 'notes') => void;
  isStudent?: boolean;
  readOnly?: boolean;
  strictClassesOnly?: boolean;
  canAccessPlan?: boolean;
  canAccessNotes?: boolean;
}

export const PusulaPanel: React.FC<PusulaPanelProps> = ({
  state,
  actions,
  selectedClass,
  selectedStudent,
  onSelectStudent,
  onSelectClass,
  classes = {},
  activeSchoolId,
  activeTab,
  onSelectTab,
  isStudent = false,
  readOnly = false,
  strictClassesOnly: _strictClassesOnly = false,
  canAccessPlan = true,
  canAccessNotes = true
}) => {
  const isReadOnly = Boolean(isStudent || readOnly);
  const canEditGoal = !readOnly;
  const [internalTab, setInternalTab] = useState<'dashboard' | 'resources' | 'exams' | 'plan' | 'notes'>('dashboard');
  const rawPusulaTab: 'dashboard' | 'resources' | 'exams' | 'plan' | 'notes' = 
    (activeTab && ['dashboard', 'resources', 'exams', 'plan', 'notes'].includes(activeTab))
      ? (activeTab as any)
      : internalTab;
  const pusulaTab: 'dashboard' | 'resources' | 'exams' | 'plan' | 'notes' =
    (rawPusulaTab === 'plan' && !canAccessPlan) || (rawPusulaTab === 'notes' && !canAccessNotes)
      ? 'dashboard'
      : rawPusulaTab;

  const setPusulaTab = (tab: 'dashboard' | 'resources' | 'exams' | 'plan' | 'notes') => {
    if ((tab === 'plan' && !canAccessPlan) || (tab === 'notes' && !canAccessNotes)) {
      return;
    }
    setInternalTab(tab);
    if (onSelectTab) {
      onSelectTab(tab);
    }
  };

  const [studentSearch, setStudentSearch] = useState('');
  
  // Modals triggerable from anywhere
  const [isOpenExamModal, setIsOpenExamModal] = useState(false);
  const [isOpenNoteModal, setIsOpenNoteModal] = useState(false);
  const [isOpenGoalModal, setIsOpenGoalModal] = useState(false);
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);
  const [pdfModalMode, setPdfModalMode] = useState<PdfImportMode>('okul');
  const [pdfUpdateExamName, setPdfUpdateExamName] = useState<string | null>(null);

  const handleOpenPdfModal = (m: PdfImportMode, updateExamName?: string) => {
    if (isReadOnly) return;
    setPdfModalMode(m);
    setPdfUpdateExamName(updateExamName || null);
    setIsPdfModalOpen(true);
  };

  // Goal modal state
  const [targetSchoolInput, setTargetSchoolInput] = useState('');
  const [targetScoreInput, setTargetScoreInput] = useState('');
  const [weeklyGoalInput, setWeeklyGoalInput] = useState<number>(750);

  interface DeletedExamTombstone {
    name: string;
    date: string;
    deletedAt?: string;
  }

  const LEGACY_DELETED_EXAMS: DeletedExamTombstone[] = [
    { name: 'BH Kurumsal Deneme Sınavı - SDS-1 (Tüm Sınıflar)', date: '2026-11-03' },
    { name: 'BH-6. SINIF(DEVLET)-SDS-1', date: '2026-11-02' },
    { name: 'ABC YAYINLARI', date: '2026-10-07' }
  ];

  // Pusula Profiles Database in memory / Firestore / localStorage
  const storageKey = `pusula_profiles_${activeSchoolId || 'default'}`;
  const deletedStorageKey = `pusula_deleted_exams_${activeSchoolId || 'default'}`;
  const legacyPurgeStorageKey = `pusula_legacy_purge_v1_${activeSchoolId || 'default'}`;

  const [deletedExams, setDeletedExams] = useState<DeletedExamTombstone[]>(() => {
    try {
      const stored = localStorage.getItem(deletedStorageKey);
      const parsed: DeletedExamTombstone[] = stored ? JSON.parse(stored) : [];
      const legacyDone = localStorage.getItem(legacyPurgeStorageKey) === '1';
      if (legacyDone) return Array.isArray(parsed) ? parsed : [];
      const merged = [...(Array.isArray(parsed) ? parsed : [])];
      LEGACY_DELETED_EXAMS.forEach(item => {
        const exists = merged.some(
          m => m.name === item.name && (m.date || '') === (item.date || '')
        );
        if (!exists) merged.push(item);
      });
      return merged;
    } catch {
      return [...LEGACY_DELETED_EXAMS];
    }
  });

  const deletedExamsRef = React.useRef<DeletedExamTombstone[]>(deletedExams);
  React.useEffect(() => {
    deletedExamsRef.current = deletedExams;
  }, [deletedExams]);

  const legacyPurgeDoneRef = React.useRef<boolean>(
    (() => {
      try {
        return localStorage.getItem(legacyPurgeStorageKey) === '1';
      } catch {
        return false;
      }
    })()
  );

  const [profiles, setProfiles] = useState<Record<string, PusulaStudentProfile>>(() => {
    try {
      const stored = localStorage.getItem(storageKey);
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  });

  const profilesRef = React.useRef<Record<string, PusulaStudentProfile>>(profiles);
  React.useEffect(() => {
    profilesRef.current = profiles;
  }, [profiles]);

  const lastLocalSaveTimeRef = React.useRef<number>(0);
  const isSavingToCloudRef = React.useRef<boolean>(false);
  const prevOverflowDocCountRef = React.useRef<number>(0);

  // Safe localStorage writer that never throws QuotaExceededError
  const safeWriteLocalStorage = (key: string, data: Record<string, PusulaStudentProfile>) => {
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch (e) {
      try {
        // Free up space from old school keys if needed
        Object.keys(localStorage).forEach(k => {
          if (k.startsWith('pusula_profiles_') && k !== key) {
            localStorage.removeItem(k);
          }
        });
        localStorage.setItem(key, JSON.stringify(data));
      } catch (innerErr) {
        console.warn("Pusula localStorage quota warning:", innerErr);
      }
    }
  };

  // Helper: Normalize Turkish strings for student/class matching
  const normalizeStr = (str: string) => {
    return (str || '')
      .replace(/İ/g, 'i')
      .replace(/I/g, 'i')
      .replace(/ı/g, 'i')
      .replace(/Ğ/g, 'g')
      .replace(/ğ/g, 'g')
      .replace(/Ü/g, 'u')
      .replace(/ü/g, 'u')
      .replace(/Ş/g, 's')
      .replace(/ş/g, 's')
      .replace(/Ö/g, 'o')
      .replace(/ö/g, 'o')
      .replace(/Ç/g, 'c')
      .replace(/ç/g, 'c')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .trim();
  };

  const extractNameAndNo = (raw: string) => {
    const trimmed = (raw || '').trim();
    const m = trimmed.match(/^(\d+)\s*[-–.]+\s*(.+)$/);
    if (m) return { no: m[1].trim(), nameOnly: m[2].trim() };
    return { no: '', nameOnly: trimmed };
  };

  const cleanPlaceholderGoal = (val?: string): string => {
    const t = (val || '').trim();
    if (!t || t === 'Hedef Belirlenmedi' || t === 'Belirlenmedi') return '';
    return t;
  };

  const isExamMatchingTombstone = (ex: PusulaExam | null | undefined, tomb: DeletedExamTombstone): boolean => {
    if (!ex || !ex.name || !tomb.name) return false;
    const exName = ex.name.trim();
    const tName = tomb.name.trim();
    const nameMatch =
      exName === tName ||
      normalizeStr(exName) === normalizeStr(tName) ||
      normalizeExamNameKey(exName) === normalizeExamNameKey(tName);
    if (!nameMatch) return false;
    const tDate = (tomb.date || '').trim();
    if (tDate) {
      const exDate = (ex.date || '').trim();
      return exDate === tDate;
    }
    return true;
  };

  // Remove linked coaching notes & weekly plan items generated from deleted exam(s)
  const purgeExamExtensionsFromProfile = (
    prof: PusulaStudentProfile,
    removedIds: Set<string>,
    removedNames: string[]
  ): PusulaStudentProfile => {
    if (removedIds.size === 0 && removedNames.length === 0) return prof;
    const normNames = new Set(removedNames.map(n => normalizeStr(n)).filter(Boolean));
    const examKeys = new Set(removedNames.map(n => normalizeExamNameKey(n)).filter(Boolean));
    const lowerNames = removedNames.map(n => n.trim().toLocaleLowerCase('tr-TR')).filter(n => n.length >= 4);

    const matchesRemovedName = (text?: string): boolean => {
      if (!text) return false;
      const tNorm = normalizeStr(text);
      const tKey = normalizeExamNameKey(text);
      if ((tNorm && normNames.has(tNorm)) || (tKey && examKeys.has(tKey))) return true;
      const tLower = text.toLocaleLowerCase('tr-TR');
      return lowerNames.some(ln => tLower.includes(ln));
    };

    const nextNotes = (prof.coachingNotes || []).filter(note => {
      if (!note) return false;
      if (note.sourceExamId && removedIds.has(note.sourceExamId)) return false;
      if (note.sourceExamName && matchesRemovedName(note.sourceExamName)) return false;
      for (const rid of removedIds) {
        if (rid && note.id && note.id.includes(rid)) return false;
      }
      if (
        note.sessionType === 'Deneme Değerlendirmesi' &&
        (matchesRemovedName(note.title) || matchesRemovedName(note.summary))
      ) {
        return false;
      }
      return true;
    });

    const nextPlan = (prof.weeklyPlan || []).filter(item => {
      if (!item) return false;
      if (item.sourceExamId && removedIds.has(item.sourceExamId)) return false;
      if (item.sourceExamName && matchesRemovedName(item.sourceExamName)) return false;
      if (item.notes && matchesRemovedName(item.notes)) return false;
      return true;
    });

    if (
      nextNotes.length === (prof.coachingNotes?.length || 0) &&
      nextPlan.length === (prof.weeklyPlan?.length || 0)
    ) {
      return prof;
    }

    return {
      ...prof,
      coachingNotes: nextNotes,
      weeklyPlan: nextPlan
    };
  };

  const sanitizeTombstone = (t: DeletedExamTombstone): DeletedExamTombstone => {
    const clean: DeletedExamTombstone = {
      name: String(t.name || '').trim(),
      date: String(t.date || '').trim()
    };
    if (typeof t.deletedAt === 'string' && t.deletedAt.trim()) {
      clean.deletedAt = t.deletedAt.trim();
    }
    return clean;
  };

  const mergeTombstones = (
    a: DeletedExamTombstone[],
    b: DeletedExamTombstone[]
  ): DeletedExamTombstone[] => {
    const map = new Map<string, DeletedExamTombstone>();
    [...(a || []), ...(b || [])].forEach(t => {
      if (!t || !t.name) return;
      const key = `${normalizeStr(t.name)}__${(t.date || '').trim()}`;
      if (!map.has(key)) {
        map.set(key, sanitizeTombstone(t));
      }
    });
    return Array.from(map.values());
  };

  const stripDeletedExamsFromProfiles = (
    rawMap: Record<string, PusulaStudentProfile>,
    tombstones: DeletedExamTombstone[]
  ): Record<string, PusulaStudentProfile> => {
    if (!tombstones || tombstones.length === 0) return rawMap;
    const cleaned: Record<string, PusulaStudentProfile> = {};
    Object.entries(rawMap || {}).forEach(([k, prof]) => {
      if (!prof) return;
      const filteredExams = (prof.exams || []).filter(
        ex => !tombstones.some(t => isExamMatchingTombstone(ex, t))
      );
      cleaned[k] = filteredExams.length === (prof.exams?.length || 0)
        ? prof
        : { ...prof, exams: filteredExams };
    });
    return cleaned;
  };

  // Deduplicate alias keys (e.g. "7-A_EFE TUÇDOĞAN" and "7A_20 - EFE TUÇDOĞAN") and strip redundant fields so Firestore documents stay compact
  const deduplicateProfilesMap = (
    rawMap: Record<string, PusulaStudentProfile>
  ): Record<string, PusulaStudentProfile> => {
    const byIdentity = new Map<string, { key: string; profile: PusulaStudentProfile }>();

    const resolveCanonicalTarget = (rawKey: string, prof: PusulaStudentProfile) => {
      const fallbackClass = rawKey.includes('_') ? rawKey.split('_')[0] : 'Genel';
      const fallbackName = rawKey.includes('_') ? rawKey.split('_').slice(1).join('_') : rawKey;
      const stuName = (prof.studentName || fallbackName).trim();
      const clsName = (prof.className || fallbackClass).trim();
      const parts = extractNameAndNo(stuName);
      const normName = normalizeStr(parts.nameOnly);
      const normCls = normalizeStr(clsName);

      for (const [sysCls, stList] of Object.entries(classes || {})) {
        if (normalizeStr(sysCls) !== normCls) continue;
        for (const sysStu of stList || []) {
          const sysParts = extractNameAndNo(sysStu);
          if (
            normalizeStr(sysParts.nameOnly) === normName ||
            (parts.no && parts.no !== '0' && sysParts.no === parts.no)
          ) {
            return {
              canonicalKey: `${sysCls}_${sysStu}`,
              studentName: sysStu,
              className: sysCls,
              identityKey: `${normalizeStr(sysCls)}_${normalizeStr(sysParts.nameOnly)}`
            };
          }
        }
      }

      // If class was generic/empty, try resolving against a unique registered student by exact name
      if (!normCls || normCls === 'genel') {
        const nameMatches: Array<{ sysCls: string; sysStu: string; nameOnly: string }> = [];
        for (const [sysCls, stList] of Object.entries(classes || {})) {
          if (sysCls === 'Hafızlık Havuzu') continue;
          for (const sysStu of stList || []) {
            const sysParts = extractNameAndNo(sysStu);
            if (normalizeStr(sysParts.nameOnly) === normName) {
              nameMatches.push({ sysCls, sysStu, nameOnly: sysParts.nameOnly });
            }
          }
        }
        if (nameMatches.length === 1) {
          const m = nameMatches[0];
          return {
            canonicalKey: `${m.sysCls}_${m.sysStu}`,
            studentName: m.sysStu,
            className: m.sysCls,
            identityKey: `${normalizeStr(m.sysCls)}_${normalizeStr(m.nameOnly)}`
          };
        }
      }

      return {
        canonicalKey: `${clsName}_${stuName}`,
        studentName: stuName,
        className: clsName,
        identityKey: `${normCls}_${normName}`
      };
    };

    const sanitizeExam = (ex: PusulaExam): PusulaExam => {
      const copy: any = { ...ex };
      delete copy.weakAreas;
      return copy as PusulaExam;
    };

    Object.entries(rawMap || {}).forEach(([rawKey, prof]) => {
      if (!prof) return;
      const { canonicalKey, studentName, className, identityKey } = resolveCanonicalTarget(rawKey, prof);
      if (!identityKey || identityKey === '_') return;

      const existingEntry = byIdentity.get(identityKey);
      if (!existingEntry) {
        const examMap = new Map<string, PusulaExam>();
        (prof.exams || []).forEach(ex => {
          if (!ex) return;
          examMap.set(`${(ex.name || '').trim()}_${(ex.date || '').trim()}`, sanitizeExam(ex));
        });
        byIdentity.set(identityKey, {
          key: canonicalKey,
          profile: {
            ...prof,
            studentName,
            className,
            targetSchool: cleanPlaceholderGoal(prof.targetSchool),
            targetScoreOrNet: cleanPlaceholderGoal(prof.targetScoreOrNet),
            exams: Array.from(examMap.values())
          }
        });
      } else {
        const prev = existingEntry.profile;
        const examMap = new Map<string, PusulaExam>();
        (prev.exams || []).forEach(ex => {
          if (!ex) return;
          examMap.set(`${(ex.name || '').trim()}_${(ex.date || '').trim()}`, sanitizeExam(ex));
        });
        (prof.exams || []).forEach(ex => {
          if (!ex) return;
          const dKey = `${(ex.name || '').trim()}_${(ex.date || '').trim()}`;
          const cur = examMap.get(dKey);
          if (!cur || (ex.outcomes?.length || 0) > (cur.outcomes?.length || 0)) {
            examMap.set(dKey, sanitizeExam(ex));
          }
        });

        const preferNewKey =
          canonicalKey.includes(' - ') || !existingEntry.key.includes(' - ');

        byIdentity.set(identityKey, {
          key: preferNewKey ? canonicalKey : existingEntry.key,
          profile: {
            ...prev,
            ...prof,
            studentName: preferNewKey ? studentName : prev.studentName,
            className: preferNewKey ? className : prev.className,
            targetSchool: cleanPlaceholderGoal(prof.targetSchool) || cleanPlaceholderGoal(prev.targetSchool),
            targetScoreOrNet: cleanPlaceholderGoal(prof.targetScoreOrNet) || cleanPlaceholderGoal(prev.targetScoreOrNet),
            weeklyQuestionGoal: prof.weeklyQuestionGoal || prev.weeklyQuestionGoal || 750,
            weeklyPlan:
              (prof.weeklyPlan?.length || 0) >= (prev.weeklyPlan?.length || 0)
                ? prof.weeklyPlan || []
                : prev.weeklyPlan || [],
            coachingNotes:
              (prof.coachingNotes?.length || 0) >= (prev.coachingNotes?.length || 0)
                ? prof.coachingNotes || []
                : prev.coachingNotes || [],
            exams: Array.from(examMap.values())
          }
        });
      }
    });

    const result: Record<string, PusulaStudentProfile> = {};
    byIdentity.forEach(({ key, profile }) => {
      result[key] = profile;
    });
    return result;
  };

  const countTotalExamsInMap = (map: Record<string, PusulaStudentProfile> | null | undefined) => {
    if (!map) return 0;
    return Object.values(map).reduce((sum, p) => sum + (p?.exams?.length || 0), 0);
  };

  const safeWriteMetaStorage = (tombstones: DeletedExamTombstone[], legacyDone: boolean) => {
    try {
      localStorage.setItem(deletedStorageKey, JSON.stringify(tombstones));
      if (legacyDone) {
        localStorage.setItem(legacyPurgeStorageKey, '1');
      }
    } catch {
      // ignore quota errors for small metadata
    }
  };

  // Persist helper (uses safe UTF-8-bounded JSON chunks + parallel multi-document overflow sharding well below Firestore's 1 MiB limit)
  const saveProfiles = async (
    newProfiles: Record<string, PusulaStudentProfile>,
    nextDeletedExams?: DeletedExamTombstone[],
    options?: { legacyPurgeDone?: boolean; throwOnCloudError?: boolean }
  ) => {
    isSavingToCloudRef.current = true;
    lastLocalSaveTimeRef.current = Date.now();
    const activeTombstones = (nextDeletedExams ?? deletedExamsRef.current)
      .filter(t => t && t.name)
      .map(sanitizeTombstone);
    const legacyDone = Boolean(options?.legacyPurgeDone ?? legacyPurgeDoneRef.current);
    const stripped = stripDeletedExamsFromProfiles(newProfiles, activeTombstones);
    const dedupedProfiles = deduplicateProfilesMap(stripped);
    const usersList = Array.isArray(state?.users) ? state.users : [];
    const cleanedProfiles: Record<string, PusulaStudentProfile> = {};
    Object.entries(dedupedProfiles).forEach(([k, prof]) => {
      if (!prof) return;
      const fallbackName = prof.studentName || k.split('_').slice(1).join('_');
      const fallbackCls = prof.className || k.split('_')[0];
      const resolved = resolveStudentUserFromList(usersList, {
        studentId: prof.studentId,
        studentNo: prof.studentNo,
        studentName: fallbackName,
        className: fallbackCls,
      });
      cleanedProfiles[k] = {
        ...prof,
        studentName: prof.studentName || fallbackName,
        ...(resolved.studentId ? { studentId: resolved.studentId } : {}),
        ...(resolved.studentNo ? { studentNo: resolved.studentNo } : {}),
      };
    });

    const commitLocalState = () => {
      deletedExamsRef.current = activeTombstones;
      setDeletedExams(activeTombstones);
      if (legacyDone) {
        legacyPurgeDoneRef.current = true;
      }

      profilesRef.current = cleanedProfiles;
      setProfiles(cleanedProfiles);
      safeWriteLocalStorage(storageKey, cleanedProfiles);
      safeWriteMetaStorage(activeTombstones, legacyDone);
    };

    // For optimistic background edits (notes/goals/single updates), update UI immediately.
    // For strict batch/global operations (throwOnCloudError), wait until Firestore confirms the write
    // so in-flight saves never flash false "duplicate exam" warnings or leave phantom data on error.
    if (!options?.throwOnCloudError) {
      commitLocalState();
    }

    try {
      const schoolDocId = activeSchoolId || 'default';
      const serialized = JSON.stringify(cleanedProfiles);
      // 150,000 UTF-16 chars ≈ 160–185 KB UTF-8; max 2 chunks/doc ≈ 370 KB (safely under 1 MiB Firestore limit)
      const chunkSize = 150000;
      const chunks: string[] = [];
      for (let i = 0; i < serialized.length; i += chunkSize) {
        chunks.push(serialized.slice(i, i + chunkSize));
      }

      const mainChunks = chunks.slice(0, 2);
      const extraChunks = chunks.slice(2);
      const chunksPerExtraDoc = 2;
      const overflowDocCount = Math.ceil(extraChunks.length / chunksPerExtraDoc);
      const nowIso = new Date().toISOString();

      // Write all overflow parts in parallel BEFORE switching the main document pointer
      if (overflowDocCount > 0) {
        const partWrites: Array<Promise<void>> = [];
        for (let pIdx = 0; pIdx < overflowDocCount; pIdx++) {
          const partSlice = extraChunks.slice(
            pIdx * chunksPerExtraDoc,
            (pIdx + 1) * chunksPerExtraDoc
          );
          partWrites.push(
            setDoc(doc(db, 'pusula_coaching', `${schoolDocId}_part_${pIdx + 1}`), {
              profilesChunks: partSlice,
              updatedAt: nowIso
            })
          );
        }
        await Promise.all(partWrites);
      }

      await setDoc(doc(db, 'pusula_coaching', schoolDocId), {
        profilesChunks: mainChunks,
        overflowDocCount,
        deletedExams: activeTombstones,
        legacyPurge20261126Done: legacyDone,
        updatedAt: nowIso
      });

      // Clean up any leftover overflow shard docs from previously larger payloads
      const prevOverflow = prevOverflowDocCountRef.current;
      prevOverflowDocCountRef.current = overflowDocCount;
      if (prevOverflow > overflowDocCount) {
        const staleDeletes: Array<Promise<void>> = [];
        for (let staleIdx = overflowDocCount + 1; staleIdx <= prevOverflow; staleIdx++) {
          staleDeletes.push(
            deleteDoc(doc(db, 'pusula_coaching', `${schoolDocId}_part_${staleIdx}`)).catch(() => {})
          );
        }
        await Promise.all(staleDeletes);
      }

      if (options?.throwOnCloudError) {
        commitLocalState();
      }
    } catch (err: any) {
      console.error('Pusula Firestore save error:', err);
      const rawMsg = String(err?.message || err?.code || '');
      const isQuotaErr =
        rawMsg.toLowerCase().includes('quota') ||
        rawMsg.toLowerCase().includes('resource-exhausted') ||
        rawMsg.toLowerCase().includes('resource_exhausted') ||
        err?.code === 'resource-exhausted';
      const friendlyErr = isQuotaErr
        ? 'Firebase Firestore günlük ücretsiz kullanım kotası doldu. Kota yarın (Pasifik gece yarısı) sıfırlanır veya Firebase Console üzerinden yükseltilebilir.'
        : `Veriler bulut veritabanına kaydedilemedi (${rawMsg || 'Bağlantı hatası'}). Lütfen tekrar deneyin.`;
      if (options?.throwOnCloudError) {
        throw new Error(friendlyErr);
      }
      if (actions?.showToast) {
        actions.showToast(friendlyErr, 'error');
      }
    } finally {
      lastLocalSaveTimeRef.current = Date.now();
      isSavingToCloudRef.current = false;
    }
  };

  // Strip any tombstoned/legacy-deleted exams from initial localStorage cache immediately on mount
  React.useEffect(() => {
    const activeTombstones = legacyPurgeDoneRef.current
      ? deletedExamsRef.current
      : mergeTombstones(deletedExamsRef.current, LEGACY_DELETED_EXAMS);
    const cleaned = deduplicateProfilesMap(
      stripDeletedExamsFromProfiles(profilesRef.current, activeTombstones)
    );
    if (countTotalExamsInMap(cleaned) !== countTotalExamsInMap(profilesRef.current)) {
      profilesRef.current = cleaned;
      setProfiles(cleaned);
      safeWriteLocalStorage(storageKey, cleaned);
    }
  }, [storageKey]);

  // Immediately refresh in-memory Pusula state when an exam is restored from Trash Bin
  useEffect(() => {
    const handleTrashRestored = (ev: Event) => {
      const detail = (ev as CustomEvent<TrashBinItem>).detail;
      if (
        !detail ||
        (detail.restoreStrategy !== 'pusula_student_exam' &&
          detail.restoreStrategy !== 'pusula_global_exam')
      ) {
        return;
      }
      const schoolDocId = activeSchoolId || 'default';
      if (detail.schoolId && detail.schoolId !== schoolDocId) return;
      try {
        const storedProfiles = localStorage.getItem(storageKey);
        if (storedProfiles) {
          const parsed = JSON.parse(storedProfiles);
          if (parsed && typeof parsed === 'object') {
            profilesRef.current = parsed;
            setProfiles(parsed);
          }
        }
        const storedMeta = localStorage.getItem(`pusula_meta_${schoolDocId}`);
        if (storedMeta) {
          const parsedMeta = JSON.parse(storedMeta);
          if (Array.isArray(parsedMeta?.deletedExams)) {
            deletedExamsRef.current = parsedMeta.deletedExams;
            setDeletedExams(parsedMeta.deletedExams);
          }
        }
      } catch {
        // Firestore onSnapshot will still reconcile
      }
    };
    window.addEventListener(TRASH_RESTORED_EVENT, handleTrashRestored);
    return () => window.removeEventListener(TRASH_RESTORED_EVENT, handleTrashRestored);
  }, [activeSchoolId, storageKey]);

  // Sync with Firestore (Firestore is authoritative so deleted exams are never resurrected from stale localStorage)
  useEffect(() => {
    let isSubscribed = true;
    let hasPersistedLegacyPurge = false;
    let hasAutoSyncedInitial = false;
    let unsub: (() => void) | null = null;
    (async () => {
      try {
        if (!isSubscribed) return;
        const schoolDocId = activeSchoolId || 'default';
        const docRef = doc(db, 'pusula_coaching', schoolDocId);
        
        unsub = onSnapshot(docRef, async (snap) => {
          if (!isSubscribed) return;
          // Ignore snapshots while a local cloud save is in flight or immediately after it finishes
          if (isSavingToCloudRef.current || Date.now() - lastLocalSaveTimeRef.current < 4000) return;

          if (snap.exists()) {
            const data = snap.data();
            let remoteProfiles: Record<string, PusulaStudentProfile> | null = null;

            if (Array.isArray(data?.profilesChunks) && data.profilesChunks.length > 0) {
              try {
                const allChunks: string[] = [...data.profilesChunks];
                const overflowCount = Number(data?.overflowDocCount || 0);
                prevOverflowDocCountRef.current = overflowCount;
                if (overflowCount > 0) {
                  const partSnaps = await Promise.all(
                    Array.from({ length: overflowCount }, (_, idx) =>
                      getDoc(doc(db, 'pusula_coaching', `${schoolDocId}_part_${idx + 1}`))
                    )
                  );
                  for (const partSnap of partSnaps) {
                    if (partSnap.exists() && Array.isArray(partSnap.data()?.profilesChunks)) {
                      allChunks.push(...partSnap.data()!.profilesChunks);
                    }
                  }
                }
                if (!isSubscribed || isSavingToCloudRef.current) return;
                remoteProfiles = JSON.parse(allChunks.join(''));
              } catch (e) {
                console.warn("Pusula profilesChunks parse error:", e);
              }
            } else if (typeof data?.profilesJson === 'string' && data.profilesJson) {
              try {
                remoteProfiles = JSON.parse(data.profilesJson);
              } catch (e) {
                console.warn("Pusula profilesJson parse error:", e);
              }
            } else if (data?.profiles && typeof data.profiles === 'object') {
              remoteProfiles = data.profiles;
            }

            const remoteDeletedExams: DeletedExamTombstone[] = Array.isArray(data?.deletedExams)
              ? data.deletedExams.filter((t: any) => t && t.name).map(sanitizeTombstone)
              : [];
            const remoteLegacyDone = Boolean(data?.legacyPurge20261126Done);
            const effectiveTombstones = remoteLegacyDone
              ? remoteDeletedExams
              : mergeTombstones(remoteDeletedExams, LEGACY_DELETED_EXAMS);

            if (JSON.stringify(deletedExamsRef.current) !== JSON.stringify(effectiveTombstones)) {
              deletedExamsRef.current = effectiveTombstones;
              setDeletedExams(effectiveTombstones);
            }
            if (remoteLegacyDone) {
              legacyPurgeDoneRef.current = true;
            }
            safeWriteMetaStorage(effectiveTombstones, remoteLegacyDone);

            if (remoteProfiles) {
              const rawCount = countTotalExamsInMap(remoteProfiles);
              const cleanedRemote = deduplicateProfilesMap(
                stripDeletedExamsFromProfiles(remoteProfiles, effectiveTombstones)
              );
              const cleanedCount = countTotalExamsInMap(cleanedRemote);

              const nextSerialized = JSON.stringify(cleanedRemote);
              const curSerialized = JSON.stringify(profilesRef.current);
              if (nextSerialized !== curSerialized) {
                profilesRef.current = cleanedRemote;
                setProfiles(cleanedRemote);
                safeWriteLocalStorage(storageKey, cleanedRemote);
              }

              // Persist legacy/tombstone purge to Firestore once when a writable user opens PUSULA
              if (
                !isReadOnly &&
                !hasPersistedLegacyPurge &&
                (!remoteLegacyDone || cleanedCount < rawCount)
              ) {
                hasPersistedLegacyPurge = true;
                legacyPurgeDoneRef.current = true;
                await saveProfiles(cleanedRemote, effectiveTombstones, { legacyPurgeDone: true });
              }
            }
          } else if (!isReadOnly && !hasAutoSyncedInitial && countTotalExamsInMap(profilesRef.current) > 0) {
            hasAutoSyncedInitial = true;
            const effectiveTombstones = mergeTombstones(deletedExamsRef.current, LEGACY_DELETED_EXAMS);
            const cleanedLocal = deduplicateProfilesMap(
              stripDeletedExamsFromProfiles(profilesRef.current, effectiveTombstones)
            );
            legacyPurgeDoneRef.current = true;
            await saveProfiles(cleanedLocal, effectiveTombstones, { legacyPurgeDone: true });
          }
        }, (err) => {
          console.warn("Pusula firestore listener note:", err);
        });

        if (!isSubscribed && unsub) {
          unsub();
          unsub = null;
        }
      } catch (e) {
        console.warn("Pusula init error:", e);
      }
    })();

    return () => {
      isSubscribed = false;
      if (unsub) {
        unsub();
        unsub = null;
      }
    };
  }, [activeSchoolId, storageKey, isReadOnly]);

  // Find profile by exact key, unique studentId/studentNo, or normalized student name / class
  const findProfileForStudent = (stuName?: string | null, clsName?: string | null): PusulaStudentProfile | null => {
    if (!stuName) return null;
    const usersList = Array.isArray(state?.users) ? state.users : [];
    const resolvedIdentity = resolveStudentUserFromList(usersList, {
      studentName: stuName,
      className: clsName || undefined,
    });

    const exactKey = `${clsName || 'Genel'}_${stuName}`;
    if (profiles[exactKey]) {
      const candidate = profiles[exactKey];
      if (!resolvedIdentity.studentId || !candidate.studentId || candidate.studentId === resolvedIdentity.studentId) {
        return candidate;
      }
    }

    const matchingProfiles: PusulaStudentProfile[] = [];
    Object.entries(profiles).forEach(([k, p]) => {
      if (!p) return;
      if (
        resolvedIdentity.studentId &&
        p.studentId &&
        String(p.studentId).trim() === resolvedIdentity.studentId
      ) {
        matchingProfiles.push(p);
        return;
      }
      const pName = p.studentName || k.split('_').slice(1).join('_');
      const pCls = p.className || k.split('_')[0];
      if (
        matchesStudentRecord(
          { ...p, studentName: pName, className: pCls },
          {
            studentId: resolvedIdentity.studentId || undefined,
            studentNo: resolvedIdentity.studentNo || undefined,
            studentName: stuName,
            className: clsName || undefined,
          },
          k
        )
      ) {
        matchingProfiles.push(p);
      }
    });

    if (matchingProfiles.length > 0) {
      if (matchingProfiles.length === 1) return matchingProfiles[0];
      const base = { ...matchingProfiles[0] };
      const examMap = new Map<string, PusulaExam>();
      matchingProfiles.forEach(mp => {
        (mp.exams || []).forEach(ex => {
          if (!ex) return;
          const dedupKey = `${ex.name}_${ex.date}`;
          const existing = examMap.get(dedupKey);
          if (!existing || (ex.outcomes?.length || 0) >= (existing.outcomes?.length || 0)) {
            examMap.set(dedupKey, ex);
          }
        });
      });
      base.exams = Array.from(examMap.values());
      return base;
    }

    const anyMatch = Object.values(profiles).find(p => p && isSameStudent(p.studentName || '', stuName));
    return anyMatch || null;
  };

  // Resolve the active student's authoritative class (falls back to classes roster lookup if student user lacks classLevel)
  const resolvedStudentClass = useMemo(() => {
    const direct = (selectedClass || '').trim();
    if (direct && direct !== 'Genel' && inferCurriculumCategoryFromClass(direct)) {
      return direct;
    }
    const userCls = String(state?.currentUser?.classLevel || '').trim();
    if (isStudent && userCls && inferCurriculumCategoryFromClass(userCls)) {
      return userCls;
    }
    const lookupStudentName = selectedStudent || (isStudent ? String(state?.currentUser?.name || '').trim() : '');
    if (lookupStudentName) {
      for (const [clsKey, stuList] of Object.entries(classes || {})) {
        if (clsKey === 'Hafızlık Havuzu') continue;
        if ((stuList || []).some((s) => isSameStudent(s, lookupStudentName))) {
          return clsKey;
        }
      }
    }
    return direct || userCls || '';
  }, [selectedClass, selectedStudent, classes, isStudent, state?.currentUser?.classLevel, state?.currentUser?.name]);

  const studentKey = selectedStudent ? `${resolvedStudentClass || 'Genel'}_${selectedStudent}` : null;
  const foundProfile = findProfileForStudent(selectedStudent, resolvedStudentClass);

  const inferredDefaultCategory = (inferCurriculumCategoryFromClass(resolvedStudentClass || foundProfile?.className) || 'LGS') as PusulaStudentProfile['currentCategory'];
  const currentProfile: PusulaStudentProfile = foundProfile || {
    studentName: selectedStudent || '',
    className: resolvedStudentClass || '',
    targetSchool: '',
    targetScoreOrNet: '',
    weeklyQuestionGoal: 750,
    currentCategory: inferredDefaultCategory,
    exams: [],
    weeklyPlan: [],
    curriculumProgress: {},
    coachingNotes: [],
    testResults: {}
  };

  // Helper: sync updates across any matching alias keys for the active student
  const applyFieldsToMatchingStudentKeys = (
    baseMap: Record<string, PusulaStudentProfile>,
    targetKey: string,
    updatedProfile: PusulaStudentProfile,
    updatedFields: Partial<PusulaStudentProfile>
  ): Record<string, PusulaStudentProfile> => {
    const nextProfiles = { ...baseMap, [targetKey]: updatedProfile };
    const normTargetName = normalizeStr(extractNameAndNo(updatedProfile.studentName || selectedStudent || '').nameOnly);
    const normTargetCls = normalizeStr(updatedProfile.className || selectedClass || '');

    Object.entries(nextProfiles).forEach(([k, p]) => {
      if (k === targetKey || !p) return;
      const pName = normalizeStr(extractNameAndNo(p.studentName || k.split('_').slice(1).join('_')).nameOnly);
      const pCls = normalizeStr(p.className || k.split('_')[0] || '');
      if (normTargetName && pName === normTargetName && (!normTargetCls || !pCls || pCls === 'genel' || pCls === normTargetCls)) {
        nextProfiles[k] = {
          ...p,
          ...updatedFields
        };
      }
    });
    return nextProfiles;
  };

  // Update active student profile (only non-readOnly teachers/admins allowed to modify)
  const handleUpdateProfile = (updatedFields: Partial<PusulaStudentProfile>) => {
    if (isReadOnly) return;
    const targetKey = studentKey || (foundProfile ? `${foundProfile.className || 'Genel'}_${foundProfile.studentName}` : null);
    if (!targetKey) return;

    let effectiveFields: Partial<PusulaStudentProfile> = { ...updatedFields };
    // If exams were removed from this student's profile, also clean up any coaching notes / plan items linked to those removed exams
    if (Array.isArray(updatedFields.exams) && updatedFields.exams.length < (currentProfile.exams?.length || 0)) {
      const remainingIds = new Set(updatedFields.exams.map(e => e.id));
      const removedExams = (currentProfile.exams || []).filter(e => !remainingIds.has(e.id));
      if (removedExams.length > 0) {
        const cleanedForStudent = purgeExamExtensionsFromProfile(
          { ...currentProfile, ...effectiveFields },
          new Set(removedExams.map(e => e.id).filter(Boolean)),
          removedExams.map(e => e.name).filter(Boolean)
        );
        effectiveFields = {
          ...effectiveFields,
          coachingNotes: cleanedForStudent.coachingNotes,
          weeklyPlan: cleanedForStudent.weeklyPlan
        };
      }
    }

    // Keep year-round weeklyPlanHistory synchronized whenever weeklyPlan is modified
    if (Array.isArray(effectiveFields.weeklyPlan) && !effectiveFields.weeklyPlanHistory) {
      effectiveFields.weeklyPlanHistory = upsertWeeklyPlanHistory(
        currentProfile.weeklyPlanHistory,
        effectiveFields.weeklyPlan
      );
    }

    const updated = {
      ...currentProfile,
      ...effectiveFields
    };
    const newProfiles = applyFieldsToMatchingStudentKeys(
      profilesRef.current,
      targetKey,
      updated,
      effectiveFields
    );

    // If a new exam was explicitly added via manual entry, ensure it isn't blocked by a previous tombstone
    let nextDeleted = deletedExamsRef.current;
    if (Array.isArray(updatedFields.exams) && updatedFields.exams.length > (currentProfile.exams?.length || 0)) {
      nextDeleted = nextDeleted.filter(
        t => !updatedFields.exams!.some(ex => isExamMatchingTombstone(ex, t))
      );
    }
    saveProfiles(newProfiles, nextDeleted);
  };

  // Allow logged-in students (and non-readOnly users) to save their own topic completion & test results to Firestore in real time
  const handleStudentSaveTopicProgress = async (
    subject: string,
    topicName: string,
    updates: Partial<import('../../types/pusula').PusulaTopicProgress>
  ) => {
    if (readOnly) return;
    const effectiveCls = resolvedStudentClass || foundProfile?.className || currentProfile.className || 'Genel';
    const effectiveStu = selectedStudent || foundProfile?.studentName || currentProfile.studentName;
    if (!effectiveStu) return;

    // Prefer canonical registered roster name if available so teacher view sees exact match immediately
    let canonicalStudentName = effectiveStu;
    const rosterList = classes?.[effectiveCls] || [];
    const rosterMatch = rosterList.find((s) => isSameStudent(s, effectiveStu));
    if (rosterMatch) canonicalStudentName = rosterMatch;

    const targetKey = `${effectiveCls}_${canonicalStudentName}`;
    const existingProg = currentProfile.curriculumProgress?.[subject]?.[topicName] || {
      seen: false,
      status: 'unstarted' as const,
      solvedQuestions: 0,
      targetQuestions: 150,
      resources: [],
      resourceStatus: {},
    };

    const nextTopicProg = {
      ...existingProg,
      ...updates,
    };

    const nextCurriculumProgress = {
      ...(currentProfile.curriculumProgress || {}),
      [subject]: {
        ...(currentProfile.curriculumProgress?.[subject] || {}),
        [topicName]: nextTopicProg,
      },
    };

    // If student marked topic completed, also tick matching study items in their weeklyPlan
    let nextWeeklyPlan = currentProfile.weeklyPlan || [];
    if (updates.status === 'completed' && nextWeeklyPlan.length > 0) {
      nextWeeklyPlan = nextWeeklyPlan.map((item) =>
        item.subject === subject && item.topic === topicName && item.type === 'study'
          ? { ...item, completed: true }
          : item
      );
    }

    const updatedFields: Partial<PusulaStudentProfile> = {
      curriculumProgress: nextCurriculumProgress,
      weeklyPlan: nextWeeklyPlan,
      weeklyPlanHistory: upsertWeeklyPlanHistory(currentProfile.weeklyPlanHistory, nextWeeklyPlan),
    };

    const updatedProfile: PusulaStudentProfile = {
      ...currentProfile,
      studentName: currentProfile.studentName || canonicalStudentName,
      className: currentProfile.className || effectiveCls,
      ...updatedFields,
    };

    const newProfiles = applyFieldsToMatchingStudentKeys(
      profilesRef.current,
      targetKey,
      updatedProfile,
      updatedFields
    );

    await saveProfiles(newProfiles);
  };

  // Allow logged-in students to mark/unmark their weekly study plan items as "Tamamladım" and sync year-round average to Firestore
  const handleStudentTogglePlanItem = async (itemId: string) => {
    if (readOnly) return;
    const effectiveCls = resolvedStudentClass || foundProfile?.className || currentProfile.className || 'Genel';
    const effectiveStu = selectedStudent || foundProfile?.studentName || currentProfile.studentName;
    if (!effectiveStu) return;

    let canonicalStudentName = effectiveStu;
    const rosterList = classes?.[effectiveCls] || [];
    const rosterMatch = rosterList.find((s) => isSameStudent(s, effectiveStu));
    if (rosterMatch) canonicalStudentName = rosterMatch;

    const targetKey = `${effectiveCls}_${canonicalStudentName}`;
    const nowIso = new Date().toISOString();
    const weekKey = getCurrentIsoWeekKey();
    const currentPlan = Array.isArray(currentProfile.weeklyPlan) ? currentProfile.weeklyPlan : [];

    const nextWeeklyPlan = currentPlan.map((item) => {
      if (item.id !== itemId) return item;
      const nextCompleted = !item.completed;
      return {
        ...item,
        completed: nextCompleted,
        completedAt: nextCompleted ? nowIso : undefined,
        completedBy: nextCompleted ? ('student' as const) : undefined,
        weekKey: item.weekKey || weekKey,
      };
    });

    const nextHistory = upsertWeeklyPlanHistory(
      currentProfile.weeklyPlanHistory,
      nextWeeklyPlan,
      weekKey
    );

    const updatedFields: Partial<PusulaStudentProfile> = {
      weeklyPlan: nextWeeklyPlan,
      weeklyPlanHistory: nextHistory,
    };

    const updatedProfile: PusulaStudentProfile = {
      ...currentProfile,
      studentName: currentProfile.studentName || canonicalStudentName,
      className: currentProfile.className || effectiveCls,
      ...updatedFields,
    };

    const newProfiles = applyFieldsToMatchingStudentKeys(
      profilesRef.current,
      targetKey,
      updatedProfile,
      updatedFields
    );

    await saveProfiles(newProfiles);
    const toggledItem = nextWeeklyPlan.find((i) => i.id === itemId);
    if (actions?.showToast && toggledItem) {
      actions.showToast(
        toggledItem.completed
          ? `"${toggledItem.topic || toggledItem.subject}" tamamlandı olarak kaydedildi.`
          : 'Görev bekleyenlere geri alındı.',
        'success'
      );
    }
  };

  // Batch add a Pusula topic study assignment to one student or an entire class in a single Firestore write
  const handleBatchAssignStudyPlan = async (params: {
    targets: Array<{ className: string; studentName: string }>;
    subject: string;
    topicName: string;
    category: string;
    notes: string;
    targetCount?: number;
  }) => {
    if (isReadOnly || !params.targets || params.targets.length === 0) return;

    const TURKISH_DAYS: Array<PusulaPlanItem['day']> = [
      'Pazar',
      'Pazartesi',
      'Salı',
      'Çarşamba',
      'Perşembe',
      'Cuma',
      'Cumartesi',
    ];
    const todayDay = TURKISH_DAYS[new Date().getDay()] || 'Pazartesi';
    const baseProfiles: Record<string, PusulaStudentProfile> = { ...profilesRef.current };

    params.targets.forEach(({ className, studentName }, idx) => {
      const targetKey = `${className || 'Genel'}_${studentName}`;
      const existing =
        baseProfiles[targetKey] ||
        findProfileForStudent(studentName, className) || {
          studentName,
          className,
          targetSchool: '',
          targetScoreOrNet: '',
          weeklyQuestionGoal: 750,
          currentCategory: (inferCurriculumCategoryFromClass(className) || params.category || 'LGS') as PusulaStudentProfile['currentCategory'],
          exams: [],
          weeklyPlan: [],
          curriculumProgress: {},
          coachingNotes: [],
          testResults: {},
        };

      const newPlanItem: PusulaPlanItem = {
        id: `study_asgn_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        day: todayDay,
        subject: params.subject,
        topic: params.topicName,
        targetCount: params.targetCount || undefined,
        completed: false,
        type: 'study',
        notes: params.notes,
      };

      const existingTopicProg = existing.curriculumProgress?.[params.subject]?.[params.topicName] || {
        seen: false,
        status: 'unstarted' as const,
        solvedQuestions: 0,
        targetQuestions: 150,
        resources: [],
        resourceStatus: {},
      };

      const nextTopicProg =
        existingTopicProg.status === 'unstarted'
          ? { ...existingTopicProg, status: 'in_progress' as const, seen: true }
          : existingTopicProg;

      const updated: PusulaStudentProfile = {
        ...existing,
        studentName: existing.studentName || studentName,
        className: existing.className || className,
        weeklyPlan: [newPlanItem, ...(existing.weeklyPlan || [])],
        curriculumProgress: {
          ...(existing.curriculumProgress || {}),
          [params.subject]: {
            ...(existing.curriculumProgress?.[params.subject] || {}),
            [params.topicName]: nextTopicProg,
          },
        },
      };

      baseProfiles[targetKey] = updated;
    });

    await saveProfiles(baseProfiles);
  };

  // Update student goal (teachers, admins, AND the student themselves can edit their own goal unless readOnly=true)
  const handleUpdateStudentGoal = async (goalPatch: {
    targetSchool?: string;
    targetScoreOrNet?: string;
    weeklyQuestionGoal?: number;
  }) => {
    if (!canEditGoal) return;
    const targetKey = studentKey || (foundProfile ? `${foundProfile.className || 'Genel'}_${foundProfile.studentName}` : null);
    if (!targetKey) return;

    const sanitizedFields: Partial<PusulaStudentProfile> = {};
    if (goalPatch.targetSchool !== undefined) {
      sanitizedFields.targetSchool = cleanPlaceholderGoal(goalPatch.targetSchool);
    }
    if (goalPatch.targetScoreOrNet !== undefined) {
      sanitizedFields.targetScoreOrNet = cleanPlaceholderGoal(goalPatch.targetScoreOrNet);
    }
    if (goalPatch.weeklyQuestionGoal !== undefined) {
      sanitizedFields.weeklyQuestionGoal = Math.max(50, Number(goalPatch.weeklyQuestionGoal) || 750);
    }

    const updated: PusulaStudentProfile = {
      ...currentProfile,
      ...sanitizedFields
    };
    const newProfiles = applyFieldsToMatchingStudentKeys(
      profilesRef.current,
      targetKey,
      updated,
      sanitizedFields
    );

    const activeTombstones = legacyPurgeDoneRef.current
      ? deletedExamsRef.current
      : mergeTombstones(deletedExamsRef.current, LEGACY_DELETED_EXAMS);

    await saveProfiles(newProfiles, activeTombstones, { legacyPurgeDone: true });
    if (actions?.showToast) {
      actions.showToast('Öğrenci hedefi başarıyla güncellendi.', 'success');
    }
  };

  // Batch save multiple students' exam results from PDF
  const handleBatchSaveExams = async (
    items: Array<{
      studentKey: string;
      studentName: string;
      className: string;
      studentNo?: string;
      exam: PusulaExam;
    }>
  ) => {
    if (isReadOnly || !items || items.length === 0) return;

    const incomingExamName = (items[0]?.exam?.name || '').trim();
    if (!incomingExamName) {
      throw new Error('Deneme adı zorunludur.');
    }

    const incomingNormExamName = normalizeExamNameKey(incomingExamName);
    const activeNameSetForDupCheck = new Set(
      allStudentsList.map(item => normalizeStr(extractNameAndNo(item.student).nameOnly))
    );
    const existingDuplicate = Object.values(profilesRef.current || {}).find(prof => {
      if (!prof || !Array.isArray(prof.exams)) return false;
      if (activeNameSetForDupCheck.size > 0) {
        const normP = normalizeStr(extractNameAndNo(prof.studentName || '').nameOnly);
        if (!activeNameSetForDupCheck.has(normP)) return false;
      }
      return prof.exams.some(ex => ex?.name && normalizeExamNameKey(ex.name) === incomingNormExamName);
    });
    if (existingDuplicate) {
      throw new Error(
        `"${incomingExamName}" adıyla sistemde zaten kayıtlı bir deneme bulunmaktadır. Mükerrer kaydı önlemek için lütfen farklı bir deneme adı girin.`
      );
    }

    const newProfiles: Record<string, PusulaStudentProfile> = { ...profilesRef.current };

    const upsertExamToKey = (key: string, sName: string, cName: string, exam: PusulaExam) => {
      const existing = newProfiles[key] || {
        studentName: sName,
        className: cName,
        targetSchool: '',
        targetScoreOrNet: '',
        weeklyQuestionGoal: 750,
        currentCategory: exam.type === 'LGS' ? 'LGS' : 'YKS',
        exams: [],
        weeklyPlan: [],
        curriculumProgress: {},
        coachingNotes: [],
        testResults: {}
      };

      const existingExams = existing.exams || [];
      const filtered = existingExams.filter(
        e => e.id !== exam.id && !(e.name === exam.name && e.date === exam.date)
      );

      newProfiles[key] = {
        ...existing,
        studentName: existing.studentName || sName,
        className: existing.className || cName,
        exams: [exam, ...filtered]
      };
    };

    items.forEach(({ studentKey: itemKey, studentName, className, studentNo, exam }) => {
      const normName = normalizeStr(extractNameAndNo(studentName).nameOnly);
      const normCls = normalizeStr(className);
      let matchedCanonicalKey = false;

      // 1. Sync to exact/normalized registered student key in `classes` (match by name first so a wrong PDF studentNo never overwrites a classmate)
      Object.entries(classes || {}).forEach(([clsKey, stList]) => {
        if (clsKey === 'Hafızlık Havuzu') return;
        if (normalizeStr(clsKey) !== normCls) return;
        const nameMatches = (stList || []).filter(sysStuName => {
          const sysParts = extractNameAndNo(sysStuName);
          return sysStuName === studentName || normalizeStr(sysParts.nameOnly) === normName;
        });

        if (nameMatches.length > 0) {
          nameMatches.forEach(sysStuName => {
            const sysKey = `${clsKey}_${sysStuName}`;
            upsertExamToKey(sysKey, sysStuName, clsKey, exam);
            matchedCanonicalKey = true;
          });
        } else if (studentNo && studentNo !== '0') {
          const noMatches = (stList || []).filter(sysStuName => {
            const sysParts = extractNameAndNo(sysStuName);
            return sysParts.no === studentNo;
          });
          if (noMatches.length === 1) {
            const sysStuName = noMatches[0];
            const sysKey = `${clsKey}_${sysStuName}`;
            upsertExamToKey(sysKey, sysStuName, clsKey, exam);
            matchedCanonicalKey = true;
          }
        }
      });

      // 2. Also update itemKey if no canonical class key matched or if itemKey already exists
      if (!matchedCanonicalKey || newProfiles[itemKey]) {
        upsertExamToKey(itemKey, studentName, className, exam);
      }

      // 3. Also update any existing profile key in `newProfiles` that belongs to this same student
      Object.keys(newProfiles).forEach(existingKey => {
        const p = newProfiles[existingKey];
        if (!p) return;
        const pParts = extractNameAndNo(p.studentName || existingKey.split('_').slice(1).join('_'));
        const normPName = normalizeStr(pParts.nameOnly);
        const normPCls = normalizeStr(p.className || existingKey.split('_')[0] || '');
        if (normPName && normPName === normName && (!normCls || !normPCls || normPCls === normCls)) {
          upsertExamToKey(existingKey, p.studentName || studentName, p.className || className, exam);
        }
      });
    });

    // If a teacher explicitly re-uploads a previously deleted exam name, remove any matching tombstone so it isn't stripped
    const nextDeleted = deletedExamsRef.current.filter(t => {
      if (!t || !t.name) return false;
      const tNorm = normalizeExamNameKey(t.name);
      const tCompact = normalizeStr(t.name);
      if (tNorm === incomingNormExamName || tCompact === normalizeStr(incomingExamName)) {
        return false;
      }
      return !items.some(it => isExamMatchingTombstone(it.exam, t));
    });

    await saveProfiles(newProfiles, nextDeleted, { legacyPurgeDone: true, throwOnCloudError: true });

    // If no student is currently selected, select the first saved student so the user sees the result immediately
    if (!selectedStudent && items[0]) {
      onSelectClass(items[0].className);
      onSelectStudent(items[0].studentName);
    }

    if (actions?.showToast) {
      actions.showToast(
        `${items.length} öğrencinin profiline "${items[0]?.exam?.name || 'Deneme Sınavı'}" sonuçları ve kazanım analizleri kaydedildi.`,
        'success'
      );
    }
  };

  // Update ONLY missing/parsed outcomes on an existing exam without creating a duplicate exam
  const handleBatchUpdateExamOutcomes = async (
    targetExamName: string,
    items: Array<{
      studentKey: string;
      studentName: string;
      className: string;
      studentNo?: string;
      outcomes: PusulaExam['outcomes'];
      mistakeTopics: string[];
      topicMistakesBySubject: Record<string, string[]>;
    }>
  ) => {
    if (isReadOnly || !items || items.length === 0) return;
    const normTarget = normalizeExamNameKey(targetExamName);
    if (!normTarget) {
      throw new Error('Güncellenecek deneme adı geçersiz.');
    }

    const newProfiles: Record<string, PusulaStudentProfile> = { ...profilesRef.current };
    let updatedProfilesCount = 0;

    const patchExamOutcomesOnKey = (
      key: string,
      outcomes: PusulaExam['outcomes'],
      mistakeTopics: string[],
      topicMistakesBySubject: Record<string, string[]>
    ): boolean => {
      const existing = newProfiles[key];
      if (!existing || !Array.isArray(existing.exams)) return false;
      let changed = false;
      const nextExams = existing.exams.map(ex => {
        if (!ex?.name || normalizeExamNameKey(ex.name) !== normTarget) return ex;
        changed = true;
        return {
          ...ex,
          outcomes: outcomes || [],
          mistakeTopics: mistakeTopics || [],
          topicMistakesBySubject: topicMistakesBySubject || {}
        };
      });
      if (!changed) return false;
      newProfiles[key] = { ...existing, exams: nextExams };
      return true;
    };

    items.forEach(({ studentKey: itemKey, studentName, className, outcomes, mistakeTopics, topicMistakesBySubject }) => {
      if (!outcomes || outcomes.length === 0) return;
      const normName = normalizeStr(extractNameAndNo(studentName).nameOnly);
      const normCls = normalizeStr(className);
      let hit = false;

      if (patchExamOutcomesOnKey(itemKey, outcomes, mistakeTopics, topicMistakesBySubject)) {
        hit = true;
      }

      Object.keys(newProfiles).forEach(existingKey => {
        const p = newProfiles[existingKey];
        if (!p) return;
        const pParts = extractNameAndNo(p.studentName || existingKey.split('_').slice(1).join('_'));
        const normPName = normalizeStr(pParts.nameOnly);
        const normPCls = normalizeStr(p.className || existingKey.split('_')[0] || '');
        if (normPName && normPName === normName && (!normCls || !normPCls || normPCls === normCls)) {
          if (patchExamOutcomesOnKey(existingKey, outcomes, mistakeTopics, topicMistakesBySubject)) {
            hit = true;
          }
        }
      });

      if (hit) updatedProfilesCount += 1;
    });

    if (updatedProfilesCount === 0) {
      throw new Error(
        `"${targetExamName}" denemesinde eşleşen öğrenci kaydı veya eklenecek kazanım dökümü bulunamadı.`
      );
    }

    await saveProfiles(newProfiles, undefined, { legacyPurgeDone: true, throwOnCloudError: true });
    if (actions?.showToast) {
      actions.showToast(
        `"${targetExamName}" denemesi için ${updatedProfilesCount} öğrencinin soru bazlı kazanım dökümü güncellendi.`,
        'success'
      );
    }
  };

  // Delete an exam AND all of its linked extensions (outcomes, coaching notes, exam plan tasks) across ALL students in the institution (Soft Delete -> Trash Bin)
  const handleDeleteExamGlobally = async (examName: string, examDate?: string) => {
    if (isReadOnly || !examName) return;
    const targetNameNorm = normalizeStr(examName);
    const targetExamKey = normalizeExamNameKey(examName);
    const hasDateFilter = typeof examDate === 'string' && examDate.trim().length > 0;
    const targetDate = (examDate || '').trim();

    const newProfiles: Record<string, PusulaStudentProfile> = { ...profilesRef.current };
    const trashSnapshots: Array<{
      studentKey: string;
      studentName: string;
      className: string;
      removedExams: PusulaExam[];
      removedNotes: PusulaCoachingNote[];
      removedPlanItems: PusulaPlanItem[];
    }> = [];
    let affectedStudents = 0;
    let removedEntries = 0;

    Object.entries(newProfiles).forEach(([key, prof]) => {
      if (!prof) return;
      const removedIds = new Set<string>();
      const removedNames: string[] = [examName.trim()];
      const originalExams = Array.isArray(prof.exams) ? prof.exams : [];
      const removedExamsList: PusulaExam[] = [];

      const filteredExams = originalExams.filter(ex => {
        if (!ex) return false;
        const nameMatch =
          (ex.name || '').trim() === examName.trim() ||
          normalizeStr(ex.name || '') === targetNameNorm ||
          normalizeExamNameKey(ex.name || '') === targetExamKey;
        if (!nameMatch) return true;
        if (hasDateFilter) {
          const exDate = (ex.date || '').trim();
          if (exDate && exDate !== targetDate) return true;
        }
        if (ex.id) removedIds.add(ex.id);
        if (ex.name) removedNames.push(ex.name.trim());
        removedEntries += 1;
        removedExamsList.push(ex);
        return false;
      });

      const baseProfile: PusulaStudentProfile =
        filteredExams.length !== originalExams.length
          ? { ...prof, exams: filteredExams }
          : prof;
      const purgedProfile = purgeExamExtensionsFromProfile(baseProfile, removedIds, removedNames);

      if (
        filteredExams.length !== originalExams.length ||
        purgedProfile !== baseProfile
      ) {
        if (filteredExams.length !== originalExams.length) {
          affectedStudents += 1;
        }
        const remainingNoteIds = new Set((purgedProfile.coachingNotes || []).map(n => n?.id));
        const removedNotes = (prof.coachingNotes || []).filter(n => n && !remainingNoteIds.has(n.id));
        const remainingPlanIds = new Set((purgedProfile.weeklyPlan || []).map(p => p?.id));
        const removedPlanItems = (prof.weeklyPlan || []).filter(p => p && !remainingPlanIds.has(p.id));
        trashSnapshots.push({
          studentKey: key,
          studentName: prof.studentName || key,
          className: prof.className || 'Genel',
          removedExams: removedExamsList,
          removedNotes,
          removedPlanItems
        });
        newProfiles[key] = purgedProfile;
      }
    });

    // Save backup into Trash Bin before mutating Firestore
    let trashItem: TrashBinItem | null = null;
    if (trashSnapshots.length > 0) {
      try {
        trashItem = await moveToTrashBin({
          schoolId: activeSchoolId || 'default',
          originalCollection: 'pusula_coaching',
          originalDocId: activeSchoolId || 'default',
          moduleName: 'Denemeler',
          title: `${examName.trim()}${hasDateFilter ? ` (${targetDate})` : ''}`,
          subtitle: `${affectedStudents} öğrenci • ${removedEntries} deneme kaydı`,
          deletedBy: state?.currentUser?.name || state?.currentUser?.username || 'Kullanıcı',
          restoreStrategy: 'pusula_global_exam',
          payload: {
            schoolId: activeSchoolId || 'default',
            examName: examName.trim(),
            examDate: hasDateFilter ? targetDate : '',
            snapshots: trashSnapshots
          }
        });
      } catch (trashErr) {
        console.error('Pusula global exam trash backup error:', trashErr);
      }
    }

    const newTombstone: DeletedExamTombstone = {
      name: examName.trim(),
      date: hasDateFilter ? targetDate : '',
      deletedAt: new Date().toISOString()
    };
    const nextDeleted = mergeTombstones(deletedExamsRef.current, [newTombstone]);

    await saveProfiles(newProfiles, nextDeleted, { legacyPurgeDone: true, throwOnCloudError: true });

    if (actions?.showToast) {
      const msg = `"${examName}" denemesi (${affectedStudents} öğrenci / ${removedEntries} kayıt) Çöp Kutusu'na taşındı.`;
      if (trashItem) {
        const captured = trashItem;
        actions.showToast(msg, 'info', {
          actionLabel: 'Geri Al',
          onAction: async () => {
            try {
              await restoreFromTrashBin(captured);
              actions.showToast(`"${examName}" denemesi geri yüklendi.`, 'success');
            } catch {
              actions.showToast('Deneme geri yüklenirken hata oluştu.', 'error');
            }
          }
        });
      } else {
        actions.showToast(msg, 'info');
      }
    }
  };

  // Delete ALL exams and all exam-linked coaching notes/plan items across EVERY student (Soft Delete -> Trash Bin)
  const handleDeleteAllExamsGlobally = async () => {
    if (isReadOnly) return;
    const newProfiles: Record<string, PusulaStudentProfile> = { ...profilesRef.current };
    const collectedTombstones: DeletedExamTombstone[] = [];
    const seenNames = new Set<string>();
    const nowIso = new Date().toISOString();
    const trashSnapshots: Array<{
      studentKey: string;
      studentName: string;
      className: string;
      removedExams: PusulaExam[];
      removedNotes: PusulaCoachingNote[];
      removedPlanItems: PusulaPlanItem[];
    }> = [];
    let totalRemoved = 0;

    Object.entries(newProfiles).forEach(([key, prof]) => {
      if (!prof) return;
      const originalExams = Array.isArray(prof.exams) ? prof.exams : [];
      const removedIds = new Set<string>();
      const removedNames: string[] = [];

      originalExams.forEach(ex => {
        if (!ex) return;
        totalRemoved += 1;
        if (ex.id) removedIds.add(ex.id);
        const cleanName = (ex.name || '').trim();
        if (cleanName) {
          removedNames.push(cleanName);
          const norm = normalizeExamNameKey(cleanName);
          if (norm && !seenNames.has(norm)) {
            seenNames.add(norm);
            collectedTombstones.push({ name: cleanName, date: '', deletedAt: nowIso });
          }
        }
      });

      const baseProfile: PusulaStudentProfile = { ...prof, exams: [] };
      const purged = purgeExamExtensionsFromProfile(baseProfile, removedIds, removedNames);
      const cleanedNotes = (purged.coachingNotes || []).filter(
        n => n && n.sessionType !== 'Deneme Değerlendirmesi' && !n.sourceExamId && !n.sourceExamName
      );
      const cleanedPlan = (purged.weeklyPlan || []).filter(
        p => p && !p.sourceExamId && !p.sourceExamName
      );

      const remainingNoteIds = new Set(cleanedNotes.map(n => n?.id));
      const removedNotes = (prof.coachingNotes || []).filter(n => n && !remainingNoteIds.has(n.id));
      const remainingPlanIds = new Set(cleanedPlan.map(p => p?.id));
      const removedPlanItems = (prof.weeklyPlan || []).filter(p => p && !remainingPlanIds.has(p.id));

      if (originalExams.length > 0 || removedNotes.length > 0 || removedPlanItems.length > 0) {
        trashSnapshots.push({
          studentKey: key,
          studentName: prof.studentName || key,
          className: prof.className || 'Genel',
          removedExams: originalExams,
          removedNotes,
          removedPlanItems
        });
      }

      newProfiles[key] = {
        ...purged,
        coachingNotes: cleanedNotes,
        weeklyPlan: cleanedPlan
      };
    });

    let trashItem: TrashBinItem | null = null;
    if (trashSnapshots.length > 0) {
      try {
        trashItem = await moveToTrashBin({
          schoolId: activeSchoolId || 'default',
          originalCollection: 'pusula_coaching',
          originalDocId: activeSchoolId || 'default',
          moduleName: 'Denemeler',
          title: `Tüm Kurum Denemeleri (${totalRemoved} kayıt)`,
          subtitle: `${trashSnapshots.length} öğrencinin tüm deneme verileri`,
          deletedBy: state?.currentUser?.name || state?.currentUser?.username || 'Kullanıcı',
          restoreStrategy: 'pusula_global_exam',
          payload: {
            schoolId: activeSchoolId || 'default',
            examName: 'ALL_EXAMS',
            snapshots: trashSnapshots
          }
        });
      } catch (trashErr) {
        console.error('Pusula delete-all trash backup error:', trashErr);
      }
    }

    const nextDeleted = mergeTombstones(deletedExamsRef.current, collectedTombstones);
    await saveProfiles(newProfiles, nextDeleted, { legacyPurgeDone: true, throwOnCloudError: true });

    if (actions?.showToast) {
      const msg = `Kurumdaki tüm deneme sınavları (${totalRemoved} kayıt) Çöp Kutusu'na taşındı.`;
      if (trashItem) {
        const captured = trashItem;
        actions.showToast(msg, 'info', {
          actionLabel: 'Geri Al',
          onAction: async () => {
            try {
              await restoreFromTrashBin(captured);
              actions.showToast('Tüm kurum denemeleri geri yüklendi.', 'success');
            } catch {
              actions.showToast('Denemeler geri yüklenirken hata oluştu.', 'error');
            }
          }
        });
      } else {
        actions.showToast(msg, 'info');
      }
    }
  };

  // Save Goal from Modal
  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditGoal) return;
    await handleUpdateStudentGoal({
      targetSchool: targetSchoolInput.trim(),
      targetScoreOrNet: targetScoreInput.trim(),
      weeklyQuestionGoal: weeklyGoalInput || 750
    });
    setIsOpenGoalModal(false);
  };

  const [directoryClassFilter, setDirectoryClassFilter] = useState<string>('ALL');

  // List all active students strictly from the authoritative class list (ARİF / ALİM / RAHLE)
  const allStudentsList: Array<{ student: string; className: string }> = useMemo(() => {
    const list: Array<{ student: string; className: string }> = [];
    const seenNorm = new Set<string>();
    const canonicalClassMap = new Map<string, string>();

    Object.keys(classes || {}).forEach(className => {
      if (className === 'Hafızlık Havuzu') return;
      const normCls = normalizeStr(className);
      if (normCls && !canonicalClassMap.has(normCls)) {
        canonicalClassMap.set(normCls, className);
      }
    });

    Object.entries(classes || {}).forEach(([className, studentNames]) => {
      if (className === 'Hafızlık Havuzu') return;
      const canonicalCls = canonicalClassMap.get(normalizeStr(className)) || className;
      (studentNames || []).forEach(name => {
        const parts = extractNameAndNo(name);
        const normKey = `${normalizeStr(canonicalCls)}_${normalizeStr(parts.nameOnly)}`;
        if (!seenNorm.has(normKey)) {
          seenNorm.add(normKey);
          list.push({ student: name, className: canonicalCls });
        }
      });
    });

    return list;
  }, [classes]);

  // Filter profiles to active students currently registered in classes so deleted students do not appear in reports
  const activeProfilesMap = useMemo(() => {
    const classKeys = Object.keys(classes || {}).filter(k => k !== 'Hafızlık Havuzu');
    if (classKeys.length === 0) return profiles;
    const activeNameSet = new Set(
      allStudentsList.map(item => normalizeStr(extractNameAndNo(item.student).nameOnly))
    );
    const filtered: Record<string, PusulaStudentProfile> = {};
    Object.entries(profiles || {}).forEach(([k, prof]) => {
      if (!prof || !prof.studentName) return;
      const normPName = normalizeStr(extractNameAndNo(prof.studentName).nameOnly);
      if (activeNameSet.has(normPName)) {
        filtered[k] = prof;
      }
    });
    return filtered;
  }, [profiles, classes, allStudentsList]);

  // Canonical list of available classes sorted naturally (5-A, 6-A, 7-A, 8-A...)
  const availableClassList: string[] = useMemo(() => {
    const classSet = new Map<string, string>();
    Object.keys(classes || {}).forEach(cls => {
      const norm = normalizeStr(cls);
      if (norm && !classSet.has(norm)) classSet.set(norm, cls);
    });
    allStudentsList.forEach(item => {
      const norm = normalizeStr(item.className);
      if (norm && !classSet.has(norm)) classSet.set(norm, item.className);
    });
    return Array.from(classSet.values()).sort((a, b) =>
      a.localeCompare(b, 'tr-TR', { numeric: true })
    );
  }, [classes, allStudentsList]);

  // For student accounts, strictly scope Pusula Genel Durum & Özet to the student's own class
  const studentOwnClass = isStudent
    ? (resolvedStudentClass || currentProfile.className || '').trim()
    : '';

  const dashboardStudentsList = useMemo(() => {
    if (!isStudent) return allStudentsList;
    if (!studentOwnClass) return [];
    const normOwn = normalizeStr(studentOwnClass);
    const fromRoster = allStudentsList.filter((s) => normalizeStr(s.className) === normOwn);
    if (fromRoster.length > 0) return fromRoster;

    // Fallback: derive class roster from Pusula profiles matching the student's own branch
    const fallbackList: Array<{ student: string; className: string }> = [];
    const seen = new Set<string>();
    Object.values(profiles || {}).forEach((p) => {
      if (!p || !p.studentName) return;
      if (normalizeStr(p.className || '') !== normOwn) return;
      const parts = extractNameAndNo(p.studentName);
      const key = normalizeStr(parts.nameOnly);
      if (key && !seen.has(key)) {
        seen.add(key);
        fallbackList.push({ student: p.studentName, className: studentOwnClass });
      }
    });
    return fallbackList;
  }, [isStudent, studentOwnClass, allStudentsList, profiles]);

  const dashboardClassList = useMemo(() => {
    if (!isStudent) return availableClassList;
    if (!studentOwnClass) return [];
    const normOwn = normalizeStr(studentOwnClass);
    const matched = availableClassList.filter((c) => normalizeStr(c) === normOwn);
    return matched.length > 0 ? matched : [studentOwnClass];
  }, [isStudent, studentOwnClass, availableClassList]);

  const filteredStudents = useMemo(() => {
    return allStudentsList.filter(s => {
      if (directoryClassFilter !== 'ALL' && normalizeStr(s.className) !== normalizeStr(directoryClassFilter)) {
        return false;
      }
      if (studentSearch.trim()) {
        const q = studentSearch.toLocaleLowerCase('tr-TR');
        const normQ = normalizeStr(studentSearch);
        const matchName = s.student.toLocaleLowerCase('tr-TR').includes(q) || normalizeStr(s.student).includes(normQ);
        const matchCls = s.className.toLocaleLowerCase('tr-TR').includes(q) || normalizeStr(s.className).includes(normQ);
        if (!matchName && !matchCls) return false;
      }
      return true;
    });
  }, [allStudentsList, studentSearch, directoryClassFilter]);

  // If a class is selected, ensure the active student belongs to that class
  useEffect(() => {
    if (!isStudent && selectedClass && classes && classes[selectedClass]) {
      const classStudents = classes[selectedClass] || [];
      const inAllForClass = allStudentsList.some(
        s => normalizeStr(s.className) === normalizeStr(selectedClass) && s.student === selectedStudent
      );
      if (selectedStudent && !classStudents.includes(selectedStudent) && !inAllForClass) {
        if (classStudents.length > 0) {
          onSelectStudent(classStudents[0]);
        }
      }
    }
  }, [selectedClass, selectedStudent, classes, allStudentsList, isStudent, onSelectStudent]);

  // Auto-select student if teacher directly clicked a specific student tab while no student was active
  useEffect(() => {
    if (!selectedStudent && !isStudent && allStudentsList.length > 0) {
      if (pusulaTab !== 'dashboard') {
        const classStudents = (selectedClass && classes && classes[selectedClass]) || [];
        if (selectedClass && classStudents.length > 0) {
          onSelectStudent(classStudents[0]);
        } else {
          const first = allStudentsList[0];
          if (!selectedClass) onSelectClass(first.className);
          onSelectStudent(first.student);
        }
      }
    }
  }, [pusulaTab, selectedStudent, selectedClass, isStudent, classes, allStudentsList, onSelectClass, onSelectStudent]);

  // If no student is selected yet (and not a student account) on student-specific tabs: show Teacher Coaching Student Directory
  if (!selectedStudent && !isStudent && pusulaTab !== 'dashboard') {
    return (
      <div className="max-w-[1600px] mx-auto p-4 sm:p-6 animate-in fade-in duration-300">
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
          {/* Hero Header */}
          <div className="p-6 sm:p-10 text-gray-900 border-b border-slate-100 relative overflow-hidden">
            <div className="absolute right-0 top-0 bottom-0 w-1/2 bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-purple-50/80 via-slate-50/40 to-transparent pointer-events-none" />
            
            <div className="max-w-3xl space-y-3.5 z-10 relative">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 border border-purple-200/80 text-purple-800 text-[11px] font-black uppercase tracking-widest">
                <Compass size={14} className="text-purple-600" />
                PUSULA ÖĞRENCİ KOÇLUK SİSTEMİ
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight leading-tight">
                Öğrenci Koçluk &amp; Bireysel Takip Portalı
              </h1>
              <p className="text-gray-600 text-sm sm:text-base font-medium leading-relaxed">
                Milli Eğitim ve YKS / LGS / KPSS sınavlarına hazırlık sürecinde öğrencilerinize hedef belirleyin, 
                deneme sınavı netlerini analiz edin, haftalık çalışma planları oluşturun ve koçluk seanslarını kayıt altına alın.
              </p>
            </div>
          </div>

          {/* Student Selector Section */}
          <div className="p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg sm:text-xl font-black text-gray-900 flex items-center gap-2">
                  <Users size={20} className="text-purple-600" />
                  Koçluk Yapılacak Öğrenciyi Seçin
                </h2>
                <p className="text-xs font-semibold text-gray-400 mt-0.5">
                  Önce sınıf seçebilir veya arama kutusundan öğrenci adını/numarasını yazarak doğrudan filtreleyebilirsiniz.
                </p>
              </div>

              <div className="relative w-full sm:w-80">
                <Search size={16} className="absolute left-3.5 top-3 text-gray-400 pointer-events-none" />
                <input 
                  type="text" 
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Öğrenci adı, numara veya sınıf ara..."
                  className="w-full bg-slate-50/70 border border-slate-200 pl-10 pr-4 py-2.5 rounded-xl text-xs font-semibold outline-none focus:bg-white focus:border-purple-500 transition-all"
                />
              </div>
            </div>

            {/* Class Filter Pills */}
            {availableClassList.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap pt-4 border-t border-slate-100">
                <span className="text-xs font-bold text-gray-400 mr-1">Sınıf Seçimi:</span>
                <button
                  onClick={() => setDirectoryClassFilter('ALL')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-black tabular-nums transition-all cursor-pointer ${
                    directoryClassFilter === 'ALL'
                      ? 'bg-purple-600 text-white'
                      : 'bg-slate-50 text-slate-600 border border-slate-100 hover:bg-slate-100'
                  }`}
                >
                  Tüm Sınıflar ({allStudentsList.length})
                </button>
                {availableClassList.map(cls => {
                  const count = allStudentsList.filter(s => normalizeStr(s.className) === normalizeStr(cls)).length;
                  const isSelected = normalizeStr(directoryClassFilter) === normalizeStr(cls) && directoryClassFilter !== 'ALL';
                  return (
                    <button
                      key={cls}
                      onClick={() => setDirectoryClassFilter(cls)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-black tabular-nums transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-purple-600 text-white'
                          : 'bg-slate-50 text-slate-600 border border-slate-100 hover:bg-slate-100'
                      }`}
                    >
                      {cls.replace('_', '')} ({count})
                    </button>
                  );
                })}
              </div>
            )}

            {/* Student Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
              {filteredStudents.length === 0 ? (
                <div className="col-span-full">
                  <EmptyState
                    icon={<Users size={22} />}
                    accent="purple"
                    compact
                    title="Kayıtlı öğrenci bulunamadı"
                    description="Sınıf filtresini veya arama kelimesini değiştirerek öğrencileri yeniden listeleyebilirsiniz."
                  />
                </div>
              ) : (
                filteredStudents.map(({ student, className }) => {
                  const sKey = `${className}_${student}`;
                  const prof = findProfileForStudent(student, className);
                  const examCount = prof?.exams?.length || 0;
                  const noteCount = prof?.coachingNotes?.length || 0;

                  return (
                    <div
                      key={sKey}
                      onClick={() => {
                        onSelectClass(className);
                        onSelectStudent(student);
                      }}
                      className="p-4 sm:p-5 rounded-2xl bg-slate-50/70 hover:bg-white border border-slate-100 hover:border-purple-300 transition-all cursor-pointer group space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black px-2.5 py-0.5 rounded-lg bg-purple-50 text-purple-800 border border-purple-200/80">
                          {className.replace('_', '')}
                        </span>
                        <div className="w-7 h-7 rounded-full bg-white border border-slate-100 text-slate-400 group-hover:bg-purple-600 group-hover:border-purple-600 group-hover:text-white flex items-center justify-center transition-colors">
                          <ChevronRight size={15} />
                        </div>
                      </div>

                      <div>
                        <h3 className="font-black text-base text-gray-900 group-hover:text-purple-700 transition-colors">
                          {student}
                        </h3>
                        <p className="text-xs text-gray-400 font-semibold truncate mt-0.5">
                          {cleanPlaceholderGoal(prof?.targetSchool) ? `🎯 ${cleanPlaceholderGoal(prof?.targetSchool)}` : 'Hedef belirlenmedi'}
                        </p>
                      </div>

                      <div className="pt-2.5 border-t border-slate-200/60 flex items-center justify-between text-[11px] font-bold text-slate-500 tabular-nums">
                        <span>{examCount} Deneme</span>
                        <span className="text-slate-300">•</span>
                        <span>{noteCount} Görüşme</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Active Student Coaching Panel
  return (
    <div className="max-w-[1600px] mx-auto p-4 sm:p-6 space-y-6 animate-in fade-in duration-300">
      {/* Compact goal & back actions on student sub-tabs other than dashboard and exams (exams renders them inside its unified header card) */}
      {!isStudent && selectedStudent && pusulaTab !== 'dashboard' && pusulaTab !== 'exams' && (
        <div className="flex items-center justify-end gap-3 flex-wrap print:hidden">
          {canEditGoal && (
            <button
              type="button"
              onClick={() => {
                setTargetSchoolInput(cleanPlaceholderGoal(currentProfile.targetSchool));
                setTargetScoreInput(cleanPlaceholderGoal(currentProfile.targetScoreOrNet));
                setWeeklyGoalInput(currentProfile.weeklyQuestionGoal || 750);
                setIsOpenGoalModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-xs font-black transition-all cursor-pointer"
              title="Seçili öğrenci için hedef okul/net belirle"
            >
              <Target size={14} className="text-blue-600" />
              {cleanPlaceholderGoal(currentProfile.targetScoreOrNet) || cleanPlaceholderGoal(currentProfile.targetSchool)
                ? 'Hedefi Düzenle'
                : 'Hedef Belirle'}
            </button>
          )}
          <button
            onClick={() => {
              onSelectStudent(null as any);
              setPusulaTab('dashboard');
            }}
            className="text-xs text-purple-700 hover:text-purple-900 font-bold hover:underline cursor-pointer flex items-center gap-1"
          >
            ← Tüm Öğrencilere Dön
          </button>
        </div>
      )}

      {/* Render Active View */}
      {pusulaTab === 'dashboard' && (
        <PusulaDashboard 
          profile={currentProfile}
          onUpdateProfile={handleUpdateProfile}
          onNavigateTab={(tab) => setPusulaTab(tab as any)}
          onOpenExamModal={() => {
            if (isReadOnly) return;
            setPusulaTab('exams');
            setIsOpenExamModal(true);
          }}
          onOpenNoteModal={() => {
            if (isReadOnly || !canAccessNotes) return;
            setPusulaTab('notes');
            setIsOpenNoteModal(true);
          }}
          onOpenGoalModal={() => {
            if (!canEditGoal) return;
            setTargetSchoolInput(cleanPlaceholderGoal(currentProfile.targetSchool));
            setTargetScoreInput(cleanPlaceholderGoal(currentProfile.targetScoreOrNet));
            setWeeklyGoalInput(currentProfile.weeklyQuestionGoal || 750);
            setIsOpenGoalModal(true);
          }}
          readOnly={isReadOnly}
          isStudent={isStudent}
          canEditGoal={canEditGoal}
          activeSchoolId={activeSchoolId}
          allStudentsList={dashboardStudentsList}
          findProfileForStudent={findProfileForStudent}
          selectedStudent={selectedStudent}
          selectedClass={studentOwnClass || selectedClass}
          onSelectStudent={onSelectStudent}
          onSelectClass={onSelectClass}
          availableClassList={dashboardClassList}
          getStudentAttendanceStatus={actions?.getStudentAttendanceStatus}
          studentAttendanceStatuses={state?.studentAttendanceStatuses}
        />
      )}

      {pusulaTab === 'resources' && (
        <PusulaResources 
          profile={currentProfile}
          onUpdateProfile={handleUpdateProfile}
          readOnly={isReadOnly}
          isStudent={isStudent}
          canStudentSelfTrack={Boolean(isStudent && !readOnly)}
          onStudentSaveTopicProgress={handleStudentSaveTopicProgress}
          selectedClass={resolvedStudentClass || currentProfile.className}
          selectedStudent={selectedStudent || currentProfile.studentName}
          classes={classes}
          activeSchoolId={activeSchoolId}
          currentUser={state?.currentUser}
          showToast={actions?.showToast}
          onBatchAssignStudyPlan={handleBatchAssignStudyPlan}
          pusulaModuleSettings={state?.pusulaModuleSettings}
        />
      )}

      {pusulaTab === 'exams' && (
        <PusulaExams 
          profile={currentProfile}
          onUpdateProfile={handleUpdateProfile}
          onUpdateGoal={handleUpdateStudentGoal}
          canEditGoal={canEditGoal}
          onOpenGoalModal={canEditGoal ? () => {
            const gKey = resolvePusulaGradeFromClass(resolvedStudentClass || currentProfile.className);
            const schoolGradeTarget = gKey
              ? Number(state?.pusulaModuleSettings?.coaching?.weeklyQuestionTargets?.[gKey]) ||
                DEFAULT_WEEKLY_QUESTION_TARGETS[gKey]
              : 750;
            setTargetSchoolInput(cleanPlaceholderGoal(currentProfile.targetSchool));
            setTargetScoreInput(cleanPlaceholderGoal(currentProfile.targetScoreOrNet));
            setWeeklyGoalInput(currentProfile.weeklyQuestionGoal || schoolGradeTarget);
            setIsOpenGoalModal(true);
          } : undefined}
          onBackToAllStudents={!isStudent ? () => {
            onSelectStudent(null as any);
            setPusulaTab('dashboard');
          } : undefined}
          onDeleteExamGlobally={handleDeleteExamGlobally}
          onDeleteAllExamsGlobally={handleDeleteAllExamsGlobally}
          isOpenNewExamModal={isOpenExamModal}
          onCloseNewExamModal={() => setIsOpenExamModal(false)}
          readOnly={isReadOnly}
          isStudent={Boolean(isStudent)}
          showRankings={state?.studentVisibility?.showRankings === true}
          onOpenPdfModal={handleOpenPdfModal}
          classes={classes}
          allProfiles={activeProfilesMap}
          activeClass={selectedClass || currentProfile.className}
          activeSchoolId={activeSchoolId}
          schoolInfo={state?.schools?.find((s: any) => s.id === activeSchoolId)}
          currentUser={state?.currentUser}
          showToast={actions?.showToast}
          pusulaModuleSettings={state?.pusulaModuleSettings}
        />
      )}

      {pusulaTab === 'plan' && canAccessPlan && (
        <PusulaPlan 
          profile={currentProfile}
          onUpdateProfile={handleUpdateProfile}
          readOnly={isReadOnly}
          isStudent={Boolean(isStudent)}
          canStudentComplete={Boolean(isStudent && !readOnly)}
          onStudentTogglePlanItem={handleStudentTogglePlanItem}
          pusulaModuleSettings={state?.pusulaModuleSettings}
        />
      )}

      {pusulaTab === 'notes' && canAccessNotes && (
        <PusulaNotes 
          profile={currentProfile}
          onUpdateProfile={handleUpdateProfile}
          isOpenNewNoteModal={isOpenNoteModal}
          onCloseNewNoteModal={() => setIsOpenNoteModal(false)}
          readOnly={isReadOnly}
          pusulaModuleSettings={state?.pusulaModuleSettings}
        />
      )}

      {/* Modal: Hedef Güncelle */}
      {canEditGoal && isOpenGoalModal && (
        <ModalBackdrop onClose={() => setIsOpenGoalModal(false)} className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-6 sm:p-8 space-y-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 pb-4">
              <div>
                <h3 className="text-xl font-black text-gray-900 flex items-center gap-2">
                  <Target size={22} className="text-purple-600" />
                  Öğrenci Hedef Belirleme Kartı
                </h3>
                <p className="text-xs font-semibold text-gray-400">
                  {currentProfile.studentName} için hedef okul, net/puan ve soru hedefini güncelleyin.
                </p>
              </div>
              <button 
                onClick={() => setIsOpenGoalModal(false)}
                className="min-w-[36px] min-h-[36px] w-9 h-9 rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200 flex items-center justify-center font-black cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveGoal} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-700">Hedef Kurum / Lise / Üniversite / Bölüm</label>
                <input 
                  type="text"
                  value={targetSchoolInput}
                  onChange={(e) => setTargetSchoolInput(e.target.value)}
                  placeholder="Örn: Bolu Fen Lisesi veya Hacettepe Tıp"
                  className="w-full bg-gray-50 border border-gray-200 p-2.5 rounded-xl text-xs font-bold outline-none focus:border-purple-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-700">Hedef Net veya Puan</label>
                <input 
                  type="text"
                  value={targetScoreInput}
                  onChange={(e) => setTargetScoreInput(e.target.value)}
                  placeholder="Örn: 75 Net veya 465 Puan"
                  className="w-full bg-gray-50 border border-gray-200 p-2.5 rounded-xl text-xs font-bold outline-none focus:border-purple-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-700">Haftalık Soru Çözüm Hedefi</label>
                <input 
                  type="number"
                  min="100"
                  step="50"
                  value={weeklyGoalInput}
                  onChange={(e) => setWeeklyGoalInput(parseInt(e.target.value) || 750)}
                  className="w-full bg-gray-50 border border-gray-200 p-2.5 rounded-xl text-xs font-bold outline-none focus:border-purple-500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <button 
                  type="button"
                  onClick={() => setIsOpenGoalModal(false)}
                  className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Vazgeç
                </button>
                <button 
                  type="submit"
                  className="px-6 py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-sm font-bold shadow-md cursor-pointer"
                >
                  Hedefi Kaydet
                </button>
              </div>
            </form>
          </div>
        </ModalBackdrop>
      )}

      {/* Modal: PDF Deneme Sonucu / Karne Yükleyici */}
      {!isReadOnly && (
        <PusulaPdfExamImportModal
          isOpen={isPdfModalOpen}
          onClose={() => {
            setIsPdfModalOpen(false);
            setPdfUpdateExamName(null);
          }}
          initialMode={pdfModalMode}
          initialUpdateExamName={pdfUpdateExamName}
          classes={classes}
          profiles={activeProfilesMap}
          activeClass={selectedClass || currentProfile.className}
          activeStudent={selectedStudent || currentProfile.studentName}
          onSaveBatchExams={handleBatchSaveExams}
          onUpdateBatchExamOutcomes={handleBatchUpdateExamOutcomes}
          onDeleteExamGlobally={handleDeleteExamGlobally}
          aiEnabled={state?.aiEnabled !== false}
          allowDemoData={state?.allowDemoData === true}
        />
      )}
    </div>
  );
};
