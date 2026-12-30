import React, { useMemo } from 'react';
import { BookOpen, ClipboardList, FileQuestion, CheckCircle2, ArrowRight, Calendar } from 'lucide-react';
import { doesAssignmentApplyToStudent, doesGuidanceAssignmentApplyToStudent } from '../../lib/utils';

interface StudentTodayStripProps {
  currentUser: any;
  assignments: any[];
  hwProgress: Record<string, any>;
  guidanceAssignments: any[];
  guidanceForms: any[];
  schoolProjects: string[];
  classes?: Record<string, string[]>;
  isSpecialEducation?: boolean;
  activeProject?: string | null;
  onNavigate: (project: string, tab: string) => void;
  className?: string;
}

export const StudentTodayStrip: React.FC<StudentTodayStripProps> = ({
  currentUser,
  assignments = [],
  hwProgress = {},
  guidanceAssignments = [],
  guidanceForms = [],
  schoolProjects = [],
  classes,
  isSpecialEducation = false,
  activeProject = null,
  onNavigate,
  className = '',
}) => {
  const summary = useMemo(() => {
    const canSeeAlim = schoolProjects.includes('alim') && !isSpecialEducation;
    const canSeeArif = schoolProjects.includes('arif');

    const now = new Date();
    const tzOffset = now.getTimezoneOffset() * 60000;
    const todayStr = new Date(now.getTime() - tzOffset).toISOString().split('T')[0];

    const getProg = (aId: string) =>
      (currentUser?.id && hwProgress[`${currentUser.id}_${aId}`]) ||
      (currentUser?.username && hwProgress[`${currentUser.username}_${aId}`]);

    const pendingKelimelik = canSeeAlim
      ? assignments.filter((a: any) => {
          if (!a || a.type !== 'kelime') return false;
          const prog = getProg(a.id);
          if (prog?.completed) return false;
          if (a.dueDate && a.dueDate < todayStr) return false;
          return doesAssignmentApplyToStudent(a, currentUser, prog, classes);
        })
      : [];

    const pendingHomeworks = canSeeAlim
      ? assignments.filter((a: any) => {
          if (!a || a.type === 'kelime') return false;
          const prog = getProg(a.id);
          if (prog?.completed) return false;
          if (a.dueDate && a.dueDate < todayStr) return false;
          return doesAssignmentApplyToStudent(a, currentUser, prog, classes);
        })
      : [];

    const upcomingDueDate = pendingHomeworks
      .map((a: any) => a.dueDate)
      .filter(Boolean)
      .sort()[0] as string | undefined;

    const pendingGuidanceIds = canSeeArif
      ? new Set(
          guidanceAssignments
            .filter((asgn: any) => doesGuidanceAssignmentApplyToStudent(asgn, currentUser))
            .map((asgn: any) => asgn.formId)
            .filter(
              (formId: string) =>
                formId &&
                !guidanceForms.some((f: any) => f.studentId === currentUser?.id && f.formType === formId)
            )
        )
      : new Set<string>();

    return {
      canSeeAlim,
      canSeeArif,
      kelimelikCount: pendingKelimelik.length,
      homeworkCount: pendingHomeworks.length,
      upcomingDueDate,
      guidanceCount: pendingGuidanceIds.size,
      totalPending: pendingKelimelik.length + pendingHomeworks.length + pendingGuidanceIds.size,
    };
  }, [assignments, hwProgress, guidanceAssignments, guidanceForms, currentUser, schoolProjects, classes, isSpecialEducation]);

  if (!summary.canSeeAlim && !summary.canSeeArif) return null;

  const firstName = (currentUser?.name || currentUser?.username || 'Öğrenci')
    .replace(/^\d+\s*[-]\s*/, '')
    .split(' ')[0];

  const items = [
    summary.canSeeAlim && {
      key: 'kelimelik',
      label: 'Kelimelik Çalışması',
      count: summary.kelimelikCount,
      sub: summary.kelimelikCount > 0 ? 'Bekleyen kelime görevi' : 'Tamamlandı',
      icon: BookOpen,
      accent: 'emerald',
      onClick: () => onNavigate('alim', 'kelimelik'),
    },
    summary.canSeeAlim && {
      key: 'homework',
      label: 'Yaklaşan Ödevler',
      count: summary.homeworkCount,
      sub:
        summary.homeworkCount > 0 && summary.upcomingDueDate
          ? `En yakın: ${new Date(summary.upcomingDueDate).toLocaleDateString('tr-TR')}`
          : summary.homeworkCount > 0
          ? 'Çözülmeyi bekliyor'
          : 'Tamamlandı',
      icon: ClipboardList,
      accent: activeProject === 'alim' ? 'teal' : 'blue',
      onClick: () => onNavigate('alim', 'homework'),
    },
    summary.canSeeArif && {
      key: 'guidance',
      label: 'Rehberlik Formları',
      count: summary.guidanceCount,
      sub: summary.guidanceCount > 0 ? 'Doldurulmamış form' : 'Tamamlandı',
      icon: FileQuestion,
      accent: activeProject === 'alim' ? 'emerald' : 'indigo',
      onClick: () => onNavigate('arif', 'guidance'),
    },
  ].filter(Boolean) as Array<{
    key: string;
    label: string;
    count: number;
    sub: string;
    icon: any;
    accent: 'emerald' | 'teal' | 'blue' | 'indigo';
    onClick: () => void;
  }>;

  if (summary.totalPending === 0) {
    return (
      <div
        className={`bg-white border border-emerald-200/80 rounded-2xl px-5 py-3.5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${className}`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 size={20} />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-black text-emerald-800 uppercase tracking-wider">Bugün Yapılacaklarım</div>
            <p className="text-sm font-semibold text-gray-700 truncate">
              Harika gidiyorsun {firstName}! Bekleyen Kelimelik, ödev veya rehberlik formun bulunmuyor.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {summary.canSeeAlim && (
            <button
              type="button"
              onClick={() => onNavigate('alim', 'kelimelik')}
              className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
            >
              Tekrar Çalış
            </button>
          )}
        </div>
      </div>
    );
  }

  const isAlimActive = activeProject === 'alim';

  return (
    <div className={`bg-white border border-gray-200 rounded-2xl p-4 shadow-xs ${className}`}>
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-3 shrink-0">
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${isAlimActive ? 'bg-emerald-50 text-emerald-600' : 'bg-blue-50 text-blue-600'}`}>
            <Calendar size={18} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-black text-gray-900 tracking-tight">Bugün Yapılacaklarım</h2>
              <span className={`text-xs font-black tabular-nums px-2 py-0.5 rounded-lg text-white ${isAlimActive ? 'bg-emerald-600' : 'bg-blue-600'}`}>
                {summary.totalPending}
              </span>
            </div>
            <p className="text-xs font-medium text-gray-500">
              {firstName}, bekleyen görevlerine tek tıkla geçebilirsin.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-1 lg:max-w-3xl">
          {items.map((item) => {
            const Icon = item.icon;
            const hasPending = item.count > 0;
            const colorMap = {
              emerald: hasPending
                ? 'bg-emerald-50/70 border-emerald-200 hover:border-emerald-400 text-emerald-900'
                : 'bg-gray-50/70 border-gray-200 hover:border-gray-300 text-gray-500',
              teal: hasPending
                ? 'bg-teal-50/70 border-teal-200 hover:border-teal-400 text-teal-900'
                : 'bg-gray-50/70 border-gray-200 hover:border-gray-300 text-gray-500',
              blue: hasPending
                ? 'bg-blue-50/70 border-blue-200 hover:border-blue-400 text-blue-900'
                : 'bg-gray-50/70 border-gray-200 hover:border-gray-300 text-gray-500',
              indigo: hasPending
                ? 'bg-indigo-50/70 border-indigo-200 hover:border-indigo-400 text-indigo-900'
                : 'bg-gray-50/70 border-gray-200 hover:border-gray-300 text-gray-500',
            }[item.accent];
            const badgeMap = {
              emerald: hasPending ? 'bg-emerald-600 text-white' : 'bg-gray-200 text-gray-600',
              teal: hasPending ? 'bg-teal-600 text-white' : 'bg-gray-200 text-gray-600',
              blue: hasPending ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-600',
              indigo: hasPending ? 'bg-indigo-600 text-white' : 'bg-gray-200 text-gray-600',
            }[item.accent];
            const iconColor = {
              emerald: hasPending ? 'text-emerald-600' : 'text-gray-400',
              teal: hasPending ? 'text-teal-600' : 'text-gray-400',
              blue: hasPending ? 'text-blue-600' : 'text-gray-400',
              indigo: hasPending ? 'text-indigo-600' : 'text-gray-400',
            }[item.accent];

            return (
              <button
                key={item.key}
                type="button"
                onClick={item.onClick}
                className={`group text-left px-3.5 py-2.5 rounded-xl border transition-all flex items-center justify-between gap-2.5 cursor-pointer ${colorMap}`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon size={17} className={`shrink-0 ${iconColor}`} />
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate">{item.label}</div>
                    <div className="text-[11px] font-medium opacity-75 truncate">{item.sub}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className={`min-w-[24px] h-6 px-1.5 rounded-lg text-xs font-black tabular-nums flex items-center justify-center ${badgeMap}`}>
                    {item.count}
                  </span>
                  <ArrowRight size={14} className="opacity-50 group-hover:translate-x-0.5 group-hover:opacity-100 transition-all" />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
