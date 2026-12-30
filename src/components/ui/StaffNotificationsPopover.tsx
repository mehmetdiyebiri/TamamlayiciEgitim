import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BookCheck,
  ChevronRight,
  ClipboardCheck,
  MessageSquare,
  CheckCircle2,
} from 'lucide-react';

interface StaffNotificationsPopoverProps {
  activeSchoolId: string;
  tickets: any[];
  assignments: any[];
  hwProgress: Record<string, any>;
  guidanceForms: any[];
  schoolProjects: string[];
  isKuranKursuAdmin?: boolean;
  onNavigateSupport: () => void;
  onNavigateHomework: () => void;
  onNavigateGuidance: () => void;
}

const parseTimestampMs = (val: any): number | null => {
  if (!val) return null;
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isNaN(parsed) ? null : parsed;
  }
  if (typeof val === 'object' && typeof val.seconds === 'number') {
    return val.seconds * 1000;
  }
  return null;
};

export const StaffNotificationsPopover: React.FC<StaffNotificationsPopoverProps> = ({
  activeSchoolId,
  tickets,
  assignments,
  hwProgress,
  guidanceForms,
  schoolProjects,
  isKuranKursuAdmin = false,
  onNavigateSupport,
  onNavigateHomework,
  onNavigateGuidance,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const summary = useMemo(() => {
    const now = Date.now();
    const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const startOfTodayMs = startOfToday.getTime();

    // 1. Pending / Open Support Tickets for this school
    const schoolTickets = (tickets || []).filter(
      (t: any) => t && (!activeSchoolId || t.schoolId === activeSchoolId)
    );
    const openTickets = schoolTickets.filter((t: any) => t.status === 'open');
    const answeredTickets = schoolTickets.filter((t: any) => t.status === 'answered');
    const activeTicketsCount = openTickets.length + answeredTickets.length;
    const latestOpenTicket = [...openTickets, ...answeredTickets].sort((a: any, b: any) => {
      const ta = parseTimestampMs(a.updatedAt || a.createdAt) || 0;
      const tb = parseTimestampMs(b.updatedAt || b.createdAt) || 0;
      return tb - ta;
    })[0];

    // 2. Homework: Active Assignments & Submitted/Completed Progress
    const activeAssignments = (assignments || []).filter((a: any) => {
      if (!a) return false;
      if (!a.dueDate) return true;
      const dueMs = parseTimestampMs(a.dueDate);
      return dueMs === null || dueMs >= startOfTodayMs;
    });

    const progressValues = Object.values(hwProgress || {});
    const completedSubmissions = progressValues.filter((p: any) => Boolean(p?.completed));
    const recentSubmissions = completedSubmissions.filter((p: any) => {
      const ts = parseTimestampMs(p?.completedAt || p?.submittedAt || p?.updatedAt || p?.date);
      return ts !== null && ts >= sevenDaysAgo;
    });

    // 3. Guidance Forms: Filled responses
    const filledGuidance = (guidanceForms || []).filter(Boolean);
    const recentGuidance = filledGuidance.filter((f: any) => {
      const ts = parseTimestampMs(f?.submittedAt || f?.createdAt || f?.date || f?.updatedAt);
      return ts !== null && ts >= sevenDaysAgo;
    });
    const latestGuidance = [...filledGuidance].sort((a: any, b: any) => {
      const ta = parseTimestampMs(a?.submittedAt || a?.createdAt || a?.date) || 0;
      const tb = parseTimestampMs(b?.submittedAt || b?.createdAt || b?.date) || 0;
      return tb - ta;
    })[0];

    const canSeeHomework = !isKuranKursuAdmin && schoolProjects.includes('alim');
    const canSeeGuidance = !isKuranKursuAdmin && schoolProjects.includes('arif');

    const badgeTotal =
      activeTicketsCount +
      (canSeeHomework ? (recentSubmissions.length > 0 ? recentSubmissions.length : activeAssignments.length) : 0) +
      (canSeeGuidance ? (recentGuidance.length > 0 ? recentGuidance.length : 0) : 0);

    return {
      openTicketsCount: openTickets.length,
      answeredTicketsCount: answeredTickets.length,
      activeTicketsCount,
      latestOpenTicketSubject: latestOpenTicket?.subject || '',
      activeAssignmentsCount: activeAssignments.length,
      totalAssignmentsCount: (assignments || []).length,
      completedSubmissionsCount: completedSubmissions.length,
      recentSubmissionsCount: recentSubmissions.length,
      filledGuidanceCount: filledGuidance.length,
      recentGuidanceCount: recentGuidance.length,
      latestGuidanceStudent: latestGuidance?.studentName || '',
      canSeeHomework,
      canSeeGuidance,
      badgeTotal,
    };
  }, [activeSchoolId, tickets, assignments, hwProgress, guidanceForms, schoolProjects, isKuranKursuAdmin]);

  const badgeLabel = summary.badgeTotal > 99 ? '99+' : String(summary.badgeTotal);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Bildirimler ve Bekleyen İşler"
        aria-expanded={open}
        title="Bildirimler & Bekleyen İşler"
        className={`relative w-10 h-10 flex items-center justify-center rounded-full border transition-all cursor-pointer ${
          open
            ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
            : 'bg-gray-50 text-gray-500 hover:text-gray-900 hover:bg-gray-100 border-gray-200'
        }`}
      >
        <Bell size={18} />
        {summary.badgeTotal > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[19px] h-[19px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-black leading-none flex items-center justify-center ring-2 ring-white tabular-nums">
            {badgeLabel}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Bekleyen İşler ve Bildirim Özeti"
          className="absolute right-0 top-full mt-2 w-80 sm:w-96 bg-white border border-gray-200 rounded-2xl shadow-xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        >
          <div className="px-4 py-3 bg-gray-50/90 border-b border-gray-100 flex items-center justify-between">
            <div>
              <h3 className="text-xs font-black text-gray-900 tracking-tight">
                Bekleyen İşler &amp; Bildirim Özeti
              </h3>
              <p className="text-[11px] font-medium text-gray-500 mt-0.5">
                İlgili sekmeye gitmek için bir satıra tıklayın
              </p>
            </div>
            {summary.badgeTotal > 0 ? (
              <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-black tabular-nums">
                {badgeLabel} aktif
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                <CheckCircle2 size={11} /> Güncel
              </span>
            )}
          </div>

          <div className="divide-y divide-gray-100">
            {/* 1. Support Tickets */}
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onNavigateSupport();
              }}
              className="w-full px-4 py-3.5 text-left hover:bg-gray-50 transition-colors flex items-start gap-3 cursor-pointer"
            >
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                  summary.activeTicketsCount > 0
                    ? 'bg-rose-50 text-rose-600 border border-rose-100'
                    : 'bg-gray-100 text-gray-400'
                }`}
              >
                <MessageSquare size={16} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-gray-900">Destek Talepleri</span>
                  {summary.activeTicketsCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-md bg-rose-50 text-rose-700 text-[10px] font-black tabular-nums shrink-0">
                      {summary.activeTicketsCount}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-gray-500 mt-0.5 leading-snug">
                  {summary.activeTicketsCount > 0 ? (
                    <>
                      {summary.openTicketsCount > 0 && `${summary.openTicketsCount} yanıt bekliyor`}
                      {summary.openTicketsCount > 0 && summary.answeredTicketsCount > 0 && ' · '}
                      {summary.answeredTicketsCount > 0 && `${summary.answeredTicketsCount} yanıtlandı`}
                    </>
                  ) : (
                    'Yanıt bekleyen destek talebi yok'
                  )}
                </p>
                {summary.latestOpenTicketSubject && (
                  <p className="text-[10px] font-semibold text-gray-400 truncate mt-0.5">
                    Son: {summary.latestOpenTicketSubject}
                  </p>
                )}
              </div>
              <ChevronRight size={15} className="text-gray-300 shrink-0 self-center" />
            </button>

            {/* 2. Homework & Recent Submissions */}
            {summary.canSeeHomework && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onNavigateHomework();
                }}
                className="w-full px-4 py-3.5 text-left hover:bg-gray-50 transition-colors flex items-start gap-3 cursor-pointer"
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                    summary.activeAssignmentsCount > 0 || summary.recentSubmissionsCount > 0
                      ? 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                      : 'bg-gray-100 text-gray-400'
                  }`}
                >
                  <BookCheck size={16} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-gray-900">Ödevler &amp; Son Teslimler</span>
                    <span className="px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10px] font-black tabular-nums shrink-0">
                      {summary.activeAssignmentsCount} aktif
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-500 mt-0.5 leading-snug tabular-nums">
                    {summary.completedSubmissionsCount > 0 ? (
                      <>
                        {summary.recentSubmissionsCount > 0
                          ? `Son 7 günde ${summary.recentSubmissionsCount} teslim · `
                          : ''}
                        Toplam {summary.completedSubmissionsCount} tamamlanan ödev
                      </>
                    ) : summary.activeAssignmentsCount > 0 ? (
                      `${summary.activeAssignmentsCount} aktif ödev takip bekliyor`
                    ) : (
                      'Aktif ödev veya teslim bulunmuyor'
                    )}
                  </p>
                </div>
                <ChevronRight size={15} className="text-gray-300 shrink-0 self-center" />
              </button>
            )}

            {/* 3. Guidance Forms */}
            {summary.canSeeGuidance && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onNavigateGuidance();
                }}
                className="w-full px-4 py-3.5 text-left hover:bg-gray-50 transition-colors flex items-start gap-3 cursor-pointer"
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                    summary.filledGuidanceCount > 0
                      ? 'bg-blue-50 text-blue-600 border border-blue-100'
                      : 'bg-gray-100 text-gray-400'
                  }`}
                >
                  <ClipboardCheck size={16} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-gray-900">Rehberlik Form Bildirimleri</span>
                    {summary.filledGuidanceCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[10px] font-black tabular-nums shrink-0">
                        {summary.recentGuidanceCount > 0
                          ? `+${summary.recentGuidanceCount} yeni`
                          : `${summary.filledGuidanceCount} yanıt`}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-gray-500 mt-0.5 leading-snug tabular-nums">
                    {summary.filledGuidanceCount > 0 ? (
                      <>
                        {summary.recentGuidanceCount > 0
                          ? `Son 7 günde ${summary.recentGuidanceCount} doldurulan form · `
                          : ''}
                        Toplam {summary.filledGuidanceCount} öğrenci yanıtı
                      </>
                    ) : (
                      'Henüz doldurulmuş rehberlik formu yok'
                    )}
                  </p>
                  {summary.latestGuidanceStudent && (
                    <p className="text-[10px] font-semibold text-gray-400 truncate mt-0.5">
                      Son yanıt: {summary.latestGuidanceStudent}
                    </p>
                  )}
                </div>
                <ChevronRight size={15} className="text-gray-300 shrink-0 self-center" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default StaffNotificationsPopover;
