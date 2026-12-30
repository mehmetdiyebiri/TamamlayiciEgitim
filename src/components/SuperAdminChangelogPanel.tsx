import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  Check,
  Edit2,
  History,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  CHANGELOG_CATEGORY_META,
  CHANGELOG_MODULE_OPTIONS,
  PROJECT_CHANGELOG_SEED,
  type ChangeLogCategory,
  type ChangeLogEntry,
} from '../data/projectChangelog';
import {
  createCustomChangelogEntry,
  deleteCustomChangelogEntry,
  fetchCustomChangelogEntries,
  updateCustomChangelogEntry,
} from '../utils/changelogService';
import { SkeletonLoader } from './ui/SkeletonLoader';
import { FirebaseSparkQuotaSection } from './FirebaseSparkQuotaSection';

interface SuperAdminChangelogPanelProps {
  currentUser?: any;
  schools?: any[];
  schoolStats?: Record<string, any>;
}

const toLocalDateTimeInput = (iso?: string) => {
  const d = iso ? new Date(iso) : new Date();
  const safe = Number.isNaN(d.getTime()) ? new Date() : d;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${safe.getFullYear()}-${pad(safe.getMonth() + 1)}-${pad(safe.getDate())}T${pad(safe.getHours())}:${pad(safe.getMinutes())}`;
};

const formatDisplayDateTime = (iso: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return iso;
  }
};

const formatDateGroupLabel = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Diğer';
  try {
    return new Intl.DateTimeFormat('tr-TR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(d);
  } catch {
    return iso;
  }
};

export const SuperAdminChangelogPanel: React.FC<SuperAdminChangelogPanelProps> = ({
  currentUser,
  schools = [],
  schoolStats = {},
}) => {
  const [customEntries, setCustomEntries] = useState<ChangeLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ChangeLogCategory>('all');
  const [rangeFilter, setRangeFilter] = useState<'all' | '30d' | '180d'>('180d');

  const [showForm, setShowForm] = useState(false);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [formNotice, setFormNotice] = useState('');

  const [formTitle, setFormTitle] = useState('');
  const [formSummary, setFormSummary] = useState('');
  const [formCategory, setFormCategory] = useState<ChangeLogCategory>('improvement');
  const [formModule, setFormModule] = useState<string>(CHANGELOG_MODULE_OPTIONS[0]);
  const [formVersion, setFormVersion] = useState('');
  const [formDateTime, setFormDateTime] = useState(() => toLocalDateTimeInput());

  const authorDefault = useMemo(
    () => String(currentUser?.name || currentUser?.username || 'Süper Yönetici').trim(),
    [currentUser?.name, currentUser?.username]
  );

  const loadCustomEntries = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setLoadError('');
    try {
      const list = await fetchCustomChangelogEntries();
      setCustomEntries(list);
    } catch (err) {
      console.warn('Changelog fetch failed:', err);
      setLoadError('Özel değişiklik kayıtları şu anda alınamadı; yerleşik son 6 aylık günlük gösteriliyor.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadCustomEntries(false);
  }, [loadCustomEntries]);

  const allEntries = useMemo(() => {
    const map = new Map<string, ChangeLogEntry>();
    for (const item of PROJECT_CHANGELOG_SEED) {
      map.set(item.id, item);
    }
    for (const item of customEntries) {
      map.set(item.id, item);
    }
    return Array.from(map.values()).sort((a, b) => {
      const tA = new Date(a.date).getTime() || 0;
      const tB = new Date(b.date).getTime() || 0;
      return tB - tA;
    });
  }, [customEntries]);

  const nextSuggestedVersion = useMemo(() => {
    const latest = allEntries.find((entry) => entry.version && /^v?\d+\.\d+\.\d+$/i.test(entry.version.trim()));
    if (!latest?.version) return 'v0.1.0';
    const match = latest.version.trim().match(/^(v?)(\d+)\.(\d+)\.(\d+)$/i);
    if (!match) return 'v0.1.0';
    return `${match[1] || 'v'}${match[2]}.${match[3]}.${Number(match[4]) + 1}`;
  }, [allEntries]);

  const stats = useMemo(() => {
    const now = Date.now();
    const day183 = 183 * 24 * 60 * 60 * 1000;
    let last6m = 0;
    let features = 0;
    let improvementsOrSecurity = 0;
    allEntries.forEach((entry) => {
      const ts = new Date(entry.date).getTime() || 0;
      if (now - ts <= day183 && ts <= now + 24 * 60 * 60 * 1000) {
        last6m += 1;
      }
      if (entry.category === 'feature') features += 1;
      if (entry.category === 'improvement' || entry.category === 'security') {
        improvementsOrSecurity += 1;
      }
    });
    return {
      total: allEntries.length,
      last6m,
      features,
      improvementsOrSecurity,
    };
  }, [allEntries]);

  const filteredEntries = useMemo(() => {
    const q = searchTerm.trim().toLocaleLowerCase('tr-TR');
    const now = Date.now();
    const maxAgeMs =
      rangeFilter === '30d'
        ? 31 * 24 * 60 * 60 * 1000
        : rangeFilter === '180d'
        ? 183 * 24 * 60 * 60 * 1000
        : null;

    return allEntries.filter((entry) => {
      if (categoryFilter !== 'all' && entry.category !== categoryFilter) return false;
      if (maxAgeMs !== null) {
        const ts = new Date(entry.date).getTime() || 0;
        if (now - ts > maxAgeMs) return false;
      }
      if (!q) return true;
      const catLabel = CHANGELOG_CATEGORY_META[entry.category]?.label || '';
      const hay = `${entry.title} ${entry.summary} ${entry.module} ${entry.version || ''} ${entry.author || ''} ${catLabel}`.toLocaleLowerCase('tr-TR');
      return hay.includes(q);
    });
  }, [allEntries, searchTerm, categoryFilter, rangeFilter]);

  const groupedByDay = useMemo(() => {
    const groups: Array<{ label: string; items: ChangeLogEntry[] }> = [];
    const indexByLabel = new Map<string, number>();
    filteredEntries.forEach((entry) => {
      const label = formatDateGroupLabel(entry.date);
      const idx = indexByLabel.get(label);
      if (idx === undefined) {
        indexByLabel.set(label, groups.length);
        groups.push({ label, items: [entry] });
      } else {
        groups[idx].items.push(entry);
      }
    });
    return groups;
  }, [filteredEntries]);

  const resetForm = () => {
    setFormTitle('');
    setFormSummary('');
    setFormCategory('improvement');
    setFormModule(CHANGELOG_MODULE_OPTIONS[0]);
    setFormVersion('');
    setFormDateTime(toLocalDateTimeInput());
    setEditingEntryId(null);
    setFormError('');
  };

  const openCreateForm = () => {
    resetForm();
    setShowForm(true);
    setFormNotice('');
  };

  const openEditForm = (entry: ChangeLogEntry) => {
    setEditingEntryId(entry.id);
    setFormTitle(entry.title);
    setFormSummary(entry.summary);
    setFormCategory(entry.category);
    setFormModule(entry.module);
    setFormVersion(entry.version || '');
    setFormDateTime(toLocalDateTimeInput(entry.date));
    setFormError('');
    setFormNotice('');
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormNotice('');

    if (!formTitle.trim()) {
      setFormError('Lütfen kısa ve anlaşılır bir başlık yazın.');
      return;
    }
    if (formSummary.trim().length < 20) {
      setFormError('Lütfen değişikliği açıklayan en az 2-3 cümlelik net bir özet girin.');
      return;
    }

    setSubmitting(true);
    try {
      const parsedDate = formDateTime ? new Date(formDateTime) : new Date();
      const isoDate = Number.isNaN(parsedDate.getTime())
        ? new Date().toISOString()
        : parsedDate.toISOString();

      if (editingEntryId) {
        const updated = await updateCustomChangelogEntry(editingEntryId, {
          date: isoDate,
          title: formTitle,
          summary: formSummary,
          category: formCategory,
          module: formModule,
          version: formVersion,
          author: authorDefault,
        });
        setCustomEntries((prev) => prev.map((item) => (item.id === editingEntryId ? updated : item)));
        setFormNotice('Değişiklik kaydı güncellendi.');
      } else {
        const created = await createCustomChangelogEntry({
          date: isoDate,
          title: formTitle,
          summary: formSummary,
          category: formCategory,
          module: formModule,
          version: formVersion,
          author: authorDefault,
        });
        setCustomEntries((prev) => [created, ...prev]);
        setFormNotice('Yeni değişiklik kaydı günlüğe eklendi.');
      }

      setShowForm(false);
      resetForm();
    } catch (err: any) {
      setFormError(err?.message || 'Kayıt sırasında bir hata oluştu. Lütfen tekrar deneyin.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteCustomChangelogEntry(id);
      setCustomEntries((prev) => prev.filter((item) => item.id !== id));
      setConfirmDeleteId(null);
      setFormNotice('Seçili kayıt günlükten kaldırıldı.');
    } catch {
      setLoadError('Kayıt silinirken bir sorun oluştu. Lütfen yeniden deneyin.');
    }
  };

  if (loading) {
    return (
      <div className="py-6">
        <SkeletonLoader variant="panel" label="Change Log kayıtları yükleniyor" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in">
      {/* Firebase Spark Free Plan Quota & 90-Day Usage Tracking */}
      <FirebaseSparkQuotaSection
        currentUser={currentUser}
        schools={schools}
        schoolStats={schoolStats}
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
            <History size={20} className="text-blue-600" />
            Change Log (Değişiklik Günlüğü)
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Platformda yapılan tüm yeni özellikler, iyileştirmeler, güvenlik güncellemeleri ve düzeltmeler tarih-saat bilgisiyle burada izlenir. Son 6 aylık geçmiş dahildir.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={refreshing}
            onClick={() => void loadCustomEntries(true)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 disabled:opacity-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
          >
            <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
            Yenile
          </button>
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm shadow-blue-200 transition-colors cursor-pointer"
          >
            <Plus size={15} />
            Yeni Kayıt Ekle
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3.5">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Toplam Kayıt</div>
          <div className="text-2xl font-black text-slate-900 mt-1 tabular-nums">{stats.total}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3.5">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Son 6 Ay</div>
          <div className="text-2xl font-black text-blue-600 mt-1 tabular-nums">{stats.last6m}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3.5">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Yeni Özellik</div>
          <div className="text-2xl font-black text-slate-900 mt-1 tabular-nums">{stats.features}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3.5">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">İyileştirme & Güvenlik</div>
          <div className="text-2xl font-black text-emerald-600 mt-1 tabular-nums">{stats.improvementsOrSecurity}</div>
        </div>
      </div>

      {formNotice && (
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-bold text-emerald-800">
          <span className="flex items-center gap-2">
            <Check size={14} className="shrink-0" />
            {formNotice}
          </span>
          <button
            type="button"
            onClick={() => setFormNotice('')}
            className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {loadError && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs font-bold text-amber-800">
          {loadError}
        </div>
      )}

      {/* Add / Edit Entry Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-blue-200 bg-blue-50/40 p-5 space-y-4 animate-in fade-in"
        >
          <div className="flex items-center justify-between">
            <div className="text-sm font-black text-slate-900 flex items-center gap-2">
              <Sparkles size={16} className="text-blue-600" />
              {editingEntryId ? 'Değişiklik Kaydını Düzenle' : 'Yeni Değişiklik / Güncelleme Notu'}
            </div>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-white hover:text-slate-800 transition-colors cursor-pointer"
              aria-label="Formu kapat"
            >
              <X size={16} />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="md:col-span-2">
              <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wide mb-1.5">
                Başlık
              </label>
              <input
                type="text"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="Örn: Veli Panelinde PDF İndirme İyileştirmesi"
                className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-800 outline-none focus:border-blue-500"
                maxLength={140}
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wide mb-1.5">
                Tarih ve Saat
              </label>
              <input
                type="datetime-local"
                value={formDateTime}
                onChange={(e) => setFormDateTime(e.target.value)}
                className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-800 outline-none focus:border-blue-500 tabular-nums"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wide mb-1.5">
                Sürüm (İsteğe Bağlı)
              </label>
              <input
                type="text"
                value={formVersion}
                onChange={(e) => setFormVersion(e.target.value)}
                placeholder={`Örn: ${nextSuggestedVersion}`}
                className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-800 outline-none focus:border-blue-500"
                maxLength={24}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wide mb-1.5">
                Kategori
              </label>
              <select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value as ChangeLogCategory)}
                className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:border-blue-500 cursor-pointer"
              >
                {(Object.keys(CHANGELOG_CATEGORY_META) as ChangeLogCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {CHANGELOG_CATEGORY_META[cat].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wide mb-1.5">
                İlgili Modül
              </label>
              <select
                value={formModule}
                onChange={(e) => setFormModule(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:border-blue-500 cursor-pointer"
              >
                {CHANGELOG_MODULE_OPTIONS.map((mod) => (
                  <option key={mod} value={mod}>
                    {mod}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wide mb-1.5">
              Açıklama (2-3 anlaşılır cümle)
            </label>
            <textarea
              value={formSummary}
              onChange={(e) => setFormSummary(e.target.value)}
              rows={3}
              placeholder="Ne değişti, kimleri etkiliyor ve kullanıcıya nasıl bir kolaylık sağlıyor? 2-3 sade cümleyle yazın..."
              className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-800 outline-none focus:border-blue-500 resize-y"
              maxLength={900}
            />
          </div>

          {formError && (
            <div className="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2">
              {formError}
            </div>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 text-xs font-bold cursor-pointer"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
            >
              {submitting ? 'Kaydediliyor...' : editingEntryId ? 'Değişikliği Güncelle' : 'Günlüğe Kaydet'}
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5 bg-slate-50 border border-slate-200/80 p-3 rounded-2xl">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Başlık, açıklama veya modül ara..."
            className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-800 outline-none focus:border-blue-500"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'all' | ChangeLogCategory)}
          className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:border-blue-500 cursor-pointer"
        >
          <option value="all">Tüm Kategoriler</option>
          {(Object.keys(CHANGELOG_CATEGORY_META) as ChangeLogCategory[]).map((cat) => (
            <option key={cat} value={cat}>
              {CHANGELOG_CATEGORY_META[cat].label}
            </option>
          ))}
        </select>
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shrink-0">
          {[
            { key: '30d', label: 'Son 30 Gün' },
            { key: '180d', label: 'Son 6 Ay' },
            { key: 'all', label: 'Tümü' },
          ].map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setRangeFilter(opt.key as 'all' | '30d' | '180d')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                rangeFilter === opt.key
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Timeline */}
      {groupedByDay.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/60 py-14 text-center space-y-2">
          <History size={30} className="mx-auto text-slate-400" />
          <div className="text-sm font-bold text-slate-800">Filtreye uyan değişiklik kaydı bulunamadı</div>
          <p className="text-xs text-slate-500">Arama terimini, kategoriyi veya tarih aralığını genişletebilirsiniz.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {groupedByDay.map((group) => (
            <div key={group.label} className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-black text-slate-500 uppercase tracking-wider">
                <CalendarClock size={14} className="text-slate-400" />
                <span>{group.label}</span>
                <span className="h-px flex-1 bg-slate-200/80" />
              </div>

              <div className="relative pl-5 space-y-3 before:content-[''] before:absolute before:left-[7px] before:top-3 before:bottom-3 before:w-px before:bg-slate-200">
                {group.items.map((entry) => {
                  const meta = CHANGELOG_CATEGORY_META[entry.category] || CHANGELOG_CATEGORY_META.improvement;
                  const isCustom = entry.source === 'custom';
                  return (
                    <article
                      key={entry.id}
                      className="relative rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 hover:border-slate-300 transition-colors"
                    >
                      <span
                        className={`absolute -left-[18px] top-6 w-2.5 h-2.5 rounded-full ring-4 ring-white ${meta.dotClass}`}
                        aria-hidden="true"
                      />

                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-bold ${meta.badgeClass}`}>
                              {meta.label}
                            </span>
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold">
                              {entry.module}
                            </span>
                            {entry.version && (
                              <span className="text-[11px] font-mono font-bold text-slate-500 bg-slate-50 border border-slate-200 px-1.5 py-0.5 rounded-md">
                                {entry.version}
                              </span>
                            )}
                            {isCustom && (
                              <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded-md">
                                Manuel Kayıt
                              </span>
                            )}
                          </div>

                          <h4 className="text-sm sm:text-[15px] font-bold text-slate-900 leading-snug">
                            {entry.title}
                          </h4>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-[11px] font-semibold text-slate-500 bg-slate-50 border border-slate-200/80 px-2.5 py-1 rounded-lg tabular-nums whitespace-nowrap">
                            {formatDisplayDateTime(entry.date)}
                          </span>

                          {isCustom && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditForm(entry)}
                                title="Kaydı düzenle"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                              >
                                <Edit2 size={14} />
                              </button>
                              {confirmDeleteId === entry.id ? (
                                <div className="flex items-center gap-1 bg-rose-50 border border-rose-200 px-2 py-1 rounded-lg">
                                  <button
                                    type="button"
                                    onClick={() => void handleDelete(entry.id)}
                                    className="text-[11px] font-bold text-rose-700 hover:underline cursor-pointer"
                                  >
                                    Sil
                                  </button>
                                  <span className="text-rose-300">|</span>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                                  >
                                    İptal
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(entry.id)}
                                  title="Kaydı sil"
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                >
                                  <Trash2 size={14} />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed mt-2.5">
                        {entry.summary}
                      </p>

                      {entry.author && (
                        <div className="text-[11px] font-medium text-slate-400 mt-2.5">
                          Kaydeden: <span className="text-slate-600 font-semibold">{entry.author}</span>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
