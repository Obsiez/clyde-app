import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircleIcon,
  RotateClockwiseIcon,
  UndoLeftRoundIcon,
  CloseCircleIcon,
  MagnifierZoomInIcon,
  MagnifierZoomOutIcon,
} from '@solar-icons/react/dynamic';
import { SolarIcon } from './SolarIcon';
import ModalPortal from './ModalPortal';
import LoadingSpinner from './LoadingSpinner';
import { Language, formatNumber } from '../lib/translations';
import { triggerHaptic } from '../lib/haptics';
import { playSound } from '../lib/sounds';
import { useBackLayer } from '../lib/backNavigation';
import { optimizeCustomerPhoto, OptimizedPhotoResult, prepareImageFileForBrowser } from '../lib/imageOptimizer';

interface ContactPhotoCropModalProps {
  file: File;
  lang: Language;
  onConfirm: (result: OptimizedPhotoResult) => void;
  onCancel: () => void;
  onError: (err: unknown) => void;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 2.4;

type QuarterTurn = 0 | 90 | 180 | 270;

export const ContactPhotoCropModal: React.FC<ContactPhotoCropModalProps> = ({
  file,
  lang,
  onConfirm,
  onCancel,
  onError,
}) => {
  const isBn = lang === 'bn';
  const stageRef = useRef<HTMLDivElement>(null);

  const [preparedFile, setPreparedFile] = useState<File | null>(null);
  const [preparing, setPreparing] = useState<boolean>(true);
  const [objectUrl, setObjectUrl] = useState<string>('');
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [stageSize, setStageSize] = useState<number>(280);
  const [zoom, setZoom] = useState<number>(1);
  const [rotationDeg, setRotationDeg] = useState<QuarterTurn>(0);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [saving, setSaving] = useState(false);

  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const rotationRef = useRef<QuarterTurn>(rotationDeg);
  rotationRef.current = rotationDeg;
  const panRef = useRef(pan);
  panRef.current = pan;
  const naturalRef = useRef(naturalSize);
  naturalRef.current = naturalSize;
  const stageSizeRef = useRef(stageSize);
  stageSizeRef.current = stageSize;

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);
  const lastDragPointRef = useRef<{ x: number; y: number } | null>(null);

  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const savingRef = useRef(saving);
  savingRef.current = saving;

  const handleCloseCancel = useCallback(() => {
    if (savingRef.current) return;
    onCancelRef.current();
  }, []);

  useBackLayer(true, handleCloseCancel, 'photo-crop');

  // Normalize HEIC/exotic image formats into a browser-decodable File, then create & revoke object URL safely
  useEffect(() => {
    let cancelled = false;
    let createdUrl = '';

    setPreparing(true);
    setPreparedFile(null);
    setNaturalSize(null);
    setObjectUrl('');
    setRotationDeg(0);
    setZoom(1);
    setPan({ x: 0, y: 0 });

    prepareImageFileForBrowser(file)
      .then((normalized) => {
        if (cancelled) return;
        createdUrl = URL.createObjectURL(normalized);
        setPreparedFile(normalized);
        setObjectUrl(createdUrl);
        setPreparing(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setPreparing(false);
        onErrorRef.current?.(err);
      });

    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [file]);

  // Keep viewport crop size measured accurately across mobile & desktop widths
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      const side = el.clientWidth;
      if (side > 0) setStageSize(side);
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure, { passive: true });
    return () => window.removeEventListener('resize', measure);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !savingRef.current) {
        e.preventDefault();
        handleCloseCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCloseCancel]);

  const clampPan = useCallback(
    (nextX: number, nextY: number, z: number, rot: QuarterTurn = rotationRef.current) => {
      const nat = naturalRef.current;
      const view = stageSizeRef.current;
      if (!nat || view <= 0) return { x: 0, y: 0 };
      const isQuarter = rot === 90 || rot === 270;
      const rotW = isQuarter ? nat.h : nat.w;
      const rotH = isQuarter ? nat.w : nat.h;
      const baseScale = view / Math.min(rotW, rotH);
      const dispW = rotW * baseScale * z;
      const dispH = rotH * baseScale * z;
      const maxX = Math.max(0, (dispW - view) / 2);
      const maxY = Math.max(0, (dispH - view) / 2);
      return {
        x: Math.max(-maxX, Math.min(maxX, nextX)),
        y: Math.max(-maxY, Math.min(maxY, nextY)),
      };
    },
    []
  );

  const applyZoom = useCallback(
    (nextZoomRaw: number) => {
      const nextZ = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextZoomRaw));
      const ratio = zoomRef.current > 0 ? nextZ / zoomRef.current : 1;
      const clamped = clampPan(panRef.current.x * ratio, panRef.current.y * ratio, nextZ, rotationRef.current);
      setZoom(nextZ);
      setPan(clamped);
    },
    [clampPan]
  );

  const handleRotate90 = useCallback(() => {
    if (!naturalRef.current || savingRef.current) return;
    triggerHaptic('tick');
    playSound('click');
    const nextRot = ((rotationRef.current + 90) % 360) as QuarterTurn;
    const rotatedPan = {
      x: -panRef.current.y,
      y: panRef.current.x,
    };
    setRotationDeg(nextRot);
    setPan(clampPan(rotatedPan.x, rotatedPan.y, zoomRef.current, nextRot));
  }, [clampPan]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!naturalSize || saving) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      lastDragPointRef.current = { x: e.clientX, y: e.clientY };
      pinchStartRef.current = null;
      setIsDragging(true);
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartRef.current = { dist: Math.max(1, dist), zoom: zoomRef.current };
      lastDragPointRef.current = null;
      setIsDragging(true);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId) || !naturalSize || saving) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const scaleFactor = dist / pinchStartRef.current.dist;
      applyZoom(pinchStartRef.current.zoom * scaleFactor);
      return;
    }

    if (pointersRef.current.size === 1 && lastDragPointRef.current) {
      const dx = e.clientX - lastDragPointRef.current.x;
      const dy = e.clientY - lastDragPointRef.current.y;
      lastDragPointRef.current = { x: e.clientX, y: e.clientY };
      setPan((prev) => clampPan(prev.x + dx, prev.y + dy, zoomRef.current, rotationRef.current));
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {}

    if (pointersRef.current.size === 1) {
      const remaining = Array.from(pointersRef.current.values())[0];
      lastDragPointRef.current = { x: remaining.x, y: remaining.y };
      pinchStartRef.current = null;
    } else if (pointersRef.current.size === 0) {
      lastDragPointRef.current = null;
      pinchStartRef.current = null;
      setIsDragging(false);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!naturalSize || saving) return;
    e.preventDefault();
    const delta = -e.deltaY * 0.0016;
    applyZoom(zoomRef.current + delta);
  };

  const handleConfirm = async () => {
    if (!naturalSize || !preparedFile || saving) return;
    setSaving(true);
    try {
      const isQuarter = rotationDeg === 90 || rotationDeg === 270;
      const rotW = isQuarter ? naturalSize.h : naturalSize.w;
      const rotH = isQuarter ? naturalSize.w : naturalSize.h;
      const baseScale = stageSize / Math.min(rotW, rotH);
      const totalScale = baseScale * zoom;
      const rotDispW = rotW * totalScale;
      const rotDispH = rotH * totalScale;
      const imgLeft = stageSize / 2 + pan.x - rotDispW / 2;
      const imgTop = stageSize / 2 + pan.y - rotDispH / 2;

      const sSize = stageSize / totalScale;
      const sx = -imgLeft / totalScale;
      const sy = -imgTop / totalScale;

      const optimized = await optimizeCustomerPhoto(preparedFile, {
        sx,
        sy,
        sSize,
        rotationDeg,
      });
      triggerHaptic('single');
      playSound('click');
      onConfirm(optimized);
    } catch (err) {
      triggerHaptic('double');
      onError(err);
    } finally {
      setSaving(false);
    }
  };

  const isQuarterTurn = rotationDeg === 90 || rotationDeg === 270;
  const rotW = naturalSize ? (isQuarterTurn ? naturalSize.h : naturalSize.w) : stageSize;
  const rotH = naturalSize ? (isQuarterTurn ? naturalSize.w : naturalSize.h) : stageSize;
  const baseScale = naturalSize ? stageSize / Math.min(rotW, rotH) : 1;
  const dispW = naturalSize ? naturalSize.w * baseScale * zoom : stageSize;
  const dispH = naturalSize ? naturalSize.h * baseScale * zoom : stageSize;
  const isModified = zoom > 1.01 || Math.abs(pan.x) > 1 || Math.abs(pan.y) > 1 || rotationDeg !== 0;

  return (
    <ModalPortal lockScroll={true}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isBn ? 'ছবি ক্রপ করুন' : 'Move and Scale Photo'}
        className="fixed inset-0 z-[150] bg-black/84 backdrop-blur-md flex flex-col justify-between p-4 sm:p-6 select-none overflow-hidden overscroll-none animate-backdrop-blur"
      >
        {/* Top Action Bar */}
        <div className="max-w-lg w-full mx-auto flex items-center justify-between gap-3 pt-1">
          <button
            type="button"
            disabled={saving}
            onClick={handleCloseCancel}
            className="h-9 px-3.5 rounded-full bg-white/10 hover:bg-white/18 text-white/90 text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50 touch-press"
          >
            <SolarIcon icon={CloseCircleIcon} className="w-3.5 h-3.5" />
            <span>{isBn ? 'বাতিল' : 'Cancel'}</span>
          </button>

          <div className="text-center">
            <h3 className="font-display text-sm sm:text-base font-normal text-white tracking-tight">
              {isBn ? 'ছবি ঠিক করুন' : 'Move and Scale'}
            </h3>
            {naturalSize && (
              <p className="text-[10px] font-mono tabular-nums text-white/55">
                {formatNumber(Number(zoom.toFixed(1)), lang)}×
                {rotationDeg > 0 ? ` · ${formatNumber(rotationDeg, lang)}°` : ''}
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={!naturalSize || preparing || saving}
            onClick={handleConfirm}
            className="h-9 px-4 rounded-full bg-white hover:bg-slate-100 text-slate-950 text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50 shadow-sm touch-press"
          >
            {saving ? (
              <LoadingSpinner size="xs" />
            ) : (
              <>
                <SolarIcon icon={CheckCircleIcon} className="w-3.5 h-3.5" />
                <span>{isBn ? 'পছন্দ করুন' : 'Choose'}</span>
              </>
            )}
          </button>
        </div>

        {/* Center Circular Interactive Cropper */}
        <div className="flex-1 flex items-center justify-center py-4">
          <div
            ref={stageRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUpOrCancel}
            onPointerCancel={handlePointerUpOrCancel}
            onWheel={handleWheel}
            className="relative w-[min(78vw,312px)] h-[min(78vw,312px)] rounded-3xl overflow-hidden bg-zinc-950 touch-none cursor-grab active:cursor-grabbing ring-1 ring-white/15 shadow-[0_24px_70px_rgba(0,0,0,0.75)]"
          >
            {preparing && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2.5 text-white/80">
                <LoadingSpinner size="sm" />
                <span className="text-xs font-medium">
                  {isBn ? 'ছবি প্রস্তুত হচ্ছে...' : 'Preparing photo...'}
                </span>
              </div>
            )}

            {objectUrl && (
              <img
                src={objectUrl}
                alt=""
                draggable={false}
                onLoad={(e) => {
                  const img = e.currentTarget;
                  setNaturalSize({
                    w: img.naturalWidth || img.width || 1,
                    h: img.naturalHeight || img.height || 1,
                  });
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                }}
                onError={() => {
                  onErrorRef.current?.(new Error('INVALID_IMAGE'));
                }}
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: '50%',
                  width: `${dispW}px`,
                  height: `${dispH}px`,
                  maxWidth: 'none',
                  maxHeight: 'none',
                  transform: `translate3d(calc(-50% + ${pan.x.toFixed(2)}px), calc(-50% + ${pan.y.toFixed(2)}px), 0) rotate(${rotationDeg}deg)`,
                  willChange: 'transform',
                }}
                className="pointer-events-none select-none"
              />
            )}

            {/* Rule-of-thirds guides while dragging */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 transition-opacity duration-200 ${
                isDragging ? 'opacity-45' : 'opacity-0'
              }`}
            >
              <div className="absolute inset-x-0 top-1/3 h-px bg-white/40" />
              <div className="absolute inset-x-0 top-2/3 h-px bg-white/40" />
              <div className="absolute inset-y-0 left-1/3 w-px bg-white/40" />
              <div className="absolute inset-y-0 left-2/3 w-px bg-white/40" />
            </div>

            {/* Circular Viewfinder Aperture Mask */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full ring-[1.5px] ring-white/85"
              style={{
                boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.58)',
              }}
            />
          </div>
        </div>

        {/* Bottom Zoom, Rotate & Reset Controls */}
        <div className="max-w-sm w-full mx-auto pb-[max(0.5rem,env(safe-area-inset-bottom))] space-y-2.5">
          {/* Icon-only Action Controls: Rotate & Reset */}
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              disabled={!naturalSize || saving}
              onClick={handleRotate90}
              aria-label={isBn ? '৯০° ঘোরান' : 'Rotate 90°'}
              title={isBn ? '৯০° ঘোরান' : 'Rotate 90°'}
              className="w-10 h-10 rounded-full bg-white/[0.1] hover:bg-white/[0.18] border border-white/12 text-white flex items-center justify-center cursor-pointer transition-colors disabled:opacity-35 touch-press"
            >
              <SolarIcon icon={RotateClockwiseIcon} className="w-4 h-4" />
            </button>

            <button
              type="button"
              disabled={!isModified || saving}
              onClick={() => {
                triggerHaptic('tick');
                playSound('click');
                setZoom(1);
                setPan({ x: 0, y: 0 });
                setRotationDeg(0);
              }}
              aria-label={isBn ? 'রিসেট' : 'Reset'}
              title={isBn ? 'রিসেট' : 'Reset'}
              className="w-10 h-10 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-white/10 text-white/85 flex items-center justify-center cursor-pointer transition-colors disabled:opacity-30 touch-press"
            >
              <SolarIcon icon={UndoLeftRoundIcon} className="w-4 h-4" />
            </button>
          </div>

          {/* Smooth Zoom Slider */}
          <div className="px-4 py-3 rounded-2xl bg-white/[0.08] border border-white/12 backdrop-blur-sm flex items-center gap-3">
            <button
              type="button"
              onClick={() => applyZoom(zoom - 0.15)}
              disabled={zoom <= MIN_ZOOM || saving}
              aria-label={isBn ? 'জুম আউট' : 'Zoom out'}
              className="text-white/70 hover:text-white disabled:opacity-35 cursor-pointer transition-colors"
            >
              <SolarIcon icon={MagnifierZoomOutIcon} className="w-4 h-4" />
            </button>

            <input
              type="range"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.01}
              value={zoom}
              disabled={!naturalSize || saving}
              onChange={(e) => applyZoom(parseFloat(e.target.value))}
              aria-label={isBn ? 'জুম স্লাইডার' : 'Zoom slider'}
              className="flex-1 h-1.5 bg-white/20 rounded-full appearance-none cursor-pointer accent-white"
            />

            <button
              type="button"
              onClick={() => applyZoom(zoom + 0.15)}
              disabled={zoom >= MAX_ZOOM || saving}
              aria-label={isBn ? 'জুম ইন' : 'Zoom in'}
              className="text-white/70 hover:text-white disabled:opacity-35 cursor-pointer transition-colors"
            >
              <SolarIcon icon={MagnifierZoomInIcon} className="w-4 h-4" />
            </button>
          </div>

          <p className="text-center text-[11px] font-medium text-white/60">
            {isBn ? 'সরিয়ে মুখ মাঝখানে আনুন · ঘোরান বা হালকা জুম করুন' : 'Drag to reposition · Rotate or slide to zoom'}
          </p>
        </div>
      </div>
    </ModalPortal>
  );
};

export default ContactPhotoCropModal;

