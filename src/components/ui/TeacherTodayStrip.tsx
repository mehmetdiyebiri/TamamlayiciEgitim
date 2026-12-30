import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookCheck,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  ShieldAlert,
  TableProperties,
  X,
} from 'lucide-react';
import { collection, doc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { doesGuidanceAssignmentApplyToStudent } from '../../lib/utils';
import { getCachedCollection, getCachedDoc } from '../../utils/firestoreCache';
import { getVeriGirisCollectionName, getMondayOfDate, type VeriGirisTabId } from '../../utils/veriGirisService';
import { getWeekLessonCount } from '../../utils/rahleAnalytics';
import { findStudentRahleProfile } from '../../utils/rahleData';
import type { RahleStudentProfile } from '../../types/rahle';
import { canStaffAccessTab, type UserAccessContext } from '../../utils/accessControl';

interface TeacherTodayStripProps {
  currentUser: any;
  userAccess: UserAccessContext;
  activeSchoolId: string;
  activeProject: string | null;
  schoolProjects: string[];
  isSpecialEducation?: boolean;
  isKuranKursuAdmin?: boolean;
  assignments: any[];
  hwProgress: Record<string, any>;
  guidanceAssignments: any[];
  guidanceForms: any[];
  users: any[];
  classes: Record<string, string[]>;
  rahleClasses: Record<string, string[]>;
  rahleFilteredClasses: Record<string, string[]>;
  onNavigateHomework: (subTab: 'reports' | 'new') => void;
  onNavigateVeriGiris: () => void;
  onNavigateGuidance: () => void;
  onNavigateRahleRisk: () => void;
  className?: string;
}

const ALL_VERI_GIRIS_TABLES: VeriGirisTabId[] = [
  'temiz_sinif',
  'beceri',
  'tutum',
  'belge_ilgi',
  'okuma_konusma',
  'ogretmen_gorusleri',
  'rehberlik_anket',
  'haftalik_okuma',
];

const getTodayKey = () => {
  const now = new Date();
  const tzOffset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - tzOffset).toISOString().split('T')[0];
};

const isDocMeaningfullyFilled = (data: any, currentWeekKey: string): boolean => {
  if (!data || typeof data !== 'object') return false;
  if (data.tableType === 'temiz_sinif') {
    if (data.weekKey && data.weekKey !== currentWeekKey) return false;
    const scores = data.scores || {};
    return Object.values(scores).some(
      (clsMap: any) =>
        clsMap &&
        typeof clsMap === 'object' &&
        Object.values(clsMap).some(
          (dayMap: any) => dayMap && typeof dayMap === 'object' && Object.keys(dayMap).length > 0
        )
    );
  }
  const rows = data.rows || {};
  return Object.values(rows).some((row: any) => {
    if (!row || typeof row !== 'object') return false;
    return Object.entries(row).some(([k, v]) => {
      if (['studentId', 'studentNo', 'studentName', 'updatedAt', 'updatedByName', 'updatedByBranch'].includes(k)) {
        return false;
      }
      if (typeof v === 'string') return v.trim().length > 0;
      if (typeof v === 'number') return true;
      if (v && typeof v === 'object') {
        return Object.values(v).some((sub) => (typeof sub === 'string' ? sub.trim().length > 0 : sub !== null && sub !== undefined));
      }
      return false;
    });
  });
};

export const TeacherTodayStrip: React.FC<TeacherTodayStripProps> = ({
  currentUser,
  userAccess,
  activeSchoolId,
  activeProject,
  schoolProjects = [],
  isSpecialEducation = false,
  isKuranKursuAdmin = false,
  assignments = [],
  hwProgress = {},
  guidanceAssignments = [],
  guidanceForms = [],
  users = [],
  classes = {},
  rahleClasses = {},
  rahleFilteredClasses = {},
  onNavigateHomework,
  onNavigateVeriGiris,
  onNavigateGuidance,
  onNavigateRahleRisk,
  className = '',
}) => {
  const todayKey = useMemo(() => getTodayKey(), []);
  const dismissStorageKey = useMemo(
    () => `teacher_today_strip_hidden_${currentUser?.id || currentUser?.username || 'staff'}_${todayKey}`,
    [currentUser?.id, currentUser?.username, todayKey]
  );

  const [isDismissed, setIsDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(dismissStorageKey) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      setIsDismissed(localStorage.getItem(dismissStorageKey) === '1');
    } catch {
      setIsDismissed(false);
    }
  }, [dismissStorageKey]);

  const handleToggleDismiss = (hide: boolean) => {
    setIsDismissed(hide);
    try {
      if (hide) localStorage.setItem(dismissStorageKey, '1');
      else localStorage.removeItem(dismissStorageKey);
    } catch {}
  };

  const canSeeHomework = !isKuranKursuAdmin && !isSpecialEducation && schoolProjects.includes('alim');
  const canSeeVeriGiris = !isKuranKursuAdmin && schoolProjects.includes('arif') && canStaffAccessTab('arif', 'veri_giris', userAccess);
  const canSeeGuidance = !isKuranKursuAdmin && schoolProjects.includes('arif') && canStaffAccessTab('arif', 'guidance', userAccess);
  const canSeeRahle = schoolProjects.includes('rahle');

  // Lightweight cached check for missing Veri Giriş tables
  const [missingVeriGirisCount, setMissingVeriGirisCount] = useState<number | null>(null);
  useEffect(() => {
    if (!canSeeVeriGiris || !activeSchoolId) {
      setMissingVeriGirisCount(null);
      return;
    }
    let cancelled = false;
    const colName = getVeriGirisCollectionName(activeSchoolId);
    const currentWeekKey = getMondayOfDate();

    getCachedCollection(colName, collection(db, colName))
      .then(({ items }) => {
        if (cancelled) return;
        const filledSet = new Set<VeriGirisTabId>();
        const isAdvisorScoped = userAccess.isClassAdvisor && !userAccess.isAdmin && userAccess.advisorClasses.length > 0;
        const allowedClsNorm = new Set(
          (userAccess.advisorClasses || []).map((c) => c.replace(/_/g, '').trim().toLocaleUpperCase('tr-TR'))
        );

        items.forEach(({ data }) => {
          if (!data || !ALL_VERI_GIRIS_TABLES.includes(data.tableType)) return;
          if (
            isAdvisorScoped &&
            data.tableType !== 'temiz_sinif' &&
            data.className
          ) {
            const normCls = String(data.className).replace(/_/g, '').trim().toLocaleUpperCase('tr-TR');
            if (!allowedClsNorm.has(normCls)) return;
          }
          if (isDocMeaningfullyFilled(data, currentWeekKey)) {
            filledSet.add(data.tableType as VeriGirisTabId);
          }
        });
        setMissingVeriGirisCount(Math.max(0, ALL_VERI_GIRIS_TABLES.length - filledSet.size));
      })
      .catch(() => {
        if (!cancelled) setMissingVeriGirisCount(null);
      });

    return () => {
      cancelled = true;
    };
  }, [canSeeVeriGiris, activeSchoolId, userAccess.isAdmin, userAccess.isClassAdvisor, userAccess.advisorClasses]);

  // Lightweight cached check for Rahle high-risk students this week
  const [rahleHighRiskCount, setRahleHighRiskCount] = useState<number | null>(null);
  const rahleStudentEntries = useMemo(() => {
    const entries: Array<{ studentName: string; className: string }> = [];
    const seen = new Set<string>();
    const sourceClasses = Object.keys(rahleFilteredClasses || {}).length > 0 ? rahleFilteredClasses : rahleClasses;
    Object.entries(sourceClasses || {}).forEach(([cls, list]) => {
      if (!Array.isArray(list)) return;
      list.forEach((stu) => {
        if (!stu || seen.has(stu)) return;
        seen.add(stu);
        entries.push({ studentName: stu, className: cls });
      });
    });
    return entries;
  }, [rahleFilteredClasses, rahleClasses]);

  useEffect(() => {
    if (!canSeeRahle || !activeSchoolId || rahleStudentEntries.length === 0) {
      setRahleHighRiskCount(canSeeRahle ? 0 : null);
      return;
    }
    let cancelled = false;
    const schoolKey = activeSchoolId || 'default';
    const perStudentColName = schoolKey === 'default' ? 'rahle_profiles' : `rahle_profiles_${schoolKey}`;

    Promise.all([
      getCachedCollection(perStudentColName, collection(db, perStudentColName)).catch(() => ({ items: [] })),
      getCachedDoc(`rahle_hafizlik/${schoolKey}`, doc(db, 'rahle_hafizlik', schoolKey)).catch(() => ({ exists: false, data: null })),
    ]).then(([colRes, legacyRes]) => {
      if (cancelled) return;
      const merged: Record<string, RahleStudentProfile> = {};
      if (legacyRes?.exists && legacyRes.data?.profiles) {
        Object.entries(legacyRes.data.profiles).forEach(([k, v]: [string, any]) => {
          if (v) merged[k] = v as RahleStudentProfile;
        });
      }
      (colRes?.items || []).forEach(({ id, data }: any) => {
        if (data && data.studentName) {
          merged[id] = data as RahleStudentProfile;
        }
      });

      let highRisk = 0;
      rahleStudentEntries.forEach(({ studentName, className }) => {
        const profile = findStudentRahleProfile(merged, className, studentName);
        if (!profile) {
          highRisk += 1;
          return;
        }
        const weekInfo = getWeekLessonCount(profile, todayKey);
        if (weekInfo.status.level === 'yuksek_risk') {
          highRisk += 1;
        }
      });
      setRahleHighRiskCount(highRisk);
    });

    return () => {
      cancelled = true;
    };
  }, [canSeeRahle, activeSchoolId, rahleStudentEntries, todayKey]);

  // Synchronous metrics: pending homework reports & unanswered guidance forms
  const liveSummary = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const startOfTodayMs = startOfToday.getTime();
    const sevenDaysAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;

    // 1. Homework reports
    const progressVals = Object.values(hwProgress || {});
    const completedTotal = progressVals.filter((p: any) => Boolean(p?.completed)).length;
    const recentCompleted = progressVals.filter((p: any) => {
      if (!p?.completed) return false;
      const raw = p?.completedAt || p?.submittedAt || p?.updatedAt || p?.date;
      if (!raw) return false;
      const ts =
        typeof raw === 'number'
          ? raw
          : typeof raw === 'string'
          ? Date.parse(raw)
          : typeof raw?.seconds === 'number'
          ? raw.seconds * 1000
          : NaN;
      return !Number.isNaN(ts) && ts >= sevenDaysAgoMs;
    }).length;
    const activeAssignmentsCount = (assignments || []).filter((a: any) => {
      if (!a) return false;
      if (!a.dueDate) return true;
      const dueMs = Date.parse(a.dueDate);
      return Number.isNaN(dueMs) || dueMs >= startOfTodayMs;
    }).length;

    // 2. Unanswered guidance forms (scoped to advisor classes for non-admin class advisors)
    let unansweredGuidanceStudents = 0;
    let totalGuidanceAssigned = 0;
    if (canSeeGuidance && Array.isArray(guidanceAssignments) && guidanceAssignments.length > 0) {
      const studentUsers = (users || []).filter(
        (u: any) => u && (u.role === 'student' || u.role === 'öğrenci')
      );
      const isAdvisorScoped =
        userAccess.isClassAdvisor &&
        !userAccess.isAdmin &&
        !userAccess.isGuidanceCounselor &&
        userAccess.advisorClasses.length > 0;
      const advisorSet = new Set(
        (userAccess.advisorClasses || []).map((c) => c.replace(/_/g, '').trim().toLocaleUpperCase('tr-TR'))
      );

      const scopedStudents = isAdvisorScoped
        ? studentUsers.filter((s: any) => {
            const cls = String(s.className || s.class || '').replace(/_/g, '').trim().toLocaleUpperCase('tr-TR');
            return advisorSet.has(cls);
          })
        : studentUsers;

      const missingPairs = new Set<string>();
      const allPairs = new Set<string>();
      guidanceAssignments.forEach((asgn: any) => {
        if (!asgn?.formId) return;
        scopedStudents.forEach((stu: any) => {
          if (!doesGuidanceAssignmentApplyToStudent(asgn, stu)) return;
          const pairKey = `${stu.id}__${asgn.formId}`;
          allPairs.add(pairKey);
          const hasResponse = (guidanceForms || []).some(
            (f: any) => f && f.studentId === stu.id && f.formType === asgn.formId
          );
          if (!hasResponse) {
            missingPairs.add(pairKey);
          }
        });
      });
      totalGuidanceAssigned = allPairs.size;
      unansweredGuidanceStudents = missingPairs.size;
    }

    return {
      completedTotal,
      recentCompleted,
      activeAssignmentsCount,
      unansweredGuidanceStudents,
      totalGuidanceAssigned,
    };
  }, [assignments, hwProgress, guidanceAssignments, guidanceForms, users, canSeeGuidance, userAccess]);

  const cards = useMemo(() => {
    const list: Array<{
      key: string;
      label: string;
      countText: string;
      hasAttention: boolean;
      sub: string;
      icon: React.ElementType;
      accent: 'emerald' | 'blue' | 'indigo' | 'rose';
      onClick: () => void;
    }> = [];

    if (canSeeHomework) {
      const reportCount = liveSummary.recentCompleted > 0 ? liveSummary.recentCompleted : liveSummary.activeAssignmentsCount;
      const hasPending = reportCount > 0;
      list.push({
        key: 'homework',
        label: 'Ödev Raporları',
        countText: String(reportCount),
        hasAttention: hasPending,
        sub:
          liveSummary.recentCompleted > 0
            ? `Son 7 günde teslim (${liveSummary.completedTotal} toplam)`
            : liveSummary.activeAssignmentsCount > 0
            ? 'Aktif ödev takip bekliyor'
            : 'Bekleyen rapor yok',
        icon: BookCheck,
        accent: 'emerald',
        onClick: () => onNavigateHomework(liveSummary.completedTotal > 0 ? 'reports' : 'new'),
      });
    }

    if (canSeeVeriGiris) {
      const missing = missingVeriGirisCount;
      const hasPending = typeof missing === 'number' && missing > 0;
      list.push({
        key: 'veri_giris',
        label: 'Eksik Veri Girişi',
        countText: missing === null ? '—' : `${missing}/${ALL_VERI_GIRIS_TABLES.length}`,
        hasAttention: hasPending,
        sub:
          missing === null
            ? 'Kontrol ediliyor'
            : missing === 0
            ? 'Tüm tablolar güncel'
            : `${missing} tablo doldurulmadı`,
        icon: TableProperties,
        accent: 'blue',
        onClick: onNavigateVeriGiris,
      });
    }

    if (canSeeGuidance) {
      const unanswered = liveSummary.unansweredGuidanceStudents;
      const hasPending = unanswered > 0;
      list.push({
        key: 'guidance',
        label: 'Yanıtsız Rehberlik',
        countText: String(unanswered),
        hasAttention: hasPending,
        sub:
          unanswered > 0
            ? `${unanswered} atanmış form yanıtlanmadı`
            : liveSummary.totalGuidanceAssigned > 0
            ? 'Tüm formlar tamamlandı'
            : 'Aktif atama yok',
        icon: ClipboardCheck,
        accent: 'indigo',
        onClick: onNavigateGuidance,
      });
    }

    if (canSeeRahle && rahleHighRiskCount !== null) {
      const hasPending = rahleHighRiskCount > 0;
      list.push({
        key: 'rahle_risk',
        label: 'Rahle Yüksek Risk',
        countText: String(rahleHighRiskCount),
        hasAttention: hasPending,
        sub:
          rahleHighRiskCount > 0
            ? 'Haftalık ≤ 2 ders veren öğrenci'
            : rahleStudentEntries.length > 0
            ? 'Yüksek riskli öğrenci yok'
            : 'Hafızlık öğrencisi bulunmuyor',
        icon: ShieldAlert,
        accent: 'rose',
        onClick: onNavigateRahleRisk,
      });
    }

    return list;
  }, [
    canSeeHomework,
    canSeeVeriGiris,
    canSeeGuidance,
    canSeeRahle,
    liveSummary,
    missingVeriGirisCount,
    rahleHighRiskCount,
    rahleStudentEntries.length,
    onNavigateHomework,
    onNavigateVeriGiris,
    onNavigateGuidance,
    onNavigateRahleRisk,
  ]);

  if (cards.length === 0) return null;

  const totalAttentionCount =
    (canSeeHomework && (liveSummary.recentCompleted > 0 || liveSummary.activeAssignmentsCount > 0) ? 1 : 0) +
    (canSeeVeriGiris && (missingVeriGirisCount || 0) > 0 ? 1 : 0) +
    (canSeeGuidance && liveSummary.unansweredGuidanceStudents > 0 ? 1 : 0) +
    (canSeeRahle && (rahleHighRiskCount || 0) > 0 ? 1 : 0);

  if (isDismissed) {
    return (
      <div className={`flex justify-end ${className}`}>
        <button
          type="button"
          onClick={() => handleToggleDismiss(false)}
          aria-label="Bugün Özetim şeridini tekrar göster"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-gray-200 hover:border-gray-300 text-xs font-bold text-gray-600 hover:text-gray-900 shadow-2xs transition-all cursor-pointer"
        >
          <Eye size={13} aria-hidden="true" />
          <span>Bugün Özetim</span>
          {totalAttentionCount > 0 && (
            <span className="min-w-[18px] h-[18px] px-1 rounded-md bg-blue-600 text-white text-[10px] font-black tabular-nums flex items-center justify-center">
              {totalAttentionCount}
            </span>
          )}
        </button>
      </div>
    );
  }

  const firstName = (currentUser?.name || currentUser?.username || 'Hocam')
    .replace(/^(Öğr\.|Öğrt\.)\s*/i, '')
    .split(' ')[0];

  const headerAccent =
    activeProject === 'alim'
      ? { iconBg: 'bg-emerald-50 text-emerald-600', badge: 'bg-emerald-600' }
      : activeProject === 'pusula'
      ? { iconBg: 'bg-purple-50 text-purple-600', badge: 'bg-purple-600' }
      : activeProject === 'rahle'
      ? { iconBg: 'bg-amber-50 text-amber-700', badge: 'bg-amber-600' }
      : { iconBg: 'bg-blue-50 text-blue-600', badge: 'bg-blue-600' };

  const gridColsClass =
    cards.length === 1
      ? 'sm:grid-cols-1'
      : cards.length === 2
      ? 'sm:grid-cols-2'
      : cards.length === 3
      ? 'sm:grid-cols-3'
      : 'sm:grid-cols-2 xl:grid-cols-4';

  return (
    <section
      aria-label="Öğretmen Bugün Özetim"
      className={`bg-white border border-gray-200 rounded-2xl p-3.5 sm:p-4 shadow-xs ${className}`}
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${headerAccent.iconBg}`}>
              {totalAttentionCount > 0 ? <Calendar size={18} aria-hidden="true" /> : <CheckCircle2 size={18} aria-hidden="true" />}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-black text-gray-900 tracking-tight whitespace-nowrap">
                  Bugün Özetim
                </h2>
                {totalAttentionCount > 0 ? (
                  <span className={`text-[10px] font-black tabular-nums px-1.5 py-0.5 rounded-md text-white ${headerAccent.badge}`}>
                    {totalAttentionCount} başlık
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <CheckCircle2 size={10} aria-hidden="true" /> Güncel
                  </span>
                )}
              </div>
              <p className="text-[11px] font-medium text-gray-500 truncate">
                {firstName}, bekleyen işlemlerine tek tıkla geçebilirsin.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleToggleDismiss(true)}
            aria-label="Bugün Özetim şeridini kapat"
            title="Bugün için gizle"
            className="lg:hidden w-8 h-8 rounded-lg border border-gray-200 text-gray-400 hover:text-gray-700 hover:bg-gray-50 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>

        <div className={`grid grid-cols-1 ${gridColsClass} gap-2 flex-1`}>
          {cards.map((item) => {
            const Icon = item.icon;
            const toneStyles = {
              emerald: item.hasAttention
                ? 'bg-emerald-50/75 border-emerald-200 hover:border-emerald-400 text-emerald-950'
                : 'bg-gray-50/70 border-gray-200 hover:border-gray-300 text-gray-600',
              blue: item.hasAttention
                ? 'bg-blue-50/75 border-blue-200 hover:border-blue-400 text-blue-950'
                : 'bg-gray-50/70 border-gray-200 hover:border-gray-300 text-gray-600',
              indigo: item.hasAttention
                ? 'bg-indigo-50/75 border-indigo-200 hover:border-indigo-400 text-indigo-950'
                : 'bg-gray-50/70 border-gray-200 hover:border-gray-300 text-gray-600',
              rose: item.hasAttention
                ? 'bg-rose-50/75 border-rose-200 hover:border-rose-400 text-rose-950'
                : 'bg-gray-50/70 border-gray-200 hover:border-gray-300 text-gray-600',
            }[item.accent];
            const badgeStyles = {
              emerald: item.hasAttention ? 'bg-emerald-600 text-white' : 'bg-gray-200 text-gray-600',
              blue: item.hasAttention ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-600',
              indigo: item.hasAttention ? 'bg-indigo-600 text-white' : 'bg-gray-200 text-gray-600',
              rose: item.hasAttention ? 'bg-rose-600 text-white' : 'bg-gray-200 text-gray-600',
            }[item.accent];
            const iconStyles = {
              emerald: item.hasAttention ? 'text-emerald-600' : 'text-gray-400',
              blue: item.hasAttention ? 'text-blue-600' : 'text-gray-400',
              indigo: item.hasAttention ? 'text-indigo-600' : 'text-gray-400',
              rose: item.hasAttention ? 'text-rose-600' : 'text-gray-400',
            }[item.accent];

            return (
              <button
                key={item.key}
                type="button"
                onClick={item.onClick}
                className={`group text-left px-3 py-2 rounded-xl border transition-all flex items-center justify-between gap-2 cursor-pointer ${toneStyles}`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Icon size={16} className={`shrink-0 ${iconStyles}`} aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate">{item.label}</div>
                    <div className="text-[11px] font-medium opacity-80 truncate">{item.sub}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <span className={`min-w-[26px] h-6 px-1.5 rounded-lg text-[11px] font-black tabular-nums flex items-center justify-center ${badgeStyles}`}>
                    {item.countText}
                  </span>
                  <ArrowRight size={13} className="opacity-50 group-hover:translate-x-0.5 group-hover:opacity-100 transition-all" aria-hidden="true" />
                </div>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => handleToggleDismiss(true)}
          aria-label="Bugün Özetim şeridini kapat"
          title="Bugün için gizle"
          className="hidden lg:flex w-8 h-8 rounded-lg border border-gray-200 text-gray-400 hover:text-gray-700 hover:bg-gray-50 items-center justify-center transition-colors shrink-0 cursor-pointer"
        >
          <X size={15} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
};
