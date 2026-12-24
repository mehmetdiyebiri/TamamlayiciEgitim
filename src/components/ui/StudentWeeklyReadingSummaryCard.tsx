import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Target, TrendingUp } from 'lucide-react';
import { formatClassLabel, isSameStudent } from '../../lib/utils';
import {
  HaftalikOkumaDoc,
  HaftalikOkumaStudentRow,
  computeHaftalikOkumaStats,
  fetchStudentHaftalikOkumaDoc,
  getStudentRowKey,
  parseReadingCellValue,
} from '../../utils/veriGirisService';

interface StudentWeeklyReadingSummaryCardProps {
  schoolId: string;
  studentName: string;
  className: string;
  classesMap?: Record<string, string[]>;
  compact?: boolean;
}

export const StudentWeeklyReadingSummaryCard: React.FC<StudentWeeklyReadingSummaryCardProps> = ({
  schoolId,
  studentName,
  className,
  classesMap,
  compact = false,
}) => {
  const [docData, setDocData] = useState<HaftalikOkumaDoc | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let cancelled = false;
    if (!className || !studentName) {
      setDocData(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    fetchStudentHaftalikOkumaDoc(schoolId || 'default', className, classesMap)
      .then((res) => {
        if (!cancelled) {
          setDocData(res);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [schoolId, className, studentName, classesMap]);

  const summary = useMemo(() => {
    if (!docData || !Array.isArray(docData.weeks) || docData.weeks.length === 0) {
      return null;
    }

    const targetPages = docData.weeklyTargetPages > 0 ? docData.weeklyTargetPages : 50;
    const rows = docData.rows || {};

    // Find student row by normalized key or fuzzy isSameStudent match
    const directKey = getStudentRowKey(studentName);
    let studentRow: HaftalikOkumaStudentRow | null = rows[directKey] || null;
    if (!studentRow) {
      for (const candidate of Object.values(rows)) {
        if (candidate?.studentName && isSameStudent(candidate.studentName, studentName)) {
          studentRow = candidate;
          break;
        }
      }
    }

    const weekItems = docData.weeks.map((wk) => {
      const parsed = parseReadingCellValue(studentRow?.entries?.[wk], targetPages);
      return { week: wk, parsed };
    });

    const numericPages = weekItems
      .map((w) => w.parsed.pages)
      .filter((p): p is number => p !== null);
    const totalPages = numericPages.reduce((a, b) => a + b, 0);
    const studentAvg =
      numericPages.length > 0
        ? Math.round((totalPages / numericPages.length) * 10) / 10
        : null;
    const absentGCount = weekItems.filter((w) => w.parsed.isAbsentG).length;
    const belowCount = weekItems.filter((w) => w.parsed.isBelowTarget && !w.parsed.isAbsentG).length;

    // Resolve class student list for class average
    const normCls = String(className || '').replace(/[\s_/-]+/g, '').toLocaleLowerCase('tr-TR');
    let classStudentList: string[] = [];
    if (classesMap) {
      const matchedKey = Object.keys(classesMap).find(
        (k) => k.replace(/[\s_/-]+/g, '').toLocaleLowerCase('tr-TR') === normCls
      );
      if (matchedKey && Array.isArray(classesMap[matchedKey])) {
        classStudentList = classesMap[matchedKey];
      }
    }
    if (classStudentList.length === 0) {
      classStudentList = Object.values(rows)
        .map((r) => r.studentName)
        .filter(Boolean);
    }

    const classStats = computeHaftalikOkumaStats(
      classStudentList,
      docData.weeks,
      rows,
      targetPages
    );

    const hasAnyStudentEntry = weekItems.some((w) => !w.parsed.isEmpty);

    return {
      targetPages,
      weekItems,
      totalPages,
      studentAvg,
      absentGCount,
      belowCount,
      classOverallAvg: classStats.classOverallAverage,
      hasAnyStudentEntry,
    };
  }, [docData, studentName, className, classesMap]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-gray-100 bg-gray-50/50 p-4 animate-pulse">
        <div className="h-4 w-48 bg-gray-200 rounded mb-3" />
        <div className="grid grid-cols-3 gap-2.5">
          <div className="h-14 bg-gray-200/70 rounded-xl" />
          <div className="h-14 bg-gray-200/70 rounded-xl" />
          <div className="h-14 bg-gray-200/70 rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border border-blue-100/90 bg-gradient-to-br from-blue-50/35 via-white to-white ${
        compact ? 'p-4' : 'p-5'
      }`}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap mb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shrink-0">
            <BookOpen size={16} />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-gray-900 leading-tight">
              Haftalık Okuma Takip Özeti
            </h3>
            <p className="text-[11px] font-medium text-gray-500">
              {formatClassLabel(className)} sınıfı haftalık kitap okuma çizelgesi (salt okunur)
            </p>
          </div>
        </div>
        {summary && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-100 text-[11px] font-bold tabular-nums">
            <Target size={12} />
            Hedef: {summary.targetPages} sayfa/hafta
          </span>
        )}
      </div>

      {!summary || !summary.hasAnyStudentEntry ? (
        <div className="rounded-xl border border-dashed border-gray-200 bg-white/80 p-4 text-center text-xs font-medium text-gray-500">
          Henüz haftalık okuma çizelgesine kayıt girilmemiş. Öğretmeniniz veri girdiğinde haftalık sayfa özetiniz burada otomatik görünür.
        </div>
      ) : (
        <div className="space-y-3.5">
          {/* 3 Stat Tiles */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-white border border-gray-200/80 px-3.5 py-2.5">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400">
                Toplam Okunan
              </div>
              <div className="mt-0.5 text-lg font-extrabold text-gray-900 tabular-nums">
                {summary.totalPages.toLocaleString('tr-TR')}{' '}
                <span className="text-xs font-semibold text-gray-400">sayfa</span>
              </div>
            </div>

            <div className="rounded-xl bg-white border border-gray-200/80 px-3.5 py-2.5">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400">
                Haftalık Ortalamam
              </div>
              <div className="mt-0.5 flex items-baseline gap-1.5 tabular-nums">
                <span
                  className={`text-lg font-extrabold ${
                    summary.studentAvg !== null && summary.studentAvg >= summary.targetPages
                      ? 'text-emerald-700'
                      : 'text-rose-600'
                  }`}
                >
                  {summary.studentAvg !== null ? summary.studentAvg : '—'}
                </span>
                <span className="text-xs font-semibold text-gray-400">sayfa</span>
              </div>
            </div>

            <div className="rounded-xl bg-white border border-gray-200/80 px-3.5 py-2.5">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 flex items-center gap-1">
                <TrendingUp size={11} className="text-blue-600" />
                Sınıf Ortalaması
              </div>
              <div className="mt-0.5 text-lg font-extrabold text-blue-700 tabular-nums">
                {summary.classOverallAvg !== null ? summary.classOverallAvg : '—'}{' '}
                <span className="text-xs font-semibold text-gray-400">sayfa</span>
              </div>
            </div>
          </div>

          {/* Weekly History Chips */}
          <div>
            <div className="text-[11px] font-bold text-gray-500 mb-2 flex items-center justify-between">
              <span>Haftalık Sayfa Kayıtları</span>
              {(summary.absentGCount > 0 || summary.belowCount > 0) && (
                <span className="text-[10px] font-bold text-rose-600">
                  {summary.belowCount > 0 ? `${summary.belowCount} hedef altı` : ''}
                  {summary.belowCount > 0 && summary.absentGCount > 0 ? ' • ' : ''}
                  {summary.absentGCount > 0 ? `${summary.absentGCount} G (gelmedi)` : ''}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {summary.weekItems.map(({ week, parsed }) => {
                const badgeClass = parsed.isEmpty
                  ? 'bg-gray-50 border-gray-200 text-gray-400'
                  : parsed.isAbsentG || parsed.isBelowTarget
                  ? 'bg-rose-50 border-rose-200 text-rose-700'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700';

                return (
                  <div
                    key={week}
                    className={`rounded-xl border px-3 py-1.5 text-center min-w-[82px] ${badgeClass}`}
                  >
                    <div className="text-[10px] font-bold opacity-75 tabular-nums">{week}</div>
                    <div className="text-xs font-extrabold tabular-nums mt-0.5">
                      {parsed.isEmpty
                        ? '—'
                        : parsed.isAbsentG
                        ? 'G'
                        : `${parsed.pages} syf`}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
