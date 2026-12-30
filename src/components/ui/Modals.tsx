import React, { useState, useEffect } from 'react';
import { CheckCircle, AlertCircle, Cloud, AlertTriangle, X, Loader2 } from 'lucide-react';
import { useModalDismiss } from './useModalDismiss';

export const Toast = ({ message, type, onClose, actionLabel, onAction }: any) => {
  const [isRunningAction, setIsRunningAction] = useState(false);

  useEffect(() => {
    setIsRunningAction(false);
  }, [message, actionLabel]);

  if (!message) return null;
  const typeStyles: any = {
    success: 'bg-white border-green-500 text-green-700',
    error: 'bg-white border-red-500 text-red-700',
    info: 'bg-white border-blue-500 text-blue-700',
    warning: 'bg-white border-orange-500 text-orange-700'
  };

  const handleActionClick = async () => {
    if (!onAction || isRunningAction) return;
    try {
      setIsRunningAction(true);
      await onAction();
    } finally {
      setIsRunningAction(false);
    }
  };

  return (
    <div className={`fixed bottom-6 right-4 sm:right-6 border-l-4 ${typeStyles[type] || 'bg-white border-gray-500 text-gray-700'} shadow-[0_8px_30px_rgb(0,0,0,0.12)] px-5 py-4 rounded-xl flex items-center gap-3 animate-in slide-in-from-right-8 duration-300 z-[100] max-w-[calc(100vw-2rem)] sm:min-w-[300px]`}>
      {type === 'success' && <CheckCircle size={20} className="text-green-500 shrink-0" />}
      {type === 'error' && <AlertCircle size={20} className="text-red-500 shrink-0" />}
      {type === 'info' && <Cloud size={20} className="text-blue-500 shrink-0" />}
      {type === 'warning' && <AlertTriangle size={20} className="text-orange-500 shrink-0" />}
      <span className="font-medium text-sm flex-1">{message}</span>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={handleActionClick}
          disabled={isRunningAction}
          className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors shrink-0 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
        >
          {isRunningAction && <Loader2 size={13} className="animate-spin" />}
          {actionLabel}
        </button>
      )}
      <button type="button" onClick={onClose} className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-gray-400 hover:text-gray-600 transition-colors p-2 rounded-lg cursor-pointer">
        <X size={16} />
      </button>
    </div>
  );
};

export const ConfirmModal = ({
  isOpen,
  message,
  confirmText = 'Evet, Sil',
  onConfirm,
  onCancel,
  isBusy: externalBusy = false,
}: any) => {
  const [internalBusy, setInternalBusy] = useState(false);
  const isBusy = Boolean(externalBusy || internalBusy);

  useEffect(() => {
    if (!isOpen) setInternalBusy(false);
  }, [isOpen]);

  const safeCancel = () => {
    if (isBusy) return;
    onCancel?.();
  };

  const { handleBackdropClick } = useModalDismiss(Boolean(isOpen), safeCancel, isBusy);

  if (!isOpen) return null;

  const handleConfirmClick = async () => {
    if (isBusy) return;
    try {
      const result = onConfirm?.();
      if (result && typeof result.then === 'function') {
        setInternalBusy(true);
        await result;
      }
      onCancel?.();
    } finally {
      setInternalBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onMouseDown={handleBackdropClick}
      className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[9999] flex items-center justify-center p-4"
    >
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl shadow-xl p-8 max-w-sm w-full max-h-[90dvh] overflow-y-auto animate-in zoom-in-95 duration-200"
      >
        <div className="flex items-center gap-3 mb-4 text-red-500">
          <AlertTriangle size={24} />
          <h3 className="font-bold text-lg text-gray-900">Emin misiniz?</h3>
        </div>
        <p className="text-gray-600 mb-8 text-sm leading-relaxed">{message}</p>
        <div className="flex justify-end gap-3">
          <button
            type="button"
            disabled={isBusy}
            onClick={safeCancel}
            className="px-5 py-2.5 text-gray-500 hover:bg-gray-50 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            İptal
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={handleConfirmClick}
            className="px-5 py-2.5 bg-red-600 text-white hover:bg-red-700 rounded-xl text-sm font-semibold transition-colors shadow-sm shadow-red-200 inline-flex items-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            {isBusy && <Loader2 size={15} className="animate-spin" />}
            <span>{isBusy ? 'İşleniyor...' : confirmText}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export const PromptModal = ({
  isOpen,
  message,
  defaultValue,
  onConfirm,
  onCancel,
  isBusy: externalBusy = false,
}: any) => {
  const [val, setVal] = useState(defaultValue ?? '');
  const [internalBusy, setInternalBusy] = useState(false);
  const isBusy = Boolean(externalBusy || internalBusy);

  useEffect(() => {
    if (isOpen) {
      setVal(defaultValue ?? '');
      setInternalBusy(false);
    }
  }, [isOpen, defaultValue]);

  const safeCancel = () => {
    if (isBusy) return;
    onCancel?.();
  };

  const { handleBackdropClick } = useModalDismiss(Boolean(isOpen), safeCancel, isBusy);

  if (!isOpen) return null;

  const handleSave = async () => {
    if (isBusy) return;
    try {
      const result = onConfirm?.(val);
      if (result && typeof result.then === 'function') {
        setInternalBusy(true);
        await result;
      }
      onCancel?.();
    } finally {
      setInternalBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onMouseDown={handleBackdropClick}
      className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[9999] flex items-center justify-center p-4"
    >
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl shadow-xl p-8 max-w-sm w-full max-h-[90dvh] overflow-y-auto animate-in zoom-in-95 duration-200"
      >
        <h3 className="font-bold text-lg text-gray-900 mb-4">{message}</h3>
        <input
          type="text"
          autoFocus
          disabled={isBusy}
          value={val}
          onChange={(e) => setVal(e.target.value)}
          className="w-full border border-gray-200 bg-gray-50 p-3 rounded-xl mb-8 outline-none focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all text-sm disabled:opacity-60"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !isBusy) {
              handleSave();
            }
          }}
        />
        <div className="flex justify-end gap-3">
          <button
            type="button"
            disabled={isBusy}
            onClick={safeCancel}
            className="px-5 py-2.5 text-gray-500 hover:bg-gray-50 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            İptal
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={handleSave}
            className="px-5 py-2.5 bg-blue-600 text-white hover:bg-blue-700 rounded-xl text-sm font-semibold transition-colors shadow-sm shadow-blue-200 inline-flex items-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            {isBusy && <Loader2 size={15} className="animate-spin" />}
            <span>{isBusy ? 'Kaydediliyor...' : 'Kaydet'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export const ModalBackdrop: React.FC<{
  onClose?: () => void;
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
}> = ({
  onClose,
  disabled = false,
  className = 'fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4',
  children,
}) => {
  const { handleBackdropClick } = useModalDismiss(true, onClose, disabled);
  return (
    <div
      role="dialog"
      aria-modal="true"
      onMouseDown={handleBackdropClick}
      className={className}
    >
      {children}
    </div>
  );
};

