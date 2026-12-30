import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  HeartHandshake,
  MessageSquare,
  Save,
  ShieldAlert,
  Sparkles
} from 'lucide-react';
import {
  MAX_ACTIVE_YASAM_GOALS,
  STUDENT_DAILY_STATUS_META,
  StudentDailyCheckStatus,
  YASAM_CATEGORIES,
  YASAM_COMPETENCIES,
  YasamActiveGoal,
  YasamStudentRecord,
  formatShortTrDate,
  getLast7DaysList,
  getTodayIsoDate,
  getYasamGoalSourceLabel,
  getYasamGoalSourceRole,
  isCompetencyPekistirildi
} from '../../data/yasamBecerileriData';
import {
  createEmptyYasamStudentRecord,
  findYasamStudentRecord,
  loadLocalYasamMap,
  saveStudentYasamDailyCheckIn,
  subscribeStudentYasamRecord
} from '../../utils/yasamBecerileriService';
import { resolveAllYasamCompetenciesWithOverrides } from '../../utils/arifModuleSettingsService';

interface YasamBecerileriStudentPanelProps {
  state: any;
  actions: any;
}

export const YasamBecerileriStudentPanel: React.FC<YasamBecerileriStudentPanelProps> = ({
  state,
  actions
}) => {
  const activeSchoolId: string = state?.activeSchoolId || 'default';
  const currentUser = state?.currentUser || {};
  const studentName: string = currentUser.name || currentUser.username || 'Öğrenci';
  const studentClass: string = currentUser.classLevel || state?.selectedClass || '';
  const studentId: string | undefined = currentUser.id;

  const [record, setRecord] = useState<YasamStudentRecord>(() => {
    const localMap = loadLocalYasamMap(activeSchoolId);
    const match = findYasamStudentRecord(localMap, studentName, studentId);
    return match || createEmptyYasamStudentRecord(studentName, studentClass, studentId);
  });

  const todayIso = getTodayIsoDate();
  const last7Days = useMemo(() => getLast7DaysList(), []);

  // Selected date per goal (defaults to today)
  const [selectedDates, setSelectedDates] = useState<Record<string, string>>({});
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<string, string>>({});
  const [savingGoalId, setSavingGoalId] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeStudentYasamRecord(
      activeSchoolId,
      studentName,
      studentClass,
      studentId,
      (remote) => {
        setRecord(remote);
      }
    );
    return () => unsub();
  }, [activeSchoolId, studentName, studentClass, studentId]);

  const ybSettings = state?.arifModuleSettings?.yasamBecerileri;
  const maxActiveGoals = ybSettings?.maxActiveGoals ?? MAX_ACTIVE_YASAM_GOALS;
  const allCompetencies = useMemo(
    () => resolveAllYasamCompetenciesWithOverrides(ybSettings),
    [ybSettings]
  );

  const pekistirildiCompetencies = useMemo(() => {
    return Object.values(record.observations || {})
      .filter((obs) => isCompetencyPekistirildi(obs))
      .map((obs) => allCompetencies.find((c) => c.id === obs.competencyId))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
  }, [record.observations, allCompetencies]);

  const getActiveDateForGoal = (goalId: string) => selectedDates[goalId] || todayIso;

  const handleSaveDailyCheck = async (
    goal: YasamActiveGoal,
    status: StudentDailyCheckStatus,
    explicitFeedback?: string
  ) => {
    const dateStr = getActiveDateForGoal(goal.id);
    const draftKey = `${goal.id}_${dateStr}`;
    const existingEntry = record.studentCheckIns?.[goal.id]?.[dateStr];
    const feedback =
      explicitFeedback !== undefined
        ? explicitFeedback
        : feedbackDrafts[draftKey] !== undefined
        ? feedbackDrafts[draftKey]
        : existingEntry?.feedback || '';

    setSavingGoalId(goal.id);
    // Optimistic update
    const nextCheckIns = {
      ...(record.studentCheckIns || {}),
      [goal.id]: {
        ...(record.studentCheckIns?.[goal.id] || {}),
        [dateStr]: {
          date: dateStr,
          status,
          feedback: feedback.trim(),
          updatedAt: new Date().toISOString()
        }
      }
    };
    setRecord((prev) => ({
      ...prev,
      studentCheckIns: nextCheckIns
    }));

    const ok = await saveStudentYasamDailyCheckIn(activeSchoolId, {
      studentName,
      className: studentClass,
      studentId,
      goalId: goal.id,
      dateStr,
      status,
      feedback: feedback.trim(),
      existingCheckIns: record.studentCheckIns || {}
    });

    setSavingGoalId((curr) => (curr === goal.id ? null : curr));
    if (ok) {
      actions?.showToast?.(
        `${formatShortTrDate(dateStr)} için "${STUDENT_DAILY_STATUS_META[status].label}" kaydın iletildi.`,
        'success'
      );
    } else {
      actions?.showToast?.('Günlük kayıt gönderilirken bağlantı sorunu oluştu.', 'error');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6 animate-in fade-in duration-300">
      {/* Calm Encouraging Header — Zero Scores, Zero Rankings */}
      <div className="bg-white rounded-3xl border border-gray-200 p-6 sm:p-8 shadow-2xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-blue-700">
              <HeartHandshake size={16} />
              <span>ARİF · Yaşam Becerileri Günlük Mikro Görevlerim</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-gray-900">
              Günlük Yaşam Becerileri Takibim
            </h1>
            <p className="text-sm text-gray-500 max-w-2xl">
              Burada not veya sıralama yok. Sana özel seçilen en fazla {maxActiveGoals} küçük adımı günde 5–15 dakika deneyip “Yaptım”, “Destekle yaptım” ya da “Yapamadım” diye işaretlemen yeterli.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-gray-600 tabular-nums shrink-0">
            <span>
              Aktif Hedefin:{' '}
              <strong className="text-blue-700">
                {record.activeGoals.length} / {maxActiveGoals}
              </strong>
            </span>
            <span aria-hidden="true" className="text-gray-300">·</span>
            <span>
              Pekiştirildi:{' '}
              <strong className="text-emerald-700">{pekistirildiCompetencies.length} beceri</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Active Goals */}
      {record.activeGoals.length === 0 ? (
        <div className="bg-white rounded-3xl border border-gray-200 p-10 text-center space-y-3 shadow-2xs">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 border border-blue-200 flex items-center justify-center mx-auto">
            <Sparkles size={26} />
          </div>
          <h2 className="text-lg font-extrabold text-gray-900">
            Şu an atanmış aktif yaşam becerisi hedefin yok
          </h2>
          <p className="text-sm text-gray-500 max-w-md mx-auto leading-relaxed">
            Velin veya şube rehber öğretmenin seninle birlikte 1–{maxActiveGoals} küçük günlük hedef seçtiğinde görevlerin burada otomatik olarak görünecek.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {record.activeGoals.map((goal, idx) => {
            const catMeta = YASAM_CATEGORIES.find((c) => c.id === goal.categoryId);
            const activeDate = getActiveDateForGoal(goal.id);
            const draftKey = `${goal.id}_${activeDate}`;
            const goalCheckIns = record.studentCheckIns?.[goal.id] || {};
            const dayEntry = goalCheckIns[activeDate];
            const currentFeedback =
              feedbackDrafts[draftKey] !== undefined
                ? feedbackDrafts[draftKey]
                : dayEntry?.feedback || '';
            const isSaving = savingGoalId === goal.id;
            const sourceRole = getYasamGoalSourceRole(goal);
            const sourceLabel = getYasamGoalSourceLabel(goal);

            return (
              <div
                key={goal.id}
                className="bg-white rounded-3xl border border-gray-200 p-6 shadow-2xs space-y-5"
              >
                {/* Goal Header */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-gray-100">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-gray-500">
                      <span className="text-blue-700">Hedef {idx + 1}</span>
                      <span>·</span>
                      <span>{catMeta?.title}</span>
                      <span>·</span>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-lg border text-[11px] font-extrabold ${
                          sourceRole === 'parent'
                            ? 'bg-teal-50 text-teal-800 border-teal-200'
                            : 'bg-indigo-50 text-indigo-800 border-indigo-200'
                        }`}
                      >
                        {sourceLabel}
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock size={12} />
                        {goal.durationMinutes}
                      </span>
                    </div>
                    <h2 className="text-xl font-black text-gray-900">{goal.taskTitle}</h2>
                    <div className="text-xs font-semibold text-blue-700">
                      {goal.recommendationLabel}
                    </div>
                  </div>

                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-gray-200 text-xs font-bold text-gray-600 shrink-0 tabular-nums">
                    <Calendar size={13} />
                    <span>Haftalık Kontrol: {formatShortTrDate(goal.reviewReminderDate)}</span>
                  </div>
                </div>

                {/* Mandatory Safety & Adult Supervision Notice */}
                {goal.safetyNote && (
                  <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 flex items-start gap-3">
                    <ShieldAlert size={18} className="text-amber-700 shrink-0 mt-0.5" />
                    <p className="text-xs font-semibold text-amber-950 leading-relaxed">
                      {goal.safetyNote}
                    </p>
                  </div>
                )}

                {/* Steps List */}
                <div className="rounded-2xl bg-slate-50 border border-gray-200/80 p-4 space-y-2.5">
                  <div className="text-xs font-extrabold text-gray-900">Bugünkü Adımların</div>
                  <ul className="space-y-2 text-sm text-gray-800">
                    {goal.steps.map((step, sIdx) => (
                      <li key={sIdx} className="flex items-start gap-2.5 leading-relaxed">
                        <span className="w-6 h-6 rounded-lg bg-white border border-gray-200 text-blue-700 font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                          {sIdx + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Parent / Class Advisor Approval Note if present */}
                {goal.parentApprovalNote && (
                  <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 px-4 py-3 text-xs text-emerald-950 flex items-start gap-2.5">
                    <CheckCircle2 size={16} className="text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <strong className="font-extrabold">
                        {sourceRole === 'parent' ? 'Veli Onay Notu:' : 'Şube Rehber Öğretmeni Notu:'}
                      </strong>{' '}
                      {goal.parentApprovalNote}
                    </div>
                  </div>
                )}

                {/* 7-Day Selector + Today's Check-In */}
                <div className="space-y-4 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-extrabold text-gray-900">
                      Günlük İşaretleme ({formatShortTrDate(activeDate)})
                    </div>
                    <span className="text-[11px] font-semibold text-gray-500">
                      Son 7 günden bir günü seçebilirsin
                    </span>
                  </div>

                  {/* 7-Day Strip */}
                  <div className="grid grid-cols-7 gap-2">
                    {last7Days.map((day) => {
                      const entry = goalCheckIns[day.dateStr];
                      const meta = entry ? STUDENT_DAILY_STATUS_META[entry.status] : null;
                      const isSel = activeDate === day.dateStr;
                      return (
                        <button
                          key={day.dateStr}
                          type="button"
                          onClick={() =>
                            setSelectedDates((prev) => ({ ...prev, [goal.id]: day.dateStr }))
                          }
                          className={`rounded-xl border p-2 text-center transition-all cursor-pointer space-y-1 ${
                            isSel
                              ? 'border-blue-600 ring-2 ring-blue-500/20 bg-blue-50/40'
                              : meta
                              ? meta.badgeClass
                              : 'bg-white border-gray-200 hover:bg-gray-50'
                          }`}
                        >
                          <div className="text-[10px] font-bold text-gray-600">
                            {day.isToday ? 'Bugün' : `${day.dayShort} ${day.dayNum}`}
                          </div>
                          <div className="text-[10px] font-extrabold text-gray-900 truncate">
                            {meta ? meta.shortLabel : 'Seç'}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* 3 Action Status Buttons */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {(['yaptim', 'destekle_yaptim', 'yapamadim'] as StudentDailyCheckStatus[]).map(
                      (st) => {
                        const meta = STUDENT_DAILY_STATUS_META[st];
                        const isPicked = dayEntry?.status === st;
                        return (
                          <button
                            key={st}
                            type="button"
                            disabled={isSaving}
                            onClick={() => handleSaveDailyCheck(goal, st)}
                            className={`py-3 px-4 rounded-2xl border text-sm font-bold transition-all cursor-pointer ${
                              isPicked
                                ? meta.activeBtnClass
                                : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                            }`}
                          >
                            {meta.label}
                          </button>
                        );
                      }
                    )}
                  </div>

                  {/* Optional Short Daily Feedback */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    <div className="relative flex-1">
                      <MessageSquare size={14} className="absolute left-3.5 top-3 text-gray-400" />
                      <input
                        type="text"
                        value={currentFeedback}
                        onChange={(e) =>
                          setFeedbackDrafts((prev) => ({
                            ...prev,
                            [draftKey]: e.target.value
                          }))
                        }
                        placeholder="Kısa geri bildirim: Bugün nasıl geçti? (isteğe bağlı)"
                        className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-gray-200 text-xs font-medium text-gray-800 outline-none focus:border-blue-500"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={isSaving || !dayEntry?.status}
                      onClick={() =>
                        dayEntry?.status &&
                        handleSaveDailyCheck(goal, dayEntry.status, currentFeedback)
                      }
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
                    >
                      <Save size={14} />
                      <span>{isSaving ? 'Kaydediliyor...' : 'Notu Kaydet'}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pekiştirildi Milestones */}
      {pekistirildiCompetencies.length > 0 && (
        <div className="bg-white rounded-3xl border border-emerald-200 p-6 shadow-2xs space-y-3">
          <div className="flex items-center gap-2 text-sm font-extrabold text-emerald-900">
            <CheckCircle2 size={17} className="text-emerald-600" />
            <span>Pekiştirdiğin Yaşam Becerileri</span>
          </div>
          <p className="text-xs text-gray-600">
            Son 2 gözlemde bağımsız olarak sürdürdüğün becerilerin burada görünür:
          </p>
          <div className="flex flex-wrap gap-2">
            {pekistirildiCompetencies.map((comp) => (
              <span
                key={comp.id}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900"
              >
                <CheckCircle2 size={13} className="text-emerald-600" />
                {comp.title}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
