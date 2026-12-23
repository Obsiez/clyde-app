import React, { useEffect, useRef } from 'react';
import ModalPortal from './ModalPortal';
import { registerBottomSheetClose, unregisterBottomSheetClose } from '../lib/bottomSheetEngine';
import { useBackLayer } from '../lib/backNavigation';

interface BottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
  zIndexClass?: string;
  ariaLabel?: string;
  idPrefix?: string;
  showHandle?: boolean;
  lockScroll?: boolean;
}

/**
 * Reusable native-feel BottomSheet component backed by bottomSheetEngine.
 * Renders exactly one drag handle on mobile (<640px) and centered dialog styling on desktop.
 */
export default function BottomSheet({
  isOpen,
  onClose,
  children,
  className = 'sm:max-w-md',
  zIndexClass = 'z-[160]',
  ariaLabel,
  idPrefix = 'bottom-sheet',
  showHandle = true,
  lockScroll = true,
}: BottomSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  useBackLayer(isOpen, onClose, idPrefix);

  useEffect(() => {
    const el = sheetRef.current;
    if (!isOpen || !el) return;
    registerBottomSheetClose(el, onClose);
    return () => unregisterBottomSheetClose(el);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <ModalPortal lockScroll={lockScroll}>
      <div className={`fixed inset-0 ${zIndexClass} flex items-end sm:items-center justify-center p-0 sm:p-4 no-select overflow-hidden`}>
        <div
          data-bottom-sheet-backdrop="true"
          className="absolute inset-0 bg-slate-950/32 dark:bg-black/48 animate-backdrop-blur"
          onClick={onClose}
        />
        <div
          ref={sheetRef}
          data-bottom-sheet="true"
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabel}
          onClick={(e) => e.stopPropagation()}
          className={`glass-modal w-full rounded-t-[2rem] sm:rounded-3xl border shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col relative z-10 animate-slide-up ${className}`}
        >
          {showHandle && (
            <div
              data-sheet-handle="true"
              className="flex justify-center pt-3 pb-1 sm:hidden shrink-0 touch-none cursor-grab active:cursor-grabbing"
            >
              <div className="w-10 h-1 bg-slate-400/40 dark:bg-white/20 rounded-full" />
            </div>
          )}
          {children}
        </div>
      </div>
    </ModalPortal>
  );
}
