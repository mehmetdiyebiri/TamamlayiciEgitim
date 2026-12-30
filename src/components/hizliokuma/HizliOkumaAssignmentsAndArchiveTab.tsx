import React, { useEffect, useMemo, useState } from 'react';
import {
    BookOpen,
    Calendar,
    CheckCircle2,
    Edit3,
    Plus,
    Send,
    Target,
    Trash2,
    User,
    Users,
    X,
    Zap,
} from 'lucide-react';
import { StudentHizliOkumaRecord } from '../../data/hizliOkumaService';
import { testTexts } from './speedReadingTexts';
import {
    HizliOkumaTeacherAssignment,
    createHizliOkumaAssignment,
    deleteHizliOkumaAssignment,
    subscribeHizliOkumaAssignments,
    updateHizliOkumaAssignment,
} from '../../services/alimModuleAssignmentsService';
import {
    StudyImpactMetrics,
    TeacherArchiveItem,
    computeStudyImpactMetrics,
    extractGradeLevelFromClasses,
    extractYearFromDate,
    isItemOwnedByTeacher,
} from '../../utils/teacherImpactArchiveEngine';
import { useTeacherArchive } from '../../hooks/useTeacherArchive';
import { TeacherImpactBadge } from '../alim/TeacherImpactBadge';
import {
    CloneDispatchOptions,
    TeacherPersonalArchiveView,
} from '../alim/TeacherPersonalArchiveView';
import { ModalBackdrop } from '../ui/Modals';
import { formatClassLabel, isSameStudent } from '../../lib/utils';

interface HizliOkumaAssignmentsAndArchiveTabProps {
    mode: 'assignments' | 'archive';
    state: any;
    actions: any;
    records: StudentHizliOkumaRecord[];
    displayClasses: Record<string, string[]>;
}

const normCls = (c?: string) => String(c || '').replace(/[\s\-_/]/g, '').toLowerCase();

const EXERCISE_OPTIONS: Array<{
    value: HizliOkumaTeacherAssignment['exerciseType'];
    label: string;
}> = [
    { value: 'speed_test', label: 'Hızlı Okuma & Anlama Testi' },
    { value: 'block', label: 'Blok Okuma Egzersizi' },
    { value: 'shadow_reading', label: 'Gölgeleme Çalışması' },
    { value: 'tachistoscope', label: 'Takistoskop (Kelime Tanıma)' },
    { value: 'eye_exercises', label: 'Göz Egzersizleri' },
    { value: 'smart_course', label: '21 Günlük Akıllı Kurs' },
];

export const HizliOkumaAssignmentsAndArchiveTab: React.FC<
    HizliOkumaAssignmentsAndArchiveTabProps
> = ({ mode, state, actions, records, displayClasses }) => {
    const schoolId: string = state?.activeSchoolId || 'default';
    const currentUser = state?.currentUser;
    const { teacherKey, teacherName, getNote, saveNote, isPinned, togglePin } =
        useTeacherArchive(schoolId, currentUser);

    const availableClasses = useMemo(
        () => Object.keys(displayClasses || {}).sort(),
        [displayClasses]
    );

    const [assignments, setAssignments] = useState<HizliOkumaTeacherAssignment[]>([]);
    const [showCreateForm, setShowCreateForm] = useState(false);

    // Create form state
    const [title, setTitle] = useState('');
    const [exerciseType, setExerciseType] =
        useState<HizliOkumaTeacherAssignment['exerciseType']>('speed_test');
    const [textTitle, setTextTitle] = useState<string>(testTexts?.[0]?.title || '');
    const [customText, setCustomText] = useState<string>('');
    const [targetWpm, setTargetWpm] = useState<number>(220);
    const [targetCompPct, setTargetCompPct] = useState<number>(80);
    const [instructions, setInstructions] = useState<string>('');
    const [targetType, setTargetType] = useState<'class' | 'student'>('class');
    const [selectedClasses, setSelectedClasses] = useState<string[]>(() =>
        state?.selectedClass && availableClasses.includes(state.selectedClass)
            ? [state.selectedClass]
            : []
    );
    const [selectedStudentClass, setSelectedStudentClass] = useState<string>(
        availableClasses[0] || ''
    );
    const [selectedStudent, setSelectedStudent] = useState<string>('');
    const [dueDate, setDueDate] = useState<string>('');
    const [isSaving, setIsSaving] = useState(false);

    // Edit modal state
    const [editingItem, setEditingItem] = useState<HizliOkumaTeacherAssignment | null>(null);
    const [editTitle, setEditTitle] = useState('');
    const [editExerciseType, setEditExerciseType] =
        useState<HizliOkumaTeacherAssignment['exerciseType']>('speed_test');
    const [editTextTitle, setEditTextTitle] = useState('');
    const [editCustomText, setEditCustomText] = useState('');
    const [editTargetWpm, setEditTargetWpm] = useState<number>(220);
    const [editTargetCompPct, setEditTargetCompPct] = useState<number>(80);
    const [editInstructions, setEditInstructions] = useState('');
    const [editTargetType, setEditTargetType] = useState<'class' | 'student'>('class');
    const [editClasses, setEditClasses] = useState<string[]>([]);
    const [editStudentClass, setEditStudentClass] = useState('');
    const [editStudent, setEditStudent] = useState('');
    const [editDueDate, setEditDueDate] = useState('');
    const [isUpdating, setIsUpdating] = useState(false);

    useEffect(() => {
        return subscribeHizliOkumaAssignments(schoolId, setAssignments);
    }, [schoolId]);

    const computeImpactForAssignment = (
        asgn: HizliOkumaTeacherAssignment
    ): StudyImpactMetrics => {
        const targetClassNorms = new Set(
            (asgn.targetClasses && asgn.targetClasses.length > 0
                ? asgn.targetClasses
                : asgn.targetClass
                ? [asgn.targetClass]
                : []
            ).map(normCls)
        );

        let expectedCount = 0;
        if (asgn.targetType === 'student' && asgn.targetStudent) {
            expectedCount = 1;
        } else {
            Object.entries(displayClasses || {}).forEach(([cls, list]) => {
                if (targetClassNorms.size === 0 || targetClassNorms.has(normCls(cls))) {
                    expectedCount += Array.isArray(list) ? list.length : 0;
                }
            });
        }

        const matchedRecords = records.filter((rec) => {
            if (asgn.targetType === 'student' && asgn.targetStudent) {
                return isSameStudent(rec.studentName, asgn.targetStudent);
            }
            if (targetClassNorms.size > 0) {
                return targetClassNorms.has(normCls(rec.className));
            }
            return true;
        });

        const activeStudents = matchedRecords.filter(
            (r) => (r.exerciseCounts?.total || 0) > 0 || (r.sessions && r.sessions.length > 0)
        );
        const completedCount = activeStudents.length;

        const safeTargetWpm = Math.max(80, asgn.targetWpm || 200);
        const safeTargetComp = Math.max(50, asgn.targetCompPct || 75);

        const scores = activeStudents.map((r) => {
            const wpmRatio = Math.min(100, Math.round((r.currentWpm / safeTargetWpm) * 100));
            const compRatio = Math.min(100, Math.round((r.avgComp / safeTargetComp) * 100));
            return Math.round(wpmRatio * 0.45 + compRatio * 0.55);
        });

        const avgSuccessRate =
            scores.length > 0
                ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
                : null;

        const struggledCount = activeStudents.filter(
            (r) => r.avgComp < safeTargetComp - 10 || r.currentWpm < safeTargetWpm * 0.75
        ).length;

        return computeStudyImpactMetrics({
            expectedStudentCount: expectedCount,
            completedStudentCount: completedCount,
            avgSuccessRate,
            struggledItemCount: struggledCount,
            totalItemCount: Math.max(1, completedCount),
        });
    };

    const impactsById = useMemo(() => {
        const map: Record<string, StudyImpactMetrics> = {};
        assignments.forEach((a) => {
            map[a.id] = computeImpactForAssignment(a);
        });
        return map;
    }, [assignments, records, displayClasses]);

    const buildArchiveItem = (asgn: HizliOkumaTeacherAssignment): TeacherArchiveItem => {
        const metrics = impactsById[asgn.id] || computeImpactForAssignment(asgn);
        const targetClasses =
            asgn.targetClasses && asgn.targetClasses.length > 0
                ? asgn.targetClasses
                : asgn.targetClass
                ? [asgn.targetClass]
                : [];
        return {
            id: `hizli_okuma:${asgn.id}`,
            sourceId: asgn.id,
            module: 'hizli_okuma',
            subject: 'Hızlı Okuma',
            gradeLevel: extractGradeLevelFromClasses(targetClasses),
            year: extractYearFromDate(asgn.createdAt, state?.activeAcademicYear),
            title: asgn.title,
            subtitle: `${asgn.exerciseLabel} • Hedef: ${asgn.targetWpm} Kelime/Dk · %${asgn.targetCompPct}`,
            targetClasses,
            targetType: asgn.targetType,
            targetStudent: asgn.targetStudent,
            dueDate: asgn.dueDate,
            itemCount: 1,
            itemCountLabel: `${asgn.targetWpm} K/Dk · %${asgn.targetCompPct}`,
            createdAt: asgn.createdAt,
            createdBy: asgn.createdBy || teacherName,
            teacherKey,
            pinned: isPinned(`hizli_okuma:${asgn.id}`),
            impact: metrics,
            personalNote: getNote('hizli_okuma', asgn.id),
            clonePayload: { ...asgn },
        };
    };

    const archiveItems = useMemo<TeacherArchiveItem[]>(() => {
        return assignments
            .filter((a) => isItemOwnedByTeacher(a.createdBy, currentUser))
            .map(buildArchiveItem);
    }, [assignments, impactsById, currentUser, getNote, isPinned, teacherKey, teacherName]);

    const toggleClass = (cls: string, list: string[], setter: (next: string[]) => void) => {
        setter(list.includes(cls) ? list.filter((c) => c !== cls) : [...list, cls]);
    };

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!title.trim()) {
            actions?.showToast?.('Lütfen çalışma başlığı girin.', 'error');
            return;
        }
        if (targetType === 'class' && selectedClasses.length === 0) {
            actions?.showToast?.('Lütfen en az bir hedef sınıf seçin.', 'error');
            return;
        }
        if (targetType === 'student' && !selectedStudent) {
            actions?.showToast?.('Lütfen hedef öğrenci seçin.', 'error');
            return;
        }

        setIsSaving(true);
        try {
            const label =
                EXERCISE_OPTIONS.find((o) => o.value === exerciseType)?.label || 'Hızlı Okuma';
            await createHizliOkumaAssignment(schoolId, {
                title: title.trim(),
                exerciseType,
                exerciseLabel: label,
                textTitle: textTitle || undefined,
                customText: customText.trim() || undefined,
                targetWpm: Number(targetWpm) || 200,
                targetCompPct: Number(targetCompPct) || 75,
                instructions: instructions.trim() || undefined,
                targetType,
                targetClasses:
                    targetType === 'class'
                        ? selectedClasses
                        : selectedStudentClass
                        ? [selectedStudentClass]
                        : [],
                targetClass: targetType === 'class' ? selectedClasses[0] : selectedStudentClass,
                targetStudent: targetType === 'student' ? selectedStudent : undefined,
                dueDate: dueDate || undefined,
                createdBy: currentUser?.username || teacherName,
            });
            actions?.showToast?.('Hızlı okuma çalışması öğrencilere gönderildi.', 'success');
            setTitle('');
            setCustomText('');
            setInstructions('');
            setDueDate('');
            setShowCreateForm(false);
        } finally {
            setIsSaving(false);
        }
    };

    const openEditModal = (item: HizliOkumaTeacherAssignment) => {
        setEditingItem(item);
        setEditTitle(item.title);
        setEditExerciseType(item.exerciseType);
        setEditTextTitle(item.textTitle || '');
        setEditCustomText(item.customText || '');
        setEditTargetWpm(item.targetWpm || 200);
        setEditTargetCompPct(item.targetCompPct || 75);
        setEditInstructions(item.instructions || '');
        setEditTargetType(item.targetType || 'class');
        setEditClasses(
            item.targetClasses && item.targetClasses.length > 0
                ? [...item.targetClasses]
                : item.targetClass
                ? [item.targetClass]
                : []
        );
        setEditStudentClass(item.targetClass || availableClasses[0] || '');
        setEditStudent(item.targetStudent || '');
        setEditDueDate(item.dueDate || '');
    };

    const handleSaveEdit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingItem || !editTitle.trim()) return;
        if (editTargetType === 'class' && editClasses.length === 0) {
            actions?.showToast?.('En az bir hedef sınıf seçmelisiniz.', 'error');
            return;
        }
        if (editTargetType === 'student' && !editStudent) {
            actions?.showToast?.('Hedef öğrenci seçmelisiniz.', 'error');
            return;
        }

        setIsUpdating(true);
        try {
            const label =
                EXERCISE_OPTIONS.find((o) => o.value === editExerciseType)?.label ||
                'Hızlı Okuma';
            await updateHizliOkumaAssignment(schoolId, editingItem.id, {
                title: editTitle.trim(),
                exerciseType: editExerciseType,
                exerciseLabel: label,
                textTitle: editTextTitle || undefined,
                customText: editCustomText.trim() || undefined,
                targetWpm: Number(editTargetWpm) || 200,
                targetCompPct: Number(editTargetCompPct) || 75,
                instructions: editInstructions.trim() || undefined,
                targetType: editTargetType,
                targetClasses:
                    editTargetType === 'class'
                        ? editClasses
                        : editStudentClass
                        ? [editStudentClass]
                        : [],
                targetClass:
                    editTargetType === 'class' ? editClasses[0] : editStudentClass,
                targetStudent: editTargetType === 'student' ? editStudent : undefined,
                dueDate: editDueDate || undefined,
            });
            actions?.showToast?.('Çalışma güncellendi ve öğrenci ekranına anında yansıtıldı.', 'success');
            setEditingItem(null);
        } finally {
            setIsUpdating(false);
        }
    };

    const handleDelete = async (id: string) => {
        await deleteHizliOkumaAssignment(schoolId, id);
        actions?.showToast?.('Çalışma ataması silindi.', 'info');
    };

    const handleCloneFromArchive = async (
        item: TeacherArchiveItem,
        options: CloneDispatchOptions
    ) => {
        const src = item.clonePayload as HizliOkumaTeacherAssignment;
        await createHizliOkumaAssignment(schoolId, {
            title: options.title,
            exerciseType: src.exerciseType || 'speed_test',
            exerciseLabel: src.exerciseLabel || 'Hızlı Okuma',
            textTitle: src.textTitle,
            customText: src.customText,
            targetWpm: src.targetWpm || 200,
            targetCompPct: src.targetCompPct || 75,
            instructions: src.instructions,
            targetType: 'class',
            targetClasses: options.classes,
            targetClass: options.classes[0],
            dueDate: options.dueDate || undefined,
            createdBy: currentUser?.username || teacherName,
        });
        actions?.showToast?.(
            `"${options.title}" ${options.classes.length} sınıfa kopyalanıp gönderildi.`,
            'success'
        );
    };

    if (mode === 'archive') {
        return (
            <TeacherPersonalArchiveView
                teacherName={teacherName}
                items={archiveItems}
                availableClasses={availableClasses}
                accent="emerald"
                moduleDisplayName="Hızlı Okuma"
                onCloneToClasses={handleCloneFromArchive}
                onSaveNote={(item, note) => saveNote('hizli_okuma', item.sourceId, note)}
                onTogglePin={(item) => togglePin(item)}
                isPinned={isPinned}
                struggleLabel="Hedef Altı"
            />
        );
    }

    return (
        <div className="space-y-6 animate-in fade-in">
            {/* Header Bar */}
            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h3 className="text-lg font-extrabold text-gray-900 flex items-center gap-2">
                        <Zap className="w-5 h-5 text-emerald-600" />
                        Hızlı Okuma Çalışma & Egzersiz Atamaları
                    </h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                        Sınıflara veya bireysel öğrencilere hedefli hız/anlama çalışması atayın, sonradan düzenleyin ve Etki Derecesi ile sonuçları değerlendirin.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => setShowCreateForm((v) => !v)}
                    className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer shrink-0"
                >
                    <Plus className="w-4 h-4" />
                    {showCreateForm ? 'Formu Kapat' : 'Yeni Çalışma Ata'}
                </button>
            </div>

            {/* Create Form */}
            {showCreateForm && (
                <form
                    onSubmit={handleCreate}
                    className="bg-white rounded-3xl border border-emerald-200 shadow-sm p-6 space-y-5 animate-in fade-in"
                >
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">
                                Çalışma Başlığı
                            </label>
                            <input
                                type="text"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                placeholder="Örn: Haftalık 220 Kelime/Dk Hız & Anlama Hedefi"
                                className="w-full px-3.5 py-2.5 text-sm font-semibold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">
                                Egzersiz Türü
                            </label>
                            <select
                                value={exerciseType}
                                onChange={(e) =>
                                    setExerciseType(
                                        e.target.value as HizliOkumaTeacherAssignment['exerciseType']
                                    )
                                }
                                className="w-full px-3.5 py-2.5 text-sm font-semibold bg-slate-50 border border-slate-200 rounded-xl"
                            >
                                {EXERCISE_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">
                                Hazır Metin (İsteğe Bağlı)
                            </label>
                            <select
                                value={textTitle}
                                onChange={(e) => setTextTitle(e.target.value)}
                                className="w-full px-3 py-2.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl"
                            >
                                <option value="">Öğrenci kendi seçsin</option>
                                {(testTexts || []).map((t: any, idx: number) => (
                                    <option key={idx} value={t.title}>
                                        {t.title}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">
                                Hedef Hız (Kelime/Dk)
                            </label>
                            <input
                                type="number"
                                min={80}
                                max={600}
                                value={targetWpm}
                                onChange={(e) => setTargetWpm(Number(e.target.value))}
                                className="w-full px-3.5 py-2.5 text-sm font-bold text-emerald-700 bg-slate-50 border border-slate-200 rounded-xl tabular-nums"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">
                                Hedef Anlama (%)
                            </label>
                            <input
                                type="number"
                                min={50}
                                max={100}
                                value={targetCompPct}
                                onChange={(e) => setTargetCompPct(Number(e.target.value))}
                                className="w-full px-3.5 py-2.5 text-sm font-bold text-emerald-700 bg-slate-50 border border-slate-200 rounded-xl tabular-nums"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">
                                Öğretmen Yönergesi
                            </label>
                            <textarea
                                value={instructions}
                                onChange={(e) => setInstructions(e.target.value)}
                                rows={2}
                                placeholder="Göz tembelliğini azaltmak için günde en az 10 dk uygulayın..."
                                className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl resize-none"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">
                                Son Teslim Tarihi
                            </label>
                            <input
                                type="date"
                                value={dueDate}
                                onChange={(e) => setDueDate(e.target.value)}
                                className="w-full px-3.5 py-2.5 text-sm font-semibold bg-slate-50 border border-slate-200 rounded-xl"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">
                            Özel Okuma Metni (İsteğe Bağlı)
                        </label>
                        <textarea
                            value={customText}
                            onChange={(e) => setCustomText(e.target.value)}
                            rows={2}
                            placeholder="İsterseniz öğrencinin çalışması için kendi kısa metninizi buraya yapıştırabilirsiniz..."
                            className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl resize-none"
                        />
                    </div>

                    {/* Target */}
                    <div className="space-y-3 pt-2 border-t border-slate-100">
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setTargetType('class')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                                    targetType === 'class'
                                        ? 'bg-emerald-600 text-white'
                                        : 'bg-slate-100 text-slate-600'
                                }`}
                            >
                                <Users className="w-3.5 h-3.5" /> Sınıflara Ata
                            </button>
                            <button
                                type="button"
                                onClick={() => setTargetType('student')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                                    targetType === 'student'
                                        ? 'bg-emerald-600 text-white'
                                        : 'bg-slate-100 text-slate-600'
                                }`}
                            >
                                <User className="w-3.5 h-3.5" /> Bireysel Öğrenci
                            </button>
                        </div>

                        {targetType === 'class' ? (
                            <div className="flex flex-wrap gap-2">
                                {availableClasses.map((cls) => {
                                    const active = selectedClasses.includes(cls);
                                    return (
                                        <button
                                            key={cls}
                                            type="button"
                                            onClick={() =>
                                                toggleClass(cls, selectedClasses, setSelectedClasses)
                                            }
                                            className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                                                active
                                                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                            }`}
                                        >
                                            {formatClassLabel(cls)}
                                        </button>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <select
                                    value={selectedStudentClass}
                                    onChange={(e) => {
                                        setSelectedStudentClass(e.target.value);
                                        setSelectedStudent('');
                                    }}
                                    className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl"
                                >
                                    {availableClasses.map((cls) => (
                                        <option key={cls} value={cls}>
                                            {formatClassLabel(cls)}
                                        </option>
                                    ))}
                                </select>
                                <select
                                    value={selectedStudent}
                                    onChange={(e) => setSelectedStudent(e.target.value)}
                                    className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl"
                                >
                                    <option value="">Öğrenci seçin...</option>
                                    {(displayClasses[selectedStudentClass] || []).map((stu) => (
                                        <option key={stu} value={stu}>
                                            {stu}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}
                    </div>

                    <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                        <button
                            type="button"
                            onClick={() => setShowCreateForm(false)}
                            className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                        >
                            Vazgeç
                        </button>
                        <button
                            type="submit"
                            disabled={isSaving}
                            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
                        >
                            <Send className="w-3.5 h-3.5" />
                            {isSaving ? 'Gönderiliyor...' : 'Çalışmayı Gönder'}
                        </button>
                    </div>
                </form>
            )}

            {/* Active Sent Assignments */}
            {assignments.length === 0 ? (
                <div className="bg-white rounded-3xl border border-gray-100 p-10 text-center space-y-2">
                    <BookOpen className="w-8 h-8 text-slate-300 mx-auto" />
                    <h4 className="text-sm font-bold text-slate-800">
                        Henüz atanmış hızlı okuma çalışması bulunmuyor
                    </h4>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                        "Yeni Çalışma Ata" butonundan sınıflara hedefli okuma hızı ve anlama egzersizi gönderebilir, sonuçları otomatik Etki Derecesi ile takip edebilirsiniz.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {assignments.map((asgn) => {
                        const metrics = impactsById[asgn.id] || computeImpactForAssignment(asgn);
                        const archiveSnapshot = buildArchiveItem(asgn);
                        const targetClasses =
                            asgn.targetClasses && asgn.targetClasses.length > 0
                                ? asgn.targetClasses
                                : asgn.targetClass
                                ? [asgn.targetClass]
                                : [];

                        return (
                            <div
                                key={asgn.id}
                                className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 flex flex-col justify-between gap-4"
                            >
                                <div className="space-y-2.5">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="space-y-1 min-w-0">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                                                    <Target className="w-3 h-3" />
                                                    {asgn.exerciseLabel}
                                                </span>
                                                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold tabular-nums">
                                                    Hedef: {asgn.targetWpm} K/Dk · %{asgn.targetCompPct}
                                                </span>
                                                {asgn.dueDate && (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-semibold tabular-nums">
                                                        <Calendar className="w-3 h-3" />
                                                        {new Date(asgn.dueDate).toLocaleDateString('tr-TR')}
                                                    </span>
                                                )}
                                            </div>
                                            <h4 className="font-extrabold text-slate-900 text-sm">
                                                {asgn.title}
                                            </h4>
                                            {asgn.textTitle && (
                                                <p className="text-xs text-slate-500">
                                                    Metin: <span className="font-semibold text-slate-700">{asgn.textTitle}</span>
                                                </p>
                                            )}
                                        </div>

                                        <div className="flex items-center gap-1 shrink-0">
                                            <button
                                                type="button"
                                                onClick={() => openEditModal(asgn)}
                                                className="p-2 text-emerald-700 hover:bg-emerald-50 rounded-lg cursor-pointer"
                                                title="Çalışmayı Düzenle"
                                            >
                                                <Edit3 className="w-4 h-4" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(asgn.id)}
                                                className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                                                title="Sil"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>

                                    {asgn.instructions && (
                                        <p className="text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-xl px-3 py-2">
                                            {asgn.instructions}
                                        </p>
                                    )}

                                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                        <span className="font-semibold text-slate-400">Hedef:</span>
                                        {asgn.targetType === 'student' && asgn.targetStudent ? (
                                            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold">
                                                {asgn.targetStudent}
                                            </span>
                                        ) : (
                                            targetClasses.map((cls) => (
                                                <span
                                                    key={cls}
                                                    className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold"
                                                >
                                                    {formatClassLabel(cls)}
                                                </span>
                                            ))
                                        )}
                                    </div>
                                </div>

                                <TeacherImpactBadge
                                    metrics={metrics}
                                    personalNote={getNote('hizli_okuma', asgn.id)}
                                    onSaveNote={(note) => saveNote('hizli_okuma', asgn.id, note)}
                                    isPinned={isPinned(`hizli_okuma:${asgn.id}`)}
                                    onTogglePin={() => togglePin(archiveSnapshot)}
                                    accent="emerald"
                                    struggleLabel="Hedef Altı"
                                />
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Edit Modal */}
            {editingItem && (
                <ModalBackdrop
                    onClose={() => !isUpdating && setEditingItem(null)}
                    disabled={isUpdating}
                    className="fixed inset-0 bg-black/45 backdrop-blur-sm z-[9999] flex items-center justify-center p-4"
                >
                    <form
                        onSubmit={handleSaveEdit}
                        className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 animate-in zoom-in-95 duration-200"
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <div className="text-xs font-bold text-emerald-700 uppercase">
                                    Gönderilen Çalışmayı Düzenle
                                </div>
                                <h4 className="text-lg font-extrabold text-slate-900">
                                    {editingItem.title}
                                </h4>
                            </div>
                            <button
                                type="button"
                                onClick={() => setEditingItem(null)}
                                disabled={isUpdating}
                                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                                    Başlık
                                </label>
                                <input
                                    type="text"
                                    value={editTitle}
                                    onChange={(e) => setEditTitle(e.target.value)}
                                    className="w-full px-3.5 py-2 text-sm font-semibold bg-slate-50 border border-slate-200 rounded-xl"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                                    Egzersiz Türü
                                </label>
                                <select
                                    value={editExerciseType}
                                    onChange={(e) =>
                                        setEditExerciseType(
                                            e.target.value as HizliOkumaTeacherAssignment['exerciseType']
                                        )
                                    }
                                    className="w-full px-3.5 py-2 text-sm font-semibold bg-slate-50 border border-slate-200 rounded-xl"
                                >
                                    {EXERCISE_OPTIONS.map((opt) => (
                                        <option key={opt.value} value={opt.value}>
                                            {opt.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                                    Hazır Metin
                                </label>
                                <select
                                    value={editTextTitle}
                                    onChange={(e) => setEditTextTitle(e.target.value)}
                                    className="w-full px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl"
                                >
                                    <option value="">Öğrenci kendi seçsin</option>
                                    {(testTexts || []).map((t: any, idx: number) => (
                                        <option key={idx} value={t.title}>
                                            {t.title}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                                    Hedef Hız (K/Dk)
                                </label>
                                <input
                                    type="number"
                                    min={80}
                                    max={600}
                                    value={editTargetWpm}
                                    onChange={(e) => setEditTargetWpm(Number(e.target.value))}
                                    className="w-full px-3.5 py-2 text-sm font-bold text-emerald-700 bg-slate-50 border border-slate-200 rounded-xl tabular-nums"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                                    Hedef Anlama (%)
                                </label>
                                <input
                                    type="number"
                                    min={50}
                                    max={100}
                                    value={editTargetCompPct}
                                    onChange={(e) => setEditTargetCompPct(Number(e.target.value))}
                                    className="w-full px-3.5 py-2 text-sm font-bold text-emerald-700 bg-slate-50 border border-slate-200 rounded-xl tabular-nums"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                                    Yönerge
                                </label>
                                <textarea
                                    value={editInstructions}
                                    onChange={(e) => setEditInstructions(e.target.value)}
                                    rows={2}
                                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl resize-none"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                                    Son Teslim Tarihi
                                </label>
                                <input
                                    type="date"
                                    value={editDueDate}
                                    onChange={(e) => setEditDueDate(e.target.value)}
                                    className="w-full px-3.5 py-2 text-sm font-semibold bg-slate-50 border border-slate-200 rounded-xl"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                                Özel Okuma Metni
                            </label>
                            <textarea
                                value={editCustomText}
                                onChange={(e) => setEditCustomText(e.target.value)}
                                rows={2}
                                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl resize-none"
                            />
                        </div>

                        <div className="space-y-2 pt-2 border-t border-slate-100">
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setEditTargetType('class')}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                                        editTargetType === 'class'
                                            ? 'bg-emerald-600 text-white'
                                            : 'bg-slate-100 text-slate-600'
                                    }`}
                                >
                                    Sınıflar
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setEditTargetType('student')}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                                        editTargetType === 'student'
                                            ? 'bg-emerald-600 text-white'
                                            : 'bg-slate-100 text-slate-600'
                                    }`}
                                >
                                    Bireysel Öğrenci
                                </button>
                            </div>
                            {editTargetType === 'class' ? (
                                <div className="flex flex-wrap gap-2">
                                    {availableClasses.map((cls) => {
                                        const active = editClasses.includes(cls);
                                        return (
                                            <button
                                                key={cls}
                                                type="button"
                                                onClick={() =>
                                                    toggleClass(cls, editClasses, setEditClasses)
                                                }
                                                className={`px-2.5 py-1 rounded-lg border text-xs font-bold cursor-pointer ${
                                                    active
                                                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                                        : 'bg-white border-slate-200 text-slate-600'
                                                }`}
                                            >
                                                {formatClassLabel(cls)}
                                            </button>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <select
                                        value={editStudentClass}
                                        onChange={(e) => {
                                            setEditStudentClass(e.target.value);
                                            setEditStudent('');
                                        }}
                                        className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl"
                                    >
                                        {availableClasses.map((cls) => (
                                            <option key={cls} value={cls}>
                                                {formatClassLabel(cls)}
                                            </option>
                                        ))}
                                    </select>
                                    <select
                                        value={editStudent}
                                        onChange={(e) => setEditStudent(e.target.value)}
                                        className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl"
                                    >
                                        <option value="">Öğrenci seçin...</option>
                                        {(displayClasses[editStudentClass] || []).map((stu) => (
                                            <option key={stu} value={stu}>
                                                {stu}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}
                        </div>

                        <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                            <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                Değişiklikler öğrenci ekranına anında yansır.
                            </span>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    disabled={isUpdating}
                                    onClick={() => setEditingItem(null)}
                                    className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                                >
                                    İptal
                                </button>
                                <button
                                    type="submit"
                                    disabled={isUpdating}
                                    className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm cursor-pointer disabled:opacity-50"
                                >
                                    {isUpdating ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
                                </button>
                            </div>
                        </div>
                    </form>
                </ModalBackdrop>
            )}
        </div>
    );
};
