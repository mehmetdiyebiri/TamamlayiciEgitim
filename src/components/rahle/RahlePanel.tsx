import React, { useState, useEffect, useRef, useMemo } from 'react';
import { doc, collection, onSnapshot, setDoc, writeBatch } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { normStudentIdentityStr } from '../../lib/utils';
import { 
  Bookmark, 
  LayoutDashboard, 
  BookOpen, 
  CalendarDays, 
  Award, 
  Users, 
  Search, 
  ChevronRight, 
  Sparkles, 
  Layers, 
  BookCheck,
  CheckCircle2,
  AlertCircle,
  Trash2
} from 'lucide-react';
import { RahleStudentProfile, RahleDailyEntry, RahleDonusRecord } from '../../types/rahle';
import {
  createDefaultRahleProfile,
  calculateHafizlikStats,
  syncRahleProfileFromEntries,
  getStatusBadge,
  cleanMockProfile,
  hasMockData,
  resolveStudentProfileKey,
  findStudentRahleProfile
} from '../../utils/rahleData';
import { RahleDashboard } from './RahleDashboard';
import { RahleDailyEntryPanel } from './RahleDailyEntry';
import { RahleMatrixCalendar } from './RahleMatrixCalendar';
import { RahleMonthlyTracking } from './RahleMonthlyTracking';
import { RahleHistory } from './RahleHistory';
import { RahleYuzundenPrep } from './RahleYuzundenPrep';
import { RahleDenemeCuzu } from './RahleDenemeCuzu';
import { RahleIcon } from './RahleIcon';
import { ConfirmModal } from '../ui/Modals';

interface RahlePanelProps {
  state: any;
  actions: any;
  isStudent?: boolean;
  selectedClass: string | null;
  selectedStudent: string | null;
  onSelectStudent: (student: string) => void;
  onSelectClass: (className: string) => void;
  classes: Record<string, string[]>;
  activeSchoolId: string;
  activeTab?: string;
  onSelectTab?: (tab: 'dashboard' | 'monthly' | 'daily' | 'prep' | 'deneme' | 'matrix' | 'history') => void;
}

const getRahleStudentDocId = (studentName: string): string => {
  const norm = normStudentIdentityStr(studentName);
  if (norm) return norm;
  return String(studentName || 'student').trim().replace(/[/\\.#$[\]]/g, '_') || 'student';
};

const stripUndefinedDeep = <T,>(obj: T): T => JSON.parse(JSON.stringify(obj));

export const RahlePanel: React.FC<RahlePanelProps> = ({
  state,
  actions,
  isStudent,
  selectedClass,
  selectedStudent,
  onSelectStudent,
  onSelectClass,
  classes = {},
  activeSchoolId,
  activeTab,
  onSelectTab
}) => {
  const isStudentRole = Boolean(isStudent || state?.currentUser?.role === 'student' || state?.currentUser?.role === 'öğrenci');
  const [internalTab, setInternalTab] = useState<'dashboard' | 'monthly' | 'daily' | 'prep' | 'deneme' | 'matrix' | 'history'>('dashboard');
  const rahleTab = (activeTab && ['dashboard', 'monthly', 'daily', 'prep', 'yuzunden', 'deneme', 'matrix', 'history'].includes(activeTab))
    ? (activeTab as any)
    : internalTab;

  const setRahleTab = (tab: 'dashboard' | 'monthly' | 'daily' | 'prep' | 'deneme' | 'matrix' | 'history') => {
    setInternalTab(tab);
    if (onSelectTab) {
      onSelectTab(tab);
    }
  };

  const [studentSearch, setStudentSearch] = useState('');
  const [showClearMockConfirm, setShowClearMockConfirm] = useState(false);
  const schoolKey = activeSchoolId || 'default';
  const storageKey = `rahle_profiles_${schoolKey}`;
  const perStudentColName = schoolKey === 'default' ? 'rahle_profiles' : `rahle_profiles_${schoolKey}`;

  // Database of student profiles
  const [profiles, setProfiles] = useState<Record<string, RahleStudentProfile>>(() => {
    try {
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        const cleaned: Record<string, RahleStudentProfile> = {};
        let hadMock = false;
        Object.entries(parsed).forEach(([key, prof]: [string, any]) => {
          if (hasMockData(prof)) hadMock = true;
          cleaned[key] = cleanMockProfile(prof);
        });
        if (hadMock) {
          localStorage.setItem(storageKey, JSON.stringify(cleaned));
        }
        return cleaned;
      }
    } catch {}

    // Seed initial profiles for students in classes (all clean)
    const initial: Record<string, RahleStudentProfile> = {};
    Object.entries(classes).forEach(([clsName, students]) => {
      (students || []).forEach((stuName) => {
        const sKey = `${clsName}_${stuName}`;
        initial[sKey] = createDefaultRahleProfile(stuName, clsName);
      });
    });
    return initial;
  });

  const profilesRef = useRef<Record<string, RahleStudentProfile>>(profiles);
  const legacyProfilesRef = useRef<Record<string, RahleStudentProfile>>({});
  const perStudentProfilesRef = useRef<Record<string, RahleStudentProfile>>({});

  useEffect(() => {
    profilesRef.current = profiles;
  }, [profiles]);

  // Merge legacy single-doc profiles + authoritative per-student collection profiles
  const mergeAndApplyRemoteProfiles = () => {
    const merged: Record<string, RahleStudentProfile> = { ...legacyProfilesRef.current };

    // Apply per-student documents on top (authoritative source of truth)
    Object.values(perStudentProfilesRef.current).forEach((prof) => {
      if (!prof || !prof.studentName) return;
      const stuName = prof.studentName;
      const cleanCls = prof.className || 'Hafızlık Havuzu';
      const directKey = `${cleanCls}_${stuName}`;

      // Remove any older duplicate keys for the same student before writing authoritative entry
      Object.keys(merged).forEach((k) => {
        if (
          k === stuName ||
          k.endsWith(`_${stuName}`) ||
          (merged[k]?.studentName && normStudentIdentityStr(merged[k].studentName) === normStudentIdentityStr(stuName))
        ) {
          delete merged[k];
        }
      });
      merged[directKey] = prof;
    });

    if (Object.keys(merged).length > 0) {
      profilesRef.current = merged;
      setProfiles(merged);
      try {
        localStorage.setItem(storageKey, JSON.stringify(merged));
      } catch {}
    }
  };

  // Sync with Firestore (properly unsubscribed on school switch / unmount)
  useEffect(() => {
    legacyProfilesRef.current = {};
    perStudentProfilesRef.current = {};

    const legacyDocRef = doc(db, 'rahle_hafizlik', schoolKey);
    const unsubLegacy = onSnapshot(
      legacyDocRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (data?.profiles) {
            const cleaned: Record<string, RahleStudentProfile> = {};
            Object.entries(data.profiles).forEach(([key, prof]: [string, any]) => {
              cleaned[key] = cleanMockProfile(prof);
            });
            legacyProfilesRef.current = cleaned;
            mergeAndApplyRemoteProfiles();
          }
        }
      },
      (err) => {
        console.warn('Rahle legacy Firestore listener:', err);
      }
    );

    const perStudentColRef = collection(db, perStudentColName);
    const unsubPerStudent = onSnapshot(
      perStudentColRef,
      (snap) => {
        const nextMap: Record<string, RahleStudentProfile> = {};
        snap.forEach((docSnap) => {
          const raw = docSnap.data() as any;
          if (raw && raw.studentName) {
            nextMap[docSnap.id] = cleanMockProfile(raw as RahleStudentProfile);
          }
        });
        perStudentProfilesRef.current = nextMap;
        mergeAndApplyRemoteProfiles();
      },
      (err) => {
        console.warn('Rahle per-student Firestore listener:', err);
      }
    );

    return () => {
      unsubLegacy();
      unsubPerStudent();
    };
  }, [schoolKey, perStudentColName, storageKey]);

  // Deduplicate profiles to 1 canonical key per student so legacy doc stays compact
  const deduplicateProfilesMap = (rawMap: Record<string, RahleStudentProfile>): Record<string, RahleStudentProfile> => {
    const byStudent = new Map<string, { key: string; prof: RahleStudentProfile }>();
    Object.entries(rawMap).forEach(([k, prof]) => {
      if (!prof) return;
      const stuName = prof.studentName || k;
      const id = getRahleStudentDocId(stuName);
      const cls = prof.className || 'Hafızlık Havuzu';
      const canonicalKey = `${cls}_${stuName}`;
      byStudent.set(id, {
        key: canonicalKey,
        prof: { ...prof, studentName: stuName, className: cls }
      });
    });
    const out: Record<string, RahleStudentProfile> = {};
    byStudent.forEach(({ key, prof }) => {
      out[key] = prof;
    });
    return out;
  };

  // Persist helper: writes changed student(s) to dedicated per-student docs (primary) + best-effort legacy doc sync
  const saveProfiles = async (
    newProfiles: Record<string, RahleStudentProfile>,
    changedStudents?: RahleStudentProfile[]
  ): Promise<boolean> => {
    if (isStudentRole) return false;
    const deduped = stripUndefinedDeep(deduplicateProfilesMap(newProfiles));
    profilesRef.current = deduped;
    setProfiles(deduped);
    try {
      localStorage.setItem(storageKey, JSON.stringify(deduped));
    } catch {}

    const nowIso = new Date().toISOString();
    const studentsToWrite = changedStudents && changedStudents.length > 0
      ? changedStudents
      : Object.values(deduped);

    let perStudentSaved = false;
    try {
      if (studentsToWrite.length === 1) {
        const stu = stripUndefinedDeep(studentsToWrite[0]);
        const docId = getRahleStudentDocId(stu.studentName);
        perStudentProfilesRef.current[docId] = stu;
        await setDoc(doc(db, perStudentColName, docId), {
          ...stu,
          updatedAt: nowIso
        });
      } else if (studentsToWrite.length > 1) {
        // Chunk writes in batches of 400
        for (let i = 0; i < studentsToWrite.length; i += 400) {
          const batch = writeBatch(db);
          studentsToWrite.slice(i, i + 400).forEach((rawStu) => {
            const stu = stripUndefinedDeep(rawStu);
            const docId = getRahleStudentDocId(stu.studentName);
            perStudentProfilesRef.current[docId] = stu;
            batch.set(doc(db, perStudentColName, docId), {
              ...stu,
              updatedAt: nowIso
            });
          });
          await batch.commit();
        }
      }
      perStudentSaved = true;
    } catch (err) {
      console.error('Rahle Firestore per-student save error:', err);
      perStudentSaved = false;
    }

    // Best-effort sync to legacy rahle_hafizlik/{schoolKey} for RegionalDashboard / RahleAdminModules compatibility
    // Note: full replace (no merge: true) so deleted dailyEntries don't ghost back from legacy doc
    try {
      legacyProfilesRef.current = deduped;
      await setDoc(doc(db, 'rahle_hafizlik', schoolKey), {
        profiles: deduped,
        updatedAt: nowIso
      });
    } catch (legacyErr) {
      // Do not fail the save if legacy single doc hits size limit; per-student doc is already persisted!
      console.warn('Rahle legacy sync skipped/warning:', legacyErr);
    }

    return perStudentSaved;
  };

  // Clear all mock / sample data across all students
  const handleClearAllMockData = () => {
    if (isStudentRole) return;
    setShowClearMockConfirm(true);
  };

  const executeClearAllMockData = () => {
    if (isStudentRole) return;
    const cleaned: Record<string, RahleStudentProfile> = {};
    Object.entries(profilesRef.current).forEach(([key, prof]) => {
      cleaned[key] = {
        ...cleanMockProfile(prof),
        yuzundenRecords: [],
        dailyEntries: {},
        cuzPageProgress: {},
        donusHistory: [],
        hamSayisi: 0,
        hasSayisi: 0,
        kacinciDonuste: 1
      };
    });
    saveProfiles(cleaned);
    setShowClearMockConfirm(false);
    actions?.showToast?.("Tüm öğrencilerin örnek / hayali verileri silindi. Sistem tertemiz duruma getirildi.", "success");
  };

  // Helper to update a single student's profile cleanly (deduplicated to 1 canonical key)
  const syncStudentProfileKeys = (
    baseProfiles: Record<string, RahleStudentProfile>,
    studentName: string,
    preferredClass: string,
    updatedProf: RahleStudentProfile
  ): { nextProfiles: Record<string, RahleStudentProfile>; normalizedProf: RahleStudentProfile } => {
    const next = { ...baseProfiles };
    const cleanCls = preferredClass || 'Hafızlık Havuzu';
    const targetNorm = normStudentIdentityStr(studentName);
    const directKey = `${cleanCls}_${studentName}`;
    const normalizedProf: RahleStudentProfile = {
      ...updatedProf,
      studentName,
      className: cleanCls
    };

    // Remove older duplicate keys for the same student so we never bloat the map
    Object.keys(next).forEach((k) => {
      if (
        k === studentName ||
        k.endsWith(`_${studentName}`) ||
        (next[k]?.studentName && targetNorm && normStudentIdentityStr(next[k].studentName) === targetNorm)
      ) {
        delete next[k];
      }
    });

    next[directKey] = normalizedProf;
    return { nextProfiles: next, normalizedProf };
  };

  // Active student key and memoized profile (prevents spurious re-renders wiping unsaved drafts)
  const fallbackKey = Object.keys(profiles)[0] || `${selectedClass || 'Hafızlık Havuzu'}_Öğrenci`;
  const studentKey = selectedStudent
    ? resolveStudentProfileKey(profiles, selectedClass || 'Hafızlık Havuzu', selectedStudent)
    : fallbackKey;
  const currentProfile: RahleStudentProfile = useMemo(() => {
    return selectedStudent
      ? findStudentRahleProfile(profiles, selectedClass || 'Hafızlık Havuzu', selectedStudent)
      : (profiles[fallbackKey] || createDefaultRahleProfile('Öğrenci', selectedClass || 'Hafızlık Havuzu'));
  }, [profiles, selectedClass, selectedStudent, fallbackKey]);

  // Helper to parse className and studentName from targetKey safely (even if className contains underscores)
  const parseTargetStudentKey = (targetKey: string): { clsPart: string; stuName: string } => {
    if (selectedStudent && (targetKey.endsWith(`_${selectedStudent}`) || targetKey === selectedStudent)) {
      return {
        clsPart: selectedClass || currentProfile.className || 'Hafızlık Havuzu',
        stuName: selectedStudent
      };
    }
    const lastIdx = targetKey.lastIndexOf('_');
    if (lastIdx > 0) {
      return {
        clsPart: targetKey.slice(0, lastIdx) || selectedClass || 'Hafızlık Havuzu',
        stuName: targetKey.slice(lastIdx + 1)
      };
    }
    return {
      clsPart: selectedClass || 'Hafızlık Havuzu',
      stuName: selectedStudent || targetKey
    };
  };

  // Handle updates to profile
  const handleUpdateCurrentProfile = async (updatedFields: Partial<RahleStudentProfile>): Promise<boolean> => {
    if (isStudentRole) return false;
    const latestProfiles = profilesRef.current;
    const stuName = selectedStudent || currentProfile.studentName;
    const clsName = selectedClass || currentProfile.className || 'Hafızlık Havuzu';
    const targetProf = stuName
      ? findStudentRahleProfile(latestProfiles, clsName, stuName)
      : currentProfile;

    let adjustedEntries = updatedFields.dailyEntries ?? targetProf.dailyEntries ?? {};
    // If teacher explicitly lowers kacinciDonuste in Durum Güncelle, clamp any higher donusNo tags so correction takes effect
    if (
      typeof updatedFields.kacinciDonuste === 'number' &&
      updatedFields.kacinciDonuste >= 1 &&
      updatedFields.kacinciDonuste < (targetProf.kacinciDonuste || 1)
    ) {
      const clamped: Record<string, RahleDailyEntry> = {};
      Object.entries(adjustedEntries).forEach(([k, entry]) => {
        if (!entry) {
          clamped[k] = entry;
          return;
        }
        const targetDonus = updatedFields.kacinciDonuste!;
        const needsEntryClamp = (entry.donusNo || 1) > targetDonus;
        const needsExtraClamp = Array.isArray(entry.extraLessons) && entry.extraLessons.some(ex => (ex?.donusNo || 1) > targetDonus);
        if (needsEntryClamp || needsExtraClamp) {
          clamped[k] = {
            ...entry,
            ...(needsEntryClamp ? { donusNo: targetDonus } : {}),
            ...(needsExtraClamp && Array.isArray(entry.extraLessons)
              ? {
                  extraLessons: entry.extraLessons.map(ex =>
                    ex && (ex.donusNo || 1) > targetDonus ? { ...ex, donusNo: targetDonus } : ex
                  )
                }
              : {})
          };
        } else {
          clamped[k] = entry;
        }
      });
      adjustedEntries = clamped;
    }

    const mergedRaw: RahleStudentProfile = {
      ...targetProf,
      ...updatedFields,
      dailyEntries: adjustedEntries,
      studentName: stuName,
      className: clsName
    };
    const synced = syncRahleProfileFromEntries(mergedRaw);
    const updated: RahleStudentProfile = {
      ...synced,
      // Preserve explicit teacher choice for kacSayfaylaGidiyor if edited directly
      ...(typeof updatedFields.kacSayfaylaGidiyor === 'number'
        ? { kacSayfaylaGidiyor: Math.max(1, Math.min(20, updatedFields.kacSayfaylaGidiyor)) }
        : {})
    };
    const { nextProfiles, normalizedProf } = syncStudentProfileKeys(latestProfiles, stuName, clsName, updated);
    return await saveProfiles(nextProfiles, [normalizedProf]);
  };

  // Handle single daily entry
  const handleSaveDailyEntry = async (targetKey: string, entry: RahleDailyEntry): Promise<boolean> => {
    if (isStudentRole) return false;
    const latestProfiles = profilesRef.current;
    const { clsPart, stuName } = parseTargetStudentKey(targetKey);
    const prof = stuName
      ? findStudentRahleProfile(latestProfiles, clsPart, stuName)
      : (latestProfiles[targetKey] || createDefaultRahleProfile('', clsPart));
    const cleanEntry: RahleDailyEntry = stripUndefinedDeep(entry);
    const updatedEntries = {
      ...(prof.dailyEntries || {}),
      [cleanEntry.date]: cleanEntry
    };
    const updatedProf: RahleStudentProfile = syncRahleProfileFromEntries({
      ...prof,
      studentName: stuName || prof.studentName,
      className: clsPart || prof.className || 'Hafızlık Havuzu',
      dailyEntries: updatedEntries
    });
    const { nextProfiles, normalizedProf } = syncStudentProfileKeys(
      latestProfiles,
      updatedProf.studentName,
      updatedProf.className,
      updatedProf
    );
    return await saveProfiles(nextProfiles, [normalizedProf]);
  };

  // Handle multiple entries for a student (e.g. weekly save / auto-save)
  const handleSaveMultipleEntries = async (targetKey: string, entries: RahleDailyEntry[]): Promise<boolean> => {
    if (isStudentRole) return false;
    const latestProfiles = profilesRef.current;
    const { clsPart, stuName } = parseTargetStudentKey(targetKey);
    const prof = stuName
      ? findStudentRahleProfile(latestProfiles, clsPart, stuName)
      : (latestProfiles[targetKey] || createDefaultRahleProfile('', clsPart));
    const updatedEntries = {
      ...(prof.dailyEntries || {})
    };
    entries.forEach(e => {
      const cleanEntry: RahleDailyEntry = stripUndefinedDeep(e);
      updatedEntries[cleanEntry.date] = cleanEntry;
    });
    const updatedProf: RahleStudentProfile = syncRahleProfileFromEntries({
      ...prof,
      studentName: stuName || prof.studentName,
      className: clsPart || prof.className || 'Hafızlık Havuzu',
      dailyEntries: updatedEntries
    });
    const { nextProfiles, normalizedProf } = syncStudentProfileKeys(
      latestProfiles,
      updatedProf.studentName,
      updatedProf.className,
      updatedProf
    );
    return await saveProfiles(nextProfiles, [normalizedProf]);
  };

  // Handle bulk daily entries
  const handleSaveBulkEntries = async (entriesMap: Record<string, RahleDailyEntry>): Promise<boolean> => {
    if (isStudentRole) return false;
    let nextProfiles = { ...profilesRef.current };
    const changedByStudent = new Map<string, RahleStudentProfile>();

    Object.entries(entriesMap).forEach(([sKey, entry]) => {
      // sKey can be `${cls}_${stuName}_${date}` or `${cls}_${stuName}`
      const cleanKey = sKey.endsWith(`_${entry.date}`) ? sKey.slice(0, -(entry.date.length + 1)) : sKey;
      const lastIdx = cleanKey.lastIndexOf('_');
      const clsPart = lastIdx > 0 ? cleanKey.slice(0, lastIdx) : (selectedClass || 'Hafızlık Havuzu');
      const stuName = lastIdx > 0 ? cleanKey.slice(lastIdx + 1) : cleanKey;
      const prof = stuName
        ? findStudentRahleProfile(nextProfiles, clsPart, stuName)
        : (nextProfiles[cleanKey] || createDefaultRahleProfile('', clsPart));
      const cleanEntry: RahleDailyEntry = stripUndefinedDeep(entry);
      const updatedProf: RahleStudentProfile = syncRahleProfileFromEntries({
        ...prof,
        studentName: stuName || prof.studentName,
        className: clsPart || prof.className || 'Hafızlık Havuzu',
        dailyEntries: {
          ...(prof.dailyEntries || {}),
          [cleanEntry.date]: cleanEntry
        }
      });
      const { nextProfiles: syncedMap, normalizedProf } = syncStudentProfileKeys(
        nextProfiles,
        updatedProf.studentName,
        updatedProf.className,
        updatedProf
      );
      nextProfiles = syncedMap;
      changedByStudent.set(getRahleStudentDocId(normalizedProf.studentName), normalizedProf);
    });

    return await saveProfiles(nextProfiles, Array.from(changedByStudent.values()));
  };

  // Handle delete daily entry
  const handleDeleteDailyEntry = async (dateStr: string): Promise<boolean> => {
    if (isStudentRole) return false;
    const latestProfiles = profilesRef.current;
    const stuName = selectedStudent || currentProfile.studentName;
    const clsName = selectedClass || currentProfile.className || 'Hafızlık Havuzu';
    const targetProf = stuName
      ? findStudentRahleProfile(latestProfiles, clsName, stuName)
      : currentProfile;
    const updatedEntries = { ...(targetProf.dailyEntries || {}) };
    delete updatedEntries[dateStr];
    return await handleUpdateCurrentProfile({ dailyEntries: updatedEntries });
  };

  // Handle Donus history
  const handleAddDonusRecord = (record: RahleDonusRecord) => {
    if (isStudentRole) return;
    const history = [...(currentProfile.donusHistory || []), record];
    handleUpdateCurrentProfile({ donusHistory: history });
  };

  const handleUpdateDonusRecord = (index: number, record: RahleDonusRecord) => {
    if (isStudentRole) return;
    const history = [...(currentProfile.donusHistory || [])];
    history[index] = record;
    handleUpdateCurrentProfile({ donusHistory: history });
  };

  // If no student is selected and not in prep/deneme tab: Display Hafız Student Selection Hub
  if (!isStudentRole && !selectedStudent && rahleTab !== 'prep' && rahleTab !== 'yuzunden' && rahleTab !== 'deneme') {
    const rahleClassesMap: Record<string, string[]> = state?.rahleClasses || {};
    const getAssignedRahleClass = (stuName: string): string | null => {
      for (const [rCls, list] of Object.entries(rahleClassesMap)) {
        if (classes[rCls] !== undefined && Array.isArray(list) && list.includes(stuName)) return rCls;
      }
      return null;
    };

    // Build deduplicated master list of Hafızlık students
    const seenStudents = new Set<string>();
    const allStudentsList: { name: string; className: string; assignedRahleClass: string | null; schoolClass: string | null; key: string }[] = [];

    // First iterate over non-pool Rahle classes so assigned Rahle class is captured, then Hafızlık Havuzu
    const orderedEntries = [
      ...Object.entries(classes).filter(([c]) => c !== 'Hafızlık Havuzu'),
      ...Object.entries(classes).filter(([c]) => c === 'Hafızlık Havuzu')
    ];

    orderedEntries.forEach(([cls, stus]) => {
      (stus || []).forEach(s => {
        if (!seenStudents.has(s)) {
          seenStudents.add(s);
          const assignedRCls = getAssignedRahleClass(s) || (cls !== 'Hafızlık Havuzu' ? cls : null);
          const schoolCls = actions?.getStudentSchoolClass ? actions.getStudentSchoolClass(s) : null;
          const effectiveCls = assignedRCls || 'Hafızlık Havuzu';
          allStudentsList.push({
            name: s,
            className: effectiveCls,
            assignedRahleClass: assignedRCls,
            schoolClass: schoolCls,
            key: resolveStudentProfileKey(profiles, effectiveCls, s)
          });
        }
      });
    });

    const filteredStudents = allStudentsList.filter(item => {
      const matchSearch = item.name.toLowerCase().includes(studentSearch.toLowerCase());
      const matchClass =
        !selectedClass ||
        selectedClass === 'Hafızlık Havuzu' ||
        item.assignedRahleClass === selectedClass ||
        (classes[selectedClass] || []).includes(item.name);
      return matchSearch && matchClass;
    });

    const todayStr = new Date().toISOString().split('T')[0];

    return (
      <div className="max-w-[1600px] mx-auto p-4 sm:p-6 space-y-6 animate-in fade-in duration-300">
        {/* Hub Header */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-200 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 text-xs font-bold tracking-wide text-amber-900 border border-amber-200">
              <RahleIcon size={16} className="text-amber-700" />
              <span>RAHLE • HAFIZLIK TAKİP SİSTEMİ</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-gray-900">
              Hafızlık Öğrenci Havuzu ve Sınıf Yönetim Paneli
            </h1>
            <p className="text-gray-500 text-sm font-medium max-w-2xl">
              Tüm hafızlık öğrencileri ortak havuzda listelenir. Rahle modülüne özel sınıflar oluşturup havuzdaki öğrencileri bu sınıflara atayabilirsiniz.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 self-end md:self-center shrink-0">
            <button
              type="button"
              onClick={() => {
                actions?.setAdminTab?.('classes');
                actions?.setActiveTab?.('admin');
              }}
              className="px-4 py-3 rounded-2xl bg-amber-600 hover:bg-amber-700 text-xs font-black text-white transition-all cursor-pointer flex items-center gap-2 shadow-xs"
            >
              <Layers size={15} />
              <span>Rahle Sınıfları & Havuz Yönetimi</span>
            </button>
            <button
              onClick={handleClearAllMockData}
              className="px-4 py-3 rounded-2xl bg-white hover:bg-gray-50 border border-gray-200 text-xs font-bold text-gray-700 hover:text-gray-900 transition-all cursor-pointer flex items-center gap-2 shadow-2xs"
              title="Tüm öğrencilerin örnek/hayali kayıtlarını temizle ve sıfırla"
            >
              <Trash2 size={15} className="text-amber-700" />
              <span>Örnek Verileri Temizle</span>
            </button>
            <div className="px-5 py-3 rounded-2xl bg-amber-50/70 border border-amber-200 text-center">
              <div className="text-2xl font-black text-amber-950">{allStudentsList.length}</div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700">Hafızlık Havuzu</div>
            </div>
          </div>
        </div>

        {/* Filter and Search Bar */}
        <div className="bg-white rounded-2xl p-5 border border-gray-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="relative w-full sm:w-96">
            <Search className="absolute left-3.5 top-3 text-gray-400" size={17} />
            <input
              type="text"
              placeholder="Hafızlık havuzunda öğrenci ara..."
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-800 outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
            />
          </div>

          {/* Class Tabs: Hafızlık Havuzu + Rahle Classes */}
          <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0 scrollbar-hide">
            <button
              onClick={() => onSelectClass('Hafızlık Havuzu')}
              className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                !selectedClass || selectedClass === 'Hafızlık Havuzu'
                  ? 'bg-amber-600 text-white shadow-xs' 
                  : 'bg-amber-50 text-amber-900 hover:bg-amber-100 border border-amber-200'
              }`}
            >
              <span>Hafızlık Havuzu (Tümü)</span>
              <span className={`px-1.5 py-0.2 rounded-md text-[10px] ${
                !selectedClass || selectedClass === 'Hafızlık Havuzu' ? 'bg-amber-700 text-white' : 'bg-amber-200/70 text-amber-950'
              }`}>
                {allStudentsList.length}
              </span>
            </button>
            {Object.keys(classes)
              .filter(cls => cls !== 'Hafızlık Havuzu')
              .map(cls => (
                <button
                  key={cls}
                  onClick={() => onSelectClass(cls)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                    selectedClass === cls 
                      ? 'bg-amber-600 text-white shadow-xs' 
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  <span>{cls.replace('_', '')}</span>
                  <span className={`px-1.5 py-0.2 rounded-md text-[10px] font-black ${
                    selectedClass === cls ? 'bg-amber-700 text-white' : 'bg-gray-200 text-gray-700'
                  }`}>
                    {(classes[cls] || []).length}
                  </span>
                </button>
              ))}
          </div>
        </div>

        {/* Students Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredStudents.length === 0 ? (
            <div className="col-span-full py-16 px-6 text-center bg-white rounded-3xl border border-gray-100 space-y-3">
              <div className="text-gray-500 font-bold text-base">
                {allStudentsList.length === 0
                  ? 'Henüz Hafızlık Öğrencisi olarak kayıtlı öğrenci bulunmuyor.'
                  : 'Bu sınıfta veya arama kriterlerine uygun hafız öğrenci bulunamadı.'}
              </div>
              <div className="space-y-3">
                <p className="text-xs text-gray-400 max-w-md mx-auto">
                  Yönetim Paneli &gt; Hafızlık Havuzu &amp; Rahle Sınıfları ekranından Rahle modülüne özel sınıflar oluşturabilir, havuzdaki öğrencileri sınıflara atayabilir veya yeni öğrenci ekleyebilirsiniz.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    actions?.setAdminTab?.('classes');
                    actions?.setActiveTab?.('admin');
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black uppercase tracking-wider transition-all cursor-pointer shadow-xs"
                >
                  Hafızlık Havuzu &amp; Rahle Sınıflarını Yönet
                </button>
              </div>
            </div>
          ) : (
            filteredStudents.map(item => {
              const prof = findStudentRahleProfile(profiles, item.className, item.name);
              const stats = calculateHafizlikStats(prof);
              const todayEntry = prof.dailyEntries?.[todayStr];
              const badge = todayEntry ? getStatusBadge(todayEntry.status) : null;

              return (
                <div
                  key={item.name}
                  onClick={() => {
                    onSelectClass(selectedClass && selectedClass !== 'Hafızlık Havuzu' ? selectedClass : (item.assignedRahleClass || 'Hafızlık Havuzu'));
                    onSelectStudent(item.name);
                  }}
                  className="bg-white p-5 rounded-2xl border border-gray-100 hover:border-amber-400 hover:shadow-lg hover:-translate-y-1 transition-all cursor-pointer group space-y-3.5 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-black px-2.5 py-0.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200">
                        {item.assignedRahleClass ? item.assignedRahleClass.replace('_', '') : 'Hafızlık Havuzu'}
                      </span>
                      {item.schoolClass && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-gray-100 text-gray-600">
                          Okul: {item.schoolClass.replace('_', '')}
                        </span>
                      )}
                    </div>
                    <div className="w-8 h-8 rounded-full bg-gray-50 text-gray-400 group-hover:bg-amber-600 group-hover:text-white flex items-center justify-center transition-colors shrink-0">
                      <ChevronRight size={16} />
                    </div>
                  </div>

                  <div>
                    <h3 className="font-black text-base text-gray-900 group-hover:text-amber-700 transition-colors">
                      {item.name}
                    </h3>
                    <p className="text-xs text-gray-400 font-semibold mt-0.5">
                      {stats.effectiveDonus}. Dönüş • {stats.effectivePagesPerTurn} Sayfa Usulü
                    </p>
                  </div>

                  {/* Progress Bar */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-bold text-gray-500">
                      <span>Ezber İlerlemesi</span>
                      <span className="font-black text-gray-900">%{stats.percentage} ({stats.totalMemorizedPages}/600)</span>
                    </div>
                    <div className="w-full bg-gray-100 h-1.5 rounded-full overflow-hidden">
                      <div 
                        className="bg-amber-600 h-full rounded-full transition-all" 
                        style={{ width: `${stats.percentage}%` }}
                      />
                    </div>
                  </div>

                  {/* Bottom Stats & Today's Status */}
                  <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-[11px] font-bold">
                    <div className="flex items-center gap-1.5 text-gray-500">
                      <span className="text-blue-600 font-black">{stats.totalHam} Ham</span>
                      <span>•</span>
                      <span className="text-emerald-600 font-black">{stats.totalHas} Has</span>
                    </div>

                    {badge ? (
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-black border ${badge.bg}`}>
                        {badge.label}
                      </span>
                    ) : (
                      <span className="text-gray-400 text-[10px]">Bugün Girilmedi</span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  // Active Student View - Filter allProfiles to only Hafızlık students present in `classes`, resolved by studentName
  const activeHafizProfiles: Record<string, RahleStudentProfile> = {};
  Object.entries(classes).forEach(([clsName, stus]) => {
    (stus || []).forEach((stuName) => {
      const key = `${clsName}_${stuName}`;
      activeHafizProfiles[key] = findStudentRahleProfile(profiles, clsName, stuName);
    });
  });

  const studentsInActiveClass = (classes[selectedClass || ''] || classes['Hafızlık Havuzu'] || Object.values(classes)[0] || []);

  return (
    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 pb-6 pt-4 space-y-4 animate-in fade-in duration-300">
      {/* Render Active Sub-Panel */}
      {rahleTab === 'dashboard' && (
        <RahleDashboard
          profile={currentProfile}
          onUpdateProfile={handleUpdateCurrentProfile}
          classes={classes}
          activeSchoolId={activeSchoolId}
          isStudent={isStudentRole}
        />
      )}

      {(rahleTab === 'monthly' || rahleTab === 'daily' || rahleTab === 'matrix') && (
        <RahleMonthlyTracking
          profile={currentProfile}
          allProfiles={activeHafizProfiles}
          selectedClass={selectedClass}
          onSaveDailyEntry={handleSaveDailyEntry}
          onSaveMultipleEntries={handleSaveMultipleEntries}
          onSaveBulkEntries={handleSaveBulkEntries}
          onDeleteDailyEntry={handleDeleteDailyEntry}
          studentsInClass={studentsInActiveClass}
          onSelectStudent={onSelectStudent}
          onSelectClass={onSelectClass}
          classes={classes}
          isStudent={isStudentRole}
        />
      )}

      {(rahleTab === 'prep' || rahleTab === 'yuzunden') && (
        <RahleYuzundenPrep
          profile={currentProfile}
          allProfiles={activeHafizProfiles}
          onUpdateProfile={handleUpdateCurrentProfile}
          classes={classes}
          activeSchoolId={activeSchoolId}
          selectedClass={selectedClass}
          onSelectStudent={onSelectStudent}
          onSelectClass={onSelectClass}
          isStudent={isStudentRole}
          schoolPrincipal={state?.schoolPrincipal || ''}
        />
      )}

      {rahleTab === 'deneme' && (
        <RahleDenemeCuzu
          profile={currentProfile}
          allProfiles={activeHafizProfiles}
          onUpdateProfile={handleUpdateCurrentProfile}
          classes={classes}
          schoolClasses={state?.classes || {}}
          activeSchoolId={activeSchoolId}
          selectedClass={selectedClass}
          onSelectStudent={onSelectStudent}
          onSelectClass={onSelectClass}
          isStudent={isStudentRole}
          schoolPrincipal={state?.schoolPrincipal || ''}
        />
      )}

      {rahleTab === 'history' && (
        <RahleHistory
          profile={currentProfile}
          onAddDonusRecord={handleAddDonusRecord}
          onUpdateDonusRecord={handleUpdateDonusRecord}
          isStudent={isStudentRole}
        />
      )}

      <ConfirmModal
        isOpen={showClearMockConfirm}
        message="Tüm öğrencilerin örnek / hayali değerlendirme ve ders kayıtlarını silmek istediğinize emin misiniz? Tüm öğrenciler tertemiz başlangıç durumuna getirilecektir."
        confirmText="Evet, Temizle"
        onConfirm={executeClearAllMockData}
        onCancel={() => setShowClearMockConfirm(false)}
      />
    </div>
  );
};
