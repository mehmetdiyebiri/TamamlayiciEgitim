import React, { useState, useEffect, useMemo } from 'react';
import { BookOpen, Plus, Trash2, CheckCircle2, XCircle, Search, Target, Users, Book, Award, Clock, Settings, Edit2, Save, Archive } from 'lucide-react';
import { loadGenelKulturTests, type GKTest } from '../data/genelKulturLoader';
import { collection, addDoc, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { ModalBackdrop } from './ui/Modals';
import { trackFirestoreDelete, trackFirestoreWrite } from '../utils/firebaseUsageTracker';
import { normalizeHomeworkClassKey, formatClassLabel } from '../lib/utils';
import { useTeacherArchive } from '../hooks/useTeacherArchive';
import { TeacherImpactBadge } from './alim/TeacherImpactBadge';
import { TeacherPersonalArchiveView, CloneDispatchOptions } from './alim/TeacherPersonalArchiveView';
import {
    TeacherArchiveItem,
    computeStudyImpactMetrics,
    countStruggledItemsFromAnswerMaps,
    extractGradeLevelFromClasses,
    extractYearFromDate,
    isItemOwnedByTeacher,
} from '../utils/teacherImpactArchiveEngine';

export const AdminGenelKulturPanel = ({ state, actions }: any) => {
    const { currentUser, classes, gkAssignments, gkProgress, activeSchoolId } = state;
    const { showToast } = actions;
    const [tab, setTab] = useState('assign'); // assign, list, reports, archive, manage
    const [testsBank, setTestsBank] = useState<GKTest[]>([]);

    const { teacherKey, teacherName, getNote, saveNote, isPinned, togglePin } = useTeacherArchive(
        activeSchoolId,
        currentUser
    );

    // Assign form
    const [selectedLevel, setSelectedLevel] = useState('5');
    const [selectedTestId, setSelectedTestId] = useState('');
    const [targetType, setTargetType] = useState('class'); // class or student
    const [targetClass, setTargetClass] = useState('');
    const [targetStudent, setTargetStudent] = useState('');
    const [dueDate, setDueDate] = useState('');

    // Edit sent assignment modal state
    const [editingAssignment, setEditingAssignment] = useState<any>(null);
    const [isSavingAssignment, setIsSavingAssignment] = useState(false);

    // Report filters
    const [reportTestId, setReportTestId] = useState('');
    const [reportClass, setReportClass] = useState('');

    // Manage Test state
    const [manageLevel, setManageLevel] = useState('5');
    const [manageTestId, setManageTestId] = useState('');
    const [editingQuestion, setEditingQuestion] = useState<any>(null);
    const [refreshKey, setRefreshKey] = useState(0);

    useEffect(() => {
        let active = true;
        loadGenelKulturTests()
            .then((data) => {
                if (active) setTestsBank(data);
            })
            .catch((err) => {
                console.error('[AdminGenelKulturPanel] Veri yükleme hatası:', err);
            });
        return () => {
            active = false;
        };
    }, []);

    const availableTests = testsBank.filter(t => t.classLevel === selectedLevel);
    const availableManageTests = testsBank.filter(t => t.classLevel === manageLevel);

    const handleAssign = async () => {
        if (!selectedTestId) {
            showToast("Lütfen bir test seçin.", "error");
            return;
        }
        if (targetType === 'class' && !targetClass) {
            showToast("Lütfen hedef sınıfı seçin.", "error");
            return;
        }
        if (targetType === 'student' && (!targetClass || !targetStudent)) {
            showToast("Lütfen hedef sınıf ve öğrenciyi seçin.", "error");
            return;
        }

        const testInfo = testsBank.find(t => t.id === selectedTestId);

        try {
            const colName = activeSchoolId === 'default' ? 'gk_assignments' : `gk_assignments_${activeSchoolId}`;
            await addDoc(collection(db, colName), {
                testId: selectedTestId,
                testTitle: testInfo?.title,
                targetType,
                targetClass,
                targetStudent,
                dueDate: dueDate || '',
                createdAt: new Date().toISOString(),
                createdBy: currentUser.name || currentUser.username
            });
            trackFirestoreWrite(1);
            showToast("Test başarıyla atandı.", "success");
            setTargetStudent('');
            setTargetClass('');
            setDueDate('');
        } catch (error) {
            console.error("Error assigning GK test:", error);
            showToast("Test atanırken hata oluştu.", "error");
        }
    };

    const openEditAssignment = (a: any) => {
        const baseTest = testsBank.find((t) => t.id === a.testId);
        const questions = Array.isArray(a.customQuestions) && a.customQuestions.length > 0
            ? JSON.parse(JSON.stringify(a.customQuestions))
            : baseTest?.questions
            ? JSON.parse(JSON.stringify(baseTest.questions))
            : [];
        setEditingAssignment({
            ...JSON.parse(JSON.stringify(a)),
            customQuestions: questions,
            dueDate: a.dueDate || '',
        });
    };

    const handleSaveEditedAssignment = async () => {
        if (!editingAssignment) return;
        if (!editingAssignment.testTitle?.trim()) {
            showToast("Lütfen test başlığını girin.", "error");
            return;
        }
        if (editingAssignment.targetType === 'class' && !editingAssignment.targetClass) {
            showToast("Lütfen hedef sınıfı seçin.", "error");
            return;
        }
        if (editingAssignment.targetType === 'student' && (!editingAssignment.targetClass || !editingAssignment.targetStudent)) {
            showToast("Lütfen hedef sınıf ve öğrenciyi seçin.", "error");
            return;
        }
        setIsSavingAssignment(true);
        try {
            const colName = activeSchoolId === 'default' ? 'gk_assignments' : `gk_assignments_${activeSchoolId}`;
            const { id, ...rest } = editingAssignment;
            const cleanData = JSON.parse(JSON.stringify({
                ...rest,
                testTitle: editingAssignment.testTitle.trim(),
                updatedAt: new Date().toISOString(),
            }));
            await updateDoc(doc(db, colName, id), cleanData);
            trackFirestoreWrite(1);
            setEditingAssignment(null);
            showToast("Genel Kültür ataması güncellendi ve öğrenci ekranına yansıtıldı.", "success");
        } catch (err) {
            console.error("Error updating GK assignment:", err);
            showToast("Güncelleme sırasında hata oluştu.", "error");
        } finally {
            setIsSavingAssignment(false);
        }
    };

    const computeGkImpact = (a: any) => {
        const normTargetCls = normalizeHomeworkClassKey(a.targetClass || '');
        const matchingClsKey = Object.keys(classes || {}).find(
            (k) => normalizeHomeworkClassKey(k) === normTargetCls
        );
        const expectedCount =
            a.targetType === 'student'
                ? 1
                : matchingClsKey && Array.isArray(classes[matchingClsKey])
                ? classes[matchingClsKey].length
                : 0;

        const baseTest = testsBank.find((t) => t.id === a.testId);
        const activeQuestions =
            Array.isArray(a.customQuestions) && a.customQuestions.length > 0
                ? a.customQuestions
                : baseTest?.questions || [];

        const matchingProgress = Object.values(gkProgress || {}).filter((p: any) => {
            if (!p) return false;
            if (p.assignmentId && String(p.assignmentId) === String(a.id)) return true;
            if (p.testId !== a.testId) return false;
            if (a.targetType === 'student') {
                return (
                    normalizeHomeworkClassKey(p.studentName) === normalizeHomeworkClassKey(a.targetStudent)
                );
            }
            return !normTargetCls || normalizeHomeworkClassKey(p.classLevel) === normTargetCls;
        });

        let totalScore = 0;
        (matchingProgress as any[]).forEach((p: any) => {
            totalScore += Number(p?.score) || 0;
        });
        const avgSuccess =
            matchingProgress.length > 0 ? totalScore / matchingProgress.length : null;

        const correctMap: Record<string, string> = {};
        activeQuestions.forEach((q: any) => {
            correctMap[String(q.id)] = String(q.correctAnswer || '');
        });
        const answerMaps = matchingProgress.map((p: any) => p.answers || {});
        const struggledCount = countStruggledItemsFromAnswerMaps(
            Object.keys(correctMap),
            correctMap,
            answerMaps
        );

        return computeStudyImpactMetrics({
            expectedStudentCount: Math.max(expectedCount, matchingProgress.length),
            completedStudentCount: matchingProgress.length,
            avgSuccessRate: avgSuccess,
            struggledItemCount: struggledCount,
            totalItemCount: activeQuestions.length,
        });
    };

    const gkArchiveItems = useMemo<TeacherArchiveItem[]>(() => {
        return (gkAssignments || [])
            .filter((a: any) => isItemOwnedByTeacher(a.createdBy, currentUser))
            .map((a: any) => {
                const baseTest = testsBank.find((t) => t.id === a.testId);
                const qCount = a.customQuestions?.length || baseTest?.questions?.length || 0;
                const impact = computeGkImpact(a);
                const archiveId = `genel_kultur:${a.id}`;
                return {
                    id: archiveId,
                    sourceId: String(a.id),
                    module: 'genel_kultur',
                    subject: 'Genel Kültür',
                    gradeLevel: extractGradeLevelFromClasses(
                        a.targetClass ? [a.targetClass] : [],
                        baseTest?.classLevel
                    ),
                    year: extractYearFromDate(a.createdAt, state?.activeAcademicYear),
                    title: a.testTitle || baseTest?.title || 'Genel Kültür Testi',
                    subtitle: baseTest?.classLevel ? `${baseTest.classLevel}. Sınıf Genel Kültür` : 'Genel Kültür Testi',
                    targetClasses: a.targetClass ? [a.targetClass] : [],
                    targetType: a.targetType || 'class',
                    targetStudent: a.targetStudent || '',
                    dueDate: a.dueDate || '',
                    itemCount: qCount,
                    itemCountLabel: `${qCount} Soru`,
                    createdAt: a.createdAt || new Date().toISOString(),
                    createdBy: a.createdBy || teacherName,
                    teacherKey,
                    pinned: isPinned(archiveId),
                    impact,
                    personalNote: getNote('genel_kultur', String(a.id)),
                    clonePayload: a,
                };
            });
    }, [gkAssignments, gkProgress, testsBank, classes, currentUser, state?.activeAcademicYear, teacherName, teacherKey, isPinned, getNote]);

    const handleCloneGkFromArchive = async (item: TeacherArchiveItem, opts: CloneDispatchOptions) => {
        try {
            const colName = activeSchoolId === 'default' ? 'gk_assignments' : `gk_assignments_${activeSchoolId}`;
            const src = item.clonePayload || {};
            const { id: _oldId, ...rest } = src;
            for (const cls of opts.classes) {
                const cloned = JSON.parse(JSON.stringify({
                    ...rest,
                    testTitle: opts.title,
                    targetType: 'class',
                    targetClass: cls,
                    targetStudent: '',
                    dueDate: opts.dueDate || '',
                    createdAt: new Date().toISOString(),
                    createdBy: currentUser?.name || currentUser?.username || 'admin',
                    clonedFromId: item.sourceId,
                }));
                await addDoc(collection(db, colName), cloned);
                trackFirestoreWrite(1);
            }
            showToast(`"${opts.title}" seçilen ${opts.classes.length} sınıfa kopyalanıp gönderildi.`, "success");
        } catch (err) {
            console.error("Error cloning GK assignment:", err);
            showToast("Kopyalama sırasında hata oluştu.", "error");
        }
    };

    const handleDelete = async (id: string) => {
        if (true) {
            try {
                const colName = activeSchoolId === 'default' ? 'gk_assignments' : `gk_assignments_${activeSchoolId}`;
                await deleteDoc(doc(db, colName, id));
                trackFirestoreDelete(1);
                showToast("Atama başarıyla silindi.", "success");
            } catch (error) {
                console.error("Error deleting GK assignment:", error);
                showToast("Silme işlemi başarısız.", "error");
            }
        }
    };

    const handleSaveQuestion = () => {
        if (!editingQuestion || !manageTestId) return;
        const test = testsBank.find(t => t.id === manageTestId);
        if (test) {
            const qIndex = test.questions.findIndex(q => q.id === editingQuestion.id);
            if (qIndex > -1) {
                test.questions[qIndex] = { ...editingQuestion };
                showToast("Soru başarıyla güncellendi.", "success");
                setEditingQuestion(null);
                setRefreshKey(prev => prev + 1);
            }
        }
    };

    const availableClassesSorted = useMemo(() => Object.keys(classes || {}).sort(), [classes]);

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in zoom-in-95 duration-500">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-black text-emerald-900 tracking-tight flex items-center gap-3">
                        <Globe size={32} className="text-emerald-600" /> Genel Kültür Modülü
                    </h1>
                    <p className="text-gray-500 font-medium mt-2">Öğrencilerin genel kültür seviyelerini test edin ve geliştirin.</p>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex flex-wrap gap-2 p-1.5 bg-white rounded-2xl border border-gray-200 shadow-sm inline-flex">
                <button onClick={() => setTab('assign')} className={`px-6 py-2.5 rounded-xl font-bold text-sm transition-all cursor-pointer ${tab === 'assign' ? 'bg-emerald-600 text-white shadow-md' : 'text-gray-500 hover:bg-gray-50'}`}>Yeni Atama</button>
                <button onClick={() => setTab('list')} className={`px-6 py-2.5 rounded-xl font-bold text-sm transition-all cursor-pointer ${tab === 'list' ? 'bg-emerald-600 text-white shadow-md' : 'text-gray-500 hover:bg-gray-50'}`}>Aktif Atamalar</button>
                <button onClick={() => setTab('reports')} className={`px-6 py-2.5 rounded-xl font-bold text-sm transition-all cursor-pointer ${tab === 'reports' ? 'bg-emerald-600 text-white shadow-md' : 'text-gray-500 hover:bg-gray-50'}`}>Raporlar</button>
                <button onClick={() => setTab('archive')} className={`px-6 py-2.5 rounded-xl font-bold text-sm transition-all cursor-pointer inline-flex items-center gap-2 ${tab === 'archive' ? 'bg-emerald-600 text-white shadow-md' : 'text-gray-500 hover:bg-gray-50'}`}><Archive size={16}/> Bireysel Arşivim <span className={`text-xs px-1.5 py-0.5 rounded-md tabular-nums ${tab === 'archive' ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-700'}`}>{gkArchiveItems.length}</span></button>
                <button onClick={() => setTab('manage')} className={`px-6 py-2.5 rounded-xl font-bold text-sm transition-all cursor-pointer ${tab === 'manage' ? 'bg-emerald-600 text-white shadow-md' : 'text-gray-500 hover:bg-gray-50'}`}>Test Yönetimi</button>
            </div>

            {tab === 'assign' && (
                <div className="bg-white rounded-3xl p-8 border border-gray-100 shadow-xl shadow-emerald-900/5">
                    <h2 className="text-xl font-bold text-gray-800 mb-6 flex items-center gap-2"><Plus className="text-emerald-600"/> Test Ata</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Test Sınıf Düzeyi</label>
                            <select value={selectedLevel} onChange={(e) => { setSelectedLevel(e.target.value); setSelectedTestId(''); }} className="w-full bg-gray-50 border border-gray-200 p-3.5 rounded-2xl text-sm font-bold text-gray-700 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10">
                                {['5','6','7','8','9','10','11','12'].map(lvl => (
                                    <option key={lvl} value={lvl}>{lvl}. Sınıf Testleri</option>
                                ))}
                            </select>
                        </div>
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Test Seçimi</label>
                            <select value={selectedTestId} onChange={(e) => setSelectedTestId(e.target.value)} className="w-full bg-gray-50 border border-gray-200 p-3.5 rounded-2xl text-sm font-bold text-gray-700 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10">
                                <option value="">Test Seçin</option>
                                {availableTests.map(t => (
                                    <option key={t.id} value={t.id}>{t.title}</option>
                                ))}
                            </select>
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Hedef Tipi</label>
                            <select value={targetType} onChange={(e) => setTargetType(e.target.value)} className="w-full bg-gray-50 border border-gray-200 p-3.5 rounded-2xl text-sm font-bold text-gray-700 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10">
                                <option value="class">Tüm Sınıf</option>
                                <option value="student">Belirli Öğrenci</option>
                            </select>
                        </div>
                        
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Hedef Sınıf</label>
                            <select value={targetClass} onChange={(e) => { setTargetClass(e.target.value); setTargetStudent(''); }} className="w-full bg-gray-50 border border-gray-200 p-3.5 rounded-2xl text-sm font-bold text-gray-700 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10">
                                <option value="">Sınıf Seçin</option>
                                {Object.keys(classes).sort().map(k => (
                                    <option key={k} value={k}>{k.replace('_', '')}</option>
                                ))}
                            </select>
                        </div>

                        {targetType === 'student' && (
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Hedef Öğrenci</label>
                                <select value={targetStudent} onChange={(e) => setTargetStudent(e.target.value)} disabled={!targetClass} className="w-full bg-gray-50 border border-gray-200 p-3.5 rounded-2xl text-sm font-bold text-gray-700 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10">
                                    <option value="">Öğrenci Seçin</option>
                                    {classes[targetClass]?.map((s: string, idx: number) => (
                                        <option key={s || idx} value={s}>{s}</option>
                                    ))}
                                </select>
                            </div>
                        )}

                        <div className="space-y-2">
                            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Son Teslim Tarihi (İsteğe Bağlı)</label>
                            <input
                                type="date"
                                value={dueDate}
                                onChange={(e) => setDueDate(e.target.value)}
                                className="w-full bg-gray-50 border border-gray-200 p-3.5 rounded-2xl text-sm font-bold text-gray-700 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                            />
                        </div>
                    </div>
                    
                    <div className="mt-8 flex justify-end">
                        <button onClick={handleAssign} className="flex items-center gap-2 bg-emerald-600 text-white px-8 py-3.5 rounded-2xl font-bold hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-600/30 cursor-pointer">
                            <CheckCircle2 size={20} /> Testi Ata
                        </button>
                    </div>
                </div>
            )}

            {tab === 'list' && (
                <div className="bg-white rounded-3xl border border-gray-100 shadow-xl shadow-emerald-900/5 overflow-hidden">
                    <div className="p-6 border-b border-gray-100 bg-gray-50/50">
                        <h2 className="text-lg font-bold text-gray-800">Aktif Atamalar</h2>
                    </div>
                    {gkAssignments.length === 0 ? (
                        <div className="p-12 text-center text-gray-400 font-medium">Henüz test ataması yapılmamış.</div>
                    ) : (
                        <div className="divide-y divide-gray-100">
                            {gkAssignments.map((a: any) => {
                                const impact = computeGkImpact(a);
                                const archiveId = `genel_kultur:${a.id}`;
                                const baseTest = testsBank.find((t) => t.id === a.testId);
                                const qCount = a.customQuestions?.length || baseTest?.questions?.length || 0;
                                return (
                                <div key={a.id} className="p-6 space-y-4 hover:bg-gray-50/60 transition-colors">
                                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                                        <div className="flex flex-col gap-1">
                                            <div className="text-lg font-bold text-gray-900">{a.testTitle}</div>
                                            <div className="text-sm font-semibold text-gray-500 flex flex-wrap items-center gap-3">
                                                <span className="flex items-center gap-1.5"><Users size={14}/> Hedef: {a.targetType === 'class' ? `Sınıf: ${formatClassLabel(a.targetClass)}` : `Öğrenci: ${a.targetStudent} (${formatClassLabel(a.targetClass)})`}</span>
                                                <span className="flex items-center gap-1.5"><Clock size={14}/> Atanma: {new Date(a.createdAt).toLocaleDateString('tr-TR')}</span>
                                                {a.dueDate && (
                                                    <span className="text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md text-xs font-bold">
                                                        Son Teslim: {new Date(a.dueDate).toLocaleDateString('tr-TR')}
                                                    </span>
                                                )}
                                                <span className="flex items-center gap-1.5"><User size={14}/> Atayan: {a.createdBy}</span>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                            <button
                                                type="button"
                                                onClick={() => openEditAssignment(a)}
                                                className="px-3.5 h-10 inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white font-bold text-xs transition-all shadow-xs cursor-pointer"
                                                title="Atamayı Düzenle"
                                            >
                                                <Edit2 size={15} /> Düzenle
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(a.id)}
                                                className="w-10 h-10 flex items-center justify-center rounded-xl bg-red-50 text-red-500 hover:bg-red-500 hover:text-white transition-all shadow-xs cursor-pointer"
                                                title="Sil"
                                            >
                                                <Trash2 size={18} />
                                            </button>
                                        </div>
                                    </div>

                                    <TeacherImpactBadge
                                        metrics={impact}
                                        personalNote={getNote('genel_kultur', String(a.id))}
                                        onSaveNote={async (note) => {
                                            await saveNote('genel_kultur', String(a.id), note);
                                            showToast("Verimlilik notu kaydedildi.", "success");
                                        }}
                                        isPinned={isPinned(archiveId)}
                                        onTogglePin={() =>
                                            togglePin({
                                                id: archiveId,
                                                sourceId: String(a.id),
                                                module: 'genel_kultur',
                                                subject: 'Genel Kültür',
                                                gradeLevel: extractGradeLevelFromClasses(a.targetClass ? [a.targetClass] : [], baseTest?.classLevel),
                                                year: extractYearFromDate(a.createdAt, state?.activeAcademicYear),
                                                title: a.testTitle || 'Genel Kültür Testi',
                                                targetClasses: a.targetClass ? [a.targetClass] : [],
                                                dueDate: a.dueDate || '',
                                                itemCount: qCount,
                                                itemCountLabel: `${qCount} Soru`,
                                                createdAt: a.createdAt || new Date().toISOString(),
                                                createdBy: a.createdBy || teacherName,
                                                teacherKey,
                                                impact,
                                                personalNote: getNote('genel_kultur', String(a.id)),
                                                clonePayload: a,
                                            })
                                        }
                                        accent="emerald"
                                        struggleLabel="Zorlanılan Soru"
                                    />
                                </div>
                            );})}
                        </div>
                    )}
                </div>
            )}

            {tab === 'archive' && (
                <TeacherPersonalArchiveView
                    teacherName={teacherName}
                    items={gkArchiveItems}
                    availableClasses={availableClassesSorted}
                    accent="emerald"
                    moduleDisplayName="Genel Kültür Modülü"
                    onCloneToClasses={handleCloneGkFromArchive}
                    onSaveNote={async (item, note) => {
                        await saveNote('genel_kultur', item.sourceId, note);
                        showToast("Verimlilik notu güncellendi.", "success");
                    }}
                    onTogglePin={(item) => togglePin(item)}
                    isPinned={isPinned}
                    struggleLabel="Zorlanılan Soru"
                />
            )}

            {tab === 'reports' && (
                <div className="bg-white rounded-3xl p-8 border border-gray-100 shadow-xl shadow-emerald-900/5 space-y-8">
                    <div className="flex flex-col md:flex-row gap-4 items-center">
                        <select value={reportTestId} onChange={e => setReportTestId(e.target.value)} className="w-full md:w-auto flex-1 bg-gray-50 border border-gray-200 p-3 rounded-2xl text-sm font-bold text-gray-700 outline-none focus:border-emerald-500">
                            <option value="">Tüm Testler</option>
                            {testsBank.map(t => (
                                <option key={t.id} value={t.id}>{t.title}</option>
                            ))}
                        </select>
                        <select value={reportClass} onChange={e => setReportClass(e.target.value)} className="w-full md:w-auto bg-gray-50 border border-gray-200 p-3 rounded-2xl text-sm font-bold text-gray-700 outline-none focus:border-emerald-500">
                            <option value="">Tüm Sınıflar</option>
                            {Object.keys(classes).sort().map(k => (
                                <option key={k} value={k}>{k.replace('_', '')}</option>
                            ))}
                        </select>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b-2 border-gray-100 text-xs font-black text-gray-400 uppercase tracking-wider">
                                    <th className="p-4 rounded-tl-2xl">Öğrenci</th>
                                    <th className="p-4">Sınıf</th>
                                    <th className="p-4">Test</th>
                                    <th className="p-4">Skor</th>
                                    <th className="p-4">Tarih</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 text-sm font-bold text-gray-700">
                                {Object.values(gkProgress).filter((p: any) => {
                                    if (reportTestId && p.testId !== reportTestId) return false;
                                    if (reportClass && p.classLevel !== reportClass) return false;
                                    return true;
                                }).map((p: any) => (
                                    <tr key={`${p.studentId}_${p.testId}`} className="hover:bg-gray-50 transition-colors">
                                        <td className="p-4 flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-xs">
                                                {p.studentName?.charAt(0).toUpperCase()}
                                            </div>
                                            {p.studentName}
                                        </td>
                                        <td className="p-4">{p.classLevel}</td>
                                        <td className="p-4 text-gray-500">{p.testTitle}</td>
                                        <td className="p-4">
                                            <span className={`px-2 py-1 rounded-lg text-xs font-black ${p.score >= 80 ? 'bg-green-100 text-green-700' : p.score >= 50 ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'}`}>
                                                {p.score}%
                                            </span>
                                        </td>
                                        <td className="p-4 text-gray-400 text-xs">
                                            {new Date(p.completedAt).toLocaleDateString('tr-TR')}
                                        </td>
                                    </tr>
                                ))}
                                {Object.values(gkProgress).filter((p: any) => {
                                    if (reportTestId && p.testId !== reportTestId) return false;
                                    if (reportClass && p.classLevel !== reportClass) return false;
                                    return true;
                                }).length === 0 && (
                                    <tr>
                                        <td colSpan={5} className="p-12 text-center text-gray-400 font-medium">Bu kriterlere uygun sonuç bulunamadı.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
            
            {tab === 'manage' && (
                <div key={`manage-${refreshKey}`} className="bg-white rounded-3xl p-8 border border-gray-100 shadow-xl shadow-emerald-900/5 space-y-8 animate-in fade-in">
                    <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2"><Settings className="text-emerald-600"/> Test & Soru Yönetimi</h2>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Test Sınıf Düzeyi</label>
                            <select value={manageLevel} onChange={(e) => { setManageLevel(e.target.value); setManageTestId(''); setEditingQuestion(null); }} className="w-full bg-gray-50 border border-gray-200 p-3.5 rounded-2xl text-sm font-bold text-gray-700 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10">
                                {['5','6','7','8','9','10','11','12'].map(lvl => (
                                    <option key={lvl} value={lvl}>{lvl}. Sınıf Testleri</option>
                                ))}
                            </select>
                        </div>
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Test Seçimi</label>
                            <select value={manageTestId} onChange={(e) => { setManageTestId(e.target.value); setEditingQuestion(null); }} className="w-full bg-gray-50 border border-gray-200 p-3.5 rounded-2xl text-sm font-bold text-gray-700 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10">
                                <option value="">Test Seçin</option>
                                {availableManageTests.map(t => (
                                    <option key={t.id} value={t.id}>{t.title}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {manageTestId && (
                        <div className="space-y-4">
                            <h3 className="text-lg font-bold text-gray-800">Sorular</h3>
                            <div className="grid grid-cols-1 gap-4">
                                {testsBank.find(t => t.id === manageTestId)?.questions.map((q, idx) => (
                                    <div key={q.id} className="p-4 border border-gray-200 rounded-2xl bg-gray-50 flex items-start justify-between gap-4">
                                        <div className="flex-1 space-y-2">
                                            <div className="font-bold text-gray-800"><span className="text-emerald-600 mr-2">{idx + 1}.</span> {q.text}</div>
                                            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm text-gray-600">
                                                <div className={`p-2 rounded-lg border ${q.correctAnswer === 'A' ? 'bg-green-50 border-green-200 text-green-700 font-bold' : 'bg-white border-gray-200'}`}>A) {q.options.A}</div>
                                                <div className={`p-2 rounded-lg border ${q.correctAnswer === 'B' ? 'bg-green-50 border-green-200 text-green-700 font-bold' : 'bg-white border-gray-200'}`}>B) {q.options.B}</div>
                                                <div className={`p-2 rounded-lg border ${q.correctAnswer === 'C' ? 'bg-green-50 border-green-200 text-green-700 font-bold' : 'bg-white border-gray-200'}`}>C) {q.options.C}</div>
                                                <div className={`p-2 rounded-lg border ${q.correctAnswer === 'D' ? 'bg-green-50 border-green-200 text-green-700 font-bold' : 'bg-white border-gray-200'}`}>D) {q.options.D}</div>
                                            </div>
                                        </div>
                                        <button onClick={() => setEditingQuestion({...q})} className="w-10 h-10 flex-shrink-0 flex items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 hover:bg-emerald-600 hover:text-white transition-all shadow-sm">
                                            <Edit2 size={18} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Edit Question Modal */}
            {editingQuestion && (
                <ModalBackdrop onClose={() => setEditingQuestion(null)} className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-[32px] w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                        <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                            <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                                <Edit2 className="text-emerald-600" size={24} /> Soru Düzenle
                            </h3>
                            <button onClick={() => setEditingQuestion(null)} className="w-10 h-10 flex items-center justify-center rounded-full bg-white text-gray-400 hover:text-red-500 hover:bg-red-50 transition-all shadow-sm">
                                <XCircle size={24} />
                            </button>
                        </div>
                        <div className="p-8 overflow-y-auto space-y-6">
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Soru Metni</label>
                                <textarea 
                                    value={editingQuestion.text} 
                                    onChange={e => setEditingQuestion({...editingQuestion, text: e.target.value})}
                                    className="w-full bg-gray-50 border border-gray-200 p-4 rounded-2xl text-sm font-medium text-gray-800 outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 transition-all min-h-[100px]"
                                />
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {['A', 'B', 'C', 'D'].map(opt => (
                                    <div key={opt} className="space-y-2">
                                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-2">
                                            <input 
                                                type="radio" 
                                                name="correctAnswer" 
                                                checked={editingQuestion.correctAnswer === opt}
                                                onChange={() => setEditingQuestion({...editingQuestion, correctAnswer: opt})}
                                                className="w-4 h-4 text-emerald-600 focus:ring-emerald-500"
                                            />
                                            Seçenek {opt} {editingQuestion.correctAnswer === opt && <span className="text-green-600 bg-green-50 px-2 py-0.5 rounded-md text-[10px]">(Doğru Cevap)</span>}
                                        </label>
                                        <input 
                                            type="text" 
                                            value={editingQuestion.options[opt]} 
                                            onChange={e => setEditingQuestion({...editingQuestion, options: {...editingQuestion.options, [opt]: e.target.value}})}
                                            className={`w-full border p-3 rounded-xl text-sm outline-none transition-all ${editingQuestion.correctAnswer === opt ? 'bg-green-50/50 border-green-200 focus:border-green-500 focus:ring-green-500/10' : 'bg-gray-50 border-gray-200 focus:border-emerald-500 focus:bg-white focus:ring-emerald-500/10'}`}
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>
                        <div className="p-6 border-t border-gray-100 bg-gray-50 flex justify-end gap-3">
                            <button onClick={() => setEditingQuestion(null)} className="px-6 py-3 rounded-xl font-bold text-gray-600 bg-white hover:bg-gray-100 transition-all shadow-sm border border-gray-200">
                                İptal
                            </button>
                            <button onClick={handleSaveQuestion} className="flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-600/30">
                                <Save size={18} /> Kaydet
                            </button>
                        </div>
                    </div>
                </ModalBackdrop>
            )}

            {/* Edit Sent Assignment Modal */}
            {editingAssignment && (
                <ModalBackdrop onClose={() => !isSavingAssignment && setEditingAssignment(null)} disabled={isSavingAssignment} className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                        <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                            <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                                <Edit2 className="text-emerald-600" size={22} /> Genel Kültür Atamasını Düzenle
                            </h3>
                            <button onClick={() => setEditingAssignment(null)} disabled={isSavingAssignment} className="w-9 h-9 flex items-center justify-center rounded-full bg-white text-gray-400 hover:text-red-500 hover:bg-red-50 transition-all shadow-sm cursor-pointer">
                                <XCircle size={22} />
                            </button>
                        </div>
                        <div className="p-6 overflow-y-auto space-y-5">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-1.5 md:col-span-2">
                                    <label className="text-xs font-bold text-gray-500 uppercase">Test Başlığı</label>
                                    <input
                                        type="text"
                                        value={editingAssignment.testTitle || ''}
                                        onChange={(e) => setEditingAssignment({ ...editingAssignment, testTitle: e.target.value })}
                                        className="w-full bg-gray-50 border border-gray-200 p-3 rounded-xl text-sm font-bold text-gray-800 outline-none focus:border-emerald-500 focus:bg-white"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-xs font-bold text-gray-500 uppercase">Hedef Tipi</label>
                                    <select
                                        value={editingAssignment.targetType || 'class'}
                                        onChange={(e) => setEditingAssignment({ ...editingAssignment, targetType: e.target.value, targetStudent: '' })}
                                        className="w-full bg-gray-50 border border-gray-200 p-3 rounded-xl text-sm font-bold text-gray-700 outline-none focus:border-emerald-500"
                                    >
                                        <option value="class">Tüm Sınıf</option>
                                        <option value="student">Belirli Öğrenci</option>
                                    </select>
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-xs font-bold text-gray-500 uppercase">Hedef Sınıf</label>
                                    <select
                                        value={editingAssignment.targetClass || ''}
                                        onChange={(e) => setEditingAssignment({ ...editingAssignment, targetClass: e.target.value, targetStudent: '' })}
                                        className="w-full bg-gray-50 border border-gray-200 p-3 rounded-xl text-sm font-bold text-gray-700 outline-none focus:border-emerald-500"
                                    >
                                        <option value="">Sınıf Seçin</option>
                                        {availableClassesSorted.map((k) => (
                                            <option key={k} value={k}>{formatClassLabel(k)}</option>
                                        ))}
                                    </select>
                                </div>
                                {editingAssignment.targetType === 'student' && (
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-gray-500 uppercase">Hedef Öğrenci</label>
                                        <select
                                            value={editingAssignment.targetStudent || ''}
                                            onChange={(e) => setEditingAssignment({ ...editingAssignment, targetStudent: e.target.value })}
                                            disabled={!editingAssignment.targetClass}
                                            className="w-full bg-gray-50 border border-gray-200 p-3 rounded-xl text-sm font-bold text-gray-700 outline-none focus:border-emerald-500"
                                        >
                                            <option value="">Öğrenci Seçin</option>
                                            {classes[editingAssignment.targetClass]?.map((s: string, idx: number) => (
                                                <option key={s || idx} value={s}>{s}</option>
                                            ))}
                                        </select>
                                    </div>
                                )}
                                <div className="space-y-1.5">
                                    <label className="text-xs font-bold text-gray-500 uppercase">Son Teslim Tarihi</label>
                                    <input
                                        type="date"
                                        value={editingAssignment.dueDate || ''}
                                        onChange={(e) => setEditingAssignment({ ...editingAssignment, dueDate: e.target.value })}
                                        className="w-full bg-gray-50 border border-gray-200 p-3 rounded-xl text-sm font-bold text-gray-700 outline-none focus:border-emerald-500"
                                    />
                                </div>
                            </div>

                            {/* Inline Questions Editor */}
                            <div className="space-y-3 pt-3 border-t border-gray-100">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-bold text-gray-600 uppercase">
                                        Test Soruları ({(editingAssignment.customQuestions || []).length} Soru)
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const prev = editingAssignment.customQuestions || [];
                                            setEditingAssignment({
                                                ...editingAssignment,
                                                customQuestions: [
                                                    ...prev,
                                                    {
                                                        id: `q_custom_${Date.now()}`,
                                                        text: '',
                                                        options: { A: '', B: '', C: '', D: '' },
                                                        correctAnswer: 'A',
                                                    },
                                                ],
                                            });
                                        }}
                                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold hover:bg-emerald-100 cursor-pointer"
                                    >
                                        <Plus size={14} /> Soru Ekle
                                    </button>
                                </div>
                                <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                                    {(editingAssignment.customQuestions || []).map((q: any, idx: number) => (
                                        <div key={q.id || idx} className="p-3.5 bg-gray-50 border border-gray-200 rounded-2xl space-y-2.5">
                                            <div className="flex items-center justify-between">
                                                <span className="text-xs font-extrabold text-emerald-700">Soru {idx + 1}</span>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const nextQ = (editingAssignment.customQuestions || []).filter((_: any, i: number) => i !== idx);
                                                        setEditingAssignment({ ...editingAssignment, customQuestions: nextQ });
                                                    }}
                                                    className="text-gray-400 hover:text-red-500 cursor-pointer"
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </div>
                                            <input
                                                type="text"
                                                value={q.text || ''}
                                                onChange={(e) => {
                                                    const nextQ = editingAssignment.customQuestions.map((item: any, i: number) =>
                                                        i === idx ? { ...item, text: e.target.value } : item
                                                    );
                                                    setEditingAssignment({ ...editingAssignment, customQuestions: nextQ });
                                                }}
                                                placeholder="Soru metni..."
                                                className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold outline-none focus:border-emerald-500"
                                            />
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                {(['A', 'B', 'C', 'D'] as const).map((opt) => (
                                                    <div key={opt} className="flex items-center gap-1.5">
                                                        <input
                                                            type="radio"
                                                            name={`gk_edit_ans_${idx}`}
                                                            checked={q.correctAnswer === opt}
                                                            onChange={() => {
                                                                const nextQ = editingAssignment.customQuestions.map((item: any, i: number) =>
                                                                    i === idx ? { ...item, correctAnswer: opt } : item
                                                                );
                                                                setEditingAssignment({ ...editingAssignment, customQuestions: nextQ });
                                                            }}
                                                            className="w-3.5 h-3.5 text-emerald-600 cursor-pointer"
                                                        />
                                                        <span className="text-xs font-bold text-gray-500">{opt})</span>
                                                        <input
                                                            type="text"
                                                            value={q.options?.[opt] || ''}
                                                            onChange={(e) => {
                                                                const nextQ = editingAssignment.customQuestions.map((item: any, i: number) =>
                                                                    i === idx ? { ...item, options: { ...item.options, [opt]: e.target.value } } : item
                                                                );
                                                                setEditingAssignment({ ...editingAssignment, customQuestions: nextQ });
                                                            }}
                                                            className="flex-1 bg-white border border-gray-200 rounded-lg px-2 py-1 text-xs outline-none focus:border-emerald-500"
                                                        />
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                        <div className="p-5 border-t border-gray-100 bg-gray-50 flex justify-end gap-3">
                            <button onClick={() => setEditingAssignment(null)} disabled={isSavingAssignment} className="px-5 py-2.5 rounded-xl font-bold text-gray-600 bg-white hover:bg-gray-100 border border-gray-200 text-sm cursor-pointer">
                                İptal
                            </button>
                            <button onClick={handleSaveEditedAssignment} disabled={isSavingAssignment} className="flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-white bg-emerald-600 hover:bg-emerald-700 text-sm shadow-sm cursor-pointer disabled:opacity-50">
                                <Save size={16} /> {isSavingAssignment ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
                            </button>
                        </div>
                    </div>
                </ModalBackdrop>
            )}
        </div>
    );
};

const User = ({ size }: any) => (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
);
const Globe = ({ size, className }: any) => (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
);
