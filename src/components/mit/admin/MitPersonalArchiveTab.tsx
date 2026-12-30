import React, { useEffect, useMemo, useState } from 'react';
import {
    getCustomExamSubmissions,
    getCustomMitExams,
    saveCustomMitExam,
} from '../../../services/customMitExamService';
import {
    getMentalMathResults,
    getSchoolMitAnalyticsConfig,
    getStudySessions,
    MitAssignmentRecord,
    MitMentalMathRecord,
    MitStudySessionRecord,
    saveMitAssignment,
    updateMitAssignment,
    deleteMitAssignment,
} from '../../../services/mitAnalyticsService';
import { CustomMitExam, CustomMitExamResult } from '../../../types/customMitExam';
import { useTeacherArchive } from '../../../hooks/useTeacherArchive';
import {
    TeacherPersonalArchiveView,
    CloneDispatchOptions,
} from '../../alim/TeacherPersonalArchiveView';
import { TeacherImpactBadge } from '../../alim/TeacherImpactBadge';
import {
    TeacherArchiveItem,
    computeStudyImpactMetrics,
    extractGradeLevelFromClasses,
    extractYearFromDate,
    isItemOwnedByTeacher,
} from '../../../utils/teacherImpactArchiveEngine';
import { normalizeHomeworkClassKey, formatClassLabel } from '../../../lib/utils';
import { ModalBackdrop } from '../../ui/Modals';
import { Edit2, Trash2, Save, X, BookOpen, Calendar, Users } from 'lucide-react';

interface MitPersonalArchiveTabProps {
    state?: any;
    actions?: any;
}

export const MitPersonalArchiveTab: React.FC<MitPersonalArchiveTabProps> = ({
    state,
    actions,
}) => {
    const schoolId = state?.activeSchoolId || 'default';
    const currentUser = state?.currentUser;
    const classesData: Record<string, string[]> = state?.classes || {};
    const availableClasses = useMemo(() => Object.keys(classesData).sort(), [classesData]);

    const { teacherKey, teacherName, getNote, saveNote, isPinned, togglePin } = useTeacherArchive(
        schoolId,
        currentUser
    );

    const [exams, setExams] = useState<CustomMitExam[]>([]);
    const [examSubs, setExamSubs] = useState<CustomMitExamResult[]>([]);
    const [mitAssignments, setMitAssignments] = useState<MitAssignmentRecord[]>([]);
    const [studySessions, setStudySessions] = useState<MitStudySessionRecord[]>([]);
    const [mentalResults, setMentalResults] = useState<MitMentalMathRecord[]>([]);
    const [editingAsgn, setEditingAsgn] = useState<MitAssignmentRecord | null>(null);
    const [savingAsgn, setSavingAsgn] = useState(false);

    const loadAll = async () => {
        const [ex, subs, cfg, studies, mental] = await Promise.all([
            getCustomMitExams(),
            getCustomExamSubmissions(),
            getSchoolMitAnalyticsConfig(schoolId),
            getStudySessions(schoolId),
            getMentalMathResults(schoolId),
        ]);
        setExams(ex);
        setExamSubs(subs);
        setMitAssignments(cfg.assignments || []);
        setStudySessions(studies);
        setMentalResults(mental);
    };

    useEffect(() => {
        loadAll();
    }, [schoolId]);

    const notify = (msg: string, type: string = 'success') => {
        actions?.showToast?.(msg, type);
    };

    const computeStudyAssignmentImpact = (asg: MitAssignmentRecord) => {
        const targetNorm = normalizeHomeworkClassKey(asg.targetClass || '');
        const matchedKey = Object.keys(classesData).find(
            (k) => normalizeHomeworkClassKey(k) === targetNorm
        );
        const expected =
            asg.targetType === 'student'
                ? 1
                : matchedKey && Array.isArray(classesData[matchedKey])
                ? classesData[matchedKey].length
                : 0;

        const titleNorm = (asg.itemTitle || '').trim().toLocaleLowerCase('tr-TR');
        const matchedStudies = studySessions.filter((s) => {
            const topicMatch = (s.topic || '').trim().toLocaleLowerCase('tr-TR').includes(titleNorm) ||
                titleNorm.includes((s.topic || '').trim().toLocaleLowerCase('tr-TR'));
            if (!topicMatch) return false;
            if (asg.targetType === 'student' && asg.targetStudentName) {
                return normalizeHomeworkClassKey(s.studentName) === normalizeHomeworkClassKey(asg.targetStudentName);
            }
            return !targetNorm || normalizeHomeworkClassKey(s.studentClass) === targetNorm;
        });

        const matchedMental = mentalResults.filter((m) => {
            const catMatch = (m.category || '').trim().toLocaleLowerCase('tr-TR').includes(titleNorm) ||
                titleNorm.includes((m.category || '').trim().toLocaleLowerCase('tr-TR'));
            if (!catMatch) return false;
            if (asg.targetType === 'student' && asg.targetStudentName) {
                return normalizeHomeworkClassKey(m.studentName) === normalizeHomeworkClassKey(asg.targetStudentName);
            }
            return !targetNorm || normalizeHomeworkClassKey(m.studentClass) === targetNorm;
        });

        const uniqueStudents = new Set<string>();
        const scores: number[] = [];
        let struggled = 0;

        matchedStudies.forEach((s) => {
            uniqueStudents.add(normalizeHomeworkClassKey(s.studentName));
            const pct = s.totalQuestions > 0 ? Math.round((s.score / s.totalQuestions) * 100) : 0;
            scores.push(pct);
            if (pct < 60) struggled += 1;
        });

        if (matchedStudies.length === 0 && matchedMental.length > 0) {
            const byStudent = new Map<string, { total: number; correct: number }>();
            matchedMental.forEach((m) => {
                const k = normalizeHomeworkClassKey(m.studentName);
                uniqueStudents.add(k);
                const prev = byStudent.get(k) || { total: 0, correct: 0 };
                prev.total += 1;
                if (m.correct) prev.correct += 1;
                byStudent.set(k, prev);
            });
            byStudent.forEach((st) => {
                const pct = st.total > 0 ? Math.round((st.correct / st.total) * 100) : 0;
                scores.push(pct);
                if (pct < 60) struggled += 1;
            });
        }

        const avgSuccess =
            scores.length > 0
                ? scores.reduce((acc, v) => acc + v, 0) / scores.length
                : null;

        return computeStudyImpactMetrics({
            expectedStudentCount: Math.max(expected, uniqueStudents.size),
            completedStudentCount: uniqueStudents.size,
            avgSuccessRate: avgSuccess,
            struggledItemCount: struggled,
            totalItemCount: Math.max(1, matchedStudies[0]?.totalQuestions || 5),
        });
    };

    const archiveItems = useMemo<TeacherArchiveItem[]>(() => {
        const list: TeacherArchiveItem[] = [];

        // 1. Custom M.İ.T Exams owned by this teacher
        exams.forEach((exam) => {
            const owner = exam.teacherUsername || exam.teacherName;
            if (!isItemOwnedByTeacher(owner, currentUser)) return;
            const subs = examSubs.filter((s) => s.examId === exam.id);
            let expected = 0;
            if (exam.targetType === 'students') {
                expected = exam.targetStudents.length;
            } else {
                const seen = new Set<string>();
                (exam.targetClasses || []).forEach((cls) => {
                    const matchedKey = Object.keys(classesData).find(
                        (k) => normalizeHomeworkClassKey(k) === normalizeHomeworkClassKey(cls)
                    );
                    const roster = matchedKey ? classesData[matchedKey] || [] : [];
                    roster.forEach((s) => seen.add(`${normalizeHomeworkClassKey(matchedKey || cls)}_${normalizeHomeworkClassKey(s)}`));
                });
                expected = seen.size;
            }
            const avgSuccess =
                subs.length > 0
                    ? subs.reduce((acc, s) => acc + (Number(s.score) || 0), 0) / subs.length
                    : null;
            const qStats: Record<number, { attempts: number; wrong: number }> = {};
            subs.forEach((sub) => {
                (sub.answers || []).forEach((a) => {
                    if (!qStats[a.questionId]) qStats[a.questionId] = { attempts: 0, wrong: 0 };
                    qStats[a.questionId].attempts += 1;
                    if (!a.isCorrect) qStats[a.questionId].wrong += 1;
                });
            });
            const struggled = Object.values(qStats).filter(
                (st) => st.attempts > 0 && st.wrong / st.attempts >= 0.4
            ).length;

            const impact = computeStudyImpactMetrics({
                expectedStudentCount: Math.max(expected, subs.length),
                completedStudentCount: subs.length,
                avgSuccessRate: avgSuccess,
                struggledItemCount: struggled,
                totalItemCount: exam.questions.length,
            });
            const sourceId = `exam_${exam.id}`;
            const archiveId = `mit:${sourceId}`;
            list.push({
                id: archiveId,
                sourceId,
                module: 'mit',
                subject: 'M.İ.T Matematik (Sınav)',
                gradeLevel: String(exam.grade),
                year: extractYearFromDate(exam.createdAt, state?.activeAcademicYear),
                title: exam.title,
                subtitle: exam.description,
                targetClasses: exam.targetClasses || [],
                targetType: exam.targetType === 'students' ? 'student' : 'class',
                dueDate: exam.dueDate || '',
                itemCount: exam.questions.length,
                itemCountLabel: `${exam.questions.length} Soru`,
                createdAt: exam.createdAt,
                createdBy: owner || teacherName,
                teacherKey,
                pinned: isPinned(archiveId),
                impact,
                personalNote: getNote('mit', sourceId),
                clonePayload: { kind: 'custom_exam', exam },
            });
        });

        // 2. M.İ.T Topic / Practice Assignments owned by this teacher
        mitAssignments.forEach((asg) => {
            if (!isItemOwnedByTeacher(asg.assignedBy, currentUser)) return;
            const impact = computeStudyAssignmentImpact(asg);
            const sourceId = `asgn_${asg.id}`;
            const archiveId = `mit:${sourceId}`;
            list.push({
                id: archiveId,
                sourceId,
                module: 'mit',
                subject:
                    asg.assignMode === 'topic'
                        ? 'M.İ.T Konu Çalışması'
                        : 'M.İ.T Zihinsel Antrenman',
                gradeLevel: extractGradeLevelFromClasses(asg.targetClass ? [asg.targetClass] : []),
                year: extractYearFromDate(asg.createdAt, state?.activeAcademicYear),
                title: asg.itemTitle,
                subtitle:
                    asg.assignMode === 'topic'
                        ? `Zorluk: ${asg.difficulty || 'orta'}`
                        : 'Zihinden İşlem & Pratik',
                targetClasses: asg.targetClass ? [asg.targetClass] : [],
                targetType: asg.targetType,
                targetStudent: asg.targetStudentName || '',
                dueDate: asg.dueDate || '',
                itemCount: 1,
                itemCountLabel: asg.assignMode === 'topic' ? 'Konu Seti' : 'Antrenman',
                createdAt: asg.createdAt,
                createdBy: asg.assignedBy || teacherName,
                teacherKey,
                pinned: isPinned(archiveId),
                impact,
                personalNote: getNote('mit', sourceId),
                clonePayload: { kind: 'study_assignment', assignment: asg },
            });
        });

        return list;
    }, [
        exams,
        examSubs,
        mitAssignments,
        studySessions,
        mentalResults,
        classesData,
        currentUser,
        state?.activeAcademicYear,
        teacherName,
        teacherKey,
        isPinned,
        getNote,
    ]);

    const handleCloneFromArchive = async (
        item: TeacherArchiveItem,
        opts: CloneDispatchOptions
    ) => {
        const payload = item.clonePayload;
        if (payload?.kind === 'custom_exam' && payload.exam) {
            const srcExam: CustomMitExam = payload.exam;
            const clonedExam: CustomMitExam = {
                ...JSON.parse(JSON.stringify(srcExam)),
                id: `mit-exam-${Date.now()}`,
                title: opts.title,
                targetType: 'class',
                targetClasses: opts.classes,
                targetStudents: [],
                dueDate: opts.dueDate || '',
                teacherName: currentUser?.name || currentUser?.username || teacherName,
                teacherUsername: currentUser?.username || currentUser?.name || '',
                createdAt: new Date().toISOString().split('T')[0],
                status: 'active',
            };
            const ok = await saveCustomMitExam(clonedExam);
            if (ok) {
                notify(`"${opts.title}" seçilen ${opts.classes.length} sınıfa kopyalanıp gönderildi.`);
                await loadAll();
            } else {
                notify('Sınav kopyalanırken bir hata oluştu.', 'error');
            }
            return;
        }

        if (payload?.kind === 'study_assignment' && payload.assignment) {
            const srcAsg: MitAssignmentRecord = payload.assignment;
            for (const cls of opts.classes) {
                await saveMitAssignment(schoolId, {
                    targetType: 'class',
                    targetClass: cls,
                    assignMode: srcAsg.assignMode,
                    itemTitle: opts.title,
                    difficulty: srcAsg.difficulty || 'orta',
                    dueDate: opts.dueDate || '',
                    assignedBy: currentUser?.username || currentUser?.name || teacherName,
                });
            }
            notify(`"${opts.title}" seçilen ${opts.classes.length} sınıfa kopyalanıp gönderildi.`);
            await loadAll();
        }
    };

    const handleSaveEditedAsgn = async () => {
        if (!editingAsgn) return;
        setSavingAsgn(true);
        try {
            const updated = await updateMitAssignment(schoolId, editingAsgn.id, {
                itemTitle: editingAsgn.itemTitle.trim(),
                difficulty: editingAsgn.difficulty,
                targetType: editingAsgn.targetType,
                targetClass: editingAsgn.targetClass,
                targetStudentName: editingAsgn.targetStudentName,
                dueDate: editingAsgn.dueDate || '',
            });
            setMitAssignments(updated.assignments || []);
            setEditingAsgn(null);
            notify('M.İ.T çalışma ataması güncellendi.');
        } finally {
            setSavingAsgn(false);
        }
    };

    const handleDeleteAsgn = async (id: string) => {
        const updated = await deleteMitAssignment(schoolId, id);
        setMitAssignments(updated.assignments || []);
        notify('M.İ.T çalışma ataması silindi.');
    };

    return (
        <div className="space-y-8">
            {/* Gönderilen M.İ.T Konu & Antrenman Atamaları (Düzenleme + Etki Derecesi) */}
            {mitAssignments.length > 0 && (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
                    <div>
                        <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                            <BookOpen className="w-4 h-4 text-emerald-600" />
                            Gönderilen M.İ.T Konu & Antrenman Atamaları ({mitAssignments.length})
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Atadığınız M.İ.T çalışmalarını sonradan düzenleyebilir, etki derecesini görebilir ve kişisel verimlilik notu ekleyebilirsiniz.
                        </p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {mitAssignments.map((asg) => {
                            const impact = computeStudyAssignmentImpact(asg);
                            const sourceId = `asgn_${asg.id}`;
                            const archiveId = `mit:${sourceId}`;
                            return (
                                <div
                                    key={asg.id}
                                    className="bg-slate-50/70 rounded-2xl border border-slate-200 p-4 flex flex-col justify-between gap-3"
                                >
                                    <div className="space-y-2">
                                        <div className="flex items-start justify-between gap-2">
                                            <div>
                                                <div className="text-sm font-bold text-slate-900">
                                                    {asg.itemTitle}
                                                </div>
                                                <div className="text-[11px] text-slate-500 font-semibold flex flex-wrap items-center gap-2 mt-1">
                                                    <span className="inline-flex items-center gap-1">
                                                        <Users className="w-3 h-3 text-emerald-600" />
                                                        {asg.targetType === 'class'
                                                            ? formatClassLabel(asg.targetClass || '')
                                                            : asg.targetStudentName}
                                                    </span>
                                                    {asg.difficulty && (
                                                        <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold uppercase">
                                                            {asg.difficulty}
                                                        </span>
                                                    )}
                                                    {asg.dueDate && (
                                                        <span className="inline-flex items-center gap-1 text-emerald-700">
                                                            <Calendar className="w-3 h-3" />
                                                            {new Date(asg.dueDate).toLocaleDateString('tr-TR')}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-1 shrink-0">
                                                <button
                                                    type="button"
                                                    onClick={() => setEditingAsgn({ ...asg })}
                                                    className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg cursor-pointer"
                                                    title="Düzenle"
                                                >
                                                    <Edit2 className="w-3.5 h-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteAsgn(asg.id)}
                                                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                                                    title="Sil"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    <TeacherImpactBadge
                                        metrics={impact}
                                        personalNote={getNote('mit', sourceId)}
                                        onSaveNote={async (note) => {
                                            await saveNote('mit', sourceId, note);
                                            notify('Verimlilik notu kaydedildi.');
                                        }}
                                        isPinned={isPinned(archiveId)}
                                        onTogglePin={() =>
                                            togglePin({
                                                id: archiveId,
                                                sourceId,
                                                module: 'mit',
                                                subject: asg.assignMode === 'topic' ? 'M.İ.T Konu Çalışması' : 'M.İ.T Zihinsel Antrenman',
                                                gradeLevel: extractGradeLevelFromClasses(asg.targetClass ? [asg.targetClass] : []),
                                                year: extractYearFromDate(asg.createdAt, state?.activeAcademicYear),
                                                title: asg.itemTitle,
                                                targetClasses: asg.targetClass ? [asg.targetClass] : [],
                                                dueDate: asg.dueDate || '',
                                                itemCount: 1,
                                                itemCountLabel: asg.assignMode === 'topic' ? 'Konu Seti' : 'Antrenman',
                                                createdAt: asg.createdAt,
                                                createdBy: asg.assignedBy || teacherName,
                                                teacherKey,
                                                impact,
                                                personalNote: getNote('mit', sourceId),
                                                clonePayload: { kind: 'study_assignment', assignment: asg },
                                            })
                                        }
                                        accent="emerald"
                                        struggleLabel="Zorlanılan"
                                        compact
                                    />
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Bireysel Arşivim */}
            <TeacherPersonalArchiveView
                teacherName={teacherName}
                items={archiveItems}
                availableClasses={availableClasses}
                accent="emerald"
                moduleDisplayName="M.İ.T Matematik Modülü"
                onCloneToClasses={handleCloneFromArchive}
                onSaveNote={async (item, note) => {
                    await saveNote('mit', item.sourceId, note);
                    notify('Verimlilik notu güncellendi.');
                }}
                onTogglePin={(item) => togglePin(item)}
                isPinned={isPinned}
                struggleLabel="Zorlanılan Kazanım"
            />

            {/* M.İ.T Atama Düzenleme Modalı */}
            {editingAsgn && (
                <ModalBackdrop
                    onClose={() => !savingAsgn && setEditingAsgn(null)}
                    disabled={savingAsgn}
                    className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[9999] flex items-center justify-center p-4"
                >
                    <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-6 space-y-4">
                        <div className="flex items-center justify-between">
                            <h4 className="font-extrabold text-slate-900 text-base">
                                M.İ.T Çalışma Atamasını Düzenle
                            </h4>
                            <button
                                type="button"
                                onClick={() => setEditingAsgn(null)}
                                className="text-slate-400 hover:text-slate-600 cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="space-y-3">
                            <div>
                                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                                    Çalışma / Konu Başlığı
                                </label>
                                <input
                                    type="text"
                                    value={editingAsgn.itemTitle}
                                    onChange={(e) =>
                                        setEditingAsgn({ ...editingAsgn, itemTitle: e.target.value })
                                    }
                                    className="w-full px-3 py-2 text-sm font-semibold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-emerald-500 focus:bg-white"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                                        Hedef Sınıf
                                    </label>
                                    <select
                                        value={editingAsgn.targetClass || ''}
                                        onChange={(e) =>
                                            setEditingAsgn({ ...editingAsgn, targetClass: e.target.value })
                                        }
                                        className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-emerald-500"
                                    >
                                        <option value="">Sınıf Seçin</option>
                                        {availableClasses.map((cls) => (
                                            <option key={cls} value={cls}>
                                                {formatClassLabel(cls)}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                                        Zorluk
                                    </label>
                                    <select
                                        value={editingAsgn.difficulty || 'orta'}
                                        onChange={(e) =>
                                            setEditingAsgn({
                                                ...editingAsgn,
                                                difficulty: e.target.value as 'kolay' | 'orta' | 'zor',
                                            })
                                        }
                                        className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-emerald-500"
                                    >
                                        <option value="kolay">Kolay</option>
                                        <option value="orta">Orta</option>
                                        <option value="zor">Zor</option>
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                                    Son Teslim Tarihi
                                </label>
                                <input
                                    type="date"
                                    value={editingAsgn.dueDate || ''}
                                    onChange={(e) =>
                                        setEditingAsgn({ ...editingAsgn, dueDate: e.target.value })
                                    }
                                    className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-emerald-500"
                                />
                            </div>
                        </div>
                        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                            <button
                                type="button"
                                onClick={() => setEditingAsgn(null)}
                                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                            >
                                İptal
                            </button>
                            <button
                                type="button"
                                disabled={savingAsgn}
                                onClick={handleSaveEditedAsgn}
                                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                            >
                                <Save className="w-3.5 h-3.5" />
                                {savingAsgn ? 'Kaydediliyor...' : 'Kaydet'}
                            </button>
                        </div>
                    </div>
                </ModalBackdrop>
            )}
        </div>
    );
};
