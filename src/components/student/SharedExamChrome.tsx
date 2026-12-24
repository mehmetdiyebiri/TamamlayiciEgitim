import React from 'react';
import { CheckCircle2, XCircle, MinusCircle, Clock } from 'lucide-react';

export interface ExamQuestionStripItem {
  index: number;
  label?: string;
  status: 'answered' | 'empty' | 'correct' | 'wrong';
  disabled?: boolean;
}

interface ExamTopBarProps {
  title: string;
  currentNumber: number;
  totalQuestions: number;
  answeredCount: number;
  accent?: 'indigo' | 'blue' | 'emerald';
  rightSlot?: React.ReactNode;
}

export const ExamTopBar: React.FC<ExamTopBarProps> = ({
  title,
  currentNumber,
  totalQuestions,
  answeredCount,
  accent = 'indigo',
  rightSlot,
}) => {
  const safeTotal = Math.max(1, totalQuestions);
  const clampedCurrent = Math.min(Math.max(1, currentNumber), safeTotal);
  const progressPercent = Math.min(100, Math.round((answeredCount / safeTotal) * 100));

  const accentClasses = {
    indigo: {
      label: 'text-indigo-600',
      bar: 'bg-indigo-600',
      pill: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    },
    blue: {
      label: 'text-blue-600',
      bar: 'bg-blue-600',
      pill: 'bg-blue-50 text-blue-700 border-blue-200',
    },
    emerald: {
      label: 'text-emerald-600',
      bar: 'bg-emerald-600',
      pill: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
  }[accent];

  return (
    <div className="space-y-3 pb-4 border-b border-gray-100">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className={`text-[11px] font-black uppercase tracking-wider truncate ${accentClasses.label}`}>
            {title}
          </div>
          <div className="flex flex-wrap items-center gap-2.5 mt-0.5">
            <h3 className="text-base sm:text-lg font-black text-gray-900 tabular-nums">
              Soru {clampedCurrent} / {safeTotal}
            </h3>
            <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-lg border tabular-nums ${accentClasses.pill}`}>
              {answeredCount} / {safeTotal} cevaplandı (%{progressPercent})
            </span>
          </div>
        </div>
        {rightSlot && <div className="flex items-center gap-2.5 shrink-0">{rightSlot}</div>}
      </div>

      {/* Thin top progress bar */}
      <div
        className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden"
        role="progressbar"
        aria-valuenow={progressPercent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`İlerleme yüzde ${progressPercent}`}
      >
        <div
          className={`h-full rounded-full transition-all duration-300 ${accentClasses.bar}`}
          style={{ width: `${Math.max(progressPercent, Math.round((clampedCurrent / safeTotal) * 100) * 0.25)}%` }}
        />
      </div>
    </div>
  );
};

interface ExamQuestionStripProps {
  items: ExamQuestionStripItem[];
  currentIndex: number;
  onSelect: (index: number) => void;
  accent?: 'indigo' | 'blue' | 'emerald';
}

export const ExamQuestionStrip: React.FC<ExamQuestionStripProps> = ({
  items,
  currentIndex,
  onSelect,
  accent = 'indigo',
}) => {
  const activeRing = {
    indigo: 'bg-indigo-600 text-white border-indigo-600 ring-2 ring-indigo-200',
    blue: 'bg-blue-600 text-white border-blue-600 ring-2 ring-blue-200',
    emerald: 'bg-emerald-600 text-white border-emerald-600 ring-2 ring-emerald-200',
  }[accent];

  const answeredCount = items.filter((i) => i.status !== 'empty').length;
  const emptyCount = items.length - answeredCount;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-gray-500">
        <span>Soru Gezgini</span>
        <div className="flex items-center gap-3 tabular-nums">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-100 border border-emerald-300 inline-block" />
            Cevaplanan: <strong className="text-gray-800">{answeredCount}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-gray-100 border border-gray-300 inline-block" />
            Boş: <strong className="text-gray-800">{emptyCount}</strong>
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {items.map((item) => {
          const isCurrent = item.index === currentIndex;
          let cls = 'bg-gray-50 text-gray-500 border-gray-200 hover:bg-gray-100 hover:text-gray-800';
          if (isCurrent) {
            cls = activeRing;
          } else if (item.status === 'correct' || item.status === 'answered') {
            cls = 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100';
          } else if (item.status === 'wrong') {
            cls = 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100';
          }

          return (
            <button
              key={item.index}
              type="button"
              disabled={item.disabled}
              onClick={() => onSelect(item.index)}
              aria-current={isCurrent ? 'step' : undefined}
              title={`Soru ${item.label ?? item.index + 1} (${item.status === 'empty' ? 'Boş' : 'Cevaplandı'})`}
              className={`min-w-[30px] h-[30px] px-1.5 rounded-lg border text-xs font-bold tabular-nums transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${cls}`}
            >
              {item.label ?? item.index + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
};

interface ExamResultSummaryCardProps {
  correctCount: number;
  wrongCount: number;
  emptyCount: number;
  scorePercent?: number;
  timeText?: string;
}

export const ExamResultSummaryCard: React.FC<ExamResultSummaryCardProps> = ({
  correctCount,
  wrongCount,
  emptyCount,
  scorePercent,
  timeText,
}) => {
  const total = correctCount + wrongCount + emptyCount;
  const computedScore =
    typeof scorePercent === 'number'
      ? scorePercent
      : total > 0
      ? Math.round((correctCount / total) * 100)
      : 0;

  return (
    <div className="bg-gray-50/70 border border-gray-200 rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-black uppercase tracking-wider text-gray-500">
          Sınav Sonuç Özeti
        </div>
        <div className="flex items-center gap-3 text-xs font-bold text-gray-600 tabular-nums">
          <span>
            Başarı: <strong className="text-emerald-700">%{computedScore}</strong>
          </span>
          {timeText && (
            <span className="inline-flex items-center gap-1 text-gray-500">
              <Clock size={13} /> {timeText}
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="bg-white border border-emerald-200 rounded-xl p-3.5 sm:p-4">
          <div className="inline-flex items-center justify-center gap-1.5 text-xs font-bold text-emerald-700 mb-1">
            <CheckCircle2 size={15} className="text-emerald-600" />
            <span>Doğru</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-900 tabular-nums">{correctCount}</div>
        </div>

        <div className="bg-white border border-rose-200 rounded-xl p-3.5 sm:p-4">
          <div className="inline-flex items-center justify-center gap-1.5 text-xs font-bold text-rose-700 mb-1">
            <XCircle size={15} className="text-rose-600" />
            <span>Yanlış</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-rose-900 tabular-nums">{wrongCount}</div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-3.5 sm:p-4">
          <div className="inline-flex items-center justify-center gap-1.5 text-xs font-bold text-gray-600 mb-1">
            <MinusCircle size={15} className="text-gray-400" />
            <span>Boş</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-gray-800 tabular-nums">{emptyCount}</div>
        </div>
      </div>
    </div>
  );
};
