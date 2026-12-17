import React from 'react';

export type SkeletonVariant = 'panel' | 'list' | 'compact';

interface SkeletonLoaderProps {
  variant?: SkeletonVariant;
  rows?: number;
  className?: string;
  label?: string;
}

export const SkeletonLoader: React.FC<SkeletonLoaderProps> = ({
  variant = 'panel',
  rows = 5,
  className = '',
  label,
}) => {
  if (variant === 'compact') {
    return (
      <div
        role="status"
        aria-label={label || 'Yükleniyor'}
        className={`w-full bg-white rounded-2xl border border-gray-200/80 shadow-sm p-5 animate-pulse ${className}`}
      >
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="space-y-2 flex-1">
            <div className="h-4 w-44 bg-gray-200 rounded-lg" />
            <div className="h-3 w-64 max-w-full bg-gray-100 rounded-md" />
          </div>
          <div className="h-9 w-28 bg-gray-100 rounded-xl shrink-0" />
        </div>
        <div className="space-y-2.5">
          {Array.from({ length: Math.min(rows, 4) }).map((_, i) => (
            <div key={i} className="h-10 w-full bg-gray-100/90 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (variant === 'list') {
    return (
      <div
        role="status"
        aria-label={label || 'Liste yükleniyor'}
        className={`w-full bg-white rounded-2xl border border-gray-200/80 shadow-sm overflow-hidden animate-pulse ${className}`}
      >
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="h-4 w-48 bg-gray-200 rounded-lg" />
            <div className="h-3 w-72 max-w-[65vw] bg-gray-100 rounded-md" />
          </div>
          <div className="h-9 w-36 bg-gray-100 rounded-xl shrink-0 hidden sm:block" />
        </div>
        <div className="divide-y divide-gray-100">
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="px-5 py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-gray-100 shrink-0" />
                <div className="space-y-2 flex-1 min-w-0">
                  <div className="h-3.5 w-48 max-w-[70%] bg-gray-200 rounded-md" />
                  <div className="h-2.5 w-72 max-w-[90%] bg-gray-100 rounded-md" />
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div className="h-7 w-16 bg-gray-100 rounded-lg" />
                <div className="h-7 w-20 bg-gray-100 rounded-lg hidden sm:block" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Default: 'panel' — matches main module/dashboard card layout
  return (
    <div
      role="status"
      aria-label={label || 'Modül yükleniyor'}
      className={`w-full max-w-[1440px] mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5 animate-pulse ${className}`}
    >
      {/* Top header & action bar card */}
      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2.5">
            <div className="h-5 w-56 bg-gray-200 rounded-lg" />
            <div className="h-3 w-80 max-w-[75vw] bg-gray-100 rounded-md" />
          </div>
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-28 bg-gray-100 rounded-xl" />
            <div className="h-9 w-32 bg-gray-200/90 rounded-xl" />
          </div>
        </div>
        <div className="mt-4 pt-4 border-t border-gray-100 flex flex-wrap gap-2">
          <div className="h-9 w-32 bg-gray-200/80 rounded-xl" />
          <div className="h-9 w-36 bg-gray-100 rounded-xl" />
          <div className="h-9 w-28 bg-gray-100 rounded-xl" />
          <div className="h-9 w-32 bg-gray-100 rounded-xl hidden sm:block" />
        </div>
      </div>

      {/* KPI summary cards row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-4 space-y-3"
          >
            <div className="h-3 w-24 bg-gray-100 rounded-md" />
            <div className="h-7 w-28 bg-gray-200 rounded-lg" />
            <div className="h-3 w-36 bg-gray-100 rounded-md" />
          </div>
        ))}
      </div>

      {/* Main content / table card */}
      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between gap-4">
          <div className="h-4 w-44 bg-gray-200 rounded-lg" />
          <div className="h-8 w-44 bg-gray-100 rounded-xl" />
        </div>
        <div className="divide-y divide-gray-100">
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="px-5 py-4 flex items-center justify-between gap-4">
              <div className="space-y-2 flex-1 min-w-0">
                <div className="h-3.5 w-52 max-w-[65%] bg-gray-200 rounded-md" />
                <div className="h-2.5 w-72 max-w-[85%] bg-gray-100 rounded-md" />
              </div>
              <div className="h-7 w-20 bg-gray-100 rounded-lg shrink-0" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
