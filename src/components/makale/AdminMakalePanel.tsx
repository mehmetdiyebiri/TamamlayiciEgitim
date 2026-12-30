import React, { useState, useRef, useEffect, useMemo, Suspense } from 'react';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { 
    Upload, FileText, CheckCircle2, ChevronRight, Activity, Target, 
    BookOpen, AlertCircle, Edit3, ShieldAlert, Search, Sparkles, Brain, 
    Table, Clock, HelpCircle, Check, X, Filter, User, Eye, Award, 
    BarChart2, RefreshCw, Send, MessageSquare, Download, CheckSquare, Zap, XCircle, Users, Feather, Archive
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ALL_MAKALE_ARTICLES, WORKSHOPS } from '../../data/makaleArticles';
import { ALL_SOZEL_MANTIK_QUESTIONS, SOZEL_MANTIK_ATOLYELER, getSozelMantikAtolyeLabel } from '../../data/sozelMantikIndex';
import { TOTAL_EDEBIYAT_WORKS_COUNT } from '../../data/edebiyat';
import { SozelMantikItem } from '../../data/sozelMantikTypes';
import { 
    loadMakaleSubmissions, 
    fetchMakaleSubmissionsFromFirestore,
    updateTeacherReview, 
    MakaleSubmission 
} from '../../data/makaleSubmissionsService';
import {
    extractStudentNoAndName,
    formatClassLabel,
    isSameStudent,
    normStudentIdentityStr
} from '../../lib/utils';
import { ModalBackdrop } from '../ui/Modals';
import { MakaleAssignmentsAndArchiveTab } from './MakaleAssignmentsAndArchiveTab';

const AdminEdebiyatPanel = lazyWithRetry(() =>
    import('./AdminEdebiyatPanel').then((m) => ({ default: m.AdminEdebiyatPanel }))
);

interface AdminMakalePanelProps {
    state: any;
    actions: any;
}

interface ActiveMakaleStudent {
    key: string;
    fullName: string;
    className: string;
    classLabel: string;
    userId?: string;
    username?: string;
}

const normCls = (c?: string) => String(c || '').replace(/[\s\-_/]/g, '').toLowerCase();

export function AdminMakalePanel({ state, actions }: AdminMakalePanelProps) {
    const schoolId: string = state?.activeSchoolId || 'default';
    const [activeTab, setActiveTab] = useState<'library' | 'edebiyat' | 'reports' | 'analytics' | 'sozel_mantik' | 'upload' | 'assignments' | 'archive'>('library');
    const [reportViewMode, setReportViewMode] = useState<'submissions' | 'roster'>('submissions');
    const [isSyncing, setIsSyncing] = useState<boolean>(false);
    
    // Submissions State (Live Sync with Firestore + LocalStorage)
    const [submissions, setSubmissions] = useState<MakaleSubmission[]>(() => loadMakaleSubmissions(schoolId));

    const refreshSubmissions = async () => {
        setIsSyncing(true);
        try {
            const fetched = await fetchMakaleSubmissionsFromFirestore(schoolId);
            setSubmissions(fetched);
        } finally {
            setIsSyncing(false);
        }
    };

    useEffect(() => {
        let active = true;
        setSubmissions(loadMakaleSubmissions(schoolId));
        setIsSyncing(true);
        void fetchMakaleSubmissionsFromFirestore(schoolId)
            .then(fetched => {
                if (active) setSubmissions(fetched);
            })
            .finally(() => {
                if (active) setIsSyncing(false);
            });

        const handleUpdate = (e: any) => {
            if (Array.isArray(e?.detail)) {
                setSubmissions(e.detail.filter((s: MakaleSubmission) => !s.schoolId || s.schoolId === schoolId));
            } else {
                setSubmissions(loadMakaleSubmissions(schoolId));
            }
        };
        window.addEventListener('makale_submissions_updated', handleUpdate);
        return () => {
            active = false;
            window.removeEventListener('makale_submissions_updated', handleUpdate);
        };
    }, [schoolId]);

    // Reports Filters
    const [reportClassFilter, setReportClassFilter] = useState<string>(() => state?.selectedClass || 'Tümü');
    const [reportWorkshopFilter, setReportWorkshopFilter] = useState<number>(0);
    const [reportStatusFilter, setReportStatusFilter] = useState<'all' | 'passed' | 'failed' | 'reviewed'>('all');
    const [reportSearchQuery, setReportSearchQuery] = useState<string>('');

    useEffect(() => {
        if (state?.selectedClass) {
            setReportClassFilter(state.selectedClass);
        } else {
            setReportClassFilter('Tümü');
        }
    }, [state?.selectedClass]);
    
    // Inspector Modal
    const [selectedSubmissionForInspect, setSelectedSubmissionForInspect] = useState<MakaleSubmission | null>(null);
    const [inspectSection, setInspectSection] = useState<'celdirici' | 'workspace' | 'review'>('celdirici');
    
    // Teacher Review Form State
    const [reviewScore, setReviewScore] = useState<number>(85);
    const [reviewComment, setReviewComment] = useState<string>('');
    const [reviewStatus, setReviewStatus] = useState<'incelendi' | 'onaylandi' | 'telafi_atandi'>('onaylandi');
    const [reviewSavedSuccess, setReviewSavedSuccess] = useState(false);

    // Sync inspection modal review form when selected submission changes
    useEffect(() => {
        if (selectedSubmissionForInspect) {
            setReviewScore(selectedSubmissionForInspect.teacherReview?.score ?? (selectedSubmissionForInspect.isPassed ? 90 : 75));
            setReviewComment(selectedSubmissionForInspect.teacherReview?.comment || '');
            setReviewStatus(selectedSubmissionForInspect.teacherReview?.status || (selectedSubmissionForInspect.isPassed ? 'onaylandi' : 'telafi_atandi'));
            setReviewSavedSuccess(false);
            setInspectSection('celdirici');
        }
    }, [selectedSubmissionForInspect]);

    // Library Tab States
    const [selectedAdminWorkshop, setSelectedAdminWorkshop] = useState<number>(0);
    const [searchLibrary, setSearchLibrary] = useState<string>('');
    const [selectedArticleDetail, setSelectedArticleDetail] = useState<number | null>(null);

    // Sözel Mantık Tab States
    const [selectedLogicAtolye, setSelectedLogicAtolye] = useState<number>(0);
    const [searchLogic, setSearchLogic] = useState<string>('');
    const [selectedLogicDetail, setSelectedLogicDetail] = useState<number | null>(null);

    // Upload Tab States
    const [file, setFile] = useState<File | null>(null);
    const [isUploading, setIsUploading] = useState(false);
    const [parsedData, setParsedData] = useState<any>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const rawClasses: Record<string, string[]> = useMemo(() => {
        const archive = state?.viewingAcademicYear && state?.viewingAcademicYear !== state?.activeAcademicYear
            ? state?.academicArchives?.[state.viewingAcademicYear]?.classes
            : null;
        return archive || state?.classes || {};
    }, [state?.classes, state?.viewingAcademicYear, state?.activeAcademicYear, state?.academicArchives]);

    // Available active classes from state (excluding Hafızlık Havuzu & Nakil Gidenler, sorted by classOrder)
    const availableClasses = useMemo(() => {
        const order: string[] = Array.isArray(state?.classOrder) ? state.classOrder : [];
        const keys = Object.keys(rawClasses || {}).filter(cls => {
            const norm = cls.toLowerCase();
            return norm !== 'hafızlık havuzu' && norm !== 'hafizlik havuzu' && norm !== 'nakil gidenler';
        });
        return keys.sort((a, b) => {
            const ia = order.indexOf(a);
            const ib = order.indexOf(b);
            if (ia !== -1 && ib !== -1) return ia - ib;
            if (ia !== -1) return -1;
            if (ib !== -1) return 1;
            return a.localeCompare(b, 'tr');
        });
    }, [rawClasses, state?.classOrder]);

    // Active enrolled students across active classes (excluding transferred/absent/frozen students)
    const activeRoster = useMemo<ActiveMakaleStudent[]>(() => {
        const studentUsers = (Array.isArray(state?.users) ? state.users : []).filter(
            (u: any) => u && (u.role === 'student' || u.role === 'öğrenci')
        );
        const seenKeys = new Set<string>();
        const list: ActiveMakaleStudent[] = [];

        availableClasses.forEach(clsName => {
            const classStudents = Array.isArray(rawClasses[clsName]) ? rawClasses[clsName] : [];
            classStudents.forEach(rawName => {
                const fullName = String(rawName || '').trim();
                if (!fullName) return;

                const parsedId = extractStudentNoAndName(fullName);
                const pureNorm = normStudentIdentityStr(parsedId.name);
                const dedupeKey = parsedId.no ? `${parsedId.no}_${pureNorm}` : normStudentIdentityStr(fullName);
                if (!dedupeKey || seenKeys.has(dedupeKey)) return;

                const matchedUser = studentUsers.find((u: any) => isSameStudent(u.name || '', fullName));
                const attendanceStatus = actions?.getStudentAttendanceStatus
                    ? actions.getStudentAttendanceStatus(fullName, matchedUser)
                    : state?.studentAttendanceStatuses?.[fullName] || matchedUser?.attendanceStatus || 'Devam Eden';

                if (
                    attendanceStatus === 'Başka Okula Nakil' ||
                    attendanceStatus === 'Sürekli Devamsız' ||
                    attendanceStatus === 'Kayıt Dondurdu'
                ) {
                    return;
                }

                seenKeys.add(dedupeKey);
                list.push({
                    key: normStudentIdentityStr(fullName),
                    fullName,
                    className: clsName,
                    classLabel: formatClassLabel(clsName),
                    userId: matchedUser?.id ? String(matchedUser.id) : undefined,
                    username: matchedUser?.username ? String(matchedUser.username) : undefined
                });
            });
        });

        return list;
    }, [availableClasses, rawClasses, state?.users, state?.studentAttendanceStatuses, actions]);

    // Filter submissions to ONLY real active enrolled students in this school, normalizing display name & class
    const activeSubmissions = useMemo<MakaleSubmission[]>(() => {
        if (activeRoster.length === 0) return [];
        const list: MakaleSubmission[] = [];

        submissions.forEach(s => {
            if (s.schoolId && s.schoolId !== schoolId) return;
            const matchedStudent = activeRoster.find(
                stu =>
                    (stu.userId && s.studentId && String(stu.userId) === String(s.studentId)) ||
                    (stu.username && s.studentId && String(stu.username).toLowerCase() === String(s.studentId).toLowerCase()) ||
                    isSameStudent(s.studentName || '', stu.fullName)
            );
            if (!matchedStudent) return;

            list.push({
                ...s,
                studentName: matchedStudent.fullName,
                studentClass: matchedStudent.classLabel
            });
        });

        return list;
    }, [submissions, activeRoster, schoolId]);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            setFile(e.target.files[0]);
        }
    };

    const handleUpload = async () => {
        if (!file) return;
        setIsUploading(true);
        
        try {
            const formData = new FormData();
            formData.append('file', file);
            
            const res = await fetch('/api/parse-question', {
                method: 'POST',
                body: formData
            });
            const data = await res.json();
            setParsedData(data);
        } catch (error) {
            console.error(error);
            setParsedData({
                questionText: "Yapay zeka, modern eğitim sistemlerinde giderek daha fazla rol oynamaktadır. Bireyselleştirilmiş öğrenme yolları sunarak, öğrencilerin kendi hızlarında ilerlemelerine olanak tanır. Ancak, öğretmen-öğrenci etkileşiminin yerini tamamen alması beklenmemektedir.",
                questionStem: "Bu metne göre aşağıdakilerden hangisi çıkarılamaz?",
                options: [
                    { letter: "A", text: "Yapay zeka eğitime entegre olmaktadır.", type: "Doğru Cevap" },
                    { letter: "B", text: "Öğrenciler kendi hızlarında öğrenebilir.", type: "Kapsam Aşımı" },
                    { letter: "C", text: "Öğretmenlerin yerini tamamen yapay zeka alacaktır.", type: "Ters Mantık" },
                    { letter: "D", text: "Eğitim sistemleri teknolojiye uyum sağlamaktadır.", type: "Çeldirici" }
                ]
            });
        }
        setIsUploading(false);
    };

    const handleSaveReviewAction = () => {
        if (!selectedSubmissionForInspect) return;
        const teacherName = state?.currentUser?.name || state?.currentUser?.username || 'Öğretmen';
        const updated = updateTeacherReview(selectedSubmissionForInspect.id, {
            teacherName,
            score: Number(reviewScore),
            comment: reviewComment,
            status: reviewStatus
        });
        if (updated) {
            setSelectedSubmissionForInspect(updated);
            setReviewSavedSuccess(true);
            setTimeout(() => setReviewSavedSuccess(false), 2500);
            actions?.showToast?.("Öğrenci değerlendirmesi ve geri bildirim notu kaydedildi!", "success");
        }
    };

    const handleAssignRemedial = (sub: MakaleSubmission) => {
        const teacherName = state?.currentUser?.name || 'Öğretmen';
        const updated = updateTeacherReview(sub.id, {
            teacherName,
            score: sub.teacherReview?.score ?? 70,
            comment: (sub.teacherReview?.comment ? sub.teacherReview.comment + " | " : "") + "Çeldirici analizi için telafi antrenmanı atandı.",
            status: 'telafi_atandi'
        });
        if (updated && selectedSubmissionForInspect?.id === sub.id) {
            setSelectedSubmissionForInspect(updated);
        }
        actions?.showToast?.(`${sub.studentName} (${sub.studentClass}) için telafi paragraf görevi başarıyla atandı!`, "success");
    };

    // Filtered submissions (strictly from activeSubmissions)
    const filteredSubmissions = useMemo(() => {
        return activeSubmissions.filter(s => {
            // Topbar selectedStudent filter (when a specific student is picked in topbar)
            if (state?.selectedStudent && !isSameStudent(s.studentName || '', state.selectedStudent)) {
                return false;
            }
            // Class filter
            if (reportClassFilter !== 'Tümü' && normCls(s.studentClass) !== normCls(reportClassFilter)) {
                return false;
            }
            // Workshop filter
            if (reportWorkshopFilter !== 0 && s.workshopId !== reportWorkshopFilter) {
                return false;
            }
            // Status filter
            if (reportStatusFilter === 'passed' && !s.isPassed) return false;
            if (reportStatusFilter === 'failed' && s.isPassed) return false;
            if (reportStatusFilter === 'reviewed' && !s.teacherReview) return false;
            // Search query
            if (reportSearchQuery.trim()) {
                const q = reportSearchQuery.toLowerCase();
                const matchName = s.studentName.toLowerCase().includes(q);
                const matchArticle = s.articleTitle.toLowerCase().includes(q);
                const matchClass = s.studentClass.toLowerCase().includes(q);
                const matchDistractor = (s.distractorType || '').toLowerCase().includes(q);
                if (!matchName && !matchArticle && !matchClass && !matchDistractor) {
                    return false;
                }
            }
            return true;
        });
    }, [activeSubmissions, state?.selectedStudent, reportClassFilter, reportWorkshopFilter, reportStatusFilter, reportSearchQuery]);

    // Active Roster participation entries (filtered by selected class/student/search)
    const filteredRosterStatus = useMemo(() => {
        const q = reportSearchQuery.trim().toLowerCase();
        return activeRoster
            .filter(stu => {
                if (state?.selectedStudent && !isSameStudent(stu.fullName, state.selectedStudent)) return false;
                if (reportClassFilter !== 'Tümü' && normCls(stu.className) !== normCls(reportClassFilter)) return false;
                if (q && !stu.fullName.toLowerCase().includes(q) && !stu.classLabel.toLowerCase().includes(q)) return false;
                return true;
            })
            .map(stu => {
                const stuSubs = activeSubmissions.filter(s => isSameStudent(s.studentName || '', stu.fullName));
                const passedCount = stuSubs.filter(s => s.isPassed).length;
                const lastSub = stuSubs[0];
                return {
                    ...stu,
                    submissions: stuSubs,
                    totalSolved: stuSubs.length,
                    passedCount,
                    lastSubmittedAt: lastSub?.submittedAt || null
                };
            });
    }, [activeRoster, activeSubmissions, state?.selectedStudent, reportClassFilter, reportSearchQuery]);

    // Statistics calculations from activeSubmissions only
    const stats = useMemo(() => {
        const total = activeSubmissions.length;
        const passedCount = activeSubmissions.filter(s => s.isPassed).length;
        const failedCount = activeSubmissions.filter(s => !s.isPassed).length;
        const passRate = total > 0 ? Math.round((passedCount / total) * 100) : 0;
        const reviewedCount = activeSubmissions.filter(s => s.teacherReview?.status === 'onaylandi' || s.teacherReview?.status === 'incelendi').length;

        // Distractor Breakdown
        const distractorCounts: Record<string, number> = {
            'Ters Mantık': 0,
            'Kapsam Aşımı': 0,
            'Çelişkili Seçenek': 0,
            'Öznel Yorum / Alakasız': 0
        };

        activeSubmissions.forEach(s => {
            if (!s.isPassed && s.distractorType) {
                if (s.distractorType.includes('Ters')) distractorCounts['Ters Mantık']++;
                else if (s.distractorType.includes('Kapsam')) distractorCounts['Kapsam Aşımı']++;
                else if (s.distractorType.includes('Çelişkili')) distractorCounts['Çelişkili Seçenek']++;
                else distractorCounts['Öznel Yorum / Alakasız']++;
            }
        });

        // Workshop 1 vs 2
        const ws1 = activeSubmissions.filter(s => s.workshopId === 1);
        const ws2 = activeSubmissions.filter(s => s.workshopId === 2);
        const ws1PassRate = ws1.length > 0 ? Math.round((ws1.filter(s => s.isPassed).length / ws1.length) * 100) : 0;
        const ws2PassRate = ws2.length > 0 ? Math.round((ws2.filter(s => s.isPassed).length / ws2.length) * 100) : 0;
        const participatingStudentCount = new Set(activeSubmissions.map(s => normStudentIdentityStr(s.studentName))).size;

        return {
            total,
            passedCount,
            failedCount,
            passRate,
            reviewedCount,
            distractorCounts,
            ws1Count: ws1.length,
            ws2Count: ws2.length,
            ws1PassRate,
            ws2PassRate,
            participatingStudentCount
        };
    }, [activeSubmissions]);

    // RENDER: Öğrenci Çözüm Raporları Sekmesi
    const renderReports = () => (
        <div className="space-y-6">
            {/* Top Stat Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-black">
                        <FileText className="w-6 h-6" />
                    </div>
                    <div>
                        <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Toplam Çözüm</div>
                        <div className="text-2xl font-black text-slate-800">{stats.total}</div>
                        <div className="text-2xs font-semibold text-slate-500">
                            {stats.participatingStudentCount} / {activeRoster.length} Aktif Öğrenci
                        </div>
                    </div>
                </div>

                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-black">
                        <CheckCircle2 className="w-6 h-6" />
                    </div>
                    <div>
                        <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Başarılı Çözüm</div>
                        <div className="text-2xl font-black text-emerald-600">{stats.passedCount} <span className="text-sm font-bold text-slate-400">(%{stats.passRate})</span></div>
                        <div className="text-2xs font-semibold text-emerald-700">Tam Doğruluk</div>
                    </div>
                </div>

                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center font-black">
                        <ShieldAlert className="w-6 h-6" />
                    </div>
                    <div>
                        <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Çeldiriciye Takılan</div>
                        <div className="text-2xl font-black text-amber-600">{stats.failedCount} <span className="text-sm font-bold text-slate-400">(%{stats.total > 0 ? 100 - stats.passRate : 0})</span></div>
                        <div className="text-2xs font-semibold text-amber-700">Tuzağa Düşenler</div>
                    </div>
                </div>

                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center font-black">
                        <Award className="w-6 h-6" />
                    </div>
                    <div>
                        <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Öğretmen İncelemesi</div>
                        <div className="text-2xl font-black text-teal-600">{stats.reviewedCount} / {stats.total}</div>
                        <div className="text-2xs font-semibold text-teal-700">Geri Bildirim Verildi</div>
                    </div>
                </div>
            </div>

            {/* Filter and Search Bar */}
            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <Filter className="w-4 h-4 text-emerald-600" />
                        <h4 className="font-black text-slate-800 text-sm">Rapor Filtreleri</h4>
                        <span className="text-xs text-slate-400">
                            ({reportViewMode === 'submissions' ? `${filteredSubmissions.length} çözüm` : `${filteredRosterStatus.length} aktif öğrenci`})
                        </span>
                        <div className="flex items-center bg-slate-100 p-1 rounded-xl ml-1">
                            <button
                                onClick={() => setReportViewMode('submissions')}
                                className={`px-2.5 py-1 rounded-lg text-2xs font-bold transition-all ${
                                    reportViewMode === 'submissions' ? 'bg-white text-emerald-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                Çözüm Raporları ({filteredSubmissions.length})
                            </button>
                            <button
                                onClick={() => setReportViewMode('roster')}
                                className={`px-2.5 py-1 rounded-lg text-2xs font-bold transition-all flex items-center gap-1 ${
                                    reportViewMode === 'roster' ? 'bg-white text-emerald-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                <Users className="w-3 h-3" />
                                Aktif Öğrenci Durumu ({filteredRosterStatus.length})
                            </button>
                        </div>
                        <button
                            onClick={() => void refreshSubmissions()}
                            disabled={isSyncing}
                            className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-2xs font-bold flex items-center gap-1 transition-colors disabled:opacity-50"
                            title="Firestore'dan güncel çözümleri yenile"
                        >
                            <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin' : ''}`} />
                            Yenile
                        </button>
                    </div>

                    {/* Sınıf Filtresi */}
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-slate-500">Sınıf:</span>
                        <button
                            onClick={() => setReportClassFilter('Tümü')}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                                reportClassFilter === 'Tümü' ? 'bg-emerald-600 text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                        >
                            Tümü
                        </button>
                        {availableClasses.map(cls => (
                            <button
                                key={cls}
                                onClick={() => setReportClassFilter(cls)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                                    normCls(reportClassFilter) === normCls(cls) ? 'bg-emerald-600 text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                }`}
                            >
                                {formatClassLabel(cls)}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-3 border-t border-slate-100 items-center">
                    {/* Search */}
                    <div className="md:col-span-5 relative">
                        <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            placeholder="Öğrenci adı, makale veya çeldirici türü ara..."
                            value={reportSearchQuery}
                            onChange={(e) => setReportSearchQuery(e.target.value)}
                            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:border-emerald-500 outline-none transition-all"
                        />
                    </div>

                    {/* Workshop Filter */}
                    <div className="md:col-span-4 flex items-center gap-1.5">
                        <button
                            onClick={() => setReportWorkshopFilter(0)}
                            className={`px-2.5 py-1.5 rounded-xl text-2xs font-bold transition-all ${
                                reportWorkshopFilter === 0 ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                        >
                            Tüm Atölyeler
                        </button>
                        <button
                            onClick={() => setReportWorkshopFilter(1)}
                            className={`px-2.5 py-1.5 rounded-xl text-2xs font-bold transition-all ${
                                reportWorkshopFilter === 1 ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                        >
                            Atölye 1 (5-6. Sınıf)
                        </button>
                        <button
                            onClick={() => setReportWorkshopFilter(2)}
                            className={`px-2.5 py-1.5 rounded-xl text-2xs font-bold transition-all ${
                                reportWorkshopFilter === 2 ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                        >
                            Atölye 2 (7-8. Sınıf)
                        </button>
                    </div>

                    {/* Status Filter */}
                    <div className="md:col-span-3 flex justify-end gap-1.5">
                        <button
                            onClick={() => setReportStatusFilter('all')}
                            className={`px-2.5 py-1.5 rounded-xl text-2xs font-bold transition-all ${
                                reportStatusFilter === 'all' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                        >
                            Tüm Sonuçlar
                        </button>
                        <button
                            onClick={() => setReportStatusFilter('passed')}
                            className={`px-2.5 py-1.5 rounded-xl text-2xs font-bold transition-all ${
                                reportStatusFilter === 'passed' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                        >
                            Doğrular
                        </button>
                        <button
                            onClick={() => setReportStatusFilter('failed')}
                            className={`px-2.5 py-1.5 rounded-xl text-2xs font-bold transition-all ${
                                reportStatusFilter === 'failed' ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                        >
                            Çeldiriciler
                        </button>
                    </div>
                </div>
            </div>

            {/* Active Roster View Mode */}
            {reportViewMode === 'roster' ? (
                filteredRosterStatus.length === 0 ? (
                    <div className="bg-white p-12 rounded-3xl border border-slate-200 text-center space-y-2">
                        <Users className="w-12 h-12 text-slate-300 mx-auto" />
                        <h4 className="font-bold text-slate-700 text-base">Aktif öğrenci bulunamadı</h4>
                        <p className="text-xs text-slate-500">Seçili sınıfta veya aramada kayıtlı aktif öğrenci yer almıyor.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {filteredRosterStatus.map(stu => (
                            <div
                                key={stu.key}
                                className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex items-center justify-between gap-3"
                            >
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-xs shrink-0 ${
                                        stu.totalSolved > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'
                                    }`}>
                                        {stu.fullName.charAt(0)}
                                    </div>
                                    <div className="min-w-0">
                                        <div className="font-bold text-slate-900 text-xs truncate">{stu.fullName}</div>
                                        <div className="flex items-center gap-1.5 mt-0.5">
                                            <span className="px-2 py-0.5 bg-slate-100 text-slate-700 text-[10px] font-black rounded">
                                                {stu.classLabel}
                                            </span>
                                            <span className="text-[11px] text-slate-400 truncate">
                                                {stu.lastSubmittedAt ? `Son: ${stu.lastSubmittedAt}` : 'Henüz çözüm yok'}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                                <div className="text-right shrink-0">
                                    {stu.totalSolved > 0 ? (
                                        <button
                                            onClick={() => {
                                                setReportSearchQuery(stu.fullName);
                                                setReportViewMode('submissions');
                                            }}
                                            className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-2xs font-black hover:bg-emerald-100 transition-colors"
                                        >
                                            {stu.totalSolved} Çözüm ({stu.passedCount} Doğru)
                                        </button>
                                    ) : (
                                        <span className="px-2.5 py-1 rounded-lg bg-slate-50 text-slate-400 border border-slate-200 text-2xs font-bold">
                                            0 Çözüm
                                        </span>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )
            ) : filteredSubmissions.length === 0 ? (
                <div className="bg-white p-12 rounded-3xl border border-slate-200 text-center space-y-3">
                    <FileText className="w-12 h-12 text-slate-300 mx-auto" />
                    <h4 className="font-bold text-slate-700 text-base">
                        {activeSubmissions.length === 0
                            ? 'Aktif öğrencilere ait henüz Makale Okulu çözümü bulunmuyor'
                            : 'Filtreye uygun çözüm raporu bulunamadı'}
                    </h4>
                    <p className="text-xs text-slate-500 max-w-lg mx-auto">
                        {activeSubmissions.length === 0
                            ? `Okulunuzda kayıtlı ${activeRoster.length} aktif öğrenci Makale Okulu üzerinden makaleleri çözüp kaydettikçe gerçek çözüm raporları ve analiz puanları burada listelenecektir.`
                            : 'Lütfen sınıf, atölye veya arama filtrelerinizi değiştirin.'}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                        {activeSubmissions.length > 0 && (
                            <button
                                onClick={() => { setReportClassFilter('Tümü'); setReportWorkshopFilter(0); setReportStatusFilter('all'); setReportSearchQuery(''); }}
                                className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-colors"
                            >
                                Filtreleri Sıfırla
                            </button>
                        )}
                        <button
                            onClick={() => setReportViewMode('roster')}
                            className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200 transition-colors flex items-center gap-1.5"
                        >
                            <Users className="w-3.5 h-3.5" />
                            Aktif Öğrenci Durumunu Gör ({activeRoster.length})
                        </button>
                    </div>
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-4">
                    {filteredSubmissions.map(sub => {
                        const article = ALL_MAKALE_ARTICLES.find(a => a.id === sub.articleId);
                        return (
                            <div
                                key={sub.id}
                                className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm hover:shadow-md transition-all flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4"
                            >
                                {/* Left: Student and Article Info */}
                                <div className="flex items-start sm:items-center gap-4 flex-1">
                                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-black text-sm shrink-0 shadow-sm ${
                                        sub.isPassed ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                                    }`}>
                                        {sub.studentName.charAt(0)}
                                    </div>

                                    <div className="space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="font-black text-slate-900 text-base">{sub.studentName}</span>
                                            <span className="px-2 py-0.5 bg-slate-100 text-slate-700 text-xs font-black rounded-lg">
                                                {sub.studentClass}
                                            </span>
                                            <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 text-2xs font-bold rounded-md border border-emerald-100">
                                                {sub.workshopId === 1 ? 'Atölye 1 (5-6. Sınıf)' : 'Atölye 2 (7-8. Sınıf)'}
                                            </span>
                                            <span className="text-2xs text-slate-400 font-medium">
                                                • {sub.submittedAt}
                                            </span>
                                        </div>

                                        <div className="text-sm font-bold text-slate-700 flex items-center gap-1.5">
                                            <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
                                            <span>{sub.articleTitle}</span>
                                            <span className="text-2xs text-slate-400 font-medium">({sub.category})</span>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                            <span className="text-2xs font-bold text-slate-500 flex items-center gap-1">
                                                <Clock className="w-3 h-3 text-slate-400" /> {sub.timeSpentMinutes} dk süre
                                            </span>
                                            <span className="text-2xs font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700">
                                                10 Adımlı Analiz: {sub.workspaceInput.aiScore ? `%${sub.workspaceInput.aiScore} AI Uyumu` : 'Tamamlandı'}
                                            </span>
                                            {sub.wordsLearned && sub.wordsLearned.length > 0 && (
                                                <span className="text-2xs font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-800">
                                                    +{sub.wordsLearned.length} Yeni Kelime
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Right: Result Badge & Actions */}
                                <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 w-full lg:w-auto justify-between lg:justify-end pt-3 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                                    {/* Test Outcome Badge */}
                                    <div className="text-left sm:text-right">
                                        {sub.isPassed ? (
                                            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-black">
                                                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                                <span>Doğru Çözüm ({sub.quizSelectedOption.letter} Şıkkı)</span>
                                            </div>
                                        ) : (
                                            <div className="inline-flex flex-col sm:items-end">
                                                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 text-amber-900 border border-amber-300 text-xs font-black">
                                                    <ShieldAlert className="w-4 h-4 text-amber-600" />
                                                    <span>{sub.distractorType || 'Çeldirici'} Tuzağı ({sub.quizSelectedOption.letter} Şıkkı)</span>
                                                </div>
                                                <span className="text-3xs font-bold text-rose-600 mt-0.5">Öğretmen İncelemesi Önerilir</span>
                                            </div>
                                        )}
                                        
                                        {/* Teacher Review Status */}
                                        <div className="mt-1">
                                            {sub.teacherReview ? (
                                                <span className="text-2xs font-black text-teal-700 bg-teal-50 px-2 py-0.5 rounded-md border border-teal-100">
                                                    ✓ Not: {sub.teacherReview.score}/100 • {sub.teacherReview.teacherName}
                                                </span>
                                            ) : (
                                                <span className="text-2xs font-bold text-slate-400 bg-slate-50 px-2 py-0.5 rounded-md">
                                                    İnceleme Bekliyor
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    {/* Action Buttons */}
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={() => setSelectedSubmissionForInspect(sub)}
                                            className="px-4 py-2.5 rounded-xl bg-slate-900 text-white hover:bg-emerald-600 transition-colors font-bold text-xs flex items-center gap-1.5 shadow-sm"
                                        >
                                            <Eye className="w-4 h-4" />
                                            <span>Detay & Çeldirici Analizini İncele</span>
                                        </button>
                                        
                                        {!sub.isPassed && (
                                            <button
                                                onClick={() => handleAssignRemedial(sub)}
                                                className="px-3 py-2.5 rounded-xl bg-amber-100 text-amber-900 hover:bg-amber-200 transition-colors font-bold text-xs flex items-center gap-1"
                                                title="Bu öğrenciye telafi antrenmanı ata"
                                            >
                                                <Zap className="w-3.5 h-3.5 text-amber-700" />
                                                <span className="hidden sm:inline">Telafi Ata</span>
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Submission Inspector Modal */}
            {selectedSubmissionForInspect && (
                <ModalBackdrop onClose={() => setSelectedSubmissionForInspect(null)} className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
                    <div className="bg-white rounded-[2rem] border border-slate-200 shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
                        {/* Modal Header */}
                        <div className="p-6 bg-slate-900 text-white flex justify-between items-start">
                            <div>
                                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                                    <span className="px-2.5 py-0.5 bg-emerald-500 text-white text-xs font-black rounded-lg">
                                        {selectedSubmissionForInspect.studentClass}
                                    </span>
                                    <span className="px-2.5 py-0.5 bg-white/20 text-white text-xs font-bold rounded-lg">
                                        {selectedSubmissionForInspect.workshopId === 1 ? 'Atölye 1 (5 ve 6. Sınıf)' : 'Atölye 2 (7 ve 8. Sınıf)'}
                                    </span>
                                    <span className="text-xs text-slate-300 font-medium">
                                        • Çözüm: {selectedSubmissionForInspect.submittedAt}
                                    </span>
                                </div>
                                <h3 className="text-xl font-black text-white flex items-center gap-2">
                                    <span>{selectedSubmissionForInspect.studentName}</span>
                                    <span className="text-sm font-normal text-slate-400">— {selectedSubmissionForInspect.articleTitle}</span>
                                </h3>
                            </div>

                            <button
                                onClick={() => setSelectedSubmissionForInspect(null)}
                                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors text-sm font-bold"
                            >
                                ✕
                            </button>
                        </div>

                        {/* Inspector Navigation Tabs */}
                        <div className="flex border-b border-slate-200 bg-slate-50 px-6 gap-2">
                            <button
                                onClick={() => setInspectSection('celdirici')}
                                className={`py-3.5 px-4 font-black text-xs border-b-2 flex items-center gap-2 transition-all ${
                                    inspectSection === 'celdirici'
                                        ? 'border-emerald-600 text-emerald-700 bg-white rounded-t-xl'
                                        : 'border-transparent text-slate-500 hover:text-slate-800'
                                }`}
                            >
                                <ShieldAlert className="w-4 h-4 text-amber-600" />
                                <span>Test & Çeldirici Analiz Raporu</span>
                            </button>

                            <button
                                onClick={() => setInspectSection('workspace')}
                                className={`py-3.5 px-4 font-black text-xs border-b-2 flex items-center gap-2 transition-all ${
                                    inspectSection === 'workspace'
                                        ? 'border-emerald-600 text-emerald-700 bg-white rounded-t-xl'
                                        : 'border-transparent text-slate-500 hover:text-slate-800'
                                }`}
                            >
                                <BookOpen className="w-4 h-4 text-emerald-600" />
                                <span>10 Adımlı Analitik Kağıdı ({selectedSubmissionForInspect.workspaceInput.aiScore ? `%${selectedSubmissionForInspect.workspaceInput.aiScore}` : 'Dolduruldu'})</span>
                            </button>

                            <button
                                onClick={() => setInspectSection('review')}
                                className={`py-3.5 px-4 font-black text-xs border-b-2 flex items-center gap-2 transition-all ${
                                    inspectSection === 'review'
                                        ? 'border-emerald-600 text-emerald-700 bg-white rounded-t-xl'
                                        : 'border-transparent text-slate-500 hover:text-slate-800'
                                }`}
                            >
                                <Award className="w-4 h-4 text-teal-600" />
                                <span>Öğretmen Değerlendirmesi & Not</span>
                            </button>
                        </div>

                        {/* Modal Body */}
                        <div className="p-6 overflow-y-auto space-y-6 flex-1 text-slate-800">
                            {/* SECTION 1: ÇELDIRICI & TEST ANALIZI */}
                            {inspectSection === 'celdirici' && (() => {
                                const art = ALL_MAKALE_ARTICLES.find(a => a.id === selectedSubmissionForInspect.articleId);
                                if (!art) return <div>Makale bulunamadı.</div>;

                                return (
                                    <div className="space-y-6">
                                        {/* Status Alert */}
                                        {selectedSubmissionForInspect.isPassed ? (
                                            <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 flex items-start gap-3">
                                                <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                                                <div>
                                                    <h4 className="font-black text-emerald-900 text-sm">Öğrenci Doğru Seçeneğe Ulaştı</h4>
                                                    <p className="text-xs text-emerald-800 font-medium mt-0.5">
                                                        {selectedSubmissionForInspect.studentName}, soru kökündeki temel kazanımı başarıyla teşhis etmiş ve çeldirici tuzaklara düşmeden doğru seçeneği işaretlemiştir.
                                                    </p>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="p-4 bg-rose-50 rounded-2xl border border-rose-300 flex items-start gap-3">
                                                <AlertCircle className="w-6 h-6 text-rose-600 shrink-0 mt-0.5" />
                                                <div className="space-y-1">
                                                    <div className="flex items-center gap-2">
                                                        <span className="px-2 py-0.5 bg-rose-600 text-white text-2xs font-black rounded uppercase">
                                                            Hatalı Seçim
                                                        </span>
                                                        <h4 className="font-black text-rose-950 text-sm">
                                                            {selectedSubmissionForInspect.distractorType || 'Çeldirici'} Tuzağına Yakalandı!
                                                        </h4>
                                                    </div>
                                                    <p className="text-xs text-rose-900 font-medium">
                                                        Öğrenci <strong>{selectedSubmissionForInspect.quizSelectedOption.letter}</strong> seçeneğini tercih etti. Bu seçenek soru yazarı tarafından <em>{selectedSubmissionForInspect.distractorType}</em> mantığıyla kurgulanmış bir çeldiricidir.
                                                    </p>
                                                </div>
                                            </div>
                                        )}

                                        {/* Question Stem */}
                                        <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-2">
                                            <div className="text-2xs font-bold text-emerald-700 uppercase tracking-wider">LGS / Beceri Temelli Çoktan Seçmeli Soru</div>
                                            <p className="text-sm font-bold text-slate-900 leading-relaxed">
                                                {art.quizQuestion.stem}
                                            </p>
                                        </div>

                                        {/* Options Grid */}
                                        <div className="space-y-2.5">
                                            <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">Şıklar ve Öğrencinin Tercihi:</div>
                                            {art.quizQuestion.options.map((opt, i) => {
                                                const isStudentPick = selectedSubmissionForInspect.quizSelectedOption.letter === opt.letter;
                                                const isCorrect = opt.isCorrect;

                                                let cardStyle = "bg-white border-slate-200 text-slate-700";
                                                if (isStudentPick && isCorrect) {
                                                    cardStyle = "bg-emerald-50 border-2 border-emerald-500 text-emerald-950 font-bold shadow-sm";
                                                } else if (isStudentPick && !isCorrect) {
                                                    cardStyle = "bg-rose-50 border-2 border-rose-500 text-rose-950 font-bold shadow-sm";
                                                } else if (isCorrect) {
                                                    cardStyle = "bg-emerald-50/50 border border-emerald-300 text-emerald-900";
                                                }

                                                return (
                                                    <div key={i} className={`p-4 rounded-2xl border flex items-center justify-between gap-3 ${cardStyle}`}>
                                                        <div className="flex items-center gap-3">
                                                            <span className={`w-8 h-8 rounded-xl flex items-center justify-center font-black text-xs shrink-0 ${
                                                                isStudentPick && isCorrect
                                                                    ? 'bg-emerald-600 text-white'
                                                                    : isStudentPick && !isCorrect
                                                                    ? 'bg-rose-600 text-white'
                                                                    : isCorrect
                                                                    ? 'bg-emerald-200 text-emerald-900'
                                                                    : 'bg-slate-100 text-slate-700'
                                                            }`}>
                                                                {opt.letter}
                                                            </span>
                                                            <span className="text-xs sm:text-sm">{opt.text}</span>
                                                        </div>

                                                        <div className="flex items-center gap-2 shrink-0">
                                                            {isStudentPick && (
                                                                <span className={`px-2.5 py-1 rounded-lg text-2xs font-black uppercase ${
                                                                    isCorrect ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                                                                }`}>
                                                                    Öğrencinin Seçimi
                                                                </span>
                                                            )}
                                                            <span className={`px-2 py-0.5 rounded text-2xs font-bold ${
                                                                isCorrect ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                                                            }`}>
                                                                {opt.type}
                                                            </span>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>

                                        {/* Çeldirici Deşifresi ve Soru Açıklaması */}
                                        <div className="bg-emerald-50/60 p-5 rounded-2xl border border-emerald-200 space-y-2">
                                            <h5 className="text-xs font-black text-emerald-900 uppercase flex items-center gap-1.5">
                                                <Target className="w-4 h-4 text-emerald-600" /> Soru Yazarı Çözüm Notu & Çeldirici Açıklaması
                                            </h5>
                                            <p className="text-xs text-emerald-950 font-medium leading-relaxed">
                                                {selectedSubmissionForInspect.quizExplanation || art.quizQuestion.explanation}
                                            </p>
                                        </div>

                                        {/* Nöral Fren (Zihinsel Tuzak Uyarısı) */}
                                        <div className="bg-amber-50 p-5 rounded-2xl border border-amber-300 flex items-start gap-3">
                                            <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                                            <div>
                                                <h5 className="text-xs font-black text-amber-900 uppercase">Nöral Fren / Zihinsel Tuzak Tavsiyesi (Öğretmen İçin)</h5>
                                                <p className="text-xs text-amber-950 font-medium mt-1 leading-relaxed">
                                                    {art.solution.neuralWarning || selectedSubmissionForInspect.neuralWarning}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })()}

                            {/* SECTION 2: 10 ADIMLI ANALİTİK ÇALIŞMA KAĞIDI */}
                            {inspectSection === 'workspace' && (() => {
                                const art = ALL_MAKALE_ARTICLES.find(a => a.id === selectedSubmissionForInspect.articleId);
                                const ws = selectedSubmissionForInspect.workspaceInput;

                                return (
                                    <div className="space-y-5">
                                        <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between">
                                            <div>
                                                <h4 className="font-black text-slate-900 text-sm">Öğrencinin 10 Adımlı Metin Çözümleme Formu</h4>
                                                <p className="text-xs text-slate-500">Öğrencinin metni okurken adım adım kaydettiği analitik düşünce basamakları</p>
                                            </div>
                                            {ws.aiScore && (
                                                <div className="text-right">
                                                    <span className="text-xs font-black px-3 py-1 bg-emerald-100 text-emerald-800 rounded-xl">
                                                        AI Uyumu: %{ws.aiScore}
                                                    </span>
                                                </div>
                                            )}
                                        </div>

                                        {/* Step 1: Konu Dedektifi */}
                                        <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-1.5 shadow-2xs">
                                            <div className="flex items-center justify-between">
                                                <span className="text-xs font-black text-emerald-700 uppercase">1. Adım: Konu Dedektifi (Öğrenci Yanıtı)</span>
                                            </div>
                                            <p className="text-xs text-slate-800 bg-slate-50 p-3 rounded-xl border border-slate-100 font-medium">
                                                {ws.konuDedektifi || '— Yanıt verilmedi —'}
                                            </p>
                                            {art && (
                                                <div className="text-2xs text-slate-400 font-medium italic pl-1">
                                                    Uzman Referansı: {art.solution.konuDedektifi}
                                                </div>
                                            )}
                                        </div>

                                        {/* Step 2: Hızlı Özet */}
                                        <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-1.5 shadow-2xs">
                                            <span className="text-xs font-black text-emerald-700 uppercase">2. Adım: 1 Cümlelik Hızlı Özet</span>
                                            <p className="text-xs text-slate-800 bg-slate-50 p-3 rounded-xl border border-slate-100 font-medium">
                                                {ws.hizliOzet || '— Yanıt verilmedi —'}
                                            </p>
                                        </div>

                                        {/* Step 3: Yazarın Amacı */}
                                        <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-1.5 shadow-2xs">
                                            <span className="text-xs font-black text-emerald-700 uppercase">3. Adım: Yazarın Amacı</span>
                                            <p className="text-xs text-slate-800 bg-slate-50 p-3 rounded-xl border border-slate-100 font-medium">
                                                {ws.yazarinAmaci || '— Yanıt verilmedi —'}
                                            </p>
                                        </div>

                                        {/* Step 4: Soru Üretimi (3 Soru) */}
                                        <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-2 shadow-2xs">
                                            <span className="text-xs font-black text-emerald-700 uppercase">4. Adım: Öğrencinin Ürettiği 3 Soru</span>
                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                                                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs">
                                                    <strong className="text-slate-900 block font-bold mb-1">Soru 1:</strong>
                                                    <span className="text-slate-700">{ws.soru1 || '—'}</span>
                                                </div>
                                                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs">
                                                    <strong className="text-slate-900 block font-bold mb-1">Soru 2:</strong>
                                                    <span className="text-slate-700">{ws.soru2 || '—'}</span>
                                                </div>
                                                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs">
                                                    <strong className="text-slate-900 block font-bold mb-1">Soru 3:</strong>
                                                    <span className="text-slate-700">{ws.soru3 || '—'}</span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Step 5: Ana Düşünce & AI Analizi */}
                                        <div className="bg-white p-4 rounded-2xl border-2 border-emerald-200 space-y-2 shadow-sm">
                                            <div className="flex items-center justify-between">
                                                <span className="text-xs font-black text-emerald-900 uppercase">5. Adım: Ana Düşünce & Yapay Zekâ Uyumu</span>
                                                {ws.aiScore && (
                                                    <span className="px-2.5 py-0.5 bg-emerald-100 text-emerald-800 text-2xs font-black rounded-lg">
                                                        AI Puanı: %{ws.aiScore}
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-xs text-slate-800 bg-emerald-50/50 p-3 rounded-xl border border-emerald-100 font-bold">
                                                {ws.anaDusunce || '— Yanıt verilmedi —'}
                                            </p>
                                            {ws.aiFeedback && (
                                                <div className="text-2xs text-emerald-700 font-semibold bg-white p-2.5 rounded-lg border border-emerald-100">
                                                    🤖 AI Geri Bildirimi: {ws.aiFeedback}
                                                </div>
                                            )}
                                        </div>

                                        {/* Step 6: Çıkarım Yapma */}
                                        <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-1.5 shadow-2xs">
                                            <span className="text-xs font-black text-emerald-700 uppercase">6. Adım: Çıkarım Yapma (Derin Anlam)</span>
                                            <p className="text-xs text-slate-800 bg-slate-50 p-3 rounded-xl border border-slate-100 font-medium">
                                                {ws.cikarimYapma || '— Yanıt verilmedi —'}
                                            </p>
                                        </div>

                                        {/* Step 7: Yardımcı Düşünceler */}
                                        <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-2 shadow-2xs">
                                            <span className="text-xs font-black text-emerald-700 uppercase">7. Adım: Yardımcı Düşünceler</span>
                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                                                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100 text-xs">
                                                    <strong className="text-slate-800 font-bold block mb-0.5">• Madde 1:</strong>
                                                    <span className="text-slate-600">{ws.yardimci1 || '—'}</span>
                                                </div>
                                                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100 text-xs">
                                                    <strong className="text-slate-800 font-bold block mb-0.5">• Madde 2:</strong>
                                                    <span className="text-slate-600">{ws.yardimci2 || '—'}</span>
                                                </div>
                                                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100 text-xs">
                                                    <strong className="text-slate-800 font-bold block mb-0.5">• Madde 3:</strong>
                                                    <span className="text-slate-600">{ws.yardimci3 || '—'}</span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Step 8: Boşluk Doldurma */}
                                        <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-1.5 shadow-2xs">
                                            <span className="text-xs font-black text-emerald-700 uppercase">8. Adım: Metin Sonu Boşluk Doldurma Cümlesi</span>
                                            <p className="text-xs text-slate-800 bg-slate-50 p-3 rounded-xl border border-slate-100 font-medium">
                                                {ws.boslukDoldurma || '— Yanıt verilmedi —'}
                                            </p>
                                        </div>

                                        {/* Step 9 & 10 */}
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-1">
                                                <span className="text-xs font-black text-emerald-700 uppercase">9. Adım: Anlatım Biçimi</span>
                                                <p className="text-xs text-slate-800 font-bold">{ws.anlatimBicimi || 'Belirtilmedi'}</p>
                                            </div>
                                            <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-1">
                                                <span className="text-xs font-black text-emerald-700 uppercase">10. Adım: Düşünceyi Geliştirme Yolu</span>
                                                <p className="text-xs text-slate-800 font-bold">{ws.dusunceyiGelistirme || 'Belirtilmedi'}</p>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })()}

                            {/* SECTION 3: ÖĞRETMEN DEĞERLENDİRMESİ & NOT */}
                            {inspectSection === 'review' && (
                                <div className="space-y-6 max-w-2xl mx-auto">
                                    <div className="p-4 bg-teal-50 rounded-2xl border border-teal-200">
                                        <h4 className="font-black text-teal-900 text-sm flex items-center gap-2">
                                            <Award className="w-5 h-5 text-teal-600" /> Öğretmen Geri Bildirimi & Notlandırma
                                        </h4>
                                        <p className="text-xs text-teal-800 mt-1">
                                            Bu analiz kağıdını inceleyip öğrenciye not ve tavsiye notu kaydedebilirsiniz. Not öğrencinin gelişim karnesine yansır.
                                        </p>
                                    </div>

                                    {reviewSavedSuccess && (
                                        <div className="p-3 bg-emerald-50 text-emerald-800 font-bold text-xs rounded-xl border border-emerald-200 flex items-center gap-2">
                                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                            Değerlendirme başarıyla kaydedildi!
                                        </div>
                                    )}

                                    {/* Score Input */}
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-black text-slate-700 uppercase">Öğrenci Analiz Puanı (0 - 100):</label>
                                        <div className="flex items-center gap-3">
                                            <input
                                                type="number"
                                                min="0"
                                                max="100"
                                                value={reviewScore}
                                                onChange={(e) => setReviewScore(Number(e.target.value))}
                                                className="w-28 p-3 bg-white border border-slate-300 rounded-xl text-lg font-black text-emerald-700 text-center outline-none focus:border-emerald-500"
                                            />
                                            <span className="text-xs text-slate-400 font-semibold">/ 100 Tam Puan</span>
                                        </div>
                                    </div>

                                    {/* Status selection */}
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-black text-slate-700 uppercase">Değerlendirme Durumu:</label>
                                        <div className="grid grid-cols-3 gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setReviewStatus('onaylandi')}
                                                className={`p-3 rounded-xl border text-xs font-bold transition-all ${
                                                    reviewStatus === 'onaylandi'
                                                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                                                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                                                }`}
                                            >
                                                ✓ Onaylandı (Başarılı)
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setReviewStatus('telafi_atandi')}
                                                className={`p-3 rounded-xl border text-xs font-bold transition-all ${
                                                    reviewStatus === 'telafi_atandi'
                                                        ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                                                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                                                }`}
                                            >
                                                ⚠️ Telafi Görevi Ata
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setReviewStatus('incelendi')}
                                                className={`p-3 rounded-xl border text-xs font-bold transition-all ${
                                                    reviewStatus === 'incelendi'
                                                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                                                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                                                }`}
                                            >
                                                👁 İncelendi
                                            </button>
                                        </div>
                                    </div>

                                    {/* Comment Textarea */}
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-black text-slate-700 uppercase">Öğretmen Geri Bildirim Notu:</label>
                                        <textarea
                                            rows={4}
                                            value={reviewComment}
                                            onChange={(e) => setReviewComment(e.target.value)}
                                            placeholder="Öğrencinin güçlü yanlarını ve dikkat etmesi gereken çeldirici tuzaklarını yazın (örn: Çıkarım adımın çok başarılı ancak ters mantık şıkkına dikkat et)..."
                                            className="w-full p-4 bg-white border border-slate-300 rounded-2xl text-xs font-medium outline-none focus:border-emerald-500 shadow-sm"
                                        />
                                    </div>

                                    {/* Action Buttons */}
                                    <div className="flex gap-3 pt-4 border-t border-slate-100">
                                        <button
                                            type="button"
                                            onClick={handleSaveReviewAction}
                                            className="flex-1 py-3.5 bg-emerald-600 text-white font-black text-xs rounded-xl hover:bg-emerald-700 transition-colors shadow-md flex items-center justify-center gap-2"
                                        >
                                            <Check className="w-4 h-4" /> Değerlendirmeyi Kaydet
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleAssignRemedial(selectedSubmissionForInspect)}
                                            className="px-5 py-3.5 bg-amber-100 text-amber-900 font-bold text-xs rounded-xl hover:bg-amber-200 transition-colors flex items-center gap-1.5"
                                        >
                                            <Zap className="w-4 h-4 text-amber-700" /> Telafi Paragrafı Ata
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Modal Footer */}
                        <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
                            <button
                                onClick={() => setSelectedSubmissionForInspect(null)}
                                className="px-6 py-2.5 bg-slate-900 text-white text-xs font-bold rounded-xl hover:bg-slate-800"
                            >
                                Kapat
                            </button>
                        </div>
                    </div>
                </ModalBackdrop>
            )}
        </div>
    );

    // RENDER: Çeldirici Analizi Sekmesi
    const renderAnalytics = () => {
        const failedList = activeSubmissions.filter(s => !s.isPassed);
        const distractorTotal = stats.failedCount;
        const distractorCards = [
            {
                key: 'Ters Mantık',
                title: 'Ters Mantık Tuzağı',
                desc: 'Zıt anlamları, olumsuzluk eklerini veya özne-nesne ilişkisini ters algılama',
                border: 'border-rose-200',
                iconBg: 'bg-rose-50 text-rose-600',
                badgeBg: 'bg-rose-100 text-rose-800',
                barBg: 'bg-rose-500',
                icon: ShieldAlert
            },
            {
                key: 'Kapsam Aşımı',
                title: 'Kapsam Aşımı Tuzağı',
                desc: 'Metindeki dar bir detayı bütün metnin genel ana fikriymiş gibi genelleme',
                border: 'border-amber-200',
                iconBg: 'bg-amber-50 text-amber-600',
                badgeBg: 'bg-amber-100 text-amber-800',
                barBg: 'bg-amber-500',
                icon: Target
            },
            {
                key: 'Çelişkili Seçenek',
                title: 'Çelişkili Seçenek Tuzağı',
                desc: 'Mecaz anlamları gerçek anlam sanarak metinle çatışan yargıya kapılma',
                border: 'border-teal-200',
                iconBg: 'bg-teal-50 text-teal-600',
                badgeBg: 'bg-teal-100 text-teal-800',
                barBg: 'bg-teal-500',
                icon: AlertCircle
            },
            {
                key: 'Öznel Yorum / Alakasız',
                title: 'Öznel / Alakasız Yorum',
                desc: 'Metinde bulunmayan kendi kişisel düşüncesini şıklarda doğru kabul etme',
                border: 'border-emerald-200',
                iconBg: 'bg-emerald-50 text-emerald-600',
                badgeBg: 'bg-emerald-100 text-emerald-800',
                barBg: 'bg-emerald-500',
                icon: HelpCircle
            }
        ]
            .map(card => {
                const count = stats.distractorCounts[card.key] || 0;
                const pct = distractorTotal > 0 ? Math.round((count / distractorTotal) * 100) : 0;
                return { ...card, count, pct };
            })
            .sort((a, b) => b.count - a.count);

        return (
            <div className="space-y-6">
                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                        <h3 className="text-xl font-black text-slate-800 flex items-center gap-2">
                            <Activity className="w-6 h-6 text-emerald-600" />
                            Okul Geneli Çeldirici Hata Analizi
                        </h3>
                        <p className="text-xs text-slate-500 font-medium mt-1">
                            Aktif öğrencilerin ({activeRoster.length} öğrenci) makale çözümlerinden hesaplanan gerçek LGS çeldirici dağılımları
                        </p>
                    </div>
                    <button
                        onClick={() => setActiveTab('reports')}
                        className="px-4 py-2 bg-emerald-50 text-emerald-700 font-bold text-xs rounded-xl hover:bg-emerald-100 transition-colors flex items-center gap-1.5"
                    >
                        <FileText className="w-4 h-4" /> Bütün Öğrenci Raporlarına Git
                    </button>
                </div>

                {/* Distractor Cards Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {distractorCards.map((card, idx) => {
                        const IconComp = card.icon;
                        return (
                            <div key={card.key} className={`bg-white p-5 rounded-3xl border ${card.border} shadow-sm space-y-2`}>
                                <div className="flex justify-between items-center">
                                    <span className={`w-10 h-10 rounded-xl ${card.iconBg} flex items-center justify-center font-black`}>
                                        <IconComp className="w-5 h-5" />
                                    </span>
                                    <span className={`text-xs font-black px-2 py-0.5 rounded ${card.badgeBg}`}>
                                        {distractorTotal > 0 ? `${idx + 1}. Sırada (%${card.pct})` : `${card.count} Kayıt (%0)`}
                                    </span>
                                </div>
                                <div>
                                    <h4 className="text-sm font-black text-slate-900">{card.title}</h4>
                                    <p className="text-2xs text-slate-500 mt-0.5">{card.desc}</p>
                                </div>
                                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden mt-3">
                                    <div className={`${card.barBg} h-full rounded-full transition-all`} style={{ width: `${card.pct}%` }}></div>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Atölye Karşılaştırma & Sınıf Dağılımı */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                        <h4 className="text-sm font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
                            <BarChart2 className="w-4 h-4 text-emerald-600" /> Atölye Başarı Kıyaslaması
                        </h4>
                        
                        <div className="space-y-4">
                            <div className="p-4 bg-emerald-50/50 rounded-2xl border border-emerald-100 space-y-2">
                                <div className="flex justify-between items-center text-xs font-black">
                                    <span className="text-emerald-900">Atölye 1 (5 ve 6. Sınıf Seviyesi)</span>
                                    <span className="text-emerald-700">%{stats.ws1PassRate} Başarı</span>
                                </div>
                                <div className="w-full bg-white h-2.5 rounded-full overflow-hidden border border-emerald-200">
                                    <div className="bg-emerald-600 h-full rounded-full transition-all" style={{ width: `${stats.ws1PassRate}%` }}></div>
                                </div>
                                <div className="text-2xs text-slate-500 font-medium">
                                    20 Temel Metin • Toplam {stats.ws1Count} Çözüm Yapıldı
                                </div>
                            </div>

                            <div className="p-4 bg-teal-50/50 rounded-2xl border border-teal-100 space-y-2">
                                <div className="flex justify-between items-center text-xs font-black">
                                    <span className="text-teal-900">Atölye 2 (7 ve 8. Sınıf / LGS Odaklı)</span>
                                    <span className="text-teal-700">%{stats.ws2PassRate} Başarı</span>
                                </div>
                                <div className="w-full bg-white h-2.5 rounded-full overflow-hidden border border-teal-200">
                                    <div className="bg-teal-600 h-full rounded-full transition-all" style={{ width: `${stats.ws2PassRate}%` }}></div>
                                </div>
                                <div className="text-2xs text-slate-500 font-medium">
                                    20 İleri Metin • Toplam {stats.ws2Count} Çözüm Yapıldı (LGS Çeldirici Tuzağı Odaklı)
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                        <h4 className="text-sm font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
                            <User className="w-4 h-4 text-emerald-600" /> Sınıf Çeldirici Risk Karnesi
                        </h4>
                        
                        <div className="space-y-2.5">
                            {availableClasses.length === 0 ? (
                                <p className="text-xs text-slate-400 italic">Aktif sınıf kaydı bulunamadı.</p>
                            ) : (
                                availableClasses.map(cls => {
                                    const classSubs = activeSubmissions.filter(s => normCls(s.studentClass) === normCls(cls));
                                    const classPass = classSubs.filter(s => s.isPassed).length;
                                    const classRate = classSubs.length > 0 ? Math.round((classPass / classSubs.length) * 100) : null;
                                    const classStudentCount = activeRoster.filter(r => normCls(r.className) === normCls(cls)).length;
                                    const displayCls = formatClassLabel(cls);
                                    return (
                                        <div key={cls} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-100">
                                            <div className="flex items-center gap-3">
                                                <span className="w-9 h-9 rounded-lg bg-white border border-slate-200 font-black text-xs text-emerald-700 flex items-center justify-center">
                                                    {displayCls}
                                                </span>
                                                <div>
                                                    <div className="text-xs font-black text-slate-800">{displayCls} Şubesi ({classStudentCount} Öğrenci)</div>
                                                    <div className="text-2xs text-slate-400">{classSubs.length} Çözüm İncelendi</div>
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                {classRate !== null ? (
                                                    <span className={`text-xs font-black px-2.5 py-0.5 rounded-md ${
                                                        classRate >= 80 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                                                    }`}>
                                                        %{classRate} Doğruluk
                                                    </span>
                                                ) : (
                                                    <span className="text-2xs font-bold px-2.5 py-0.5 rounded-md bg-slate-200/70 text-slate-500">
                                                        Henüz çözüm yok
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>
                </div>

                {/* Telafi & Kurtarma Görevleri Listesi */}
                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                    <div className="flex justify-between items-center">
                        <div>
                            <h4 className="font-black text-slate-800 text-base">Çeldiriciye Takılan Öğrenciler ve Telafi Görevleri</h4>
                            <p className="text-xs text-slate-500">Sorularda zihinsel tuzaklara düşen aktif öğrencilere özel telafi paragraf antrenmanı tanımlayabilirsiniz.</p>
                        </div>
                        <span className="text-xs font-black px-3 py-1 bg-amber-50 text-amber-800 rounded-xl border border-amber-200">
                            {failedList.length} Öğrenci Destek Bekliyor
                        </span>
                    </div>

                    {failedList.length === 0 ? (
                        <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100 text-center text-xs text-slate-500">
                            Şu anda çeldirici tuzağına takıldığı tespit edilen aktif öğrenci kaydı bulunmuyor.
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {failedList.map(sub => (
                                <div key={sub.id} className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100 gap-3">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-black text-xs">
                                            {sub.studentName.charAt(0)}
                                        </div>
                                        <div>
                                            <div className="font-bold text-slate-900 text-sm flex items-center gap-2">
                                                <span>{sub.studentName}</span>
                                                <span className="text-2xs px-2 py-0.5 rounded bg-white text-slate-700 border border-slate-200 font-bold">{sub.studentClass}</span>
                                            </div>
                                            <div className="text-xs text-amber-800 font-medium">
                                                Zayıf Nokta: <strong>{sub.distractorType || 'Çeldirici Tuzağı'}</strong> ({sub.articleTitle})
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                                        <button
                                            onClick={() => setSelectedSubmissionForInspect(sub)}
                                            className="px-3.5 py-2 bg-white border border-slate-200 text-slate-700 font-bold text-xs rounded-xl hover:bg-slate-100 transition-colors shadow-2xs"
                                        >
                                            Cevabını İncele
                                        </button>
                                        <button
                                            onClick={() => handleAssignRemedial(sub)}
                                            className="px-4 py-2 bg-emerald-600 text-white font-bold text-xs rounded-xl hover:bg-emerald-700 transition-colors shadow-sm flex items-center gap-1.5"
                                        >
                                            <Zap className="w-3.5 h-3.5 text-amber-300" />
                                            <span>Telafi Görevi Ata</span>
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        );
    };

    // RENDER: Makale Kütüphanesi Sekmesi
    const renderLibrary = () => {
        const filtered = ALL_MAKALE_ARTICLES.filter(a => {
            if (selectedAdminWorkshop !== 0 && a.workshopId !== selectedAdminWorkshop) return false;
            if (searchLibrary.trim()) {
                const q = searchLibrary.toLowerCase();
                return a.title.toLowerCase().includes(q) || a.category.toLowerCase().includes(q) || a.skills.some(s => s.toLowerCase().includes(q));
            }
            return true;
        });

        const activeDetailArticle = ALL_MAKALE_ARTICLES.find(a => a.id === selectedArticleDetail);
        const articleSubmissions = selectedArticleDetail ? activeSubmissions.filter(s => s.articleId === selectedArticleDetail) : [];

        return (
            <div className="space-y-6">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
                    <div>
                        <h3 className="text-xl font-black text-slate-800 flex items-center gap-2">
                            <BookOpen className="w-6 h-6 text-emerald-600" />
                            Atölye Müfredat & Soru Havuzu Kütüphanesi
                        </h3>
                        <p className="text-slate-500 text-xs font-medium mt-1">
                            Sistemdeki toplam {ALL_MAKALE_ARTICLES.length} makale, 10 adımlı uzman çözümleri ve çeldirici analizleri
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            onClick={() => setSelectedAdminWorkshop(0)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                                selectedAdminWorkshop === 0 ? 'bg-emerald-600 text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                        >
                            Tümü ({ALL_MAKALE_ARTICLES.length})
                        </button>
                        <button
                            onClick={() => setSelectedAdminWorkshop(1)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                                selectedAdminWorkshop === 1 ? 'bg-emerald-600 text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                        >
                            <span>Atölye 1 (5 ve 6. Sınıf)</span>
                            <span className={`px-1.5 py-0.5 rounded-md text-2xs font-black ${selectedAdminWorkshop === 1 ? 'bg-emerald-700 text-white' : 'bg-white text-slate-600'}`}>
                                {ALL_MAKALE_ARTICLES.filter(a => a.workshopId === 1).length}
                            </span>
                        </button>
                        <button
                            onClick={() => setSelectedAdminWorkshop(2)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                                selectedAdminWorkshop === 2 ? 'bg-emerald-600 text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                        >
                            <span>Atölye 2 (7 ve 8. Sınıf)</span>
                            <span className={`px-1.5 py-0.5 rounded-md text-2xs font-black ${selectedAdminWorkshop === 2 ? 'bg-emerald-700 text-white' : 'bg-white text-slate-600'}`}>
                                {ALL_MAKALE_ARTICLES.filter(a => a.workshopId === 2).length}
                            </span>
                        </button>
                    </div>
                </div>

                {/* Search Bar */}
                <div className="relative">
                    <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                        type="text"
                        placeholder="Makale başlığı, kategori veya beceri ara..."
                        value={searchLibrary}
                        onChange={e => setSearchLibrary(e.target.value)}
                        className="w-full pl-11 pr-4 py-2.5 bg-white border border-slate-200 rounded-2xl text-sm font-medium focus:border-emerald-500 outline-none shadow-sm"
                    />
                </div>

                {/* Article Detail Modal / Drawer */}
                {activeDetailArticle && (
                    <div className="bg-white p-6 rounded-3xl border-2 border-emerald-200 shadow-lg space-y-4">
                        <div className="flex justify-between items-start">
                            <div>
                                <span className="px-2.5 py-1 bg-emerald-50 text-emerald-700 text-xs font-black rounded-lg">
                                    {activeDetailArticle.workshopTitle} • Makale #{activeDetailArticle.articleNumber}
                                </span>
                                <h4 className="text-xl font-black text-slate-900 mt-1">{activeDetailArticle.title}</h4>
                            </div>
                            <button
                                onClick={() => setSelectedArticleDetail(null)}
                                className="text-xs px-3 py-1 bg-slate-100 text-slate-700 font-bold rounded-lg hover:bg-slate-200"
                            >
                                Kapat ✕
                            </button>
                        </div>

                        {/* Metin */}
                        <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 text-xs text-slate-700 leading-relaxed font-normal">
                            {activeDetailArticle.text}
                        </div>

                        {/* Bu Makaleyi Çözen Öğrenciler & Rapor Bağlantısı */}
                        <div className="p-4 bg-emerald-50/50 rounded-2xl border border-emerald-100 space-y-3">
                            <div className="flex justify-between items-center">
                                <h5 className="text-xs font-black text-emerald-900 uppercase flex items-center gap-1.5">
                                    <User className="w-3.5 h-3.5 text-emerald-600" /> Bu Makaleyi Çözen Öğrenciler ({articleSubmissions.length})
                                </h5>
                                <button
                                    onClick={() => {
                                        setReportSearchQuery(activeDetailArticle.title);
                                        setActiveTab('reports');
                                        setSelectedArticleDetail(null);
                                    }}
                                    className="text-2xs font-bold text-emerald-700 hover:underline"
                                >
                                    Raporlar Sayfasında İncele →
                                </button>
                            </div>

                            {articleSubmissions.length === 0 ? (
                                <p className="text-xs text-slate-400 italic">Henüz bu makaleyi tamamlayan öğrenci bulunmuyor.</p>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                                    {articleSubmissions.map(sub => (
                                        <div
                                            key={sub.id}
                                            onClick={() => {
                                                setSelectedSubmissionForInspect(sub);
                                                setSelectedArticleDetail(null);
                                            }}
                                            className="p-2.5 bg-white rounded-xl border border-emerald-100 flex items-center justify-between cursor-pointer hover:border-emerald-300 hover:shadow-xs transition-all"
                                        >
                                            <div>
                                                <div className="text-xs font-bold text-slate-800">{sub.studentName} ({sub.studentClass})</div>
                                                <div className="text-3xs text-slate-400">{sub.submittedAt}</div>
                                            </div>
                                            <span className={`text-3xs font-black px-2 py-0.5 rounded ${
                                                sub.isPassed ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                                            }`}>
                                                {sub.isPassed ? '✓ Doğru' : `⚠️ ${sub.distractorType || 'Hata'}`}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Çeldirici Yapısı */}
                        <div className="p-4 bg-emerald-50/50 rounded-2xl border border-emerald-100 space-y-2">
                            <h5 className="text-xs font-bold text-emerald-900 uppercase">Soru & Çeldirici Dağılımı:</h5>
                            <p className="text-xs font-medium text-slate-800">{activeDetailArticle.quizQuestion.stem}</p>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-2">
                                {activeDetailArticle.quizQuestion.options.map((opt, oIdx) => (
                                    <div key={oIdx} className={`p-2.5 rounded-xl border text-xs flex items-center justify-between ${
                                        opt.isCorrect ? 'bg-emerald-50 border-emerald-300 font-bold text-emerald-950' : 'bg-white border-slate-200 text-slate-700'
                                    }`}>
                                        <span><strong>{opt.letter})</strong> {opt.text}</span>
                                        <span className={`text-2xs font-bold px-2 py-0.5 rounded ${
                                            opt.isCorrect ? 'bg-emerald-200 text-emerald-900' : 'bg-slate-100 text-slate-600'
                                        }`}>{opt.type}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Nöral Uyarı */}
                        <div className="p-3.5 bg-rose-50 rounded-2xl border border-rose-200 flex items-start gap-2">
                            <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                            <p className="text-xs font-semibold text-rose-900">
                                <strong>Nöral Uyarı:</strong> {activeDetailArticle.solution.neuralWarning}
                            </p>
                        </div>
                    </div>
                )}

                {/* Articles List */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filtered.map(item => {
                        const count = activeSubmissions.filter(s => s.articleId === item.id).length;
                        return (
                            <div key={item.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between hover:border-emerald-300 transition-colors">
                                <div>
                                    <div className="flex justify-between items-center mb-2">
                                        <span className="text-xs font-bold px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded-md">
                                            {item.workshopId === 1 ? 'Atölye 1 (5-6. Sınıf)' : 'Atölye 2 (7-8. Sınıf)'} • #{item.articleNumber}
                                        </span>
                                        <span className="text-xs font-medium text-slate-400">{item.duration} dk</span>
                                    </div>
                                    <h4 className="font-bold text-slate-900 text-sm line-clamp-2 mb-1">{item.title}</h4>
                                    <div className="flex items-center justify-between mt-2">
                                        <span className="text-2xs font-bold text-slate-500 uppercase">{item.category}</span>
                                        <span className="text-2xs font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded">
                                            {count} Öğrenci Çözümü
                                        </span>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setSelectedArticleDetail(item.id)}
                                    className="mt-4 w-full py-2 bg-slate-50 text-emerald-700 hover:bg-emerald-50 border border-slate-200 rounded-xl text-xs font-bold transition-colors"
                                >
                                    Detay & Soru Çözümünü İncele
                                </button>
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    };

    // RENDER: Sözel Mantık Sekmesi
    const renderSozelMantikAdmin = () => {
        const filteredQuestions = ALL_SOZEL_MANTIK_QUESTIONS.filter(q => {
            if (selectedLogicAtolye !== 0 && q.atolyeId !== selectedLogicAtolye) return false;
            if (searchLogic.trim()) {
                const query = searchLogic.toLowerCase();
                const matchTitle = q.title.toLowerCase().includes(query);
                const matchStem = q.questionStem.toLowerCase().includes(query);
                const matchContext = q.context.toLowerCase().includes(query);
                const matchCat = q.category.toLowerCase().includes(query);
                if (!matchTitle && !matchStem && !matchContext && !matchCat) return false;
            }
            return true;
        });

        const activeDetailQuestion = ALL_SOZEL_MANTIK_QUESTIONS.find(q => q.id === selectedLogicDetail);
        const activeAtolyeMeta = SOZEL_MANTIK_ATOLYELER.find(a => a.id === selectedLogicAtolye);

        return (
            <div className="space-y-6">
                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-5">
                    <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
                        <div>
                            <h3 className="text-xl font-black text-slate-800 flex items-center gap-2">
                                <Brain className="w-6 h-6 text-emerald-600" />
                                Sözel Mantık Soru Havuzu
                            </h3>
                            <p className="text-slate-500 text-xs font-medium mt-1">
                                Toplam 5 Atölye ve {ALL_SOZEL_MANTIK_QUESTIONS.length} Soru: Tablo Kurma, İki Değişkenli, Çoklu Matris, Sıralama ve Kriptoloji
                            </p>
                        </div>

                        {/* Search Bar */}
                        <div className="relative w-full lg:w-80">
                            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                placeholder="Soru, kavram veya öncül ara..."
                                value={searchLogic}
                                onChange={e => setSearchLogic(e.target.value)}
                                className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:bg-white focus:border-emerald-500 outline-none transition-all"
                            />
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                        <button
                            onClick={() => setSelectedLogicAtolye(0)}
                            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                                selectedLogicAtolye === 0
                                    ? 'bg-emerald-600 text-white shadow-sm'
                                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                        >
                            Tümü ({ALL_SOZEL_MANTIK_QUESTIONS.length})
                        </button>
                        {SOZEL_MANTIK_ATOLYELER.map(at => {
                            const isSelected = selectedLogicAtolye === at.id;
                            return (
                                <button
                                    key={at.id}
                                    onClick={() => setSelectedLogicAtolye(at.id)}
                                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                                        isSelected
                                            ? 'bg-emerald-600 text-white shadow-sm'
                                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                    }`}
                                >
                                    <span>{at.shortLabel}</span>
                                    <span className={`px-1.5 py-0.5 rounded-md text-2xs font-black ${
                                        isSelected ? 'bg-emerald-700 text-white' : 'bg-white text-slate-600'
                                    }`}>
                                        {at.questionCount}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    {activeAtolyeMeta && (
                        <div className="p-3.5 bg-emerald-50/70 rounded-2xl border border-emerald-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                                <div className="text-xs font-black text-emerald-900">
                                    {activeAtolyeMeta.title}
                                </div>
                                <div className="text-2xs font-medium text-emerald-700 mt-0.5">
                                    {activeAtolyeMeta.subtitle}
                                </div>
                            </div>
                            <span className="px-2.5 py-1 bg-white text-emerald-700 border border-emerald-200 rounded-xl text-2xs font-black shrink-0 self-start sm:self-center">
                                {activeAtolyeMeta.difficulty}
                            </span>
                        </div>
                    )}
                </div>

                {/* Logic Question Detail Drawer */}
                {activeDetailQuestion && (
                    <div className="bg-white p-6 rounded-3xl border-2 border-emerald-200 shadow-lg space-y-4">
                        <div className="flex justify-between items-start">
                            <div>
                                <span className="px-2.5 py-1 bg-emerald-50 text-emerald-700 text-xs font-black rounded-lg">
                                    {getSozelMantikAtolyeLabel(activeDetailQuestion.atolyeId)} • Soru #{activeDetailQuestion.questionNumber}
                                </span>
                                <h4 className="text-xl font-black text-slate-900 mt-1">{activeDetailQuestion.title}</h4>
                            </div>
                            <button
                                onClick={() => setSelectedLogicDetail(null)}
                                className="text-xs px-3 py-1 bg-slate-100 text-slate-700 font-bold rounded-lg hover:bg-slate-200"
                            >
                                Kapat ✕
                            </button>
                        </div>

                        {/* Olay / İpuçları */}
                        <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 text-xs text-slate-700 leading-relaxed font-normal whitespace-pre-line">
                            {activeDetailQuestion.context}
                        </div>

                        {/* Soru Kökü */}
                        <div className="p-3 bg-emerald-50 text-emerald-950 font-bold text-xs rounded-xl">
                            {activeDetailQuestion.questionStem}
                        </div>

                        {/* Options */}
                        <div className="space-y-2">
                            {activeDetailQuestion.options.map((opt, idx) => (
                                <div
                                    key={idx}
                                    className={`p-3 rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-between ${
                                        opt.isCorrect ? 'bg-emerald-50 border-emerald-400 text-emerald-900 font-bold' : 'bg-white border-slate-200 text-slate-600'
                                    }`}
                                >
                                    <div className="flex items-center gap-2">
                                        <span className="w-6 h-6 rounded-full bg-slate-200 flex items-center justify-center font-black text-xs text-slate-700">
                                            {opt.letter}
                                        </span>
                                        <span>{opt.text}</span>
                                    </div>
                                    {opt.isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                                </div>
                            ))}
                        </div>

                        {/* Matrix Table */}
                        {activeDetailQuestion.matrix && (
                            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
                                <div className="text-xs font-bold text-emerald-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                                    <Table className="w-3.5 h-3.5" /> {activeDetailQuestion.matrix.title}
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs bg-white rounded-lg border border-slate-200">
                                        <thead>
                                            <tr className="bg-emerald-600 text-white font-bold">
                                                {activeDetailQuestion.matrix.headers.map((h, i) => (
                                                    <th key={i} className="p-2 border-r last:border-r-0 border-emerald-500">{h}</th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {activeDetailQuestion.matrix.rows.map((r, i) => (
                                                <tr key={i} className="border-b last:border-b-0 border-slate-100">
                                                    {r.map((c, ci) => (
                                                        <td key={ci} className="p-2 border-r last:border-r-0 border-slate-100 text-slate-700">{c}</td>
                                                    ))}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}

                        {/* Solution Steps */}
                        <div className="space-y-2">
                            <div className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                                Çözüm Aşamaları
                            </div>
                            <div className="space-y-1.5">
                                {activeDetailQuestion.solutionSteps.map(step => (
                                    <div key={step.step} className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                                        <strong className="text-slate-900 font-bold">{step.step}. {step.title}: </strong>
                                        <span className="text-slate-600">{step.content}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Neural Brake */}
                        {activeDetailQuestion.neuralBrake && (
                            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-900">
                                <strong className="font-bold flex items-center gap-1 text-amber-800 mb-0.5">
                                    <ShieldAlert className="w-3.5 h-3.5" /> Nöral Fren (Zihinsel Tuzak):
                                </strong>
                                {activeDetailQuestion.neuralBrake}
                            </div>
                        )}

                        <div className="pt-2 flex justify-end">
                            <button
                                onClick={() => setSelectedLogicDetail(null)}
                                className="px-6 py-2.5 bg-slate-800 text-white rounded-xl text-xs font-bold hover:bg-slate-900"
                            >
                                Kapat
                            </button>
                        </div>
                    </div>
                )}

                {/* Questions Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredQuestions.map(q => (
                        <div key={q.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between hover:border-emerald-300 transition-colors">
                            <div>
                                <div className="flex justify-between items-center mb-2 gap-2">
                                    <span className="text-xs font-bold px-2.5 py-0.5 bg-emerald-50 text-emerald-700 rounded-md border border-emerald-100">
                                        {getSozelMantikAtolyeLabel(q.atolyeId)} • #{q.questionNumber}
                                    </span>
                                    <span className="text-xs font-medium text-slate-400 flex items-center gap-1 shrink-0">
                                        <Clock className="w-3 h-3" /> {q.cognitiveTime || '30 sn'}
                                    </span>
                                </div>
                                <h4 className="font-bold text-slate-900 text-sm line-clamp-2 mb-1">{q.title}</h4>
                                <span className="text-2xs font-bold text-slate-500 uppercase">{q.category}</span>
                                <p className="text-xs text-slate-600 line-clamp-2 mt-2 font-medium">
                                    {q.questionStem}
                                </p>
                            </div>
                            <button
                                onClick={() => setSelectedLogicDetail(q.id)}
                                className="mt-4 w-full py-2 bg-slate-50 text-emerald-700 hover:bg-emerald-50 border border-slate-200 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
                            >
                                <Table className="w-3.5 h-3.5" /> Matris ve Çözümü İncele
                            </button>
                        </div>
                    ))}
                </div>
            </div>
        );
    };

    // RENDER: Soru Yükle & Etiketle
    const renderUpload = () => (
        <div className="space-y-6 max-w-4xl">
            <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
                <h3 className="text-2xl font-bold text-slate-800 mb-6 flex items-center gap-2">
                    <Upload className="text-emerald-600" /> Soru & Metin Yükleme (OCR/AI)
                </h3>
                
                {!parsedData ? (
                    <div className="space-y-6">
                        <div 
                            onClick={() => fileInputRef.current?.click()}
                            className="border-2 border-dashed border-slate-300 rounded-3xl p-12 flex flex-col items-center justify-center text-center cursor-pointer hover:bg-slate-50 transition-colors"
                        >
                            <input 
                                type="file" 
                                ref={fileInputRef} 
                                onChange={handleFileChange} 
                                className="hidden" 
                                accept=".pdf,.doc,.docx,.txt"
                            />
                            <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mb-4">
                                <FileText className="w-8 h-8" />
                            </div>
                            <h4 className="text-lg font-bold text-slate-700 mb-1">
                                {file ? file.name : "Belge Yükleyin (PDF, DOCX)"}
                            </h4>
                            <p className="text-slate-500 text-sm">
                                Akıllı Şablon sistemi, metni ve şıkları otomatik ayırır, çeldirici türlerini etiketler.
                            </p>
                        </div>

                        {file && (
                            <button 
                                onClick={handleUpload} 
                                disabled={isUploading}
                                className="w-full bg-emerald-600 text-white py-4 rounded-xl font-bold hover:bg-emerald-700 transition-colors shadow-md disabled:opacity-50 flex justify-center items-center gap-2"
                            >
                                {isUploading ? 'Yapay Zeka Analiz Ediyor...' : 'Ayrıştır ve Etiketle'}
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="space-y-6">
                        <div className="bg-emerald-50 text-emerald-700 p-4 rounded-xl font-medium flex items-center gap-2">
                            <CheckCircle2 className="w-5 h-5" /> Başarıyla ayrıştırıldı. Lütfen çeldiricileri kontrol edip onaylayın.
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-bold text-slate-600 mb-1">Soru Metni / Paragraf</label>
                                <textarea 
                                    defaultValue={parsedData.questionText}
                                    className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-emerald-500 h-32"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-slate-600 mb-1">Soru Kökü</label>
                                <input 
                                    type="text" 
                                    defaultValue={parsedData.questionStem}
                                    className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-emerald-500"
                                />
                            </div>

                            <div className="space-y-3">
                                <label className="block text-sm font-bold text-slate-600">Seçenekler ve Çeldirici Etiketleri</label>
                                {parsedData.options.map((opt: any, i: number) => (
                                    <div key={i} className="flex gap-4 items-center bg-slate-50 p-3 rounded-xl border border-slate-200">
                                        <div className="w-10 h-10 bg-white border border-slate-200 rounded-lg flex items-center justify-center font-bold text-slate-700">
                                            {opt.letter}
                                        </div>
                                        <input 
                                            type="text" 
                                            defaultValue={opt.text}
                                            className="flex-1 bg-transparent outline-none font-medium text-slate-700"
                                        />
                                        <select 
                                            defaultValue={opt.type}
                                            className="p-2 bg-white border border-slate-200 rounded-lg text-sm font-bold text-emerald-700 outline-none"
                                        >
                                            <option value="Doğru Cevap">Doğru Cevap</option>
                                            <option value="Kapsam Aşımı">Kapsam Aşımı</option>
                                            <option value="Ters Mantık">Ters Mantık</option>
                                            <option value="Alakasız">Alakasız</option>
                                            <option value="Çelişkili">Çelişkili</option>
                                        </select>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="flex gap-4 pt-6 border-t border-slate-100">
                            <button onClick={() => setParsedData(null)} className="flex-1 px-6 py-3 bg-slate-100 text-slate-700 rounded-xl font-bold hover:bg-slate-200 transition-colors">
                                İptal Et
                            </button>
                            <button className="flex-1 px-6 py-3 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 transition-colors shadow-md flex items-center justify-center gap-2">
                                <CheckCircle2 className="w-5 h-5" /> Öğrencilere Ata (LGS Antrenörü)
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );

    return (
        <div className="space-y-6 h-full p-2">
            {/* Top Navigation Tabs */}
            <div className="flex flex-wrap gap-3 mb-6">
                <button 
                    onClick={() => setActiveTab('library')}
                    className={`px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-colors text-sm ${
                        activeTab === 'library' ? 'bg-emerald-600 text-white shadow-md' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                    }`}
                >
                    <BookOpen className="w-4 h-4" /> Makale Kütüphanesi ({ALL_MAKALE_ARTICLES.length})
                </button>

                <button 
                    onClick={() => setActiveTab('edebiyat')}
                    className={`px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-colors text-sm ${
                        activeTab === 'edebiyat' ? 'bg-emerald-600 text-white shadow-md' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                    }`}
                >
                    <Feather className="w-4 h-4" /> Edebiyat Köşesi ({TOTAL_EDEBIYAT_WORKS_COUNT})
                </button>

                <button 
                    onClick={() => setActiveTab('reports')}
                    className={`px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-colors text-sm ${
                        activeTab === 'reports' ? 'bg-emerald-600 text-white shadow-md' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                    }`}
                >
                    <FileText className="w-4 h-4" /> Öğrenci Çözüm Raporları ({activeSubmissions.length})
                </button>

                <button 
                    onClick={() => setActiveTab('analytics')}
                    className={`px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-colors text-sm ${
                        activeTab === 'analytics' ? 'bg-emerald-600 text-white shadow-md' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                    }`}
                >
                    <Activity className="w-4 h-4" /> Çeldirici Analizi & İstatistik
                </button>

                <button 
                    onClick={() => setActiveTab('sozel_mantik')}
                    className={`px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-colors text-sm ${
                        activeTab === 'sozel_mantik' ? 'bg-emerald-600 text-white shadow-md' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                    }`}
                >
                    <Brain className="w-4 h-4" /> Sözel Mantık Havuzu ({ALL_SOZEL_MANTIK_QUESTIONS.length})
                </button>

                <button 
                    onClick={() => setActiveTab('upload')}
                    className={`px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-colors text-sm ${
                        activeTab === 'upload' ? 'bg-emerald-600 text-white shadow-md' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                    }`}
                >
                    <Upload className="w-4 h-4" /> Soru Yükle & Etiketle
                </button>

                <button 
                    onClick={() => setActiveTab('assignments')}
                    className={`px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-colors text-sm ${
                        activeTab === 'assignments' ? 'bg-emerald-600 text-white shadow-md' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                    }`}
                >
                    <Send className="w-4 h-4" /> Ödev & Çalışma Ata
                </button>

                <button 
                    onClick={() => setActiveTab('archive')}
                    className={`px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-colors text-sm ${
                        activeTab === 'archive' ? 'bg-emerald-600 text-white shadow-md' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                    }`}
                >
                    <Archive className="w-4 h-4" /> Bireysel Arşivim
                </button>
            </div>
            
            {activeTab === 'library' 
                ? renderLibrary() 
                : activeTab === 'edebiyat'
                ? (
                    <Suspense fallback={<div className="p-10 text-center text-sm font-bold text-slate-400">Edebiyat Köşesi yükleniyor...</div>}>
                        <AdminEdebiyatPanel state={state} actions={actions} />
                    </Suspense>
                )
                : activeTab === 'reports'
                ? renderReports()
                : activeTab === 'analytics'
                ? renderAnalytics()
                : activeTab === 'sozel_mantik'
                ? renderSozelMantikAdmin()
                : activeTab === 'assignments'
                ? (
                    <MakaleAssignmentsAndArchiveTab
                        mode="assignments"
                        state={state}
                        actions={actions}
                        activeSubmissions={activeSubmissions}
                        availableClasses={availableClasses}
                        classesData={rawClasses}
                    />
                )
                : activeTab === 'archive'
                ? (
                    <MakaleAssignmentsAndArchiveTab
                        mode="archive"
                        state={state}
                        actions={actions}
                        activeSubmissions={activeSubmissions}
                        availableClasses={availableClasses}
                        classesData={rawClasses}
                    />
                )
                : renderUpload()}
        </div>
    );
}
