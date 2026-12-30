import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { AlertTriangle, CheckCircle2, RefreshCw, School, Search, ShieldCheck } from 'lucide-react';
import { db } from '../lib/firebase';
import { SkeletonLoader } from './ui/SkeletonLoader';
import type { ErrorLogRecord } from '../utils/errorLogService';

const ROLE_LABELS_TR: Record<string, string> = {
  superadmin: 'Süper Yönetici',
  provincial_admin: 'İl Yöneticisi',
  district_admin: 'İlçe Yöneticisi',
  admin: 'Okul Yöneticisi',
  'yönetici': 'Okul Yöneticisi',
  teacher: 'Öğretmen',
  'öğretmen': 'Öğretmen',
  student: 'Öğrenci',
  'öğrenci': 'Öğrenci',
  parent: 'Veli',
  veli: 'Veli',
  bilinmiyor: 'Bilinmiyor'
};

export const SuperAdminErrorLogsPanel: React.FC<{ schools: any[] }> = ({ schools }) => {
  const [logs, setLogs] = useState<ErrorLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSchoolId, setSelectedSchoolId] = useState<string>('ALL');
  const [loadError, setLoadError] = useState<string>('');

  const schoolNameMap = useMemo(() => {
    const map = new Map<string, string>();
    (schools || []).forEach((s: any) => {
      if (s?.id) map.set(String(s.id), String(s.name || s.id));
    });
    return map;
  }, [schools]);

  const fetchErrorLogs = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setLoadError('');
    try {
      const q = query(collection(db, 'error_logs'), orderBy('createdAt', 'desc'), limit(100));
      const snap = await getDocs(q);
      const list: ErrorLogRecord[] = snap.docs.map((d) => {
        const data = d.data() as Partial<ErrorLogRecord>;
        return {
          id: d.id,
          componentName: String(data.componentName || 'Uygulama'),
          moduleLabel: String(data.moduleLabel || ''),
          schoolId: String(data.schoolId || 'genel'),
          userRole: String(data.userRole || 'bilinmiyor'),
          errorName: String(data.errorName || 'Error'),
          errorSummary: String(data.errorSummary || ''),
          appPath: String(data.appPath || '/'),
          createdAt: String(data.createdAt || '')
        };
      });
      setLogs(list);
    } catch (err) {
      console.warn('Error logs fetch failed:', err);
      setLoadError('Hata kayıtları şu anda alınamadı. Lütfen yeniden deneyin.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchErrorLogs(false);
  }, [fetchErrorLogs]);

  const filteredLogs = useMemo(() => {
    const q = searchTerm.trim().toLocaleLowerCase('tr-TR');
    return logs.filter((item) => {
      if (selectedSchoolId !== 'ALL' && item.schoolId !== selectedSchoolId) return false;
      if (!q) return true;
      const schoolName = schoolNameMap.get(item.schoolId) || item.schoolId;
      const hay = `${item.componentName} ${item.moduleLabel} ${item.errorName} ${item.errorSummary} ${schoolName} ${item.userRole}`.toLocaleLowerCase('tr-TR');
      return hay.includes(q);
    });
  }, [logs, selectedSchoolId, searchTerm, schoolNameMap]);

  const formatDate = (iso: string) => {
    if (!iso) return '-';
    try {
      return new Intl.DateTimeFormat('tr-TR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  if (loading) {
    return (
      <div className="py-6">
        <SkeletonLoader variant="panel" label="Son sistem hataları yükleniyor" />
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-in fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
            <AlertTriangle size={20} className="text-rose-600" />
            Uygulama Hata Kayıtları
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
            <ShieldCheck size={13} className="text-emerald-600 shrink-0" />
            Kayıtlar kişisel veri içermez; yalnızca bileşen adı, tarih, okul kimliği ve kullanıcı rolü saklanır (son 100 kayıt).
          </p>
        </div>
        <button
          type="button"
          disabled={refreshing}
          onClick={() => void fetchErrorLogs(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
        >
          <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
          Yenile
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 bg-slate-50 border border-slate-200/80 p-3 rounded-2xl">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Bileşen, modül, rol veya hata türü ara..."
            className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-800 outline-none focus:border-blue-500"
          />
        </div>
        <div className="relative sm:w-64">
          <School size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <select
            value={selectedSchoolId}
            onChange={(e) => setSelectedSchoolId(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:border-blue-500 cursor-pointer"
          >
            <option value="ALL">Tüm Kurumlar ({logs.length})</option>
            {(schools || []).map((s: any) => (
              <option key={s.id} value={String(s.id)}>
                {s.name || s.id}
              </option>
            ))}
            <option value="genel">Genel / Giriş Ekranı</option>
          </select>
        </div>
      </div>

      {loadError && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-bold text-rose-700">
          {loadError}
        </div>
      )}

      {filteredLogs.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/60 py-14 text-center space-y-2">
          <CheckCircle2 size={32} className="mx-auto text-emerald-500" />
          <div className="text-sm font-bold text-slate-800">Kayıtlı çalışma zamanı hatası yok</div>
          <p className="text-xs text-slate-500">Filtreye uyan bir sistem hatası bulunmuyor.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3 whitespace-nowrap">Tarih</th>
                <th className="px-4 py-3 whitespace-nowrap">Kurum</th>
                <th className="px-4 py-3 whitespace-nowrap">Rol</th>
                <th className="px-4 py-3 whitespace-nowrap">Bileşen / Modül</th>
                <th className="px-4 py-3">Hata Özeti</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/70 align-top">
                  <td className="px-4 py-3 font-mono text-[11px] font-semibold text-slate-600 whitespace-nowrap tabular-nums">
                    {formatDate(log.createdAt)}
                  </td>
                  <td className="px-4 py-3 font-bold text-slate-800 whitespace-nowrap">
                    {schoolNameMap.get(log.schoolId) || log.schoolId}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className="inline-flex px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold text-[11px]">
                      {ROLE_LABELS_TR[log.userRole] || log.userRole}
                    </span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="font-bold text-slate-900">{log.componentName}</div>
                    {log.moduleLabel && log.moduleLabel !== log.componentName && (
                      <div className="text-[11px] text-slate-500">{log.moduleLabel}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 max-w-md">
                    <div className="font-bold text-rose-700">{log.errorName}</div>
                    <div className="text-slate-600 break-words leading-snug mt-0.5">
                      {log.errorSummary || '—'}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
