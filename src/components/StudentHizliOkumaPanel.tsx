import React, { useState, useEffect, useMemo } from 'react';
import { BookOpen, Target, BrainCircuit, BarChart3, Zap, RotateCcw, List, Search, Eye, Maximize, Layers, Grid3X3, TrendingUp, Calendar, ChevronRight } from 'lucide-react';
import { InitialAssessment } from './hizliokuma/InitialAssessment';
import { SpeedReadingTest } from './hizliokuma/SpeedReadingTest';
import { BlockReading } from './hizliokuma/BlockReading';
import { Grouping } from './hizliokuma/Grouping';
import { Tachistoscope } from './hizliokuma/Tachistoscope';
import { EyeExercises } from './hizliokuma/EyeExercises';
import { SmartCourse } from './hizliokuma/SmartCourse';
import { AICoach } from './hizliokuma/AICoach';
import { ParentReport } from './hizliokuma/ParentReport';
import { VisionExercises } from './hizliokuma/VisionExercises';
import { AttentionExercises } from './hizliokuma/AttentionExercises';
import { ShadowReading } from './hizliokuma/ShadowReading';
import { BionicReaderView } from './advanced/BionicReaderView';
import { AntiRegressionView } from './advanced/AntiRegressionView';
import { SchulteView } from './advanced/SchulteView';
import { PdfReaderView } from './advanced/PdfReaderView';
import { WorkingMemoryGrid } from './advanced/WorkingMemoryGrid';
import { FatigueDetector } from './hizliokuma/FatigueDetector';
import { getStudentHizliOkumaRecord, syncHizliOkumaFromFirestore, StudentHizliOkumaRecord } from '../data/hizliOkumaService';
import { resolveActiveStudentIdentity } from './hizliokuma/speedReadingTestHelper';
import { resolveAlimGradeFromClass } from '../utils/alimModuleSettingsService';
import {
    HizliOkumaTeacherAssignment,
    subscribeHizliOkumaAssignments,
} from '../services/alimModuleAssignmentsService';
import { isSameStudent } from '../lib/utils';

const normCls = (c?: string) => String(c || '').replace(/[\s\-_/]/g, '').toLowerCase();

export const StudentHizliOkumaPanel = ({ state, actions }: any) => {
    const { activeSchoolId, classes, alimModuleSettings } = state;
    const { studentName, studentClass } = resolveActiveStudentIdentity(state);
    const hoCfg = alimModuleSettings?.hizliOkuma;
    const courseDurationDays = Number(hoCfg?.courseDurationDays) > 0 ? Number(hoCfg.courseDurationDays) : 21;
    const dailyExerciseCount = Number(hoCfg?.dailyExerciseCount) > 0 ? Number(hoCfg.dailyExerciseCount) : 2;
    const gradeKey = resolveAlimGradeFromClass(studentClass);
    const gradeTarget = gradeKey ? hoCfg?.gradeTargets?.[gradeKey] : undefined;
    const [activeTab, setActiveTab] = useState('dashboard');
    
    const enrichedActions = {
        ...actions,
        setActiveTab
    };

    const [studentRecord, setStudentRecord] = useState<StudentHizliOkumaRecord>(() =>
        getStudentHizliOkumaRecord(activeSchoolId, studentName, studentClass, classes)
    );
    const [showInitialAssessment, setShowInitialAssessment] = useState(false);
    const [allTeacherStudies, setAllTeacherStudies] = useState<HizliOkumaTeacherAssignment[]>([]);

    useEffect(() => {
        const refresh = () => {
            setStudentRecord(getStudentHizliOkumaRecord(activeSchoolId, studentName, studentClass, classes));
        };
        refresh();
        syncHizliOkumaFromFirestore(activeSchoolId, classes).then(() => refresh());
        window.addEventListener('hizli_okuma_updated', refresh);
        return () => window.removeEventListener('hizli_okuma_updated', refresh);
    }, [activeSchoolId, studentName, studentClass, classes]);

    useEffect(() => {
        return subscribeHizliOkumaAssignments(activeSchoolId || 'default', setAllTeacherStudies);
    }, [activeSchoolId]);

    const myAssignedStudies = useMemo(() => {
        const myClassNorm = normCls(studentClass);
        return allTeacherStudies.filter((asgn) => {
            if (asgn.targetType === 'student' && asgn.targetStudent) {
                return isSameStudent(asgn.targetStudent, studentName);
            }
            const targets =
                asgn.targetClasses && asgn.targetClasses.length > 0
                    ? asgn.targetClasses
                    : asgn.targetClass
                    ? [asgn.targetClass]
                    : [];
            if (targets.length === 0) return true;
            return targets.some((cls) => normCls(cls) === myClassNorm);
        });
    }, [allTeacherStudies, studentClass, studentName]);

    if (showInitialAssessment) {
        return (
            <InitialAssessment
                state={state}
                actions={enrichedActions}
                onComplete={() => {
                    setShowInitialAssessment(false);
                    setStudentRecord(getStudentHizliOkumaRecord(activeSchoolId, studentName, studentClass, classes));
                    setActiveTab('dashboard');
                }}
            />
        );
    }

    const renderTab = () => {
        switch(activeTab) {
            case 'speed_test': return <SpeedReadingTest state={state} actions={enrichedActions} />;
            case 'block': return <BlockReading state={state} actions={enrichedActions} />;
            case 'grouping': return <Grouping state={state} actions={enrichedActions} />;
            case 'tachistoscope': return <Tachistoscope state={state} actions={enrichedActions} />;
            case 'eye_exercises': return <EyeExercises state={state} actions={enrichedActions} />;
            case 'smart_course': return <SmartCourse state={state} actions={enrichedActions} level={studentRecord.level} />;
            case 'ai_coach': return <AICoach state={state} actions={enrichedActions} />;
            case 'parent_report': return <ParentReport state={state} actions={enrichedActions} />;
            case 'vision_exercises': return <VisionExercises state={state} actions={enrichedActions} />;
            case 'attention_exercises': return <AttentionExercises state={state} actions={enrichedActions} />;
            case 'shadow_reading': return <ShadowReading state={state} actions={enrichedActions} />;
            case 'bionic': return <BionicReaderView />;
            case 'antiregression': return <AntiRegressionView />;
            case 'schulte': return <SchulteView />;
            case 'pdf_reader': return <PdfReaderView />;
            case 'working_memory': return <WorkingMemoryGrid />;
            default:
                return (
                    <div className="space-y-10">
                        {/* Öğrenci Kişisel Hızlı Okuma Özet Kartları */}
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                            <div className="bg-white p-5 rounded-3xl border border-emerald-100 shadow-sm">
                                <div className="text-[11px] font-black text-emerald-500 uppercase tracking-widest">Güncel Okuma Hızı</div>
                                <div className="text-3xl font-black text-gray-900 mt-1">
                                    {studentRecord.currentWpm} <span className="text-sm font-bold text-gray-400">Kelime/Dk</span>
                                </div>
                                <div className="mt-2 text-xs font-bold text-emerald-600 bg-emerald-50 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg">
                                    <TrendingUp size={12} /> Başlangıç: {studentRecord.initialWpm} Kelime/Dk (+%{studentRecord.growthRate})
                                </div>
                            </div>
                            <div className="bg-white p-5 rounded-3xl border border-emerald-100 shadow-sm">
                                <div className="text-[11px] font-black text-emerald-500 uppercase tracking-widest">Anlama Ortalaması</div>
                                <div className="text-3xl font-black text-gray-900 mt-1">%{studentRecord.avgComp}</div>
                                <div className="mt-2 text-xs font-bold text-emerald-700 bg-emerald-50 inline-block px-2.5 py-0.5 rounded-lg">
                                    Son Test: %{studentRecord.currentComp} • Seviye: {studentRecord.level}
                                </div>
                            </div>
                            <div className="bg-white p-5 rounded-3xl border border-orange-100 shadow-sm">
                                <div className="text-[11px] font-black text-orange-500 uppercase tracking-widest">{courseDurationDays} Günlük Akıllı Kurs</div>
                                <div className="text-3xl font-black text-gray-900 mt-1">{Math.min(studentRecord.courseDay, courseDurationDays)} / {courseDurationDays} <span className="text-sm font-bold text-gray-400">Gün</span></div>
                                <div className="w-full bg-gray-100 h-2 rounded-full mt-2.5 overflow-hidden">
                                    <div className="bg-orange-500 h-full rounded-full" style={{ width: `${Math.min(100, Math.round((studentRecord.courseDay / courseDurationDays) * 100))}%` }}></div>
                                </div>
                                <div className="mt-1.5 text-[11px] font-semibold text-orange-600">Günlük hedef: {dailyExerciseCount} egzersiz</div>
                            </div>
                            <div className="bg-white p-5 rounded-3xl border border-teal-100 shadow-sm">
                                <div className="text-[11px] font-black text-teal-500 uppercase tracking-widest">Tamamlanan Çalışma</div>
                                <div className="text-3xl font-black text-gray-900 mt-1">{studentRecord.exerciseCounts.total} <span className="text-sm font-bold text-gray-400">Egzersiz</span></div>
                                <div className="mt-2 text-xs font-bold text-teal-700 bg-teal-50 inline-block px-2.5 py-0.5 rounded-lg">
                                    {studentRecord.exerciseCounts.speedTests} Hız Testi • Hedef: {gradeTarget?.targetWpm || studentRecord.targetWpm} Kelime/Dk
                                    {gradeTarget?.targetCompPct ? ` / %${gradeTarget.targetCompPct}` : ''}
                                </div>
                            </div>
                        </div>

                        {/* Öğretmenin Atadığı Hızlı Okuma Çalışmaları */}
                        {myAssignedStudies.length > 0 && (
                            <div className="bg-emerald-50/60 border border-emerald-200 rounded-3xl p-5 space-y-4">
                                <div className="flex items-center justify-between gap-2">
                                    <h3 className="text-base font-extrabold text-emerald-900 flex items-center gap-2">
                                        <Target className="w-5 h-5 text-emerald-600" />
                                        Öğretmenimin Atadığı Hızlı Okuma Çalışmaları ({myAssignedStudies.length})
                                    </h3>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {myAssignedStudies.map((asgn) => (
                                        <div
                                            key={asgn.id}
                                            className="bg-white rounded-2xl border border-emerald-100 shadow-xs p-4 flex flex-col justify-between gap-3"
                                        >
                                            <div className="space-y-1.5">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                                                        {asgn.exerciseLabel}
                                                    </span>
                                                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold tabular-nums">
                                                        Hedef: {asgn.targetWpm} K/Dk · %{asgn.targetCompPct}
                                                    </span>
                                                    {asgn.dueDate && (
                                                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 tabular-nums">
                                                            <Calendar className="w-3 h-3" />
                                                            {new Date(asgn.dueDate).toLocaleDateString('tr-TR')}
                                                        </span>
                                                    )}
                                                </div>
                                                <h4 className="font-bold text-slate-900 text-sm">
                                                    {asgn.title}
                                                </h4>
                                                {asgn.textTitle && (
                                                    <p className="text-xs text-slate-500">
                                                        Önerilen Metin: <span className="font-semibold text-slate-700">{asgn.textTitle}</span>
                                                    </p>
                                                )}
                                                {asgn.instructions && (
                                                    <p className="text-xs text-slate-600 bg-slate-50 rounded-xl px-2.5 py-1.5">
                                                        {asgn.instructions}
                                                    </p>
                                                )}
                                                {asgn.customText && (
                                                    <p className="text-[11px] text-slate-500 italic line-clamp-2 border-l-2 border-emerald-300 pl-2">
                                                        {asgn.customText}
                                                    </p>
                                                )}
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setActiveTab(asgn.exerciseType)}
                                                className="w-full py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                                            >
                                                Çalışmaya Başla <ChevronRight className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div>
                            <h3 className="text-xl font-bold text-slate-800 mb-4 px-2 flex items-center gap-2"><Zap className="text-amber-500" /> Temel Egzersizler</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                <MenuCard title="Hızlı Okuma Testi" desc="Dakikadaki kelime sayını ve anlama oranını ölç." icon={<Zap />} onClick={() => setActiveTab('speed_test')} color="blue" />
                                <MenuCard title="Blok Okuma" desc="2-4 kelimelik gruplarla okuma çalışması." icon={<BookOpen />} onClick={() => setActiveTab('block')} color="indigo" />
                                <MenuCard title="Gölgeleme Çalışması" desc="Gölgeli metin üzerinde okuma pratikleri." icon={<Layers />} onClick={() => setActiveTab('shadow_reading')} color="indigo" />
                                <MenuCard title="Takistoskop" desc="Kelime tanıma hızını artır." icon={<Search />} onClick={() => setActiveTab('tachistoscope')} color="pink" />
                                <MenuCard title="Göz Egzersizleri" desc="13 Nokta, Zigzag, Kolonlar." icon={<Eye />} onClick={() => setActiveTab('eye_exercises')} color="emerald" />
                                <MenuCard title="Görme Alanı" desc="Karel, Kum Saati, Açılan Nesneler." icon={<Maximize />} onClick={() => setActiveTab('vision_exercises')} color="purple" />
                                <MenuCard title="Dikkat ve Odak" desc="Metin/Kelime Arama, Tek/Çift." icon={<Search />} onClick={() => setActiveTab('attention_exercises')} color="pink" />
                            </div>
                        </div>

                        <div>
                            <h3 className="text-xl font-bold text-slate-800 mb-4 px-2 flex items-center gap-2"><BrainCircuit className="text-teal-500" /> Gelişmiş Algı Araçları</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                <MenuCard title="Odak Vurgulu (Biyonik) Okuma" desc="Kelime başlangıç vurgusu ve odak noktaları ile hızlı algı." icon={<Zap />} onClick={() => setActiveTab('bionic')} color="purple" />
                                <MenuCard title="Schulte Tabloları" desc="Çevresel görüşü ve odağı maksimize et." icon={<Grid3X3 />} onClick={() => setActiveTab('schulte')} color="indigo" />
                                <MenuCard title="Hafıza Matrisi" desc="Kısa süreli çalışma belleğini geliştir." icon={<BrainCircuit />} onClick={() => setActiveTab('working_memory')} color="cyan" />
                            </div>
                        </div>

                        <div>
                            <h3 className="text-xl font-bold text-slate-800 mb-4 px-2 flex items-center gap-2"><BookOpen className="text-emerald-500" /> İçerik Yükleyici & Pratik</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                <MenuCard title="PDF Yükle ve Çalış" desc="Kendi PDF dosyalarınla pratik yap." icon={<Layers />} onClick={() => setActiveTab('pdf_reader')} color="emerald" />
                                <MenuCard title="Geri Dönüşsüz Okuyucu" desc="Okunan kelimeleri gizleyerek geriye dönüşleri engelle." icon={<List />} onClick={() => setActiveTab('antiregression')} color="rose" />
                            </div>
                        </div>
                        
                        <div>
                            <h3 className="text-xl font-bold text-slate-800 mb-4 px-2 flex items-center gap-2"><Target className="text-rose-500" /> İlerleme ve Kurs</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                <MenuCard title="21 Günlük Kurs" desc="Seviyene özel otomatik çalışma programı." icon={<Target />} onClick={() => setActiveTab('smart_course')} color="orange" />
                                <MenuCard title="Yapay Zeka Koçu" desc="Sana özel analiz ve öneriler." icon={<BrainCircuit />} onClick={() => setActiveTab('ai_coach')} color="cyan" />
                                <MenuCard title="Gelişim ve Veli Raporu" desc="İlerlemeni gör, ailene rapor sun." icon={<BarChart3 />} onClick={() => setActiveTab('parent_report')} color="rose" />
                            </div>
                        </div>
                    </div>
                );
        }
    };

    return (
        <div className="p-6 md:p-8 animate-in fade-in space-y-6">
            <FatigueDetector />
            <div className="flex flex-wrap justify-between items-center bg-white p-4 rounded-2xl shadow-sm border border-gray-100 gap-3">
                <div className="flex items-center gap-3">
                    <Zap className="text-emerald-500" size={28} />
                    <div>
                        <h2 className="text-2xl font-black text-gray-800">Hızlı Okuma Merkezi</h2>
                        <p className="text-xs font-bold text-gray-500">
                            {studentRecord.studentName} ({studentRecord.className}) • Seviye: <span className="text-emerald-600">{studentRecord.level}</span>
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    {activeTab === 'dashboard' && (
                        <button
                            onClick={() => setShowInitialAssessment(true)}
                            className="px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold rounded-xl transition-colors text-xs cursor-pointer"
                        >
                            Seviye Tespit Testini Yenile
                        </button>
                    )}
                    {activeTab !== 'dashboard' && (
                        <button onClick={() => setActiveTab('dashboard')} className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl transition-colors text-sm flex items-center gap-2 cursor-pointer">
                            <RotateCcw size={16} /> Geri Dön
                        </button>
                    )}
                </div>
            </div>
            {renderTab()}
        </div>
    );
};

const MenuCard = ({ title, desc, icon, onClick, color }: any) => {
    const colors: any = {
        blue: 'bg-emerald-50 text-emerald-600 border-emerald-100 hover:bg-emerald-100 hover:border-emerald-200',
        indigo: 'bg-emerald-50 text-emerald-600 border-emerald-100 hover:bg-emerald-100 hover:border-emerald-200',
        purple: 'bg-teal-50 text-teal-600 border-teal-100 hover:bg-teal-100 hover:border-teal-200',
        pink: 'bg-pink-50 text-pink-600 border-pink-100 hover:bg-pink-100 hover:border-pink-200',
        emerald: 'bg-emerald-50 text-emerald-600 border-emerald-100 hover:bg-emerald-100 hover:border-emerald-200',
        orange: 'bg-orange-50 text-orange-600 border-orange-100 hover:bg-orange-100 hover:border-orange-200',
        cyan: 'bg-cyan-50 text-cyan-600 border-cyan-100 hover:bg-cyan-100 hover:border-cyan-200',
        rose: 'bg-rose-50 text-rose-600 border-rose-100 hover:bg-rose-100 hover:border-rose-200',
    };

    return (
        <button onClick={onClick} className={`p-6 rounded-3xl border transition-all shadow-sm text-left group flex flex-col justify-between min-h-[160px] cursor-pointer ${colors[color]}`}>
            <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center shadow-sm mb-4 group-hover:scale-110 transition-transform">
                {icon}
            </div>
            <div>
                <h3 className="font-black text-lg mb-1">{title}</h3>
                <p className="text-sm opacity-80 font-medium leading-tight">{desc}</p>
            </div>
        </button>
    );
};
