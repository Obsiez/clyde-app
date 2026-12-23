import React, { useEffect, useRef, useState } from 'react';
import { triggerHaptic } from '../lib/haptics';
import { playSound } from '../lib/sounds';

export interface SlidableSegmentOption<T extends string = string> {
  value: T;
  label: React.ReactNode;
  title?: string;
  ariaLabel?: string;
  id?: string;
}

export interface SlidableSegmentedControlProps<T extends string = string> {
  value: T;
  onChange: (
    nextValue: T,
    meta: { origin?: { x: number; y: number }; source: 'toggle' | 'swipe' }
  ) => void;
  options: ReadonlyArray<SlidableSegmentOption<T>>;
  className?: string;
  thumbClassName?: string;
  buttonClassName?: string;
  activeTextClassName?: string;
  inactiveTextClassName?: string;
  inline?: boolean;
  compact?: boolean;
  variant?: 'accent' | 'neutral';
  playSounds?: boolean;
  trackRadiusClassName?: string;
}

/**
 * Unified horizontal slidable segmented capsule for 2+ option groups.
 * Supports tap selection and live finger/pointer sliding with spring snap.
 */
export default function SlidableSegmentedControl<T extends string = string>({
  value,
  onChange,
  options,
  className = '',
  thumbClassName,
  buttonClassName = 'py-2 px-3 text-xs',
  activeTextClassName,
  inactiveTextClassName = 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white',
  inline = false,
  compact = false,
  variant = 'accent',
  playSounds = true,
  trackRadiusClassName = 'rounded-full',
}: SlidableSegmentedControlProps<T>) {
  const trackRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    startStep: number;
    active: boolean;
    lastIdx: number;
  } | null>(null);
  const suppressClickRef = useRef(false);
  const [dragStep, setDragStep] = useState<number | null>(null);
  const [pendingValue, setPendingValue] = useState<T | null>(null);

  useEffect(() => {
    if (pendingValue !== null && value === pendingValue) {
      setPendingValue(null);
    }
  }, [value, pendingValue]);

  const count = Math.max(1, options.length);
  const effectiveValue = pendingValue !== null ? pendingValue : value;
  const currentIdx = Math.max(0, options.findIndex((o) => o.value === effectiveValue));
  const activeStep = dragStep !== null ? dragStep : currentIdx;
  const visualIdx = dragStep !== null ? Math.round(dragStep) : currentIdx;

  const padPx = compact ? 2 : 4;
  const insetCls = compact ? 'top-0.5 bottom-0.5 left-0.5' : 'top-1 bottom-1 left-1';
  const defaultThumbCls =
    variant === 'neutral'
      ? 'bg-slate-950/[0.08] dark:bg-white/[0.13] border border-slate-900/[0.12] dark:border-white/[0.14]'
      : 'sig-btn-surface sig-no-shadow border';
  const resolvedThumbCls = thumbClassName ?? defaultThumbCls;
  const resolvedActiveText =
    activeTextClassName ??
    (variant === 'neutral' ? 'text-slate-950 dark:text-white' : 'text-[var(--sig-text)]');

  const emitChange = (
    nextValue: T,
    nextIdx: number,
    source: 'toggle' | 'swipe',
    origin?: { x: number; y: number }
  ) => {
    if (nextValue === value) return;
    // Pin indicator optimistically at target so async theme/view-transition commits never bounce back
    setPendingValue(nextValue);
    window.setTimeout(() => {
      setPendingValue((prev) => (prev === nextValue ? null : prev));
    }, 320);
    triggerHaptic('single');
    if (playSounds) {
      playSound('touch');
      playSound(source, nextIdx > currentIdx ? 'on' : 'off');
    }
    onChange(nextValue, { origin, source });
  };

  return (
    <div
      ref={trackRef}
      onPointerDown={(e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        dragRef.current = {
          startX: e.clientX,
          startY: e.clientY,
          startStep: currentIdx,
          active: false,
          lastIdx: currentIdx,
        };
      }}
      onPointerMove={(e) => {
        const drag = dragRef.current;
        const track = trackRef.current;
        if (!drag || !track) return;
        const dx = e.clientX - drag.startX;
        const dy = e.clientY - drag.startY;
        if (!drag.active) {
          if (Math.abs(dx) > 6 && Math.abs(dx) >= Math.abs(dy)) {
            drag.active = true;
            try {
              track.setPointerCapture(e.pointerId);
            } catch {}
          } else if (Math.abs(dy) > 10) {
            dragRef.current = null;
            return;
          } else {
            return;
          }
        }
        const colW = Math.max(24, track.getBoundingClientRect().width / count);
        const nextStep = Math.max(0, Math.min(count - 1, drag.startStep + dx / colW));
        const nextIdx = Math.round(nextStep);
        if (nextIdx !== drag.lastIdx) {
          drag.lastIdx = nextIdx;
          triggerHaptic('tick');
        }
        setDragStep(nextStep);
      }}
      onPointerUp={(e) => {
        const drag = dragRef.current;
        dragRef.current = null;
        const track = trackRef.current;
        if (track && track.hasPointerCapture(e.pointerId)) {
          try {
            track.releasePointerCapture(e.pointerId);
          } catch {}
        }
        if (drag?.active) {
          suppressClickRef.current = true;
          requestAnimationFrame(() => {
            suppressClickRef.current = false;
          });
          const colW = Math.max(24, track ? track.getBoundingClientRect().width / count : 80);
          const finalStep = Math.max(0, Math.min(count - 1, drag.startStep + (e.clientX - drag.startX) / colW));
          const targetIdx = Math.max(0, Math.min(count - 1, Math.round(finalStep)));
          const targetOpt = options[targetIdx];
          if (targetOpt && targetOpt.value !== value) {
            emitChange(targetOpt.value, targetIdx, 'swipe', { x: e.clientX, y: e.clientY });
          }
          setDragStep(null);
        } else {
          setDragStep(null);
        }
      }}
      onPointerCancel={() => {
        dragRef.current = null;
        setDragStep(null);
      }}
      className={`relative ${inline ? 'inline-grid' : 'grid'} ${compact ? 'p-0.5' : 'p-1'} ${trackRadiusClassName} surface-subcard border border-slate-900/[0.07] dark:border-white/[0.08] touch-pan-y select-none cursor-grab active:cursor-grabbing ${className}`}
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
    >
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute ${insetCls} rounded-full will-change-transform transition-transform ${resolvedThumbCls} ${
          dragStep !== null
            ? 'duration-100 ease-out'
            : 'duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)]'
        }`}
        style={{
          width: `calc((100% - ${padPx * 2}px) / ${count})`,
          transform: `translate3d(${activeStep * 100}%, 0, 0)`,
        }}
      />
      {options.map((opt, idx) => {
        const isVisualActive = visualIdx === idx;
        return (
          <button
            key={opt.value}
            id={opt.id}
            type="button"
            data-sound="none"
            aria-checked={value === opt.value}
            aria-label={opt.ariaLabel}
            title={opt.title}
            onClick={(e) => {
              if (suppressClickRef.current) return;
              if (opt.value === value) return;
              const rect = e.currentTarget.getBoundingClientRect();
              emitChange(opt.value, idx, 'toggle', {
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height / 2,
              });
            }}
            className={`relative z-10 rounded-full font-medium flex items-center justify-center gap-1.5 transition-colors duration-200 cursor-pointer whitespace-nowrap min-w-0 ${buttonClassName} ${
              isVisualActive ? resolvedActiveText : inactiveTextClassName
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
