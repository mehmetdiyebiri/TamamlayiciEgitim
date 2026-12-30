import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Download,
  Edit3,
  FileSpreadsheet,
  Filter,
  Plus,
  Scale,
  Search,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  ACADEMIC_MONTHS,
  ANNUAL_REPORT_10_SECTIONS,
  AnnualReportSectionId,
  AnnualSchoolReportDoc,
  SEPTEMBER_STARTER_WORK_PLAN_TEMPLATES,
  WORK_TASK_STATUS_META,
  WorkProgramTask,
  WorkProgramTaskStatus,
} from '../../../types/okulGelisim';
import { analyzeWorkProgramBalance } from '../../../utils/okulGelisimService';
import { ModalBackdrop } from '../../ui/Modals';

interface WorkProgramTabProps {
  academicYear: string;
  schoolName: string;
  tasks: WorkProgramTask[];
  staffUsers: Array<{
    id?: string;
    username?: string;
    name?: string;
    role?: string;
    branch?: string;
  }>;
  currentUser: any;
  isAdmin: boolean;
  isPastYearArchive: boolean;
  isSaving: boolean;
  annualReport: AnnualSchoolReportDoc;
  onSaveTasks: (nextTasks: WorkProgramTask[]) => Promise<void>;
  onDownloadExcel: () => void;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const EMPTY_FORM = {
  id: '',
  month: 'Eylül',
  dateRange: '',
  title: '',
  description: '',
  relatedSectionId: 'sec_1_genel_durum' as AnnualReportSectionId,
  linkedGoalId: '',
  responsibleTeacherId: '',
  responsibleTeacherName: '',
  coResponsibleNames: '',
  status: 'planned' as WorkProgramTaskStatus,
  priority: 'normal' as 'normal' | 'high',
  completionNote: '',
};

const norm = (s: unknown) => String(s || '').trim().toLocaleLowerCase('tr-TR');

export const WorkProgramTab: React.FC<WorkProgramTabProps> = ({
  academicYear,
  tasks,
  staffUsers,
  currentUser,
  isAdmin,
  isPastYearArchive,
  isSaving,
  annualReport,
  onSaveTasks,
  onDownloadExcel,
  onToast,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sectionFilter, setSectionFilter] = useState<string>('all');
  const [onlyMyTasks, setOnlyMyTasks] = useState<boolean>(!isAdmin);
  const [showCoordinationPanel, setShowCoordinationPanel] = useState<boolean>(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const [completionModalTask, setCompletionModalTask] = useState<WorkProgramTask | null>(null);
  const [completionNoteInput, setCompletionNoteInput] = useState('');
  const [completionStatusInput, setCompletionStatusInput] =
    useState<WorkProgramTaskStatus>('completed');

  const teachersList = useMemo(
    () =>
      staffUsers
        .filter((u) => {
          const r = norm(u.role);
          return r === 'teacher' || r === 'öğretmen' || r === 'ogretmen' || r === 'admin' || r === 'yönetici';
        })
        .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'tr-TR')),
    [staffUsers]
  );

  const balance = useMemo(
    () => analyzeWorkProgramBalance({ tasks, staffUsers, annualReport }),
    [tasks, staffUsers, annualReport]
  );

  const isTaskAssignedToCurrentUser = (task: WorkProgramTask): boolean => {
    const myKeys = [currentUser?.id, currentUser?.username, currentUser?.name]
      .map(norm)
      .filter(Boolean);
    if (myKeys.length === 0) return false;
    return (
      myKeys.includes(norm(task.responsibleTeacherId)) ||
      myKeys.includes(norm(task.responsibleTeacherName))
    );
  };

  const filteredTasks = useMemo(() => {
    const q = norm(searchQuery);
    return tasks
      .filter((t) => {
        if (onlyMyTasks && !isTaskAssignedToCurrentUser(t)) return false;
        if (monthFilter !== 'all' && t.month !== monthFilter) return false;
        if (statusFilter !== 'all' && t.status !== statusFilter) return false;
        if (sectionFilter !== 'all' && t.relatedSectionId !== sectionFilter) return false;
        if (q) {
          const hay = norm(
            `${t.title} ${t.description || ''} ${t.responsibleTeacherName} ${t.month} ${t.dateRange}`
          );
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const idxA = ACADEMIC_MONTHS.indexOf(a.month as (typeof ACADEMIC_MONTHS)[number]);
        const idxB = ACADEMIC_MONTHS.indexOf(b.month as (typeof ACADEMIC_MONTHS)[number]);
        const orderA = idxA === -1 ? 99 : idxA;
        const orderB = idxB === -1 ? 99 : idxB;
        if (orderA !== orderB) return orderA - orderB;
        return a.title.localeCompare(b.title, 'tr-TR');
      });
  }, [tasks, onlyMyTasks, monthFilter, statusFilter, sectionFilter, searchQuery, currentUser]);

  const openCreateModal = (preset?: {
    relatedSectionId?: AnnualReportSectionId;
    linkedGoalId?: string;
    title?: string;
  }) => {
    setEditingTaskId(null);
    setForm({
      ...EMPTY_FORM,
      relatedSectionId: preset?.relatedSectionId || 'sec_1_genel_durum',
      linkedGoalId: preset?.linkedGoalId || '',
      title: preset?.title || '',
    });
    setModalOpen(true);
  };

  const openEditModal = (task: WorkProgramTask) => {
    setEditingTaskId(task.id);
    setForm({
      id: task.id,
      month: task.month,
      dateRange: task.dateRange || '',
      title: task.title,
      description: task.description || '',
      relatedSectionId: task.relatedSectionId,
      linkedGoalId: task.linkedGoalId || '',
      responsibleTeacherId: task.responsibleTeacherId || '',
      responsibleTeacherName: task.responsibleTeacherName || '',
      coResponsibleNames: task.coResponsibleNames || '',
      status: task.status,
      priority: task.priority,
      completionNote: task.completionNote || '',
    });
    setModalOpen(true);
  };

  const handleTeacherSelect = (teacherId: string) => {
    if (!teacherId) {
      setForm((prev) => ({ ...prev, responsibleTeacherId: '', responsibleTeacherName: '' }));
      return;
    }
    const found = teachersList.find((u) => String(u.id || u.username || u.name) === teacherId);
    setForm((prev) => ({
      ...prev,
      responsibleTeacherId: teacherId,
      responsibleTeacherName: found?.name || found?.username || teacherId,
    }));
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      onToast('Lütfen faaliyet / görev başlığını giriniz.', 'error');
      return;
    }
    const now = new Date().toISOString();
    let nextTasks: WorkProgramTask[];
    if (editingTaskId) {
      nextTasks = tasks.map((t) => {
        if (t.id !== editingTaskId) return t;
        const becameCompleted = form.status === 'completed' && t.status !== 'completed';
        return {
          ...t,
          month: form.month,
          dateRange: form.dateRange.trim(),
          title: form.title.trim(),
          description: form.description.trim(),
          relatedSectionId: form.relatedSectionId,
          linkedGoalId: form.linkedGoalId || undefined,
          responsibleTeacherId: form.responsibleTeacherId,
          responsibleTeacherName: form.responsibleTeacherName,
          coResponsibleNames: form.coResponsibleNames.trim(),
          status: form.status,
          priority: form.priority,
          completionNote: form.completionNote.trim(),
          completedAt:
            form.status === 'completed'
              ? becameCompleted
                ? now
                : t.completedAt || now
              : undefined,
          updatedAt: now,
        };
      });
    } else {
      const newTask: WorkProgramTask = {
        id: `wp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        month: form.month,
        dateRange: form.dateRange.trim(),
        title: form.title.trim(),
        description: form.description.trim(),
        relatedSectionId: form.relatedSectionId,
        linkedGoalId: form.linkedGoalId || undefined,
        responsibleTeacherId: form.responsibleTeacherId,
        responsibleTeacherName: form.responsibleTeacherName,
        coResponsibleNames: form.coResponsibleNames.trim(),
        status: form.status,
        priority: form.priority,
        completionNote: form.completionNote.trim(),
        completedAt: form.status === 'completed' ? now : undefined,
        createdAt: now,
        updatedAt: now,
      };
      nextTasks = [...tasks, newTask];
    }

    await onSaveTasks(nextTasks);
    setModalOpen(false);
  };

  const handleDeleteTask = async (taskId: string) => {
    const nextTasks = tasks.filter((t) => t.id !== taskId);
    await onSaveTasks(nextTasks);
  };

  const handleLoadStarterTemplate = async () => {
    if (!isAdmin || isPastYearArchive) return;
    const now = new Date().toISOString();
    const existingTitles = new Set(tasks.map((t) => norm(t.title)));
    const added: WorkProgramTask[] = [];
    SEPTEMBER_STARTER_WORK_PLAN_TEMPLATES.forEach((tpl, idx) => {
      if (existingTitles.has(norm(tpl.title))) return;
      added.push({
        id: `wp_tpl_${Date.now()}_${idx}`,
        month: tpl.month,
        dateRange: tpl.dateRange,
        title: tpl.title,
        description: '',
        relatedSectionId: tpl.relatedSectionId,
        responsibleTeacherId: '',
        responsibleTeacherName: '',
        coResponsibleNames: '',
        status: 'planned',
        priority: tpl.priority,
        completionNote: '',
        createdAt: now,
        updatedAt: now,
      });
    });

    if (added.length === 0) {
      onToast('Eylül başı standart görev şablonundaki başlıklar zaten ekli.', 'info');
      return;
    }

    await onSaveTasks([...tasks, ...added]);
    onToast(
      `Eylül başına hazır ${added.length} temel faaliyet eklendi. Sorumlu öğretmenleri atayabilirsiniz.`,
      'success'
    );
  };

  const handleSaveTaskStatusUpdate = async () => {
    if (!completionModalTask) return;
    const now = new Date().toISOString();
    const nextTasks = tasks.map((t) =>
      t.id === completionModalTask.id
        ? {
            ...t,
            status: completionStatusInput,
            completionNote: completionNoteInput.trim(),
            completedAt:
              completionStatusInput === 'completed' ? t.completedAt || now : undefined,
            updatedAt: now,
          }
        : t
    );
    await onSaveTasks(nextTasks);
    setCompletionModalTask(null);
  };

  const imbalanceCount =
    balance.overloadedTeachers.length +
    balance.underloadedTeachers.length +
    balance.unassignedTasks.length;

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Yıllık Çalışma Programı — {academicYear} (Eylül Başına Hazır)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {balance.totalTasks} aktif görev · {balance.completedTasks} tamamlandı · Öğretmen başına
            ortalama {balance.meanTasksPerTeacher} görev · Tamamlanan görevler Öğretmen Performans
            ekranına otomatik yansır
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCoordinationPanel((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              imbalanceCount > 0 || balance.sectionGaps.length > 0
                ? 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Scale size={14} />
            Eşgüdüm &amp; Denge Analizi
            {imbalanceCount + balance.sectionGaps.length > 0 && (
              <span className="tabular-nums font-bold">
                ({imbalanceCount + balance.sectionGaps.length})
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onDownloadExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet size={14} className="text-emerald-600" /> Excel İndir
          </button>

          {isAdmin && !isPastYearArchive && tasks.length === 0 && (
            <button
              type="button"
              disabled={isSaving}
              onClick={handleLoadStarterTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-blue-200 bg-blue-50 text-xs font-semibold text-blue-800 hover:bg-blue-100 cursor-pointer whitespace-nowrap"
            >
              <Calendar size={14} /> Eylül Şablonunu Yükle
            </button>
          )}

          {isAdmin && !isPastYearArchive && (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => openCreateModal()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer whitespace-nowrap"
            >
              <Plus size={14} /> Yeni Faaliyet / Görev Ekle
            </button>
          )}
        </div>
      </div>

      {/* Coordination, Workload Imbalance & Annual Report Gap Comparison Panel */}
      {showCoordinationPanel && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Left: Teacher Workload Distribution & Imbalance Alerts */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Öğretmen Görev Yükü &amp; Dengesizlik Uyarısı
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  Okul ortalaması: <strong>{balance.meanTasksPerTeacher}</strong> görev / öğretmen
                </p>
              </div>
              {balance.unassignedTasks.length > 0 && (
                <span className="text-xs font-semibold text-amber-800 tabular-nums">
                  {balance.unassignedTasks.length} atanmamış görev
                </span>
              )}
            </div>

            {(balance.overloadedTeachers.length > 0 || balance.underloadedTeachers.length > 0) && (
              <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 space-y-1.5 text-xs text-amber-950">
                <div className="font-bold flex items-center gap-1.5">
                  <AlertTriangle size={14} className="text-amber-700 shrink-0" />
                  Görev Dağılımında Dengesizlik Tespit Edildi
                </div>
                {balance.overloadedTeachers.length > 0 && (
                  <p>
                    <strong>Ortalamanın belirgin üstünde:</strong>{' '}
                    {balance.overloadedTeachers
                      .map((t) => `${t.teacherName} (${t.total} görev)`)
                      .join(', ')}
                  </p>
                )}
                {balance.underloadedTeachers.length > 0 && (
                  <p>
                    <strong>Ortalamanın belirgin altında / görevsiz:</strong>{' '}
                    {balance.underloadedTeachers
                      .slice(0, 8)
                      .map((t) => `${t.teacherName} (${t.total})`)
                      .join(', ')}
                    {balance.underloadedTeachers.length > 8
                      ? ` ve +${balance.underloadedTeachers.length - 8} kişi`
                      : ''}
                  </p>
                )}
              </div>
            )}

            <div className="max-h-60 overflow-y-auto border border-slate-200 rounded-lg">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 sticky top-0">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Öğretmen</th>
                    <th className="px-3 py-2 font-semibold text-right">Toplam</th>
                    <th className="px-3 py-2 font-semibold text-right">Tamam</th>
                    <th className="px-3 py-2 font-semibold text-right">Denge</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {balance.teacherStats.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-3 py-6 text-center text-slate-400">
                        Henüz öğretmen listesi veya görev kaydı yok.
                      </td>
                    </tr>
                  ) : (
                    balance.teacherStats.map((st) => (
                      <tr key={st.teacherKey} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-medium text-slate-800">
                          <div>{st.teacherName}</div>
                          {st.branch && (
                            <div className="text-[11px] text-slate-400">{st.branch}</div>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right font-bold text-slate-900 tabular-nums">
                          {st.total}
                        </td>
                        <td className="px-3 py-2 text-right text-emerald-700 font-semibold tabular-nums">
                          {st.completed}
                        </td>
                        <td className="px-3 py-2 text-right whitespace-nowrap">
                          {st.loadLevel === 'overloaded' ? (
                            <span className="font-semibold text-rose-700">Yüksek Yük</span>
                          ) : st.loadLevel === 'underloaded' ? (
                            <span className="font-semibold text-amber-700">Düşük Yük</span>
                          ) : (
                            <span className="text-emerald-700 font-medium">Dengeli</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right: Cross-Check Against Annual School Report (Missing Sections & Goals) */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Yıllık Okul Raporu Eşgüdüm Karşılaştırması
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Yıllık Okul Raporu başlıkları ve yerel hedeflerden çalışma programında karşılığı eksik
                kalan alanlar
              </p>
            </div>

            {balance.sectionGaps.length === 0 && balance.unlinkedGoals.length === 0 ? (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 flex items-center gap-2.5 text-xs text-emerald-900">
                <CheckCircle2 size={17} className="text-emerald-600 shrink-0" />
                <span>
                  Tüm 10 Yıllık Okul Raporu başlığı ve tanımlı yerel gelişim hedefleri Yıllık Çalışma
                  Programı görevleriyle eşleştirilmiş durumda.
                </span>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {balance.sectionGaps.map((gap) => (
                  <div
                    key={gap.sectionId}
                    className={`rounded-lg border p-3 flex items-start justify-between gap-3 ${
                      gap.gapReason === 'unaddressed_need'
                        ? 'border-rose-200 bg-rose-50/60'
                        : 'border-slate-200 bg-slate-50/70'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900">
                        {gap.sectionNumber}. {gap.sectionTitle}
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        {gap.gapReason === 'unaddressed_need'
                          ? 'Yıllık raporda gelişim ihtiyacı/öneri yazılmış ancak bu başlığa bağlı çalışma programı görevi yok.'
                          : 'Bu rapor başlığına bağlı planlanmış görev henüz eklenmemiş.'}
                      </p>
                    </div>
                    {isAdmin && !isPastYearArchive && (
                      <button
                        type="button"
                        onClick={() => openCreateModal({ relatedSectionId: gap.sectionId })}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-blue-700 hover:bg-blue-50 shrink-0 whitespace-nowrap cursor-pointer"
                      >
                        + Görev Ekle
                      </button>
                    )}
                  </div>
                ))}

                {balance.unlinkedGoals.map((goal) => (
                  <div
                    key={goal.id}
                    className="rounded-lg border border-teal-200 bg-teal-50/60 p-3 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-teal-950">
                        Yerel Hedef Karşılığı Eksik: {goal.title}
                      </div>
                      <p className="text-[11px] text-teal-800 mt-0.5">
                        Bu yerel gelişim hedefi henüz bir çalışma programı faaliyetine bağlanmamış.
                      </p>
                    </div>
                    {isAdmin && !isPastYearArchive && (
                      <button
                        type="button"
                        onClick={() =>
                          openCreateModal({
                            relatedSectionId: goal.relatedSectionId,
                            linkedGoalId: goal.id,
                            title: goal.title,
                          })
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-teal-200 text-[11px] font-semibold text-teal-800 hover:bg-teal-100 shrink-0 whitespace-nowrap cursor-pointer"
                      >
                        + Görev Bağla
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Faaliyet, sorumlu öğretmen veya ay ara..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs text-slate-800 outline-none focus:bg-white focus:border-blue-500"
          />
        </div>

        <select
          value={monthFilter}
          onChange={(e) => setMonthFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700"
        >
          <option value="all">Tüm Aylar</option>
          {ACADEMIC_MONTHS.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700"
        >
          <option value="all">Tüm Durumlar</option>
          {(Object.keys(WORK_TASK_STATUS_META) as WorkProgramTaskStatus[]).map((st) => (
            <option key={st} value={st}>
              {WORK_TASK_STATUS_META[st].label}
            </option>
          ))}
        </select>

        <select
          value={sectionFilter}
          onChange={(e) => setSectionFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 max-w-[210px]"
        >
          <option value="all">Tüm Rapor Başlıkları</option>
          {ANNUAL_REPORT_10_SECTIONS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.number}. {s.shortTitle}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setOnlyMyTasks((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            onlyMyTasks
              ? 'border-blue-600 bg-blue-600 text-white'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <UserCheck size={14} /> Sadece Benim Görevlerim
        </button>
      </div>

      {/* Work Program Calendar & Task Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-bold w-24">Ay / Takvim</th>
                <th className="px-4 py-3 font-bold min-w-[260px]">Faaliyet / Görev</th>
                <th className="px-4 py-3 font-bold min-w-[180px]">İlgili Rapor Başlığı</th>
                <th className="px-4 py-3 font-bold min-w-[160px]">Sorumlu Öğretmen</th>
                <th className="px-4 py-3 font-bold w-32">Durum</th>
                <th className="px-4 py-3 font-bold text-right w-32">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTasks.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                    <div className="font-semibold text-slate-700">
                      {tasks.length === 0
                        ? 'Bu eğitim-öğretim yılı için henüz çalışma programı görevi eklenmemiş.'
                        : 'Seçilen filtrelere uyan görev bulunamadı.'}
                    </div>
                    {isAdmin && !isPastYearArchive && tasks.length === 0 && (
                      <div className="mt-3 flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={handleLoadStarterTemplate}
                          className="px-3.5 py-2 rounded-lg border border-blue-200 bg-blue-50 text-blue-800 font-semibold hover:bg-blue-100 cursor-pointer"
                        >
                          Eylül Başına Hazır Standart Şablonu Yükle
                        </button>
                        <button
                          type="button"
                          onClick={() => openCreateModal()}
                          className="px-3.5 py-2 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 cursor-pointer"
                        >
                          İlk Görevi Ekle
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ) : (
                filteredTasks.map((task) => {
                  const sec = ANNUAL_REPORT_10_SECTIONS.find(
                    (s) => s.id === task.relatedSectionId
                  );
                  const canUpdateOwn =
                    !isPastYearArchive && (isAdmin || isTaskAssignedToCurrentUser(task));
                  return (
                    <tr key={task.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3 align-top whitespace-nowrap">
                        <div className="font-bold text-slate-900">{task.month}</div>
                        {task.dateRange && (
                          <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                            {task.dateRange}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="font-semibold text-slate-900 leading-snug">
                          {task.title}
                          {task.priority === 'high' && (
                            <span className="ml-2 text-[11px] font-bold text-rose-600">
                              · Yüksek Öncelik
                            </span>
                          )}
                        </div>
                        {task.description && (
                          <p className="text-[11px] text-slate-500 mt-0.5">{task.description}</p>
                        )}
                        {task.completionNote && (
                          <div className="text-[11px] text-emerald-800 mt-1">
                            <strong>Uygulama Notu:</strong> {task.completionNote}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top text-slate-600">
                        {sec ? `${sec.number}. ${sec.shortTitle}` : '—'}
                      </td>
                      <td className="px-4 py-3 align-top">
                        {task.responsibleTeacherName ? (
                          <div>
                            <div className="font-semibold text-slate-800">
                              {task.responsibleTeacherName}
                            </div>
                            {task.coResponsibleNames && (
                              <div className="text-[11px] text-slate-500">
                                Yardımcı: {task.coResponsibleNames}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-amber-700 font-semibold">Atanmadı</span>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top whitespace-nowrap">
                        <span
                          className={`font-semibold ${
                            task.status === 'completed'
                              ? 'text-emerald-700'
                              : task.status === 'delayed'
                              ? 'text-rose-700'
                              : task.status === 'in_progress'
                              ? 'text-blue-700'
                              : 'text-slate-600'
                          }`}
                        >
                          {WORK_TASK_STATUS_META[task.status]?.label || task.status}
                        </span>
                        {task.completedAt && (
                          <div className="text-[10px] text-slate-400 tabular-nums mt-0.5">
                            {new Date(task.completedAt).toLocaleDateString('tr-TR')}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {canUpdateOwn && (
                            <button
                              type="button"
                              onClick={() => {
                                setCompletionModalTask(task);
                                setCompletionStatusInput(
                                  task.status === 'completed' ? 'completed' : 'completed'
                                );
                                setCompletionNoteInput(task.completionNote || '');
                              }}
                              className="p-1.5 rounded-lg border border-slate-200 bg-white text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                              title="Durum / Tamamlama Notu Güncelle"
                            >
                              <CheckCircle2 size={14} />
                            </button>
                          )}
                          {isAdmin && !isPastYearArchive && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditModal(task)}
                                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-blue-700 hover:bg-blue-50 cursor-pointer"
                                title="Düzenle"
                              >
                                <Edit3 size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteTask(task.id)}
                                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                title="Sil"
                              >
                                <Trash2 size={14} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Task Modal */}
      {modalOpen && (
        <ModalBackdrop onClose={() => setModalOpen(false)}>
          <form
            onSubmit={handleSubmitForm}
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingTaskId ? 'Çalışma Programı Görevini Düzenle' : 'Yeni Faaliyet / Görev Ekle'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Ay</label>
                  <select
                    value={form.month}
                    onChange={(e) => setForm((p) => ({ ...p, month: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 bg-white"
                  >
                    {ACADEMIC_MONTHS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Tarih Aralığı (Takvim)
                  </label>
                  <input
                    type="text"
                    value={form.dateRange}
                    onChange={(e) => setForm((p) => ({ ...p, dateRange: e.target.value }))}
                    placeholder="Örn: 15–26 Eylül"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Faaliyet / Görev Adı *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Örn: 1. Dönem Ortak Sınav ve Kazanım Analiz Raporunun Hazırlanması"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Açıklama / Beklenen Çıktı
                </label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="İsteğe bağlı uygulama detayı..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    İlgili Yıllık Rapor Başlığı
                  </label>
                  <select
                    value={form.relatedSectionId}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        relatedSectionId: e.target.value as AnnualReportSectionId,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 bg-white"
                  >
                    {ANNUAL_REPORT_10_SECTIONS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.number}. {s.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Bağlı Yerel Gelişim Hedefi
                  </label>
                  <select
                    value={form.linkedGoalId}
                    onChange={(e) => setForm((p) => ({ ...p, linkedGoalId: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 bg-white"
                  >
                    <option value="">Bağlı hedef yok</option>
                    {annualReport.localGoals.map((g, idx) => (
                      <option key={g.id} value={g.id}>
                        Hedef #{idx + 1}: {g.title || 'Adsız Hedef'}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Sorumlu Öğretmen
                  </label>
                  <select
                    value={form.responsibleTeacherId}
                    onChange={(e) => handleTeacherSelect(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 bg-white"
                  >
                    <option value="">Atanmadı</option>
                    {teachersList.map((u, idx) => {
                      const key = String(u.id || u.username || u.name);
                      return (
                        <option key={`${key}-${idx}`} value={key}>
                          {u.name || u.username}
                          {u.branch ? ` (${u.branch})` : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Yardımcı Sorumlu / Zümre
                  </label>
                  <input
                    type="text"
                    value={form.coResponsibleNames}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, coResponsibleNames: e.target.value }))
                    }
                    placeholder="Örn: Türkçe Zümresi / Rehberlik"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Öncelik</label>
                  <select
                    value={form.priority}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, priority: e.target.value as 'normal' | 'high' }))
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 bg-white"
                  >
                    <option value="normal">Normal</option>
                    <option value="high">Yüksek Öncelik</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Durum</label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, status: e.target.value as WorkProgramTaskStatus }))
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 bg-white"
                  >
                    {(Object.keys(WORK_TASK_STATUS_META) as WorkProgramTaskStatus[]).map((st) => (
                      <option key={st} value={st}>
                        {WORK_TASK_STATUS_META[st].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-4 py-2 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                {editingTaskId ? 'Değişiklikleri Kaydet' : 'Görevi Ekle'}
              </button>
            </div>
          </form>
        </ModalBackdrop>
      )}

      {/* Quick Status & Completion Note Modal (for Admin and Assigned Teacher) */}
      {completionModalTask && (
        <ModalBackdrop onClose={() => setCompletionModalTask(null)}>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Görev Durumunu Güncelle</h3>
              <button
                type="button"
                onClick={() => setCompletionModalTask(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div className="font-semibold text-slate-900">{completionModalTask.title}</div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Güncel Durum</label>
                <select
                  value={completionStatusInput}
                  onChange={(e) =>
                    setCompletionStatusInput(e.target.value as WorkProgramTaskStatus)
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 bg-white"
                >
                  {(Object.keys(WORK_TASK_STATUS_META) as WorkProgramTaskStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {WORK_TASK_STATUS_META[st].label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Uygulama / Tamamlama Notu
                </label>
                <textarea
                  rows={3}
                  value={completionNoteInput}
                  onChange={(e) => setCompletionNoteInput(e.target.value)}
                  placeholder="Yapılan çalışma özeti, katılım veya elde edilen sonuç..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2"
                />
              </div>
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCompletionModalTask(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
              >
                İptal
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleSaveTaskStatusUpdate}
                className="px-4 py-2 rounded-lg bg-emerald-600 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                Kaydet
              </button>
            </div>
          </div>
        </ModalBackdrop>
      )}
    </div>
  );
};
