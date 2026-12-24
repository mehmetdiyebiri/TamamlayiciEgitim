import React from 'react';

export type EmptyStateAccent = 'blue' | 'emerald' | 'purple' | 'amber' | 'slate';

export interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  actionIcon?: React.ReactNode;
  accent?: EmptyStateAccent;
  compact?: boolean;
  className?: string;
}

const ACCENT_MAP: Record<
  EmptyStateAccent,
  {
    iconBox: string;
    button: string;
  }
> = {
  blue: {
    iconBox: 'bg-blue-50 text-blue-600 border-blue-100',
    button: 'bg-blue-600 hover:bg-blue-700 text-white',
  },
  emerald: {
    iconBox: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    button: 'bg-emerald-600 hover:bg-emerald-700 text-white',
  },
  purple: {
    iconBox: 'bg-purple-50 text-purple-600 border-purple-100',
    button: 'bg-purple-600 hover:bg-purple-700 text-white',
  },
  amber: {
    iconBox: 'bg-amber-50 text-amber-600 border-amber-100',
    button: 'bg-amber-600 hover:bg-amber-700 text-white',
  },
  slate: {
    iconBox: 'bg-slate-100 text-slate-500 border-slate-200/80',
    button: 'bg-slate-800 hover:bg-slate-900 text-white',
  },
};

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  actionIcon,
  accent = 'slate',
  compact = false,
  className = '',
}) => {
  const palette = ACCENT_MAP[accent] || ACCENT_MAP.slate;

  return (
    <div
      className={`flex flex-col items-center justify-center text-center rounded-2xl border border-dashed border-slate-200/90 bg-slate-50/70 ${
        compact ? 'px-4 py-6' : 'px-6 py-10 sm:py-12'
      } ${className}`}
    >
      <div
        className={`${
          compact ? 'w-10 h-10 rounded-xl mb-2.5' : 'w-12 h-12 rounded-2xl mb-3.5'
        } border flex items-center justify-center shrink-0 ${palette.iconBox}`}
      >
        {icon}
      </div>

      <h4
        className={`${
          compact ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'
        } font-bold text-slate-800 tracking-tight`}
      >
        {title}
      </h4>

      {description && (
        <p
          className={`${
            compact ? 'text-[11px] mt-1 max-w-xs' : 'text-xs sm:text-sm mt-1.5 max-w-md'
          } font-medium text-slate-500 leading-relaxed`}
        >
          {description}
        </p>
      )}

      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className={`mt-4 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer active:scale-[0.98] ${palette.button}`}
        >
          {actionIcon}
          <span>{actionLabel}</span>
        </button>
      )}
    </div>
  );
};
