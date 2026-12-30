import type { PusulaPlanItem, PusulaStudentProfile, PusulaWeeklyPlanSnapshot } from '../types/pusula';

/**
 * Returns an ISO week identifier such as "2026-W50" so weekly plan completion
 * snapshots across the academic year can be tracked without double counting.
 */
export function getCurrentIsoWeekKey(date: Date = new Date()): string {
  const utc = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((utc.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function formatWeekKeyLabel(weekKey: string): string {
  const match = /^(\d{4})-W(\d{2})$/.exec(String(weekKey || '').trim());
  if (!match) return weekKey || 'Aktif Hafta';
  return `${match[1]} · ${parseInt(match[2], 10)}. Hafta`;
}

/**
 * Upserts the current week's task totals/completions into the student's year-round
 * weeklyPlanHistory array. Preserves earlier weeks so teachers updating the weekly
 * plan next week does not erase prior completion history.
 */
export function upsertWeeklyPlanHistory(
  existingHistory: PusulaWeeklyPlanSnapshot[] | undefined,
  weeklyPlan: PusulaPlanItem[] | undefined,
  weekKey: string = getCurrentIsoWeekKey()
): PusulaWeeklyPlanSnapshot[] {
  const base: PusulaWeeklyPlanSnapshot[] = Array.isArray(existingHistory)
    ? existingHistory
        .filter((h) => h && typeof h.weekKey === 'string' && h.totalTasks > 0)
        .map((h) => ({ ...h }))
    : [];

  const items = Array.isArray(weeklyPlan) ? weeklyPlan : [];
  if (items.length === 0) {
    return base;
  }

  const completedTasks = items.filter((i) => Boolean(i.completed)).length;
  const totalTasks = items.length;
  const snapshot: PusulaWeeklyPlanSnapshot = {
    weekKey,
    weekLabel: formatWeekKeyLabel(weekKey),
    totalTasks,
    completedTasks,
    updatedAt: new Date().toISOString(),
  };

  const idx = base.findIndex((h) => h.weekKey === weekKey);
  if (idx >= 0) {
    base[idx] = snapshot;
  } else {
    base.push(snapshot);
  }

  // Sort chronologically and keep up to 52 weeks (full academic year)
  return base
    .sort((a, b) => a.weekKey.localeCompare(b.weekKey))
    .slice(-52);
}

export interface PusulaWeeklyPlanScoreResult {
  scoreOutOf4: number;
  maxScore: 4;
  averagePercent: number;
  trackedWeeksCount: number;
  currentWeekCompleted: number;
  currentWeekTotal: number;
  currentWeekPercent: number;
  history: PusulaWeeklyPlanSnapshot[];
}

/**
 * Calculates the student's Pusula Weekly Study Plan performance score out of 4 points
 * based on the year-round average of weekly task completion notifications ("Tamamladım").
 */
export function computePusulaWeeklyPlanScore(
  profile: Partial<PusulaStudentProfile> | null | undefined
): PusulaWeeklyPlanScoreResult {
  const weeklyPlan = Array.isArray(profile?.weeklyPlan) ? profile!.weeklyPlan : [];
  const currentWeekTotal = weeklyPlan.length;
  const currentWeekCompleted = weeklyPlan.filter((i) => Boolean(i.completed)).length;
  const currentWeekPercent =
    currentWeekTotal > 0 ? Math.round((currentWeekCompleted / currentWeekTotal) * 100) : 0;

  const currentWeekKey = getCurrentIsoWeekKey();
  const mergedHistory = upsertWeeklyPlanHistory(
    profile?.weeklyPlanHistory,
    weeklyPlan,
    currentWeekKey
  ).filter((h) => h.totalTasks > 0);

  if (mergedHistory.length === 0) {
    return {
      scoreOutOf4: 0,
      maxScore: 4,
      averagePercent: 0,
      trackedWeeksCount: 0,
      currentWeekCompleted,
      currentWeekTotal,
      currentWeekPercent,
      history: [],
    };
  }

  const totalRatio = mergedHistory.reduce((acc, snap) => {
    const ratio = snap.totalTasks > 0 ? Math.min(1, Math.max(0, snap.completedTasks / snap.totalTasks)) : 0;
    return acc + ratio;
  }, 0);

  const avgRatio = totalRatio / mergedHistory.length;
  const scoreOutOf4 = Math.min(4, Math.max(0, Math.round(avgRatio * 4 * 100) / 100));
  const averagePercent = Math.round(avgRatio * 100);

  return {
    scoreOutOf4,
    maxScore: 4,
    averagePercent,
    trackedWeeksCount: mergedHistory.length,
    currentWeekCompleted,
    currentWeekTotal,
    currentWeekPercent,
    history: mergedHistory,
  };
}
