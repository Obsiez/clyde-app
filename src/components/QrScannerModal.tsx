import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  MentionCircleIcon,
  CameraIcon,
  GalleryAddIcon,
  QrCodeIcon,
  RefreshIcon,
  CloseCircleIcon,
} from '@solar-icons/react/dynamic';
import { SolarIcon  } from './SolarIcon';
import { toast  } from 'sonner';
import { triggerHaptic  } from '../lib/haptics';
import {
  ParsedQrRouteTarget,
  parsePaymentStashFromUrl,
  resolvePaymentDetailsByQrId,
} from '../lib/paymentStash';
import { Language  } from '../lib/translations';
import { useBackLayer } from '../lib/backNavigation';
import ModalPortal, { useModalScrollLock } from './ModalPortal';

interface QrScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScanned: (target: ParsedQrRouteTarget) => void;
  lang: Language;
}

export default function QrScannerModal({
  isOpen,
  onClose,
  onScanned,
  lang,
}: QrScannerModalProps) {
  useModalScrollLock(isOpen);
  useBackLayer(isOpen, () => {
    triggerHaptic('tick');
    stopCamera();
    onClose();
  }, 'qr-scanner');

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const handledRef = useRef(false);

  const [cameraStatus, setCameraStatus] = useState<'starting' | 'active' | 'error'>('starting');
  const [cameraError, setCameraError] = useState<string>('');
  const [qrIdInput, setQrIdInput] = useState('');
  const [resolvingId, setResolvingId] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');

  const stopCamera = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {}
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  const handleDecodedString = (raw: string) => {
    if (handledRef.current) return;
    const parsed = parsePaymentStashFromUrl(raw);
    if (parsed) {
      handledRef.current = true;
      triggerHaptic('double');
      stopCamera();
      onScanned(parsed);
      onClose();
      return;
    }
    toast.error(
      lang === 'bn'
        ? 'এটি বৈধ CLYDE পেমেন্ট QR কোড নয়।'
        : 'This QR code is not recognized as a CLYDE payment code.'
    );
  };

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      handledRef.current = false;
      setQrIdInput('');
      setResolvingId(false);
      return;
    }

    handledRef.current = false;
    let cancelled = false;
    let lastDecodeTs = 0;

    const startCamera = async () => {
      setCameraStatus('starting');
      setCameraError('');

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraStatus('error');
        setCameraError(
          lang === 'bn'
            ? 'এই ব্রাউজারে সরাসরি ক্যামেরা স্ক্যান করা যাচ্ছে না। ছবি আপলোড করুন বা QR আইডি লিখুন।'
            : 'Camera access is unavailable here. Upload a QR image or enter a QR ID below.'
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraStatus('active');

        const BarcodeDetectorCtor = (window as any).BarcodeDetector;
        const nativeDetector =
          typeof BarcodeDetectorCtor === 'function'
            ? new BarcodeDetectorCtor({ formats: ['qr_code'] })
            : null;

        const scanFrame = async (ts: number) => {
          if (cancelled || handledRef.current) return;
          const video = videoRef.current;
          const canvas = canvasRef.current;

          if (video && canvas && video.readyState >= 2 && video.videoWidth > 0 && ts - lastDecodeTs > 140) {
            lastDecodeTs = ts;
            try {
              if (nativeDetector) {
                const barcodes = await nativeDetector.detect(video);
                if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
                  const rawVal = String(barcodes[0].rawValue);
                  const valid = parsePaymentStashFromUrl(rawVal);
                  if (valid) {
                    handleDecodedString(rawVal);
                    return;
                  }
                }
              }

              const w = Math.min(720, video.videoWidth);
              const scale = w / video.videoWidth;
              const h = Math.round(video.videoHeight * scale);
              if (canvas.width !== w || canvas.height !== h) {
                canvas.width = w;
                canvas.height = h;
              }
              const ctx = canvas.getContext('2d', { willReadFrequently: true });
              if (ctx) {
                ctx.drawImage(video, 0, 0, w, h);
                const imgData = ctx.getImageData(0, 0, w, h);
                const code = jsQR(imgData.data, w, h, { inversionAttempts: 'dontInvert' });
                if (code && code.data) {
                  const valid = parsePaymentStashFromUrl(code.data);
                  if (valid) {
                    handleDecodedString(code.data);
                    return;
                  }
                }
              }
            } catch {
              // Ignore single-frame decode hiccup
            }
          }

          if (!cancelled && !handledRef.current) {
            rafRef.current = requestAnimationFrame(scanFrame);
          }
        };

        rafRef.current = requestAnimationFrame(scanFrame);
      } catch (err: any) {
        if (cancelled) return;
        setCameraStatus('error');
        const denied = err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError';
        setCameraError(
          denied
            ? lang === 'bn'
              ? 'ক্যামেরার অনুমতি পাওয়া যায়নি। QR ছবি আপলোড করুন বা নিচে QR আইডি দিন।'
              : 'Camera permission is disabled. Upload a QR image or enter a QR ID below.'
            : lang === 'bn'
            ? 'ক্যামেরা চালু করা যায়নি। QR ছবি আপলোড করুন বা নিচে QR আইডি দিন।'
            : 'Unable to open camera. Upload a QR image or enter a QR ID below.'
        );
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [isOpen, facingMode, lang]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const imgUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = async () => {
        try {
          const maxDim = 1200;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error('Canvas unavailable');
          ctx.drawImage(img, 0, 0, w, h);

          const imgData = ctx.getImageData(0, 0, w, h);
          const code = jsQR(imgData.data, w, h, { inversionAttempts: 'attemptBoth' });
          if (code && code.data) {
            handleDecodedString(code.data);
          } else {
            toast.error(
              lang === 'bn'
                ? 'এই ছবিতে কোনো QR কোড পাওয়া যায়নি।'
                : 'No QR code could be detected in this image.'
            );
          }
        } finally {
          URL.revokeObjectURL(imgUrl);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(imgUrl);
        toast.error(lang === 'bn' ? 'ছবিটি পড়া যায়নি।' : 'Could not load image.');
      };
      img.src = imgUrl;
    } catch {
      toast.error(lang === 'bn' ? 'ছবি স্ক্যান করা যায়নি।' : 'Could not scan image.');
    }
  };

  const handleQrIdSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = qrIdInput.trim();
    if (!cleanId || resolvingId) return;
    triggerHaptic('single');
    setResolvingId(true);
    try {
      const target = await resolvePaymentDetailsByQrId(cleanId);
      if (target) {
        handledRef.current = true;
        stopCamera();
        onScanned(target);
        onClose();
      } else {
        toast.error(
          lang === 'bn'
            ? 'এই QR আইডির কোনো পেমেন্ট তথ্য পাওয়া যায়নি।'
            : 'No payment details found for this QR ID.'
        );
      }
    } finally {
      setResolvingId(false);
    }
  };

  return (
    <ModalPortal lockScroll={false}>
      {isOpen && (
        <div className="fixed inset-0 z-[155] flex items-end sm:items-center justify-center p-0 sm:p-4 no-select overflow-hidden">
          <div
            className="absolute inset-0 bg-slate-950/30 dark:bg-black/42 animate-backdrop-blur"
            onClick={onClose}
          />
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-modal w-full sm:max-w-md rounded-t-[2rem] sm:rounded-[28px] border shadow-2xl overflow-hidden flex flex-col relative z-10 max-h-[90dvh] animate-slide-up"
          >
              <div className="flex items-center justify-center pt-3 pb-1 sm:hidden shrink-0">
                <div className="w-10 h-1 bg-slate-400/40 dark:bg-white/20 rounded-full" />
              </div>

              {/* Header */}
              <div className="px-5 pt-3 sm:pt-5 pb-3.5 border-b border-slate-900/[0.06] dark:border-white/[0.06] flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-2xl bg-slate-950 text-white dark:bg-white dark:text-slate-950 flex items-center justify-center shrink-0">
                    <SolarIcon icon={QrCodeIcon} className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-normal text-slate-950 dark:text-white truncate">
                      {lang === 'bn' ? 'QR কোড স্ক্যান করুন' : 'Scan Payment QR'}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {lang === 'bn'
                        ? 'অন্য ব্যবহারকারীর পেমেন্ট তথ্য দেখুন'
                        : 'Open another person’s payment details'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-8 h-8 rounded-full bg-slate-900/[0.05] hover:bg-slate-900/[0.1] dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-700 dark:text-white flex items-center justify-center cursor-pointer shrink-0"
                  aria-label="Close"
                >
                  <SolarIcon icon={CloseCircleIcon} className="w-4 h-4" />
                </button>
              </div>

              {/* Body */}
              <div className="flex-1 min-h-0 overflow-y-auto hide-scrollbar p-4 sm:p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5 space-y-4">
                {/* Camera Viewport */}
                <div className="relative aspect-square w-full max-w-[300px] mx-auto rounded-3xl overflow-hidden bg-slate-950 border border-slate-900/15 dark:border-white/10 flex items-center justify-center">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className={`w-full h-full object-cover ${cameraStatus === 'active' ? 'opacity-100' : 'opacity-0'}`}
                  />
                  <canvas ref={canvasRef} className="hidden" />

                  {cameraStatus === 'active' && (
                    <div className="pointer-events-none absolute inset-6 rounded-2xl border-2 border-white/75 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]">
                      <div className="absolute inset-x-3 top-1/2 h-[2px] -translate-y-1/2 bg-emerald-400/85 shadow-[0_0_12px_rgba(52,211,153,0.9)] animate-pulse" />
                    </div>
                  )}

                  {cameraStatus === 'starting' && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/80 p-6 text-center">
                      <SolarIcon icon={RefreshIcon} className="w-6 h-6 animate-spin" />
                      <span className="text-xs font-medium">
                        {lang === 'bn' ? 'ক্যামেরা চালু হচ্ছে...' : 'Starting camera...'}
                      </span>
                    </div>
                  )}

                  {cameraStatus === 'error' && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 text-white/85 p-6 text-center">
                      <SolarIcon icon={CameraIcon} className="w-7 h-7 opacity-60" />
                      <p className="text-xs leading-relaxed text-white/75">{cameraError}</p>
                    </div>
                  )}

                  {cameraStatus === 'active' && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('tick');
                        setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'));
                      }}
                      className="absolute bottom-3 right-3 px-2.5 py-1.5 rounded-full bg-black/55 backdrop-blur-sm text-white text-[11px] font-medium flex items-center gap-1.5 border border-white/15 cursor-pointer hover:bg-black/75 transition-colors"
                    >
                      <SolarIcon icon={RefreshIcon} className="w-3 h-3" />
                      <span>{lang === 'bn' ? 'ক্যামেরা বদলান' : 'Flip'}</span>
                    </button>
                  )}
                </div>

                {/* Upload QR Image Button */}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('single');
                    fileInputRef.current?.click();
                  }}
                  className="w-full py-2.5 px-4 rounded-2xl surface-subcard border hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08] text-slate-900 dark:text-white text-xs font-medium flex items-center justify-center gap-2 cursor-pointer transition-colors touch-press"
                >
                  <SolarIcon icon={GalleryAddIcon} className="w-4 h-4" />
                  <span>{lang === 'bn' ? 'গ্যালারি থেকে QR ছবি বেছে নিন' : 'Upload QR Image'}</span>
                </button>

                {/* Manual QR ID Input */}
                <form onSubmit={handleQrIdSubmit} className="space-y-1.5 pt-1 border-t border-slate-900/[0.06] dark:border-white/[0.06]">
                  <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <SolarIcon icon={MentionCircleIcon} className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'অথবা QR আইডি লিখুন' : 'Or enter a QR ID'}</span>
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={qrIdInput}
                      onChange={(e) => setQrIdInput(e.target.value)}
                      placeholder="CL-XXXX-XXXX"
                      className="flex-1 min-w-0 px-3.5 py-2 rounded-2xl bg-slate-900/[0.03] dark:bg-white/[0.04] border border-slate-900/[0.08] dark:border-white/[0.08] text-sm font-mono font-medium text-slate-950 dark:text-white outline-none uppercase"
                    />
                    <button
                      type="submit"
                      disabled={!qrIdInput.trim() || resolvingId}
                      className="px-4 py-2 rounded-2xl bg-slate-950 text-white dark:bg-white dark:text-slate-950 text-xs font-medium disabled:opacity-40 cursor-pointer touch-press shrink-0"
                    >
                      {resolvingId
                        ? (lang === 'bn' ? 'খোঁজা হচ্ছে...' : 'Checking...')
                        : (lang === 'bn' ? 'খুলুন' : 'Open')}
                    </button>
                  </div>
                </form>
              </div>
          </div>
        </div>
      )}
    </ModalPortal>
  );
}
