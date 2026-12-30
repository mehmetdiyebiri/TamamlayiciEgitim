import React from 'react';
import { ArrowLeft, ArrowRight, User } from 'lucide-react';

interface StudentQuickNavBarProps {
  classNameLabel: string;
  students: string[];
  currentStudent: string;
  activeProject: 'arif' | 'alim' | 'pusula' | 'rahle' | 'veli' | null;
  onSelectStudent: (student: string) => void;
}

export const StudentQuickNavBar: React.FC<StudentQuickNavBarProps> = ({
  classNameLabel,
  students,
  currentStudent,
  activeProject,
  onSelectStudent,
}) => {
  const currentIndex = students.indexOf(currentStudent);
  if (currentIndex === -1 || students.length === 0) {
    return null;
  }

  const prevStudent = currentIndex > 0 ? students[currentIndex - 1] : null;
  const nextStudent = currentIndex < students.length - 1 ? students[currentIndex + 1] : null;

  const accentBadge =
    activeProject === 'alim'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : activeProject === 'pusula'
      ? 'bg-purple-50 text-purple-700 border-purple-200'
      : activeProject === 'rahle'
      ? 'bg-amber-50 text-amber-700 border-amber-200'
      : activeProject === 'veli'
      ? 'bg-rose-50 text-rose-700 border-rose-200'
      : 'bg-blue-50 text-blue-700 border-blue-200';

  const accentButtonHover =
    activeProject === 'alim'
      ? 'hover:border-emerald-300 hover:bg-emerald-50/70 hover:text-emerald-800'
      : activeProject === 'pusula'
      ? 'hover:border-purple-300 hover:bg-purple-50/70 hover:text-purple-800'
      : activeProject === 'rahle'
      ? 'hover:border-amber-300 hover:bg-amber-50/70 hover:text-amber-800'
      : activeProject === 'veli'
      ? 'hover:border-rose-300 hover:bg-rose-50/70 hover:text-rose-800'
      : 'hover:border-blue-300 hover:bg-blue-50/70 hover:text-blue-800';

  return (
    <div className="mb-4 bg-white border border-gray-200 rounded-2xl px-4 py-2.5 shadow-2xs flex flex-wrap items-center justify-between gap-3 print:hidden">
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <span className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-[11px] font-black shrink-0 ${accentBadge}`}>
          {classNameLabel.replace('_', '')}
        </span>
        <div className="flex items-center gap-1.5 min-w-0">
          <User size={14} className="text-gray-400 shrink-0" />
          <span className="text-xs sm:text-sm font-bold text-gray-900 truncate" title={currentStudent}>
            {currentStudent}
          </span>
        </div>
        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-gray-100 text-gray-600 text-[11px] font-bold tabular-nums shrink-0">
          {currentIndex + 1} / {students.length}
        </span>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          disabled={!prevStudent}
          onClick={() => prevStudent && onSelectStudent(prevStudent)}
          title={prevStudent ? `Önceki: ${prevStudent}` : 'Sınıfın ilk öğrencisi'}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 bg-gray-50 text-xs font-bold text-gray-700 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-gray-50 disabled:hover:border-gray-200 disabled:hover:text-gray-700 ${accentButtonHover}`}
        >
          <ArrowLeft size={14} />
          <span>Önceki</span>
        </button>

        <button
          type="button"
          disabled={!nextStudent}
          onClick={() => nextStudent && onSelectStudent(nextStudent)}
          title={nextStudent ? `Sonraki: ${nextStudent}` : 'Sınıfın son öğrencisi'}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 bg-gray-50 text-xs font-bold text-gray-700 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-gray-50 disabled:hover:border-gray-200 disabled:hover:text-gray-700 ${accentButtonHover}`}
        >
          <span>Sonraki</span>
          <ArrowRight size={14} />
        </button>
      </div>
    </div>
  );
};

export default StudentQuickNavBar;
