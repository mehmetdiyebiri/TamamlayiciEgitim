import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Info,
  LayoutGrid,
  Search,
  Table2,
  UserCheck,
  Users,
  X
} from 'lucide-react';
import {
  TALEBE_MODULES,
  TALEBE_SCALE_META,
  TalebeCalculatedMetrics,
  TalebeDimensionId,
  TalebeLevelId,
  TalebeScaleScore,
  TalebeStudentRecord,
  TalebeTaskId,
  calculateTalebeMetrics,
  formatTrScore,
  resolveTalebeDimensions,
  resolveTalebeLevels,
  resolveTalebeTasks,
  round2
} from '../../data/talebeProfiliData';
import {
  createEmptyTalebeRecord,
  findTalebeRecord,
  getTalebeStudentDocId,
  loadLocalTalebeMap,
  saveTeacherTalebeEvaluation,
  subscribeSchoolTalebeRecords
} from '../../utils/talebeProfiliService';
import { findStudentRecord, resolveStudentUserFromList } from '../../utils/studentIdentity';
import { PdfExportButton, PrintButton } from '../ui/ActionExportButton';
import { ModalBackdrop } from '../ui/Modals';

interface TalebeProfiliTeacherPanelProps {
  state: any;
  actions: any;
}

type TeacherSubView = 'matrix' | 'pano';

export const TalebeProfiliTeacherPanel: React.FC<TalebeProfiliTeacherPanelProps> = ({
  state,
  actions
}) => {
  const activeSchoolId: string = state?.activeSchoolId || 'default';
  const currentUser = state?.currentUser || {};
  const schoolName: string = state?.currentSchool?.name || 'MaarifMerkezi Okulu';
  const schoolPrincipal: string = state?.schoolPrincipal || '';
  const classAdvisors: Record<string, string> = state?.classAdvisors || {};

  // School-customized Talebe Profili settings (falls back cleanly to built-in defaults)
  const tpSettings = state?.arifModuleSettings?.talebeProfili;
  const activeTasks = useMemo(() => resolveTalebeTasks(tpSettings?.tasks), [tpSettings?.tasks]);
  const activeDimensions = useMemo(
    () => resolveTalebeDimensions(tpSettings?.dimensionWeights),
    [tpSettings?.dimensionWeights]
  );
  const activeLevels = useMemo(
    () => resolveTalebeLevels(tpSettings?.thresholds),
    [tpSettings?.thresholds]
  );
  const stakeholderWeights = useMemo(
    () => ({
      teacher: tpSettings?.stakeholderWeights?.teacher ?? 50,
      parent: tpSettings?.stakeholderWeights?.parent ?? 30,
      student: tpSettings?.stakeholderWeights?.student ?? 20
    }),
    [tpSettings?.stakeholderWeights]
  );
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
  const halisMin = tpSettings?.thresholds?.halisMin ?? 2.5;
  const gelismekteMin = tpSettings?.thresholds?.gelismekteMin ?? 1.75;

  // Resolve classes respecting academic year archive view if applicable
  const classesMap: Record<string, string[]> = useMemo(() => {
    if (
      state?.viewingAcademicYear &&
      state?.viewingAcademicYear !== state?.activeAcademicYear &&
      state?.academicArchives?.[state.viewingAcademicYear]?.classes
    ) {
      return state.academicArchives[state.viewingAcademicYear].classes || {};
    }
    return state?.classes || {};
  }, [state?.classes, state?.viewingAcademicYear, state?.activeAcademicYear, state?.academicArchives]);

  const orderedClassNames = useMemo(() => {
    const keys = Object.keys(classesMap).filter((k) => Array.isArray(classesMap[k]));
    const order: string[] = Array.isArray(state?.classOrder) ? state.classOrder : [];
    return [...keys].sort((a, b) => {
      const ia = order.indexOf(a);
      const ib = order.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b, 'tr-TR');
    });
  }, [classesMap, state?.classOrder]);

  const [selectedClass, setSelectedClass] = useState<string>(() => {
    if (state?.selectedClass && classesMap[state.selectedClass]) return state.selectedClass;
    return orderedClassNames[0] || '';
  });

  useEffect(() => {
    if (selectedClass && classesMap[selectedClass]) return;
    if (state?.selectedClass && classesMap[state.selectedClass]) {
      setSelectedClass(state.selectedClass);
    } else if (orderedClassNames.length > 0) {
      setSelectedClass(orderedClassNames[0]);
    }
  }, [classesMap, orderedClassNames, selectedClass, state?.selectedClass]);

  const [subView, setSubView] = useState<TeacherSubView>('matrix');
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<'all' | TalebeLevelId>('all');
  const [recordsMap, setRecordsMap] = useState<Record<string, TalebeStudentRecord>>(() =>
    loadLocalTalebeMap(activeSchoolId)
  );
  const [parentDrafts, setParentDrafts] = useState<Record<string, string>>({});
  const [savingStudentKey, setSavingStudentKey] = useState<string | null>(null);

  // Student Detail Evaluation Modal State
  const [detailStudentName, setDetailStudentName] = useState<string | null>(null);
  const [detailNoteDraft, setDetailNoteDraft] = useState<string>('');
  const [detailParentDraft, setDetailParentDraft] = useState<string>('');

  useEffect(() => {
    setRecordsMap(loadLocalTalebeMap(activeSchoolId));
    const unsub = subscribeSchoolTalebeRecords(activeSchoolId, (remoteMap) => {
      setRecordsMap(remoteMap);
    });
    return () => unsub();
  }, [activeSchoolId]);

  const studentsInClass: string[] = useMemo(() => {
    if (!selectedClass) return [];
    const list = classesMap[selectedClass] || [];
    return [...list].sort((a, b) => a.localeCompare(b, 'tr-TR'));
  }, [classesMap, selectedClass]);

  // Enriched rows for selected class
  const classRows = useMemo(() => {
    const usersList = Array.isArray(state?.users) ? state.users : [];
    return studentsInClass.map((studentName) => {
      const { studentId } = resolveStudentUserFromList(usersList, {
        studentName,
        className: selectedClass
      });
      const existingHit = findStudentRecord(recordsMap, {
        studentId,
        studentName,
        className: selectedClass
      });
      const existing = existingHit?.record || findTalebeRecord(recordsMap, studentName, studentId, selectedClass);
      const record = existing || createEmptyTalebeRecord(studentName, selectedClass, studentId || undefined);
      const metrics = calculateTalebeMetrics(record, calcOptions);
      return {
        studentName,
        studentId: studentId || record.studentId || '',
        docId: existingHit?.key || getTalebeStudentDocId(studentName, studentId || undefined, selectedClass),
        record,
        metrics
      };
    });
  }, [studentsInClass, recordsMap, selectedClass, state?.users, calcOptions]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    return classRows.filter((row) => {
      const matchSearch = !q || row.studentName.toLocaleLowerCase('tr-TR').includes(q);
      const matchLevel = levelFilter === 'all' || row.metrics.level.id === levelFilter;
      return matchSearch && matchLevel;
    });
  }, [classRows, searchQuery, levelFilter]);

  // Class-level aggregates (always computed across all students in the class)
  const classSummary = useMemo(() => {
    const taskAvgs: Record<TalebeTaskId, number | null> = {} as Record<TalebeTaskId, number | null>;
    activeTasks.forEach((t) => {
      const vals = classRows
        .map((r) => r.record.teacherTaskScores?.[t.id])
        .filter((v): v is TalebeScaleScore => v === 1 || v === 2 || v === 3);
      taskAvgs[t.id] = vals.length > 0 ? round2(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
    });

    const dimAvgs: Record<TalebeDimensionId, number | null> = {} as Record<TalebeDimensionId, number | null>;
    activeDimensions.forEach((d) => {
      const vals = classRows
        .map((r) => r.metrics.dimensions[d.id])
        .filter((v): v is number => typeof v === 'number');
      dimAvgs[d.id] = vals.length > 0 ? round2(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
    });

    const avgOf = (nums: (number | null)[]) => {
      const valid = nums.filter((v): v is number => typeof v === 'number');
      return valid.length > 0 ? round2(valid.reduce((a, b) => a + b, 0) / valid.length) : null;
    };

    const teacherAvg = avgOf(classRows.map((r) => r.metrics.teacherAvg));
    const parentAvg = avgOf(classRows.map((r) => r.metrics.parentScoreEffective));
    const studentAvg = avgOf(classRows.map((r) => r.metrics.studentScoreEffective));
    const weightedAvg = avgOf(classRows.map((r) => r.metrics.weightedScore));

    const counts: Record<TalebeLevelId, number> = {
      halis: classRows.filter((r) => r.metrics.level.id === 'halis').length,
      gelismekte: classRows.filter((r) => r.metrics.level.id === 'gelismekte').length,
      baslangic: classRows.filter((r) => r.metrics.level.id === 'baslangic').length,
      yok: classRows.filter((r) => r.metrics.level.id === 'yok').length
    };
    const studentSubmittedCount = classRows.filter((r) => r.metrics.studentScoreRaw !== null).length;

    return {
      taskAvgs,
      dimAvgs,
      teacherAvg,
      parentAvg,
      studentAvg,
      weightedAvg,
      counts,
      studentSubmittedCount
    };
  }, [classRows, activeTasks, activeDimensions]);

  // Persist helper with optimistic local UI update
  const commitTeacherUpdate = async (
    studentName: string,
    nextTaskScores: Partial<Record<TalebeTaskId, TalebeScaleScore>>,
    nextParentScore: number | null,
    nextNote: string
  ) => {
    const usersList = Array.isArray(state?.users) ? state.users : [];
    const { studentId } = resolveStudentUserFromList(usersList, {
      studentName,
      className: selectedClass
    });
    const existingHit = findStudentRecord(recordsMap, {
      studentId,
      studentName,
      className: selectedClass
    });
    const docId = existingHit?.key || getTalebeStudentDocId(studentName, studentId || undefined, selectedClass);
    setSavingStudentKey(docId);

    setRecordsMap((prev) => {
      const base = prev[docId] || createEmptyTalebeRecord(studentName, selectedClass, studentId || undefined);
      return {
        ...prev,
        [docId]: {
          ...base,
          studentId: studentId || base.studentId || '',
          studentName,
          className: selectedClass,
          teacherTaskScores: nextTaskScores,
          parentScore: nextParentScore,
          teacherNote: nextNote,
          teacherUpdatedBy: currentUser.name || currentUser.username || 'Öğretmen',
          teacherUpdatedAt: new Date().toISOString()
        }
      };
    });

    const ok = await saveTeacherTalebeEvaluation(activeSchoolId, {
      studentName,
      className: selectedClass,
      studentId: studentId || undefined,
      existingDocKey: existingHit?.key,
      teacherTaskScores: nextTaskScores,
      parentScore: nextParentScore,
      teacherNote: nextNote,
      teacherUpdatedBy: currentUser.name || currentUser.username || 'Öğretmen'
    });

    setSavingStudentKey((curr) => (curr === docId ? null : curr));
    if (!ok) {
      actions?.showToast?.('Kayıt sırasında Firestore bağlantı hatası oluştu.', 'error');
    }
  };

  // Cycle G1..G15 score: empty -> 1 -> 2 -> 3 -> empty
  const handleCycleTaskScore = (
    studentName: string,
    record: TalebeStudentRecord,
    taskId: TalebeTaskId,
    explicitScore?: TalebeScaleScore | null
  ) => {
    const curr = record.teacherTaskScores?.[taskId];
    let nextVal: TalebeScaleScore | undefined;
    if (explicitScore !== undefined) {
      nextVal = explicitScore === null ? undefined : explicitScore;
    } else {
      nextVal = curr === undefined ? 1 : curr === 1 ? 2 : curr === 2 ? 3 : undefined;
    }

    const nextScores: Partial<Record<TalebeTaskId, TalebeScaleScore>> = {
      ...(record.teacherTaskScores || {})
    };
    if (nextVal === undefined) {
      delete nextScores[taskId];
    } else {
      nextScores[taskId] = nextVal;
    }

    commitTeacherUpdate(
      studentName,
      nextScores,
      typeof record.parentScore === 'number' ? record.parentScore : null,
      record.teacherNote || ''
    );
  };

  const handleCommitParentScore = (studentName: string, record: TalebeStudentRecord, rawStr: string) => {
    const trimmed = rawStr.trim().replace(',', '.');
    let parsed: number | null = null;
    if (trimmed !== '') {
      const num = Number(trimmed);
      if (Number.isNaN(num) || num < 1 || num > 3) {
        actions?.showToast?.('Veli puanı 1,00 ile 3,00 arasında olmalıdır.', 'warning');
        setParentDrafts((prev) => {
          const next = { ...prev };
          delete next[getTalebeStudentDocId(studentName)];
          return next;
        });
        return;
      }
      parsed = round2(num);
    }

    const prevVal = typeof record.parentScore === 'number' ? record.parentScore : null;
    setParentDrafts((prev) => {
      const next = { ...prev };
      delete next[getTalebeStudentDocId(studentName)];
      return next;
    });
    if (parsed === prevVal) return;

    commitTeacherUpdate(studentName, record.teacherTaskScores || {}, parsed, record.teacherNote || '');
  };

  const openStudentModal = (studentName: string, record: TalebeStudentRecord) => {
    setDetailStudentName(studentName);
    setDetailNoteDraft(record.teacherNote || '');
    setDetailParentDraft(typeof record.parentScore === 'number' ? String(record.parentScore) : '');
  };

  const activeDetailRow = useMemo(() => {
    if (!detailStudentName) return null;
    return classRows.find((r) => r.studentName === detailStudentName) || null;
  }, [detailStudentName, classRows]);

  const handlePrintReport = () => {
    window.print();
  };

  const advisorName = classAdvisors[selectedClass] || currentUser.name || currentUser.username || '';
  const todayLabel = new Date().toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  });

  return (
    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-5 space-y-6 animate-in fade-in duration-300">
      {/* Official Print-Only Report Header */}
      <div className="hidden print:block border-b-2 border-gray-800 pb-4 mb-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-gray-600">
              {schoolName} · ARİF Eğitim &amp; Gelişim Platformu
            </div>
            <h1 className="text-xl font-black text-gray-900 mt-1">
              8 Haftalık “Talebe Ruhunu İnşa” (Talebe Profili) {subView === 'pano' ? 'Sınıf Bilgilendirme Panosu' : 'Şube Değerlendirme Çizelgesi'}
            </h1>
            <div className="text-xs font-semibold text-gray-700 mt-1">
              Şube: <strong>{selectedClass ? selectedClass.replace('_', '') : '—'}</strong> · Tarih: {todayLabel} · Toplam Öğrenci: {classRows.length} · Halis Talebe: {classSummary.counts.halis}
            </div>
          </div>
          <div className="text-right text-[11px] text-gray-600">
            <div>Ölçek: 1 (Başlangıç) · 2 (Gelişmekte) · 3 (Halis Talebe)</div>
            <div>360° Formül: %{stakeholderWeights.teacher} Öğretmen + %{stakeholderWeights.parent} Veli + %{stakeholderWeights.student} Öğrenci</div>
          </div>
        </div>
      </div>

      {/* Main Header Card (Screen) */}
      <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-2xs space-y-5 print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-blue-700">
              <Award size={15} />
              <span>ARİF · 8 Haftalık Talebe Ruhunu İnşa Programı</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-gray-900">
              Talebe Profili &amp; 360° Şube Değerlendirme
            </h1>
            <p className="text-sm text-gray-500 max-w-2xl">
              15 somut görev (G1–G15) ve 6 boyut üzerinden şube gözlemlerini hızlıca puanlayın; veli (%{stakeholderWeights.parent}) ve öğrencinin kendi öz değerlendirmesi (%{stakeholderWeights.student}) otomatik birleşsin.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setSubView('matrix')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  subView === 'matrix'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <Table2 size={14} />
                <span>Şube Çizelgesi</span>
              </button>
              <button
                type="button"
                onClick={() => setSubView('pano')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  subView === 'pano'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <LayoutGrid size={14} />
                <span>Sınıf Bilgilendirme Panosu</span>
              </button>
            </div>

            <PrintButton onClick={handlePrintReport} label="Yazdır" />
            <PdfExportButton onClick={handlePrintReport} label="PDF / Yazdır" />
          </div>
        </div>

        {/* Class Selector + KPI Summary Strip */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pt-4 border-t border-gray-100">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 xl:pb-0">
            {orderedClassNames.length === 0 ? (
              <span className="text-xs text-gray-500 font-semibold">Kayıtlı şube bulunamadı.</span>
            ) : (
              orderedClassNames.map((cls) => {
                const isSel = cls === selectedClass;
                return (
                  <button
                    key={cls}
                    type="button"
                    onClick={() => setSelectedClass(cls)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                      isSel
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    <span>{cls.replace('_', '')}</span>
                    <span
                      className={`text-[10px] font-black px-1.5 py-0.2 rounded-md tabular-nums ${
                        isSel ? 'bg-blue-700 text-white' : 'bg-white text-gray-600'
                      }`}
                    >
                      {(classesMap[cls] || []).length}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          {/* Unboxed Class KPI Strip */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-semibold text-gray-600 tabular-nums shrink-0">
            <span>
              Şube Ort.:{' '}
              <strong className="text-gray-900">{formatTrScore(classSummary.weightedAvg)}</strong> / 3,00
            </span>
            <span aria-hidden="true" className="text-gray-300">·</span>
            <span className="text-emerald-700 font-bold">
              {classSummary.counts.halis} Halis Talebe
            </span>
            <span aria-hidden="true" className="text-gray-300">·</span>
            <span className="text-amber-700 font-bold">
              {classSummary.counts.gelismekte} Gelişmekte
            </span>
            <span aria-hidden="true" className="text-gray-300">·</span>
            <span className="text-rose-700 font-bold">
              {classSummary.counts.baslangic} Başlangıç
            </span>
            <span aria-hidden="true" className="text-gray-300">·</span>
            <span>
              Öz Değ. Giren:{' '}
              <strong className="text-blue-700">
                {classSummary.studentSubmittedCount}/{classRows.length}
              </strong>
            </span>
          </div>
        </div>
      </div>

      {/* SUBVIEW 1: INTERACTIVE CLASS MATRIX */}
      {subView === 'matrix' && (
        <div className="space-y-4">
          {/* Search, Filter & Legend Toolbar */}
          <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3 print:hidden">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-full sm:w-64">
                <Search size={15} className="absolute left-3.5 top-3 text-gray-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Şubede öğrenci ara..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-800 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                />
              </div>

              <div className="inline-flex items-center p-1 bg-gray-100 rounded-xl text-xs font-bold overflow-x-auto">
                {[
                  { id: 'all', label: `Tümü (${classRows.length})` },
                  { id: 'halis', label: `Halis (${classSummary.counts.halis})` },
                  { id: 'gelismekte', label: `Gelişmekte (${classSummary.counts.gelismekte})` },
                  { id: 'baslangic', label: `Başlangıç (${classSummary.counts.baslangic})` },
                  { id: 'yok', label: `Bekleyen (${classSummary.counts.yok})` }
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setLevelFilter(f.id as 'all' | TalebeLevelId)}
                    className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors cursor-pointer tabular-nums ${
                      levelFilter === f.id
                        ? 'bg-white text-gray-900 shadow-2xs'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold text-gray-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-md bg-rose-100 text-rose-800 border border-rose-300 inline-flex items-center justify-center">1</span>
                Başlangıç
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-md bg-amber-100 text-amber-900 border border-amber-300 inline-flex items-center justify-center">2</span>
                Gelişmekte
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-300 inline-flex items-center justify-center">3</span>
                Halis Talebe
              </span>
              <span className="text-gray-400 hidden sm:inline">· Hücreye tıklayarak 1/2/3 değiştirin</span>
            </div>
          </div>

          {/* Spreadsheet-Grade Class Matrix Table */}
          <div className="bg-white rounded-3xl border border-gray-200 shadow-2xs overflow-hidden print:rounded-none print:border-gray-400 print:shadow-none">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  {/* Row 1: Grouped Module Headers */}
                  <tr className="border-b border-gray-200 text-[11px] font-extrabold">
                    <th
                      rowSpan={2}
                      className="sticky left-0 z-20 bg-slate-50 text-left px-4 py-3 border-r border-gray-200 min-w-[190px] text-gray-900"
                    >
                      Öğrenci Adı Soyadı
                      <div className="text-[10px] font-semibold text-gray-500 mt-0.5 print:hidden">
                        Detay için isme tıklayın
                      </div>
                    </th>
                    {TALEBE_MODULES.map((mod) => (
                      <th
                        key={mod.id}
                        colSpan={mod.taskIds.length}
                        className={`px-2 py-2 text-center border-r border-gray-200 ${mod.headerBg}`}
                      >
                        <div>Modül {mod.id} ({mod.weeksLabel})</div>
                      </th>
                    ))}
                    <th
                      colSpan={6}
                      className="px-2 py-2 text-center border-r border-gray-200 bg-slate-100 text-slate-800"
                    >
                      6 Boyut Ortalamaları
                    </th>
                    <th
                      colSpan={5}
                      className="px-2 py-2 text-center bg-blue-50 text-blue-900"
                    >
                      360° Paydaş Hesabı &amp; Talebe Düzeyi
                    </th>
                  </tr>

                  {/* Row 2: Individual Task, Dimension & 360 Columns */}
                  <tr className="border-b border-gray-200 bg-slate-50/80 text-[10px] font-bold text-gray-600">
                    {activeTasks.map((task) => (
                      <th
                        key={task.id}
                        title={`${task.id} (${task.weekLabel}): ${task.title}`}
                        className="px-1.5 py-2 text-center border-r border-gray-200/80 min-w-[42px] cursor-help"
                      >
                        <div className="font-extrabold text-gray-900">{task.id}</div>
                        <div className="text-[9px] text-gray-500">{task.weekLabel}</div>
                      </th>
                    ))}
                    {activeDimensions.map((dim) => (
                      <th
                        key={dim.id}
                        title={`${dim.title} (${dim.taskIds.join(', ')}) — Ağırlık: %${dim.weightPercent}`}
                        className="px-2 py-2 text-center border-r border-gray-200/80 min-w-[46px] bg-slate-50"
                      >
                        <div className="font-extrabold text-slate-900">{dim.id}</div>
                        <div className="text-[9px] text-slate-500">%{dim.weightPercent}</div>
                      </th>
                    ))}
                    <th className="px-2.5 py-2 text-center border-r border-gray-200/80 min-w-[58px] bg-blue-50/50 text-blue-900">
                      <div>Öğrt.</div>
                      <div className="text-[9px]">%{stakeholderWeights.teacher}</div>
                    </th>
                    <th className="px-2 py-2 text-center border-r border-gray-200/80 min-w-[72px] bg-blue-50/50 text-blue-900">
                      <div>Veli</div>
                      <div className="text-[9px]">%{stakeholderWeights.parent}</div>
                    </th>
                    <th className="px-2.5 py-2 text-center border-r border-gray-200/80 min-w-[66px] bg-blue-50/50 text-blue-900">
                      <div>Öz Değ.</div>
                      <div className="text-[9px]">%{stakeholderWeights.student}</div>
                    </th>
                    <th className="px-2.5 py-2 text-center border-r border-gray-200/80 min-w-[68px] bg-blue-100/70 text-blue-950">
                      <div>360°</div>
                      <div className="text-[9px]">Ağırlıklı</div>
                    </th>
                    <th className="px-3 py-2 text-left min-w-[155px] bg-blue-50/50 text-blue-950">
                      Talebe Düzeyi
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={27} className="py-12 text-center text-sm text-gray-500 font-semibold">
                        Bu şubede veya seçili filtrede öğrenci bulunamadı.
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map(({ studentName, docId, record, metrics }, idx) => {
                      const draftVal =
                        parentDrafts[docId] !== undefined
                          ? parentDrafts[docId]
                          : typeof record.parentScore === 'number'
                          ? String(record.parentScore)
                          : '';
                      const isSaving = savingStudentKey === docId;

                      return (
                        <tr
                          key={docId}
                          className="hover:bg-blue-50/20 transition-colors"
                        >
                          {/* Sticky Student Name Column */}
                          <td className="sticky left-0 z-10 bg-white border-r border-gray-200 px-4 py-2.5">
                            <button
                              type="button"
                              onClick={() => openStudentModal(studentName, record)}
                              className="text-left group cursor-pointer w-full flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="font-bold text-gray-900 group-hover:text-blue-700 truncate">
                                  <span className="text-gray-400 font-semibold mr-1.5 tabular-nums">
                                    {idx + 1}.
                                  </span>
                                  {studentName}
                                </div>
                                <div className="text-[10px] text-gray-400 font-semibold tabular-nums">
                                  {metrics.teacherRatedCount}/15 görev
                                  {isSaving ? ' · Kaydediliyor...' : ''}
                                </div>
                              </div>
                            </button>
                          </td>

                          {/* G1 - G15 Quick 1/2/3 Cells */}
                          {activeTasks.map((task) => {
                            const val = record.teacherTaskScores?.[task.id];
                            const meta = val ? TALEBE_SCALE_META[val] : null;
                            return (
                              <td
                                key={task.id}
                                className="px-1 py-2 text-center border-r border-gray-100"
                              >
                                <button
                                  type="button"
                                  onClick={() => handleCycleTaskScore(studentName, record, task.id)}
                                  title={`${studentName} — ${task.id} (${task.weekLabel}): ${task.title}\nMevcut: ${meta ? meta.shortLabel : 'Girilmedi'} (Değiştirmek için tıklayın)`}
                                  className={`w-7 h-7 rounded-lg border text-xs font-extrabold tabular-nums transition-all cursor-pointer inline-flex items-center justify-center ${
                                    meta
                                      ? meta.cellClass
                                      : 'bg-gray-50 text-gray-400 border-gray-200 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700'
                                  }`}
                                >
                                  {val ?? '·'}
                                </button>
                              </td>
                            );
                          })}

                          {/* B1 - B6 Automatic Dimensions */}
                          {activeDimensions.map((dim) => (
                            <td
                              key={dim.id}
                              className="px-1.5 py-2 text-center border-r border-gray-100 bg-slate-50/40 font-bold text-slate-700 tabular-nums"
                            >
                              {formatTrScore(metrics.dimensions[dim.id])}
                            </td>
                          ))}

                          {/* Öğretmen Ortalaması (%50) */}
                          <td className="px-2 py-2 text-center border-r border-gray-100 font-extrabold text-gray-900 tabular-nums">
                            {formatTrScore(metrics.teacherAvg)}
                          </td>

                          {/* Veli Puanı (%30) Editable */}
                          <td className="px-1.5 py-1.5 text-center border-r border-gray-100">
                            <input
                              type="number"
                              min={1}
                              max={3}
                              step={0.1}
                              value={draftVal}
                              placeholder={metrics.teacherAvg !== null ? formatTrScore(metrics.teacherAvg) : '1-3'}
                              onChange={(e) =>
                                setParentDrafts((prev) => ({
                                  ...prev,
                                  [docId]: e.target.value
                                }))
                              }
                              onBlur={(e) => handleCommitParentScore(studentName, record, e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  (e.target as HTMLInputElement).blur();
                                }
                              }}
                              aria-label={`${studentName} Veli Puanı`}
                              title={
                                metrics.parentUsedFallback
                                  ? 'Veli puanı girilmediği için öğretmen ortalaması baz alınıyor (1,00–3,00 arası girebilirsiniz)'
                                  : 'Veli değerlendirme puanı (1,00–3,00)'
                              }
                              className="w-14 px-1.5 py-1 rounded-lg border border-gray-200 text-center text-xs font-bold text-gray-800 placeholder:text-gray-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 tabular-nums print:border-0"
                            />
                          </td>

                          {/* Öğrenci Öz Değerlendirme (%20) Live from Firestore */}
                          <td
                            className="px-2 py-2 text-center border-r border-gray-100 tabular-nums"
                            title={
                              metrics.studentScoreRaw !== null
                                ? `Öğrencinin kendi işaretlediği öz değerlendirme (${metrics.studentRatedCount}/15 görev)`
                                : 'Öğrenci henüz öz değerlendirme girmedi; öğretmen ortalaması baz alınıyor'
                            }
                          >
                            {metrics.studentScoreRaw !== null ? (
                              <div className="inline-flex items-center gap-1 font-extrabold text-blue-700">
                                <UserCheck size={12} className="text-blue-600 shrink-0 print:hidden" />
                                <span>{formatTrScore(metrics.studentScoreRaw)}</span>
                              </div>
                            ) : (
                              <span className="text-gray-400 font-semibold">
                                {formatTrScore(metrics.studentScoreEffective)}
                              </span>
                            )}
                          </td>

                          {/* 360° Ağırlıklı Talebe Puanı */}
                          <td className="px-2 py-2 text-center border-r border-gray-100 bg-blue-50/40 font-black text-sm text-blue-950 tabular-nums">
                            {formatTrScore(metrics.weightedScore)}
                          </td>

                          {/* Talebe Düzeyi & Aksiyon */}
                          <td className="px-3 py-2" title={metrics.level.actionTitle}>
                            <div className="flex items-center gap-2">
                              <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-extrabold whitespace-nowrap ${metrics.level.badgeClass}`}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${metrics.level.dotClass}`} />
                                {metrics.level.shortLabel}
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>

                {/* Class General Average Footer Row */}
                {classRows.length > 0 && (
                  <tfoot>
                    <tr className="border-t-2 border-gray-300 bg-slate-100/90 font-extrabold text-gray-900 tabular-nums">
                      <td className="sticky left-0 z-10 bg-slate-100 border-r border-gray-200 px-4 py-3 text-left">
                        <div>Şube Genel Ortalaması</div>
                        <div className="text-[11px] font-bold text-emerald-700 mt-0.5">
                          {classSummary.counts.halis} Halis Talebe / {classRows.length} Öğrenci
                        </div>
                      </td>

                      {activeTasks.map((task) => (
                        <td
                          key={task.id}
                          className="px-1 py-3 text-center border-r border-gray-200/70 text-[11px] text-gray-700"
                        >
                          {formatTrScore(classSummary.taskAvgs[task.id])}
                        </td>
                      ))}

                      {activeDimensions.map((dim) => (
                        <td
                          key={dim.id}
                          className="px-1.5 py-3 text-center border-r border-gray-200/70 text-[11px] text-slate-900"
                        >
                          {formatTrScore(classSummary.dimAvgs[dim.id])}
                        </td>
                      ))}

                      <td className="px-2 py-3 text-center border-r border-gray-200/70 text-gray-900">
                        {formatTrScore(classSummary.teacherAvg)}
                      </td>
                      <td className="px-2 py-3 text-center border-r border-gray-200/70 text-gray-900">
                        {formatTrScore(classSummary.parentAvg)}
                      </td>
                      <td className="px-2 py-3 text-center border-r border-gray-200/70 text-blue-800">
                        {formatTrScore(classSummary.studentAvg)}
                      </td>
                      <td className="px-2 py-3 text-center border-r border-gray-200/70 bg-blue-100/80 text-blue-950 text-sm font-black">
                        {formatTrScore(classSummary.weightedAvg)}
                      </td>
                      <td className="px-3 py-3 text-left text-[11px] font-black text-emerald-800 whitespace-nowrap">
                        {classSummary.counts.halis} Halis Talebe
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>

          {/* Transparent Algorithm & Guidance Footnote */}
          <div className="bg-white rounded-2xl border border-gray-200 p-4 text-xs text-gray-600 grid grid-cols-1 md:grid-cols-3 gap-4 print:border-gray-400">
            <div className="space-y-1">
              <div className="font-extrabold text-gray-900">6 Boyut Ağırlığı (Öğretmen Ortalaması)</div>
              <p className="leading-relaxed">
                {activeDimensions.map((d) => `${d.id} (${d.taskIds[0]}${d.taskIds.length > 1 ? `–${d.taskIds[d.taskIds.length - 1]}` : ''}) %${d.weightPercent}`).join(' · ')}
              </p>
            </div>
            <div className="space-y-1">
              <div className="font-extrabold text-gray-900">360° Paydaş Ağırlık Formülü</div>
              <p className="leading-relaxed">
                (Öğretmen Ort. × %{stakeholderWeights.teacher}) + (Veli Puanı × %{stakeholderWeights.parent}) + (Öğrenci Öz Değ. × %{stakeholderWeights.student}). Veli veya öğrenci puanı boşsa öğretmen ortalaması baz alınır.
              </p>
            </div>
            <div className="space-y-1">
              <div className="font-extrabold text-gray-900">Düzey &amp; Rehberlik Aksiyonları</div>
              <p className="leading-relaxed">
                <strong className="text-emerald-700">{activeLevels.halis.rangeText}:</strong> Halis Talebe ·{' '}
                <strong className="text-amber-800">{activeLevels.gelismekte.rangeText}:</strong> Gelişmekte ·{' '}
                <strong className="text-rose-700">{activeLevels.baslangic.rangeText}:</strong> Başlangıç / Destek
              </p>
            </div>
          </div>
        </div>
      )}

      {/* SUBVIEW 2: SINIF BİLGİLENDİRME PANOSU */}
      {subView === 'pano' && (
        <div className="space-y-6">
          {/* Class Distribution Overview Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(['halis', 'gelismekte', 'baslangic'] as const).map((lvlId) => {
              const info = activeLevels[lvlId];
              const count = classSummary.counts[lvlId];
              const pct = classRows.length > 0 ? Math.round((count / classRows.length) * 100) : 0;
              return (
                <div
                  key={lvlId}
                  className={`rounded-3xl border p-5 space-y-2.5 ${info.surfaceClass}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-sm font-black ${info.textClass}`}>{info.label}</span>
                    <span className="text-xs font-bold text-gray-600 tabular-nums">{info.rangeText}</span>
                  </div>
                  <div className="flex items-baseline gap-2 tabular-nums">
                    <span className={`text-3xl font-black ${info.textClass}`}>{count}</span>
                    <span className="text-xs font-bold text-gray-600">
                      öğrenci (%{pct})
                    </span>
                  </div>
                  <div className="text-xs text-gray-700 leading-relaxed pt-2 border-t border-black/5">
                    <strong className="text-gray-900">Rehberlik Aksiyonu:</strong> {info.actionTitle} — {info.actionDescription}
                  </div>
                </div>
              );
            })}
          </div>

          {/* 4 Modules & 15 Tasks Classroom Bulletin Board */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {TALEBE_MODULES.map((mod) => {
              const modTasks = activeTasks.filter((t) => t.moduleId === mod.id);
              return (
                <div
                  key={mod.id}
                  className="bg-white rounded-3xl border border-gray-200 p-6 shadow-2xs space-y-4 print:break-inside-avoid"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className={`text-xs font-extrabold ${mod.accentText}`}>
                        {mod.weeksLabel}
                      </div>
                      <h3 className="text-lg font-black text-gray-900 mt-0.5">{mod.title}</h3>
                      <p className="text-xs text-gray-500 mt-1">{mod.description}</p>
                    </div>
                  </div>

                  <div className="divide-y divide-gray-100">
                    {modTasks.map((task) => {
                      const clsAvg = classSummary.taskAvgs[task.id];
                      return (
                        <div key={task.id} className="py-3 first:pt-1 last:pb-1 flex items-start justify-between gap-3">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span className={`px-2 py-0.5 rounded-lg border text-[11px] font-black shrink-0 tabular-nums ${mod.accentBg} ${mod.accentText} ${mod.accentBorder}`}>
                              {task.id}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-gray-900 leading-snug">
                                {task.title}
                              </div>
                              <div className="text-[11px] text-gray-500 mt-0.5">
                                Hafta: {task.weekLabel} · Boyut: {task.dimensionId}
                              </div>
                            </div>
                          </div>
                          <div className="text-right shrink-0 tabular-nums">
                            <div className="text-xs font-extrabold text-gray-900">
                              {formatTrScore(clsAvg)}
                            </div>
                            <div className="text-[10px] text-gray-400">Şube Ort.</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* 6-Dimension Class Profile Summary */}
          <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-2xs space-y-4 print:break-inside-avoid">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-extrabold text-gray-900 flex items-center gap-2">
                <BookOpen size={17} className="text-blue-600" />
                <span>6 Boyut Şube Profili ({selectedClass ? selectedClass.replace('_', '') : '—'})</span>
              </h3>
              <span className="text-xs font-bold text-gray-500 tabular-nums">
                Şube 360° Ortalaması: <strong className="text-blue-700">{formatTrScore(classSummary.weightedAvg)}</strong> / 3,00
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeDimensions.map((dim) => {
                const avg = classSummary.dimAvgs[dim.id];
                const pct = avg !== null ? Math.round((avg / 3) * 100) : 0;
                const lvl = avg !== null ? (avg >= halisMin ? 'bg-emerald-500' : avg >= gelismekteMin ? 'bg-amber-500' : 'bg-rose-500') : 'bg-gray-300';
                return (
                  <div key={dim.id} className="rounded-2xl border border-gray-200 p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-gray-900">
                        {dim.id} · {dim.title}
                      </span>
                      <span className="text-[11px] font-bold text-gray-500 tabular-nums">
                        %{dim.weightPercent}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="text-gray-500">{dim.taskIds.join(', ')}</span>
                      <strong className="text-sm text-gray-900">{formatTrScore(avg)} / 3,00</strong>
                    </div>
                    <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${lvl}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Official Print-Only Signature Block */}
      <div className="hidden print:grid grid-cols-3 gap-8 pt-10 mt-8 border-t border-gray-300 text-center text-xs text-gray-800 break-inside-avoid">
        <div className="space-y-12">
          <div>
            <div className="font-bold">Sınıf Rehber Öğretmeni</div>
            <div className="text-[11px] text-gray-600 mt-0.5">{advisorName || '........................................'}</div>
          </div>
          <div className="border-t border-gray-400 pt-1 text-[10px] text-gray-500">İmza / Tarih</div>
        </div>
        <div className="space-y-12">
          <div>
            <div className="font-bold">Rehberlik / Program Koordinatörü</div>
            <div className="text-[11px] text-gray-600 mt-0.5">........................................</div>
          </div>
          <div className="border-t border-gray-400 pt-1 text-[10px] text-gray-500">İmza / Tarih</div>
        </div>
        <div className="space-y-12">
          <div>
            <div className="font-bold">Okul Müdürü</div>
            <div className="text-[11px] text-gray-600 mt-0.5">{schoolPrincipal || '........................................'}</div>
          </div>
          <div className="border-t border-gray-400 pt-1 text-[10px] text-gray-500">Mühür / İmza</div>
        </div>
      </div>

      {/* Student Full Rubric Evaluation Modal */}
      {activeDetailRow && (
        <ModalBackdrop onClose={() => setDetailStudentName(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl border border-gray-200 shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden"
          >
            {/* Modal Header */}
            <div className="px-6 py-5 border-b border-gray-200 flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-bold text-blue-700">
                  {selectedClass ? selectedClass.replace('_', '') : ''} · 8 Haftalık Talebe Profili Değerlendirmesi
                </div>
                <h2 className="text-xl font-black text-gray-900 mt-0.5">
                  {activeDetailRow.studentName}
                </h2>
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-gray-600 mt-1 tabular-nums">
                  <span>360° Puan: <strong className="text-blue-800">{formatTrScore(activeDetailRow.metrics.weightedScore)}</strong></span>
                  <span>·</span>
                  <span className={`font-extrabold ${activeDetailRow.metrics.level.textClass}`}>
                    {activeDetailRow.metrics.level.label}
                  </span>
                  <span>·</span>
                  <span>Öz Değerlendirme: <strong>{formatTrScore(activeDetailRow.metrics.studentScoreRaw)}</strong></span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailStudentName(null)}
                className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-6">
              {/* Guidance Action Banner */}
              <div className={`rounded-2xl border p-4 text-xs ${activeDetailRow.metrics.level.surfaceClass}`}>
                <div className={`font-extrabold ${activeDetailRow.metrics.level.textClass}`}>
                  Önerilen Rehberlik Aksiyonu: {activeDetailRow.metrics.level.actionTitle}
                </div>
                <p className="text-gray-700 mt-1 leading-relaxed">
                  {activeDetailRow.metrics.level.actionDescription}
                </p>
              </div>

              {/* All 4 Modules & 15 Tasks Full Text */}
              <div className="space-y-5">
                {TALEBE_MODULES.map((mod) => {
                  const modTasks = activeTasks.filter((t) => t.moduleId === mod.id);
                  return (
                    <div key={mod.id} className="rounded-2xl border border-gray-200 overflow-hidden">
                      <div className={`px-4 py-2.5 border-b border-gray-200 flex items-center justify-between ${mod.headerBg}`}>
                        <span className="text-xs font-black">{mod.title}</span>
                        <span className="text-[11px] font-bold">{mod.weeksLabel}</span>
                      </div>
                      <div className="divide-y divide-gray-100">
                        {modTasks.map((task) => {
                          const tScore = activeDetailRow.record.teacherTaskScores?.[task.id];
                          const sScore = activeDetailRow.record.studentTaskScores?.[task.id];
                          return (
                            <div
                              key={task.id}
                              className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white"
                            >
                              <div className="space-y-0.5 min-w-0">
                                <div className="text-xs font-bold text-gray-900">
                                  <span className="text-blue-700 font-black mr-1.5">{task.id} ({task.weekLabel})</span>
                                  {task.title}
                                </div>
                                <div className="text-[11px] text-gray-500">
                                  Boyut: {task.dimensionId}
                                  {sScore ? ` · Öğrenci Öz Değ.: ${TALEBE_SCALE_META[sScore].shortLabel}` : ''}
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                {([1, 2, 3] as TalebeScaleScore[]).map((sc) => {
                                  const meta = TALEBE_SCALE_META[sc];
                                  const isPicked = tScore === sc;
                                  return (
                                    <button
                                      key={sc}
                                      type="button"
                                      onClick={() =>
                                        handleCycleTaskScore(
                                          activeDetailRow.studentName,
                                          activeDetailRow.record,
                                          task.id,
                                          isPicked ? null : sc
                                        )
                                      }
                                      className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                                        isPicked
                                          ? meta.activeBtnClass
                                          : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                                      }`}
                                    >
                                      {sc}: {meta.label}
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

              {/* Parent Score & Teacher Note */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-800 block">
                    Veli Değerlendirme Puanı (%{stakeholderWeights.parent})
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={3}
                    step={0.1}
                    value={detailParentDraft}
                    onChange={(e) => setDetailParentDraft(e.target.value)}
                    placeholder="1,00 – 3,00"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm font-bold text-gray-900 outline-none focus:border-blue-500 tabular-nums"
                  />
                  <p className="text-[11px] text-gray-500">
                    Boş bırakılırsa öğretmen ortalaması baz alınır.
                  </p>
                </div>

                <div className="md:col-span-2 space-y-1.5">
                  <label className="text-xs font-bold text-gray-800 block">
                    Öğretmen Gözlem &amp; Koçluk Notu
                  </label>
                  <textarea
                    rows={2}
                    value={detailNoteDraft}
                    onChange={(e) => setDetailNoteDraft(e.target.value)}
                    placeholder="Öğrenci için haftalık takip veya rehberlik notu..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs font-medium text-gray-800 outline-none focus:border-blue-500 resize-none"
                  />
                </div>
              </div>

              {activeDetailRow.record.parentNote && (
                <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-3.5 text-xs text-emerald-950">
                  <strong className="font-extrabold">
                    Veli Gözlem Notu{activeDetailRow.record.parentUpdatedBy ? ` (${activeDetailRow.record.parentUpdatedBy})` : ''}:
                  </strong>{' '}
                  {activeDetailRow.record.parentNote}
                </div>
              )}

              {activeDetailRow.record.studentNote && (
                <div className="rounded-2xl bg-blue-50/60 border border-blue-200 p-3.5 text-xs text-blue-950">
                  <strong className="font-extrabold">Öğrencinin Öz Değerlendirme Notu:</strong>{' '}
                  {activeDetailRow.record.studentNote}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-gray-200 bg-slate-50 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDetailStudentName(null)}
                className="px-4 py-2 rounded-xl bg-white hover:bg-gray-100 border border-gray-200 text-xs font-bold text-gray-700 cursor-pointer"
              >
                Kapat
              </button>
              <button
                type="button"
                onClick={async () => {
                  const trimmed = detailParentDraft.trim().replace(',', '.');
                  let nextParent: number | null = null;
                  if (trimmed !== '') {
                    const num = Number(trimmed);
                    if (Number.isNaN(num) || num < 1 || num > 3) {
                      actions?.showToast?.('Veli puanı 1,00 ile 3,00 arasında olmalıdır.', 'warning');
                      return;
                    }
                    nextParent = round2(num);
                  }
                  await commitTeacherUpdate(
                    activeDetailRow.studentName,
                    activeDetailRow.record.teacherTaskScores || {},
                    nextParent,
                    detailNoteDraft
                  );
                  actions?.showToast?.(`${activeDetailRow.studentName} kaydı güncellendi.`, 'success');
                  setDetailStudentName(null);
                }}
                className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 shadow-xs"
              >
                <CheckCircle2 size={15} />
                <span>Not &amp; Veli Puanını Kaydet</span>
              </button>
            </div>
          </div>
        </ModalBackdrop>
      )}
    </div>
  );
};
