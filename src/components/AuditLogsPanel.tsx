import React, { useState, useEffect, useRef, useMemo } from 'react';
import { collection, query, orderBy, limit, where, onSnapshot, getDocs, writeBatch, doc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Shield, Search, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { SkeletonLoader } from './ui/SkeletonLoader';
import { trackFirestoreDelete } from '../utils/firebaseUsageTracker';

export const AUDIT_LOG_RETENTION_DAYS = 30;
export const AUDIT_LOG_PAGE_SIZE = 50;

export const getAuditLogCutoffIso = (days: number = AUDIT_LOG_RETENTION_DAYS): string => {
    return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
};

const GUIDANCE_FORM_NAMES_TR: Record<string, string> = {
    holland: 'Holland Mesleki Tercih Envanteri',
    calisma_davranisi: 'Çalışma Davranışlarını Değerlendirme Ölçeği',
    benlik_tasarimi: 'Benlik Tasarımı Envanteri',
    coklu_zeka: 'Çoklu Zekâ Gözlem Formu',
    ogrenme_stilleri: 'Öğrenme Stilleri Envanteri',
    burdon_dikkat_testi: 'Burdon Dikkat Testi',
    abko: 'Akademik Benlik Kavramı Ölçeği',
    verimli_ders_calisma: 'Verimli Ders Çalışma Kontrol Listesi'
};

export const clampTo15WordsTR = (text: string): string => {
    const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
    if (!cleaned) return 'Sistem üzerinde işlem gerçekleştirdi.';
    const words = cleaned.split(' ');
    if (words.length <= 15) return cleaned;
    return `${words.slice(0, 15).join(' ')}...`;
};

export const formatAuditReasonTR = (log: any): string => {
    const action = String(log?.action || '').toUpperCase().trim();
    const rawReason = String(log?.changes?.reason || '').trim();
    const newVal = log?.changes?.newValue;
    const oldVal = log?.changes?.oldValue;
    const targetName = String(log?.target?.resourceName || '').trim();
    const targetType = String(log?.target?.resourceType || '').toLowerCase().trim();
    const actorRole = String(log?.actor?.role || '').toLowerCase().trim();

    const roleLabel =
        actorRole === 'student' || actorRole === 'öğrenci'
            ? 'Öğrenci'
            : actorRole === 'teacher' || actorRole === 'öğretmen'
            ? 'Öğretmen'
            : actorRole === 'admin' || actorRole === 'superadmin' || actorRole === 'yönetici'
            ? 'Yönetici'
            : 'Kullanıcı';

    if (rawReason.startsWith('Added behavior:')) {
        const behaviorText = rawReason.replace('Added behavior:', '').trim();
        return clampTo15WordsTR(`Davranış notu girdi: ${behaviorText}`);
    }

    if (
        rawReason &&
        rawReason !== 'Sistem Değişikliği' &&
        rawReason !== '-' &&
        rawReason !== 'Kullanıcı silme işlemi onayladı'
    ) {
        return clampTo15WordsTR(rawReason);
    }

    switch (action) {
        case 'LOGIN':
            return clampTo15WordsTR(`${roleLabel} sisteme giriş yaptı.`);
        case 'LOGOUT':
            return clampTo15WordsTR(`${roleLabel} sistemden çıkış yaptı.`);
        case 'SUBMIT_GUIDANCE':
        case 'FILL_FORM': {
            const formKey = newVal?.formType || targetName;
            const formTitle = GUIDANCE_FORM_NAMES_TR[formKey] || formKey || 'Rehberlik';
            return clampTo15WordsTR(`Rehberlik formu doldurdu (${formTitle}).`);
        }
        case 'SUBMIT_HOMEWORK':
        case 'HOMEWORK_DONE': {
            const hwTitle = newVal?.title || targetName;
            if (newVal?.completed) {
                return clampTo15WordsTR(
                    hwTitle ? `${hwTitle} ödevini tamamladı ve gönderdi.` : 'Ödev yaptı ve tüm soruları tamamladı.'
                );
            }
            return clampTo15WordsTR(
                hwTitle ? `${hwTitle} ödevinde çalışma yaptı.` : 'Ödev üzerinde çalışma yaptı.'
            );
        }
        case 'SOLVE_TEST':
        case 'SUBMIT_GK_TEST': {
            const testTitle = newVal?.testTitle || targetName || 'Genel Kültür';
            const score = newVal?.score !== undefined ? ` (%${newVal.score} başarı)` : '';
            return clampTo15WordsTR(`Test çözdü: ${testTitle}${score}.`);
        }
        case 'SPEED_READING':
        case 'HIZLI_OKUMA': {
            const exTitle = newVal?.typeLabel || newVal?.title || targetName || 'Hızlı okuma';
            const wpmText = newVal?.wpm ? ` (${newVal.wpm} kelime/dk)` : '';
            return clampTo15WordsTR(`Hızlı okuma çalıştı: ${exTitle}${wpmText}.`);
        }
        case 'SAVE_EXAM_ANALYSIS':
        case 'YAZILI_ANALIZ': {
            const subj = newVal?.subject || targetName || 'Ders';
            const cls = newVal?.className ? ` ${newVal.className} sınıfı` : '';
            return clampTo15WordsTR(`${subj}${cls} yazılı analizi girdi.`);
        }
        case 'ADD_DEVCARD':
        case 'SCORE_DEVCARD':
        case 'ADD_ACTIVITY': {
            const desc = newVal?.description || '';
            const pts = newVal?.score ? ` (+${newVal.score} puan)` : '';
            return clampTo15WordsTR(
                desc ? `Gelişim kartı puanladı: ${desc}${pts}.` : 'Öğrenci gelişim kartı puanladı.'
            );
        }
        case 'DELETE_DEVCARD':
        case 'DELETE_ACTIVITY':
            return clampTo15WordsTR('Gelişim kartından bir performans kaydını sildi.');
        case 'ADD_BEHAVIOR': {
            const desc = newVal?.description || '';
            return clampTo15WordsTR(desc ? `Davranış notu girdi: ${desc}` : 'Öğrenci için davranış notu girdi.');
        }
        case 'DELETE_BEHAVIOR': {
            const desc = oldVal?.description || '';
            return clampTo15WordsTR(desc ? `Davranış kaydını sildi: ${desc}` : 'Öğrencinin bir davranış kaydını sildi.');
        }
        case 'SAVE_EVALUATION':
        case 'EVALUATE_TASK': {
            const cat = newVal?.category || targetName || '';
            return clampTo15WordsTR(
                cat ? `${cat} alanında öğrenci görev değerlendirmesi yaptı.` : 'Öğrenci görev ve sorumluluk değerlendirmesi yaptı.'
            );
        }
        case 'UPDATE_PORTFOLIO':
        case 'SAVE_PORTFOLIO':
            return clampTo15WordsTR(
                targetName ? `${targetName} adlı öğrencinin portfolyo bilgilerini güncelledi.` : 'Öğrenci portfolyo ve tutum verilerini kaydetti.'
            );
        case 'ADD_TEACHER_PERF':
            return clampTo15WordsTR('Öğretmen performans değerlendirme kaydı ekledi.');
        case 'CREATE_BACKUP':
            return clampTo15WordsTR('Tüm okul verilerini bilgisayara yedek dosyası olarak indirdi.');
        case 'CREATE_CLOUD_BACKUP':
            return clampTo15WordsTR('Bulut üzerinde yeni bir tam sistem yedek noktası oluşturdu.');
        case 'RESTORE_BACKUP':
            return clampTo15WordsTR('Yedek paketinden tüm okul verilerini sisteme geri yükledi.');
        case 'DELETE_BACKUP':
            return clampTo15WordsTR('Bulut yedek geçmişinden bir yedek noktasını sildi.');
        default: {
            if (targetType === 'guidance') return 'Rehberlik envanteri doldurdu.';
            if (targetType === 'portfolio') return 'Öğrenci portfolyo veya davranış kaydını güncelledi.';
            if (targetType === 'homework') return 'Ödev üzerinde işlem yaptı.';
            if (targetType === 'exam') return 'Yazılı sınav analizi girdi.';
            if (targetType === 'user') return `${roleLabel} oturum işlemi gerçekleştirdi.`;
            return 'Sistem üzerinde kayıt güncelledi.';
        }
    }
};

export const getActionLabelTR = (action: string): string => {
    const act = String(action || '').toUpperCase().trim();
    switch (act) {
        case 'LOGIN': return 'GİRİŞ YAPTI';
        case 'LOGOUT': return 'ÇIKIŞ YAPTI';
        case 'SUBMIT_GUIDANCE':
        case 'FILL_FORM': return 'FORM DOLDURDU';
        case 'SUBMIT_HOMEWORK':
        case 'HOMEWORK_DONE': return 'ÖDEV YAPTI';
        case 'SOLVE_TEST':
        case 'SUBMIT_GK_TEST': return 'TEST ÇÖZDÜ';
        case 'SPEED_READING':
        case 'HIZLI_OKUMA': return 'HIZLI OKUMA';
        case 'SAVE_EXAM_ANALYSIS':
        case 'YAZILI_ANALIZ': return 'YAZILI ANALİZİ';
        case 'ADD_DEVCARD':
        case 'SCORE_DEVCARD':
        case 'ADD_ACTIVITY': return 'GELİŞİM KARTI';
        case 'DELETE_DEVCARD':
        case 'DELETE_ACTIVITY': return 'AKTİVİTE SİLDİ';
        case 'ADD_BEHAVIOR': return 'DAVRANIŞ NOTU';
        case 'DELETE_BEHAVIOR': return 'DAVRANIŞ SİLDİ';
        case 'SAVE_EVALUATION':
        case 'EVALUATE_TASK': return 'GÖREV PUANLADI';
        case 'UPDATE_PORTFOLIO':
        case 'SAVE_PORTFOLIO': return 'PORTFOLYO';
        case 'CREATE_BACKUP':
        case 'CREATE_CLOUD_BACKUP': return 'YEDEK ALDI';
        case 'RESTORE_BACKUP': return 'GERİ YÜKLEDİ';
        case 'DELETE_BACKUP': return 'YEDEK SİLDİ';
        default: return act || 'İŞLEM';
    }
};

export const getActionColor = (action: string): string => {
    const act = String(action || '').toUpperCase();
    if (act.includes('DELETE')) return 'bg-red-50 text-red-600 border-red-100';
    if (act.includes('RESTORE') || act.includes('UPDATE') || act.includes('PORTFOLIO')) return 'bg-orange-50 text-orange-600 border-orange-100';
    if (act.includes('ADD') || act.includes('CREATE') || act.includes('SUBMIT') || act.includes('SOLVE') || act.includes('SAVE') || act.includes('SPEED') || act.includes('HOMEWORK')) return 'bg-emerald-50 text-emerald-700 border-emerald-100';
    if (act.includes('LOGIN')) return 'bg-blue-50 text-blue-600 border-blue-100';
    return 'bg-gray-50 text-gray-600 border-gray-100';
};

export const getSeverityColor = (severity: string): string => {
    switch (String(severity || '').toLowerCase()) {
        case 'critical': return 'text-red-600 bg-red-100 px-2 py-0.5 rounded-md';
        case 'high': return 'text-orange-600 bg-orange-100 px-2 py-0.5 rounded-md';
        case 'medium': return 'text-blue-600 bg-blue-100 px-2 py-0.5 rounded-md';
        default: return 'text-gray-500 bg-gray-100 px-2 py-0.5 rounded-md';
    }
};

export const CONSOLIDATABLE_ACTIONS = new Set([
    'SUBMIT_HOMEWORK',
    'HOMEWORK_DONE',
    'UPDATE_PORTFOLIO',
    'SAVE_PORTFOLIO',
    'SUBMIT_GUIDANCE',
    'SAVE_EXAM_ANALYSIS'
]);

export const consolidateAuditLogs = (rawLogs: any[]): { consolidated: any[]; duplicateIds: string[] } => {
    const seenOperationKeys = new Set<string>();
    const consolidated: any[] = [];
    const duplicateIds: string[] = [];

    for (const item of rawLogs) {
        const act = String(item?.action || '').toUpperCase().trim();
        const isConsolidatable =
            CONSOLIDATABLE_ACTIONS.has(act) ||
            String(item?.target?.resourceType || '').toLowerCase() === 'homework';

        if (isConsolidatable) {
            const schoolKey = String(item?.schoolId || 'single').trim().toLowerCase();
            const actorKey = String(item?.actor?.userId || item?.actor?.name || 'user').trim().toLowerCase();
            const resKey = String(item?.target?.resourceId || item?.target?.resourceName || 'target').trim().toLowerCase();
            const dayKey = item?.timestamp ? String(item.timestamp).split('T')[0] : 'day';
            const opKey = `${schoolKey}__${act}__${actorKey}__${resKey}__${dayKey}`;

            if (seenOperationKeys.has(opKey)) {
                if (item.id) duplicateIds.push(item.id);
                continue;
            }
            seenOperationKeys.add(opKey);
        }
        consolidated.push(item);
    }

    return { consolidated, duplicateIds };
};

export const pruneAuditLogsOlderThan30Days = async (schoolId: string): Promise<number> => {
    if (!schoolId) return 0;
    const sessionKey = `audit_pruned_30d_${schoolId}`;
    try {
        if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(sessionKey)) {
            return 0;
        }
    } catch {
        // ignore storage restrictions
    }

    const colName = `audit_logs_${schoolId}`;
    const cutoffIso = getAuditLogCutoffIso(AUDIT_LOG_RETENTION_DAYS);
    let deletedCount = 0;

    try {
        const oldQ = query(
            collection(db, colName),
            where('timestamp', '<', cutoffIso),
            limit(450)
        );
        const snap = await getDocs(oldQ);
        if (!snap.empty) {
            const batch = writeBatch(db);
            snap.docs.forEach((d) => {
                batch.delete(doc(db, colName, d.id));
            });
            await batch.commit();
            deletedCount = snap.size;
            trackFirestoreDelete(deletedCount);
        }
        try {
            if (typeof sessionStorage !== 'undefined' && snap.size < 450) {
                sessionStorage.setItem(sessionKey, new Date().toISOString());
            }
        } catch {
            // ignore
        }
    } catch (err) {
        console.warn(`30 günlük eski log temizleme uyarısı (${schoolId}):`, err);
    }

    return deletedCount;
};

export const buildPageNumbers = (currentPage: number, totalPages: number): (number | 'ellipsis')[] => {
    if (totalPages <= 7) {
        return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: (number | 'ellipsis')[] = [1];
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);

    if (start > 2) pages.push('ellipsis');
    for (let p = start; p <= end; p++) pages.push(p);
    if (end < totalPages - 1) pages.push('ellipsis');
    pages.push(totalPages);
    return pages;
};

export const AuditLogsPanel = ({ activeSchoolId }: { activeSchoolId: string }) => {
    const [logs, setLogs] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [currentPage, setCurrentPage] = useState(1);
    const cleanedDuplicateIdsRef = useRef<Set<string>>(new Set());

    useEffect(() => {
        if (!activeSchoolId) return;
        setLoading(true);

        // 30 günden eski kayıtları arka planda temizle
        pruneAuditLogsOlderThan30Days(activeSchoolId);

        const colName = `audit_logs_${activeSchoolId}`;
        const cutoffIso = getAuditLogCutoffIso(AUDIT_LOG_RETENTION_DAYS);
        const q = query(
            collection(db, colName),
            where('timestamp', '>=', cutoffIso),
            orderBy('timestamp', 'desc'),
            limit(1500)
        );

        const unsubscribe = onSnapshot(q, async (snap) => {
            const rawLogs: any[] = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            const { consolidated, duplicateIds } = consolidateAuditLogs(rawLogs);
            const duplicateDocIdsToDelete = duplicateIds.filter(id => !cleanedDuplicateIdsRef.current.has(id));

            setLogs(consolidated);
            setLoading(false);

            if (duplicateDocIdsToDelete.length > 0) {
                try {
                    const batch = writeBatch(db);
                    const dupSlice = duplicateDocIdsToDelete.slice(0, 450);
                    dupSlice.forEach(dupId => {
                        cleanedDuplicateIdsRef.current.add(dupId);
                        batch.delete(doc(db, colName, dupId));
                    });
                    await batch.commit();
                    trackFirestoreDelete(dupSlice.length);
                } catch (cleanupErr) {
                    console.warn('Duplicate audit log cleanup warning:', cleanupErr);
                }
            }
        }, (error) => {
            console.error("Error fetching audit logs", error);
            setLoading(false);
        });

        return () => unsubscribe();
    }, [activeSchoolId]);

    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, activeSchoolId]);

    const filteredLogs = useMemo(() => {
        const q = searchTerm.toLocaleLowerCase('tr-TR').trim();
        if (!q) return logs;
        return logs.filter(log => {
            const reasonTr = formatAuditReasonTR(log).toLocaleLowerCase('tr-TR');
            const actionTr = getActionLabelTR(log.action).toLocaleLowerCase('tr-TR');
            return (
                log.actor?.name?.toLocaleLowerCase('tr-TR').includes(q) ||
                log.action?.toLocaleLowerCase('tr-TR').includes(q) ||
                actionTr.includes(q) ||
                log.target?.resourceName?.toLocaleLowerCase('tr-TR').includes(q) ||
                reasonTr.includes(q)
            );
        });
    }, [logs, searchTerm]);

    const totalPages = Math.max(1, Math.ceil(filteredLogs.length / AUDIT_LOG_PAGE_SIZE));
    const safePage = Math.min(currentPage, totalPages);
    const startIdx = (safePage - 1) * AUDIT_LOG_PAGE_SIZE;
    const paginatedLogs = filteredLogs.slice(startIdx, startIdx + AUDIT_LOG_PAGE_SIZE);

    return (
        <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm animate-in fade-in">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
                <div>
                    <h2 className="text-2xl font-black text-gray-800 flex items-center gap-3">
                        <Shield className="text-blue-600" size={28}/>
                        Sistem Logları (Audit Trails)
                    </h2>
                    <p className="text-gray-500 mt-2 text-sm font-medium">
                        Son {AUDIT_LOG_RETENTION_DAYS} günün işlem kayıtları listelenmektedir. Kritik tüm eylemler sistem tarafından Türkçe açıklamasıyla damgalanır.
                    </p>
                </div>
                <div className="flex items-center gap-3 bg-gray-50 p-2.5 rounded-2xl border border-gray-100 w-full sm:w-72">
                    <Search className="text-gray-400 shrink-0" size={18}/>
                    <input
                        type="text"
                        placeholder="Kişi, eylem veya detay ara..."
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                        className="bg-transparent outline-none w-full text-sm font-semibold"
                    />
                </div>
            </div>

            {loading ? (
                <SkeletonLoader variant="list" rows={6} label="İşlem kayıtları yükleniyor" />
            ) : filteredLogs.length === 0 ? (
                <div className="p-16 text-center text-gray-400 font-bold bg-gray-50 rounded-3xl border border-gray-100 border-dashed">
                    Log kaydı bulunamadı.
                </div>
            ) : (
                <>
                    <div className="border border-gray-100 rounded-2xl overflow-x-auto shadow-sm">
                        <table className="w-full text-left border-collapse">
                            <thead className="bg-[#FBFBFC] text-[11px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-100">
                                <tr>
                                    <th className="p-4">Tarih</th>
                                    <th className="p-4">İşlemi Yapan</th>
                                    <th className="p-4">Eylem</th>
                                    <th className="p-4">Hedef</th>
                                    <th className="p-4">Detay / Neden</th>
                                    <th className="p-4">Önem Derecesi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 text-sm">
                                {paginatedLogs.map((log) => {
                                    const readableReason = formatAuditReasonTR(log);
                                    return (
                                        <tr key={log.id} className="hover:bg-gray-50/50 transition-colors">
                                            <td className="p-4 whitespace-nowrap text-xs font-semibold text-gray-500 tabular-nums">
                                                {new Date(log.timestamp).toLocaleString('tr-TR')}
                                            </td>
                                            <td className="p-4">
                                                <div className="font-bold text-gray-800">{log.actor?.name}</div>
                                                <div className="text-[10px] text-gray-400 uppercase tracking-wider">{log.actor?.role} • {log.actor?.ipAddress}</div>
                                            </td>
                                            <td className="p-4 whitespace-nowrap">
                                                <span className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest border ${getActionColor(log.action)}`}>
                                                    {getActionLabelTR(log.action)}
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
                                            <td className="p-4">
                                                <span className={`text-[10px] uppercase font-black tracking-widest ${getSeverityColor(log.severity)}`}>
                                                    {log.severity || 'LOW'}
                                                </span>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {totalPages > 1 && (
                        <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-gray-100">
                            <div className="text-xs font-semibold text-gray-500">
                                Toplam <span className="font-black text-gray-800">{filteredLogs.length}</span> kayıttan{' '}
                                <span className="font-black text-gray-800">{startIdx + 1} - {Math.min(startIdx + AUDIT_LOG_PAGE_SIZE, filteredLogs.length)}</span>{' '}
                                arası gösteriliyor (Sayfa {safePage} / {totalPages})
                            </div>
                            <div className="flex flex-wrap items-center justify-center gap-1.5">
                                <button
                                    type="button"
                                    disabled={safePage === 1}
                                    onClick={() => setCurrentPage(1)}
                                    className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center p-2 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                                    title="İlk Sayfa"
                                >
                                    <ChevronsLeft size={16} />
                                </button>
                                <button
                                    type="button"
                                    disabled={safePage === 1}
                                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                    className="min-h-[36px] px-3 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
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
                                            onClick={() => setCurrentPage(item)}
                                            className={`min-w-[36px] min-h-[36px] rounded-xl text-xs font-black transition-all cursor-pointer ${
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
                                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                                    className="min-h-[36px] px-3 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
                                >
                                    Sonraki <ChevronRight size={15} />
                                </button>
                                <button
                                    type="button"
                                    disabled={safePage === totalPages}
                                    onClick={() => setCurrentPage(totalPages)}
                                    className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center p-2 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                                    title="Son Sayfa"
                                >
                                    <ChevronsRight size={16} />
                                </button>
                            </div>
                        </div>
                    )}
                </>
            )}
        </div>
    );
};

