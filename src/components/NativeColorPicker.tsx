import React, { useState, useEffect, useRef, useCallback } from 'react';
import ModalPortal from './ModalPortal';
import { useBackLayer } from '../lib/backNavigation';
import { triggerHaptic } from '../lib/haptics';
import { Language } from '../lib/translations';
import { SolarIcon } from './SolarIcon';
import { CloseCircleIcon, CheckCircleIcon, Palette2Icon } from '@solar-icons/react/dynamic';

interface HsvColor {
  h: number; // 0..360 continuous
  s: number; // 0..100 continuous
  v: number; // 0..100 continuous
}

const PAD_INSET = 10; // px inset so the circular thumb never clips past rounded borders
const HUE_THUMB_HALF = 7; // px half-width of the hollow pill slider thumb

function normalizeHex(input: string, fallback = '#2563EB'): string {
  const clean = input.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `#${clean.toUpperCase()}`;
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return `#${clean
      .split('')
      .map((c) => c + c)
      .join('')
      .toUpperCase()}`;
  }
  return fallback;
}

function hexToHsv(hex: string): HsvColor {
  const norm = normalizeHex(hex);
  const r = parseInt(norm.slice(1, 3), 16) / 255;
  const g = parseInt(norm.slice(3, 5), 16) / 255;
  const b = parseInt(norm.slice(5, 7), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : (d / max) * 100;
  const v = max * 100;
  return { h, s, v };
}

function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const H = ((h % 360) + 360) % 360;
  const S = Math.max(0, Math.min(100, s)) / 100;
  const V = Math.max(0, Math.min(100, v)) / 100;
  const C = V * S;
  const X = C * (1 - Math.abs(((H / 60) % 2) - 1));
  const m = V - C;

  let r = 0;
  let g = 0;
  let b = 0;

  if (H < 60) [r, g, b] = [C, X, 0];
  else if (H < 120) [r, g, b] = [X, C, 0];
  else if (H < 180) [r, g, b] = [0, C, X];
  else if (H < 240) [r, g, b] = [0, X, C];
  else if (H < 300) [r, g, b] = [X, 0, C];
  else [r, g, b] = [C, 0, X];

  return [
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255),
  ];
}

function hsvToHex({ h, s, v }: HsvColor): string {
  const [r, g, b] = hsvToRgb(h, s, v);
  const toHex = (n: number) => n.toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

const QUICK_SWATCHES = [
  '#0F172A',
  '#475569',
  '#DC2626',
  '#EA580C',
  '#D97706',
  '#16A34A',
  '#059669',
  '#0D9488',
  '#0284C7',
  '#2563EB',
  '#4F46E5',
  '#7C3AED',
  '#C026D3',
  '#DB2777',
];

interface NativeColorPickerProps {
  value: string;
  onChange: (hex: string) => void;
  lang: Language;
  label?: string;
  subtitle?: string;
  variant?: 'row' | 'swatch';
  swatches?: string[];
  className?: string;
  id?: string;
  ariaLabel?: string;
  triggerContent?: React.ReactNode;
}

export default function NativeColorPicker({
  value,
  onChange,
  lang,
  label,
  subtitle,
  variant = 'row',
  swatches = QUICK_SWATCHES,
  className = '',
  id,
  ariaLabel,
  triggerContent,
}: NativeColorPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [hsv, setHsv] = useState<HsvColor>(() => hexToHsv(value));
  const [hexDraft, setHexDraft] = useState<string>(() => normalizeHex(value));

  const padRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hueRef = useRef<HTMLDivElement>(null);
  const draggingPadRef = useRef(false);
  const draggingHueRef = useRef(false);
  const wasOpenRef = useRef(false);
  const lastEmittedHexRef = useRef<string>(normalizeHex(value));
  const hsvRef = useRef<HsvColor>(hsv);
  hsvRef.current = hsv;

  const closeModal = useCallback(() => setIsOpen(false), []);
  useBackLayer(isOpen, closeModal, 'native-color-picker');

  // Sync from external `value` ONLY on open transition or true external update (never overwrite dragging state or collapse hue on black/white)
  useEffect(() => {
    const norm = normalizeHex(value);
    if (isOpen && !wasOpenRef.current) {
      const parsed = hexToHsv(norm);
      setHsv(parsed);
      setHexDraft(norm);
      lastEmittedHexRef.current = norm;
    } else if (
      isOpen &&
      !draggingPadRef.current &&
      !draggingHueRef.current &&
      norm !== lastEmittedHexRef.current
    ) {
      const parsed = hexToHsv(norm);
      setHsv((prev) => ({
        h: parsed.s === 0 || parsed.v === 0 ? prev.h : parsed.h,
        s: parsed.s,
        v: parsed.v,
      }));
      setHexDraft(norm);
      lastEmittedHexRef.current = norm;
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, value]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen]);

  // Draw pixel-accurate, banding-free 2D Saturation/Value canvas whenever hue or modal visibility changes
  const drawSvCanvas = useCallback((hue: number) => {
    const canvas = canvasRef.current;
    const container = padRef.current;
    if (!canvas || !container) return;

    const rect = container.getBoundingClientRect();
    const cssW = Math.max(160, Math.round(rect.width));
    const cssH = Math.max(120, Math.round(rect.height));
    const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    const pxW = Math.round(cssW * dpr);
    const pxH = Math.round(cssH * dpr);

    if (canvas.width !== pxW || canvas.height !== pxH) {
      canvas.width = pxW;
      canvas.height = pxH;
    }

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const [hr, hg, hb] = hsvToRgb(hue, 100, 100);

    // Clear and render pure hue base -> white-to-transparent horizontal -> black-to-transparent vertical
    ctx.fillStyle = `rgb(${hr}, ${hg}, ${hb})`;
    ctx.fillRect(0, 0, pxW, pxH);

    const satGrad = ctx.createLinearGradient(0, 0, pxW, 0);
    satGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    satGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = satGrad;
    ctx.fillRect(0, 0, pxW, pxH);

    const valGrad = ctx.createLinearGradient(0, 0, 0, pxH);
    valGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    valGrad.addColorStop(1, 'rgba(0, 0, 0, 1)');
    ctx.fillStyle = valGrad;
    ctx.fillRect(0, 0, pxW, pxH);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const raf = requestAnimationFrame(() => drawSvCanvas(hsv.h));
    return () => cancelAnimationFrame(raf);
  }, [isOpen, hsv.h, drawSvCanvas]);

  const commitHsv = useCallback(
    (next: HsvColor) => {
      hsvRef.current = next;
      setHsv(next);
      const hex = hsvToHex(next);
      lastEmittedHexRef.current = hex;
      setHexDraft(hex);
      onChange(hex);
    },
    [onChange]
  );

  const updatePadFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const el = padRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const usableW = Math.max(1, rect.width - PAD_INSET * 2);
      const usableH = Math.max(1, rect.height - PAD_INSET * 2);
      const s = Math.max(0, Math.min(100, ((clientX - (rect.left + PAD_INSET)) / usableW) * 100));
      const v = Math.max(0, Math.min(100, 100 - ((clientY - (rect.top + PAD_INSET)) / usableH) * 100));
      commitHsv({ h: hsvRef.current.h, s, v });
    },
    [commitHsv]
  );

  const updateHueFromPointer = useCallback(
    (clientX: number) => {
      const el = hueRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const usableW = Math.max(1, rect.width - HUE_THUMB_HALF * 2);
      const h = Math.max(0, Math.min(359.5, ((clientX - (rect.left + HUE_THUMB_HALF)) / usableW) * 359.5));
      commitHsv({ h, s: hsvRef.current.s, v: hsvRef.current.v });
    },
    [commitHsv]
  );

  const currentHex = normalizeHex(hsvToHex(hsv));
  const hueFraction = Math.max(0, Math.min(1, hsv.h / 359.5));

  return (
    <>
      {variant === 'swatch' ? (
        <button
          type="button"
          id={id}
          aria-label={ariaLabel || label || (lang === 'bn' ? 'রং নির্বাচন করুন' : 'Pick Color')}
          onClick={() => {
            triggerHaptic('single');
            setIsOpen(true);
          }}
          className={
            className ||
            'relative w-8 h-8 rounded-full border-2 border-white dark:border-slate-900 shadow-xs cursor-pointer flex items-center justify-center touch-press transition-transform active:scale-95'
          }
          style={triggerContent ? undefined : { backgroundColor: normalizeHex(value) }}
          title={lang === 'bn' ? 'কাস্টম রং বেছে নিন' : 'Pick custom color'}
        >
          {triggerContent}
        </button>
      ) : (
        <button
          type="button"
          id={id}
          aria-label={ariaLabel || label || (lang === 'bn' ? 'রং নির্বাচন করুন' : 'Pick Color')}
          onClick={() => {
            triggerHaptic('single');
            setIsOpen(true);
          }}
          className={
            className ||
            'relative flex items-center justify-between px-3.5 py-2.5 rounded-2xl surface-subcard border cursor-pointer touch-press hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.06] transition-colors w-full text-left'
          }
        >
          <span className="text-xs font-normal text-slate-700 dark:text-slate-200 truncate">
            {label || (lang === 'bn' ? 'রং নির্বাচন' : 'Pick Color')}
          </span>
          <span className="flex items-center gap-2 shrink-0">
            <span
              className="w-4 h-4 rounded-full border border-black/15 dark:border-white/20 shadow-2xs"
              style={{ backgroundColor: normalizeHex(value) }}
            />
            <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
              {normalizeHex(value)}
            </span>
          </span>
        </button>
      )}

      {isOpen && (
        <ModalPortal lockScroll={true}>
          <div
            onWheel={(e) => {
              if (e.target === e.currentTarget) e.preventDefault();
            }}
            onTouchMove={(e) => {
              if (e.target === e.currentTarget) e.preventDefault();
            }}
            className="fixed inset-0 z-[170] flex items-end sm:items-center justify-center p-0 sm:p-4 no-select overflow-hidden overscroll-none"
          >
            <div
              onTouchMove={(e) => e.preventDefault()}
              className="absolute inset-0 bg-slate-950/32 dark:bg-black/48 animate-backdrop-blur touch-none"
              onClick={closeModal}
            />
            <div
              onClick={(e) => e.stopPropagation()}
              className="glass-modal w-full sm:max-w-[364px] rounded-t-[2rem] sm:rounded-[28px] border shadow-2xl overflow-hidden flex flex-col relative z-10 animate-slide-up"
            >
              <div className="flex items-center justify-center pt-3 pb-1 sm:hidden shrink-0">
                <div className="w-10 h-1 bg-slate-400/40 dark:bg-white/20 rounded-full" />
              </div>

              {/* Header */}
              <div className="px-5 pt-3 sm:pt-5 pb-3.5 border-b border-slate-900/[0.06] dark:border-white/[0.06] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-slate-900/[0.05] dark:bg-white/[0.08] border border-slate-900/[0.08] dark:border-white/[0.1] shrink-0 flex items-center justify-center">
                    <SolarIcon icon={Palette2Icon} size={14} className="text-slate-950 dark:text-white" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-sm font-medium text-slate-950 dark:text-white truncate">
                      {label || (lang === 'bn' ? 'রং নির্বাচন করুন' : 'Select Color')}
                    </h3>
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                      {subtitle || currentHex}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeModal}
                  aria-label="Close"
                  className="w-8 h-8 rounded-full bg-slate-900/[0.05] hover:bg-slate-900/[0.1] dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-700 dark:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
                >
                  <SolarIcon icon={CloseCircleIcon} className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                {/* 2D Canvas Saturation / Brightness Field (Static Neutral Border & Non-Clipped Inset Picker) */}
                <div
                  ref={padRef}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    draggingPadRef.current = true;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    updatePadFromPointer(e.clientX, e.clientY);
                  }}
                  onPointerMove={(e) => {
                    if (!draggingPadRef.current) return;
                    updatePadFromPointer(e.clientX, e.clientY);
                  }}
                  onPointerUp={(e) => {
                    draggingPadRef.current = false;
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    }
                  }}
                  onPointerCancel={() => {
                    draggingPadRef.current = false;
                  }}
                  className="relative w-full h-44 rounded-2xl touch-none select-none cursor-crosshair"
                >
                  <div className="absolute inset-0 rounded-2xl overflow-hidden border border-slate-900/12 dark:border-white/14 bg-slate-100 dark:bg-zinc-900 pointer-events-none">
                    <canvas
                      ref={canvasRef}
                      className="w-full h-full block"
                    />
                  </div>
                  <div
                    className="absolute w-5 h-5 -ml-2.5 -mt-2.5 rounded-full border-2 border-white ring-1 ring-black/35 shadow-[0_2px_8px_rgba(0,0,0,0.45)] pointer-events-none"
                    style={{
                      left: `calc(${PAD_INSET}px + (100% - ${PAD_INSET * 2}px) * ${hsv.s / 100})`,
                      top: `calc(${PAD_INSET}px + (100% - ${PAD_INSET * 2}px) * ${(100 - hsv.v) / 100})`,
                      backgroundColor: currentHex,
                    }}
                  />
                </div>

                {/* Hue Spectrum Track with Hollow Pill Slider Thumb */}
                <div
                  ref={hueRef}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    draggingHueRef.current = true;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    triggerHaptic('tick');
                    updateHueFromPointer(e.clientX);
                  }}
                  onPointerMove={(e) => {
                    if (!draggingHueRef.current) return;
                    updateHueFromPointer(e.clientX);
                  }}
                  onPointerUp={(e) => {
                    draggingHueRef.current = false;
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    }
                  }}
                  onPointerCancel={() => {
                    draggingHueRef.current = false;
                  }}
                  className="relative h-7 flex items-center touch-none select-none cursor-pointer"
                >
                  <div
                    className="w-full h-4.5 rounded-full border border-slate-900/12 dark:border-white/14"
                    style={{
                      background:
                        'linear-gradient(to right, #FF0000 0%, #FFFF00 17%, #00FF00 33%, #00FFFF 50%, #0000FF 67%, #FF00FF 83%, #FF0000 100%)',
                    }}
                  />
                  {/* Hollow pill thumb letting the exact spectrum hue show cleanly inside */}
                  <div
                    aria-hidden="true"
                    className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-7 rounded-full border-[2.5px] border-white bg-transparent ring-1 ring-black/25 shadow-[0_2px_8px_rgba(0,0,0,0.38)] pointer-events-none"
                    style={{
                      left: `calc(${HUE_THUMB_HALF}px + (100% - ${HUE_THUMB_HALF * 2}px) * ${hueFraction})`,
                    }}
                  />
                </div>

                {/* Quick Editorial Swatches */}
                <div className="grid grid-cols-7 gap-2 pt-0.5">
                  {swatches.map((hex) => {
                    const norm = normalizeHex(hex);
                    const isActive = norm === currentHex;
                    return (
                      <button
                        key={norm}
                        type="button"
                        onClick={() => {
                          triggerHaptic('tick');
                          const parsed = hexToHsv(norm);
                          lastEmittedHexRef.current = norm;
                          setHsv(parsed);
                          setHexDraft(norm);
                          onChange(norm);
                        }}
                        aria-label={`Select color ${norm}`}
                        className={`w-7.5 h-7.5 mx-auto rounded-full cursor-pointer transition-transform touch-press ${
                          isActive
                            ? 'ring-2 ring-offset-2 ring-slate-950 dark:ring-white dark:ring-offset-slate-900 scale-110'
                            : 'hover:scale-105 border border-black/12 dark:border-white/15'
                        }`}
                        style={{ backgroundColor: norm }}
                      />
                    );
                  })}
                </div>

                {/* Borderless Hex Code Input + Primary Confirm Pill */}
                <div className="flex items-center gap-2.5 pt-1">
                  <div className="flex-1 flex items-center gap-2.5 px-3.5 py-2.5 rounded-full bg-slate-900/[0.04] dark:bg-white/[0.05]">
                    <span
                      className="w-4.5 h-4.5 rounded-full shrink-0 border border-black/15 dark:border-white/20 shadow-2xs"
                      style={{ backgroundColor: currentHex }}
                    />
                    <input
                      type="text"
                      data-borderless="true"
                      value={hexDraft}
                      maxLength={7}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setHexDraft(raw);
                        if (/^#?[0-9a-fA-F]{6}$/.test(raw.trim())) {
                          const normalized = normalizeHex(raw);
                          lastEmittedHexRef.current = normalized;
                          setHsv(hexToHsv(normalized));
                          onChange(normalized);
                        }
                      }}
                      placeholder="#2563EB"
                      className="w-full bg-transparent text-xs font-mono font-medium text-slate-950 dark:text-white outline-none uppercase"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('single');
                      closeModal();
                    }}
                    className="px-5 py-2.5 rounded-full bg-slate-950 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-950 text-xs font-medium flex items-center gap-1.5 cursor-pointer touch-press shadow-sm"
                  >
                    <SolarIcon icon={CheckCircleIcon} size={14} />
                    <span>{lang === 'bn' ? 'সম্পন্ন' : 'Done'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </>
  );
}
