import React, { useState, useMemo } from 'react';
import {
  Target,
  CheckCircle2,
  AlertTriangle,
  Search,
  Plus,
  Check,
  FileText,
  X
} from 'lucide-react';
import { PusulaExamOutcome } from '../../types/pusula';

export type OutcomeStatusFilter = 'all' | 'critical' | 'moderate' | 'strong';

interface PusulaExamOutcomesTableProps {
  outcomes: PusulaExamOutcome[];
  onAddToWeeklyPlan?: (outcome: PusulaExamOutcome) => void;
  readOnly?: boolean;
  title?: string;
  showSummaryCards?: boolean;
  compact?: boolean;
  initialStatusFilter?: OutcomeStatusFilter;
}

// Helper to map subject name to official SONUÇ BELGESİ category header & display title
function getSubjectMeta(subject: string): {
  categoryLabel: string;
  displayTitle: string;
  order: number;
} {
  const s = (subject || '').trim().toLocaleLowerCase('tr-TR');
  if (s.includes('türkçe') || s.includes('turkce')) {
    return { categoryLabel: 'Sözel (TÜR)', displayTitle: 'Türkçe', order: 1 };
  }
  if (s.includes('sosyal')) {
    return { categoryLabel: 'Sözel (SOS)', displayTitle: 'Sosyal Bilgiler', order: 2 };
  }
  if (s.includes('tarih') || s.includes('inkılap') || s.includes('inkilap')) {
    return { categoryLabel: 'Sözel (TAR)', displayTitle: subject, order: 2 };
  }
  if (s.includes('din')) {
    return { categoryLabel: 'Sözel (DİN)', displayTitle: 'Din K. ve A.B.', order: 3 };
  }
  if (s.includes('ingilizce') || s.includes('yabancı')) {
    return { categoryLabel: 'Sözel (İNG)', displayTitle: 'İngilizce', order: 4 };
  }
  if (s.includes('matematik') || s.includes('mat')) {
    return { categoryLabel: 'Sayısal (MAT)', displayTitle: 'Matematik', order: 5 };
  }
  if (s.includes('fen')) {
    return { categoryLabel: 'Sayısal (FEN)', displayTitle: 'Fen Bilimleri', order: 6 };
  }
  if (s.includes('fizik')) {
    return { categoryLabel: 'Sayısal (FİZ)', displayTitle: 'Fizik', order: 7 };
  }
  if (s.includes('kimya')) {
    return { categoryLabel: 'Sayısal (KİM)', displayTitle: 'Kimya', order: 8 };
  }
  if (s.includes('biyoloji')) {
    return { categoryLabel: 'Sayısal (BİY)', displayTitle: 'Biyoloji', order: 9 };
  }
  return { categoryLabel: `Ders (${subject})`, displayTitle: subject || 'Genel', order: 99 };
}

export const PusulaExamOutcomesTable: React.FC<PusulaExamOutcomesTableProps> = ({
  outcomes = [],
  onAddToWeeklyPlan,
  readOnly = false,
  title = 'Derslere Göre Kazanım Analizi',
  showSummaryCards = true,
  compact = false,
  initialStatusFilter = 'all'
}) => {
  const [selectedSubject, setSelectedSubject] = useState<string>('Hepsi');
  const [statusFilter, setStatusFilter] = useState<OutcomeStatusFilter>(initialStatusFilter);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [addedItems, setAddedItems] = useState<Record<string, boolean>>({});
  const [viewMode, setViewMode] = useState<'summary' | 'questions'>('summary');

  const hasQuestionDetails = useMemo(
    () => outcomes.some(o => o.questionDetails && o.questionDetails.length > 0),
    [outcomes]
  );

  // Sync if parent passes a new initialStatusFilter
  React.useEffect(() => {
    setStatusFilter(initialStatusFilter);
  }, [initialStatusFilter]);

  React.useEffect(() => {
    if (!hasQuestionDetails && viewMode === 'questions') {
      setViewMode('summary');
    }
  }, [hasQuestionDetails, viewMode]);

  // Unique subjects ordered by standard report card sequence
  const availableSubjects = useMemo(() => {
    const subs = Array.from(new Set(outcomes.map(o => o.subject))).filter(Boolean);
    subs.sort((a, b) => getSubjectMeta(a).order - getSubjectMeta(b).order);
    return ['Hepsi', ...subs];
  }, [outcomes]);

  // Overall Statistics
  const stats = useMemo(() => {
    const totalOutcomes = outcomes.length;
    const criticalNeedsReview = outcomes.filter(o => o.successPercent < 50).length;
    const moderateReview = outcomes.filter(o => o.successPercent >= 50 && o.successPercent < 70).length;
    const strongMastered = outcomes.filter(o => o.successPercent >= 70).length;
    const totalQuestions = outcomes.reduce((a, b) => a + (b.totalQuestions || 0), 0);
    const totalCorrect = outcomes.reduce((a, b) => a + (b.correct || 0), 0);
    const totalWrong = outcomes.reduce((a, b) => a + (b.wrong || 0), 0);
    const totalEmpty = outcomes.reduce(
      (a, b) => a + (b.empty !== undefined ? b.empty : Math.max(0, (b.totalQuestions || 0) - (b.correct || 0) - (b.wrong || 0))),
      0
    );
    const avgSuccess = totalQuestions > 0
      ? Math.round((totalCorrect / totalQuestions) * 100)
      : (totalOutcomes > 0 ? Math.round(outcomes.reduce((a, b) => a + (b.successPercent || 0), 0) / totalOutcomes) : 0);

    return {
      totalOutcomes,
      criticalNeedsReview,
      moderateReview,
      strongMastered,
      avgSuccess,
      totalQuestions,
      totalCorrect,
      totalWrong,
      totalEmpty
    };
  }, [outcomes]);

  // Filtered outcomes (subject + status + search)
  const filteredOutcomes = useMemo(() => {
    const q = searchTerm.trim().toLocaleLowerCase('tr-TR');
    return outcomes.filter(item => {
      const matchSub = selectedSubject === 'Hepsi' || item.subject === selectedSubject;
      const matchStatus =
        statusFilter === 'all' ||
        (statusFilter === 'critical' && item.successPercent < 50) ||
        (statusFilter === 'moderate' && item.successPercent >= 50 && item.successPercent < 70) ||
        (statusFilter === 'strong' && item.successPercent >= 70);
      const matchSearch = !q ||
        item.outcome.toLocaleLowerCase('tr-TR').includes(q) ||
        item.subject.toLocaleLowerCase('tr-TR').includes(q);
      return matchSub && matchStatus && matchSearch;
    });
  }, [outcomes, selectedSubject, statusFilter, searchTerm]);

  // Group filtered outcomes by subject in official SONUÇ BELGESİ order
  const groupedBySubject = useMemo(() => {
    const map = new Map<string, PusulaExamOutcome[]>();
    filteredOutcomes.forEach(item => {
      const sub = item.subject || 'Genel';
      if (!map.has(sub)) map.set(sub, []);
      map.get(sub)!.push(item);
    });

    const groups = Array.from(map.entries()).map(([subject, items]) => {
      const meta = getSubjectMeta(subject);
      const totalS = items.reduce((acc, i) => acc + (i.totalQuestions || 0), 0);
      const totalD = items.reduce((acc, i) => acc + (i.correct || 0), 0);
      const totalY = items.reduce((acc, i) => acc + (i.wrong || 0), 0);
      const totalB = items.reduce(
        (acc, i) => acc + (i.empty !== undefined ? i.empty : Math.max(0, (i.totalQuestions || 0) - (i.correct || 0) - (i.wrong || 0))),
        0
      );
      const avgB = totalS > 0 ? Math.round((totalD / totalS) * 100) : 0;

      // Flattened question-by-question rows sorted by question number
      const questionRows: Array<{
        no: number;
        outcome: string;
        dc: string;
        oc: string;
        result: '+' | '-' | 'b';
        sourceOutcome: PusulaExamOutcome;
      }> = [];
      items.forEach(item => {
        (item.questionDetails || []).forEach(qd => {
          questionRows.push({
            no: qd.no,
            outcome: item.outcome,
            dc: qd.dc || '-',
            oc: qd.oc || '',
            result: qd.result,
            sourceOutcome: item
          });
        });
      });
      questionRows.sort((a, b) => a.no - b.no);

      return {
        subject,
        categoryLabel: meta.categoryLabel,
        displayTitle: meta.displayTitle,
        order: meta.order,
        items,
        questionRows,
        totalS,
        totalD,
        totalY,
        totalB,
        avgB
      };
    });

    groups.sort((a, b) => a.order - b.order);
    return groups;
  }, [filteredOutcomes]);

  const handleAddPlan = (outcome: PusulaExamOutcome) => {
    if (onAddToWeeklyPlan) {
      onAddToWeeklyPlan(outcome);
      const key = `${outcome.subject}_${outcome.outcome}`;
      setAddedItems(prev => ({ ...prev, [key]: true }));
      setTimeout(() => {
        setAddedItems(prev => ({ ...prev, [key]: false }));
      }, 3000);
    }
  };

  if (!outcomes || outcomes.length === 0) {
    return (
      <div className="p-8 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-200 space-y-2">
        <Target size={32} className="mx-auto text-gray-300" />
        <div className="font-bold text-gray-700 text-sm">Kazanım Analiz Verisi Bulunamadı</div>
        <p className="text-xs text-gray-500 max-w-md mx-auto">
          Bu deneme sınavı sonucuna ait ders kazanım dökümü eklenmemiş veya PDF&apos;ten okunamamış.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header & Search */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-black text-gray-900 flex items-center gap-2">
            <FileText size={16} className="text-purple-600 shrink-0" />
            <span>{title}</span>
          </h3>
          <p className="text-xs text-gray-500 mt-0.5 tabular-nums">
            {stats.totalOutcomes} kazanım · {stats.totalQuestions} soru · {stats.totalCorrect} doğru · {stats.totalWrong} yanlış
            {stats.totalEmpty > 0 ? ` · ${stats.totalEmpty} boş` : ''} · %{stats.avgSuccess} genel başarı
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end print:hidden">
          {hasQuestionDetails && (
            <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl shrink-0">
              <button
                type="button"
                onClick={() => setViewMode('summary')}
                className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  viewMode === 'summary' ? 'bg-white text-purple-900 shadow-2xs' : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Kazanım Özeti
              </button>
              <button
                type="button"
                onClick={() => setViewMode('questions')}
                className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  viewMode === 'questions' ? 'bg-white text-purple-900 shadow-2xs' : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Soru Bazlı Döküm
              </button>
            </div>
          )}

          <div className="relative flex-1 sm:flex-initial sm:w-60">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Kazanım veya ders ara..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 pl-8 pr-8 py-2 rounded-xl text-xs font-medium text-gray-800 outline-none focus:bg-white focus:border-purple-500 transition-colors"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600 cursor-pointer"
                aria-label="Aramayı temizle"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Clickable Summary / Status Filter Strip */}
      {showSummaryCards && !compact && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 print:hidden">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-purple-50 border-purple-300 ring-1 ring-purple-200'
                : 'bg-white border-gray-200 hover:border-purple-200'
            }`}
          >
            <div className="text-[11px] font-bold text-gray-500">Tüm Kazanımlar</div>
            <div className="text-xl font-black text-gray-900 mt-0.5 tabular-nums">{stats.totalOutcomes}</div>
            <div className="text-[11px] text-purple-700 font-semibold mt-0.5 tabular-nums">
              Genel Başarı: %{stats.avgSuccess}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter(prev => (prev === 'critical' ? 'all' : 'critical'))}
            className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
              statusFilter === 'critical'
                ? 'bg-rose-50 border-rose-300 ring-1 ring-rose-200'
                : 'bg-white border-gray-200 hover:border-rose-200'
            }`}
          >
            <div className="text-[11px] font-bold text-rose-700">Kritik Telafi (&lt;%50)</div>
            <div className="text-xl font-black text-rose-700 mt-0.5 tabular-nums">{stats.criticalNeedsReview}</div>
            <div className="text-[11px] text-gray-500 font-medium mt-0.5">Öncelikli konu tekrarı</div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter(prev => (prev === 'moderate' ? 'all' : 'moderate'))}
            className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
              statusFilter === 'moderate'
                ? 'bg-amber-50 border-amber-300 ring-1 ring-amber-200'
                : 'bg-white border-gray-200 hover:border-amber-200'
            }`}
          >
            <div className="text-[11px] font-bold text-amber-700">Geliştirilmeli (%50–69)</div>
            <div className="text-xl font-black text-amber-700 mt-0.5 tabular-nums">{stats.moderateReview}</div>
            <div className="text-[11px] text-gray-500 font-medium mt-0.5">Pekiştirme sorusu gerekir</div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter(prev => (prev === 'strong' ? 'all' : 'strong'))}
            className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
              statusFilter === 'strong'
                ? 'bg-emerald-50 border-emerald-300 ring-1 ring-emerald-200'
                : 'bg-white border-gray-200 hover:border-emerald-200'
            }`}
          >
            <div className="text-[11px] font-bold text-emerald-700">Güçlü (≥%70)</div>
            <div className="text-xl font-black text-emerald-700 mt-0.5 tabular-nums">{stats.strongMastered}</div>
            <div className="text-[11px] text-gray-500 font-medium mt-0.5">Hedef seviye yakalandı</div>
          </button>
        </div>
      )}

      {/* Filter Row: Subject Pills + Quick Status Pills (when compact or summary hidden) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 print:hidden">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {availableSubjects.map((sub) => {
            const isSelected = selectedSubject === sub;
            const count = sub === 'Hepsi' ? outcomes.length : outcomes.filter(o => o.subject === sub).length;
            return (
              <button
                key={sub}
                type="button"
                onClick={() => setSelectedSubject(sub)}
                className={`min-h-[34px] px-3 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-purple-600 text-white'
                    : 'bg-gray-100 hover:bg-gray-200/80 text-gray-700'
                }`}
              >
                <span>{sub}</span>
                <span className={`text-[11px] tabular-nums ${isSelected ? 'text-purple-100' : 'text-gray-500'}`}>
                  ({count})
                </span>
              </button>
            );
          })}
        </div>

        {(compact || !showSummaryCards) && (
          <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl shrink-0 self-start sm:self-auto">
            {(
              [
                { id: 'all', label: 'Tümü' },
                { id: 'critical', label: 'Eksikler' },
                { id: 'moderate', label: 'Orta' },
                { id: 'strong', label: 'Güçlü' }
              ] as const
            ).map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  statusFilter === tab.id ? 'bg-white text-purple-900 shadow-2xs' : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Clean Single-Elevation Outcomes Table */}
      <div className="border border-gray-200 print:border-2 print:border-gray-900 rounded-2xl print:rounded-none overflow-hidden bg-white">
        {groupedBySubject.length === 0 ? (
          <div className="py-10 px-4 text-center space-y-2">
            <div className="text-sm font-bold text-gray-700">Seçili filtrelere uygun kazanım bulunamadı</div>
            <p className="text-xs text-gray-400">Farklı bir ders veya başarı durumu seçerek tüm kazanımları görebilirsiniz.</p>
            {(selectedSubject !== 'Hepsi' || statusFilter !== 'all' || searchTerm) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedSubject('Hepsi');
                  setStatusFilter('all');
                  setSearchTerm('');
                }}
                className="mt-1 px-3.5 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-bold cursor-pointer"
              >
                Filtreleri Temizle
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-gray-200 print:divide-gray-800">
            {groupedBySubject.map((group) => (
              <div key={group.subject} className="bg-white">
                {/* Clean Subject Group Bar */}
                <div className="bg-gray-50/90 border-b border-gray-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-gray-900">{group.displayTitle}</span>
                    <span className="text-[11px] font-semibold text-gray-400">{group.categoryLabel}</span>
                  </div>
                  <div className="text-xs font-semibold text-gray-600 tabular-nums">
                    {group.totalS} Soru · <span className="text-emerald-700 font-bold">{group.totalD} D</span> ·{' '}
                    <span className="text-rose-700 font-bold">{group.totalY} Y</span>
                    {group.totalB > 0 && (
                      <>
                        {' '}· <span className="text-gray-500 font-bold">{group.totalB} B</span>
                      </>
                    )}{' '}
                    · <span className="text-purple-700 font-black">%{group.avgB}</span>
                  </div>
                </div>

                {/* Subject Table: Question-by-Question OR Aggregated Summary */}
                <div className="overflow-auto max-h-[60vh] print:max-h-none print:overflow-visible">
                  {viewMode === 'questions' && group.questionRows.length > 0 ? (
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-gray-100 bg-white text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                          <th className="sticky top-0 left-0 z-20 bg-white py-2.5 px-3 text-center w-14 min-w-[56px] border-r border-gray-100 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.06),inset_0_-1px_0_0_#f3f4f6]">Soru</th>
                          <th className="sticky top-0 z-10 bg-white py-2.5 px-4 min-w-[200px] shadow-[inset_0_-1px_0_0_#f3f4f6]">Kazanım</th>
                          <th className="sticky top-0 z-10 bg-white py-2.5 px-2 text-center w-12 shadow-[inset_0_-1px_0_0_#f3f4f6]" title="Doğru Cevap">DC</th>
                          <th className="sticky top-0 z-10 bg-white py-2.5 px-2 text-center w-12 shadow-[inset_0_-1px_0_0_#f3f4f6]" title="Öğrenci Cevabı">ÖC</th>
                          <th className="sticky top-0 z-10 bg-white py-2.5 px-3 text-center w-20 whitespace-nowrap shadow-[inset_0_-1px_0_0_#f3f4f6]">Sonuç</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {group.questionRows.map((qr, idx) => (
                          <tr
                            key={`${group.subject}_q_${qr.no}_${idx}`}
                            className="group bg-white even:bg-gray-50 hover:bg-purple-50 transition-colors"
                          >
                            <td className="sticky left-0 z-[5] bg-white group-even:bg-gray-50 group-hover:bg-purple-50 py-2 px-3 text-center font-bold text-gray-600 tabular-nums border-r border-gray-100 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.06)] transition-colors">
                              {qr.no}
                            </td>
                            <td className="py-2 px-4 font-medium text-gray-800 leading-snug">
                              {qr.outcome}
                            </td>
                            <td className="py-2 px-2 text-center font-bold text-gray-700 font-mono">
                              {qr.dc}
                            </td>
                            <td className="py-2 px-2 text-center font-bold font-mono text-gray-700">
                              {qr.oc || <span className="text-gray-300">-</span>}
                            </td>
                            <td className="py-2 px-3 text-center">
                              {qr.result === '+' ? (
                                <span className="inline-flex items-center justify-center min-w-12 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-black text-[11px]">
                                  + Doğru
                                </span>
                              ) : qr.result === '-' ? (
                                <span className="inline-flex items-center justify-center min-w-12 px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 font-black text-[11px]">
                                  - Yanlış
                                </span>
                              ) : (
                                <span className="inline-flex items-center justify-center min-w-12 px-2 py-0.5 rounded-md bg-gray-100 text-gray-600 font-bold text-[11px]">
                                  Boş
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-gray-100 bg-white text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                          <th className="sticky top-0 left-0 z-20 bg-white py-2.5 px-4 min-w-[200px] sm:min-w-[260px] border-r border-gray-100 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.06),inset_0_-1px_0_0_#f3f4f6]">Kazanım</th>
                          <th className="sticky top-0 z-10 bg-white py-2.5 px-2 text-center w-12 shadow-[inset_0_-1px_0_0_#f3f4f6]" title="Soru Sayısı">S</th>
                          <th className="sticky top-0 z-10 bg-white py-2.5 px-2 text-center w-12 text-emerald-700 shadow-[inset_0_-1px_0_0_#f3f4f6]" title="Doğru Sayısı">D</th>
                          <th className="sticky top-0 z-10 bg-white py-2.5 px-2 text-center w-12 text-rose-700 shadow-[inset_0_-1px_0_0_#f3f4f6]" title="Yanlış Sayısı">Y</th>
                          {stats.totalEmpty > 0 && (
                            <th className="sticky top-0 z-10 bg-white py-2.5 px-2 text-center w-12 text-gray-500 shadow-[inset_0_-1px_0_0_#f3f4f6]" title="Boş Sayısı">B</th>
                          )}
                          <th className="sticky top-0 z-10 bg-white py-2.5 px-2 text-center w-16 shadow-[inset_0_-1px_0_0_#f3f4f6]" title="Başarı Yüzdesi">B%</th>
                          {!compact && (
                            <th className="sticky top-0 z-10 bg-white py-2.5 px-3 text-center w-28 hidden md:table-cell shadow-[inset_0_-1px_0_0_#f3f4f6]">Durum</th>
                          )}
                          {!readOnly && onAddToWeeklyPlan && !compact && (
                            <th className="sticky top-0 z-10 bg-white py-2.5 px-3 text-right w-32 print:hidden whitespace-nowrap shadow-[inset_0_-1px_0_0_#f3f4f6]">Haftalık Plan</th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {group.items.map((item, idx) => {
                          const key = `${item.subject}_${item.outcome}`;
                          const isAdded = !!addedItems[key];
                          const is100 = item.successPercent === 100;
                          const isStrong = item.successPercent >= 70;
                          const isModerate = item.successPercent >= 50 && item.successPercent < 70;
                          const emptyVal =
                            item.empty !== undefined
                              ? item.empty
                              : Math.max(0, (item.totalQuestions || 0) - (item.correct || 0) - (item.wrong || 0));

                          return (
                            <tr
                              key={`${item.subject}_${idx}`}
                              className="group bg-white even:bg-gray-50 hover:bg-purple-50 transition-colors"
                            >
                              <td className="sticky left-0 z-[5] bg-white group-even:bg-gray-50 group-hover:bg-purple-50 py-2.5 px-4 font-medium text-gray-800 leading-snug border-r border-gray-100 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.06)] transition-colors">
                                <div>{item.outcome}</div>
                                {item.questionDetails && item.questionDetails.length > 0 && (
                                  <div className="flex flex-wrap items-center gap-1 mt-1">
                                    {item.questionDetails.map(qd => (
                                      <span
                                        key={qd.no}
                                        title={
                                          qd.result === '+'
                                            ? `Soru ${qd.no}: Doğru (${qd.dc || ''})`
                                            : qd.result === '-'
                                              ? `Soru ${qd.no}: Yanlış (Doğru: ${qd.dc || '-'}, İşaretlenen: ${qd.oc || '-'})`
                                              : `Soru ${qd.no}: Boş (Doğru: ${qd.dc || '-'})`
                                        }
                                        className={`inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[10px] font-bold tabular-nums ${
                                          qd.result === '+'
                                            ? 'bg-emerald-50 text-emerald-700'
                                            : qd.result === '-'
                                              ? 'bg-rose-50 text-rose-700'
                                              : 'bg-gray-100 text-gray-600'
                                        }`}
                                      >
                                        S{qd.no} {qd.result === '+' ? '+' : qd.result === '-' ? '-' : '○'}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </td>
                              <td className="py-2.5 px-2 text-center font-semibold text-gray-700 tabular-nums">
                                {item.totalQuestions}
                              </td>
                              <td className="py-2.5 px-2 text-center font-bold text-emerald-700 tabular-nums">
                                {item.correct}
                              </td>
                              <td className="py-2.5 px-2 text-center font-bold text-rose-700 tabular-nums">
                                {item.wrong}
                              </td>
                              {stats.totalEmpty > 0 && (
                                <td className="py-2.5 px-2 text-center font-semibold text-gray-500 tabular-nums">
                                  {emptyVal}
                                </td>
                              )}
                              <td className="py-2.5 px-2 text-center font-black tabular-nums">
                                <span
                                  className={`inline-block min-w-10 px-1.5 py-0.5 rounded-md text-[11px] ${
                                    isStrong
                                      ? 'text-emerald-800 bg-emerald-50'
                                      : isModerate
                                        ? 'text-amber-800 bg-amber-50'
                                        : 'text-rose-800 bg-rose-50'
                                  }`}
                                >
                                  %{item.successPercent}
                                </span>
                              </td>
                              {!compact && (
                                <td className="py-2.5 px-3 text-center whitespace-nowrap hidden md:table-cell">
                                  {is100 ? (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                                      <CheckCircle2 size={12} /> Tam
                                    </span>
                                  ) : isStrong ? (
                                    <span className="text-[11px] font-semibold text-emerald-700">Güçlü</span>
                                  ) : isModerate ? (
                                    <span className="text-[11px] font-semibold text-amber-700">Geliştirilmeli</span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700">
                                      <AlertTriangle size={12} /> Telafi
                                    </span>
                                  )}
                                </td>
                              )}
                              {!readOnly && onAddToWeeklyPlan && !compact && (
                                <td className="py-2.5 px-3 text-right whitespace-nowrap print:hidden">
                                  <button
                                    type="button"
                                    onClick={() => handleAddPlan(item)}
                                    className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer inline-flex items-center justify-center gap-1 ${
                                      isAdded
                                        ? 'bg-emerald-600 text-white'
                                        : 'bg-white hover:bg-purple-50 text-purple-700 border border-purple-200'
                                    }`}
                                    title="Bu kazanımı öğrencinin haftalık çalışma planına ekle"
                                  >
                                    {isAdded ? (
                                      <>
                                        <Check size={12} /> Eklendi
                                      </>
                                    ) : (
                                      <>
                                        <Plus size={12} /> Plana Ekle
                                      </>
                                    )}
                                  </button>
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
