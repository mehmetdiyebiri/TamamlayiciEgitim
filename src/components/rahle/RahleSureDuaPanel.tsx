import React, { useEffect, useMemo, useRef, useState } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import {
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Plus,
  Search,
  Sparkles,
  Table2,
  Trash2,
  UserPlus,
  Users,
  X,
  Save,
  BookmarkCheck
} from 'lucide-react';
import { db } from '../../lib/firebase';
import {
  SureDuaBoardData,
  SureDuaCurriculumItem,
  SureDuaStudentRecord
} from '../../types/rahle';
import {
  DUHA_NEBE_SURE_ID_SET,
  createInitialSureDuaStudents,
  findMatchingSureDuaStudent,
  isSameSureDuaStudent,
  getWeekKeyFromDate,
  shiftWeekKey,
  formatWeekRangeLabel,
  calculateSureDuaStudentStats
} from '../../utils/sureDuaData';
import { buildMergedSureDuaCurriculum, RahleContentSettings } from '../../utils/rahleContentSettingsService';
import { ConfirmModal, ModalBackdrop } from '../ui/Modals';
import { PrintButton } from '../ui/ActionExportButton';

interface RahleSureDuaPanelProps {
  activeSchoolId?: string;
  activeStudentName?: string;
  classes?: Record<string, string[]>;
  schoolClasses?: Record<string, string[]>;
  isStudent?: boolean;
  rahleContentSettings?: Partial<RahleContentSettings> | null;
}

type MatrixFilter = 'all' | 'sheet1' | 'duha_nebe' | 'sheet2' | 'standart' | 'istege_bagli';
type DetailStatusFilter = 'all' | 'remaining' | 'completed';

const stripUndefined = (val: unknown): unknown => {
  if (Array.isArray(val)) return val.map(stripUndefined);
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    Object.entries(val as Record<string, unknown>).forEach(([k, v]) => {
      if (v !== undefined) out[k] = stripUndefined(v);
    });
    return out;
  }
  return val;
};

const getTodayIso = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const RahleSureDuaPanel: React.FC<RahleSureDuaPanelProps> = ({
  activeSchoolId = 'default',
  activeStudentName,
  classes = {},
  schoolClasses = {},
  isStudent = false,
  rahleContentSettings
}) => {
  const schoolKey = activeSchoolId || 'default';
  const localCacheKey = `rahle_sure_dua_${schoolKey}`;

  const curriculum = useMemo(
    () => buildMergedSureDuaCurriculum(rahleContentSettings?.sureDua),
    [rahleContentSettings?.sureDua]
  );
  const standardItems = useMemo(
    () => curriculum.filter((i) => i.tier === 'standart'),
    [curriculum]
  );
  const optionalItems = useMemo(
    () => curriculum.filter((i) => i.tier === 'istege_bagli'),
    [curriculum]
  );
  const sheet1Items = useMemo(
    () => curriculum.filter((i) => i.sheetGroup === 1),
    [curriculum]
  );
  const sheet2Items = useMemo(
    () => curriculum.filter((i) => i.sheetGroup === 2),
    [curriculum]
  );
  const duhaNebeItems = useMemo(
    () => curriculum.filter((i) => DUHA_NEBE_SURE_ID_SET.has(i.id)),
    [curriculum]
  );

  const [students, setStudents] = useState<SureDuaStudentRecord[]>(() => {
    try {
      const cached = localStorage.getItem(localCacheKey);
      if (cached) {
        const parsed = JSON.parse(cached) as SureDuaBoardData;
        if (Array.isArray(parsed?.students) && parsed.students.length > 0) {
          return parsed.students;
        }
      }
    } catch {
      // Fallback to initial sheet students
    }
    return createInitialSureDuaStudents();
  });

  const [viewMode, setViewMode] = useState<'matrix' | 'weekly'>(isStudent ? 'weekly' : 'matrix');
  const [selectedWeekKey, setSelectedWeekKey] = useState<string>(() => getWeekKeyFromDate());
  const [matrixFilter, setMatrixFilter] = useState<MatrixFilter>('all');
  const [detailFilter, setDetailFilter] = useState<DetailStatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  // Add student modal state
  const [showAddStudentModal, setShowAddStudentModal] = useState(false);
  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentClass, setNewStudentClass] = useState('');
  const [addStudentTab, setAddStudentTab] = useState<'roster' | 'manual'>('roster');
  const [rosterSearch, setRosterSearch] = useState('');

  // Confirm delete modal
  const [studentToDelete, setStudentToDelete] = useState<SureDuaStudentRecord | null>(null);

  // Weekly note draft (saved explicitly on button click or blur)
  const [noteDraft, setNoteDraft] = useState('');
  const [noteDirty, setNoteDirty] = useState(false);

  const saveTimerRef = useRef<number | null>(null);

  // Subscribe to Firestore board document
  useEffect(() => {
    const docRef = doc(db, 'rahle_sure_dua', schoolKey);
    const unsub = onSnapshot(
      docRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as SureDuaBoardData;
          if (Array.isArray(data?.students)) {
            setStudents(data.students);
            try {
              localStorage.setItem(localCacheKey, JSON.stringify(data));
            } catch {
              // Ignore quota errors
            }
          }
        }
      },
      (err) => {
        console.error('Sure & Dua Firestore dinleme hatası:', err);
      }
    );
    return () => unsub();
  }, [schoolKey, localCacheKey]);

  // Persist updates to Firestore + localStorage
  const persistStudents = async (nextStudents: SureDuaStudentRecord[]) => {
    setStudents(nextStudents);
    const payload: SureDuaBoardData = {
      students: nextStudents,
      updatedAt: new Date().toISOString()
    };
    try {
      localStorage.setItem(localCacheKey, JSON.stringify(payload));
    } catch {
      // Ignore localStorage quota errors
    }

    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }
    setSaveState('saving');
    try {
      await setDoc(doc(db, 'rahle_sure_dua', schoolKey), stripUndefined(payload) as Record<string, unknown>);
      setSaveState('saved');
      saveTimerRef.current = window.setTimeout(() => setSaveState('idle'), 2200);
    } catch (err) {
      console.error('Sure & Dua kaydetme hatası:', err);
      setSaveState('error');
    }
  };

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  // Keep selectedStudentId valid & default to activeStudentName when matched
  useEffect(() => {
    if (students.length === 0) return;
    if (isStudent && activeStudentName) {
      const matched = findMatchingSureDuaStudent(students, activeStudentName);
      setSelectedStudentId(matched?.id || '');
      return;
    }
    if (!selectedStudentId || !students.some((s) => s.id === selectedStudentId)) {
      const matched = findMatchingSureDuaStudent(students, activeStudentName);
      setSelectedStudentId(matched?.id || students[0].id);
    }
  }, [students, activeStudentName, isStudent, selectedStudentId]);

  const activeStudent = useMemo(() => {
    if (isStudent) {
      return findMatchingSureDuaStudent(students, activeStudentName) || null;
    }
    return students.find((s) => s.id === selectedStudentId) || students[0] || null;
  }, [students, selectedStudentId, isStudent, activeStudentName]);

  // Sync weekly note draft when student or week changes
  useEffect(() => {
    const existingNote = activeStudent?.weeklyNotes?.[selectedWeekKey] || '';
    setNoteDraft(existingNote);
    setNoteDirty(false);
  }, [activeStudent?.id, selectedWeekKey, activeStudent?.weeklyNotes]);

  const currentWeekKey = useMemo(() => getWeekKeyFromDate(), []);
  const isCurrentWeek = selectedWeekKey === currentWeekKey;

  // Filtered columns for matrix view
  const visibleColumns = useMemo<SureDuaCurriculumItem[]>(() => {
    switch (matrixFilter) {
      case 'sheet1':
        return sheet1Items;
      case 'duha_nebe':
        return duhaNebeItems;
      case 'sheet2':
        return sheet2Items;
      case 'standart':
        return standardItems;
      case 'istege_bagli':
        return optionalItems;
      default:
        return curriculum;
    }
  }, [matrixFilter, sheet1Items, duhaNebeItems, sheet2Items, standardItems, optionalItems, curriculum]);

  // Filtered students for matrix view
  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    const sorted = [...students].sort((a, b) => (a.orderNo || 0) - (b.orderNo || 0));
    if (!q) return sorted;
    return sorted.filter(
      (s) =>
        s.studentName.toLocaleLowerCase('tr-TR').includes(q) ||
        (s.className || '').toLocaleLowerCase('tr-TR').includes(q)
    );
  }, [students, searchQuery]);

  // Global KPI stats
  const boardSummary = useMemo(() => {
    const totalStudents = students.length;
    if (totalStudents === 0) {
      return {
        totalStudents: 0,
        avgStandardPct: 0,
        avgStandardCount: 0,
        weekCompletedTotal: 0,
        optionalCompletedTotal: 0,
        optionalAssignedTotal: 0
      };
    }
    let standardSum = 0;
    let weekCompletedTotal = 0;
    let optionalCompletedTotal = 0;
    let optionalAssignedTotal = 0;

    students.forEach((stu) => {
      const st = calculateSureDuaStudentStats(stu, selectedWeekKey, curriculum);
      standardSum += st.standardCompleted;
      weekCompletedTotal += st.weekCompletedCount;
      optionalCompletedTotal += st.optionalCompleted;
      optionalAssignedTotal += st.optionalAssigned;
    });

    const avgStandardCount = Math.round((standardSum / totalStudents) * 10) / 10;
    const avgStandardPct =
      standardItems.length > 0
        ? Math.round((standardSum / (totalStudents * standardItems.length)) * 100)
        : 0;

    return {
      totalStudents,
      avgStandardPct,
      avgStandardCount,
      weekCompletedTotal,
      optionalCompletedTotal,
      optionalAssignedTotal
    };
  }, [students, selectedWeekKey, curriculum, standardItems.length]);

  // Build available roster students (from schoolClasses + Rahle classes) not yet on the board
  const availableRosterStudents = useMemo(() => {
    const merged: Record<string, string[]> = { ...schoolClasses, ...classes };
    const seen = new Set<string>();
    const list: { name: string; className: string }[] = [];

    Object.entries(merged).forEach(([cls, stus]) => {
      (stus || []).forEach((name) => {
        const clean = String(name || '').trim();
        if (!clean) return;
        const alreadyOnBoard = students.some((existing) => isSameSureDuaStudent(existing.studentName, clean));
        const dedupKey = clean.toLocaleLowerCase('tr-TR');
        if (!alreadyOnBoard && !seen.has(dedupKey)) {
          seen.add(dedupKey);
          list.push({ name: clean, className: cls });
        }
      });
    });

    const q = rosterSearch.trim().toLocaleLowerCase('tr-TR');
    if (!q) return list;
    return list.filter(
      (item) =>
        item.name.toLocaleLowerCase('tr-TR').includes(q) ||
        item.className.toLocaleLowerCase('tr-TR').includes(q)
    );
  }, [schoolClasses, classes, students, rosterSearch]);

  // Actions
  const handleToggleItem = (studentId: string, item: SureDuaCurriculumItem) => {
    if (isStudent) return;
    const today = getTodayIso();
    const next = students.map((stu) => {
      if (stu.id !== studentId) return stu;
      const prevItems = { ...(stu.items || {}) };
      const existing = prevItems[item.id];
      const nextAssigned = new Set(stu.assignedOptionalIds || []);

      if (existing?.completed) {
        delete prevItems[item.id];
      } else {
        prevItems[item.id] = {
          completed: true,
          weekKey: selectedWeekKey,
          completedDate: today
        };
        if (item.tier === 'istege_bagli') {
          nextAssigned.add(item.id);
        }
      }

      return {
        ...stu,
        items: prevItems,
        assignedOptionalIds: Array.from(nextAssigned),
        updatedAt: new Date().toISOString()
      };
    });
    void persistStudents(next);
  };

  const handleToggleOptionalAssignment = (studentId: string, itemId: string) => {
    if (isStudent) return;
    const next = students.map((stu) => {
      if (stu.id !== studentId) return stu;
      const set = new Set(stu.assignedOptionalIds || []);
      const prevItems = { ...(stu.items || {}) };

      if (set.has(itemId)) {
        set.delete(itemId);
        // If unassigning an optional surah that wasn't memorized, just remove from assigned;
        // if it was memorized, keep memorized status safe unless teacher unchecks it explicitly
      } else {
        set.add(itemId);
      }

      return {
        ...stu,
        items: prevItems,
        assignedOptionalIds: Array.from(set),
        updatedAt: new Date().toISOString()
      };
    });
    void persistStudents(next);
  };

  const handleAssignAllOptional = (studentId: string, assign: boolean) => {
    if (isStudent) return;
    const next = students.map((stu) => {
      if (stu.id !== studentId) return stu;
      const assignedIds = assign
        ? optionalItems.map((i) => i.id)
        : optionalItems.filter((i) => stu.items?.[i.id]?.completed).map((i) => i.id);
      return {
        ...stu,
        assignedOptionalIds: assignedIds,
        updatedAt: new Date().toISOString()
      };
    });
    void persistStudents(next);
  };

  const handleSaveWeeklyNote = () => {
    if (isStudent || !activeStudent) return;
    const trimmed = noteDraft.trim();
    const next = students.map((stu) => {
      if (stu.id !== activeStudent.id) return stu;
      const nextNotes = { ...(stu.weeklyNotes || {}) };
      if (trimmed) {
        nextNotes[selectedWeekKey] = trimmed;
      } else {
        delete nextNotes[selectedWeekKey];
      }
      return {
        ...stu,
        weeklyNotes: nextNotes,
        updatedAt: new Date().toISOString()
      };
    });
    setNoteDirty(false);
    void persistStudents(next);
  };

  const handleAddStudent = (name: string, className?: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const maxOrder = students.reduce((max, s) => Math.max(max, s.orderNo || 0), 0);
    const newRecord: SureDuaStudentRecord = {
      id: `sd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      orderNo: maxOrder + 1,
      studentName: trimmed,
      className: className?.trim() || undefined,
      items: {},
      assignedOptionalIds: [],
      weeklyNotes: {},
      updatedAt: new Date().toISOString()
    };
    const next = [...students, newRecord];
    void persistStudents(next);
    setSelectedStudentId(newRecord.id);
    setNewStudentName('');
    setNewStudentClass('');
    setShowAddStudentModal(false);
  };

  const handleDeleteStudent = () => {
    if (!studentToDelete) return;
    const next = students
      .filter((s) => s.id !== studentToDelete.id)
      .map((s, idx) => ({ ...s, orderNo: idx + 1 }));
    void persistStudents(next);
    setStudentToDelete(null);
  };

  // Build weekly history for active student
  const activeStudentHistory = useMemo(() => {
    if (!activeStudent) return { weeks: [], importedCount: 0 };
    const byWeek = new Map<string, { weekKey: string; items: SureDuaCurriculumItem[]; note?: string }>();
    let importedCount = 0;

    curriculum.forEach((item) => {
      const rec = activeStudent.items?.[item.id];
      if (!rec?.completed) return;
      if (rec.weekKey) {
        if (!byWeek.has(rec.weekKey)) {
          byWeek.set(rec.weekKey, {
            weekKey: rec.weekKey,
            items: [],
            note: activeStudent.weeklyNotes?.[rec.weekKey]
          });
        }
        byWeek.get(rec.weekKey)!.items.push(item);
      } else {
        importedCount++;
      }
    });

    // Include weeks that only have teacher notes
    Object.entries(activeStudent.weeklyNotes || {}).forEach(([wk, note]) => {
      if (!note?.trim()) return;
      if (!byWeek.has(wk)) {
        byWeek.set(wk, { weekKey: wk, items: [], note });
      } else {
        byWeek.get(wk)!.note = note;
      }
    });

    const weeks = Array.from(byWeek.values()).sort((a, b) => b.weekKey.localeCompare(a.weekKey));
    return { weeks, importedCount };
  }, [activeStudent, curriculum]);

  const activeStats = useMemo(() => {
    if (!activeStudent) return null;
    return calculateSureDuaStudentStats(activeStudent, selectedWeekKey, curriculum);
  }, [activeStudent, selectedWeekKey, curriculum]);

  const sheet2StandardItems = useMemo(
    () => sheet2Items.filter((i) => i.tier === 'standart'),
    [sheet2Items]
  );

  const filterItemList = (list: SureDuaCurriculumItem[], student: SureDuaStudentRecord | null) => {
    if (!student || detailFilter === 'all') return list;
    return list.filter((item) => {
      const done = Boolean(student.items?.[item.id]?.completed);
      return detailFilter === 'completed' ? done : !done;
    });
  };

  const firstOptionalIndex = useMemo(
    () => visibleColumns.findIndex((c) => c.tier === 'istege_bagli'),
    [visibleColumns]
  );

  // Student read-only empty fallback if student isn't in the list yet
  if (isStudent && !activeStudent) {
    return (
      <div className="bg-white rounded-3xl p-8 border border-gray-200 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mx-auto">
          <BookOpen size={22} />
        </div>
        <h3 className="text-base font-bold text-gray-900">Sure & Dua Ezber Kaydı Henüz Oluşturulmamış</h3>
        <p className="text-xs text-gray-500 max-w-md mx-auto">
          Öğretmeniniz Sure & Dua Ezber çizelgesine kaydınızı eklediğinde standart ve isteğe bağlı sure ilerlemenizi buradan takip edebilirsiniz.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Compact KPI Summary (4 Cards) */}
      {!isStudent && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-white rounded-2xl p-4 border border-gray-200">
            <div className="flex items-center justify-between text-xs font-semibold text-gray-500">
              <span>Çizelgedeki Öğrenci</span>
              <Users size={15} className="text-amber-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-black text-gray-900 tabular-nums">{boardSummary.totalStudents}</span>
              <span className="text-xs font-medium text-gray-500">aktif öğrenci</span>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-gray-200">
            <div className="flex items-center justify-between text-xs font-semibold text-gray-500">
              <span>Standart Müfredat Ort.</span>
              <CheckCircle2 size={15} className="text-emerald-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-black text-gray-900 tabular-nums">%{boardSummary.avgStandardPct}</span>
              <span className="text-xs font-medium text-gray-500 tabular-nums">
                {boardSummary.avgStandardCount} / {standardItems.length}
              </span>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-gray-200">
            <div className="flex items-center justify-between text-xs font-semibold text-gray-500">
              <span>Seçili Hafta Ezberi</span>
              <Calendar size={15} className="text-amber-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-black text-gray-900 tabular-nums">{boardSummary.weekCompletedTotal}</span>
              <span className="text-xs font-medium text-gray-500 truncate">{formatWeekRangeLabel(selectedWeekKey)}</span>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-gray-200">
            <div className="flex items-center justify-between text-xs font-semibold text-gray-500">
              <span>İsteğe Bağlı Ezberler</span>
              <Sparkles size={15} className="text-indigo-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-black text-gray-900 tabular-nums">{boardSummary.optionalCompletedTotal}</span>
              <span className="text-xs font-medium text-gray-500 tabular-nums">
                / {boardSummary.optionalAssignedTotal} atanan
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Control Bar: View Switcher + Week Navigator + Actions */}
      <div className="bg-white rounded-2xl p-4 border border-gray-200 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {!isStudent && (
            <div className="inline-flex items-center p-1 bg-gray-100 rounded-xl">
              <button
                type="button"
                onClick={() => setViewMode('matrix')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                  viewMode === 'matrix'
                    ? 'bg-white text-gray-900 shadow-2xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <Table2 size={14} className={viewMode === 'matrix' ? 'text-amber-600' : ''} />
                <span>Sınıf Çizelgesi</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('weekly')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                  viewMode === 'weekly'
                    ? 'bg-white text-gray-900 shadow-2xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <ClipboardList size={14} className={viewMode === 'weekly' ? 'text-amber-600' : ''} />
                <span>Haftalık Ezber Girişi</span>
              </button>
            </div>
          )}

          {/* Active Week Picker */}
          <div className="inline-flex items-center gap-1 bg-amber-50/70 border border-amber-200/80 rounded-xl px-1.5 py-1">
            <button
              type="button"
              onClick={() => setSelectedWeekKey((w) => shiftWeekKey(w, -1))}
              className="p-1 rounded-lg text-amber-800 hover:bg-amber-100 transition-colors cursor-pointer"
              title="Önceki Hafta"
            >
              <ChevronLeft size={15} />
            </button>
            <div className="px-2 text-xs font-bold text-amber-950 tabular-nums whitespace-nowrap flex items-center gap-1.5">
              <Calendar size={13} className="text-amber-700" />
              <span>{formatWeekRangeLabel(selectedWeekKey)}</span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedWeekKey((w) => shiftWeekKey(w, 1))}
              className="p-1 rounded-lg text-amber-800 hover:bg-amber-100 transition-colors cursor-pointer"
              title="Sonraki Hafta"
            >
              <ChevronRight size={15} />
            </button>
            {!isCurrentWeek && (
              <button
                type="button"
                onClick={() => setSelectedWeekKey(currentWeekKey)}
                className="ml-1 px-2 py-0.5 rounded-md bg-white text-amber-800 border border-amber-200 text-[11px] font-bold hover:bg-amber-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                Bu Hafta
              </button>
            )}
          </div>

          {/* Save Status Indicator */}
          {saveState !== 'idle' && (
            <span
              className={`text-xs font-semibold px-2.5 py-1 rounded-lg ${
                saveState === 'saving'
                  ? 'bg-gray-100 text-gray-600'
                  : saveState === 'saved'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-rose-50 text-rose-700'
              }`}
            >
              {saveState === 'saving'
                ? 'Kaydediliyor...'
                : saveState === 'saved'
                ? 'Kaydedildi'
                : 'Kayıt hatası'}
            </span>
          )}
        </div>

        {/* Right Actions */}
        {!isStudent && (
          <div className="flex flex-wrap items-center gap-2">
            {viewMode === 'matrix' && (
              <div className="relative flex-1 sm:flex-none sm:w-52">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Öğrenci ara..."
                  className="w-full pl-8 pr-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-400"
                />
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowAddStudentModal(true)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <UserPlus size={14} />
              <span>Öğrenci Ekle</span>
            </button>

            <PrintButton
              onClick={() => window.print()}
              label="Yazdır"
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
            />
          </div>
        )}
      </div>

      {/* ================================================================= */}
      {/* VIEW 1: SINIF ÇİZELGESİ (MATRİS TABLO) */}
      {/* ================================================================= */}
      {viewMode === 'matrix' && !isStudent && (
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
          {/* Matrix Header & Curriculum Filter Bar */}
          <div className="p-4 border-b border-gray-200 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 bg-gray-50/60">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-gray-900">
                <span>Sure &amp; Dua Ezber Takip Çizelgesi</span>
                <span className="text-gray-300">·</span>
                <span className="text-amber-800 font-semibold">Standart: Sübhaneke → Fetih 1 ({standardItems.length})</span>
                <span className="text-gray-300">·</span>
                <span className="text-indigo-700 font-semibold">İsteğe Bağlı: Fetih 2 → Bakara 1-5 ({optionalItems.length})</span>
              </div>
              <p className="text-[11px] text-gray-500">
                Hücreye tıklayarak seçili hafta ({formatWeekRangeLabel(selectedWeekKey)}) için ezber (+) işaretleyin; öğrenci adına tıklayarak haftalık detay ve isteğe bağlı sure ataması yapın.
              </p>
            </div>

            {/* Segmented Filter */}
            <div className="flex flex-wrap items-center gap-1 bg-white p-1 rounded-xl border border-gray-200">
              {(
                [
                  { id: 'all', label: `Tümü (${curriculum.length})` },
                  { id: 'duha_nebe', label: `Duha–Nebe (${duhaNebeItems.length})` },
                  { id: 'sheet1', label: `Dualar & Kısa (${sheet1Items.length})` },
                  { id: 'sheet2', label: `Yasin–Bakara (${sheet2Items.length})` },
                  { id: 'standart', label: `Standart (${standardItems.length})` },
                  { id: 'istege_bagli', label: `İsteğe Bağlı (${optionalItems.length})` }
                ] as { id: MatrixFilter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMatrixFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    matrixFilter === tab.id
                      ? tab.id === 'istege_bagli'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-amber-600 text-white'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Legend */}
          <div className="px-4 py-2 border-b border-gray-100 flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] text-gray-600 bg-white">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-4 rounded bg-emerald-100 text-emerald-700 font-black inline-flex items-center justify-center text-xs">+</span>
              <span>Ezberlendi</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-4 rounded bg-emerald-600 text-white font-black inline-flex items-center justify-center text-xs">+</span>
              <span>Bu hafta işaretlendi</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-4 rounded bg-indigo-50 border border-indigo-300 text-indigo-700 font-black inline-flex items-center justify-center text-xs">•</span>
              <span>İsteğe bağlı atandı (bekliyor)</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-amber-100 border border-amber-300 inline-block" />
              <span>Standart sütun</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-indigo-100 border border-indigo-300 inline-block" />
              <span>İsteğe bağlı sütun</span>
            </span>
          </div>

          {/* Scrollable Spreadsheet Matrix */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="sticky left-0 z-20 bg-gray-50 border-r border-gray-200 px-2 py-2 text-center font-bold text-gray-500 w-10 min-w-[40px]">
                    No
                  </th>
                  <th className="sticky left-[40px] z-20 bg-gray-50 border-r border-gray-200 px-3 py-2 text-left font-bold text-gray-700 min-w-[185px]">
                    Adı Soyadı
                  </th>
                  <th className="bg-gray-50 border-r border-gray-200 px-2.5 py-2 text-center font-bold text-gray-600 min-w-[82px]">
                    Standart
                  </th>
                  <th className="bg-indigo-50/60 border-r border-gray-200 px-2 py-2 text-center font-bold text-indigo-800 min-w-[66px]">
                    Seçmeli
                  </th>
                  {visibleColumns.map((col, idx) => {
                    const isOptional = col.tier === 'istege_bagli';
                    const isBoundary = idx === firstOptionalIndex && firstOptionalIndex > 0;
                    return (
                      <th
                        key={col.id}
                        title={`${col.label} (${isOptional ? 'İsteğe Bağlı' : 'Standart'})`}
                        className={`p-1 align-bottom border-r border-gray-200 min-w-[30px] w-[30px] ${
                          isBoundary ? 'border-l-2 border-l-indigo-400' : ''
                        } ${
                          isOptional
                            ? 'bg-indigo-50/80 text-indigo-900'
                            : col.sheetGroup === 2
                            ? 'bg-amber-50/70 text-amber-950'
                            : 'bg-gray-50 text-gray-800'
                        }`}
                      >
                        <div className="h-28 flex items-end justify-center pb-1">
                          <span className="[writing-mode:vertical-rl] rotate-180 text-[11px] font-bold tracking-tight whitespace-nowrap leading-none">
                            {col.shortLabel}
                          </span>
                        </div>
                      </th>
                    );
                  })}
                  <th className="bg-gray-50 px-2 py-2 text-center font-bold text-gray-500 w-10 print:hidden">
                    İşlem
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td
                      colSpan={visibleColumns.length + 5}
                      className="py-10 text-center text-gray-500 text-xs"
                    >
                      Aramanıza uygun öğrenci bulunamadı.
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((stu, rowIdx) => {
                    const st = calculateSureDuaStudentStats(stu, selectedWeekKey, curriculum);
                    const assignedSet = new Set(stu.assignedOptionalIds || []);
                    const isHighlighted = activeStudentName && isSameSureDuaStudent(stu.studentName, activeStudentName);

                    return (
                      <tr
                        key={stu.id}
                        className={`group transition-colors ${
                          isHighlighted ? 'bg-amber-50/40' : 'hover:bg-gray-50/80'
                        }`}
                      >
                        <td className="sticky left-0 z-10 bg-white group-hover:bg-gray-50 border-r border-gray-200 px-2 py-2 text-center font-semibold text-gray-500 tabular-nums">
                          {stu.orderNo || rowIdx + 1}
                        </td>
                        <td className="sticky left-[40px] z-10 bg-white group-hover:bg-gray-50 border-r border-gray-200 px-3 py-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedStudentId(stu.id);
                              setViewMode('weekly');
                            }}
                            className="text-left group/name cursor-pointer w-full"
                            title="Haftalık Ezber Girişini Aç"
                          >
                            <div className="font-bold text-gray-900 group-hover/name:text-amber-700 transition-colors truncate max-w-[175px]">
                              {stu.studentName}
                            </div>
                            <div className="text-[10px] text-gray-400 flex items-center gap-1.5">
                              {stu.className && <span>{stu.className}</span>}
                              {st.weekCompletedCount > 0 && (
                                <span className="text-emerald-700 font-semibold">
                                  Bu hafta +{st.weekCompletedCount}
                                </span>
                              )}
                            </div>
                          </button>
                        </td>
                        <td className="border-r border-gray-200 px-2 py-1.5 text-center tabular-nums">
                          <div className="font-bold text-gray-900 text-[11px]">
                            {st.standardCompleted}/{st.standardTotal}
                          </div>
                          <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden mt-1">
                            <div
                              className="h-full bg-amber-500 rounded-full"
                              style={{ width: `${st.standardPct}%` }}
                            />
                          </div>
                        </td>
                        <td className="border-r border-gray-200 px-2 py-1.5 text-center tabular-nums bg-indigo-50/20">
                          <span className="text-[11px] font-bold text-indigo-800">
                            {st.optionalCompleted}/{st.optionalAssigned}
                          </span>
                        </td>

                        {visibleColumns.map((col, idx) => {
                          const rec = stu.items?.[col.id];
                          const isDone = Boolean(rec?.completed);
                          const isDoneThisWeek = isDone && rec?.weekKey === selectedWeekKey;
                          const isOptional = col.tier === 'istege_bagli';
                          const isAssignedPending = isOptional && !isDone && assignedSet.has(col.id);
                          const isBoundary = idx === firstOptionalIndex && firstOptionalIndex > 0;

                          const tooltipText = isDone
                            ? `${stu.studentName} · ${col.label}: Ezberlendi${
                                rec?.weekKey ? ` (${formatWeekRangeLabel(rec.weekKey)})` : ' (Çizelge)'
                              }`
                            : isAssignedPending
                            ? `${stu.studentName} · ${col.label}: İsteğe bağlı atandı (bekliyor)`
                            : `${stu.studentName} · ${col.label}: İşaretlemek için tıklayın`;

                          return (
                            <td
                              key={col.id}
                              className={`p-0 border-r border-gray-200 text-center ${
                                isBoundary ? 'border-l-2 border-l-indigo-400' : ''
                              } ${isOptional ? 'bg-indigo-50/15' : ''}`}
                            >
                              <button
                                type="button"
                                onClick={() => handleToggleItem(stu.id, col)}
                                title={tooltipText}
                                className={`w-full h-9 flex items-center justify-center font-black text-sm transition-colors cursor-pointer ${
                                  isDoneThisWeek
                                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                    : isDone
                                    ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                    : isAssignedPending
                                    ? 'bg-indigo-50/80 text-indigo-600 hover:bg-indigo-100'
                                    : 'text-transparent hover:bg-amber-50 hover:text-amber-500'
                                }`}
                              >
                                {isDone ? '+' : isAssignedPending ? '•' : '+'}
                              </button>
                            </td>
                          );
                        })}

                        <td className="px-2 py-1.5 text-center print:hidden">
                          <button
                            type="button"
                            onClick={() => setStudentToDelete(stu)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Öğrenciyi çizelgeden kaldır"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* VIEW 2: HAFTALIK EZBER GİRİŞİ (ÖĞRENCİ DETAY + İSTEĞE BAĞLI ATAMA) */}
      {/* ================================================================= */}
      {(viewMode === 'weekly' || isStudent) && activeStudent && activeStats && (
        <div className="space-y-5">
          {/* Student Selector & Progress Summary Header */}
          <div className="bg-white rounded-2xl p-5 border border-gray-200 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
              {!isStudent ? (
                <div className="flex flex-col gap-1 min-w-[240px]">
                  <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                    Öğrenci Seçimi
                  </label>
                  <select
                    value={activeStudent.id}
                    onChange={(e) => setSelectedStudentId(e.target.value)}
                    className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 cursor-pointer"
                  >
                    {[...students]
                      .sort((a, b) => (a.orderNo || 0) - (b.orderNo || 0))
                      .map((s) => {
                        const st = calculateSureDuaStudentStats(s, selectedWeekKey, curriculum);
                        return (
                          <option key={s.id} value={s.id}>
                            {s.orderNo}. {s.studentName} ({st.standardCompleted}/{st.standardTotal})
                          </option>
                        );
                      })}
                  </select>
                </div>
              ) : (
                <div>
                  <h3 className="text-lg font-black text-gray-900">{activeStudent.studentName}</h3>
                  <p className="text-xs text-gray-500">Sure & Dua Ezber İlerleme Durumu</p>
                </div>
              )}

              {/* Status Filter */}
              <div className="flex items-center gap-1 p-1 bg-gray-100 rounded-xl lg:ml-2 self-end">
                {(
                  [
                    { id: 'all', label: 'Tümü' },
                    { id: 'remaining', label: 'Kalanlar' },
                    { id: 'completed', label: 'Ezberlenenler' }
                  ] as { id: DetailStatusFilter; label: string }[]
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setDetailFilter(f.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      detailFilter === f.id
                        ? 'bg-white text-gray-900 shadow-2xs'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Compact Progress Stats */}
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <div className="px-3.5 py-2 rounded-xl bg-amber-50/70 border border-amber-200/80">
                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                  Standart (Fetih 1 Dahil)
                </div>
                <div className="mt-0.5 flex items-baseline gap-1.5 tabular-nums">
                  <span className="text-base font-black text-gray-900">
                    {activeStats.standardCompleted}/{activeStats.standardTotal}
                  </span>
                  <span className="text-xs font-bold text-amber-700">%{activeStats.standardPct}</span>
                </div>
              </div>

              <div className="px-3.5 py-2 rounded-xl bg-indigo-50/70 border border-indigo-200/80">
                <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-800">
                  İsteğe Bağlı Sureler
                </div>
                <div className="mt-0.5 flex items-baseline gap-1.5 tabular-nums">
                  <span className="text-base font-black text-gray-900">
                    {activeStats.optionalCompleted}/{activeStats.optionalAssigned}
                  </span>
                  <span className="text-[11px] font-medium text-indigo-700">atanan</span>
                </div>
              </div>

              <div className="px-3.5 py-2 rounded-xl bg-emerald-50/70 border border-emerald-200/80">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                  Bu Hafta
                </div>
                <div className="mt-0.5 flex items-baseline gap-1.5 tabular-nums">
                  <span className="text-base font-black text-emerald-800">
                    +{activeStats.weekCompletedCount}
                  </span>
                  <span className="text-[11px] font-medium text-emerald-700">ezber</span>
                </div>
              </div>
            </div>
          </div>

          {/* SECTION 1: STANDART — NAMAZ DUALARI & KISA SURELER (34) */}
          <div className="bg-white rounded-2xl p-5 border border-gray-200 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-100">
              <div>
                <h3 className="text-sm font-black text-gray-900">
                  1. Standart — Namaz Duaları & Kısa Sureler
                </h3>
                <p className="text-xs text-gray-500">
                  Sübhaneke’den Ezan Duası’na kadar temel ezber çizelgesi ({activeStats.sheet1Completed}/{activeStats.sheet1Total})
                </p>
              </div>
              <span className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg tabular-nums">
                %{Math.round((activeStats.sheet1Completed / activeStats.sheet1Total) * 100)} Tamamlandı
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
              {filterItemList(sheet1Items, activeStudent).map((item) => {
                const rec = activeStudent.items?.[item.id];
                const isDone = Boolean(rec?.completed);
                const isThisWeek = isDone && rec?.weekKey === selectedWeekKey;

                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={isStudent}
                    onClick={() => handleToggleItem(activeStudent.id, item)}
                    className={`p-2.5 rounded-xl border text-left transition-all flex items-center justify-between gap-2 ${
                      isStudent ? 'cursor-default' : 'cursor-pointer'
                    } ${
                      isThisWeek
                        ? 'bg-emerald-600 border-emerald-600 text-white shadow-2xs'
                        : isDone
                        ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950 hover:bg-emerald-100/70'
                        : 'bg-white border-gray-200 text-gray-700 hover:border-amber-300 hover:bg-amber-50/40'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{item.label}</div>
                      <div
                        className={`text-[10px] truncate ${
                          isThisWeek
                            ? 'text-emerald-100'
                            : isDone
                            ? 'text-emerald-700'
                            : 'text-gray-400'
                        }`}
                      >
                        {isThisWeek
                          ? 'Bu hafta +'
                          : isDone
                          ? rec?.weekKey
                            ? formatWeekRangeLabel(rec.weekKey)
                            : 'Ezberlendi'
                          : 'Bekliyor'}
                      </div>
                    </div>
                    <span
                      className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${
                        isThisWeek
                          ? 'bg-white/20 text-white'
                          : isDone
                          ? 'bg-emerald-600 text-white'
                          : 'bg-gray-100 text-gray-400'
                      }`}
                    >
                      {isDone ? <Check size={12} strokeWidth={3} /> : <Plus size={12} />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* SECTION 2: STANDART — UZUN SURELER (YASİN 1 → FETİH 1 DAHİL) */}
          <div className="bg-white rounded-2xl p-5 border border-gray-200 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-100">
              <div>
                <h3 className="text-sm font-black text-gray-900">
                  2. Standart — Uzun Sureler (Yasin, Mülk, Nebe, Fetih 1)
                </h3>
                <p className="text-xs text-gray-500">
                  Fetih 1 dahil standart müfredat kapsamındaki uzun sure sayfaları ({activeStats.sheet2StandardCompleted}/{activeStats.sheet2StandardTotal})
                </p>
              </div>
              <span className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg tabular-nums">
                {activeStats.sheet2StandardCompleted} / {activeStats.sheet2StandardTotal} Sayfa
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
              {filterItemList(sheet2StandardItems, activeStudent).map((item) => {
                const rec = activeStudent.items?.[item.id];
                const isDone = Boolean(rec?.completed);
                const isThisWeek = isDone && rec?.weekKey === selectedWeekKey;

                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={isStudent}
                    onClick={() => handleToggleItem(activeStudent.id, item)}
                    className={`p-2.5 rounded-xl border text-left transition-all flex items-center justify-between gap-2 ${
                      isStudent ? 'cursor-default' : 'cursor-pointer'
                    } ${
                      isThisWeek
                        ? 'bg-emerald-600 border-emerald-600 text-white shadow-2xs'
                        : isDone
                        ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950 hover:bg-emerald-100/70'
                        : 'bg-white border-gray-200 text-gray-700 hover:border-amber-300 hover:bg-amber-50/40'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{item.label}</div>
                      <div
                        className={`text-[10px] truncate ${
                          isThisWeek
                            ? 'text-emerald-100'
                            : isDone
                            ? 'text-emerald-700'
                            : 'text-gray-400'
                        }`}
                      >
                        {isThisWeek
                          ? 'Bu hafta +'
                          : isDone
                          ? rec?.weekKey
                            ? formatWeekRangeLabel(rec.weekKey)
                            : 'Ezberlendi'
                          : 'Bekliyor'}
                      </div>
                    </div>
                    <span
                      className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${
                        isThisWeek
                          ? 'bg-white/20 text-white'
                          : isDone
                          ? 'bg-emerald-600 text-white'
                          : 'bg-gray-100 text-gray-400'
                      }`}
                    >
                      {isDone ? <Check size={12} strokeWidth={3} /> : <Plus size={12} />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* SECTION 3: İSTEĞE BAĞLI (SEÇMELİ) SURELER — FETİH 2 → BAKARA 1-5 */}
          <div className="bg-white rounded-2xl p-5 border border-indigo-200/80 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-indigo-100">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-black text-gray-900">
                    3. İsteğe Bağlı (Seçmeli) Sureler — Fetih 2’den Bakara 1-5’e
                  </h3>
                </div>
                <p className="text-xs text-gray-500">
                  Öğretmenin haftalık ezber durumuna göre seçip öğrenciye atadığı ek sureler ({activeStats.optionalCompleted} ezberlendi · {activeStats.optionalAssigned} atandı)
                </p>
              </div>

              {!isStudent && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleAssignAllOptional(activeStudent.id, true)}
                    className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Tümünü Ata
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAssignAllOptional(activeStudent.id, false)}
                    className="px-2.5 py-1.5 rounded-lg bg-gray-50 hover:bg-gray-100 text-gray-600 border border-gray-200 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Bekleyenleri Kaldır
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
              {filterItemList(optionalItems, activeStudent).map((item) => {
                const rec = activeStudent.items?.[item.id];
                const isDone = Boolean(rec?.completed);
                const isThisWeek = isDone && rec?.weekKey === selectedWeekKey;
                const isAssigned = isDone || (activeStudent.assignedOptionalIds || []).includes(item.id);

                if (isStudent && !isAssigned) {
                  return null;
                }

                return (
                  <div
                    key={item.id}
                    className={`p-3 rounded-xl border transition-all flex flex-col justify-between gap-2.5 ${
                      isThisWeek
                        ? 'bg-emerald-50 border-emerald-400'
                        : isDone
                        ? 'bg-emerald-50/50 border-emerald-200'
                        : isAssigned
                        ? 'bg-indigo-50/50 border-indigo-200'
                        : 'bg-white border-gray-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-gray-900">{item.label}</div>
                        <div className="text-[10px] text-gray-500">
                          {isThisWeek
                            ? 'Bu hafta ezberlendi'
                            : isDone
                            ? rec?.weekKey
                              ? formatWeekRangeLabel(rec.weekKey)
                              : 'Ezberlendi'
                            : isAssigned
                            ? 'Öğrenciye atandı'
                            : 'Atanmadı'}
                        </div>
                      </div>
                      <BookmarkCheck
                        size={15}
                        className={
                          isDone
                            ? 'text-emerald-600'
                            : isAssigned
                            ? 'text-indigo-600'
                            : 'text-gray-300'
                        }
                      />
                    </div>

                    {!isStudent && (
                      <div className="flex items-center gap-1.5 pt-1 border-t border-gray-100">
                        <button
                          type="button"
                          onClick={() => handleToggleOptionalAssignment(activeStudent.id, item.id)}
                          disabled={isDone}
                          className={`flex-1 px-2 py-1 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap ${
                            isDone
                              ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                              : isAssigned
                              ? 'bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer'
                              : 'bg-gray-100 text-gray-700 hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer'
                          }`}
                        >
                          {isAssigned ? 'Atandı' : 'Öğrenciye Ata'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleItem(activeStudent.id, item)}
                          className={`flex-1 px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                            isDone
                              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                              : 'bg-white border border-gray-200 text-gray-700 hover:border-emerald-400 hover:text-emerald-700'
                          }`}
                        >
                          {isDone ? 'Ezberlendi +' : 'Ezber İşaretle'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {isStudent && activeStats.optionalAssigned === 0 && (
              <p className="text-xs text-gray-500 text-center py-3">
                Henüz öğretmenin tarafından atanmış isteğe bağlı sure bulunmuyor.
              </p>
            )}
          </div>

          {/* SECTION 4: WEEKLY TEACHER NOTE + WEEKLY HISTORY */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {!isStudent && (
              <div className="lg:col-span-5 bg-white rounded-2xl p-5 border border-gray-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-black text-gray-900">Haftalık Öğretmen Notu</h4>
                    <p className="text-[11px] text-gray-500">
                      {formatWeekRangeLabel(selectedWeekKey)} haftası için değerlendirme
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveWeeklyNote}
                    disabled={!noteDirty}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:bg-gray-200 disabled:text-gray-400 text-white text-xs font-bold transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    <Save size={13} />
                    <span>Notu Kaydet</span>
                  </button>
                </div>
                <textarea
                  rows={4}
                  value={noteDraft}
                  onChange={(e) => {
                    setNoteDraft(e.target.value);
                    setNoteDirty(true);
                  }}
                  placeholder="Bu haftaki ezber performansı, telaffuz veya sonraki hafta hedefini yazabilirsiniz..."
                  className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-400 resize-none"
                />
              </div>
            )}

            <div className={`${isStudent ? 'lg:col-span-12' : 'lg:col-span-7'} bg-white rounded-2xl p-5 border border-gray-200 space-y-3`}>
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-black text-gray-900">Haftalık Ezber Geçmişi</h4>
                  <p className="text-[11px] text-gray-500">
                    Haftalara göre tamamlanan sure ve dualar
                  </p>
                </div>
                {activeStudentHistory.importedCount > 0 && (
                  <span className="text-[11px] font-semibold text-gray-600 bg-gray-100 px-2.5 py-1 rounded-lg tabular-nums">
                    Çizelgeden aktarılan: {activeStudentHistory.importedCount}
                  </span>
                )}
              </div>

              {activeStudentHistory.weeks.length === 0 ? (
                <div className="py-6 text-center text-xs text-gray-500 bg-gray-50/70 rounded-xl border border-dashed border-gray-200">
                  Hafta bazlı yeni ezber girişi yapıldığında kronolojik kayıtlar burada listelenir.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                  {activeStudentHistory.weeks.map((entry) => (
                    <div
                      key={entry.weekKey}
                      className="p-3 rounded-xl bg-gray-50/80 border border-gray-200/80 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-gray-900">{formatWeekRangeLabel(entry.weekKey)}</span>
                        <span className="text-[11px] font-bold text-emerald-700 tabular-nums">
                          +{entry.items.length} ezber
                        </span>
                      </div>
                      {entry.items.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {entry.items.map((it) => (
                            <span
                              key={it.id}
                              className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                                it.tier === 'istege_bagli'
                                  ? 'bg-indigo-100 text-indigo-800'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {it.label}
                            </span>
                          ))}
                        </div>
                      )}
                      {entry.note && (
                        <p className="text-[11px] text-gray-600 pt-1 border-t border-gray-200/70">
                          {entry.note}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ADD STUDENT MODAL */}
      {showAddStudentModal && !isStudent && (
        <ModalBackdrop
          onClose={() => setShowAddStudentModal(false)}
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onMouseDown={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-gray-200 space-y-4 max-h-[85dvh] flex flex-col"
          >
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div>
                <h3 className="text-base font-black text-gray-900">Çizelgeye Öğrenci Ekle</h3>
                <p className="text-xs text-gray-500">Okul listesinden seçin veya manuel ad girin</p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddStudentModal(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex items-center gap-1 p-1 bg-gray-100 rounded-xl">
              <button
                type="button"
                onClick={() => setAddStudentTab('roster')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  addStudentTab === 'roster' ? 'bg-white text-gray-900 shadow-2xs' : 'text-gray-600'
                }`}
              >
                Okul Listesinden Seç ({availableRosterStudents.length})
              </button>
              <button
                type="button"
                onClick={() => setAddStudentTab('manual')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  addStudentTab === 'manual' ? 'bg-white text-gray-900 shadow-2xs' : 'text-gray-600'
                }`}
              >
                Manuel İsim Gir
              </button>
            </div>

            {addStudentTab === 'roster' ? (
              <div className="space-y-3 flex-1 min-h-0 flex flex-col">
                <div className="relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={rosterSearch}
                    onChange={(e) => setRosterSearch(e.target.value)}
                    placeholder="Öğrenci veya şube ara..."
                    className="w-full pl-8 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-400"
                  />
                </div>
                <div className="overflow-y-auto divide-y divide-gray-100 border border-gray-200 rounded-xl max-h-64">
                  {availableRosterStudents.length === 0 ? (
                    <div className="p-6 text-center text-xs text-gray-500">
                      Eklenebilecek öğrenci bulunamadı. Manuel giriş sekmesini kullanabilirsiniz.
                    </div>
                  ) : (
                    availableRosterStudents.map((item) => (
                      <div
                        key={`${item.className}_${item.name}`}
                        className="px-3 py-2.5 flex items-center justify-between gap-2 hover:bg-amber-50/50"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-gray-900 truncate">{item.name}</div>
                          <div className="text-[11px] text-gray-500">{item.className}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleAddStudent(item.name, item.className)}
                          className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
                        >
                          Ekle
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700">Öğrenci Adı Soyadı</label>
                  <input
                    type="text"
                    value={newStudentName}
                    onChange={(e) => setNewStudentName(e.target.value)}
                    placeholder="Örn: Yusuf Kerem YILMAZ"
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-400"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700">Şube / Grup (İsteğe Bağlı)</label>
                  <input
                    type="text"
                    value={newStudentClass}
                    onChange={(e) => setNewStudentClass(e.target.value)}
                    placeholder="Örn: 5-A veya Hafızlık Hazırlık"
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-400"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddStudentModal(false)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-100 cursor-pointer"
                  >
                    İptal
                  </button>
                  <button
                    type="button"
                    disabled={!newStudentName.trim()}
                    onClick={() => handleAddStudent(newStudentName, newStudentClass)}
                    className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                  >
                    Çizelgeye Ekle
                  </button>
                </div>
              </div>
            )}
          </div>
        </ModalBackdrop>
      )}

      {/* CONFIRM DELETE STUDENT MODAL */}
      <ConfirmModal
        isOpen={Boolean(studentToDelete)}
        message={`"${studentToDelete?.studentName || ''}" öğrencisini Sure & Dua Ezber çizelgesinden kaldırmak istediğinize emin misiniz?`}
        confirmText="Evet, Kaldır"
        onConfirm={handleDeleteStudent}
        onCancel={() => setStudentToDelete(null)}
      />
    </div>
  );
};
