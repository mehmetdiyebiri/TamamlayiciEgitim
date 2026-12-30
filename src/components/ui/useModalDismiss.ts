import React, { useEffect, useCallback } from 'react';

/**
 * Standardizes ESC key & backdrop click dismissal for modals.
 * Automatically blocks accidental dismissal when `disabled` (e.g., saving/deleting) is true.
 */
export const useModalDismiss = (
  isOpen: boolean,
  onClose?: () => void,
  disabled: boolean = false
) => {
  useEffect(() => {
    if (!isOpen || !onClose || disabled) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, disabled]);

  const handleBackdropClick = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      if (disabled || !onClose) return;
      if (e.target === e.currentTarget) {
        onClose();
      }
    },
    [onClose, disabled]
  );

  return { handleBackdropClick };
};
