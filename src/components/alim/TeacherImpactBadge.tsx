import React, { useState, useEffect } from 'react';
import {
    TrendingUp,
    Minus,
    AlertTriangle,
    Clock,
    StickyNote,
    Check,
    Bookmark,
    X,
} from 'lucide-react';
import {
    StudyImpactMetrics,
    getImpactBadgeMeta,
} from '../../utils/teacherImpactArchiveEngine';

interface TeacherImpactBadgeProps {
    metrics: StudyImpactMetrics;
    personalNote?: string;
    onSaveNote?: (note: string) => Promise<unknown> | void;
    isPinned?: boolean;
    onTogglePin?: () => Promise<unknown> | void;
    accent?: 'orange' | 'emerald';
    struggleLabel?: string;
    compact?: boolean;
}

export const TeacherImpactBadge: React.FC<TeacherImpactBadgeProps> = ({
    metrics,
    personalNote = '',
    onSaveNote,
    isPinned,
    onTogglePin,
    accent = 'emerald',
    struggleLabel = 'Zorlanılan',
    compact = false,
}) => {
    const meta = getImpactBadgeMeta(metrics.impactLevel);
    const [editingNote, setEditingNote] = useState(false);
    const [draftNote, setDraftNote] = useState(personalNote);
    const [saving, setSaving] = useState(false);
    const [justSaved, setJustSaved] = useState(false);

    useEffect(() => {
        if (!editingNote) {
            setDraftNote(personalNote);
        }
    }, [personalNote, editingNote]);

    const handleSave = async () => {
        if (!onSaveNote) return;
        setSaving(true);
        try {
            await onSaveNote(draftNote);
            setEditingNote(false);
            setJustSaved(true);
            setTimeout(() => setJustSaved(false), 2000);
        } finally {
            setSaving(false);
        }
    };

    const StatusIcon =
        metrics.impactLevel === 'high'
            ? TrendingUp
            : metrics.impactLevel === 'medium'
            ? Minus
            : metrics.impactLevel === 'needs_improvement'
            ? AlertTriangle
            : Clock;

    const accentBtnClass =
        accent === 'orange'
            ? 'bg-orange-500 hover:bg-orange-600 text-white'
            : 'bg-emerald-600 hover:bg-emerald-700 text-white';

    const accentFocusClass =
        accent === 'orange'
            ? 'focus:border-orange-500 focus:ring-orange-500/15'
            : 'focus:border-emerald-500 focus:ring-emerald-500/15';

    const pinActiveClass =
        accent === 'orange'
            ? 'bg-orange-50 text-orange-700 border-orange-200'
            : 'bg-emerald-50 text-emerald-700 border-emerald-200';

    return (
        <div
            className={`rounded-xl border border-slate-200/90 bg-slate-50/75 ${
                compact ? 'p-2.5 space-y-2' : 'p-3 space-y-2.5'
            }`}
        >
            {/* Top row: Etki Derecesi rozeti + Puan + Pin */}
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                    <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${meta.badgeClass}`}
                    >
                        <StatusIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>{meta.label}</span>
                        {metrics.impactScore !== null && (
                            <span className="tabular-nums opacity-90">
                                · {metrics.impactScore}/100
                            </span>
                        )}
                    </span>
                </div>

                <div className="flex items-center gap-1.5">
                    {onTogglePin && (
                        <button
                            type="button"
                            onClick={onTogglePin}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                                isPinned
                                    ? pinActiveClass
                                    : 'bg-white text-slate-500 border-slate-200 hover:text-slate-800'
                            }`}
                            title={isPinned ? 'Arşivimde Sabitli' : 'Bireysel Arşivime Sabitle'}
                        >
                            <Bookmark
                                className={`w-3 h-3 ${isPinned ? 'fill-current' : ''}`}
                            />
                            <span>{isPinned ? 'Arşivde' : 'Sabitle'}</span>
                        </button>
                    )}
                </div>
            </div>

            {/* 3 Impact Metrics */}
            <div className="grid grid-cols-3 gap-1.5 text-center">
                <div className="bg-white rounded-lg border border-slate-200/80 px-2 py-1.5">
                    <div className="text-[10px] font-semibold text-slate-500 truncate">
                        Katılım
                    </div>
                    <div className="text-xs font-extrabold text-slate-900 tabular-nums mt-0.5">
                        %{metrics.participationRate}
                    </div>
                    <div className="text-[10px] text-slate-400 tabular-nums">
                        {metrics.completedStudentCount}/{metrics.expectedStudentCount || metrics.completedStudentCount}
                    </div>
                </div>
                <div className="bg-white rounded-lg border border-slate-200/80 px-2 py-1.5">
                    <div className="text-[10px] font-semibold text-slate-500 truncate">
                        Ort. Başarı
                    </div>
                    <div className="text-xs font-extrabold text-slate-900 tabular-nums mt-0.5">
                        {metrics.avgSuccessRate !== null ? `%${metrics.avgSuccessRate}` : '—'}
                    </div>
                    <div className="text-[10px] text-slate-400">
                        {metrics.completedStudentCount > 0 ? 'Sonuç' : 'Bekliyor'}
                    </div>
                </div>
                <div className="bg-white rounded-lg border border-slate-200/80 px-2 py-1.5">
                    <div className="text-[10px] font-semibold text-slate-500 truncate">
                        {struggleLabel}
                    </div>
                    <div
                        className={`text-xs font-extrabold tabular-nums mt-0.5 ${
                            metrics.struggledItemCount > 0 ? 'text-rose-600' : 'text-slate-900'
                        }`}
                    >
                        {metrics.struggledItemCount}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">
                        {metrics.totalItemCount > 0 ? `/ ${metrics.totalItemCount}` : 'Kazanım'}
                    </div>
                </div>
            </div>

            {/* Personal Teacher Efficiency Note */}
            {onSaveNote && (
                <div className="pt-1 border-t border-slate-200/70">
                    {editingNote ? (
                        <div className="space-y-1.5">
                            <textarea
                                value={draftNote}
                                onChange={(e) => setDraftNote(e.target.value)}
                                rows={2}
                                maxLength={240}
                                placeholder="Kısa verimlilik notu (ör. 3. soruda kavram yanılgısı yüksek, seneye örnek ekle)..."
                                className={`w-full text-xs bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 outline-none focus:ring-2 transition-all resize-none ${accentFocusClass}`}
                            />
                            <div className="flex items-center justify-end gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setDraftNote(personalNote);
                                        setEditingNote(false);
                                    }}
                                    className="px-2 py-1 text-[11px] font-semibold text-slate-500 hover:text-slate-700 rounded-md cursor-pointer inline-flex items-center gap-1"
                                >
                                    <X className="w-3 h-3" /> İptal
                                </button>
                                <button
                                    type="button"
                                    disabled={saving}
                                    onClick={handleSave}
                                    className={`px-2.5 py-1 text-[11px] font-bold rounded-md cursor-pointer inline-flex items-center gap-1 disabled:opacity-50 ${accentBtnClass}`}
                                >
                                    <Check className="w-3 h-3" />
                                    {saving ? 'Kaydediliyor...' : 'Notu Kaydet'}
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-1.5 min-w-0">
                                <StickyNote className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                                {personalNote ? (
                                    <p className="text-[11px] text-slate-700 leading-snug break-words">
                                        {personalNote}
                                    </p>
                                ) : (
                                    <span className="text-[11px] text-slate-400">
                                        Kişisel verimlilik notu eklenmedi
                                    </span>
                                )}
                            </div>
                            <button
                                type="button"
                                onClick={() => setEditingNote(true)}
                                className="text-[11px] font-bold text-slate-600 hover:text-slate-900 shrink-0 cursor-pointer underline-offset-2 hover:underline"
                            >
                                {justSaved
                                    ? 'Kaydedildi'
                                    : personalNote
                                    ? 'Düzenle'
                                    : 'Not Ekle'}
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};
