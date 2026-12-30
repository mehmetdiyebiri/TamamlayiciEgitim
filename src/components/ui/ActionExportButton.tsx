import React, { useState } from 'react';
import { FileDown, FileSpreadsheet, Printer, Loader2 } from 'lucide-react';

interface ActionExportButtonProps {
  onClick: () => void | Promise<void>;
  loading?: boolean;
  disabled?: boolean;
  label?: string;
  loadingLabel?: string;
  title?: string;
  className?: string;
  iconSize?: number;
}

export const PdfExportButton: React.FC<ActionExportButtonProps> = ({
  onClick,
  loading: controlledLoading,
  disabled = false,
  label = 'PDF İndir',
  loadingLabel = 'Hazırlanıyor...',
  title = 'PDF olarak indir',
  className = 'inline-flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer',
  iconSize = 15,
}) => {
  const [internalLoading, setInternalLoading] = useState(false);
  const isBusy = Boolean(controlledLoading || internalLoading);

  const handleClick = async () => {
    if (isBusy || disabled) return;
    try {
      const result = onClick();
      if (result && typeof (result as Promise<void>).then === 'function') {
        setInternalLoading(true);
        await result;
      }
    } finally {
      setInternalLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled || isBusy}
      title={title}
      aria-busy={isBusy}
      className={`${className} disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap`}
    >
      {isBusy ? <Loader2 size={iconSize} className="animate-spin shrink-0" /> : <FileDown size={iconSize} className="shrink-0" />}
      <span>{isBusy ? loadingLabel : label}</span>
    </button>
  );
};

export const ExcelExportButton: React.FC<ActionExportButtonProps> = ({
  onClick,
  loading: controlledLoading,
  disabled = false,
  label = 'Excel İndir',
  loadingLabel = 'Hazırlanıyor...',
  title = 'Excel (.xlsx) olarak indir',
  className = 'inline-flex items-center justify-center gap-2 px-4 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold transition-all cursor-pointer',
  iconSize = 15,
}) => {
  const [internalLoading, setInternalLoading] = useState(false);
  const isBusy = Boolean(controlledLoading || internalLoading);

  const handleClick = async () => {
    if (isBusy || disabled) return;
    try {
      const result = onClick();
      if (result && typeof (result as Promise<void>).then === 'function') {
        setInternalLoading(true);
        await result;
      }
    } finally {
      setInternalLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled || isBusy}
      title={title}
      aria-busy={isBusy}
      className={`${className} disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap`}
    >
      {isBusy ? (
        <Loader2 size={iconSize} className="animate-spin shrink-0" />
      ) : (
        <FileSpreadsheet size={iconSize} className="shrink-0" />
      )}
      <span>{isBusy ? loadingLabel : label}</span>
    </button>
  );
};

export const PrintButton: React.FC<ActionExportButtonProps> = ({
  onClick,
  loading: controlledLoading,
  disabled = false,
  label = 'Yazdır',
  loadingLabel = 'Hazırlanıyor...',
  title = 'Yazdır',
  className = 'inline-flex items-center justify-center gap-2 px-4 py-2 bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 rounded-xl text-xs font-bold transition-all shadow-2xs cursor-pointer',
  iconSize = 15,
}) => {
  const [internalLoading, setInternalLoading] = useState(false);
  const isBusy = Boolean(controlledLoading || internalLoading);

  const handleClick = async () => {
    if (isBusy || disabled) return;
    setInternalLoading(true);
    try {
      const result = onClick();
      if (result && typeof (result as Promise<void>).then === 'function') {
        await result;
      } else {
        await new Promise((resolve) => setTimeout(resolve, 400));
      }
    } finally {
      setInternalLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled || isBusy}
      title={title}
      aria-busy={isBusy}
      className={`${className} disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap`}
    >
      {isBusy ? <Loader2 size={iconSize} className="animate-spin shrink-0" /> : <Printer size={iconSize} className="shrink-0" />}
      <span>{isBusy ? loadingLabel : label}</span>
    </button>
  );
};
