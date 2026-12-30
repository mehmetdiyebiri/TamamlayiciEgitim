import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Filter,
  Info,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  BRANCH_PERMISSION_ROWS,
  BranchPermissionKey,
  BranchPermissionsConfig,
  PERMISSION_MODULE_COLUMNS,
  ProjectKey,
  createDefaultBranchPermissionMatrix,
  createEmptyBranchPermissionsConfig,
  getAdvisorClassKeysForUser,
  isAdminRole,
  isStudentRole,
  normalizeTrText,
  resolveUserBranchKey,
} from '../../utils/accessControl';
import {
  fetchBranchPermissionsFresh,
  mergeBranchPermissionsConfig,
  resetBranchPermissionsToDefaults,
  saveBranchPermissions,
} from '../../utils/branchPermissionsService';
import { SaveStatusBadge, type FormSaveStatus } from '../ui/SaveStatusBadge';
import { ConfirmModal } from '../ui/Modals';

interface BranchPermissionsSettingsProps {
  state: any;
  actions: any;
}

type ProjectFilter = 'all' | ProjectKey;
type ViewSection = 'matrix' | 'extras';

const PROJECT_THEME: Record<
  ProjectKey,
  {
    label: string;
    headerBg: string;
    headerText: string;
    border: string;
    pillActive: string;
    pillIdle: string;
    checkBg: string;
    dot: string;
  }
> = {
  arif: {
    label: 'ARİF',
    headerBg: 'bg-blue-50',
    headerText: 'text-blue-800',
    border: 'border-blue-200',
    pillActive: 'bg-blue-600 text-white border-blue-600',
    pillIdle: 'bg-white text-blue-700 border-blue-200 hover:bg-blue-50',
    checkBg: 'bg-blue-600 border-blue-600 text-white',
    dot: 'bg-blue-500',
  },
  alim: {
    label: 'ALİM',
    headerBg: 'bg-emerald-50',
    headerText: 'text-emerald-800',
    border: 'border-emerald-200',
    pillActive: 'bg-emerald-600 text-white border-emerald-600',
    pillIdle: 'bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50',
    checkBg: 'bg-emerald-600 border-emerald-600 text-white',
    dot: 'bg-emerald-500',
  },
  pusula: {
    label: 'PUSULA',
    headerBg: 'bg-purple-50',
    headerText: 'text-purple-800',
    border: 'border-purple-200',
    pillActive: 'bg-purple-600 text-white border-purple-600',
    pillIdle: 'bg-white text-purple-700 border-purple-200 hover:bg-purple-50',
    checkBg: 'bg-purple-600 border-purple-600 text-white',
    dot: 'bg-purple-500',
  },
  rahle: {
    label: 'RAHLE',
    headerBg: 'bg-amber-50',
    headerText: 'text-amber-800',
    border: 'border-amber-200',
    pillActive: 'bg-amber-600 text-white border-amber-600',
    pillIdle: 'bg-white text-amber-800 border-amber-200 hover:bg-amber-50',
    checkBg: 'bg-amber-600 border-amber-600 text-white',
    dot: 'bg-amber-500',
  },
  veli: {
    label: 'VELİ',
    headerBg: 'bg-rose-50',
    headerText: 'text-rose-800',
    border: 'border-rose-200',
    pillActive: 'bg-rose-600 text-white border-rose-600',
    pillIdle: 'bg-white text-rose-700 border-rose-200 hover:bg-rose-50',
    checkBg: 'bg-rose-600 border-rose-600 text-white',
    dot: 'bg-rose-500',
  },
};

const formatDateTimeTr = (iso?: string): string => {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('tr-TR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
};

export const BranchPermissionsSettings: React.FC<BranchPermissionsSettingsProps> = ({
  state,
  actions,
}) => {
  const {
    activeSchoolId = 'default',
    currentUser,
    users = [],
    classes = {},
    classAdvisors = {},
    schools = [],
    branchPermissions,
  } = state;

  const defaultMatrix = useMemo(() => createDefaultBranchPermissionMatrix(), []);
  const columnMetaByKey = useMemo(() => {
    const map = new Map<string, (typeof PERMISSION_MODULE_COLUMNS)[number]>();
    PERMISSION_MODULE_COLUMNS.forEach((col) => map.set(col.permKey, col));
    return map;
  }, []);

  const [draft, setDraft] = useState<BranchPermissionsConfig>(() =>
    mergeBranchPermissionsConfig(branchPermissions)
  );
  const [section, setSection] = useState<ViewSection>('matrix');
  const [projectFilter, setProjectFilter] = useState<ProjectFilter>('all');
  const [branchSearch, setBranchSearch] = useState('');
  const [teacherSearch, setTeacherSearch] = useState('');
  const [selectedTeacherKey, setSelectedTeacherKey] = useState<string>('');
  const [extraProjectFilter, setExtraProjectFilter] = useState<ProjectFilter>('all');
  const [saveStatus, setSaveStatus] = useState<FormSaveStatus>('saved');
  const [isDirty, setIsDirty] = useState(false);
  const [loadingRemote, setLoadingRemote] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  // Sync draft with live Firestore subscription only when not dirty
  useEffect(() => {
    if (!isDirty && branchPermissions) {
      setDraft(mergeBranchPermissionsConfig(branchPermissions));
    }
  }, [branchPermissions, isDirty]);

  // Active projects configured for the school (default: all 4)
  const currentSchool = useMemo(
    () => (schools || []).find((s: any) => s.id === activeSchoolId) || null,
    [schools, activeSchoolId]
  );

  const activeProjects = useMemo<ProjectKey[]>(() => {
    const raw = currentSchool?.activeProjects;
    if (Array.isArray(raw) && raw.length > 0) {
      const valid = raw.filter((p: string): p is ProjectKey =>
        ['arif', 'alim', 'pusula', 'rahle'].includes(p)
      );
      if (valid.length > 0) return valid;
    }
    return ['arif', 'alim', 'pusula', 'rahle'];
  }, [currentSchool]);

  // School teachers (excluding students and admins)
  const schoolTeachers = useMemo(() => {
    return (users || [])
      .filter((u: any) => {
        if (!u) return false;
        if (isStudentRole(u.role) || isAdminRole(u.role)) return false;
        const r = normalizeTrText(u.role);
        if (r === 'parent' || r === 'veli') return false;
        if (u.schoolId && activeSchoolId && u.schoolId !== activeSchoolId) return false;
        return true;
      })
      .map((u: any) => {
        const advisorClasses = getAdvisorClassKeysForUser(u, classAdvisors, classes);
        const branchKey = resolveUserBranchKey(u.branch || '');
        const storageKey = String(u.id || u.username || u.name || '').trim();
        return {
          ...u,
          storageKey,
          branchKey,
          isClassAdvisor: advisorClasses.length > 0,
          advisorClasses,
        };
      })
      .filter((u: any) => Boolean(u.storageKey))
      .sort((a: any, b: any) =>
        String(a.name || a.username || '').localeCompare(String(b.name || b.username || ''), 'tr')
      );
  }, [users, activeSchoolId, classAdvisors, classes]);

  // Count how many teachers match each branch/role row
  const teacherCountByRow = useMemo(() => {
    const counts: Record<string, number> = {};
    BRANCH_PERMISSION_ROWS.forEach((r) => {
      counts[r.key] = 0;
    });
    schoolTeachers.forEach((t: any) => {
      if (t.branchKey && counts[t.branchKey] !== undefined) {
        counts[t.branchKey] += 1;
      }
      if (t.isClassAdvisor) {
        counts.sube_rehber = (counts.sube_rehber || 0) + 1;
      }
    });
    return counts;
  }, [schoolTeachers]);

  // Filtered matrix columns
  const visibleColumns = useMemo(() => {
    return PERMISSION_MODULE_COLUMNS.filter((col) => {
      if (projectFilter !== 'all') return col.project === projectFilter;
      return true;
    });
  }, [projectFilter]);

  const groupedVisibleColumns = useMemo(() => {
    const order: ProjectKey[] = ['arif', 'alim', 'pusula', 'rahle'];
    return order
      .map((proj) => ({
        project: proj,
        columns: visibleColumns.filter((c) => c.project === proj),
      }))
      .filter((g) => g.columns.length > 0);
  }, [visibleColumns]);

  // Filtered branch rows
  const visibleRows = useMemo(() => {
    const q = normalizeTrText(branchSearch);
    if (!q) return BRANCH_PERMISSION_ROWS;
    return BRANCH_PERMISSION_ROWS.filter(
      (r) =>
        normalizeTrText(r.label).includes(q) || normalizeTrText(r.shortHint).includes(q)
    );
  }, [branchSearch]);

  // Count total matrix cells differing from built-in default
  const modifiedCellCount = useMemo(() => {
    let count = 0;
    BRANCH_PERMISSION_ROWS.forEach((row) => {
      PERMISSION_MODULE_COLUMNS.forEach((col) => {
        const defaultVal = Boolean(defaultMatrix[row.key]?.[col.permKey]);
        const currentVal = Boolean(draft.matrix?.[row.key]?.[col.permKey]);
        if (defaultVal !== currentVal) count += 1;
      });
    });
    return count;
  }, [draft.matrix, defaultMatrix]);

  const teachersWithExtrasCount = useMemo(
    () =>
      Object.values(draft.userExtras || {}).filter(
        (list) => Array.isArray(list) && list.length > 0
      ).length,
    [draft.userExtras]
  );

  const totalExtraGrantsCount = useMemo(
    () =>
      Object.values(draft.userExtras || {}).reduce(
        (sum, list) => sum + (Array.isArray(list) ? list.length : 0),
        0
      ),
    [draft.userExtras]
  );

  const mutateDraft = (updater: (prev: BranchPermissionsConfig) => BranchPermissionsConfig) => {
    setDraft((prev) => {
      const next = updater(prev);
      return next;
    });
    setIsDirty(true);
    setSaveStatus('unsaved');
    setStatusMessage(null);
  };

  const handleToggleCell = (rowKey: BranchPermissionKey, permKey: string) => {
    mutateDraft((prev) => {
      const prevRow = prev.matrix?.[rowKey] || { ...(defaultMatrix[rowKey] || {}) };
      const current = Boolean(prevRow[permKey]);
      return {
        ...prev,
        enabled: true,
        matrix: {
          ...prev.matrix,
          [rowKey]: {
            ...prevRow,
            [permKey]: !current,
          },
        },
      };
    });
  };

  const handleSetRowProject = (
    rowKey: BranchPermissionKey,
    targetProject: ProjectKey,
    value: boolean
  ) => {
    mutateDraft((prev) => {
      const prevRow = { ...(defaultMatrix[rowKey] || {}), ...(prev.matrix?.[rowKey] || {}) };
      PERMISSION_MODULE_COLUMNS.filter((c) => c.project === targetProject).forEach((col) => {
        prevRow[col.permKey] = value;
      });
      return {
        ...prev,
        enabled: true,
        matrix: {
          ...prev.matrix,
          [rowKey]: prevRow,
        },
      };
    });
  };

  const handleToggleUserExtra = (teacherKey: string, permKey: string) => {
    if (!teacherKey) return;
    mutateDraft((prev) => {
      const currentList = Array.isArray(prev.userExtras?.[teacherKey])
        ? [...prev.userExtras[teacherKey]]
        : [];
      const exists = currentList.includes(permKey);
      const nextList = exists
        ? currentList.filter((k) => k !== permKey)
        : [...currentList, permKey];
      const nextExtras = { ...(prev.userExtras || {}) };
      if (nextList.length > 0) {
        nextExtras[teacherKey] = nextList;
      } else {
        delete nextExtras[teacherKey];
      }
      return {
        ...prev,
        enabled: true,
        userExtras: nextExtras,
      };
    });
  };

  const handleClearTeacherExtras = (teacherKey: string) => {
    mutateDraft((prev) => {
      const nextExtras = { ...(prev.userExtras || {}) };
      delete nextExtras[teacherKey];
      return {
        ...prev,
        userExtras: nextExtras,
      };
    });
  };

  const handleRefreshFromServer = async () => {
    setLoadingRemote(true);
    setStatusMessage(null);
    try {
      const fresh = await fetchBranchPermissionsFresh(activeSchoolId);
      setDraft(fresh);
      actions?.setBranchPermissions?.(fresh);
      setIsDirty(false);
      setSaveStatus('saved');
      setStatusMessage({
        type: 'info',
        text: 'Yetki matrisi sunucudan güncel haliyle yenilendi.',
      });
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'Sunucudan güncel yetkiler alınamadı.',
      });
    } finally {
      setLoadingRemote(false);
    }
  };

  const handleSave = async () => {
    setSaveStatus('saving');
    setStatusMessage(null);
    try {
      const updatedBy = String(currentUser?.name || currentUser?.username || 'Okul Yöneticisi');
      const hasAnyCustomization = modifiedCellCount > 0 || totalExtraGrantsCount > 0;
      const saved = await saveBranchPermissions(
        activeSchoolId,
        {
          ...draft,
          enabled: hasAnyCustomization,
        },
        updatedBy
      );
      setDraft(saved);
      actions?.setBranchPermissions?.(saved);
      setIsDirty(false);
      setSaveStatus('saved');
      setStatusMessage({
        type: 'success',
        text: hasAnyCustomization
          ? 'Branş ve modül yetkileri kaydedildi. Tüm öğretmen ekranlarında anında geçerli oldu.'
          : 'Varsayılan branş yetkileri aktif edildi ve kaydedildi.',
      });
      actions?.showToast?.('Branş ve modül yetkileri kaydedildi.', 'success');
      actions?.addAuditLog?.(
        'UPDATE_BRANCH_PERMISSIONS',
        'system',
        'branch_permissions',
        'Branş & Modül Yetkileri',
        null,
        null,
        'high',
        `Yetki matrisi güncellendi (${modifiedCellCount} branş hücresi değişikliği, ${totalExtraGrantsCount} kişiye özel ek yetki).`
      );
    } catch (err) {
      console.error('[BranchPermissions] save failed:', err);
      setSaveStatus('error');
      setStatusMessage({
        type: 'error',
        text: 'Yetkiler kaydedilirken bir hata oluştu. Lütfen tekrar deneyin.',
      });
    }
  };

  const handleConfirmResetDefaults = async () => {
    setShowResetModal(false);
    setSaveStatus('saving');
    setStatusMessage(null);
    try {
      const updatedBy = String(currentUser?.name || currentUser?.username || 'Okul Yöneticisi');
      const reset = await resetBranchPermissionsToDefaults(activeSchoolId, updatedBy);
      setDraft(reset);
      actions?.setBranchPermissions?.(reset);
      setIsDirty(false);
      setSaveStatus('saved');
      setStatusMessage({
        type: 'info',
        text: 'Tüm branş ve kişiye özel yetkiler sistemin varsayılan kurallarına sıfırlandı.',
      });
      actions?.showToast?.('Varsayılan yetkilere sıfırlandı.', 'info');
      actions?.addAuditLog?.(
        'RESET_BRANCH_PERMISSIONS',
        'system',
        'branch_permissions',
        'Branş & Modül Yetkileri',
        null,
        null,
        'high',
        'Branş ve modül yetkileri varsayılan sistem kurallarına sıfırlandı.'
      );
    } catch (err) {
      console.error('[BranchPermissions] reset failed:', err);
      setSaveStatus('error');
      setStatusMessage({
        type: 'error',
        text: 'Varsayılanlara sıfırlama sırasında bir hata oluştu.',
      });
    }
  };

  // Helper: check if teacher already has a module via their branch or advisor role in the draft matrix
  const isGrantedByMatrixForTeacher = (teacher: any, permKey: string): boolean => {
    if (!teacher) return false;
    const rows: BranchPermissionKey[] = [];
    if (teacher.branchKey) rows.push(teacher.branchKey);
    if (teacher.isClassAdvisor && !rows.includes('sube_rehber')) rows.push('sube_rehber');
    return rows.some((rk) => Boolean(draft.matrix?.[rk]?.[permKey]));
  };

  const filteredTeachersForSelect = useMemo(() => {
    const q = normalizeTrText(teacherSearch);
    if (!q) return schoolTeachers;
    return schoolTeachers.filter(
      (t: any) =>
        normalizeTrText(t.name).includes(q) ||
        normalizeTrText(t.username).includes(q) ||
        normalizeTrText(t.branch).includes(q)
    );
  }, [schoolTeachers, teacherSearch]);

  const selectedTeacher = useMemo(
    () => schoolTeachers.find((t: any) => t.storageKey === selectedTeacherKey) || null,
    [schoolTeachers, selectedTeacherKey]
  );

  // Auto-select first teacher when switching to extras tab
  useEffect(() => {
    if (section === 'extras' && !selectedTeacherKey && schoolTeachers.length > 0) {
      setSelectedTeacherKey(schoolTeachers[0].storageKey);
    }
  }, [section, selectedTeacherKey, schoolTeachers]);

  const extraEntries = useMemo(() => {
    return Object.entries(draft.userExtras || {})
      .filter(([, list]) => Array.isArray(list) && list.length > 0)
      .map(([key, list]) => {
        const matched = schoolTeachers.find(
          (t: any) =>
            t.storageKey === key ||
            t.id === key ||
            normalizeTrText(t.username) === normalizeTrText(key) ||
            normalizeTrText(t.name) === normalizeTrText(key)
        );
        return {
          key,
          teacher: matched || null,
          displayName: matched?.name || matched?.username || key,
          branchLabel: matched?.branch || 'Tanımsız Branş',
          perms: list,
        };
      })
      .sort((a, b) => a.displayName.localeCompare(b.displayName, 'tr'));
  }, [draft.userExtras, schoolTeachers]);

  const extraVisibleColumns = useMemo(() => {
    return PERMISSION_MODULE_COLUMNS.filter((col) =>
      extraProjectFilter === 'all' ? true : col.project === extraProjectFilter
    );
  }, [extraProjectFilter]);

  return (
    <div className="space-y-5 animate-in fade-in duration-300">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200/80 text-blue-700 flex items-center justify-center shrink-0">
                <ShieldCheck size={20} />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                  Branş &amp; Modül Yetkileri
                </h2>
                <p className="text-xs sm:text-sm text-slate-500">
                  Okulunuzdaki branşların ve sınıf rehber öğretmenlerinin hangi modül sekmelerini görebileceğini özelleştirin.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <SaveStatusBadge status={saveStatus} />

            <button
              type="button"
              onClick={handleRefreshFromServer}
              disabled={loadingRemote || saveStatus === 'saving'}
              aria-label="Sunucudan yenile"
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw size={14} className={loadingRemote ? 'animate-spin' : ''} />
              <span>Yenile</span>
            </button>

            <button
              type="button"
              onClick={() => setShowResetModal(true)}
              disabled={saveStatus === 'saving'}
              className="px-3.5 py-2 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RotateCcw size={14} />
              <span>Varsayılan Yetkilere Sıfırla</span>
            </button>

            <button
              type="button"
              onClick={handleSave}
              disabled={saveStatus === 'saving'}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              <Save size={14} />
              <span>Değişiklikleri Kaydet</span>
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {modifiedCellCount > 0 || totalExtraGrantsCount > 0 ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 border border-blue-200 font-bold">
                <CheckCircle2 size={13} />
                <span>
                  Özelleştirilmiş Matris Aktif ({modifiedCellCount} hücre değişikliği
                  {totalExtraGrantsCount > 0 ? ` · ${totalExtraGrantsCount} ek öğretmen yetkisi` : ''})
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 font-semibold">
                <Info size={13} />
                <span>Varsayılan Sistem Matrisi Kullanılıyor</span>
              </span>
            )}
            <span className="text-slate-500">
              Okul yöneticileri tüm modüllere her zaman tam erişime sahiptir.
            </span>
          </div>
          {draft.updatedAt && (
            <span className="text-[11px] text-slate-400 font-medium">
              Son güncelleme: {formatDateTimeTr(draft.updatedAt)}
              {draft.updatedBy ? ` · ${draft.updatedBy}` : ''}
            </span>
          )}
        </div>

        {statusMessage && (
          <div
            role="status"
            className={`mt-4 px-4 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : statusMessage.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : 'bg-blue-50 border-blue-200 text-blue-800'
            }`}
          >
            {statusMessage.type === 'success' ? (
              <CheckCircle2 size={15} className="shrink-0" />
            ) : statusMessage.type === 'error' ? (
              <AlertCircle size={15} className="shrink-0" />
            ) : (
              <Info size={15} className="shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSection('matrix')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 border transition-all cursor-pointer ${
            section === 'matrix'
              ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <ShieldCheck size={15} />
          <span>Branş Yetki Matrisi</span>
          {modifiedCellCount > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-black tabular-nums ${
                section === 'matrix' ? 'bg-white/20 text-white' : 'bg-blue-100 text-blue-800'
              }`}
            >
              {modifiedCellCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setSection('extras')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 border transition-all cursor-pointer ${
            section === 'extras'
              ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <UserPlus size={15} />
          <span>Kişiye Özel Ek Yetki</span>
          <span
            className={`px-1.5 py-0.5 rounded-md text-[10px] font-black tabular-nums ${
              section === 'extras'
                ? 'bg-white/20 text-white'
                : teachersWithExtrasCount > 0
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-slate-100 text-slate-500'
            }`}
          >
            {teachersWithExtrasCount}
          </span>
        </button>
      </div>

      {/* =================================================================== */}
      {/* SECTION 1: VISUAL PERMISSION MATRIX                                 */}
      {/* =================================================================== */}
      {section === 'matrix' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          {/* Toolbar */}
          <div className="p-4 border-b border-slate-200 bg-slate-50/70 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 mr-1">
                <Filter size={13} />
                Modül:
              </span>
              <button
                type="button"
                onClick={() => setProjectFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                  projectFilter === 'all'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Tümü ({PERMISSION_MODULE_COLUMNS.length})
              </button>
              {(['arif', 'alim', 'pusula', 'rahle'] as ProjectKey[]).map((proj) => {
                const theme = PROJECT_THEME[proj];
                const isSchoolActive = activeProjects.includes(proj);
                const count = PERMISSION_MODULE_COLUMNS.filter((c) => c.project === proj).length;
                return (
                  <button
                    key={proj}
                    type="button"
                    onClick={() => setProjectFilter(proj)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                      projectFilter === proj ? theme.pillActive : theme.pillIdle
                    } ${!isSchoolActive ? 'opacity-60' : ''}`}
                    title={
                      !isSchoolActive
                        ? `${theme.label} bu okulda şu an pasif görünüyor`
                        : `${theme.label} modül sekmelerini filtrele`
                    }
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        projectFilter === proj ? 'bg-white' : theme.dot
                      }`}
                    />
                    <span>
                      {theme.label} ({count})
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-64">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                type="text"
                value={branchSearch}
                onChange={(e) => setBranchSearch(e.target.value)}
                placeholder="Branş ara..."
                aria-label="Branş ara"
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
              />
            </div>
          </div>

          {/* Legend */}
          <div className="px-4 py-2.5 border-b border-slate-100 bg-white flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-md bg-blue-600 text-white inline-flex items-center justify-center">
                  <Check size={11} strokeWidth={3} />
                </span>
                <span>Erişim açık</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-md border border-slate-300 bg-white inline-block" />
                <span>Erişim kapalı</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-md ring-2 ring-amber-400 bg-amber-50/70 inline-block" />
                <span>Varsayılandan farklı ayar</span>
              </span>
            </div>
            <span className="text-slate-400">
              Bir öğretmen hem branş hem de Şube Rehber Öğretmeni ise iki satırın birleşimi (en geniş yetki) uygulanır.
            </span>
          </div>

          {/* Scrollable Matrix Table */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                {/* Group Headers */}
                <tr>
                  <th
                    rowSpan={2}
                    className="sticky left-0 z-20 bg-slate-50 border-b border-r border-slate-200 px-4 py-3 text-left min-w-[230px] max-w-[260px]"
                  >
                    <div className="text-[11px] font-black uppercase tracking-wider text-slate-700">
                      Branş / Rol
                    </div>
                    <div className="text-[10px] font-medium text-slate-400 mt-0.5">
                      {BRANCH_PERMISSION_ROWS.length} satır · {schoolTeachers.length} öğretmen
                    </div>
                  </th>
                  {groupedVisibleColumns.map((group) => {
                    const theme = PROJECT_THEME[group.project];
                    return (
                      <th
                        key={group.project}
                        colSpan={group.columns.length}
                        className={`border-b border-r border-slate-200 px-3 py-2 text-center font-black text-[11px] tracking-wider uppercase ${theme.headerBg} ${theme.headerText}`}
                      >
                        {theme.label}
                      </th>
                    );
                  })}
                </tr>
                {/* Column Headers */}
                <tr>
                  {visibleColumns.map((col) => {
                    const theme = PROJECT_THEME[col.project];
                    return (
                      <th
                        key={col.permKey}
                        title={`${theme.label} — ${col.label}`}
                        className="border-b border-r border-slate-200 bg-slate-50/80 px-2 py-2.5 text-center align-bottom min-w-[78px]"
                      >
                        <div className="text-[11px] font-bold text-slate-700 leading-tight whitespace-nowrap">
                          {col.shortLabel}
                        </div>
                        <div className="text-[9px] font-medium text-slate-400 leading-tight mt-0.5 truncate max-w-[74px] mx-auto">
                          {col.label}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {visibleRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={visibleColumns.length + 1}
                      className="py-10 text-center text-slate-400 text-xs font-medium"
                    >
                      Aramanıza uygun branş bulunamadı.
                    </td>
                  </tr>
                ) : (
                  visibleRows.map((row) => {
                    const teacherCount = teacherCountByRow[row.key] || 0;
                    const rowEnabledCount = visibleColumns.filter((c) =>
                      Boolean(draft.matrix?.[row.key]?.[c.permKey])
                    ).length;

                    return (
                      <tr
                        key={row.key}
                        className={`group transition-colors ${
                          row.isRoleRow
                            ? 'bg-indigo-50/30 hover:bg-indigo-50/60'
                            : 'hover:bg-slate-50/80'
                        }`}
                      >
                        <td
                          className={`sticky left-0 z-10 border-r border-slate-200 px-4 py-3 ${
                            row.isRoleRow
                              ? 'bg-indigo-50/70 group-hover:bg-indigo-50'
                              : 'bg-white group-hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                                <span className="truncate">{row.label}</span>
                                {row.isRoleRow && (
                                  <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[9px] font-black uppercase shrink-0">
                                    Rol
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-slate-400 truncate mt-0.5">
                                {row.shortHint}
                              </div>
                            </div>
                            <div className="flex flex-col items-end shrink-0 gap-0.5">
                              <span
                                className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold tabular-nums"
                                title={`Bu branş/rolde ${teacherCount} öğretmen var`}
                              >
                                {teacherCount} öğr.
                              </span>
                              <span className="text-[9px] font-semibold text-slate-400 tabular-nums">
                                {rowEnabledCount}/{visibleColumns.length}
                              </span>
                            </div>
                          </div>

                          {/* Quick toggle when filtered to a single project */}
                          {projectFilter !== 'all' && (
                            <div className="flex items-center gap-1.5 mt-2">
                              <button
                                type="button"
                                onClick={() => handleSetRowProject(row.key, projectFilter, true)}
                                className="px-1.5 py-0.5 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[9px] font-bold cursor-pointer"
                              >
                                Tümünü Aç
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSetRowProject(row.key, projectFilter, false)}
                                className="px-1.5 py-0.5 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[9px] font-bold cursor-pointer"
                              >
                                Tümünü Kapat
                              </button>
                            </div>
                          )}
                        </td>

                        {visibleColumns.map((col) => {
                          const checked = Boolean(draft.matrix?.[row.key]?.[col.permKey]);
                          const defaultVal = Boolean(defaultMatrix[row.key]?.[col.permKey]);
                          const isModified = checked !== defaultVal;
                          const theme = PROJECT_THEME[col.project];

                          return (
                            <td
                              key={col.permKey}
                              className={`border-r border-slate-100 px-1 py-2 text-center ${
                                isModified ? 'bg-amber-50/50' : ''
                              }`}
                            >
                              <button
                                type="button"
                                role="checkbox"
                                aria-checked={checked}
                                aria-label={`${row.label} branşı için ${theme.label} ${col.label} yetkisini ${
                                  checked ? 'kapat' : 'aç'
                                }`}
                                onClick={() => handleToggleCell(row.key, col.permKey)}
                                title={`${row.label} • ${theme.label} - ${col.label}: ${
                                  checked ? 'Açık' : 'Kapalı'
                                }${isModified ? ' (Varsayılandan farklı)' : ''}`}
                                className={`w-7 h-7 rounded-lg border inline-flex items-center justify-center transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-blue-500 ${
                                  checked
                                    ? `${theme.checkBg} shadow-2xs hover:opacity-90`
                                    : 'bg-white border-slate-300 text-transparent hover:border-slate-400 hover:bg-slate-50'
                                } ${isModified ? 'ring-2 ring-amber-400 ring-offset-1' : ''}`}
                              >
                                <Check size={14} strokeWidth={3} />
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* SECTION 2: PER-TEACHER EXTRA PERMISSIONS                            */}
      {/* =================================================================== */}
      {section === 'extras' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Teacher Picker & Module Toggles */}
          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-black text-slate-900">
                  Öğretmene Özel Ek Modül Yetkisi Ver
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Branşından bağımsız olarak seçtiğiniz öğretmene ekstra modül erişimi açabilirsiniz (ör. Hızlı Okuma veya Pusula Koçluk).
                </p>
              </div>
              <div className="relative w-full sm:w-56">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                />
                <input
                  type="text"
                  value={teacherSearch}
                  onChange={(e) => setTeacherSearch(e.target.value)}
                  placeholder="Öğretmen ara..."
                  aria-label="Öğretmen ara"
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
                />
              </div>
            </div>

            {schoolTeachers.length === 0 ? (
              <div className="py-10 text-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-500">
                Bu okulda henüz tanımlı öğretmen bulunmuyor.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                  <div className="space-y-1">
                    <label
                      htmlFor="branch-perm-teacher-select"
                      className="text-[11px] font-bold uppercase tracking-wider text-slate-500"
                    >
                      Öğretmen Seçin
                    </label>
                    <select
                      id="branch-perm-teacher-select"
                      value={selectedTeacherKey}
                      onChange={(e) => setSelectedTeacherKey(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 cursor-pointer"
                    >
                      {filteredTeachersForSelect.map((t: any) => (
                        <option key={t.storageKey} value={t.storageKey}>
                          {t.name || t.username} — {t.branch || 'Branş Belirtilmemiş'}
                          {t.isClassAdvisor ? ' (Şube Rehber)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {(['all', 'arif', 'alim', 'pusula', 'rahle'] as ProjectFilter[]).map((p) => {
                      const isActive = extraProjectFilter === p;
                      return (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setExtraProjectFilter(p)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {p === 'all' ? 'Tümü' : PROJECT_THEME[p].label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {selectedTeacher && (
                  <div className="space-y-3 pt-2 border-t border-slate-100">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-black text-slate-900">
                          {selectedTeacher.name || selectedTeacher.username}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-semibold text-[11px]">
                          {selectedTeacher.branch || 'Branş Belirtilmemiş'}
                        </span>
                        {selectedTeacher.isClassAdvisor && (
                          <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold text-[11px]">
                            Şube Rehber Öğretmeni
                          </span>
                        )}
                      </div>
                      {(draft.userExtras?.[selectedTeacher.storageKey]?.length || 0) > 0 && (
                        <button
                          type="button"
                          onClick={() => handleClearTeacherExtras(selectedTeacher.storageKey)}
                          className="text-[11px] font-bold text-rose-600 hover:text-rose-700 cursor-pointer"
                        >
                          Ek yetkileri temizle
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
                      {extraVisibleColumns.map((col) => {
                        const theme = PROJECT_THEME[col.project];
                        const grantedByMatrix = isGrantedByMatrixForTeacher(
                          selectedTeacher,
                          col.permKey
                        );
                        const grantedByExtra = Boolean(
                          draft.userExtras?.[selectedTeacher.storageKey]?.includes(col.permKey)
                        );

                        return (
                          <button
                            key={col.permKey}
                            type="button"
                            onClick={() =>
                              !grantedByMatrix &&
                              handleToggleUserExtra(selectedTeacher.storageKey, col.permKey)
                            }
                            disabled={grantedByMatrix}
                            className={`p-3 rounded-xl border text-left transition-all flex items-center justify-between gap-2 ${
                              grantedByMatrix
                                ? 'bg-slate-50 border-slate-200 text-slate-500 cursor-default'
                                : grantedByExtra
                                ? 'bg-emerald-50 border-emerald-400 text-emerald-950 shadow-2xs cursor-pointer'
                                : 'bg-white border-slate-200 text-slate-700 hover:border-blue-300 hover:bg-blue-50/30 cursor-pointer'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${theme.dot}`} />
                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                                  {theme.label}
                                </span>
                              </div>
                              <div className="text-xs font-bold truncate mt-0.5">{col.label}</div>
                              <div className="text-[10px] text-slate-400 mt-0.5">
                                {grantedByMatrix
                                  ? 'Branş / rol ile zaten açık'
                                  : grantedByExtra
                                  ? 'Ek yetki verildi'
                                  : 'Ek yetki vermek için tıkla'}
                              </div>
                            </div>

                            <span
                              className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border ${
                                grantedByMatrix
                                  ? 'bg-slate-200 border-slate-300 text-slate-500'
                                  : grantedByExtra
                                  ? 'bg-emerald-600 border-emerald-600 text-white'
                                  : 'bg-white border-slate-300 text-transparent'
                              }`}
                            >
                              <Check size={13} strokeWidth={3} />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Right: Summary List of Teachers With Extra Grants */}
          <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-3 h-fit">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users size={16} className="text-emerald-600" />
                <h3 className="text-sm font-black text-slate-900">Tanımlı Ek Yetkiler</h3>
              </div>
              <span className="px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-black tabular-nums">
                {extraEntries.length} öğretmen
              </span>
            </div>

            {extraEntries.length === 0 ? (
              <div className="py-8 text-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4">
                <p className="text-xs font-semibold text-slate-600">
                  Henüz kişiye özel ek yetki eklenmemiş.
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Sol panelden bir öğretmen seçip ekstra modül erişimi açabilirsiniz.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {extraEntries.map((entry) => (
                  <div
                    key={entry.key}
                    className="p-3 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => entry.teacher && setSelectedTeacherKey(entry.teacher.storageKey)}
                        className="text-left min-w-0 cursor-pointer"
                      >
                        <div className="text-xs font-black text-slate-900 truncate hover:text-blue-700">
                          {entry.displayName}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">
                          {entry.branchLabel}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleClearTeacherExtras(entry.key)}
                        aria-label={`${entry.displayName} tüm ek yetkilerini kaldır`}
                        className="text-[10px] font-bold text-rose-600 hover:bg-rose-50 px-1.5 py-0.5 rounded cursor-pointer shrink-0"
                      >
                        Temizle
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {entry.perms.map((permKey) => {
                        const meta = columnMetaByKey.get(permKey);
                        const label = meta
                          ? `${PROJECT_THEME[meta.project].label}: ${meta.label}`
                          : permKey;
                        return (
                          <span
                            key={permKey}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-emerald-200 text-emerald-800 text-[10px] font-bold"
                          >
                            <span>{label}</span>
                            <button
                              type="button"
                              onClick={() => handleToggleUserExtra(entry.key, permKey)}
                              aria-label={`${entry.displayName} için ${label} ek yetkisini kaldır`}
                              className="text-emerald-600 hover:text-rose-600 cursor-pointer"
                            >
                              <X size={11} />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Confirm Reset Modal */}
      <ConfirmModal
        isOpen={showResetModal}
        message="Tüm branş yetki matrisi özelleştirmeleri ve kişiye özel ek yetkiler kaldırılarak sistemin varsayılan kurallarına dönülecektir. Devam etmek istiyor musunuz?"
        confirmText="Evet, Sıfırla"
        onConfirm={handleConfirmResetDefaults}
        onCancel={() => setShowResetModal(false)}
      />
    </div>
  );
};
