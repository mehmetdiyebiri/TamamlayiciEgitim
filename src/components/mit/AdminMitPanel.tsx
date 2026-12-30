import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { GraduationCap, Users, FileText, Upload, Plus, BarChart3, TrendingUp, Filter, AlertTriangle, BookOpen, Brain, Zap, Archive } from 'lucide-react';
import { DiagnosticTestManager } from './admin/DiagnosticTestManager';
import { AnalyticsDashboard } from "./admin/AnalyticsDashboard";
import { MitPersonalArchiveTab } from './admin/MitPersonalArchiveTab';


export const AdminMitPanel = ({ state, actions }: { state?: any; actions?: any }) => {
    const [activeTab, setActiveTab] = useState<'tests' | 'analytics' | 'archive'>('tests');

    const tabs = [
        { id: 'tests', name: 'Öğretmen Sınavları & Seviye Tespit', icon: FileText },
        { id: 'analytics', name: 'Öğrenci Analizleri & Raporlar', icon: BarChart3 },
        { id: 'archive', name: 'Bireysel Arşivim & Atamalar', icon: Archive },
    ];

    return (
        <div className="h-full flex flex-col space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
                <div>
                    <h1 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                        <GraduationCap className="text-emerald-600" size={32} />
                        M.İ.T Yönetim Paneli
                    </h1>
                    <p className="text-slate-500 font-medium mt-1">Öğrenci gelişimini takip et, seviye tespit sınavları hazırla ve sınıflara gönder.</p>
                </div>
            </div>

            <div className="flex overflow-x-auto hide-scrollbar gap-2 pb-2">
                {tabs.map(tab => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id as any)}
                            className={`flex items-center gap-2 px-5 py-3 rounded-xl font-bold transition-all whitespace-nowrap cursor-pointer ${isActive ? 'bg-emerald-600 text-white shadow-md shadow-emerald-200' : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'}`}
                        >
                            <Icon size={18} />
                            {tab.name}
                        </button>
                    );
                })}
            </div>

            <div className="flex-1 overflow-hidden relative">
                <AnimatePresence mode="wait">
                    {activeTab === 'tests' && <DiagnosticTestManager key="tests" state={state} actions={actions} />}
                    {activeTab === 'analytics' && <AnalyticsDashboard key="analytics" state={state} actions={actions} />}
                    {activeTab === 'archive' && <MitPersonalArchiveTab key="archive" state={state} actions={actions} />}
                </AnimatePresence>
            </div>
        </div>
    );
};
