import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Save,
  Sparkles,
  Target
} from 'lucide-react';
import {
  TALEBE_MODULES,
  TALEBE_SCALE_META,
  TalebeScaleScore,
  TalebeStudentRecord,
  TalebeTaskId,
  calculateTalebeMetrics,
  computeDimensionSummary,
  formatTrScore,
  resolveTalebeDimensions,
  resolveTalebeTasks
} from '../../data/talebeProfiliData';
import {
  createEmptyTalebeRecord,
  loadLocalTalebeMap,
  saveStudentTalebeSelfEvaluation,
  subscribeStudentTalebeRecord
} from '../../utils/talebeProfiliService';

interface TalebeProfiliStudentPanelProps {
  state: any;
  actions: any;
}

export const TalebeProfiliStudentPanel: React.FC<TalebeProfiliStudentPanelProps> = ({
  state,
  actions
}) => {
  const activeSchoolId: string = state?.activeSchoolId || 'default';
  const currentUser = state?.currentUser || {};
  const studentName: string = currentUser.name || currentUser.username || 'Öğrenci';
  const studentClass: string = currentUser.classLevel || state?.selectedClass || '';
  const studentId: string | undefined = currentUser.id;

  const [record, setRecord] = useState<TalebeStudentRecord>(() => {
    const localMap = loadLocalTalebeMap(activeSchoolId);
    const match = Object.values(localMap).find(
      (r) => r.studentName === studentName || (studentId && r.studentId === studentId)
    );
    return match || createEmptyTalebeRecord(studentName, studentClass, studentId);
  });

  const [draftScores, setDraftScores] = useState<Partial<Record<TalebeTaskId, TalebeScaleScore>>>(
    () => record.studentTaskScores || {}
  );
  const [draftNote, setDraftNote] = useState<string>(() => record.studentNote || '');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const unsub = subscribeStudentTalebeRecord(
      activeSchoolId,
      studentName,
      studentClass,
      studentId,
      (remote) => {
        setRecord(remote);
        setDraftScores((prev) => (hasUnsavedChanges ? prev : remote.studentTaskScores || {}));
        setDraftNote((prev) => (hasUnsavedChanges ? prev : remote.studentNote || ''));
      }
    );
    return () => unsub();
  }, [activeSchoolId, studentName, studentClass, studentId]);

  const tpSettings = state?.arifModuleSettings?.talebeProfili;
  const activeTasks = useMemo(() => resolveTalebeTasks(tpSettings?.tasks), [tpSettings?.tasks]);
  const activeDimensions = useMemo(
    () => resolveTalebeDimensions(tpSettings?.dimensionWeights),
    [tpSettings?.dimensionWeights]
  );
  const studentWeightPct = tpSettings?.stakeholderWeights?.student ?? 20;
  const halisMin = tpSettings?.thresholds?.halisMin ?? 2.5;
  const gelismekteMin = tpSettings?.thresholds?.gelismekteMin ?? 1.75;
  const calcOptions = useMemo(
    () =>
      tpSettings
        ? {
            dimensionWeights: tpSettings.dimensionWeights,
            stakeholderWeights: tpSettings.stakeholderWeights,
            thresholds: tpSettings.thresholds
          }
        : undefined,
    [tpSettings]
  );

  const draftSelfSummary = useMemo(
    () => computeDimensionSummary(draftScores, tpSettings?.dimensionWeights),
    [draftScores, tpSettings?.dimensionWeights]
  );

  // Live preview of combined 360° profile incorporating current draft self-evaluation
  const liveMetrics = useMemo(
    () =>
      calculateTalebeMetrics(
        {
          ...record,
          studentTaskScores: draftScores,
          studentSelfScore: draftSelfSummary.weightedAvg
        },
        calcOptions
      ),
    [record, draftScores, draftSelfSummary.weightedAvg, calcOptions]
  );

  const handleSelectTaskScore = (taskId: TalebeTaskId, score: TalebeScaleScore) => {
    setDraftScores((prev) => ({
      ...prev,
      [taskId]: score
    }));
    setHasUnsavedChanges(true);
  };

  const handleSaveSelfEvaluation = async () => {
    if (draftSelfSummary.ratedCount === 0) {
      actions?.showToast?.('Kaydetmeden önce en az bir görevde öz değerlendirme puanı (1–3) seçin.', 'warning');
      return;
    }
    setIsSaving(true);
    const { ok, computedSelfScore } = await saveStudentTalebeSelfEvaluation(activeSchoolId, {
      studentName,
      className: studentClass,
      studentId,
      studentTaskScores: draftScores,
      studentNote: draftNote
    });
    setIsSaving(false);

    if (ok) {
      setHasUnsavedChanges(false);
      setRecord((prev) => ({
        ...prev,
        studentTaskScores: draftScores,
        studentSelfScore: computedSelfScore,
        studentNote: draftNote,
        studentUpdatedAt: new Date().toISOString()
      }));
      actions?.showToast?.(
        `Öz değerlendirmen kaydedildi (${formatTrScore(computedSelfScore)} / 3,00) ve öğretmeninin 360° çizelgesine yansıdı.`,
        'success'
      );
    } else {
      actions?.showToast?.('Öz değerlendirme kaydedilirken bir hata oluştu.', 'error');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6 animate-in fade-in duration-300">
      {/* Top Hero & 360° Profile Summary */}
      <div className="bg-white rounded-3xl border border-gray-200 p-6 sm:p-8 shadow-2xs space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-blue-700">
              <Award size={15} />
              <span>ARİF · 8 Haftalık Talebe Ruhunu İnşa</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-gray-900">
              Talebe Profilim &amp; Öz Değerlendirme
            </h1>
            <p className="text-sm text-gray-500 max-w-2xl">
              8 hafta boyunca 15 somut görevi takip et, her görevde kendini 1–3 arasında dürüstçe değerlendir. İşaretlediğin puanlar öğretmeninin 360° değerlendirmesindeki %{studentWeightPct} öz değerlendirme sütununa otomatik yansır.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleSaveSelfEvaluation}
              disabled={isSaving}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold transition-all cursor-pointer shadow-xs disabled:opacity-60 whitespace-nowrap"
            >
              <Save size={16} />
              <span>{isSaving ? 'Kaydediliyor...' : 'Öz Değerlendirmeyi Kaydet'}</span>
            </button>
          </div>
        </div>

        {/* 4 Clean KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-gray-100">
          <div className="rounded-2xl bg-slate-50 border border-gray-200/80 p-4 space-y-1">
            <div className="text-xs font-semibold text-gray-500">Öz Değerlendirme Puanın (%{studentWeightPct})</div>
            <div className="text-2xl font-black text-blue-700 tabular-nums">
              {formatTrScore(draftSelfSummary.weightedAvg)}
              <span className="text-xs font-bold text-gray-400"> / 3,00</span>
            </div>
            <div className="text-[11px] font-semibold text-gray-500 tabular-nums">
              {draftSelfSummary.ratedCount} / 15 görev işaretlendi
            </div>
          </div>

          <div className="rounded-2xl bg-slate-50 border border-gray-200/80 p-4 space-y-1">
            <div className="text-xs font-semibold text-gray-500">360° Ağırlıklı Talebe Puanın</div>
            <div className="text-2xl font-black text-gray-900 tabular-nums">
              {formatTrScore(liveMetrics.weightedScore)}
              <span className="text-xs font-bold text-gray-400"> / 3,00</span>
            </div>
            <div className="text-[11px] font-semibold text-gray-500 tabular-nums">
              Öğrt. {formatTrScore(liveMetrics.teacherAvg)} · Veli {formatTrScore(liveMetrics.parentScoreRaw)}
            </div>
          </div>

          <div className={`rounded-2xl border p-4 space-y-1 col-span-2 ${liveMetrics.level.surfaceClass}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-gray-600">Güncel Talebe Düzeyin</span>
              <span className="text-[11px] font-bold text-gray-500 tabular-nums">
                {liveMetrics.level.rangeText}
              </span>
            </div>
            <div className={`text-lg font-black ${liveMetrics.level.textClass}`}>
              {liveMetrics.level.label}
            </div>
            <div className="text-xs text-gray-700 leading-snug">
              <strong>Odak Hedefi:</strong> {liveMetrics.level.actionTitle}
            </div>
          </div>
        </div>

        {/* 6 Dimension Self-Evaluation Mini Bars */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {activeDimensions.map((dim) => {
            const val = draftSelfSummary.dimensions[dim.id];
            const pct = val !== null ? Math.round((val / 3) * 100) : 0;
            const barCls =
              val === null
                ? 'bg-gray-200'
                : val >= halisMin
                ? 'bg-emerald-500'
                : val >= gelismekteMin
                ? 'bg-amber-500'
                : 'bg-rose-500';
            return (
              <div key={dim.id} className="rounded-2xl border border-gray-200 p-3 space-y-1.5 bg-white">
                <div className="flex items-center justify-between text-[11px] font-extrabold text-gray-800">
                  <span>{dim.id}</span>
                  <span className="text-gray-400 tabular-nums">%{dim.weightPercent}</span>
                </div>
                <div className="text-[11px] text-gray-500 truncate" title={dim.title}>
                  {dim.title}
                </div>
                <div className="flex items-center justify-between text-xs font-black text-gray-900 tabular-nums">
                  <span>{formatTrScore(val)}</span>
                </div>
                <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full transition-all ${barCls}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Rubric Scale Quick Legend */}
      <div className="bg-white rounded-2xl border border-gray-200 px-5 py-3.5 shadow-2xs flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="font-bold text-gray-800 flex items-center gap-2">
          <Target size={15} className="text-blue-600" />
          <span>Kendini Nasıl Puanlamalısın?</span>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-gray-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            <strong className="text-rose-800">1: Başlangıç</strong> (Henüz düzenli yapamıyorum)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            <strong className="text-amber-900">2: Gelişmekte</strong> (Bazen uyguluyorum, gelişiyorum)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <strong className="text-emerald-800">3: Halis Talebe</strong> (Düzenli alışkanlık haline getirdim)
          </span>
        </div>
      </div>

      {/* 4 Modules & 15 Tasks Interactive Self-Evaluation Board */}
      <div className="space-y-5">
        {TALEBE_MODULES.map((mod) => {
          const modTasks = activeTasks.filter((t) => t.moduleId === mod.id);
          const doneInMod = modTasks.filter((t) => Boolean(draftScores[t.id])).length;
          return (
            <div
              key={mod.id}
              className="bg-white rounded-3xl border border-gray-200 shadow-2xs overflow-hidden"
            >
              <div className={`px-6 py-4 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${mod.headerBg}`}>
                <div>
                  <div className="text-xs font-bold opacity-80">{mod.weeksLabel}</div>
                  <h2 className="text-base sm:text-lg font-black tracking-tight">{mod.title}</h2>
                  <p className="text-xs opacity-85 mt-0.5">{mod.description}</p>
                </div>
                <div className="text-xs font-extrabold tabular-nums shrink-0">
                  {doneInMod}/{modTasks.length} görev puanlandı
                </div>
              </div>

              <div className="divide-y divide-gray-100">
                {modTasks.map((task) => {
                  const picked = draftScores[task.id];
                  const teacherScore = record.teacherTaskScores?.[task.id];
                  return (
                    <div
                      key={task.id}
                      className="px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/50 transition-colors"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`px-2 py-0.5 rounded-lg border text-[11px] font-black tabular-nums ${mod.accentBg} ${mod.accentText} ${mod.accentBorder}`}>
                            {task.id} · {task.weekLabel}
                          </span>
                          <span className="text-[11px] font-semibold text-gray-400">
                            Boyut: {task.dimensionId}
                          </span>
                          {teacherScore && (
                            <span className="text-[11px] font-bold text-gray-500">
                              · Öğretmen Gözlemi: {TALEBE_SCALE_META[teacherScore].shortLabel}
                            </span>
                          )}
                        </div>
                        <div className="text-sm font-bold text-gray-900 leading-snug">
                          {task.title}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {([1, 2, 3] as TalebeScaleScore[]).map((sc) => {
                          const meta = TALEBE_SCALE_META[sc];
                          const isSelected = picked === sc;
                          return (
                            <button
                              key={sc}
                              type="button"
                              onClick={() => handleSelectTaskScore(task.id, sc)}
                              className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                                isSelected
                                  ? meta.activeBtnClass
                                  : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50 hover:text-gray-900'
                              }`}
                            >
                              {sc} · {meta.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Personal Reflection Note & Bottom Save Action */}
      <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-2xs space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-gray-900 flex items-center gap-2">
              <ClipboardCheck size={17} className="text-blue-600" />
              <span>Haftalık Kendime Notum &amp; Hedefim</span>
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Hangi görevde zorlandığını veya gelecek hafta neyi iyileştirmek istediğini kısaca yazabilirsin.
            </p>
          </div>
          {hasUnsavedChanges && (
            <span className="text-xs font-bold text-amber-700">Kaydedilmemiş değişiklik var</span>
          )}
        </div>

        <textarea
          rows={3}
          value={draftNote}
          onChange={(e) => {
            setDraftNote(e.target.value);
            setHasUnsavedChanges(true);
          }}
          placeholder="Örn: Bu hafta G8 görevinde yapamadığım matematik sorularını hocama sordum; gelecek hafta kütüphane saatimi artıracağım..."
          className="w-full px-4 py-3 rounded-2xl border border-gray-200 text-sm font-medium text-gray-800 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 resize-none"
        />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="text-xs text-gray-500 flex items-center gap-1.5">
            <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
            <span>
              {record.studentUpdatedAt
                ? `Son kayıt: ${new Date(record.studentUpdatedAt).toLocaleString('tr-TR', {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}`
                : 'Henüz kayıt gönderilmedi'}
            </span>
          </div>

          <button
            type="button"
            onClick={handleSaveSelfEvaluation}
            disabled={isSaving}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold transition-all cursor-pointer shadow-xs disabled:opacity-60"
          >
            <Save size={16} />
            <span>{isSaving ? 'Kaydediliyor...' : 'Öz Değerlendirmeyi Kaydet'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
