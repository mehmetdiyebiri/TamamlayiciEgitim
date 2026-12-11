import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { collection, query, where, orderBy, limit, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
    Shield,
    Search,
    RefreshCw,
    School,
    ChevronLeft,
    ChevronRight,
    ChevronsLeft,
    ChevronsRight
} from 'lucide-react';
import { SkeletonLoader } from './ui/SkeletonLoader';
import {
    AUDIT_LOG_RETENTION_DAYS,
    AUDIT_LOG_PAGE_SIZE,
    getAuditLogCutoffIso,
    formatAuditReasonTR,
    getActionLabelTR,
    getActionColor,
    getSeverityColor,
    consolidateAuditLogs,
    pruneAuditLogsOlderThan30Days,
    buildPageNumbers
} from './AuditLogsPanel';

interface SuperAdminAuditLogItem {
    id: string;
    schoolId: string;
    schoolName: string;
    timestamp: string;
    actor?: {
        userId?: string;
        name?: string;
        role?: string;
        ipAddress?: string;
    };
    action?: string;
    target?: {
        resourceType?: string;
        resourceId?: string;
        resourceName?: string;
    };
    changes?: {
        oldValue?: any;
        newValue?: any;
        reason?: string;
    };
    severity?: string;
}

export const SuperAdminAuditLogsPanel = ({ schools }: { schools: any[] }) => {
    const [logs, setLogs] = useState<SuperAdminAuditLogItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedSchoolId, setSelectedSchoolId] = useState<string>('ALL');
    const [currentPage, setCurrentPage] = useState(1);
    const [lastUpdatedAt, setLastUpdatedAt] = useState<string>('');
    const tableTopRef = useRef<HTMLDivElement>(null);

    // Tüm okulları kararlı bir liste haline getir
    const schoolList = useMemo(() => {
        const list = (schools || [])
            .filter((s: any) => s && s.id)
            .map((s: any) => ({
                id: String(s.id),
                name: String(s.name || s.id)
            }));
        return list.sort((a, b) => a.name.localeCompare(b.name, 'tr-TR'));
    }, [schools]);

    const schoolIdsSignature = useMemo(
        () => schoolList.map(s => `${s.id}:${s.name}`).join('|'),
        [schoolList]
    );

    const fetchAllSchoolLogs = useCallback(async (isManualRefresh = false) => {
        if (schoolList.length === 0) {
            setLogs([]);
            setLoading(false);
            return;
        }

        if (isManualRefresh) {
            setRefreshing(true);
        } else {
            setLoading(true);
        }

        try {
            const cutoffIso = getAuditLogCutoffIso(AUDIT_LOG_RETENTION_DAYS);

            const perSchoolResults = await Promise.all(
                schoolList.map(async (school) => {
                    const colName = `audit_logs_${school.id}`;
                    try {
                        const q = query(
                            collection(db, colName),
                            where('timestamp', '>=', cutoffIso),
                            orderBy('timestamp', 'desc'),
                            limit(2500)
                        );
                        const snap = await getDocs(q);
                        return snap.docs.map((d) => {
                            const data = d.data() as any;
                            return {
                                id: `${school.id}__${d.id}`,
                                schoolId: school.id,
                                schoolName: school.name,
                                ...data
                            } as SuperAdminAuditLogItem;
                        });
                    } catch (err) {
                        console.warn(`Loglar alınamadı (${school.name}):`, err);
                        return [] as SuperAdminAuditLogItem[];
                    }
                })
            );

            const merged = perSchoolResults.flat();
            merged.sort((a, b) => {
                const ta = a.timestamp ? String(a.timestamp) : '';
                const tb = b.timestamp ? String(b.timestamp) : '';
                return tb.localeCompare(ta);
            });

            const { consolidated } = consolidateAuditLogs(merged);
            setLogs(consolidated);
            setLastUpdatedAt(
                new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
            );

            // 30 günden eski kayıtları arka planda sessizce temizle (oturum başına 1 kez)
            Promise.allSettled(schoolList.map(s => pruneAuditLogsOlderThan30Days(s.id))).catch(() => {});
        } catch (err) {
            console.error('Süper yönetici sistem logları yükleme hatası:', err);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [schoolIdsSignature]);

    useEffect(() => {
        fetchAllSchoolLogs(false);
    }, [fetchAllSchoolLogs]);

    // Filtre veya arama değişince 1. sayfaya dön
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, selectedSchoolId]);

    const logCountBySchool = useMemo(() => {
        const counts: Record<string, number> = {};
        for (const log of logs) {
            counts[log.schoolId] = (counts[log.schoolId] || 0) + 1;
        }
        return counts;
    }, [logs]);

    const filteredLogs = useMemo(() => {
        const q = searchTerm.toLocaleLowerCase('tr-TR').trim();
        return logs.filter((log) => {
            if (selectedSchoolId !== 'ALL' && log.schoolId !== selectedSchoolId) {
                return false;
            }
            if (!q) return true;
            const reasonTr = formatAuditReasonTR(log).toLocaleLowerCase('tr-TR');
            const actionTr = getActionLabelTR(log.action || '').toLocaleLowerCase('tr-TR');
            return (
                log.schoolName?.toLocaleLowerCase('tr-TR').includes(q) ||
                log.actor?.name?.toLocaleLowerCase('tr-TR').includes(q) ||
                log.actor?.role?.toLocaleLowerCase('tr-TR').includes(q) ||
                log.action?.toLocaleLowerCase('tr-TR').includes(q) ||
                actionTr.includes(q) ||
                log.target?.resourceName?.toLocaleLowerCase('tr-TR').includes(q) ||
                reasonTr.includes(q)
            );
        });
    }, [logs, searchTerm, selectedSchoolId]);

    const totalPages = Math.max(1, Math.ceil(filteredLogs.length / AUDIT_LOG_PAGE_SIZE));
    const safePage = Math.min(currentPage, totalPages);
    const startIdx = (safePage - 1) * AUDIT_LOG_PAGE_SIZE;
    const paginatedLogs = filteredLogs.slice(startIdx, startIdx + AUDIT_LOG_PAGE_SIZE);

    const goToPage = (page: number) => {
        const target = Math.max(1, Math.min(totalPages, page));
        setCurrentPage(target);
        if (tableTopRef.current) {
            tableTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    };

    return (
        <div ref={tableTopRef} className="bg-white p-6 sm:p-8 rounded-[32px] border border-gray-100 shadow-sm animate-in fade-in">
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-6">
                <div>
                    <h2 className="text-2xl font-black text-gray-800 flex items-center gap-3">
                        <Shield className="text-blue-600" size={28} />
                        Sistem Logları (Audit Trails)
                    </h2>
                    <p className="text-gray-500 mt-1.5 text-sm font-medium">
                        Tüm okulların son {AUDIT_LOG_RETENTION_DAYS} günlük işlem kayıtları listelenmektedir. Her sayfada {AUDIT_LOG_PAGE_SIZE} kayıt gösterilir.
                        {lastUpdatedAt && (
                            <span className="ml-2 text-xs text-gray-400 font-semibold">• Son güncelleme: {lastUpdatedAt}</span>
                        )}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
                    <div className="flex items-center gap-2 bg-gray-50 px-3 py-2.5 rounded-2xl border border-gray-100 flex-1 sm:flex-none sm:min-w-[210px]">
                        <School className="text-gray-400 shrink-0" size={17} />
                        <select
                            value={selectedSchoolId}
                            onChange={(e) => setSelectedSchoolId(e.target.value)}
                            className="bg-transparent outline-none w-full text-xs font-bold text-gray-700 cursor-pointer"
                            aria-label="Okul Filtresi"
                        >
                            <option value="ALL">Tüm Okullar ({logs.length})</option>
                            {schoolList.map((s) => (
                                <option key={s.id} value={s.id}>
                                    {s.name} ({logCountBySchool[s.id] || 0})
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="flex items-center gap-2.5 bg-gray-50 px-3.5 py-2.5 rounded-2xl border border-gray-100 flex-1 sm:w-64">
                        <Search className="text-gray-400 shrink-0" size={17} />
                        <input
                            type="text"
                            placeholder="Okul, kişi, eylem veya detay ara..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="bg-transparent outline-none w-full text-sm font-semibold text-gray-800"
                        />
                    </div>

                    <button
                        type="button"
                        onClick={() => fetchAllSchoolLogs(true)}
                        disabled={refreshing || loading}
                        className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-100 text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer shrink-0"
                        title="Log kayıtlarını yenile"
                    >
                        <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
                        <span>Yenile</span>
                    </button>
                </div>
            </div>

            {loading ? (
                <SkeletonLoader variant="list" rows={6} label="Sistem logları yükleniyor" />
            ) : filteredLogs.length === 0 ? (
                <div className="p-16 text-center text-gray-400 font-bold bg-gray-50 rounded-3xl border border-gray-100 border-dashed">
                    Son {AUDIT_LOG_RETENTION_DAYS} gün içinde kriterlere uygun log kaydı bulunamadı.
                </div>
            ) : (
                <>
                    <div className="border border-gray-100 rounded-2xl overflow-x-auto shadow-sm">
                        <table className="w-full text-left border-collapse">
                            <thead className="bg-[#FBFBFC] text-[11px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-100">
                                <tr>
                                    <th className="p-4 whitespace-nowrap">Tarih</th>
                                    <th className="p-4 whitespace-nowrap">Okul</th>
                                    <th className="p-4 whitespace-nowrap">İşlemi Yapan</th>
                                    <th className="p-4 whitespace-nowrap">Eylem</th>
                                    <th className="p-4 whitespace-nowrap">Hedef</th>
                                    <th className="p-4 whitespace-nowrap">Detay / Neden</th>
                                    <th className="p-4 whitespace-nowrap">Önem Derecesi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 text-sm">
                                {paginatedLogs.map((log) => {
                                    const readableReason = formatAuditReasonTR(log);
                                    return (
                                        <tr key={log.id} className="hover:bg-gray-50/50 transition-colors">
                                            <td className="p-4 whitespace-nowrap text-xs font-semibold text-gray-500 tabular-nums">
                                                {log.timestamp ? new Date(log.timestamp).toLocaleString('tr-TR') : '-'}
                                            </td>
                                            <td className="p-4">
                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200/80 text-xs font-bold text-slate-700 max-w-[200px] truncate" title={log.schoolName}>
                                                    <School size={13} className="text-blue-500 shrink-0" />
                                                    <span className="truncate">{log.schoolName}</span>
                                                </span>
                                            </td>
                                            <td className="p-4">
                                                <div className="font-bold text-gray-800">{log.actor?.name || '-'}</div>
                                                <div className="text-[10px] text-gray-400 uppercase tracking-wider">
                                                    {log.actor?.role || '-'} • {log.actor?.ipAddress || 'unknown'}
                                                </div>
                                            </td>
                                            <td className="p-4 whitespace-nowrap">
                                                <span className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest border ${getActionColor(log.action || '')}`}>
                                                    {getActionLabelTR(log.action || '')}
                                                </span>
                                            </td>
                                            <td className="p-4">
                                                {log.target?.resourceName ? (
                                                    <div>
                                                        <div className="font-bold text-gray-700">{log.target.resourceName}</div>
                                                        <div className="text-[10px] text-gray-400">{log.target.resourceType}</div>
                                                    </div>
                                                ) : '-'}
                                            </td>
                                            <td className="p-4 max-w-sm text-xs text-gray-700 font-semibold leading-snug" title={readableReason}>
                                                {readableReason}
                                            </td>
                                            <td className="p-4 whitespace-nowrap">
                                                <span className={`text-[10px] uppercase font-black tracking-widest ${getSeverityColor(log.severity || 'low')}`}>
                                                    {log.severity || 'LOW'}
                                                </span>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {/* Sayfalama (Her sayfada 50 kayıt) */}
                    <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-gray-100">
                        <div className="text-xs font-semibold text-gray-500">
                            Toplam <span className="font-black text-gray-800">{filteredLogs.length}</span> kayıttan{' '}
                            <span className="font-black text-gray-800">
                                {startIdx + 1} - {Math.min(startIdx + AUDIT_LOG_PAGE_SIZE, filteredLogs.length)}
                            </span>{' '}
                            arası gösteriliyor (Sayfa <span className="font-black text-blue-700">{safePage}</span> / {totalPages})
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap justify-center">
                            <button
                                type="button"
                                disabled={safePage === 1}
                                onClick={() => goToPage(1)}
                                className="p-2 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                                title="İlk Sayfa"
                            >
                                <ChevronsLeft size={16} />
                            </button>
                            <button
                                type="button"
                                disabled={safePage === 1}
                                onClick={() => goToPage(safePage - 1)}
                                className="px-3 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
                            >
                                <ChevronLeft size={15} /> Önceki
                            </button>

                            {buildPageNumbers(safePage, totalPages).map((item, idx) =>
                                item === 'ellipsis' ? (
                                    <span key={`el-${idx}`} className="px-2 text-xs font-bold text-gray-400">...</span>
                                ) : (
                                    <button
                                        key={item}
                                        type="button"
                                        onClick={() => goToPage(item)}
                                        className={`min-w-[34px] h-[34px] rounded-xl text-xs font-black transition-all cursor-pointer ${
                                            safePage === item
                                                ? 'bg-blue-600 text-white shadow-sm shadow-blue-200'
                                                : 'border border-gray-200 text-gray-600 hover:bg-gray-50'
                                        }`}
                                    >
                                        {item}
                                    </button>
                                )
                            )}

                            <button
                                type="button"
                                disabled={safePage === totalPages}
                                onClick={() => goToPage(safePage + 1)}
                                className="px-3 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
                            >
                                Sonraki <ChevronRight size={15} />
                            </button>
                            <button
                                type="button"
                                disabled={safePage === totalPages}
                                onClick={() => goToPage(totalPages)}
                                className="p-2 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                                title="Son Sayfa"
                            >
                                <ChevronsRight size={16} />
                            </button>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};
