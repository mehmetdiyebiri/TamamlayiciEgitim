import React, { useEffect, useMemo, useState } from 'react';
import {
    BookOpen,
    Brain,
    Calendar,
    Edit3,
    FileText,
    Plus,
    Send,
    Trash2,
    Users,
    User,
    X,
    CheckCircle2,
} from 'lucide-react';
import { ALL_MAKALE_ARTICLES } from '../../data/makaleArticles';
import { MakaleSubmission } from '../../data/makaleSubmissionsService';
import {
    MakaleTeacherAssignment,
    createMakaleAssignment,
    deleteMakaleAssignment,
    subscribeMakaleAssignments,
    updateMakaleAssignment,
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

interface MakaleAssignmentsAndArchiveTabProps {
    mode: 'assignments' | 'archive';
    state: any;
    actions: any;
    activeSubmissions: MakaleSubmission[];
    availableClasses: string[];
    classesData: Record<string, string[]>;
}

const normCls = (c?: string) => String(c || '').replace(/[\s\-_/]/g, '').toLowerCase();

const CATEGORY_LABELS: Record<MakaleTeacherAssignment['category'], string> = {
    makale: 'Makale Analizi',
    sozel_mantik: 'Sözel Mantık',
    paragraf: 'Paragraf & Anlama',
};

export const MakaleAssignmentsAndArchiveTab: React.FC<MakaleAssignmentsAndArchiveTabProps> = ({
    mode,
    state,
    actions,
    activeSubmissions,
    availableClasses,
    classesData,
}) => {
    const schoolId: string = state?.activeSchoolId || 'default';
    const currentUser = state?.currentUser;
    const {
        teacherKey,
        teacherName,
        getNote,
        saveNote,
        isPinned,
        togglePin,
    } = useTeacherArchive(schoolId, currentUser);

    const [assignments, setAssignments] = useState<MakaleTeacherAssignment[]>([]);
    const [showCreateForm, setShowCreateForm] = useState(false);

    // Create form state
    const [title, setTitle] = useState('');
    const [category, setCategory] = useState<MakaleTeacherAssignment['category']>('makale');
    const [articleId, setArticleId] = useState<number>(ALL_MAKALE_ARTICLES[0]?.id || 1);
    const [customInstructions, setCustomInstructions] = useState('');
    const [customQuestions, setCustomQuestions] = useState<
        Array<{ id: string; prompt: string; answer?: string }>
    >([]);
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
    const [editingItem, setEditingItem] = useState<MakaleTeacherAssignment | null>(null);
    const [editTitle, setEditTitle] = useState('');
    const [editCategory, setEditCategory] = useState<MakaleTeacherAssignment['category']>('makale');
    const [editArticleId, setEditArticleId] = useState<number>(ALL_MAKALE_ARTICLES[0]?.id || 1);
    const [editInstructions, setEditInstructions] = useState('');
    const [editQuestions, setEditQuestions] = useState<
        Array<{ id: string; prompt: string; answer?: string }>
    >([]);
    const [editTargetType, setEditTargetType] = useState<'class' | 'student'>('class');
    const [editClasses, setEditClasses] = useState<string[]>([]);
    const [editStudentClass, setEditStudentClass] = useState<string>('');
    const [editStudent, setEditStudent] = useState<string>('');
    const [editDueDate, setEditDueDate] = useState<string>('');
    const [isUpdating, setIsUpdating] = useState(false);

    useEffect(() => {
        return subscribeMakaleAssignments(schoolId, setAssignments);
    }, [schoolId]);

    const computeImpactForAssignment = (asgn: MakaleTeacherAssignment): StudyImpactMetrics => {
        // Determine expected students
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
            Object.entries(classesData || {}).forEach(([cls, students]) => {
                if (targetClassNorms.size === 0 || targetClassNorms.has(normCls(cls))) {
                    expectedCount += Array.isArray(students) ? students.length : 0;
                }
            });
        }

        // Match submissions relevant to this assignment
        const matched = activeSubmissions.filter((sub) => {
            if (asgn.category === 'makale' && asgn.articleId && sub.articleId !== asgn.articleId) {
                return false;
            }
            if (asgn.targetType === 'student' && asgn.targetStudent) {
                return isSameStudent(sub.studentName || '', asgn.targetStudent);
            }
            if (targetClassNorms.size > 0) {
                return targetClassNorms.has(normCls(sub.studentClass));
            }
            return true;
        });

        // Deduplicate by student (latest submission per student)
        const byStudent = new Map<string, MakaleSubmission>();
        matched.forEach((s) => {
            const key = String(s.studentId || s.studentName || s.id).toLocaleLowerCase('tr-TR');
            const prev = byStudent.get(key);
            if (!prev || new Date(s.submittedAt || 0).getTime() >= new Date(prev.submittedAt || 0).getTime()) {
                byStudent.set(key, s);
            }
        });

        const uniqueSubs = Array.from(byStudent.values());
        const completedCount = uniqueSubs.length;

        const scores: number[] = uniqueSubs.map((s) => {
            if (typeof s.teacherReview?.score === 'number') return s.teacherReview.score;
            if (typeof (s.workspaceInput as any)?.aiScore === 'number') {
                return Number((s.workspaceInput as any).aiScore);
            }
            return s.isPassed ? 90 : 45;
        });

        const avgSuccessRate =
            scores.length > 0
                ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
                : null;

        const struggledCount = uniqueSubs.filter((s) => !s.isPassed || Boolean(s.distractorType)).length;
        const totalItemCount = Math.max(
            1,
            (asgn.customQuestions?.length || 0) + (asgn.articleId ? 1 : 0)
        );

        return computeStudyImpactMetrics({
            expectedStudentCount: expectedCount,
            completedStudentCount: completedCount,
            avgSuccessRate,
            struggledItemCount: struggledCount,
            totalItemCount,
        });
    };

    const impactsById = useMemo(() => {
        const map: Record<string, StudyImpactMetrics> = {};
        assignments.forEach((a) => {
            map[a.id] = computeImpactForAssignment(a);
        });
        return map;
    }, [assignments, activeSubmissions, classesData]);

    const buildArchiveItem = (asgn: MakaleTeacherAssignment): TeacherArchiveItem => {
        const metrics = impactsById[asgn.id] || computeImpactForAssignment(asgn);
        const targetClasses =
            asgn.targetClasses && asgn.targetClasses.length > 0
                ? asgn.targetClasses
                : asgn.targetClass
                ? [asgn.targetClass]
                : [];
        const qCount = asgn.customQuestions?.length || 0;
        return {
            id: `makale:${asgn.id}`,
            sourceId: asgn.id,
            module: 'makale',
            subject: CATEGORY_LABELS[asgn.category] || 'Makale & Sözel Mantık',
            gradeLevel: extractGradeLevelFromClasses(targetClasses),
            year: extractYearFromDate(asgn.createdAt, state?.activeAcademicYear),
            title: asgn.title,
            subtitle: asgn.articleTitle || CATEGORY_LABELS[asgn.category],
            targetClasses,
            targetType: asgn.targetType,
            targetStudent: asgn.targetStudent,
            dueDate: asgn.dueDate,
            itemCount: qCount > 0 ? qCount : 1,
            itemCountLabel: qCount > 0 ? `${qCount} Ek Soru + Metin` : CATEGORY_LABELS[asgn.category],
            createdAt: asgn.createdAt,
            createdBy: asgn.createdBy || teacherName,
            teacherKey,
            pinned: isPinned(`makale:${asgn.id}`),
            impact: metrics,
            personalNote: getNote('makale', asgn.id),
            clonePayload: { ...asgn },
        };
    };

    const archiveItems = useMemo<TeacherArchiveItem[]>(() => {
        return assignments
            .filter((a) => isItemOwnedByTeacher(a.createdBy, currentUser))
            .map(buildArchiveItem);
    }, [assignments, impactsById, currentUser, getNote, isPinned, teacherKey, teacherName]);

    const handleToggleClass = (cls: string, list: string[], setter: (next: string[]) => void) => {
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
            actions?.showToast?.('Lütfen hedef öğrenciyi seçin.', 'error');
            return;
        }
        setIsSaving(true);
        try {
            const art = ALL_MAKALE_ARTICLES.find((a) => a.id === articleId);
            const cleanedQuestions = customQuestions
                .filter((q) => q.prompt.trim().length > 0)
                .map((q) => ({ id: q.id, prompt: q.prompt.trim(), answer: q.answer?.trim() || '' }));

            await createMakaleAssignment(schoolId, {
                title: title.trim(),
                category,
                articleId: category === 'makale' ? articleId : undefined,
                articleTitle: category === 'makale' ? art?.title : undefined,
                customInstructions: customInstructions.trim() || undefined,
                customQuestions: cleanedQuestions.length > 0 ? cleanedQuestions : undefined,
                targetType,
                targetClasses: targetType === 'class' ? selectedClasses : selectedStudentClass ? [selectedStudentClass] : [],
                targetClass: targetType === 'class' ? selectedClasses[0] : selectedStudentClass,
                targetStudent: targetType === 'student' ? selectedStudent : undefined,
                dueDate: dueDate || undefined,
                createdBy: currentUser?.username || teacherName,
            });
            actions?.showToast?.('Çalışma öğrencilere gönderildi ve bireysel arşivinize eklendi.', 'success');
            setTitle('');
            setCustomInstructions('');
            setCustomQuestions([]);
            setDueDate('');
            setShowCreateForm(false);
        } finally {
            setIsSaving(false);
        }
    };

    const openEditModal = (item: MakaleTeacherAssignment) => {
        setEditingItem(item);
        setEditTitle(item.title);
        setEditCategory(item.category);
        setEditArticleId(item.articleId || ALL_MAKALE_ARTICLES[0]?.id || 1);
        setEditInstructions(item.customInstructions || '');
        setEditQuestions(
            Array.isArray(item.customQuestions)
                ? item.customQuestions.map((q) => ({ ...q }))
                : []
        );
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
            const art = ALL_MAKALE_ARTICLES.find((a) => a.id === editArticleId);
            const cleanedQuestions = editQuestions
                .filter((q) => q.prompt.trim().length > 0)
                .map((q) => ({ id: q.id, prompt: q.prompt.trim(), answer: q.answer?.trim() || '' }));

            await updateMakaleAssignment(schoolId, editingItem.id, {
                title: editTitle.trim(),
                category: editCategory,
                articleId: editCategory === 'makale' ? editArticleId : undefined,
                articleTitle: editCategory === 'makale' ? art?.title : undefined,
                customInstructions: editInstructions.trim() || undefined,
                customQuestions: cleanedQuestions.length > 0 ? cleanedQuestions : [],
                targetType: editTargetType,
                targetClasses: editTargetType === 'class' ? editClasses : editStudentClass ? [editStudentClass] : [],
                targetClass: editTargetType === 'class' ? editClasses[0] : editStudentClass,
                targetStudent: editTargetType === 'student' ? editStudent : undefined,
                dueDate: editDueDate || undefined,
            });
            actions?.showToast?.('Çalışma güncellendi; değişiklikler öğrenci ekranına anında yansıdı.', 'success');
            setEditingItem(null);
        } finally {
            setIsUpdating(false);
        }
    };

    const handleDelete = async (id: string) => {
        await deleteMakaleAssignment(schoolId, id);
        actions?.showToast?.('Atama silindi.', 'info');
    };

    const handleCloneFromArchive = async (
        item: TeacherArchiveItem,
        options: CloneDispatchOptions
    ) => {
        const src = item.clonePayload as MakaleTeacherAssignment;
        await createMakaleAssignment(schoolId, {
            title: options.title,
            category: src.category || 'makale',
            articleId: src.articleId,
            articleTitle: src.articleTitle,
            workshopId: src.workshopId,
            customInstructions: src.customInstructions,
            customQuestions: src.customQuestions,
            targetType: 'class',
            targetClasses: options.classes,
            targetClass: options.classes[0],
            dueDate: options.dueDate || undefined,
            createdBy: currentUser?.username || teacherName,
        });
        actions?.showToast?.(
            `"${options.title}" ${options.classes.length} sınıfa başarıyla kopyalanıp gönderildi.`,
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
                moduleDisplayName="Makale & Sözel Mantık"
                onCloneToClasses={handleCloneFromArchive}
                onSaveNote={(item, note) => saveNote('makale', item.sourceId, note)}
                onTogglePin={(item) => togglePin(item)}
                isPinned={isPinned}
                struggleLabel="Zorlanılan"
            />
        );
    }

    return (
        <div className="space-y-6 animate-in fade-in">
            {/* Header Bar */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                        <Send className="w-5 h-5 text-emerald-600" />
                        Makale & Sözel Mantık Çalışma Atamaları
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Sınıflara veya bireysel öğrencilere makale/sözel mantık çalışması atayın, sonradan düzenleyin ve otomatik Etki Derecesi ile verimliliği izleyin.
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

            {/* Create Assignment Form */}
            {showCreateForm && (
                <form
                    onSubmit={handleCreate}
                    className="bg-white rounded-2xl border border-emerald-200 shadow-sm p-6 space-y-5 animate-in fade-in"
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
                                placeholder="Örn: Haftalık Makale Analizi & Çeldirici Pratiği"
                                className="w-full px-3.5 py-2.5 text-sm font-semibold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">
                                Çalışma Türü
                            </label>
                            <select
                                value={category}
                                onChange={(e) =>
                                    setCategory(e.target.value as MakaleTeacherAssignment['category'])
                                }
                                className="w-full px-3.5 py-2.5 text-sm font-semibold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 cursor-pointer"
                            >
                                <option value="makale">Makale Analizi (Kütüphaneden Seç)</option>
                                <option value="sozel_mantik">Sözel Mantık Çalışması</option>
                                <option value="paragraf">Paragraf & Anlama Pratiği</option>
                            </select>
                        </div>
                    </div>

                    {category === 'makale' && (
                        <div>
                            <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">
                                Atanacak Makale
                            </label>
                            <select
                                value={articleId}
                                onChange={(e) => setArticleId(Number(e.target.value))}
                                className="w-full px-3.5 py-2.5 text-sm font-semibold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 cursor-pointer"
                            >
                                {ALL_MAKALE_ARTICLES.map((art) => (
                                    <option key={art.id} value={art.id}>
                                        #{art.id} — {art.title} ({art.category})
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">
                                Öğretmen Yönergesi / Notu
                            </label>
                            <textarea
                                value={customInstructions}
                                onChange={(e) => setCustomInstructions(e.target.value)}
                                rows={2}
                                placeholder="Öğrencinin dikkat etmesi gereken noktaları yazın..."
                                className="w-full px-3.5 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 resize-none"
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
                                className="w-full px-3.5 py-2.5 text-sm font-semibold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500"
                            />
                        </div>
                    </div>

                    {/* Optional Custom Questions */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <label className="text-xs font-bold text-slate-600 uppercase">
                                Ek Değerlendirme Soruları (İsteğe Bağlı)
                            </label>
                            <button
                                type="button"
                                onClick={() =>
                                    setCustomQuestions((prev) => [
                                        ...prev,
                                        { id: `mq_${Date.now()}_${prev.length}`, prompt: '', answer: '' },
                                    ])
                                }
                                className="text-xs font-bold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1 cursor-pointer"
                            >
                                <Plus className="w-3.5 h-3.5" /> Soru Ekle
                            </button>
                        </div>
                        {customQuestions.map((q, idx) => (
                            <div
                                key={q.id}
                                className="flex flex-col sm:flex-row gap-2 bg-slate-50 border border-slate-200 rounded-xl p-2.5"
                            >
                                <input
                                    type="text"
                                    value={q.prompt}
                                    onChange={(e) =>
                                        setCustomQuestions((prev) =>
                                            prev.map((item, i) =>
                                                i === idx ? { ...item, prompt: e.target.value } : item
                                            )
                                        )
                                    }
                                    placeholder={`${idx + 1}. Açık uçlu veya değerlendirme sorusu...`}
                                    className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg outline-none focus:border-emerald-500"
                                />
                                <button
                                    type="button"
                                    onClick={() =>
                                        setCustomQuestions((prev) => prev.filter((_, i) => i !== idx))
                                    }
                                    className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer self-end sm:self-center"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        ))}
                    </div>

                    {/* Target Selection */}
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
                                                handleToggleClass(cls, selectedClasses, setSelectedClasses)
                                            }
                                            className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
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
                                    {(classesData[selectedStudentClass] || []).map((stu) => (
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

            {/* Active Sent Assignments List */}
            {assignments.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
                    <BookOpen className="w-8 h-8 text-slate-300 mx-auto" />
                    <h4 className="text-sm font-bold text-slate-800">
                        Henüz atanmış makale veya sözel mantık çalışması yok
                    </h4>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                        "Yeni Çalışma Ata" butonunu kullanarak sınıflara veya bireysel öğrencilere hedefli çalışma gönderebilir, Etki Derecesi ve verimlilik notlarıyla takip edebilirsiniz.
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
                                                    {asgn.category === 'sozel_mantik' ? (
                                                        <Brain className="w-3 h-3" />
                                                    ) : asgn.category === 'paragraf' ? (
                                                        <FileText className="w-3 h-3" />
                                                    ) : (
                                                        <BookOpen className="w-3 h-3" />
                                                    )}
                                                    {CATEGORY_LABELS[asgn.category]}
                                                </span>
                                                {asgn.dueDate && (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-semibold tabular-nums">
                                                        <Calendar className="w-3 h-3" />
                                                        Son: {new Date(asgn.dueDate).toLocaleDateString('tr-TR')}
                                                    </span>
                                                )}
                                            </div>
                                            <h4 className="font-extrabold text-slate-900 text-sm leading-snug">
                                                {asgn.title}
                                            </h4>
                                            {asgn.articleTitle && (
                                                <p className="text-xs text-slate-500">
                                                    Metin: <span className="font-semibold text-slate-700">{asgn.articleTitle}</span>
                                                </p>
                                            )}
                                        </div>

                                        <div className="flex items-center gap-1 shrink-0">
                                            <button
                                                type="button"
                                                onClick={() => openEditModal(asgn)}
                                                className="p-2 text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                                                title="Çalışmayı Düzenle"
                                            >
                                                <Edit3 className="w-4 h-4" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(asgn.id)}
                                                className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                                title="Atamayı Sil"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>

                                    {asgn.customInstructions && (
                                        <p className="text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-xl px-3 py-2">
                                            {asgn.customInstructions}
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
                                        {asgn.customQuestions && asgn.customQuestions.length > 0 && (
                                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold">
                                                +{asgn.customQuestions.length} Ek Soru
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <TeacherImpactBadge
                                    metrics={metrics}
                                    personalNote={getNote('makale', asgn.id)}
                                    onSaveNote={(note) => saveNote('makale', asgn.id, note)}
                                    isPinned={isPinned(`makale:${asgn.id}`)}
                                    onTogglePin={() => togglePin(archiveSnapshot)}
                                    accent="emerald"
                                    struggleLabel="Zorlanılan"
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
                                    className="w-full px-3.5 py-2 text-sm font-semibold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                                    Kategori
                                </label>
                                <select
                                    value={editCategory}
                                    onChange={(e) =>
                                        setEditCategory(
                                            e.target.value as MakaleTeacherAssignment['category']
                                        )
                                    }
                                    className="w-full px-3.5 py-2 text-sm font-semibold bg-slate-50 border border-slate-200 rounded-xl"
                                >
                                    <option value="makale">Makale Analizi</option>
                                    <option value="sozel_mantik">Sözel Mantık</option>
                                    <option value="paragraf">Paragraf & Anlama</option>
                                </select>
                            </div>
                        </div>

                        {editCategory === 'makale' && (
                            <div>
                                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                                    Makale Seçimi
                                </label>
                                <select
                                    value={editArticleId}
                                    onChange={(e) => setEditArticleId(Number(e.target.value))}
                                    className="w-full px-3.5 py-2 text-sm font-semibold bg-slate-50 border border-slate-200 rounded-xl"
                                >
                                    {ALL_MAKALE_ARTICLES.map((art) => (
                                        <option key={art.id} value={art.id}>
                                            #{art.id} — {art.title}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                                    Öğretmen Yönergesi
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

                        {/* Edit Custom Questions */}
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <label className="text-xs font-bold text-slate-600 uppercase">
                                    Ek Sorular ({editQuestions.length})
                                </label>
                                <button
                                    type="button"
                                    onClick={() =>
                                        setEditQuestions((prev) => [
                                            ...prev,
                                            { id: `mq_${Date.now()}_${prev.length}`, prompt: '', answer: '' },
                                        ])
                                    }
                                    className="text-xs font-bold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1 cursor-pointer"
                                >
                                    <Plus className="w-3.5 h-3.5" /> Soru Ekle
                                </button>
                            </div>
                            {editQuestions.map((q, idx) => (
                                <div key={q.id} className="flex items-center gap-2">
                                    <input
                                        type="text"
                                        value={q.prompt}
                                        onChange={(e) =>
                                            setEditQuestions((prev) =>
                                                prev.map((item, i) =>
                                                    i === idx ? { ...item, prompt: e.target.value } : item
                                                )
                                            )
                                        }
                                        placeholder={`${idx + 1}. Soru metni`}
                                        className="flex-1 px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                                    />
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setEditQuestions((prev) => prev.filter((_, i) => i !== idx))
                                        }
                                        className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            ))}
                        </div>

                        {/* Edit Target */}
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
                                                    handleToggleClass(cls, editClasses, setEditClasses)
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
                                        {(classesData[editStudentClass] || []).map((stu) => (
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
