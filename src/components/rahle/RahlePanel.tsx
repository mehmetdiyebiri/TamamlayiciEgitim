import React, { useState, useEffect, useRef, useMemo, lazy, Suspense } from 'react';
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
  AlertTriangle,
  ShieldAlert,
  Timer,
  Crown,
  Moon,
  Star,
  Trash2
} from 'lucide-react';
import { RahleStudentProfile, RahleDailyEntry, RahleDonusRecord } from '../../types/rahle';
import {
  createDefaultRahleProfile,
  calculateHafizlikStats,
  calculateYuzundenHatimStats,
  isStudentInYuzundenStage,
  syncRahleProfileFromEntries,
  getStatusBadge,
  cleanMockProfile,
  hasMockData,
  resolveStudentProfileKey,
  findStudentRahleProfile
} from '../../utils/rahleData';
import {
  moveToTrashBin,
  restoreFromTrashBin,
  TRASH_RESTORED_EVENT,
  TrashBinItem
} from '../../utils/trashBinService';
import {
  evaluateHaslamaWarning,
  getActiveTurnDurationAnalysis,
  getWeekLessonCount,
  WeeklyStatusLevel
} from '../../utils/rahleAnalytics';
import {
  evaluateStudentMonthlyLeague,
  getStudentMotivationProfile,
  MotivationThemeClasses
} from '../../utils/rahleMotivation';
import {
  loadCachedRahleCourseConfig,
  RahleCourseConfig,
  RahleCourseSummaryStudentRow,
  saveRahleCourseConfig,
  subscribeRahleCourseConfig
} from '../../utils/rahleCourseConfigService';
import {
  resolveRahleLeagueThresholds,
  resolveRahleRiskParams
} from '../../utils/rahleContentSettingsService';
import { RahleDashboard } from './RahleDashboard';
import { WeeklyRiskIcon, LeagueBadgeIcon, RahleDailyStatusIcon } from '../ui/StatusIndicators';
import { RahleDailyEntryPanel } from './RahleDailyEntry';
import { RahleMatrixCalendar } from './RahleMatrixCalendar';
import { RahleMonthlyTracking } from './RahleMonthlyTracking';
import { RahleYuzundenPrep } from './RahleYuzundenPrep';
import { RahleDiniQuiz } from './RahleDiniQuiz';
import { RahleHafizTakipPanel } from './RahleHafizTakipPanel';
import { RahleMonthlyLeaguesPanel } from './RahleMonthlyLeaguesPanel';
import { RahleSureDuaPanel } from './RahleSureDuaPanel';

import { lazyWithRetry } from '../../utils/lazyWithRetry';

const RahleHadisKosesi = lazyWithRetry(() =>
  import('./RahleHadisKosesi').then((m) => ({ default: m.RahleHadisKosesi }))
);
const RahleArabicPanel = lazyWithRetry(() =>
  import('./RahleArabicPanel').then((m) => ({ default: m.RahleArabicPanel }))
);
const RahleKuranPlatform = lazyWithRetry(() =>
  import('./RahleKuranPlatform').then((m) => ({ default: m.RahleKuranPlatform }))
);
import { RahleCourseManagerPanel, RahleManagerSection } from './RahleCourseManagerPanel';
import {
  RahleActivityItem,
  RahleLeaderboardItem,
  RahleLeftSidebar,
  RahleRightFeed,
  RahleTabId
} from './RahleThreeColumnChrome';
import { RahleGroupChartItem, RahleOverviewCharts } from './RahleOverviewCharts';
import { RahleIcon } from './RahleIcon';
import { ConfirmModal } from '../ui/Modals';

interface RahlePanelProps {
  state: any;
  actions: any;
  isStudent?: boolean;
  selectedClass: string | null;
  selectedStudent: string | null;
  onSelectStudent: (student: string | null) => void;
  onSelectClass: (className: string) => void;
  classes: Record<string, string[]>;
  activeSchoolId: string;
  activeTab?: string;
  onSelectTab?: (tab: RahleTabId) => void;
  onStudentThemeChange?: (theme: MotivationThemeClasses | null) => void;
}

const getRahleStudentDocId = (studentName: string): string => {
  const norm = normStudentIdentityStr(studentName);
  if (norm) return norm;
  return String(studentName || 'student').trim().replace(/[/\\.#$[\]]/g, '_') || 'student';
};

const stripUndefinedDeep = <T,>(obj: T): T => JSON.parse(JSON.stringify(obj));

const VALID_RAHLE_TABS: string[] = [
  'dashboard',
  'monthly',
  'daily',
  'prep',
  'yuzunden',
  'suredua',
  'deneme',
  'matrix',
  'history',
  'hadis',
  'diniquiz',
  'arapca',
  'hafiztakip',
  'ligler',
  'kuranplatform',
  'rahle_admin'
];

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
  onSelectTab,
  onStudentThemeChange
}) => {
  const isStudentRole = Boolean(isStudent || state?.currentUser?.role === 'student' || state?.currentUser?.role === 'öğrenci');
  const studentShowMonthlyLeagues = state?.studentVisibility?.showRahleMonthlyLeagues !== false;
  const studentShowRankings = state?.studentVisibility?.showRankings === true;
  const [internalTab, setInternalTab] = useState<RahleTabId>('dashboard');
  const rahleTab: RahleTabId = (activeTab && VALID_RAHLE_TABS.includes(activeTab))
    ? (activeTab === 'yuzunden' ? 'prep' : (activeTab as RahleTabId))
    : internalTab;

  const setRahleTab = (tab: RahleTabId) => {
    setInternalTab(tab);
    if (onSelectTab) {
      onSelectTab(tab);
    }
  };

  const [studentSearch, setStudentSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState<'all' | WeeklyStatusLevel | 'haslama' | 'duration_risk'>('all');
  const [showClearMockConfirm, setShowClearMockConfirm] = useState(false);
  const [managerSection, setManagerSection] = useState<RahleManagerSection>('identity');
  const studentDirectoryRef = useRef<HTMLDivElement | null>(null);
  const schoolKey = activeSchoolId || 'default';
  const storageKey = `rahle_profiles_${schoolKey}`;
  const perStudentColName = schoolKey === 'default' ? 'rahle_profiles' : `rahle_profiles_${schoolKey}`;

  const fallbackCourseName = useMemo(() => {
    const matchedSchool = Array.isArray(state?.schools)
      ? state.schools.find((s: any) => s.id === activeSchoolId)
      : null;
    return matchedSchool?.name || state?.schoolName || 'Rahle Hafızlık Kursu';
  }, [state?.schools, state?.schoolName, activeSchoolId]);

  const [courseConfig, setCourseConfig] = useState<RahleCourseConfig>(() =>
    loadCachedRahleCourseConfig(schoolKey, fallbackCourseName)
  );

  useEffect(() => {
    setCourseConfig(loadCachedRahleCourseConfig(schoolKey, fallbackCourseName));
    const unsub = subscribeRahleCourseConfig(schoolKey, fallbackCourseName, (next) => {
      setCourseConfig(next);
    });
    return () => unsub();
  }, [schoolKey, fallbackCourseName]);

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

  // Handle delete daily entry (Soft Delete -> Trash Bin)
  const handleDeleteDailyEntry = async (dateStr: string): Promise<boolean> => {
    if (isStudentRole) return false;
    const latestProfiles = profilesRef.current;
    const stuName = selectedStudent || currentProfile.studentName;
    const clsName = selectedClass || currentProfile.className || 'Hafızlık Havuzu';
    const targetProf = stuName
      ? findStudentRahleProfile(latestProfiles, clsName, stuName)
      : currentProfile;
    const deletedEntry = targetProf.dailyEntries?.[dateStr];
    const updatedEntries = { ...(targetProf.dailyEntries || {}) };
    delete updatedEntries[dateStr];

    let trashItem: TrashBinItem | null = null;
    if (deletedEntry) {
      try {
        const studentDocId = getRahleStudentDocId(stuName || targetProf.studentName || 'ogrenci');
        const subtitleParts = [
          clsName,
          deletedEntry.status || '',
          deletedEntry.cuzNo ? `${deletedEntry.cuzNo}. Cüz` : ''
        ].filter(Boolean);
        trashItem = await moveToTrashBin({
          schoolId: schoolKey,
          originalCollection: perStudentColName,
          originalDocId: studentDocId,
          moduleName: 'Rahle',
          title: `${stuName || targetProf.studentName} — ${dateStr} Ders Kaydı`,
          subtitle: subtitleParts.join(' • ') || undefined,
          deletedBy: currentUserDisplayName,
          restoreStrategy: 'rahle_daily_entry',
          payload: {
            schoolId: schoolKey,
            studentName: stuName || targetProf.studentName,
            className: clsName,
            date: dateStr,
            entry: deletedEntry,
            perStudentColName,
            studentDocId
          }
        });
      } catch (trashErr) {
        console.error('Rahle daily entry trash backup error:', trashErr);
      }
    }

    const ok = await handleUpdateCurrentProfile({ dailyEntries: updatedEntries });
    if (ok && trashItem && actions?.showToast) {
      const captured = trashItem;
      actions.showToast(`${dateStr} tarihli Rahle ders kaydı Çöp Kutusu'na taşındı.`, 'info', {
        actionLabel: 'Geri Al',
        onAction: async () => {
          try {
            await restoreFromTrashBin(captured);
            actions.showToast('Rahle ders kaydı geri yüklendi.', 'success');
          } catch {
            actions.showToast('Rahle ders kaydı geri yüklenirken hata oluştu.', 'error');
          }
        }
      });
    }
    return ok;
  };

  // Keep in-memory profiles synchronized immediately when a Rahle entry is restored from Trash Bin
  useEffect(() => {
    const onTrashRestored = (ev: Event) => {
      const detail = (ev as CustomEvent<TrashBinItem>).detail;
      if (!detail || detail.restoreStrategy !== 'rahle_daily_entry') return;
      if (detail.schoolId && detail.schoolId !== schoolKey) return;
      const p = detail.payload;
      if (!p?.date || !p?.entry || !p?.studentName) return;
      const latest = { ...profilesRef.current };
      const clsName = p.className || 'Hafızlık Havuzu';
      const existing = findStudentRahleProfile(latest, clsName, p.studentName);
      const updatedProf = syncRahleProfileFromEntries({
        ...existing,
        studentName: p.studentName,
        className: clsName,
        dailyEntries: {
          ...(existing.dailyEntries || {}),
          [p.date]: p.entry
        }
      });
      const { nextProfiles } = syncStudentProfileKeys(latest, p.studentName, clsName, updatedProf);
      profilesRef.current = nextProfiles;
      setProfiles(nextProfiles);
      try {
        localStorage.setItem(storageKey, JSON.stringify(nextProfiles));
      } catch {
        // ignore
      }
    };
    window.addEventListener(TRASH_RESTORED_EVENT, onTrashRestored);
    return () => window.removeEventListener(TRASH_RESTORED_EVENT, onTrashRestored);
  }, [schoolKey, storageKey]);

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

  const currentUserDisplayName =
    state?.currentUser?.name || state?.currentUser?.username || 'Yönetici';

  const handleSaveCourseConfig = async (next: RahleCourseConfig) => {
    const saved = await saveRahleCourseConfig(schoolKey, next, currentUserDisplayName);
    setCourseConfig(saved);
  };

  const handleQuickSaveIdentity = async (nextCourseName: string, nextLogoDataUrl: string) => {
    await handleSaveCourseConfig({
      ...courseConfig,
      courseName: nextCourseName,
      courseLogoDataUrl: nextLogoDataUrl
    });
  };

  const handleSyncGroupTeacherToProfiles = async (studentNames: string[], teacherName: string) => {
    if (isStudentRole || !teacherName.trim() || studentNames.length === 0) return;
    let nextProfiles = { ...profilesRef.current };
    const changed: RahleStudentProfile[] = [];
    studentNames.forEach((stuName) => {
      const clsName =
        Object.keys(classes).find((c) => c !== 'Hafızlık Havuzu' && (classes[c] || []).includes(stuName)) ||
        'Hafızlık Havuzu';
      const existing = findStudentRahleProfile(nextProfiles, clsName, stuName);
      if (existing.advisorTeacher !== teacherName) {
        const updated: RahleStudentProfile = {
          ...existing,
          studentName: stuName,
          className: existing.className || clsName,
          advisorTeacher: teacherName
        };
        const synced = syncStudentProfileKeys(nextProfiles, stuName, updated.className, updated);
        nextProfiles = synced.nextProfiles;
        changed.push(synced.normalizedProf);
      }
    });
    if (changed.length > 0) {
      await saveProfiles(nextProfiles, changed);
    }
  };

  const rahleContentSettings = state?.rahleContentSettings;
  const effectiveRiskParams = useMemo(
    () => resolveRahleRiskParams(rahleContentSettings, courseConfig.riskParams),
    [rahleContentSettings, courseConfig.riskParams]
  );
  const effectiveLeagueThresholds = useMemo(
    () => resolveRahleLeagueThresholds(rahleContentSettings, courseConfig.leagueThresholds),
    [rahleContentSettings, courseConfig.leagueThresholds]
  );
  const motivationTitleOverrides = rahleContentSettings?.thresholds?.motivationTitles;
  const effectiveCourseConfig = useMemo<RahleCourseConfig>(
    () => ({
      ...courseConfig,
      riskParams: effectiveRiskParams,
      leagueThresholds: effectiveLeagueThresholds,
    }),
    [courseConfig, effectiveRiskParams, effectiveLeagueThresholds]
  );

  const activeStudentMotivation = useMemo(
    () => getStudentMotivationProfile(currentProfile, motivationTitleOverrides),
    [currentProfile, motivationTitleOverrides]
  );
  const activeStudentLeague = useMemo(
    () =>
      evaluateStudentMonthlyLeague(
        currentProfile,
        undefined,
        undefined,
        effectiveLeagueThresholds
      ),
    [currentProfile, effectiveLeagueThresholds]
  );

  const isYuzundenStudent = useMemo(
    () => isStudentRole && isStudentInYuzundenStage(currentProfile),
    [isStudentRole, currentProfile]
  );

  const activeYuzundenHatimStats = useMemo(
    () =>
      calculateYuzundenHatimStats(
        currentProfile.yuzundenDailyReadings,
        currentProfile.yuzundenPriorHatims
      ),
    [currentProfile.yuzundenDailyReadings, currentProfile.yuzundenPriorHatims]
  );

  useEffect(() => {
    if (!onStudentThemeChange) return;
    if (isStudentRole) {
      onStudentThemeChange(activeStudentMotivation.tier);
    } else {
      onStudentThemeChange(null);
    }
    return () => {
      onStudentThemeChange(null);
    };
  }, [isStudentRole, activeStudentMotivation.tier, onStudentThemeChange]);

  // Unified Course-Wide Student Pool & Live Institutional Analytics
  const todayStr = new Date().toISOString().split('T')[0];

  const courseAnalytics = useMemo(() => {
    const rahleClassesMap: Record<string, string[]> = state?.rahleClasses || {};
    const getAssignedRahleClass = (stuName: string): string | null => {
      for (const [rCls, list] of Object.entries(rahleClassesMap)) {
        if (classes[rCls] !== undefined && Array.isArray(list) && list.includes(stuName)) return rCls;
      }
      return null;
    };

    // Map student -> teacher from Rahle Yönetici groups
    const studentToGroupTeacher = new Map<string, { groupName: string; teacherName: string }>();
    (courseConfig.teacherGroups || []).forEach((g) => {
      (g.studentNames || []).forEach((sn) => {
        if (!studentToGroupTeacher.has(sn)) {
          studentToGroupTeacher.set(sn, { groupName: g.name, teacherName: g.teacherName || '' });
        }
      });
    });

    const seenStudents = new Set<string>();
    const masterList: Array<{
      name: string;
      className: string;
      assignedRahleClass: string | null;
      schoolClass: string | null;
      teacherName: string;
      key: string;
      prof: RahleStudentProfile;
      stats: ReturnType<typeof calculateHafizlikStats>;
      weekInfo: ReturnType<typeof getWeekLessonCount>;
      haslama: ReturnType<typeof evaluateHaslamaWarning>;
      duration: ReturnType<typeof getActiveTurnDurationAnalysis>;
      league: ReturnType<typeof evaluateStudentMonthlyLeague>;
      motivation: ReturnType<typeof getStudentMotivationProfile>;
      lastEntryDate: string;
      latestDetail: string;
      isRecentlyActive: boolean;
      completedToday: boolean;
    }> = [];

    const orderedEntries = [
      ...Object.entries(classes).filter(([c]) => c !== 'Hafızlık Havuzu'),
      ...Object.entries(classes).filter(([c]) => c === 'Hafızlık Havuzu')
    ];

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const thirtyDaysAgoIso = thirtyDaysAgo.toISOString().slice(0, 10);

    orderedEntries.forEach(([cls, stus]) => {
      (stus || []).forEach((s) => {
        if (!s || seenStudents.has(s)) return;
        seenStudents.add(s);
        const assignedRCls = getAssignedRahleClass(s) || (cls !== 'Hafızlık Havuzu' ? cls : null);
        const schoolCls = actions?.getStudentSchoolClass ? actions.getStudentSchoolClass(s) : null;
        const effectiveCls = assignedRCls || 'Hafızlık Havuzu';
        const prof = findStudentRahleProfile(profiles, effectiveCls, s);
        const stats = calculateHafizlikStats(prof);
        const weekInfo = getWeekLessonCount(prof, undefined, effectiveRiskParams);
        const haslama = evaluateHaslamaWarning(prof, effectiveRiskParams);
        const duration = getActiveTurnDurationAnalysis(prof, effectiveRiskParams);
        const league = evaluateStudentMonthlyLeague(prof, undefined, undefined, effectiveLeagueThresholds);
        const motivation = getStudentMotivationProfile(prof, motivationTitleOverrides);
        const groupMatch = studentToGroupTeacher.get(s);
        const teacherName = groupMatch?.teacherName || prof.advisorTeacher || '';

        const validEntries = Object.values(prof.dailyEntries || {})
          .filter((e) => e && (e.status === 'okudu' || e.status === 'yuzune_okudu'))
          .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
        const latest = validEntries[0];
        const lastEntryDate = latest?.date || '';
        const latestDetail = latest
          ? latest.status === 'okudu'
            ? `${latest.cuzNo || '-'}. Cüz • ${latest.pageNo || '-'}. Sayfa`
            : 'Yüzüne okuma yaptı'
          : `${stats.effectiveDonus}. Dönüş • %${stats.percentage}`;
        const isRecentlyActive = Boolean(lastEntryDate && lastEntryDate >= thirtyDaysAgoIso);
        const completedToday = prof.dailyEntries?.[todayStr]?.status === 'okudu';

        masterList.push({
          name: s,
          className: effectiveCls,
          assignedRahleClass: assignedRCls,
          schoolClass: schoolCls,
          teacherName,
          key: resolveStudentProfileKey(profiles, effectiveCls, s),
          prof,
          stats,
          weekInfo,
          haslama,
          duration,
          league,
          motivation,
          lastEntryDate,
          latestDetail,
          isRecentlyActive,
          completedToday
        });
      });
    });

    const totalStudents = masterList.length;
    const activeStudentsCount = masterList.filter((m) => m.isRecentlyActive).length;
    const todayCompletedCount = masterList.filter((m) => m.completedToday).length;
    const dailyCompletionPct =
      totalStudents > 0 ? Math.round((todayCompletedCount / totalStudents) * 100) : 0;

    // Teacher activity calculation
    const teacherStudentsMap = new Map<string, typeof masterList>();
    (courseConfig.teacherGroups || []).forEach((g) => {
      const tName = (g.teacherName || '').trim();
      if (!tName) return;
      if (!teacherStudentsMap.has(tName)) teacherStudentsMap.set(tName, []);
      const arr = teacherStudentsMap.get(tName)!;
      masterList.forEach((m) => {
        if ((g.studentNames || []).includes(m.name) && !arr.some((x) => x.name === m.name)) {
          arr.push(m);
        }
      });
    });
    masterList.forEach((m) => {
      const tName = (m.teacherName || '').trim();
      if (!tName) return;
      if (!teacherStudentsMap.has(tName)) teacherStudentsMap.set(tName, []);
      const arr = teacherStudentsMap.get(tName)!;
      if (!arr.some((x) => x.name === m.name)) arr.push(m);
    });

    // Include staff teachers from state.users when no explicit teacher assignments exist yet
    if (teacherStudentsMap.size === 0 && Array.isArray(state?.users)) {
      state.users.forEach((u: any) => {
        const r = String(u?.role || '').toLowerCase();
        if (r && r !== 'student' && r !== 'öğrenci' && r !== 'parent' && r !== 'veli') {
          const name = String(u?.name || u?.username || '').trim();
          if (name && !teacherStudentsMap.has(name)) {
            teacherStudentsMap.set(name, []);
          }
        }
      });
    }

    const totalTeachers = teacherStudentsMap.size;
    let activeTeachersCount = 0;
    teacherStudentsMap.forEach((stuArr) => {
      if (stuArr.some((s) => s.isRecentlyActive)) {
        activeTeachersCount++;
      }
    });
    if (activeTeachersCount === 0 && activeStudentsCount > 0 && totalTeachers > 0 && (courseConfig.teacherGroups || []).length === 0) {
      // Fallback: if teachers are not explicitly linked to individual students yet, count current logged-in staff as active
      activeTeachersCount = Math.min(totalTeachers, 1);
    }

    // Group bar chart stats
    const groupStats: RahleGroupChartItem[] = [];
    if ((courseConfig.teacherGroups || []).length > 0) {
      courseConfig.teacherGroups.forEach((g) => {
        const members = masterList.filter((m) => (g.studentNames || []).includes(m.name));
        const count = members.length;
        const avgMemorizedPct =
          count > 0 ? Math.round(members.reduce((sum, m) => sum + m.stats.percentage, 0) / count) : 0;
        const avgWeeklyLessons =
          count > 0
            ? Math.round((members.reduce((sum, m) => sum + m.weekInfo.lessonCount, 0) / count) * 10) / 10
            : 0;
        const highRiskCount = members.filter((m) => m.weekInfo.status.level === 'yuksek_risk').length;
        groupStats.push({
          groupName: g.name,
          teacherName: g.teacherName || '',
          studentCount: count,
          avgMemorizedPct,
          avgWeeklyLessons,
          highRiskCount
        });
      });
    } else {
      const classKeys = Object.keys(classes).filter((c) => c !== 'Hafızlık Havuzu');
      const targetKeys = classKeys.length > 0 ? classKeys : Object.keys(classes);
      targetKeys.forEach((clsKey) => {
        const members =
          clsKey === 'Hafızlık Havuzu'
            ? masterList
            : masterList.filter((m) => m.assignedRahleClass === clsKey || (classes[clsKey] || []).includes(m.name));
        if (members.length === 0) return;
        const avgMemorizedPct = Math.round(
          members.reduce((sum, m) => sum + m.stats.percentage, 0) / members.length
        );
        const avgWeeklyLessons =
          Math.round((members.reduce((sum, m) => sum + m.weekInfo.lessonCount, 0) / members.length) * 10) / 10;
        const highRiskCount = members.filter((m) => m.weekInfo.status.level === 'yuksek_risk').length;
        const sampleTeacher = members.find((m) => m.teacherName)?.teacherName || '';
        groupStats.push({
          groupName: clsKey.replace('_', ''),
          teacherName: sampleTeacher,
          studentCount: members.length,
          avgMemorizedPct,
          avgWeeklyLessons,
          highRiskCount
        });
      });
    }

    // Right Feed: Top 5 Students by monthly league points
    const topStudents: RahleLeaderboardItem[] = [...masterList]
      .sort((a, b) => {
        if (b.league.monthlyPoints !== a.league.monthlyPoints) {
          return b.league.monthlyPoints - a.league.monthlyPoints;
        }
        if (b.stats.percentage !== a.stats.percentage) {
          return b.stats.percentage - a.stats.percentage;
        }
        return a.name.localeCompare(b.name, 'tr');
      })
      .slice(0, 5)
      .map((m) => ({
        studentName: m.name,
        className: m.assignedRahleClass ? m.assignedRahleClass.replace('_', '') : 'Hafızlık Havuzu',
        monthlyPoints: m.league.monthlyPoints,
        leagueId: m.league.league.id,
        leagueShortName: m.league.league.shortName,
        leagueBadgeClass: m.league.league.badgeClass,
        memorizedPct: m.stats.percentage,
        completedCuz: m.motivation.completedCuz
      }));

    // Right Feed: Recent Study Progress (5 most active students)
    const recentActivities: RahleActivityItem[] = [...masterList]
      .sort((a, b) => {
        if (b.lastEntryDate !== a.lastEntryDate) {
          return b.lastEntryDate.localeCompare(a.lastEntryDate);
        }
        if (b.weekInfo.lessonCount !== a.weekInfo.lessonCount) {
          return b.weekInfo.lessonCount - a.weekInfo.lessonCount;
        }
        return b.stats.percentage - a.stats.percentage;
      })
      .slice(0, 5)
      .map((m) => ({
        studentName: m.name,
        className: m.className,
        lastDate: m.lastEntryDate,
        latestDetail: m.latestDetail,
        weeklyLessons: m.weekInfo.lessonCount,
        memorizedPct: m.stats.percentage
      }));

    const summaryRows: RahleCourseSummaryStudentRow[] = masterList.map((m) => ({
      studentName: m.name,
      className: m.assignedRahleClass ? m.assignedRahleClass.replace('_', '') : 'Hafızlık Havuzu',
      teacherName: m.teacherName,
      profile: m.prof
    }));

    return {
      masterList,
      totalStudents,
      activeStudentsCount,
      todayCompletedCount,
      dailyCompletionPct,
      totalTeachers,
      activeTeachersCount,
      groupStats,
      topStudents,
      recentActivities,
      summaryRows
    };
  }, [classes, state?.rahleClasses, state?.users, profiles, courseConfig, todayStr, actions]);

  // Active Student Profiles map for sub-panels
  const activeHafizProfiles = useMemo(() => {
    const map: Record<string, RahleStudentProfile> = {};
    Object.entries(classes).forEach(([clsName, stus]) => {
      (stus || []).forEach((stuName) => {
        const key = `${clsName}_${stuName}`;
        map[key] = findStudentRahleProfile(profiles, clsName, stuName);
      });
    });
    return map;
  }, [classes, profiles]);

  const studentsInActiveClass =
    classes[selectedClass || ''] || classes['Hafızlık Havuzu'] || Object.values(classes)[0] || [];

  const handleNavigateFromHub = (tab: RahleTabId, targetManagerSection?: RahleManagerSection) => {
    if (targetManagerSection) {
      setManagerSection(targetManagerSection);
    }
    setRahleTab(tab);
  };

  const handleFocusStudentsDirectory = () => {
    if (selectedStudent) onSelectStudent(null);
    setRahleTab('dashboard');
    setTimeout(() => {
      studentDirectoryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const handleSelectStudentFromFeed = (className: string, studentName: string) => {
    const matchedClassKey =
      Object.keys(classes).find((c) => c === className || c.replace('_', '') === className) ||
      'Hafızlık Havuzu';
    onSelectClass(matchedClassKey);
    onSelectStudent(studentName);
    setRahleTab('dashboard');
  };

  const handleSelectGroupFilterFromChart = (groupName: string) => {
    const matchedClassKey = Object.keys(classes).find(
      (c) => c === groupName || c.replace('_', '') === groupName
    );
    if (matchedClassKey) {
      onSelectClass(selectedClass === matchedClassKey ? 'Hafızlık Havuzu' : matchedClassKey);
    }
    studentDirectoryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const showStaffHubOverview = !isStudentRole && !selectedStudent && rahleTab === 'dashboard';

  // Hub student directory filtered list
  const hubFiltered = useMemo(() => {
    const classFiltered = courseAnalytics.masterList.filter((item) => {
      const matchSearch = item.name.toLowerCase().includes(studentSearch.toLowerCase());
      const matchClass =
        !selectedClass ||
        selectedClass === 'Hafızlık Havuzu' ||
        item.assignedRahleClass === selectedClass ||
        (classes[selectedClass] || []).includes(item.name);
      return matchSearch && matchClass;
    });

    const riskCounts = {
      yuksek_risk: classFiltered.filter((s) => s.weekInfo.status.level === 'yuksek_risk').length,
      orta_risk: classFiltered.filter((s) => s.weekInfo.status.level === 'orta_risk').length,
      iyi: classFiltered.filter((s) => s.weekInfo.status.level === 'iyi').length,
      cok_iyi: classFiltered.filter((s) => s.weekInfo.status.level === 'cok_iyi').length,
      haslama: classFiltered.filter((s) => s.haslama.shouldHaslama).length,
      duration_risk: classFiltered.filter((s) => s.duration.rule.status === 'riskli').length
    };

    const filtered = classFiltered.filter(({ weekInfo, haslama, duration }) => {
      if (riskFilter === 'all') return true;
      if (riskFilter === 'haslama') return haslama.shouldHaslama;
      if (riskFilter === 'duration_risk') return duration.rule.status === 'riskli';
      return weekInfo.status.level === riskFilter;
    });

    return { classFiltered, riskCounts, filtered };
  }, [courseAnalytics.masterList, studentSearch, selectedClass, classes, riskFilter]);

  return (
    <div className="max-w-[1680px] mx-auto px-3 sm:px-5 pb-8 pt-4 animate-in fade-in duration-300">
      <div className="grid grid-cols-1 lg:grid-cols-[248px_minmax(0,1fr)_292px] gap-5 items-start">
        {/* LEFT COLUMN: Course Identity & Grouped Vertical Menu */}
        <RahleLeftSidebar
          courseConfig={courseConfig}
          activeTab={rahleTab}
          onSelectTab={(tab) => {
            if (tab === 'dashboard' && !isStudentRole && selectedStudent && rahleTab === 'dashboard') {
              onSelectStudent(null);
            }
            setRahleTab(tab);
          }}
          isStudent={isStudentRole}
          isYuzundenStudent={isYuzundenStudent}
          canEditIdentity={!isStudentRole}
          onQuickSaveIdentity={handleQuickSaveIdentity}
          studentTheme={isStudentRole ? activeStudentMotivation.tier : null}
          selectedStudentName={selectedStudent}
          onClearStudentSelection={!isStudentRole ? () => { onSelectStudent(null); setRahleTab('dashboard'); } : undefined}
          totalStudentsCount={courseAnalytics.totalStudents}
          pinStorageKey={`maarif_pinned_tabs_${state?.currentUser?.id || state?.currentUser?.username || 'anon'}_rahle_${isStudentRole ? 'student' : 'staff'}`}
          showToast={actions?.showToast}
        />

        {/* CENTER COLUMN: Quick Tiles, Analytics Charts & Active Module Workspace */}
        <main className="min-w-0 space-y-5">
          {/* Compact Student Ribbon on Sub-Tabs (Yüzünden vs Hafızlık) */}
          {isStudentRole && rahleTab !== 'dashboard' && (
            isYuzundenStudent ? (
              <div className="rounded-2xl border border-amber-200/80 bg-white overflow-hidden shadow-2xs">
                <div className="h-1 w-full bg-gradient-to-r from-amber-500 via-emerald-500 to-sky-500" />
                <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-black bg-emerald-50 text-emerald-800 border-emerald-200">
                      <BookOpen size={12} />
                      Yüzünden / Hazırlık
                    </span>
                    <span className="font-bold text-slate-700 tabular-nums">
                      {activeYuzundenHatimStats.totalPagesRead} Sayfa
                    </span>
                    <span className="text-slate-300 hidden sm:inline">•</span>
                    <span className="font-semibold text-amber-800 hidden sm:inline tabular-nums">
                      {activeYuzundenHatimStats.currentHatimNumber}. Hatim (%{activeYuzundenHatimStats.currentHatimPct})
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setRahleTab('dashboard')}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-amber-200 bg-amber-50 text-amber-900 text-[11px] font-black cursor-pointer hover:bg-amber-100 transition-colors"
                  >
                    <span>Genel Durum &amp; Karnem</span>
                    <ChevronRight size={12} />
                  </button>
                </div>
              </div>
            ) : (
              <div
                className={`rounded-2xl border overflow-hidden shadow-2xs transition-colors ${activeStudentMotivation.tier.bannerBgClass} ${activeStudentMotivation.tier.bannerBorderClass}`}
              >
                <div className={`h-1 w-full ${activeStudentMotivation.tier.stripeClass}`} />
                <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-black ${activeStudentMotivation.tier.badgeClass}`}>
                      <Sparkles size={12} />
                      {activeStudentMotivation.tier.title}
                    </span>
                    <span className="font-bold text-slate-700 tabular-nums">
                      {activeStudentMotivation.completedCuz}/30 Cüz
                    </span>
                    <span className="text-slate-300 hidden sm:inline">•</span>
                    <span className={`font-semibold hidden sm:inline ${activeStudentMotivation.tier.textAccentClass}`}>
                      {activeStudentMotivation.tier.tagline}
                    </span>
                  </div>

                  {studentShowMonthlyLeagues && (
                    <button
                      type="button"
                      onClick={() => setRahleTab('dashboard')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[11px] font-black cursor-pointer hover:opacity-90 tabular-nums ${activeStudentLeague.league.badgeClass}`}
                    >
                      {activeStudentLeague.league.id === 'bedir' ? (
                        <Crown size={12} />
                      ) : activeStudentLeague.league.id === 'yildiz' ? (
                        <Star size={12} />
                      ) : (
                        <Moon size={12} />
                      )}
                      <span>{activeStudentLeague.league.name}</span>
                      <span className="opacity-75">({activeStudentLeague.monthlyPoints}p)</span>
                    </button>
                  )}
                </div>
              </div>
            )
          )}

          {/* Staff Back-to-Course-Overview Bar when viewing a specific student */}
          {!isStudentRole && selectedStudent && rahleTab === 'dashboard' && (
            <div className="bg-white rounded-2xl border border-slate-200/80 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-2xs print:hidden">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
                <button
                  type="button"
                  onClick={() => onSelectStudent(null)}
                  className="text-amber-700 hover:text-amber-800 font-black cursor-pointer"
                >
                  ← Kurs Genel Görünümü
                </button>
                <span className="text-slate-300">/</span>
                <span className="text-slate-900 font-black">{selectedStudent}</span>
              </div>
              <button
                type="button"
                onClick={() => setRahleTab('monthly')}
                className="px-3 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-[11px] font-bold cursor-pointer"
              >
                Ders Girişine Git
              </button>
            </div>
          )}

          {/* STAFF HUB OVERVIEW (Genel Durum) */}
          {showStaffHubOverview && (
            <div className="space-y-5">
              {/* Derslig-style Quick Access Tiles + 3 Circular Donuts + Group Bar Chart */}
              <RahleOverviewCharts
                totalStudents={courseAnalytics.totalStudents}
                activeStudentsCount={courseAnalytics.activeStudentsCount}
                totalTeachers={courseAnalytics.totalTeachers}
                activeTeachersCount={courseAnalytics.activeTeachersCount}
                dailyCompletionPct={courseAnalytics.dailyCompletionPct}
                todayCompletedCount={courseAnalytics.todayCompletedCount}
                groupStats={courseAnalytics.groupStats}
                onNavigateTab={handleNavigateFromHub}
                onFocusStudentsDirectory={handleFocusStudentsDirectory}
                onSelectGroupFilter={handleSelectGroupFilterFromChart}
                activeGroupFilter={selectedClass ? selectedClass.replace('_', '') : null}
              />

              {/* Student Directory Section */}
              <div ref={studentDirectoryRef} className="space-y-4 scroll-mt-24">
                {/* Directory Header + Actions */}
                <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-2xs space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-black text-slate-900">
                        Hafızlık Öğrenci Havuzu ({hubFiltered.filtered.length})
                      </h2>
                      <p className="text-xs text-slate-500">
                        Öğrenci kartına tıklayarak kişisel hafızlık karnesini ve ders takibini açabilirsiniz.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          actions?.setAdminTab?.('classes');
                          actions?.setActiveTab?.('admin');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-xs font-bold text-white transition-colors cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Layers size={14} />
                        <span>Sınıf &amp; Havuz</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleClearAllMockData}
                        className="px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 transition-colors cursor-pointer inline-flex items-center gap-1.5"
                        title="Tüm öğrencilerin örnek/hayali kayıtlarını temizle ve sıfırla"
                      >
                        <Trash2 size={13} className="text-amber-700" />
                        <span>Örnek Temizle</span>
                      </button>
                    </div>
                  </div>

                  {/* Search + Class Filter Tabs */}
                  <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
                    <div className="relative w-full md:w-72">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                      <input
                        type="text"
                        placeholder="Hafızlık havuzunda öğrenci ara..."
                        aria-label="Hafızlık havuzunda öğrenci ara"
                        value={studentSearch}
                        onChange={(e) => setStudentSearch(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                      />
                    </div>

                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-hide">
                      <button
                        type="button"
                        onClick={() => onSelectClass('Hafızlık Havuzu')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                          !selectedClass || selectedClass === 'Hafızlık Havuzu'
                            ? 'bg-amber-600 text-white shadow-2xs'
                            : 'bg-amber-50 text-amber-900 hover:bg-amber-100 border border-amber-200'
                        }`}
                      >
                        <span>Tümü</span>
                        <span
                          className={`px-1.5 rounded text-[10px] tabular-nums ${
                            !selectedClass || selectedClass === 'Hafızlık Havuzu'
                              ? 'bg-amber-700 text-white'
                              : 'bg-amber-200/70 text-amber-950'
                          }`}
                        >
                          {courseAnalytics.totalStudents}
                        </span>
                      </button>
                      {Object.keys(classes)
                        .filter((cls) => cls !== 'Hafızlık Havuzu')
                        .map((cls) => (
                          <button
                            key={cls}
                            type="button"
                            onClick={() => onSelectClass(cls)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                              selectedClass === cls
                                ? 'bg-amber-600 text-white shadow-2xs'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                          >
                            <span>{cls.replace('_', '')}</span>
                            <span
                              className={`px-1.5 rounded text-[10px] font-black tabular-nums ${
                                selectedClass === cls ? 'bg-amber-700 text-white' : 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              {(classes[cls] || []).length}
                            </span>
                          </button>
                        ))}
                    </div>
                  </div>

                  {/* Early-Warning Filter Strip */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
                    {[
                      { id: 'all', label: 'Tümü', icon: <Users size={11} aria-hidden="true" />, count: hubFiltered.classFiltered.length, active: 'bg-slate-900 text-white border-slate-900', idle: 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100' },
                      { id: 'yuksek_risk', label: `Yüksek Risk (≤${courseConfig.riskParams.highRiskMaxLessons})`, icon: <WeeklyRiskIcon level="yuksek_risk" size={11} />, count: hubFiltered.riskCounts.yuksek_risk, active: 'bg-rose-600 text-white border-rose-600', idle: 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100' },
                      { id: 'orta_risk', label: `Orta Risk (${courseConfig.riskParams.highRiskMaxLessons + 1}–${courseConfig.riskParams.mediumRiskMaxLessons})`, icon: <WeeklyRiskIcon level="orta_risk" size={11} />, count: hubFiltered.riskCounts.orta_risk, active: 'bg-amber-500 text-white border-amber-500', idle: 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100' },
                      { id: 'iyi', label: `İyi (${courseConfig.riskParams.mediumRiskMaxLessons + 1}–${courseConfig.riskParams.goodMaxLessons})`, icon: <WeeklyRiskIcon level="iyi" size={11} />, count: hubFiltered.riskCounts.iyi, active: 'bg-emerald-600 text-white border-emerald-600', idle: 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100' },
                      { id: 'cok_iyi', label: `Çok İyi (>${courseConfig.riskParams.goodMaxLessons})`, icon: <WeeklyRiskIcon level="cok_iyi" size={11} />, count: hubFiltered.riskCounts.cok_iyi, active: 'bg-teal-600 text-white border-teal-600', idle: 'bg-teal-50 text-teal-900 border-teal-200 hover:bg-teal-100' },
                      { id: 'haslama', label: 'Haslama', icon: <ShieldAlert size={11} aria-hidden="true" />, count: hubFiltered.riskCounts.haslama, active: 'bg-rose-700 text-white border-rose-700', idle: 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100' },
                      { id: 'duration_risk', label: `Süre > ${courseConfig.riskParams.turnRiskDays}g`, icon: <Timer size={11} aria-hidden="true" />, count: hubFiltered.riskCounts.duration_risk, active: 'bg-rose-700 text-white border-rose-700', idle: 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100' }
                    ].map((f) => {
                      const isSel = riskFilter === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setRiskFilter(f.id as any)}
                          aria-pressed={isSel}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 tabular-nums ${
                            isSel ? f.active : f.idle
                          }`}
                        >
                          {f.icon}
                          <span>{f.label}</span>
                          <span className={`px-1 rounded text-[10px] ${isSel ? 'bg-white/20 text-white' : 'bg-white/80 text-slate-800'}`}>
                            {f.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Students Cards Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
                  {hubFiltered.filtered.length === 0 ? (
                    <div className="col-span-full py-12 px-6 text-center bg-white rounded-2xl border border-slate-200/80 space-y-3">
                      <div className="text-slate-600 font-bold text-sm">
                        {courseAnalytics.totalStudents === 0
                          ? 'Henüz Hafızlık Öğrencisi olarak kayıtlı öğrenci bulunmuyor.'
                          : 'Seçili filtreye uygun hafızlık öğrencisi bulunamadı.'}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          actions?.setAdminTab?.('classes');
                          actions?.setActiveTab?.('admin');
                        }}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        Hafızlık Havuzu &amp; Rahle Sınıflarını Yönet
                      </button>
                    </div>
                  ) : (
                    hubFiltered.filtered.map((item) => {
                      const todayEntry = item.prof.dailyEntries?.[todayStr];
                      const badge = todayEntry ? getStatusBadge(todayEntry.status) : null;

                      return (
                        <div
                          key={item.name}
                          onClick={() => {
                            onSelectClass(
                              selectedClass && selectedClass !== 'Hafızlık Havuzu'
                                ? selectedClass
                                : item.assignedRahleClass || 'Hafızlık Havuzu'
                            );
                            onSelectStudent(item.name);
                          }}
                          className="bg-white p-4 rounded-2xl border border-slate-200/80 hover:border-amber-400 hover:shadow-md transition-all cursor-pointer group space-y-3 shadow-2xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[11px] font-black px-2 py-0.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200">
                                {item.assignedRahleClass ? item.assignedRahleClass.replace('_', '') : 'Hafızlık Havuzu'}
                              </span>
                              {item.schoolClass && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600">
                                  {item.schoolClass.replace('_', '')}
                                </span>
                              )}
                            </div>
                            <div className="w-7 h-7 rounded-full bg-slate-50 text-slate-400 group-hover:bg-amber-600 group-hover:text-white flex items-center justify-center transition-colors shrink-0">
                              <ChevronRight size={15} />
                            </div>
                          </div>

                          <div>
                            <h3 className="font-black text-sm text-slate-900 group-hover:text-amber-700 transition-colors truncate">
                              {item.name}
                            </h3>
                            <p className="text-[11px] text-slate-500 font-semibold mt-0.5 truncate">
                              {item.stats.effectiveDonus}. Dönüş • {item.stats.effectivePagesPerTurn} Sayfa
                              {item.teacherName ? ` • ${item.teacherName}` : ''}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              title={`Bu hafta (${item.weekInfo.weekLabel}): ${item.weekInfo.lessonCount} ders`}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-black tabular-nums ${item.weekInfo.status.badgeClass}`}
                            >
                              <WeeklyRiskIcon level={item.weekInfo.status.level} size={11} />
                              <span>{item.weekInfo.status.label} ({item.weekInfo.lessonCount})</span>
                            </span>

                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-black ${item.league.league.badgeClass}`}
                            >
                              <LeagueBadgeIcon leagueId={item.league.league.id} size={10} />
                              <span>{item.league.league.shortName}</span>
                            </span>

                            <span
                              title={item.duration.rule.teacherRecommendation}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-black tabular-nums ${item.duration.rule.badgeClass}`}
                            >
                              <Timer size={10} />
                              {item.duration.days}g
                            </span>

                            {item.haslama.shouldHaslama && (
                              <span
                                title={item.haslama.message}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-600 text-white text-[10px] font-black"
                              >
                                <ShieldAlert size={10} />
                                Haslama
                              </span>
                            )}
                          </div>

                          <div className="space-y-1">
                            <div className="flex justify-between text-[11px] font-bold text-slate-500">
                              <span>Ezber</span>
                              <span className="font-black text-slate-900 tabular-nums">
                                %{item.stats.percentage} ({item.stats.totalMemorizedPages}/600)
                              </span>
                            </div>
                            <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                              <div
                                className="bg-amber-600 h-full rounded-full transition-all"
                                style={{ width: `${item.stats.percentage}%` }}
                              />
                            </div>
                          </div>

                          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold">
                            <div className="flex items-center gap-1.5 text-slate-500 tabular-nums">
                              <span className="text-blue-600 font-black">{item.stats.totalHam} Ham</span>
                              <span>•</span>
                              <span className="text-emerald-600 font-black">{item.stats.totalHas} Has</span>
                            </div>
                            {badge ? (
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black border ${badge.bg}`}>
                                <RahleDailyStatusIcon status={todayEntry?.status} size={10} />
                                <span>{badge.label}</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-slate-400 text-[10px]">
                                <AlertCircle size={10} aria-hidden="true" />
                                <span>Bugün Yok</span>
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ACTIVE DASHBOARD (Student or Selected Student) */}
          {!showStaffHubOverview && rahleTab === 'dashboard' && (
            <RahleDashboard
              profile={currentProfile}
              onUpdateProfile={handleUpdateCurrentProfile}
              classes={classes}
              activeSchoolId={activeSchoolId}
              isStudent={isStudentRole}
              courseConfig={effectiveCourseConfig}
              motivationTitleOverrides={motivationTitleOverrides}
              onOpenTab={setRahleTab}
              showMonthlyLeagues={studentShowMonthlyLeagues}
            />
          )}

          {(rahleTab === 'monthly' || rahleTab === 'daily' || rahleTab === 'matrix' || rahleTab === 'history') && (
            <RahleMonthlyTracking
              profile={currentProfile}
              allProfiles={activeHafizProfiles}
              selectedClass={selectedClass}
              onSaveDailyEntry={handleSaveDailyEntry}
              onSaveMultipleEntries={handleSaveMultipleEntries}
              onSaveBulkEntries={handleSaveBulkEntries}
              onDeleteDailyEntry={handleDeleteDailyEntry}
              onAddDonusRecord={handleAddDonusRecord}
              onUpdateDonusRecord={handleUpdateDonusRecord}
              initialViewMode={rahleTab === 'history' ? 'history' : 'all'}
              studentsInClass={studentsInActiveClass}
              onSelectStudent={onSelectStudent}
              onSelectClass={onSelectClass}
              classes={classes}
              isStudent={isStudentRole}
              activeSchoolId={activeSchoolId}
              onOpenTab={setRahleTab}
            />
          )}

          {(rahleTab === 'prep' || rahleTab === 'deneme') && (
            <RahleYuzundenPrep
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
              allowDemoData={state?.allowDemoData === true}
              initialSubTab={rahleTab === 'deneme' ? 'deneme' : 'yuzunden'}
            />
          )}

          {rahleTab === 'suredua' && (
            <RahleSureDuaPanel
              activeSchoolId={activeSchoolId}
              activeStudentName={selectedStudent || currentProfile.studentName}
              classes={classes}
              schoolClasses={state?.classes || {}}
              isStudent={isStudentRole}
              rahleContentSettings={rahleContentSettings}
            />
          )}

          {rahleTab === 'hadis' && (
            <Suspense fallback={<div className="p-8 text-center text-sm font-medium text-amber-700">Hadis Köşesi yükleniyor...</div>}>
              <RahleHadisKosesi
                schoolId={activeSchoolId}
                isStudent={isStudentRole}
                studentId={isStudentRole ? state?.currentUser?.id : undefined}
                studentName={selectedStudent || currentProfile.studentName}
                className={selectedClass || currentProfile.className || 'Hafızlık Havuzu'}
                classes={classes}
                selectedClass={selectedClass}
                selectedStudent={selectedStudent}
                onSelectStudent={onSelectStudent}
                showToast={actions?.showToast}
                rahleContentSettings={rahleContentSettings}
              />
            </Suspense>
          )}

          {rahleTab === 'diniquiz' && (
            <RahleDiniQuiz
              schoolId={activeSchoolId}
              isStudent={isStudentRole}
              studentId={isStudentRole ? state?.currentUser?.id : undefined}
              studentName={selectedStudent || currentProfile.studentName}
              className={selectedClass || currentProfile.className || 'Hafızlık Havuzu'}
              classes={classes}
              selectedClass={selectedClass}
              selectedStudent={selectedStudent}
              onSelectStudent={onSelectStudent}
              showToast={actions?.showToast}
              showRankings={studentShowRankings}
              rahleContentSettings={rahleContentSettings}
            />
          )}

          {rahleTab === 'arapca' && (
            <Suspense fallback={<div className="p-8 text-center text-sm font-medium text-amber-700">Arapça modülü yükleniyor...</div>}>
              <RahleArabicPanel
                schoolId={activeSchoolId}
                isStudent={isStudentRole}
                studentId={isStudentRole ? state?.currentUser?.id : undefined}
                studentName={selectedStudent || currentProfile.studentName}
                className={selectedClass || currentProfile.className || 'Hafızlık Havuzu'}
                teacherName={currentUserDisplayName}
                classes={classes}
                selectedClass={selectedClass}
                selectedStudent={selectedStudent}
                onSelectStudent={onSelectStudent}
                showToast={actions?.showToast}
                aiEnabled={state?.aiEnabled !== false}
                rahleContentSettings={rahleContentSettings}
              />
            </Suspense>
          )}

          {!isStudentRole && rahleTab === 'hafiztakip' && (
            <RahleHafizTakipPanel
              schoolId={activeSchoolId}
              teacherName={currentUserDisplayName}
              classes={classes}
              showToast={actions?.showToast}
              rahleContentSettings={rahleContentSettings}
            />
          )}

          {!isStudentRole && rahleTab === 'ligler' && (
            <RahleMonthlyLeaguesPanel
              profiles={profiles}
              classes={classes}
              rahleClasses={state?.rahleClasses || {}}
              selectedClass={selectedClass}
              leagueThresholds={effectiveLeagueThresholds}
              onSelectClass={onSelectClass}
              onSelectStudent={onSelectStudent}
              onOpenDashboard={() => setRahleTab('dashboard')}
            />
          )}

          {!isStudentRole && rahleTab === 'rahle_admin' && (
            <RahleCourseManagerPanel
              courseConfig={effectiveCourseConfig}
              onSaveCourseConfig={handleSaveCourseConfig}
              students={courseAnalytics.summaryRows}
              classes={classes}
              users={state?.users || []}
              currentUserName={currentUserDisplayName}
              initialSection={managerSection}
              activeStudentCount={courseAnalytics.activeStudentsCount}
              teacherCount={courseAnalytics.totalTeachers}
              activeTeacherCount={courseAnalytics.activeTeachersCount}
              dailyCompletionPct={courseAnalytics.dailyCompletionPct}
              groupStats={courseAnalytics.groupStats}
              onSyncGroupTeacherToProfiles={handleSyncGroupTeacherToProfiles}
              activeSchoolId={activeSchoolId}
              contentSettings={rahleContentSettings}
              onContentSettingsSaved={(saved) => actions?.setRahleContentSettings?.(saved)}
              showToast={actions?.showToast}
            />
          )}

          {rahleTab === 'kuranplatform' && (
            <Suspense fallback={<div className="p-8 text-center text-sm font-medium text-amber-700">Kur'an Platformu yükleniyor...</div>}>
              <RahleKuranPlatform
                schoolId={activeSchoolId}
                studentId={isStudentRole ? state?.currentUser?.id : undefined}
                profile={currentProfile}
                theme={isStudentRole ? activeStudentMotivation.tier : null}
              />
            </Suspense>
          )}
        </main>

        {/* RIGHT COLUMN: Live Feed (Announcements + Top Students + Study Progress / Student Motivation) */}
        <RahleRightFeed
          courseConfig={courseConfig}
          isStudent={isStudentRole}
          onOpenManagerAnnouncements={
            !isStudentRole
              ? () => {
                  setManagerSection('identity');
                  setRahleTab('rahle_admin');
                }
              : undefined
          }
          topStudents={courseAnalytics.topStudents}
          recentActivities={courseAnalytics.recentActivities}
          onSelectStudentFromFeed={handleSelectStudentFromFeed}
          onOpenLeagues={() => setRahleTab('ligler')}
          isYuzundenStudent={isYuzundenStudent}
          studentProfile={isStudentRole ? currentProfile : undefined}
          studentMotivation={isStudentRole ? activeStudentMotivation : undefined}
          studentLeague={isStudentRole ? activeStudentLeague : undefined}
          showMonthlyLeagues={studentShowMonthlyLeagues}
          onOpenTab={setRahleTab}
        />
      </div>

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

