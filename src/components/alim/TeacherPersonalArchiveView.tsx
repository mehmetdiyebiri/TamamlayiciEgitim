import React, { useMemo, useState } from 'react';
import {
    Archive,
    Bookmark,
    Calendar,
    Copy,
    Search,
    Send,
    X,
    CheckCircle2,
    Filter,
} from 'lucide-react';
import {
    ImpactLevel,
    TeacherArchiveItem,
    filterTeacherArchiveItems,
} from '../../utils/teacherImpactArchiveEngine';
import { TeacherImpactBadge } from './TeacherImpactBadge';
import { ModalBackdrop } from '../ui/Modals';
import { formatClassLabel } from '../../lib/utils';

export interface CloneDispatchOptions {
    title: string;
    classes: string[];
    dueDate: string;
}

interface TeacherPersonalArchiveViewProps {
    teacherName: string;
    items: TeacherArchiveItem[];
    availableClasses: string[];
    accent?: 'orange' | 'emerald';
    moduleDisplayName: string;
    onCloneToClasses: (
        item: TeacherArchiveItem,
        options: CloneDispatchOptions
    ) => Promise<unknown> | void;
    onSaveNote: (item: TeacherArchiveItem, note: string) => Promise<unknown> | void;
    onTogglePin?: (item: TeacherArchiveItem) => Promise<unknown> | void;
    isPinned?: (archiveId: string) => boolean;
    struggleLabel?: string;
}

export const TeacherPersonalArchiveView: React.FC<TeacherPersonalArchiveViewProps> = ({
    teacherName,
    items,
    availableClasses,
    accent = 'emerald',
    moduleDisplayName,
    onCloneToClasses,
    onSaveNote,
    onTogglePin,
    isPinned,
    struggleLabel = 'Zorlanılan',
}) => {
    const [subjectFilter, setSubjectFilter] = useState<string>('Tümü');
    const [gradeFilter, setGradeFilter] = useState<string>('Tümü');
    const [impactFilter, setImpactFilter] = useState<ImpactLevel | 'all'>('all');
    const [yearFilter, setYearFilter] = useState<string>('Tümü');
    const [pinnedOnly, setPinnedOnly] = useState<boolean>(false);
    const [searchQuery, setSearchQuery] = useState<string>('');

    // Clone & Send Modal state
    const [cloningItem, setCloningItem] = useState<TeacherArchiveItem | null>(null);
    const [cloneTitle, setCloneTitle] = useState<string>('');
    const [cloneClasses, setCloneClasses] = useState<string[]>([]);
    const [cloneDueDate, setCloneDueDate] = useState<string>('');
    const [isDispatching, setIsDispatching] = useState<boolean>(false);
    const [cloneError, setCloneError] = useState<string>('');

    const enrichedItems = useMemo(() => {
        return items.map((it) => ({
            ...it,
            pinned: isPinned ? isPinned(it.id) : Boolean(it.pinned),
        }));
    }, [items, isPinned]);

    const subjectOptions = useMemo(() => {
        const set = new Set<string>();
        enrichedItems.forEach((it) => {
            if (it.subject) set.add(it.subject);
        });
        return ['Tümü', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'tr'))];
    }, [enrichedItems]);

    const yearOptions = useMemo(() => {
        const set = new Set<string>();
        enrichedItems.forEach((it) => {
            if (it.year) set.add(it.year);
        });
        return ['Tümü', ...Array.from(set).sort((a, b) => b.localeCompare(a, 'tr'))];
    }, [enrichedItems]);

    const filteredItems = useMemo(() => {
        const filtered = filterTeacherArchiveItems(enrichedItems, {
            subject: subjectFilter,
            gradeLevel: gradeFilter,
            impactLevel: impactFilter,
            year: yearFilter,
            searchQuery,
            pinnedOnly,
        });
        return [...filtered].sort((a, b) => {
            if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
            const scoreA = a.impact.impactScore ?? -1;
            const scoreB = b.impact.impactScore ?? -1;
            if (scoreA !== scoreB) return scoreB - scoreA;
            return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
        });
    }, [enrichedItems, subjectFilter, gradeFilter, impactFilter, yearFilter, searchQuery, pinnedOnly]);

    const summary = useMemo(() => {
        const total = enrichedItems.length;
        const highImpact = enrichedItems.filter((it) => it.impact.impactLevel === 'high').length;
        const pinnedCount = enrichedItems.filter((it) => it.pinned).length;
        const scored = enrichedItems.filter((it) => it.impact.avgSuccessRate !== null);
        const avgSuccess =
            scored.length > 0
                ? Math.round(
                      scored.reduce((acc, it) => acc + (it.impact.avgSuccessRate || 0), 0) /
                          scored.length
                  )
                : null;
        return { total, highImpact, pinnedCount, avgSuccess };
    }, [enrichedItems]);

    const openCloneModal = (item: TeacherArchiveItem) => {
        setCloningItem(item);
        setCloneTitle(item.title);
        setCloneClasses([]);
        setCloneDueDate('');
        setCloneError('');
    };

    const toggleCloneClass = (cls: string) => {
        setCloneClasses((prev) =>
            prev.includes(cls) ? prev.filter((c) => c !== cls) : [...prev, cls]
        );
    };

    const handleConfirmClone = async () => {
        if (!cloningItem) return;
        if (!cloneTitle.trim()) {
            setCloneError('Lütfen yeni çalışma başlığını girin.');
            return;
        }
        if (cloneClasses.length === 0) {
            setCloneError('Lütfen en az bir hedef sınıf seçin.');
            return;
        }
        setCloneError('');
        setIsDispatching(true);
        try {
            await onCloneToClasses(cloningItem, {
                title: cloneTitle.trim(),
                classes: cloneClasses,
                dueDate: cloneDueDate,
            });
            setCloningItem(null);
        } finally {
            setIsDispatching(false);
        }
    };

    const primaryBtnClass =
        accent === 'orange'
            ? 'bg-orange-500 hover:bg-orange-600 text-white shadow-sm shadow-orange-200/60'
            : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm shadow-emerald-200/60';

    const subtleBadgeClass =
        accent === 'orange'
            ? 'bg-orange-50 text-orange-700 border-orange-200'
            : 'bg-emerald-50 text-emerald-700 border-emerald-200';

    const focusClass =
        accent === 'orange'
            ? 'focus:border-orange-500 focus:ring-orange-500/15'
            : 'focus:border-emerald-500 focus:ring-emerald-500/15';

    const checkboxClass =
        accent === 'orange'
            ? 'text-orange-500 focus:ring-orange-500'
            : 'text-emerald-600 focus:ring-emerald-500';

    return (
        <div className="space-y-6 animate-in fade-in">
            {/* Header & KPI strip */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border text-xs font-bold ${subtleBadgeClass}`}
                            >
                                <Archive className="w-3.5 h-3.5" />
                                Bireysel Öğretmen Arşivi
                            </span>
                            <span className="text-xs font-semibold text-slate-500">
                                {moduleDisplayName}
                            </span>
                        </div>
                        <h3 className="text-lg font-extrabold text-slate-900">
                            {teacherName} — Bireysel Çalışma Arşivim
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Oluşturduğunuz tüm çalışmalar etki derecesi ve kişisel verimlilik notlarınızla birlikte hesabınızda saklanır. Tek tıkla yeni sınıfa kopyalayıp gönderebilirsiniz.
                        </p>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0">
                        <div className="bg-slate-50 border border-slate-200/80 rounded-xl px-3.5 py-2.5 text-center">
                            <div className="text-[10px] font-bold text-slate-500 uppercase">Arşiv</div>
                            <div className="text-lg font-extrabold text-slate-900 tabular-nums">
                                {summary.total}
                            </div>
                        </div>
                        <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-xl px-3.5 py-2.5 text-center">
                            <div className="text-[10px] font-bold text-emerald-700 uppercase">Yüksek Etki</div>
                            <div className="text-lg font-extrabold text-emerald-800 tabular-nums">
                                {summary.highImpact}
                            </div>
                        </div>
                        <div className="bg-slate-50 border border-slate-200/80 rounded-xl px-3.5 py-2.5 text-center">
                            <div className="text-[10px] font-bold text-slate-500 uppercase">Ort. Başarı</div>
                            <div className="text-lg font-extrabold text-slate-900 tabular-nums">
                                {summary.avgSuccess !== null ? `%${summary.avgSuccess}` : '—'}
                            </div>
                        </div>
                        <div className="bg-slate-50 border border-slate-200/80 rounded-xl px-3.5 py-2.5 text-center">
                            <div className="text-[10px] font-bold text-slate-500 uppercase">Sabitlenen</div>
                            <div className="text-lg font-extrabold text-slate-900 tabular-nums">
                                {summary.pinnedCount}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Filter Controls */}
                <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                    <div className="relative lg:col-span-2">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Başlık, sınıf veya verimlilik notu ara..."
                            className={`w-full pl-9 pr-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:ring-2 transition-all ${focusClass}`}
                        />
                    </div>

                    <select
                        value={subjectFilter}
                        onChange={(e) => setSubjectFilter(e.target.value)}
                        aria-label="Ders filtresi"
                        className={`px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-slate-700 outline-none focus:bg-white focus:ring-2 cursor-pointer ${focusClass}`}
                    >
                        {subjectOptions.map((subj) => (
                            <option key={subj} value={subj}>
                                Ders: {subj}
                            </option>
                        ))}
                    </select>

                    <select
                        value={gradeFilter}
                        onChange={(e) => setGradeFilter(e.target.value)}
                        aria-label="Sınıf düzeyi filtresi"
                        className={`px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-slate-700 outline-none focus:bg-white focus:ring-2 cursor-pointer ${focusClass}`}
                    >
                        <option value="Tümü">Sınıf Düzeyi: Tümü</option>
                        <option value="5">5. Sınıf</option>
                        <option value="6">6. Sınıf</option>
                        <option value="7">7. Sınıf</option>
                        <option value="8">8. Sınıf</option>
                    </select>

                    <select
                        value={impactFilter}
                        onChange={(e) => setImpactFilter(e.target.value as ImpactLevel | 'all')}
                        aria-label="Etki derecesi filtresi"
                        className={`px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-slate-700 outline-none focus:bg-white focus:ring-2 cursor-pointer ${focusClass}`}
                    >
                        <option value="all">Etki: Tümü</option>
                        <option value="high">Yüksek Etki</option>
                        <option value="medium">Orta Etki</option>
                        <option value="needs_improvement">Geliştirilmeli</option>
                        <option value="pending">Veri Bekleniyor</option>
                    </select>

                    <div className="flex items-center gap-2">
                        <select
                            value={yearFilter}
                            onChange={(e) => setYearFilter(e.target.value)}
                            aria-label="Yıl filtresi"
                            className={`flex-1 px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-slate-700 outline-none focus:bg-white focus:ring-2 cursor-pointer ${focusClass}`}
                        >
                            {yearOptions.map((y) => (
                                <option key={y} value={y}>
                                    Yıl: {y}
                                </option>
                            ))}
                        </select>
                        <button
                            type="button"
                            onClick={() => setPinnedOnly((p) => !p)}
                            title="Sadece sabitlenenleri göster"
                            className={`p-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                                pinnedOnly
                                    ? subtleBadgeClass
                                    : 'bg-slate-50 text-slate-500 border-slate-200 hover:text-slate-800'
                            }`}
                        >
                            <Bookmark className={`w-4 h-4 ${pinnedOnly ? 'fill-current' : ''}`} />
                        </button>
                    </div>
                </div>
            </div>

            {/* Archive Cards */}
            {filteredItems.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
                    <Filter className="w-8 h-8 text-slate-300 mx-auto" />
                    <h4 className="text-sm font-bold text-slate-800">
                        {enrichedItems.length === 0
                            ? 'Bireysel arşivinizde henüz çalışma bulunmuyor'
                            : 'Seçilen filtrelere uygun arşiv çalışması bulunamadı'}
                    </h4>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                        {enrichedItems.length === 0
                            ? 'Bu modülde oluşturduğunuz çalışmalar otomatik olarak bireysel arşivinize eklenir ve etki derecesi ile listelenir.'
                            : 'Filtreleri temizleyerek tüm geçmiş çalışmalarınızı görüntüleyebilirsiniz.'}
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {filteredItems.map((item) => (
                        <div
                            key={item.id}
                            className="bg-white rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-all p-5 flex flex-col justify-between gap-4"
                        >
                            <div className="space-y-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold">
                                            {item.subject}
                                        </span>
                                        {item.gradeLevel !== 'Tümü' && (
                                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-semibold">
                                                {item.gradeLevel}. Sınıf
                                            </span>
                                        )}
                                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 font-semibold tabular-nums">
                                            {item.year}
                                        </span>
                                    </div>
                                    <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                                        {item.itemCountLabel}
                                    </span>
                                </div>

                                <div>
                                    <h4 className="font-bold text-slate-900 text-sm leading-snug line-clamp-2">
                                        {item.title}
                                    </h4>
                                    {item.subtitle && (
                                        <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                                            {item.subtitle}
                                        </p>
                                    )}
                                </div>

                                {item.targetClasses.length > 0 && (
                                    <div className="flex flex-wrap items-center gap-1">
                                        <span className="text-[10px] font-semibold text-slate-400 mr-0.5">
                                            Önceki hedef:
                                        </span>
                                        {item.targetClasses.slice(0, 4).map((cls) => (
                                            <span
                                                key={cls}
                                                className="px-1.5 py-0.5 rounded bg-slate-50 border border-slate-200 text-[10px] font-bold text-slate-600"
                                            >
                                                {formatClassLabel(cls)}
                                            </span>
                                        ))}
                                        {item.targetClasses.length > 4 && (
                                            <span className="text-[10px] font-semibold text-slate-400">
                                                +{item.targetClasses.length - 4}
                                            </span>
                                        )}
                                    </div>
                                )}
                            </div>

                            <TeacherImpactBadge
                                metrics={item.impact}
                                personalNote={item.personalNote || ''}
                                onSaveNote={(note) => onSaveNote(item, note)}
                                isPinned={item.pinned}
                                onTogglePin={onTogglePin ? () => onTogglePin(item) : undefined}
                                accent={accent}
                                struggleLabel={struggleLabel}
                                compact
                            />

                            <div className="pt-1 flex items-center justify-between gap-2">
                                <span className="text-[10px] font-medium text-slate-400 inline-flex items-center gap-1 tabular-nums">
                                    <Calendar className="w-3 h-3" />
                                    {item.createdAt
                                        ? new Date(item.createdAt).toLocaleDateString('tr-TR')
                                        : '—'}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => openCloneModal(item)}
                                    className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${primaryBtnClass}`}
                                >
                                    <Copy className="w-3.5 h-3.5" />
                                    Kopyala & Yeni Sınıfa Gönder
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Clone & Dispatch Modal */}
            {cloningItem && (
                <ModalBackdrop
                    onClose={() => !isDispatching && setCloningItem(null)}
                    disabled={isDispatching}
                    className="fixed inset-0 bg-black/45 backdrop-blur-sm z-[9999] flex items-center justify-center p-4"
                >
                    <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-lg w-full p-6 space-y-5 animate-in zoom-in-95 duration-200">
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                                    Arşivden Yeni Sınıfa Gönder
                                </div>
                                <h4 className="text-lg font-extrabold text-slate-900 mt-0.5">
                                    Kopyala & Yeni Sınıfa Gönder
                                </h4>
                            </div>
                            <button
                                type="button"
                                onClick={() => setCloningItem(null)}
                                disabled={isDispatching}
                                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">
                                    Yeni Çalışma Başlığı
                                </label>
                                <input
                                    type="text"
                                    value={cloneTitle}
                                    onChange={(e) => setCloneTitle(e.target.value)}
                                    className={`w-full px-3.5 py-2.5 text-sm font-semibold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:ring-2 ${focusClass}`}
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">
                                    Hedef Sınıfları Seçin ({cloneClasses.length} seçili)
                                </label>
                                {availableClasses.length === 0 ? (
                                    <div className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-3">
                                        Aktif sınıf bulunamadı.
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 bg-slate-50 border border-slate-200 rounded-xl p-3 max-h-44 overflow-y-auto">
                                        {availableClasses.map((cls) => {
                                            const checked = cloneClasses.includes(cls);
                                            return (
                                                <label
                                                    key={cls}
                                                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                                                        checked
                                                            ? subtleBadgeClass
                                                            : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                                                    }`}
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={checked}
                                                        onChange={() => toggleCloneClass(cls)}
                                                        className={`w-3.5 h-3.5 rounded border-slate-300 ${checkboxClass}`}
                                                    />
                                                    <span className="truncate">{formatClassLabel(cls)}</span>
                                                </label>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">
                                    Son Teslim Tarihi (İsteğe Bağlı)
                                </label>
                                <input
                                    type="date"
                                    value={cloneDueDate}
                                    onChange={(e) => setCloneDueDate(e.target.value)}
                                    className={`w-full px-3.5 py-2.5 text-sm font-semibold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:ring-2 ${focusClass}`}
                                />
                            </div>

                            {cloneError && (
                                <div className="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                                    {cloneError}
                                </div>
                            )}

                            <div className="flex items-center gap-2 text-xs text-slate-500 bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2">
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                <span>
                                    Tüm sorular/içerik ({cloningItem.itemCountLabel}) kopyalanarak seçili sınıfların öğrenci ekranına anında gönderilecektir.
                                </span>
                            </div>
                        </div>

                        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                            <button
                                type="button"
                                disabled={isDispatching}
                                onClick={() => setCloningItem(null)}
                                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                            >
                                Vazgeç
                            </button>
                            <button
                                type="button"
                                disabled={isDispatching}
                                onClick={handleConfirmClone}
                                className={`px-5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 ${primaryBtnClass}`}
                            >
                                <Send className="w-3.5 h-3.5" />
                                {isDispatching ? 'Gönderiliyor...' : 'Kopyala ve Gönder'}
                            </button>
                        </div>
                    </div>
                </ModalBackdrop>
            )}
        </div>
    );
};
