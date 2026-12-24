import React, { useState } from 'react';
import { 
  Calendar, 
  Plus, 
  Trash2, 
  CheckCircle2, 
  Printer, 
  Sparkles, 
  Clock, 
  RotateCcw,
  Check,
  Award
} from 'lucide-react';
import { PusulaStudentProfile, PusulaPlanItem } from '../../types/pusula';
import { ModalBackdrop } from '../ui/Modals';
import { PrintButton } from '../ui/ActionExportButton';
import { EmptyState } from '../ui/EmptyState';
import { computePusulaWeeklyPlanScore, getCurrentIsoWeekKey } from '../../utils/pusulaPlanScore';
import {
  DEFAULT_WEEKLY_QUESTION_TARGETS,
  getPlanScoreLabelFromPercent,
  resolvePusulaGradeFromClass,
} from '../../utils/pusulaModuleSettingsService';

interface PusulaPlanProps {
  profile: PusulaStudentProfile;
  onUpdateProfile: (updated: Partial<PusulaStudentProfile>) => void;
  isOpenNewPlanModal?: boolean;
  onCloseNewPlanModal?: () => void;
  readOnly?: boolean;
  isStudent?: boolean;
  canStudentComplete?: boolean;
  onStudentTogglePlanItem?: (itemId: string) => Promise<void> | void;
  pusulaModuleSettings?: any;
}

const DAYS = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'] as const;

export const PusulaPlan: React.FC<PusulaPlanProps> = ({
  profile,
  onUpdateProfile,
  isOpenNewPlanModal = false,
  onCloseNewPlanModal,
  readOnly = false,
  isStudent = false,
  canStudentComplete = false,
  onStudentTogglePlanItem,
  pusulaModuleSettings,
}) => {
  const [selectedDay, setSelectedDay] = useState<typeof DAYS[number]>('Pazartesi');
  const [showAddModal, setShowAddModal] = useState(isOpenNewPlanModal);
  const [planView, setPlanView] = useState<'schedule' | 'completed'>('schedule');
  const [savingItemId, setSavingItemId] = useState<string | null>(null);

  React.useEffect(() => {
    if (isOpenNewPlanModal) setShowAddModal(true);
  }, [isOpenNewPlanModal]);

  const handleCloseModal = () => {
    setShowAddModal(false);
    if (onCloseNewPlanModal) onCloseNewPlanModal();
  };

  // New task form state
  const [taskSubject, setTaskSubject] = useState('Matematik');
  const [taskTopic, setTaskTopic] = useState('');
  const [taskTargetCount, setTaskTargetCount] = useState<number>(30);
  const [taskType, setTaskType] = useState<'study' | 'routine' | 'exam' | 'custom'>('study');
  const [customText, setCustomText] = useState('');

  // Editing existing plan item state
  const [editingItem, setEditingItem] = useState<PusulaPlanItem | null>(null);

  // Weekly items
  const items = profile.weeklyPlan || [];

  // Toggle item completed (works for teachers/coaches AND students when canStudentComplete is true)
  const handleToggleComplete = async (id: string) => {
    if (readOnly) {
      if (!canStudentComplete || !onStudentTogglePlanItem) return;
      try {
        setSavingItemId(id);
        await onStudentTogglePlanItem(id);
      } finally {
        setSavingItemId(null);
      }
      return;
    }
    const nowIso = new Date().toISOString();
    const weekKey = getCurrentIsoWeekKey();
    const updated = items.map(it =>
      it.id === id
        ? {
            ...it,
            completed: !it.completed,
            completedAt: !it.completed ? nowIso : undefined,
            completedBy: !it.completed ? ('teacher' as const) : undefined,
            weekKey: it.weekKey || weekKey,
          }
        : it
    );
    onUpdateProfile({ weeklyPlan: updated });
  };

  // Save edited plan item
  const handleSaveEditedItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    const updated = items.map(it => (it.id === editingItem.id ? editingItem : it));
    onUpdateProfile({ weeklyPlan: updated });
    setEditingItem(null);
  };

  // Add new plan item
  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();

    let displaySubject = taskSubject;
    let displayTopic = taskTopic.trim();

    if (taskType === 'routine') {
      displaySubject = 'Günlük Rutin';
      displayTopic = customText || '30 Paragraf Sorusu';
    } else if (taskType === 'custom') {
      displaySubject = 'Özel Görev';
      displayTopic = customText || 'Konu Tekrarı & Video İzleme';
    } else if (taskType === 'exam') {
      displaySubject = 'Deneme Sınavı';
      displayTopic = customText || 'Genel Deneme Çözümü & Analiz';
    }

    const newItem: PusulaPlanItem = {
      id: 'plan_' + Date.now(),
      day: selectedDay,
      subject: displaySubject,
      topic: displayTopic,
      targetCount: taskTargetCount || undefined,
      completed: false,
      type: taskType
    };

    onUpdateProfile({ weeklyPlan: [...items, newItem] });
    setTaskTopic('');
    setCustomText('');
    setShowAddModal(false);
  };

  // Delete item
  const handleDeleteItem = (id: string) => {
    const filtered = items.filter(it => it.id !== id);
    onUpdateProfile({ weeklyPlan: filtered });
  };

  // Quick routine shortcuts
  const addRoutinePreset = (routineName: string, count: number) => {
    const newItem: PusulaPlanItem = {
      id: 'plan_' + Date.now() + Math.random(),
      day: selectedDay,
      subject: 'Günlük Rutin',
      topic: routineName,
      targetCount: count,
      completed: false,
      type: 'routine'
    };
    onUpdateProfile({ weeklyPlan: [...items, newItem] });
  };

  // Print schedule
  const handlePrint = () => {
    window.print();
  };

  // Calculate completed count & 4-point year-round performance score
  const completedCount = items.filter(it => it.completed).length;
  const planScore = computePusulaWeeklyPlanScore(profile);
  const planScoreLabel = getPlanScoreLabelFromPercent(
    planScore.averagePercent,
    pusulaModuleSettings?.coaching?.planScoreThresholds
  );
  const resolvedGrade = resolvePusulaGradeFromClass(profile.className);
  const gradeWeeklyTarget = resolvedGrade
    ? Number(pusulaModuleSettings?.coaching?.weeklyQuestionTargets?.[resolvedGrade]) ||
      DEFAULT_WEEKLY_QUESTION_TARGETS[resolvedGrade]
    : null;
  const effectiveWeeklyGoal = Number(profile.weeklyQuestionGoal) || gradeWeeklyTarget || null;
  const canToggleCompletion = !readOnly || Boolean(canStudentComplete && onStudentTogglePlanItem);
  const pendingItems = items.filter(it => !it.completed);
  const completedItems = items.filter(it => Boolean(it.completed));

  return (
    <div className="space-y-6">
      {/* Top Banner & Print Controls (Hidden on Print) */}
      <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4 print:hidden">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-black text-gray-900 flex items-center gap-2">
              <Calendar size={22} className="text-purple-600" />
              {readOnly ? 'Haftalık Ders Çalışma & Takip Programım' : 'Haftalık Ders Çalışma & Koçluk Programı'}
            </h2>
            <p className="text-xs font-semibold text-gray-400">
              {readOnly
                ? 'Öğretmeninizin gönderdiği haftalık çalışma görevlerini takip edin ve bitirdiğiniz görevleri Tamamladım olarak işaretleyin.'
                : 'Öğrenciye özel haftalık çalışma takvimi hazırlayın, ders/konu/soru sayılarını düzenleyin ve öğrencinin tamamlama puanını takip edin.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="text-xs font-bold text-gray-500 bg-gray-50 px-3 py-2 rounded-xl border border-gray-200 tabular-nums">
              Tamamlanan: <b className="text-purple-600 font-black">{completedCount}</b> / {items.length} Görev
            </div>
            {effectiveWeeklyGoal && (
              <div className="text-xs font-bold text-purple-700 bg-purple-50 px-3 py-2 rounded-xl border border-purple-200/80 tabular-nums">
                Haftalık Hedef: <b className="font-black">{effectiveWeeklyGoal}</b> Soru
              </div>
            )}
            <PrintButton
              onClick={handlePrint}
              className="px-4 py-2 bg-gray-900 text-white rounded-xl text-xs font-bold hover:bg-gray-800 transition-all shadow-md"
            />
            {!readOnly && (
              <button
                onClick={() => setShowAddModal(true)}
                className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-xl text-xs font-bold hover:bg-purple-700 transition-all shadow-md shadow-purple-600/20 cursor-pointer"
              >
                <Plus size={16} />
                Görev Ekle
              </button>
            )}
          </div>
        </div>

        {/* Sub-Tabs (Haftalık Program / Tamamladım) + 4-Point Year-Round Score Summary */}
        <div className="pt-4 border-t border-gray-100 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="inline-flex items-center bg-gray-100/80 p-1 rounded-2xl border border-gray-200/70 self-start">
            <button
              type="button"
              onClick={() => setPlanView('schedule')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                planView === 'schedule'
                  ? 'bg-white text-purple-700 shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Calendar size={14} />
              Haftalık Program
            </button>
            <button
              type="button"
              onClick={() => setPlanView('completed')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                planView === 'completed'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-gray-600 hover:text-emerald-700'
              }`}
            >
              <CheckCircle2 size={14} />
              Tamamladım
              <span
                className={`text-[10px] font-black px-1.5 py-0.5 rounded-full tabular-nums ${
                  planView === 'completed'
                    ? 'bg-emerald-700 text-emerald-50'
                    : 'bg-emerald-100 text-emerald-700'
                }`}
              >
                {completedCount}/{items.length}
              </span>
            </button>
          </div>

          {/* 4-Point Year-Round Performance Score Strip (Visible to both Teacher & Student) */}
          <div className="flex flex-wrap items-center gap-4 bg-gradient-to-r from-purple-50/80 via-white to-emerald-50/70 border border-purple-100 rounded-2xl px-4 py-2.5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
                <Award size={16} />
              </div>
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-purple-700">
                  Yıl Boyu Plan Performansı
                </div>
                <div className="text-xs font-semibold text-gray-500 tabular-nums">
                  {planScore.trackedWeeksCount > 0
                    ? `${planScore.trackedWeeksCount} hafta ortalaması · %${planScore.averagePercent}`
                    : 'Henüz görev tamamlama kaydı yok'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 ml-auto">
              <div className="w-24 sm:w-32 h-2 bg-gray-200/80 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-purple-600 to-emerald-500 rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(0, planScore.averagePercent))}%` }}
                />
              </div>
              <div className="text-right tabular-nums flex items-center gap-2">
                {planScore.trackedWeeksCount > 0 && (
                  <span
                    className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${planScoreLabel.colorClass}`}
                  >
                    {planScoreLabel.label}
                  </span>
                )}
                <div>
                  <span className="text-base font-black text-purple-900">
                    {planScore.scoreOutOf4.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                  <span className="text-xs font-bold text-gray-400"> / 4 Puan</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* TAMAMLADIM TAB VIEW */}
      {planView === 'completed' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-100 shadow-sm space-y-6 print:hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-4">
            <div>
              <h3 className="text-lg font-black text-gray-900 flex items-center gap-2">
                <CheckCircle2 size={20} className="text-emerald-600" />
                {isStudent ? 'Görev Tamamlama Bildirimlerim (Tamamladım)' : 'Öğrenci Görev Tamamlama Takibi (Tamamladım)'}
              </h3>
              <p className="text-xs font-semibold text-gray-400 mt-0.5">
                {isStudent
                  ? 'Bitirdiğiniz her görevin yanındaki "Tamamladım" butonuna tıklayın; yıl boyu ortalamanız 4 puanlık performans göstergesine otomatik yansır.'
                  : 'Öğrencinin "Tamamladım" olarak işaretlediği görevleri ve yıl boyu haftalık ortalamasını buradan izleyebilirsiniz.'}
              </p>
            </div>
            <div className="flex items-center gap-3 bg-emerald-50/70 border border-emerald-200/70 rounded-2xl px-4 py-2.5 shrink-0">
              <div className="text-right tabular-nums">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Bu Hafta</div>
                <div className="text-sm font-black text-emerald-900">
                  %{planScore.currentWeekPercent} ({completedCount}/{items.length})
                </div>
              </div>
              <div className="h-8 w-px bg-emerald-200" />
              <div className="text-right tabular-nums">
                <div className="text-[10px] font-bold uppercase tracking-wider text-purple-700">Yıl Sonu Katkı</div>
                <div className="text-sm font-black text-purple-900">
                  {planScore.scoreOutOf4.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} / 4 Puan
                </div>
              </div>
            </div>
          </div>

          {items.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 size={22} />}
              title="Henüz tanımlı çalışma görevi yok"
              description={
                isStudent
                  ? 'Öğretmeniniz haftalık çalışma planı gönderdiğinde görevleriniz burada listelenecek ve tek tıkla "Tamamladım" diyebileceksiniz.'
                  : 'Haftalık Program sekmesinden görev eklediğinizde öğrencinin tamamlama bildirimleri burada görünecektir.'
              }
              accent="emerald"
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Pending Tasks */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
                    <Clock size={14} className="text-amber-500" />
                    Bekleyen Görevler
                  </h4>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200/70 tabular-nums">
                    {pendingItems.length} Görev
                  </span>
                </div>

                {pendingItems.length === 0 ? (
                  <div className="p-6 rounded-2xl border border-emerald-200 bg-emerald-50/40 text-center space-y-1">
                    <CheckCircle2 size={24} className="text-emerald-600 mx-auto" />
                    <div className="text-sm font-black text-emerald-900">Harika! Bu haftaki tüm görevler tamamlandı.</div>
                    <div className="text-xs font-medium text-emerald-700">Haftalık tamamlama oranınız %100 olarak kaydedildi.</div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {pendingItems.map(item => {
                      const isBusy = savingItemId === item.id;
                      return (
                        <div
                          key={item.id}
                          className="p-3.5 rounded-2xl border border-gray-200 bg-white hover:border-purple-300 transition-all flex items-center justify-between gap-3 shadow-2xs"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-gray-100 text-gray-700">
                                {item.day}
                              </span>
                              <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${
                                item.type === 'routine'
                                  ? 'bg-blue-50 text-blue-700'
                                  : item.type === 'exam'
                                    ? 'bg-amber-50 text-amber-700'
                                    : 'bg-purple-50 text-purple-800'
                              }`}>
                                {item.subject}
                              </span>
                              {item.targetCount ? (
                                <span className="text-[10px] font-extrabold text-purple-700 tabular-nums">
                                  🎯 {item.targetCount} Soru
                                </span>
                              ) : null}
                            </div>
                            <div className="text-sm font-bold text-gray-900 truncate" title={item.topic}>
                              {item.topic || item.subject}
                            </div>
                          </div>

                          {canToggleCompletion && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleToggleComplete(item.id)}
                              className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold transition-colors shadow-xs cursor-pointer"
                            >
                              <Check size={14} strokeWidth={3} />
                              {isBusy ? 'Kaydediliyor...' : 'Tamamladım'}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Completed Tasks */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
                    <CheckCircle2 size={14} className="text-emerald-600" />
                    Tamamlanan Görevler
                  </h4>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70 tabular-nums">
                    {completedItems.length} Görev
                  </span>
                </div>

                {completedItems.length === 0 ? (
                  <div className="p-6 rounded-2xl border border-dashed border-gray-200 bg-gray-50/50 text-center text-xs font-semibold text-gray-400">
                    Henüz "Tamamladım" olarak işaretlenmiş görev bulunmuyor.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {completedItems.map(item => {
                      const isBusy = savingItemId === item.id;
                      const dateStr = item.completedAt
                        ? new Date(item.completedAt).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
                        : null;
                      return (
                        <div
                          key={item.id}
                          className="p-3.5 rounded-2xl border border-emerald-200/80 bg-emerald-50/40 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-white border border-emerald-200 text-emerald-800">
                                {item.day}
                              </span>
                              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800">
                                {item.subject}
                              </span>
                              {item.completedBy && (
                                <span className="text-[10px] font-bold text-emerald-700">
                                  · {item.completedBy === 'student' ? 'Öğrenci bildirdi' : 'Öğretmen işaretledi'}
                                </span>
                              )}
                              {dateStr && (
                                <span className="text-[10px] font-medium text-gray-500 tabular-nums">
                                  · {dateStr}
                                </span>
                              )}
                            </div>
                            <div className="text-sm font-bold text-emerald-950 line-through opacity-80 truncate" title={item.topic}>
                              {item.topic || item.subject}
                            </div>
                          </div>

                          {canToggleCompletion && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleToggleComplete(item.id)}
                              className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white hover:bg-gray-100 border border-emerald-200 text-emerald-700 text-xs font-bold transition-colors cursor-pointer"
                              title="Tamamlandı işaretini geri al"
                            >
                              <RotateCcw size={12} />
                              Geri Al
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Year-Round Weekly Completion History */}
          {planScore.history.length > 0 && (
            <div className="pt-5 border-t border-gray-100 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black uppercase tracking-wider text-gray-500">
                  Yıl Boyu Haftalık Plan Ortalaması ({planScore.trackedWeeksCount} Hafta)
                </h4>
                <span className="text-xs font-black text-purple-700 tabular-nums">
                  Ortalama %{planScore.averagePercent} → {planScore.scoreOutOf4.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} / 4 Puan
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
                {planScore.history.slice(-12).reverse().map((snap) => {
                  const pct = snap.totalTasks > 0 ? Math.round((snap.completedTasks / snap.totalTasks) * 100) : 0;
                  return (
                    <div key={snap.weekKey} className="p-3 rounded-2xl border border-gray-100 bg-gray-50/70 space-y-1.5">
                      <div className="text-[10px] font-bold text-gray-500 truncate">{snap.weekLabel || snap.weekKey}</div>
                      <div className="flex items-baseline justify-between tabular-nums">
                        <span className="text-sm font-black text-gray-900">%{pct}</span>
                        <span className="text-[10px] font-bold text-gray-500">{snap.completedTasks}/{snap.totalTasks}</span>
                      </div>
                      <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${pct >= 80 ? 'bg-emerald-500' : pct >= 50 ? 'bg-purple-500' : 'bg-amber-500'}`}
                          style={{ width: `${Math.min(100, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Routine Quick Presets (Only for Teacher) */}
      {!readOnly && (
        <div className="bg-purple-50/60 p-4 rounded-2xl border border-purple-100 flex flex-wrap items-center gap-2 print:hidden">
          <span className="text-xs font-bold text-purple-900 flex items-center gap-1.5 mr-2">
            <Sparkles size={14} className="text-purple-600" />
            {selectedDay} Gününe Hızlı Rutin Ekle:
          </span>
          <button
            onClick={() => addRoutinePreset('20 Paragraf Sorusu', 20)}
            className="px-3 py-1.5 bg-white border border-purple-200 text-purple-800 rounded-xl text-xs font-bold hover:bg-purple-100 transition-colors cursor-pointer shadow-2xs"
          >
            + 20 Paragraf
          </button>
          <button
            onClick={() => addRoutinePreset('30 Paragraf Sorusu', 30)}
            className="px-3 py-1.5 bg-white border border-purple-200 text-purple-800 rounded-xl text-xs font-bold hover:bg-purple-100 transition-colors cursor-pointer shadow-2xs"
          >
            + 30 Paragraf
          </button>
          <button
            onClick={() => addRoutinePreset('10 Problem Sorusu', 10)}
            className="px-3 py-1.5 bg-white border border-purple-200 text-purple-800 rounded-xl text-xs font-bold hover:bg-purple-100 transition-colors cursor-pointer shadow-2xs"
          >
            + 10 Problem
          </button>
          <button
            onClick={() => addRoutinePreset('15 Geometri Sorusu', 15)}
            className="px-3 py-1.5 bg-white border border-purple-200 text-purple-800 rounded-xl text-xs font-bold hover:bg-purple-100 transition-colors cursor-pointer shadow-2xs"
          >
            + 15 Geometri
          </button>
          <button
            onClick={() => addRoutinePreset('Haftalık Branş Denemesi', 40)}
            className="px-3 py-1.5 bg-white border border-purple-200 text-purple-800 rounded-xl text-xs font-bold hover:bg-purple-100 transition-colors cursor-pointer shadow-2xs"
          >
            + Branş Denemesi
          </button>
        </div>
      )}

      {/* Day Selector Pills for Mobile / Filter (Hidden on Print) */}
      {planView === 'schedule' && (
      <div className="bg-white p-2.5 rounded-2xl border border-gray-100 shadow-sm overflow-x-auto scrollbar-hide flex gap-2 print:hidden">
        {DAYS.map(day => {
          const dayItems = items.filter(it => it.day === day);
          const isSelected = selectedDay === day;
          return (
            <button
              key={day}
              onClick={() => setSelectedDay(day)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-2 cursor-pointer ${
                isSelected
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-600/20'
                  : 'bg-gray-50 hover:bg-gray-100 text-gray-700'
              }`}
            >
              <span>{day}</span>
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-black ${
                isSelected ? 'bg-purple-800 text-purple-100' : 'bg-gray-200 text-gray-600'
              }`}>
                {dayItems.length}
              </span>
            </button>
          );
        })}
      </div>
      )}

      {/* 7-DAY WEEKLY SCHEDULE GRID (Screen & Print Friendly) */}
      <div className={`${planView === 'completed' ? 'hidden print:block' : ''} bg-white rounded-3xl p-6 sm:p-8 border border-gray-100 shadow-sm space-y-6 print:shadow-none print:border-none print:p-0`}>
        {/* Header visible ONLY when printing */}
        <div className="hidden print:block text-center border-b-2 border-gray-900 pb-4 mb-6">
          <h1 className="text-2xl font-black text-gray-900">MaarifMerkezi.Com - Pusula Öğrenci Koçluk Sistemi</h1>
          <h2 className="text-lg font-bold text-gray-700 mt-1">Haftalık Bireysel Çalışma ve Takip Programı</h2>
          <div className="flex justify-center gap-6 mt-2 text-xs font-semibold text-gray-600">
            <span>Öğrenci: <b className="text-black font-bold">{profile.studentName}</b></span>
            <span>Sınıf: <b className="text-black font-bold">{profile.className}</b></span>
            <span>Hedef: <b className="text-black font-bold">{profile.targetSchool || '-'}</b></span>
            <span>Tarih: <b className="text-black font-bold">{new Date().toLocaleDateString('tr-TR')}</b></span>
          </div>
        </div>

        {items.length === 0 && (
          <EmptyState
            icon={<Calendar size={22} />}
            title="Henüz haftalık çalışma planı oluşturulmadı"
            description={
              readOnly
                ? 'Koçunuz haftalık çalışma görevlerinizi eklediğinde 7 günlük programınız burada görünecektir.'
                : 'Hızlı rutin kısayollarını kullanarak veya yeni görev ekleyerek öğrencinin haftalık çalışma programını oluşturabilirsiniz.'
            }
            actionLabel={!readOnly ? 'İlk Görevi Ekle' : undefined}
            onAction={!readOnly ? () => setShowAddModal(true) : undefined}
            actionIcon={<Plus size={14} />}
            accent="purple"
            className="print:hidden"
          />
        )}

        {/* 7 Columns: Pazartesi to Pazar */}
        <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 gap-3.5 print:grid-cols-7 print:gap-2 ${items.length === 0 ? 'hidden print:grid' : ''}`}>
          {DAYS.map(day => {
            const dayItems = items.filter(it => it.day === day);
            const isToday = selectedDay === day;

            return (
              <div 
                key={day} 
                className={`flex flex-col rounded-2xl border transition-all ${
                  isToday 
                    ? 'border-purple-500 bg-purple-50/20' 
                    : 'border-gray-200/80 bg-gray-50/50'
                } print:border-gray-400 print:bg-white`}
              >
                {/* Day Header */}
                <div className={`p-3 rounded-t-2xl font-black text-xs text-center border-b flex items-center justify-between ${
                  isToday 
                    ? 'bg-purple-600 text-white border-purple-600' 
                    : 'bg-gray-100 text-gray-800 border-gray-200'
                } print:bg-gray-200 print:text-black print:border-gray-400`}>
                  <span>{day}</span>
                  <span className="text-[10px] opacity-80">{dayItems.length}</span>
                </div>

                {/* Items container */}
                <div className="p-2.5 flex-1 space-y-2 min-h-[160px] print:min-h-[120px]">
                  {dayItems.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-[11px] text-gray-400 italic py-6 print:hidden">
                      Görev yok
                    </div>
                  ) : (
                    dayItems.map(item => (
                      <div 
                        key={item.id}
                        onClick={() => !readOnly && setEditingItem({ ...item })}
                        className={`p-2.5 rounded-xl border text-xs transition-all ${
                          !readOnly ? 'cursor-pointer' : ''
                        } ${
                          item.completed 
                            ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900 line-through opacity-75' 
                            : 'bg-white border-gray-200 shadow-2xs hover:border-purple-400'
                        } print:border-gray-300`}
                        title={!readOnly ? 'Dersi, konuyu veya soru sayısını düzenlemek için tıklayın' : undefined}
                      >
                        <div className="flex items-start justify-between gap-1">
                          <span className={`text-[10px] font-black uppercase px-1.5 py-0.5 rounded ${
                            item.type === 'routine' 
                              ? 'bg-blue-50 text-blue-700' 
                              : item.type === 'exam'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-purple-50 text-purple-800'
                          }`}>
                            {item.subject}
                          </span>
                          {!readOnly && (
                            <div className="flex items-center gap-1 print:hidden" onClick={(e) => e.stopPropagation()}>
                              <button
                                onClick={() => setEditingItem({ ...item })}
                                className="text-gray-400 hover:text-purple-600 text-[10px] font-bold px-1 cursor-pointer"
                                title="Görevi Düzenle"
                              >
                                ✎
                              </button>
                              <button
                                onClick={() => handleDeleteItem(item.id)}
                                className="text-gray-300 hover:text-red-600 cursor-pointer"
                                title="Sil"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="font-bold text-gray-900 mt-1 leading-tight">
                          {item.topic}
                        </div>

                        <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-gray-100" onClick={(e) => e.stopPropagation()}>
                          {item.targetCount ? (
                            <span className="text-[10px] font-extrabold text-purple-700">
                              🎯 {item.targetCount} Soru
                            </span>
                          ) : <span />}

                          {canToggleCompletion ? (
                            <button
                              type="button"
                              disabled={savingItemId === item.id}
                              onClick={() => handleToggleComplete(item.id)}
                              className={`inline-flex items-center gap-1 rounded-md transition-colors print:border print:border-black cursor-pointer disabled:opacity-50 ${
                                isStudent
                                  ? item.completed
                                    ? 'px-2 py-0.5 text-[10px] font-black bg-emerald-600 text-white'
                                    : 'px-2 py-0.5 text-[10px] font-bold bg-purple-50 hover:bg-emerald-600 hover:text-white text-purple-700 border border-purple-200/80'
                                  : item.completed
                                    ? 'w-5 h-5 justify-center bg-emerald-600 text-white'
                                    : 'w-5 h-5 justify-center bg-gray-100 hover:bg-gray-200 text-gray-400'
                              }`}
                              title={item.completed ? 'Tamamlandı olarak işaretli (geri almak için tıklayın)' : 'Tamamladım olarak işaretle'}
                            >
                              <Check size={isStudent ? 11 : 12} strokeWidth={3} className={!item.completed && !isStudent ? 'opacity-0' : ''} />
                              {isStudent && <span>{item.completed ? 'Tamamlandı' : 'Tamamladım'}</span>}
                            </button>
                          ) : (
                            <div
                              className={`w-5 h-5 rounded-md flex items-center justify-center print:border print:border-black ${
                                item.completed
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-gray-100 text-gray-400 border border-gray-200'
                              }`}
                              title={item.completed ? 'Tamamlandı' : 'Bekliyor'}
                            >
                              {item.completed && <Check size={12} strokeWidth={3} />}
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Add shortcut at bottom of column */}
                {!readOnly && (
                  <div className="p-2 border-t border-gray-200/60 print:hidden">
                    <button
                      onClick={() => {
                        setSelectedDay(day);
                        setShowAddModal(true);
                      }}
                      className="w-full py-1 text-[11px] font-bold text-purple-700 hover:bg-purple-100/60 rounded-lg transition-colors flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Plus size={12} /> Ekle
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Notes & Motivation for Print */}
        <div className="hidden print:block border-t border-gray-300 pt-4 mt-6 text-xs text-gray-700">
          <div className="grid grid-cols-2 gap-4">
            <div className="border border-gray-300 p-3 rounded-lg h-24">
              <b>Koçun Notu &amp; Motivasyon:</b>
            </div>
            <div className="border border-gray-300 p-3 rounded-lg h-24">
              <b>Öğrencinin Haftalık Değerlendirmesi:</b>
            </div>
          </div>
        </div>
      </div>

      {/* Modal: Görev Ekle */}
      {showAddModal && (
        <ModalBackdrop onClose={handleCloseModal} className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[90dvh] overflow-y-auto p-6 sm:p-8 space-y-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 pb-4">
              <div>
                <h3 className="text-xl font-black text-gray-900 flex items-center gap-2">
                  <Plus size={20} className="text-purple-600" />
                  {selectedDay} Gününe Görev Ekle
                </h3>
                <p className="text-xs font-semibold text-gray-400">
                  Çalışma görevi, rutin veya deneme sınavı planlayın.
                </p>
              </div>
              <button 
                onClick={handleCloseModal}
                className="min-w-[36px] min-h-[36px] w-9 h-9 rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200 flex items-center justify-center font-black cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={(e) => {
              handleAddItem(e);
              if (onCloseNewPlanModal) onCloseNewPlanModal();
            }} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-700">Gün</label>
                <select 
                  value={selectedDay}
                  onChange={(e) => setSelectedDay(e.target.value as any)}
                  className="w-full bg-gray-50 border border-gray-200 p-2.5 rounded-xl text-xs font-bold outline-none"
                >
                  {DAYS.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-700">Görev Türü</label>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { id: 'study', label: 'Ders' },
                    { id: 'routine', label: 'Rutin' },
                    { id: 'exam', label: 'Deneme' },
                    { id: 'custom', label: 'Özel' }
                  ].map(t => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTaskType(t.id as any)}
                      className={`py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        taskType === t.id ? 'bg-purple-600 text-white shadow-xs' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {taskType === 'study' ? (
                <>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-700">Ders</label>
                    <select 
                      value={taskSubject}
                      onChange={(e) => setTaskSubject(e.target.value)}
                      className="w-full bg-gray-50 border border-gray-200 p-2.5 rounded-xl text-xs font-bold outline-none"
                    >
                      {['Matematik', 'Geometri', 'Türkçe', 'Edebiyat', 'Fizik', 'Kimya', 'Biyoloji', 'Tarih', 'Coğrafya', 'Felsefe', 'Din Kültürü', 'İngilizce'].map(s => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-700">Konu Adı &amp; Kaynak</label>
                    <input 
                      type="text"
                      required
                      value={taskTopic}
                      onChange={(e) => setTaskTopic(e.target.value)}
                      placeholder="Örn: Fonksiyonlar (3D Soru Bankası Test 1-4)"
                      className="w-full bg-gray-50 border border-gray-200 p-2.5 rounded-xl text-xs font-bold outline-none focus:border-purple-500"
                    />
                  </div>
                </>
              ) : (
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700">Görev Açıklaması</label>
                  <input 
                    type="text"
                    required
                    value={customText}
                    onChange={(e) => setCustomText(e.target.value)}
                    placeholder="Örn: 30 Paragraf Sorusu veya Kitap Okuma"
                    className="w-full bg-gray-50 border border-gray-200 p-2.5 rounded-xl text-xs font-bold outline-none focus:border-purple-500"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-700">Hedef Soru Sayısı</label>
                <input 
                  type="number"
                  min="0"
                  step="5"
                  value={taskTargetCount}
                  onChange={(e) => setTaskTargetCount(parseInt(e.target.value) || 0)}
                  className="w-full bg-gray-50 border border-gray-200 p-2.5 rounded-xl text-xs font-bold outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <button 
                  type="button"
                  onClick={handleCloseModal}
                  className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Vazgeç
                </button>
                <button 
                  type="submit"
                  className="px-6 py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer"
                >
                  Görev Ekle
                </button>
              </div>
            </form>
          </div>
        </ModalBackdrop>
      )}

      {/* Modal: Mevcut Görevi Düzenle (Ders, Konu, Soru Sayısı, Gün) */}
      {editingItem && !readOnly && (
        <ModalBackdrop
          onClose={() => setEditingItem(null)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
        >
          <div
            className="bg-white rounded-3xl max-w-lg w-full max-h-[90dvh] overflow-y-auto p-6 sm:p-8 space-y-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-gray-100 pb-4">
              <div>
                <h3 className="text-xl font-black text-gray-900">
                  Çalışma Planı Görevini Güncelle
                </h3>
                <p className="text-xs font-semibold text-gray-400">
                  Görevin gününü, dersini, konusunu ve hedef soru sayısını güncelleyin.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="min-w-[36px] min-h-[36px] w-9 h-9 rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200 flex items-center justify-center font-black cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEditedItem} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700">Gün</label>
                  <select
                    value={editingItem.day}
                    onChange={(e) => setEditingItem({ ...editingItem, day: e.target.value as any })}
                    className="w-full bg-gray-50 border border-gray-200 p-2.5 rounded-xl text-xs font-bold outline-none focus:border-purple-500"
                  >
                    {DAYS.map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700">Hedef Soru Sayısı</label>
                  <input
                    type="number"
                    min="0"
                    step="5"
                    value={editingItem.targetCount ?? 0}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        targetCount: Math.max(0, parseInt(e.target.value, 10) || 0)
                      })
                    }
                    className="w-full bg-gray-50 border border-gray-200 p-2.5 rounded-xl text-xs font-black text-purple-900 outline-none focus:border-purple-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-700">Ders Adı</label>
                <input
                  type="text"
                  required
                  value={editingItem.subject}
                  onChange={(e) => setEditingItem({ ...editingItem, subject: e.target.value })}
                  placeholder="Örn: Türkçe, Matematik, İngilizce..."
                  className="w-full bg-gray-50 border border-gray-200 p-2.5 rounded-xl text-xs font-bold outline-none focus:border-purple-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-700">Konu / Kazanım Açıklaması</label>
                <textarea
                  rows={3}
                  required
                  value={editingItem.topic}
                  onChange={(e) => setEditingItem({ ...editingItem, topic: e.target.value })}
                  placeholder="Konu veya kazanım açıklaması..."
                  className="w-full bg-gray-50 border border-gray-200 p-2.5 rounded-xl text-xs font-bold outline-none focus:border-purple-500 resize-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer"
                >
                  Değişiklikleri Kaydet
                </button>
              </div>
            </form>
          </div>
        </ModalBackdrop>
      )}
    </div>
  );
};
