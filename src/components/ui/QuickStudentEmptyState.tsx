import React, { useState, useEffect, useMemo } from 'react';
import { ChevronDown, Clock, User, Users } from 'lucide-react';
import {
  getRecentStudents,
  recordRecentStudent,
  RECENT_STUDENTS_EVENT,
  RecentStudentEntry,
} from '../../utils/recentStudents';

export type QuickPickerAccent = 'blue' | 'emerald' | 'purple' | 'amber';

interface QuickStudentEmptyStateProps {
  icon?: React.ReactNode;
  title?: string;
  description: string;
  classes: Record<string, string[]>;
  activeSchoolId?: string | null;
  selectedClass?: string | null;
  onSelectStudent: (className: string, student: string) => void;
  accent?: QuickPickerAccent;
  footer?: React.ReactNode;
  compact?: boolean;
}

const ACCENT_STYLES: Record<
  QuickPickerAccent,
  {
    iconBg: string;
    iconText: string;
    focusRing: string;
    chipHover: string;
    chipBadge: string;
  }
> = {
  blue: {
    iconBg: 'bg-blue-50 border-blue-100',
    iconText: 'text-blue-600',
    focusRing: 'focus:border-blue-500 focus:ring-blue-500/10',
    chipHover: 'hover:border-blue-300 hover:bg-blue-50/70 hover:text-blue-800',
    chipBadge: 'bg-blue-50 text-blue-700 border-blue-100',
  },
  emerald: {
    iconBg: 'bg-emerald-50 border-emerald-100',
    iconText: 'text-emerald-600',
    focusRing: 'focus:border-emerald-500 focus:ring-emerald-500/10',
    chipHover: 'hover:border-emerald-300 hover:bg-emerald-50/70 hover:text-emerald-800',
    chipBadge: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  },
  purple: {
    iconBg: 'bg-purple-50 border-purple-100',
    iconText: 'text-purple-600',
    focusRing: 'focus:border-purple-500 focus:ring-purple-500/10',
    chipHover: 'hover:border-purple-300 hover:bg-purple-50/70 hover:text-purple-800',
    chipBadge: 'bg-purple-50 text-purple-700 border-purple-100',
  },
  amber: {
    iconBg: 'bg-amber-50 border-amber-100',
    iconText: 'text-amber-600',
    focusRing: 'focus:border-amber-500 focus:ring-amber-500/10',
    chipHover: 'hover:border-amber-300 hover:bg-amber-50/70 hover:text-amber-800',
    chipBadge: 'bg-amber-50 text-amber-700 border-amber-100',
  },
};

export const QuickStudentEmptyState: React.FC<QuickStudentEmptyStateProps> = ({
  icon,
  title = 'Öğrenci Seçiniz',
  description,
  classes,
  activeSchoolId,
  selectedClass,
  onSelectStudent,
  accent = 'blue',
  footer,
  compact = false,
}) => {
  const styles = ACCENT_STYLES[accent] || ACCENT_STYLES.blue;

  const classKeys = useMemo(
    () =>
      Object.keys(classes || {}).filter(
        (key) => Array.isArray(classes[key]) && classes[key].length > 0
      ),
    [classes]
  );

  const [localClass, setLocalClass] = useState<string>(() => {
    if (selectedClass && classes?.[selectedClass]?.length) return selectedClass;
    return classKeys[0] || '';
  });

  useEffect(() => {
    if (selectedClass && classes?.[selectedClass]?.length) {
      setLocalClass(selectedClass);
    } else if (!localClass && classKeys.length > 0) {
      setLocalClass(classKeys[0]);
    }
  }, [selectedClass, classes, classKeys, localClass]);

  const [recentStudents, setRecentStudents] = useState<RecentStudentEntry[]>(() =>
    getRecentStudents(activeSchoolId, classes)
  );

  useEffect(() => {
    const syncRecent = () => {
      setRecentStudents(getRecentStudents(activeSchoolId, classes));
    };
    syncRecent();
    window.addEventListener(RECENT_STUDENTS_EVENT, syncRecent);
    return () => window.removeEventListener(RECENT_STUDENTS_EVENT, syncRecent);
  }, [activeSchoolId, classes]);

  const studentsInClass = useMemo(
    () => (localClass && Array.isArray(classes?.[localClass]) ? classes[localClass] : []),
    [localClass, classes]
  );

  const handlePick = (cls: string, student: string) => {
    if (!student) return;
    recordRecentStudent(activeSchoolId, cls, student);
    onSelectStudent(cls, student);
  };

  return (
    <div
      className={`flex flex-col items-center justify-center bg-white rounded-3xl shadow-sm border border-gray-100 animate-in fade-in ${
        compact ? 'p-6 sm:p-8' : 'p-8 sm:p-12 md:p-14'
      }`}
    >
      <div
        className={`${
          compact ? 'w-14 h-14 mb-4' : 'w-16 h-16 mb-5'
        } rounded-2xl border flex items-center justify-center ${styles.iconBg} ${styles.iconText}`}
      >
        {icon || <User size={compact ? 24 : 28} />}
      </div>

      <h3 className="text-xl font-bold text-gray-900 mb-1.5 text-center">{title}</h3>
      <p className="text-gray-500 text-sm max-w-md text-center mb-6">{description}</p>

      {/* Direct Class + Student Selector */}
      <div className="w-full max-w-xl bg-gray-50/80 border border-gray-200/80 rounded-2xl p-4 sm:p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
              <Users size={12} /> Sınıf
            </label>
            <div className="relative">
              <select
                value={localClass}
                onChange={(e) => setLocalClass(e.target.value)}
                className={`w-full appearance-none bg-white border border-gray-200 py-2.5 pl-3.5 pr-9 rounded-xl text-sm font-bold text-gray-800 outline-none focus:ring-4 transition-all cursor-pointer shadow-xs ${styles.focusRing}`}
              >
                <option value="">Sınıf Seçin</option>
                {classKeys.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls.replace('_', '')} ({classes[cls].length})
                  </option>
                ))}
              </select>
              <ChevronDown
                size={16}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
              />
            </div>
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
              <User size={12} /> Öğrenci
            </label>
            <div className="relative">
              <select
                value=""
                disabled={!localClass || studentsInClass.length === 0}
                onChange={(e) => {
                  if (e.target.value) {
                    handlePick(localClass, e.target.value);
                  }
                }}
                className={`w-full appearance-none bg-white border border-gray-200 py-2.5 pl-3.5 pr-9 rounded-xl text-sm font-bold text-gray-800 outline-none focus:ring-4 transition-all cursor-pointer shadow-xs disabled:opacity-50 disabled:cursor-not-allowed ${styles.focusRing}`}
              >
                <option value="">
                  {localClass ? 'Öğrenci Seçin...' : 'Önce sınıf seçin'}
                </option>
                {studentsInClass.map((student) => (
                  <option key={student} value={student}>
                    {student}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={16}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
              />
            </div>
          </div>
        </div>

        {/* Recent Students (Son 5 Öğrenci) */}
        {recentStudents.length > 0 && (
          <div className="mt-4 pt-4 border-t border-gray-200/70">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-2.5">
              <Clock size={12} /> Son Çalıştığım Öğrenciler
            </div>
            <div className="flex flex-wrap gap-2">
              {recentStudents.map((entry) => (
                <button
                  key={`${entry.className}_${entry.student}`}
                  type="button"
                  onClick={() => handlePick(entry.className, entry.student)}
                  className={`inline-flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-bold text-gray-700 shadow-xs transition-all cursor-pointer ${styles.chipHover}`}
                >
                  <span className="truncate max-w-[180px]">{entry.student}</span>
                  {entry.className && (
                    <span
                      className={`text-[10px] font-black px-1.5 py-0.5 rounded-md border ${styles.chipBadge}`}
                    >
                      {entry.className.replace('_', '')}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {footer && <div className="mt-6">{footer}</div>}
    </div>
  );
};
