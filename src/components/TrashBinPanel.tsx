import React, { useEffect, useMemo, useState } from 'react';
import {
  Trash2,
  RotateCcw,
  Search,
  Clock,
  User,
  FileSpreadsheet,
  Award,
  BookOpen,
  Users,
  BookMarked,
  Loader2,
  ShieldAlert,
  Inbox
} from 'lucide-react';
import {
  TrashBinItem,
  TrashModuleName,
  permanentlyDeleteFromTrash,
  restoreFromTrashBin,
  subscribeTrashBin
} from '../utils/trashBinService';
import { ConfirmModal } from './ui/Modals';

interface TrashBinPanelProps {
  state?: any;
  actions?: any;
  activeSchoolId?: string;
  currentUser?: any;
  defaultModuleFilter?: TrashModuleName | 'all';
  compact?: boolean;
  onRestored?: (item: TrashBinItem) => void;
}

const MODULE_OPTIONS: Array<{
  id: TrashModuleName | 'all';
  label: string;
}> = [
  { id: 'all', label: 'Tümü' },
  { id: 'Yazılı Analiz', label: 'Yazılı Analiz' },
  { id: 'Denemeler', label: 'Denemeler' },
  { id: 'Ödevler', label: 'Ödevler' },
  { id: 'Kulüpler', label: 'Kulüpler' },
  { id: 'Rahle', label: 'Rahle' }
];

const getModuleMeta = (moduleName: TrashModuleName) => {
  switch (moduleName) {
    case 'Yazılı Analiz':
      return {
        badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
        icon: FileSpreadsheet
      };
    case 'Denemeler':
      return {
        badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
        icon: Award
      };
    case 'Ödevler':
      return {
        badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
        icon: BookOpen
      };
    case 'Kulüpler':
      return {
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        icon: Users
      };
    case 'Rahle':
      return {
        badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
        icon: BookMarked
      };
    default:
      return {
        badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
        icon: Trash2
      };
  }
};

const formatDeletedAt = (iso?: string): string => {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return iso;
  }
};

export const TrashBinPanel: React.FC<TrashBinPanelProps> = ({
  state,
  actions,
  activeSchoolId: schoolIdProp,
  currentUser: currentUserProp,
  defaultModuleFilter = 'all',
  compact = false,
  onRestored
}) => {
  const schoolId = schoolIdProp || state?.activeSchoolId || 'default';
  const currentUser = currentUserProp || state?.currentUser;
  const userRole = String(currentUser?.role || '').toLocaleLowerCase('tr-TR');
  const isAdmin =
    userRole === 'admin' ||
    userRole === 'yönetici' ||
    userRole === 'superadmin';

  const [items, setItems] = useState<TrashBinItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [moduleFilter, setModuleFilter] = useState<TrashModuleName | 'all'>(defaultModuleFilter);
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [permanentDeleteTarget, setPermanentDeleteTarget] = useState<TrashBinItem | null>(null);

  useEffect(() => {
    setModuleFilter(defaultModuleFilter);
  }, [defaultModuleFilter]);

  useEffect(() => {
    setIsLoading(true);
    const unsubscribe = subscribeTrashBin(
      schoolId,
      (list) => {
        setItems(list);
        setIsLoading(false);
      },
      () => {
        setIsLoading(false);
      }
    );
    return () => unsubscribe();
  }, [schoolId]);

  const moduleCounts = useMemo(() => {
    const counts: Record<string, number> = { all: items.length };
    items.forEach((it) => {
      counts[it.moduleName] = (counts[it.moduleName] || 0) + 1;
    });
    return counts;
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    return items.filter((item) => {
      if (moduleFilter !== 'all' && item.moduleName !== moduleFilter) return false;
      if (!q) return true;
      const haystack = `${item.title || ''} ${item.subtitle || ''} ${item.deletedBy || ''} ${item.moduleName || ''}`.toLocaleLowerCase('tr-TR');
      return haystack.includes(q);
    });
  }, [items, moduleFilter, searchQuery]);

  const handleRestore = async (item: TrashBinItem) => {
    if (busyId) return;
    setBusyId(item.id);
    try {
      await restoreFromTrashBin(item);
      onRestored?.(item);
      actions?.showToast?.(`"${item.title}" başarıyla geri yüklendi.`, 'success');
    } catch (err: any) {
      console.error('Restore error:', err);
      actions?.showToast?.(
        err?.message || 'Kayıt geri yüklenirken bir hata oluştu.',
        'error'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handlePermanentDelete = async () => {
    if (!permanentDeleteTarget || !isAdmin) return;
    const target = permanentDeleteTarget;
    setBusyId(target.id);
    try {
      await permanentlyDeleteFromTrash(target);
      actions?.showToast?.(`"${target.title}" kalıcı olarak silindi.`, 'info');
    } catch (err: any) {
      console.error('Permanent delete error:', err);
      actions?.showToast?.('Kalıcı silme işlemi sırasında hata oluştu.', 'error');
    } finally {
      setBusyId(null);
      setPermanentDeleteTarget(null);
    }
  };

  return (
    <div className={compact ? 'space-y-4' : 'space-y-6 animate-in fade-in duration-300'}>
      {/* Header Card */}
      {!compact && (
        <div className="bg-slate-50/70 p-6 rounded-2xl border border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center shrink-0">
              <Trash2 size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h3 className="text-xl font-black text-slate-900 tracking-tight">
                  Silinen Veriler (Çöp Kutusu)
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-slate-900 text-white text-xs font-bold tabular-nums">
                  {items.length} Kayıt
                </span>
              </div>
              <p className="text-sm text-slate-500 mt-1">
                Yazılı Sınav Analizleri, Kurum Denemeleri, Ödevler, Kulüpler ve Rahle ders kayıtları silindiğinde buraya yedeklenir. Tek tıkla özgün konumuna geri yükleyebilirsiniz.
              </p>
            </div>
          </div>

          {!isAdmin && (
            <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold shrink-0">
              <ShieldAlert size={15} className="shrink-0" />
              Kalıcı silme yetkisi yalnızca yöneticilerdedir
            </div>
          )}
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {MODULE_OPTIONS.map((mod) => {
            const count = moduleCounts[mod.id] || 0;
            const active = moduleFilter === mod.id;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => setModuleFilter(mod.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer border ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                    : 'bg-slate-50 text-slate-600 border-slate-200/70 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span>{mod.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-black tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-white text-slate-500'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72 shrink-0">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Kayıt adı, modül veya silen kişi ara..."
            className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 placeholder:text-slate-400 outline-none focus:bg-white focus:border-blue-500 transition-colors"
          />
        </div>
      </div>

      {/* Items List / Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
        {isLoading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-400">
            <Loader2 size={24} className="animate-spin text-blue-600" />
            <span className="text-xs font-bold">Çöp kutusu kayıtları yükleniyor...</span>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-16 px-6 flex flex-col items-center justify-center text-center gap-2.5">
            <div className="w-14 h-14 rounded-2xl bg-slate-50 border border-slate-200/80 text-slate-400 flex items-center justify-center">
              <Inbox size={26} />
            </div>
            <h4 className="text-sm font-black text-slate-800">
              {items.length === 0 ? 'Çöp Kutusu Boş' : 'Filtreye Uygun Silinmiş Kayıt Yok'}
            </h4>
            <p className="text-xs text-slate-500 max-w-md">
              {items.length === 0
                ? 'Silinen yazılı analizleri, denemeler, ödevler, kulüpler ve Rahle kayıtları yanlışlıkla silmelere karşı burada güvenle saklanır.'
                : 'Arama kriterinizi veya modül filtresini değiştirerek diğer silinmiş kayıtları görüntüleyebilirsiniz.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-black uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Kayıt Adı</th>
                  <th className="py-3 px-4">Modül</th>
                  <th className="py-3 px-4">Silen Kişi</th>
                  <th className="py-3 px-4">Silinme Tarihi</th>
                  <th className="py-3 px-4 text-right">İşlemler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredItems.map((item) => {
                  const meta = getModuleMeta(item.moduleName);
                  const ModIcon = meta.icon;
                  const isItemBusy = busyId === item.id;
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 leading-snug">
                          {item.title}
                        </div>
                        {item.subtitle && (
                          <div className="text-xs text-slate-500 mt-0.5">
                            {item.subtitle}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold ${meta.badgeClass}`}
                        >
                          <ModIcon size={13} />
                          {item.moduleName}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                          <User size={13} className="text-slate-400" />
                          {item.deletedBy || 'Kullanıcı'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 tabular-nums">
                          <Clock size={13} className="text-slate-400" />
                          {formatDeletedAt(item.deletedAt)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            disabled={Boolean(busyId)}
                            onClick={() => handleRestore(item)}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            {isItemBusy ? (
                              <Loader2 size={13} className="animate-spin" />
                            ) : (
                              <RotateCcw size={13} />
                            )}
                            Geri Yükle
                          </button>

                          {isAdmin && (
                            <button
                              type="button"
                              disabled={Boolean(busyId)}
                              onClick={() => setPermanentDeleteTarget(item)}
                              title="Çöp kutusundan kalıcı olarak sil (geri alınamaz)"
                              className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 size={13} />
                              Kalıcı Sil
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Permanent Delete Confirmation (Admin-only) */}
      <ConfirmModal
        isOpen={Boolean(permanentDeleteTarget)}
        message={
          permanentDeleteTarget
            ? `"${permanentDeleteTarget.title}" kaydını Çöp Kutusu'ndan kalıcı olarak silmek istediğinize emin misiniz? Bu işlem geri alınamaz.`
            : ''
        }
        confirmText="Evet, Kalıcı Sil"
        onConfirm={handlePermanentDelete}
        onCancel={() => setPermanentDeleteTarget(null)}
        isBusy={Boolean(permanentDeleteTarget && busyId === permanentDeleteTarget.id)}
      />
    </div>
  );
};
