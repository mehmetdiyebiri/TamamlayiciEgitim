import React from 'react';
import { CheckCircle2, Loader2, AlertCircle, AlertTriangle } from 'lucide-react';

export type FormSaveStatus = 'saved' | 'saving' | 'unsaved' | 'error';

interface SaveStatusBadgeProps {
  status: FormSaveStatus;
  className?: string;
}

export const SaveStatusBadge: React.FC<SaveStatusBadgeProps> = ({
  status,
  className = '',
}) => {
  if (status === 'saving') {
    return (
      <span
        role="status"
        aria-live="polite"
        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200/80 transition-all ${className}`}
      >
        <Loader2 size={13} className="animate-spin shrink-0" />
        <span>Kaydediliyor...</span>
      </span>
    );
  }

  if (status === 'unsaved') {
    return (
      <span
        role="status"
        aria-live="polite"
        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 transition-all ${className}`}
      >
        <AlertCircle size={13} className="text-amber-600 shrink-0" />
        <span>Kaydedilmemiş değişiklik var</span>
      </span>
    );
  }

  if (status === 'error') {
    return (
      <span
        role="status"
        aria-live="polite"
        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 transition-all ${className}`}
      >
        <AlertTriangle size={13} className="text-rose-600 shrink-0" />
        <span>Kaydedilemedi — tekrar deneyin</span>
      </span>
    );
  }

  return (
    <span
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80 transition-all ${className}`}
    >
      <CheckCircle2 size={13} className="text-emerald-600 shrink-0" />
      <span>Kaydedildi</span>
    </span>
  );
};
