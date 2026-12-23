import React from 'react';
import { Customer, PaymentStashProfile, Transaction  } from '../types';
import { Language, formatNumber  } from './translations';
import { getCurrencySymbol  } from './currency';
import { getTagMeta, TagMeta  } from './tagSystem';
import { auth } from '../firebase';
import { isNativeAndroid, shareNativeFile } from './nativePlatform';
import {
  buildPaymentStashUrl,
  getDefaultPaymentStash,
  loadLocalPaymentStash,
} from './paymentStash';
import {
  CLYDE_MARK_PATHS,
  CLYDE_WORDMARK_VIEWBOX,
  CLYDE_WORDMARK_PATHS,
} from '../components/ClydeLogo';

function wrapCanvasLines(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const clean = text.trim();
  if (!clean) return ['—'];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxW) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 2);
}

let cachedMarkPaths: Path2D[] | null = null;
let cachedWordmarkPaths: Array<{ path: Path2D; fillRule?: 'evenodd' | 'nonzero' }> | null = null;

function drawClydeWatermark(
  ctx: CanvasRenderingContext2D,
  pageW: number,
  pageH: number,
  targetHeight = 290,
  alpha = 0.036,
  color = '#09090B',
  corner = true
) {
  if (typeof Path2D === 'undefined') return;
  if (!cachedMarkPaths) {
    cachedMarkPaths = CLYDE_MARK_PATHS.map((d) => new Path2D(d));
  }
  const scaleFactor = targetHeight / 193;
  const drawW = 128 * scaleFactor;
  const drawH = targetHeight;
  const startX = corner ? pageW - drawW * 0.72 : (pageW - drawW) / 2;
  const startY = corner ? pageH - drawH * 0.74 : (pageH - drawH) / 2;

  ctx.save();
  ctx.translate(startX, startY);
  ctx.scale(scaleFactor, scaleFactor);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  for (const p of cachedMarkPaths) {
    ctx.fill(p);
  }
  ctx.restore();
}

function drawClydeWordmark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  height: number,
  color: string,
  alignRight = false
) {
  if (typeof Path2D === 'undefined') {
    ctx.save();
    ctx.fillStyle = color;
    ctx.font = `600 ${Math.round(height)}px "Outfit", sans-serif`;
    ctx.textAlign = alignRight ? 'right' : 'left';
    ctx.fillText('CLYDE', x, y + height * 0.85);
    ctx.restore();
    return;
  }
  if (!cachedWordmarkPaths) {
    cachedWordmarkPaths = CLYDE_WORDMARK_PATHS.map((p) => ({
      path: new Path2D(p.d),
      fillRule: p.fillRule,
    }));
  }
  const scaleFactor = height / CLYDE_WORDMARK_VIEWBOX.height;
  const drawW = CLYDE_WORDMARK_VIEWBOX.width * scaleFactor;
  const drawX = alignRight ? x - drawW : x;

  ctx.save();
  ctx.translate(drawX, y);
  ctx.scale(scaleFactor, scaleFactor);
  ctx.fillStyle = color;
  for (const item of cachedWordmarkPaths) {
    if (item.fillRule === 'evenodd') {
      ctx.fill(item.path, 'evenodd');
    } else {
      ctx.fill(item.path);
    }
  }
  ctx.restore();
}

function parseTxDate(raw: any): Date {
  if (!raw) return new Date();
  if (raw instanceof Date) return raw;
  if (typeof raw.toDate === 'function') {
    try {
      return raw.toDate();
    } catch {
      return new Date();
    }
  }
  if (typeof raw === 'number') return new Date(raw);
  const parsed = new Date(raw);
  return isNaN(parsed.getTime()) ? new Date() : parsed;
}

function safeFormatNumber(val: any, lang: Language): string {
  const num = typeof val === 'number' && !isNaN(val) ? val : Number(val) || 0;
  try {
    return formatNumber(num, lang);
  } catch {
    return String(num);
  }
}

/**
 * Draws an authentic jagged receipt cut edge at the top and bottom.
 */
function drawReceiptSilhouette(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  toothW = 6,
  toothH = 3.5
) {
  ctx.beginPath();
  ctx.moveTo(0, toothH);

  // Top zigzag teeth
  let x = 0;
  while (x < w) {
    ctx.lineTo(x + toothW / 2, 0);
    ctx.lineTo(Math.min(x + toothW, w), toothH);
    x += toothW;
  }

  // Right edge down
  ctx.lineTo(w, h - toothH);

  // Bottom zigzag teeth
  x = w;
  while (x > 0) {
    ctx.lineTo(x - toothW / 2, h);
    ctx.lineTo(Math.max(x - toothW, 0), h - toothH);
    x -= toothW;
  }

  // Left edge up
  ctx.lineTo(0, toothH);
  ctx.closePath();
}

/**
 * Draws clean corner-down-right indicator arrow on canvas
 */
function drawCornerDownRight(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size = 9,
  color = '#9CA3AF'
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const s = size / 24;

  // Down and turn right path: M4 4v7a4 4 0 0 0 4 4h12
  ctx.beginPath();
  ctx.moveTo(x + 4 * s, y + 4 * s);
  ctx.lineTo(x + 4 * s, y + 11 * s);
  ctx.arcTo(x + 4 * s, y + 15 * s, x + 8 * s, y + 15 * s, 4 * s);
  ctx.lineTo(x + 19 * s, y + 15 * s);
  ctx.stroke();

  // Arrowhead pointing right: polyline points="15 10 20 15 15 20"
  ctx.beginPath();
  ctx.moveTo(x + 14 * s, y + 10 * s);
  ctx.lineTo(x + 19 * s, y + 15 * s);
  ctx.lineTo(x + 14 * s, y + 20 * s);
  ctx.stroke();

  ctx.restore();
}

function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  if (typeof Image === 'undefined' || !src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function getContrastSafeTagHex(rawHex: string | undefined, isDark: boolean): string {
  const fallback = isDark ? '#E4E4E7' : '#475569';
  if (!rawHex || typeof rawHex !== 'string') return fallback;
  const cleaned = rawHex.trim().replace(/^#/, '');
  let r = 0;
  let g = 0;
  let b = 0;
  if (cleaned.length === 3) {
    r = parseInt(cleaned[0] + cleaned[0], 16);
    g = parseInt(cleaned[1] + cleaned[1], 16);
    b = parseInt(cleaned[2] + cleaned[2], 16);
  } else if (cleaned.length === 6) {
    r = parseInt(cleaned.slice(0, 2), 16);
    g = parseInt(cleaned.slice(2, 4), 16);
    b = parseInt(cleaned.slice(4, 6), 16);
  } else {
    return fallback;
  }
  if ([r, g, b].some((v) => isNaN(v))) return fallback;

  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  if (isDark) {
    if (luminance >= 0.48) return `#${cleaned.length === 3 ? `${cleaned[0]}${cleaned[0]}${cleaned[1]}${cleaned[1]}${cleaned[2]}${cleaned[2]}` : cleaned}`;
    // Very dark colors (pure black, navy, charcoal) become crisp light neutral; dark accents lift toward tint
    if (luminance < 0.16) return '#E4E4E7';
    const lift = 0.58;
    const lr = Math.min(255, Math.round(r + (255 - r) * lift));
    const lg = Math.min(255, Math.round(g + (255 - g) * lift));
    const lb = Math.min(255, Math.round(b + (255 - b) * lift));
    return `#${[lr, lg, lb].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  }

  if (luminance > 0.78) return '#475569';
  return `#${cleaned.length === 3 ? `${cleaned[0]}${cleaned[0]}${cleaned[1]}${cleaned[1]}${cleaned[2]}${cleaned[2]}` : cleaned}`;
}

async function loadReceiptTagVisual(meta: TagMeta, isDark: boolean): Promise<HTMLImageElement | null> {
  if (meta.logoDataUrl) {
    return loadImageElement(meta.logoDataUrl);
  }
  try {
    const { renderToStaticMarkup } = await import('react-dom/server');
    const safeColor = getContrastSafeTagHex(meta.color, isDark);
    let svgMarkup = renderToStaticMarkup(
      React.createElement(meta.icon, {
        width: 24,
        height: 24,
        color: safeColor,
        stroke: safeColor,
        strokeWidth: 2,
        xmlns: 'http://www.w3.org/2000/svg',
      })
    );
    if (!svgMarkup || !svgMarkup.includes('<svg')) return null;
    // Normalize any hardcoded dark Solar icon fills/strokes/currentColor so icons stay visible in dark receipts
    svgMarkup = svgMarkup
      .replace(/currentColor/gi, safeColor)
      .replace(/(fill|stroke)=["'](#1c274c|#000000|#000|#09090b|#18181b|#111827|#0f172a)["']/gi, `$1="${safeColor}"`);
    const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
    return await loadImageElement(svgDataUrl);
  } catch {
    return null;
  }
}

function resolvePaymentQrUrl(paymentProfile?: PaymentStashProfile | null): string | null {
  try {
    const guestActive =
      typeof localStorage !== 'undefined' && localStorage.getItem('local_guest_session') === 'true';
    const uid =
      paymentProfile?.ownerUid ||
      auth.currentUser?.uid ||
      (guestActive ? 'local-guest-session' : '');
    if (!uid) return null;

    const resolved =
      paymentProfile ||
      loadLocalPaymentStash(uid) ||
      getDefaultPaymentStash(
        uid,
        auth.currentUser?.displayName || 'CLYDE Owner',
        auth.currentUser?.photoURL || null
      );
    const includeFallback =
      resolved.ownerUid === 'local-guest-session' ||
      resolved.mfsAccounts.length + resolved.bankAccounts.length > 0;
    return buildPaymentStashUrl(resolved, includeFallback);
  } catch {
    return null;
  }
}

async function drawPaymentQrCanvas(
  ctx: CanvasRenderingContext2D,
  qrUrl: string,
  x: number,
  y: number,
  boxSize: number,
  isDark: boolean,
  captionColor: string,
  lang: Language,
  variant: 'modern' | 'classic' = 'modern'
) {
  try {
    const QRCodeMod = await import('qrcode');
    const QRCodeLib = (QRCodeMod as any).default || QRCodeMod;
    const qr = QRCodeLib.create(qrUrl, { errorCorrectionLevel: 'M' });
    const count = qr.modules.size;

    ctx.save();
    if (variant === 'classic') {
      const pad = Math.max(4, boxSize * 0.065);
      const inner = boxSize - pad * 2;
      const cell = inner / count;

      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.18)' : '#D4D4D8';
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.roundRect(x, y, boxSize, boxSize, 4);
      ctx.fill();
      ctx.stroke();

      // Pure high-contrast black-and-white square modules for crisp PDF print & camera scan
      ctx.fillStyle = '#09090B';
      for (let r = 0; r < count; r++) {
        for (let c = 0; c < count; c++) {
          if (qr.modules.get(r, c)) {
            const mx = x + pad + c * cell;
            const my = y + pad + r * cell;
            ctx.fillRect(mx, my, cell + 0.08, cell + 0.08);
          }
        }
      }
    } else {
      const pad = Math.max(5, boxSize * 0.09);
      const inner = boxSize - pad * 2;
      const cell = inner / count;
      const radius = Math.max(7, boxSize * 0.14);

      const isFinder = (r: number, c: number) =>
        (r < 7 && c < 7) ||
        (r < 7 && c >= count - 7) ||
        (r >= count - 7 && c < 7);

      // Clean white Payment Details QR card with subtle shadow & hairline border
      if (!isDark) {
        ctx.shadowColor = 'rgba(15, 23, 42, 0.08)';
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 2;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.16)' : '#E2E8F0';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.roundRect(x, y, boxSize, boxSize, radius);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.stroke();

      // Circular data modules matching Payment Details aesthetic
      const dotRadius = cell * 0.41;
      ctx.fillStyle = '#0D0D0E';
      ctx.beginPath();
      for (let r = 0; r < count; r++) {
        for (let c = 0; c < count; c++) {
          if (isFinder(r, c)) continue;
          if (qr.modules.get(r, c)) {
            const cx = x + pad + (c + 0.5) * cell;
            const cy = y + pad + (r + 0.5) * cell;
            ctx.moveTo(cx + dotRadius, cy);
            ctx.arc(cx, cy, dotRadius, 0, Math.PI * 2);
          }
        }
      }
      ctx.fill();

      // Three squircle finder eyes with muted grey inner pupils (matching PaymentStashModal)
      const finderCoords: Array<[number, number]> = [
        [0, 0],
        [0, count - 7],
        [count - 7, 0],
      ];
      for (const [r0, c0] of finderCoords) {
        const fx = x + pad + c0 * cell;
        const fy = y + pad + r0 * cell;

        ctx.strokeStyle = '#0D0D0E';
        ctx.lineWidth = cell * 0.96;
        ctx.beginPath();
        ctx.roundRect(
          fx + 0.48 * cell,
          fy + 0.48 * cell,
          6.04 * cell,
          6.04 * cell,
          1.85 * cell
        );
        ctx.stroke();

        ctx.fillStyle = '#8E929B';
        ctx.beginPath();
        ctx.roundRect(
          fx + 2 * cell,
          fy + 2 * cell,
          3 * cell,
          3 * cell,
          1.15 * cell
        );
        ctx.fill();
      }
    }

    const isClassicBnQr =
      lang === 'bn' &&
      typeof localStorage !== 'undefined' &&
      localStorage.getItem('clyde_font_pairing') === 'classic';
    ctx.fillStyle = captionColor;
    ctx.textAlign = 'center';
    ctx.font = lang === 'bn'
      ? (isClassicBnQr
          ? '500 7px "Siyam Rupali Letters", "Noto Sans Bengali", sans-serif'
          : '500 7px "Noto Sans Bengali", "Hind Siliguri", sans-serif')
      : '600 6.25px "JetBrains Mono", "Inter", monospace';
    ctx.fillText(
      lang === 'bn' ? 'পেমেন্ট QR' : 'SCAN TO PAY',
      x + boxSize / 2,
      y + boxSize + 9.5
    );
    ctx.restore();
  } catch {
    // Skip QR rendering gracefully on error
  }
}

function truncateTextToWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (!text || ctx.measureText(text).width <= maxWidth) return text;
  let end = text.length;
  while (end > 1 && ctx.measureText(`${text.slice(0, end)}..`).width > maxWidth) {
    end -= 1;
  }
  return `${text.slice(0, Math.max(1, end))}..`;
}

/**
 * Pre-warms Google Fonts "Lato" (English) & "Noto Sans Bengali" (Bangla) before drawing on canvas.
 * Cached so subsequent receipt generations resolve in 0ms.
 */
let receiptFontsLoadedPromise: Promise<void> | null = null;

function ensureReceiptFontsLoaded(): Promise<void> {
  if (receiptFontsLoadedPromise) {
    return receiptFontsLoadedPromise;
  }
  if (typeof document !== 'undefined' && document.fonts && typeof document.fonts.load === 'function') {
    receiptFontsLoadedPromise = Promise.race([
      Promise.all([
        document.fonts.load('300 24px "Bangla Taka"'),
        document.fonts.load('400 16px "Bangla Taka"'),
        document.fonts.load('500 18px "Bangla Taka"'),
        document.fonts.load('400 14px "Tiro Bangla Numerals"'),
        document.fonts.load('500 24px "Tiro Bangla Numerals"'),
        document.fonts.load('400 14px "Siyam Rupali Letters"'),
        document.fonts.load('500 16px "Siyam Rupali Letters"'),
        document.fonts.load('400 14px "Siyam Rupali Numerals"'),
        document.fonts.load('400 14px "Siyam Rupali Symbols"'),
        document.fonts.load('300 24px "Outfit"'),
        document.fonts.load('400 16px "Outfit"'),
        document.fonts.load('500 18px "Outfit"'),
        document.fonts.load('300 14px "Inter"'),
        document.fonts.load('400 16px "Inter"'),
        document.fonts.load('500 16px "Inter"'),
        document.fonts.load('400 14px "JetBrains Mono"'),
        document.fonts.load('500 14px "JetBrains Mono"'),
        document.fonts.load('400 16px "Manrope"'),
        document.fonts.load('500 16px "Manrope"'),
        document.fonts.load('400 18px "Bricolage Grotesque"'),
        document.fonts.load('500 24px "Bricolage Grotesque"'),
        document.fonts.load('400 14px "Geist Mono"'),
        document.fonts.load('400 14px "Hind Siliguri"'),
        document.fonts.load('500 14px "Hind Siliguri"'),
        document.fonts.load('400 14px "Noto Sans Bengali"'),
        document.fonts.load('500 16px "Noto Sans Bengali"'),
        document.fonts.load('400 14px "Anek Bangla Letters"'),
      ]).then(() => undefined),
      new Promise<void>((resolve) => setTimeout(resolve, 900)),
    ]).catch(() => {
      // Continue gracefully if offline or load fails
    });
    return receiptFontsLoadedPromise;
  }
  receiptFontsLoadedPromise = Promise.resolve();
  return receiptFontsLoadedPromise;
}

if (typeof window !== 'undefined') {
  const prewarm = () => {
    void ensureReceiptFontsLoaded();
  };
  if ('requestIdleCallback' in window) {
    (window as any).requestIdleCallback(prewarm, { timeout: 2500 });
  } else {
    setTimeout(prewarm, 1200);
  }
}

function drawDashedLine(
  ctx: CanvasRenderingContext2D,
  y: number,
  x1: number,
  x2: number,
  color = '#2A2D35',
  dash = [4, 3]
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.restore();
}

function drawDoubleLine(
  ctx: CanvasRenderingContext2D,
  y: number,
  x1: number,
  x2: number,
  color = '#353944'
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x1, y - 1.5);
  ctx.lineTo(x2, y - 1.5);
  ctx.moveTo(x1, y + 1.5);
  ctx.lineTo(x2, y + 1.5);
  ctx.stroke();
  ctx.restore();
}

/**
 * Converts a data:image/png;base64 string to a Blob reliably and synchronously.
 */
function dataUrlToBlob(dataUrl: string): Blob {
  try {
    const parts = dataUrl.split(',');
    const mime = parts[0].match(/:(.*?);/)?.[1] || 'image/png';
    const binary = atob(parts[1]);
    const array = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      array[i] = binary.charCodeAt(i);
    }
    return new Blob([array], { type: mime });
  } catch (e) {
    console.warn('dataUrlToBlob fallback:', e);
    return new Blob([], { type: 'image/png' });
  }
}

export interface ReceiptImageResult {
  kind?: 'png';
  dataUrl: string;
  blob: Blob;
  fileName: string;
}

export interface CreditCardStatementMeta {
  billingDay: number;
  lastStatementDate: Date;
  nextStatementDate: Date;
  billedStatementAmount: number;
  paidTowardBilled: number;
  unpaidCarryOver: number;
  netUnbilledThisMonth?: number;
  thisMonthSpend?: number;
  paymentsSinceCutoff?: number;
}

export interface CreditCardStatementPdfResult {
  kind: 'pdf';
  blob: Blob;
  fileName: string;
  previewPages: string[];
  plainTextSummary: string;
  billedCount: number;
  statementType?: 'billed' | 'unbilled';
}

/**
 * Generates an ultra-sharp, high-DPI POS receipt PNG using "Lato" (English)
 * and "Noto Sans Bengali" (Bangla) from Google Fonts. Displays the last 5 transactions
 * with transparent carry-forward opening balance math so all numbers mathematically balance.
 */
export async function generateReceiptPng(
  customer: Customer,
  transactions: Transaction[] = [],
  lang: Language = 'en',
  theme?: 'light' | 'dark',
  paymentProfile?: PaymentStashProfile | null
): Promise<ReceiptImageResult> {
  await ensureReceiptFontsLoaded();

  const isDark = theme
    ? theme === 'dark'
    : typeof document !== 'undefined'
    ? document.documentElement.classList.contains('dark')
    : true;

  // Minimalist theme-adaptive editorial palette aligned with CLYDE web design (two distinct versions, zero value boxes)
  const colors = isDark
    ? {
        paperBg: '#0C0D10',
        paperBorder: 'rgba(255, 255, 255, 0.1)',
        hairline: 'rgba(255, 255, 255, 0.08)',
        anchorRule: 'rgba(255, 255, 255, 0.18)',
        textPrimary: '#FAFAFA',
        textValue: '#F4F4F5',
        textRowDate: '#E4E4E7',
        textSecondary: '#D4D4D8',
        textTagSub: '#D4D4D8',
        textMuted: '#8B8D98',
        textSubtle: '#71717A',
        due: '#FB7185',
        paid: '#34D399',
        surplus: '#34D399',
        barcode: '#E4E4E7',
        watermark: '#FFFFFF'
      }
    : {
        paperBg: '#FFFFFF',
        paperBorder: '#E2E4E9',
        hairline: '#E4E4E7',
        anchorRule: 'rgba(24, 24, 27, 0.22)',
        textPrimary: '#09090B',
        textValue: '#18181B',
        textRowDate: '#27272A',
        textSecondary: '#3F3F46',
        textTagSub: '#52525B',
        textMuted: '#71717A',
        textSubtle: '#71717A',
        due: '#E11D48',
        paid: '#059669',
        surplus: '#059669',
        barcode: '#18181B',
        watermark: '#09090B'
      };

  const customerName = customer?.name?.trim() || (lang === 'bn' ? 'সম্মানিত গ্রাহক' : 'Valued Customer');
  const currencySymbol = getCurrencySymbol();
  const customerPhone = customer?.phone?.trim() || (lang === 'bn' ? 'প্রযোজ্য নয়' : 'N/A');
  const outstandingDue = typeof customer?.outstandingDue === 'number' && !isNaN(customer.outstandingDue)
    ? customer.outstandingDue
    : Number(customer?.outstandingDue) || 0;

  const cleanPrefix = customerName.replace(/[^\w\u0980-\u09FF]/g, '_').replace(/_+/g, '_').trim() || 'Customer';
  const custId = customer?.id ? String(customer.id) : '000000';
  const safeTransactions = Array.isArray(transactions) ? transactions : [];

  // Default to the last 5 transactions
  const displayTxs = safeTransactions.slice(0, 5);
  const fileName = `${cleanPrefix}_Receipt.png`;

  // Crisp 2.5x resolution (instant off-thread export, ultra sharp text)
  const scale = 2.5;
  const width = 360;
  const padX = 20;
  const contentWidth = width - padX * 2;
  const toothH = 4;

  const isClassicFonts =
    typeof localStorage !== 'undefined' && localStorage.getItem('clyde_font_pairing') === 'classic';

  const fontStack = (size: number, weight: 'normal' | '500' | '600' | 'bold' | '800' = 'normal') => {
    if (lang === 'bn') {
      const bnWeight = weight === 'normal' ? '400' : '500';
      const bnFamily = isClassicFonts
        ? '"Bangla Taka", "Siyam Rupali Numerals", "Siyam Rupali Symbols", "Manrope", "Siyam Rupali Letters", "Noto Sans Bengali", "Hind Siliguri", system-ui, -apple-system, sans-serif'
        : '"Bangla Taka", "Tiro Bangla Numerals", "Noto Sans Bengali", "Hind Siliguri", system-ui, -apple-system, sans-serif';
      return `${bnWeight} ${size}px ${bnFamily}`;
    }
    const studioWeight = weight === '800' ? '300' : weight === 'normal' ? '400' : '500';
    const family = isClassicFonts
      ? (weight === '800' ? '"Bangla Taka", "Bricolage Grotesque", "Manrope"' : '"Bangla Taka", "Manrope", "Hind Siliguri"')
      : (weight === '800' ? '"Bangla Taka", "Outfit", "Inter"' : '"Bangla Taka", "Inter", "Outfit"');
    return `${studioWeight} ${size}px ${family}, "Noto Sans Bengali", "Hind Siliguri", system-ui, -apple-system, sans-serif`;
  };

  const drawReceiptAmount = (
    text: string,
    x: number,
    y: number,
    align: 'left' | 'right',
    size: number,
    weight: 'normal' | '500' | '600' | 'bold' | '800' = 'bold',
  ) => {
    if (!ctx) return;
    if (lang !== 'bn' || currencySymbol !== '৳' || !text.includes('৳')) {
      ctx.textAlign = align;
      ctx.font = fontStack(size, weight);
      ctx.fillText(text, x, y);
      return;
    }

    const idx = text.indexOf('৳');
    const before = text.slice(0, idx);
    const after = text.slice(idx + 1);
    const bnFamily = isClassicFonts
      ? '"Bangla Taka", "Siyam Rupali Numerals", "Siyam Rupali Symbols", "Manrope", "Siyam Rupali Letters", "Noto Sans Bengali", "Hind Siliguri", system-ui, -apple-system, sans-serif'
      : '"Bangla Taka", "Tiro Bangla Numerals", "Noto Sans Bengali", "Hind Siliguri", system-ui, -apple-system, sans-serif';
    const mainFont = fontStack(size, weight);
    const takaSize = Math.max(7, Math.round(size * 0.86 * 10) / 10);
    const takaFont = `300 ${takaSize}px ${bnFamily}`;

    ctx.font = mainFont;
    const beforeW = before ? ctx.measureText(before).width : 0;
    const afterW = after ? ctx.measureText(after).width : 0;
    ctx.font = takaFont;
    const takaW = ctx.measureText('৳').width;

    const totalW = beforeW + takaW + afterW;
    let curX = align === 'right' ? x - totalW : x;

    ctx.textAlign = 'left';
    if (before) {
      ctx.font = mainFont;
      ctx.fillText(before, curX, y);
      curX += beforeW;
    }

    const prevAlpha = ctx.globalAlpha;
    ctx.globalAlpha = prevAlpha * 0.6;
    ctx.font = takaFont;
    ctx.fillText('৳', curX, y);
    ctx.globalAlpha = prevAlpha;
    curX += takaW;

    if (after) {
      ctx.font = mainFont;
      ctx.fillText(after, curX, y);
    }
  };

  const rowTagMetas = displayTxs.map((tx) => getTagMeta(tx?.tag, tx?.type));
  const tagVisualMap = new Map<string, HTMLImageElement>();
  const themeTagToken = isDark ? 'dark' : 'light';
  await Promise.all(
    rowTagMetas.map(async (meta, idx) => {
      if (!meta) return;
      const cacheKey = `${meta.id}:${meta.type || ''}:${themeTagToken}:${meta.logoDataUrl ? 'logo' : meta.color}`;
      if (tagVisualMap.has(cacheKey)) return;
      const img = await loadReceiptTagVisual(meta, isDark);
      if (img) {
        tagVisualMap.set(cacheKey, img);
      }
      void idx;
    })
  );

  const paymentQrUrl = resolvePaymentQrUrl(paymentProfile);

  const hasRowSubLine = (tx: Transaction, idx: number) =>
    Boolean(tx?.description?.trim() || rowTagMetas[idx]);
  const getRowHeight = (tx: Transaction, idx: number) => (hasRowSubLine(tx, idx) ? 40 : 26);
  const rowsHeight = displayTxs.length > 0 
    ? displayTxs.reduce((acc, tx, idx) => acc + getRowHeight(tx, idx), 0)
    : 36;

  const topPad = toothH + 16;
  const headerHeight = 42;
  const metaHeight = paymentQrUrl ? 88 : 64;
  const openingBalHeight = 30;
  const tableHeaderHeight = 22;
  const tableSpacing = 8;
  const totalsHeight = 62;
  const balanceHeight = 56;
  const barcodeHeight = 46;
  const bottomPad = 14 + toothH;

  const totalHeight = topPad 
    + headerHeight 
    + metaHeight 
    + openingBalHeight 
    + tableHeaderHeight 
    + rowsHeight 
    + tableSpacing 
    + totalsHeight 
    + balanceHeight 
    + barcodeHeight 
    + bottomPad;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(totalHeight * scale);
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('Canvas 2D context is not available');
  }

  ctx.scale(scale, scale);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const drawHairline = (y: number, color = colors.hairline, lineW = 0.75) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineW;
    ctx.beginPath();
    ctx.moveTo(padX, y);
    ctx.lineTo(width - padX, y);
    ctx.stroke();
    ctx.restore();
  };

  // Minimalist paper surface + subtle corner ClydeMark watermark clipped cleanly to receipt silhouette
  ctx.save();
  drawReceiptSilhouette(ctx, width, totalHeight, 6, toothH);
  ctx.fillStyle = colors.paperBg;
  ctx.fill();
  ctx.clip();
  drawClydeWatermark(ctx, width, totalHeight, 175, isDark ? 0.048 : 0.042, colors.watermark, true);
  ctx.restore();

  ctx.save();
  drawReceiptSilhouette(ctx, width, totalHeight, 6, toothH);
  ctx.strokeStyle = colors.paperBorder;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  let curY = toothH + 16;

  // 1. ARCHITECTURAL HEADER (Original CLYDE Wordmark Left + Receipt Type Right)
  drawHairline(curY - 4, colors.anchorRule, 1.35);
  drawClydeWordmark(ctx, padX, curY + 7, 11, colors.textPrimary, false);

  ctx.fillStyle = colors.textMuted;
  ctx.textAlign = 'right';
  ctx.font = fontStack(8.5, '600');
  const subText = lang === 'bn' ? 'লেনদেন রসিদ' : 'RECEIPT SLIP';
  ctx.fillText(subText, width - padX, curY + 16);

  curY += 34;
  drawHairline(curY, colors.hairline, 0.75);
  curY += 10;

  // 2. METADATA SECTION (Clean open typography, with Payment QR anchored top-right)
  const now = new Date();
  const dateStr = now.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', { day: '2-digit', month: 'short', year: 'numeric' });
  const timeStr = now.toLocaleTimeString(lang === 'bn' ? 'bn-BD' : 'en-US', { hour: '2-digit', minute: '2-digit' });
  const slipNo = `CL-${custId.slice(-6).toUpperCase()}`;

  const qrBoxSize = 66;
  const qrReserveW = paymentQrUrl ? qrBoxSize + 14 : 0;
  const leftMetaMaxX = width - padX - qrReserveW;

  ctx.textAlign = 'left';
  ctx.font = fontStack(8.5, '600');
  ctx.fillStyle = colors.textMuted;
  ctx.fillText(`${lang === 'bn' ? 'রসিদ নং' : 'SLIP NO'} `, padX, curY + 11);
  ctx.fillStyle = colors.textValue;
  ctx.font = fontStack(8.5, 'bold');
  ctx.fillText(slipNo, padX + 46, curY + 11);

  if (paymentQrUrl) {
    await drawPaymentQrCanvas(
      ctx,
      paymentQrUrl,
      width - padX - qrBoxSize,
      curY + 1,
      qrBoxSize,
      isDark,
      colors.textMuted,
      lang
    );

    ctx.textAlign = 'left';
    ctx.fillStyle = colors.textMuted;
    ctx.font = fontStack(8, 'normal');
    ctx.fillText(`${dateStr} · ${timeStr}`, padX, curY + 25);

    ctx.font = fontStack(9.5, 'bold');
    const fittedCustName = truncateTextToWidth(ctx, customerName, Math.max(80, leftMetaMaxX - (padX + 44)));
    ctx.textAlign = 'left';
    ctx.font = fontStack(8.5, '600');
    ctx.fillStyle = colors.textMuted;
    ctx.fillText(`${lang === 'bn' ? 'গ্রাহক' : 'CLIENT'} `, padX, curY + 41);
    ctx.fillStyle = colors.textPrimary;
    ctx.font = fontStack(9.5, 'bold');
    ctx.fillText(fittedCustName, padX + 44, curY + 41);

    ctx.textAlign = 'left';
    ctx.font = fontStack(8.5, '600');
    ctx.fillStyle = colors.textMuted;
    ctx.fillText(`${lang === 'bn' ? 'ফোন' : 'PHONE'} `, padX, curY + 56);
    ctx.fillStyle = colors.textSecondary;
    ctx.font = fontStack(8.75, 'normal');
    const fittedPhone = truncateTextToWidth(ctx, customerPhone, Math.max(80, leftMetaMaxX - (padX + 44)));
    ctx.fillText(fittedPhone, padX + 44, curY + 56);

    ctx.textAlign = 'left';
    ctx.font = fontStack(7.75, 'normal');
    ctx.fillStyle = colors.textMuted;
    ctx.fillText(
      lang === 'bn'
        ? `সর্বশেষ ${safeFormatNumber(displayTxs.length, lang)}টি লেনদেনের হিসাব`
        : `Recent ${displayTxs.length} transactions included`,
      padX,
      curY + 72
    );

    curY += 88;
  } else {
    ctx.textAlign = 'right';
    ctx.fillStyle = colors.textMuted;
    ctx.font = fontStack(8.5, 'normal');
    ctx.fillText(`${dateStr} · ${timeStr}`, width - padX, curY + 10);

    const displayCustName = customerName.length > 24 ? customerName.slice(0, 22) + '..' : customerName;
    ctx.textAlign = 'left';
    ctx.font = fontStack(8.5, '600');
    ctx.fillStyle = colors.textMuted;
    ctx.fillText(`${lang === 'bn' ? 'গ্রাহক' : 'CLIENT'} `, padX, curY + 26);
    ctx.fillStyle = colors.textPrimary;
    ctx.font = fontStack(9.5, 'bold');
    ctx.fillText(displayCustName, padX + 44, curY + 26);

    ctx.textAlign = 'left';
    ctx.font = fontStack(8.5, '600');
    ctx.fillStyle = colors.textMuted;
    ctx.fillText(`${lang === 'bn' ? 'ফোন' : 'PHONE'} `, padX, curY + 41);
    ctx.fillStyle = colors.textSecondary;
    ctx.font = fontStack(9, 'normal');
    ctx.fillText(customerPhone, padX + 44, curY + 41);

    ctx.textAlign = 'left';
    ctx.font = fontStack(8, 'normal');
    ctx.fillStyle = colors.textMuted;
    ctx.fillText(
      lang === 'bn' 
        ? `সর্বশেষ ${safeFormatNumber(displayTxs.length, lang)}টি লেনদেনের হিসাব` 
        : `Recent ${displayTxs.length} transactions included`,
      padX,
      curY + 56
    );

    curY += 66;
  }

  drawHairline(curY, colors.hairline, 0.75);
  curY += 8;

  // 3. CARRY-FORWARD OPENING BALANCE CALCULATION
  const periodDues = displayTxs
    .filter(tx => tx && tx.type === 'due')
    .reduce((sum, tx) => sum + (Number(tx.amount) || 0), 0);

  const periodPayments = displayTxs
    .filter(tx => tx && tx.type === 'payment')
    .reduce((sum, tx) => sum + (Number(tx.amount) || 0), 0);

  const netPeriodMovement = periodDues - periodPayments;
  const currentBalance = outstandingDue;
  const openingBalance = currentBalance - netPeriodMovement;

  ctx.font = fontStack(8.5, '600');
  ctx.fillStyle = colors.textMuted;
  ctx.textAlign = 'left';
  ctx.fillText(lang === 'bn' ? 'পূর্বের জের (B/F)' : 'OPENING BALANCE (B/F)', padX, curY + 10);
  ctx.fillStyle = colors.textValue;
  drawReceiptAmount(`${currencySymbol} ${safeFormatNumber(openingBalance, lang)}`, width - padX, curY + 10, 'right', 9.5, 'bold');

  curY += 22;
  drawHairline(curY, colors.anchorRule, 0.9);
  curY += 8;

  // 4. TABLE HEADER (no background card)
  ctx.font = fontStack(8, 'bold');
  ctx.fillStyle = colors.textMuted;

  ctx.textAlign = 'left';
  ctx.fillText(lang === 'bn' ? 'তারিখ ও বিবরণ' : 'DATE & DETAILS', padX, curY + 9);

  ctx.textAlign = 'center';
  ctx.fillText(lang === 'bn' ? 'ধরন' : 'TYPE', padX + contentWidth * 0.54, curY + 9);

  ctx.textAlign = 'right';
  ctx.fillText(lang === 'bn' ? 'পরিমাণ' : 'AMOUNT', width - padX, curY + 9);

  curY += 20;
  drawHairline(curY, colors.hairline, 0.65);
  curY += 6;

  // 5. TRANSACTION ROWS
  if (displayTxs.length === 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.textSubtle;
    ctx.font = fontStack(9, 'normal');
    ctx.fillText(lang === 'bn' ? 'কোন লেনদেন নেই' : 'No transactions recorded', width / 2, curY + 18);
    curY += 36;
  } else {
    displayTxs.forEach((tx, idx) => {
      const txDate = parseTxDate(tx.date);
      const rowDateStr = txDate.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', { day: '2-digit', month: 'short' });
      const rowTimeStr = txDate.toLocaleTimeString(lang === 'bn' ? 'bn-BD' : 'en-US', { hour: '2-digit', minute: '2-digit' });
      const isTxDue = tx.type === 'due';
      const typeLabel = isTxDue ? (lang === 'bn' ? 'বকেয়া' : 'Due') : (lang === 'bn' ? 'আদায়' : 'Paid');
      const sign = isTxDue ? '+' : '-';
      const amountStr = `${sign} ${currencySymbol}${lang === 'bn' ? ' ' : ''}${safeFormatNumber(tx.amount, lang)}`;
      const tagMeta = rowTagMetas[idx];
      const hasDesc = !!tx.description?.trim();
      const showSubLine = hasDesc || Boolean(tagMeta);
      const rowH = showSubLine ? 40 : 26;

      if (idx > 0) {
        drawHairline(curY - 1, colors.hairline, 0.45);
      }

      // Date, Clean Typographic Type (no bracket box), Amount
      ctx.textAlign = 'left';
      ctx.fillStyle = colors.textRowDate;
      ctx.font = fontStack(8.5, 'normal');
      ctx.fillText(`${rowDateStr} · ${rowTimeStr}`, padX, curY + 12);

      ctx.textAlign = 'center';
      ctx.fillStyle = isTxDue ? colors.due : colors.paid;
      ctx.font = fontStack(8.5, '600');
      ctx.fillText(typeLabel, padX + contentWidth * 0.54, curY + 12);

      ctx.fillStyle = isTxDue ? colors.due : colors.paid;
      drawReceiptAmount(amountStr, width - padX, curY + 12, 'right', 9.5, 'bold');

      // Sub-line: Tag icon/logo + description
      if (showSubLine) {
        drawCornerDownRight(ctx, padX + 4, curY + 17, 8.5, colors.textMuted);

        let subTextX = padX + 16;

        if (tagMeta) {
          const cacheKey = `${tagMeta.id}:${tagMeta.type || ''}:${themeTagToken}:${tagMeta.logoDataUrl ? 'logo' : tagMeta.color}`;
          const tagImg = tagVisualMap.get(cacheKey);
          if (tagImg) {
            const natW = Math.max(1, tagImg.naturalWidth || tagImg.width || 24);
            const natH = Math.max(1, tagImg.naturalHeight || tagImg.height || 24);
            const maxH = 10.5;
            const maxW = tagMeta.logoDataUrl ? 17 : 10.5;
            const fitScale = Math.min(maxW / natW, maxH / natH);
            const drawW = Math.max(6, natW * fitScale);
            const drawH = Math.max(6, natH * fitScale);
            const drawX = subTextX;
            const drawY = curY + 17 + (maxH - drawH) / 2;

            ctx.save();
            if (tagMeta.logoDataUrl) {
              ctx.beginPath();
              ctx.roundRect(drawX, drawY, drawW, drawH, 2);
              if (isDark) {
                ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
                ctx.fill();
              }
              ctx.clip();
            }
            ctx.drawImage(tagImg, drawX, drawY, drawW, drawH);
            ctx.restore();

            subTextX += drawW + 4.5;
          }
        }

        const rawSubText = hasDesc
          ? tx.description!.trim()
          : tagMeta
          ? (lang === 'bn' ? tagMeta.bn : tagMeta.en)
          : '';

        if (rawSubText) {
          ctx.textAlign = 'left';
          ctx.fillStyle = colors.textTagSub;
          ctx.font = fontStack(8.25, 'normal');
          const availableW = Math.max(60, width - padX - subTextX);
          const fittedText = truncateTextToWidth(ctx, rawSubText, availableW);
          ctx.fillText(fittedText, subTextX, curY + 26);
        }
      }

      curY += rowH;
    });
  }

  curY += 6;
  drawHairline(curY, colors.anchorRule, 0.9);
  curY += 10;

  // 6. PERIOD TOTALS
  ctx.font = fontStack(8.75, 'normal');
  ctx.fillStyle = colors.textMuted;
  ctx.textAlign = 'left';
  ctx.fillText(lang === 'bn' ? 'মোট বিল / বকেয়া:' : 'Period Invoiced:', padX, curY + 10);
  ctx.fillStyle = colors.due;
  drawReceiptAmount(`+ ${currencySymbol}${lang === 'bn' ? ' ' : ''}${safeFormatNumber(periodDues, lang)}`, width - padX, curY + 10, 'right', 9, 'bold');

  ctx.font = fontStack(8.75, 'normal');
  ctx.fillStyle = colors.textMuted;
  ctx.textAlign = 'left';
  ctx.fillText(lang === 'bn' ? 'মোট প্রাপ্ত আদায়:' : 'Period Paid:', padX, curY + 25);
  ctx.fillStyle = colors.paid;
  drawReceiptAmount(`- ${currencySymbol}${lang === 'bn' ? ' ' : ''}${safeFormatNumber(periodPayments, lang)}`, width - padX, curY + 25, 'right', 9, 'bold');

  ctx.font = fontStack(8.75, '600');
  ctx.fillStyle = colors.textSecondary;
  ctx.textAlign = 'left';
  ctx.fillText(lang === 'bn' ? 'নিট পরিবর্তন:' : 'Net Period Movement:', padX, curY + 40);
  ctx.fillStyle = netPeriodMovement >= 0 ? colors.due : colors.paid;
  drawReceiptAmount(`${netPeriodMovement >= 0 ? '+' : '-'} ${currencySymbol}${lang === 'bn' ? ' ' : ''}${safeFormatNumber(Math.abs(netPeriodMovement), lang)}`, width - padX, curY + 40, 'right', 9, 'bold');

  curY += 50;
  drawHairline(curY, colors.hairline, 0.75);
  curY += 12;

  // 7. CURRENT BALANCE (minimalist editorial display, zero boxes or bracket frames)
  const isSettled = outstandingDue === 0;
  const isDue = outstandingDue > 0;

  let statusColor = colors.due;
  let statusText = lang === 'bn' ? 'বকেয়া রয়েছে' : 'Outstanding';

  if (isSettled) {
    statusColor = colors.paid;
    statusText = lang === 'bn' ? 'পরিশোধিত' : 'Settled';
  } else if (!isDue) {
    statusColor = colors.surplus;
    statusText = lang === 'bn' ? 'অগ্রিম জমা' : 'Advance';
  }

  const balanceDisplay = isSettled
    ? `${currencySymbol} 0`
    : `${outstandingDue < 0 ? '- ' : ''}${currencySymbol} ${safeFormatNumber(Math.abs(outstandingDue), lang)}`;

  ctx.textAlign = 'left';
  ctx.font = fontStack(8.5, '600');
  ctx.fillStyle = colors.textMuted;
  ctx.fillText(lang === 'bn' ? 'বর্তমান স্থিতি' : 'NET RECEIVABLE', padX, curY + 10);

  ctx.textAlign = 'right';
  ctx.font = fontStack(8.5, '600');
  ctx.fillStyle = statusColor;
  ctx.fillText(statusText, width - padX, curY + 10);

  // Light display hero amount
  ctx.fillStyle = statusColor;
  drawReceiptAmount(balanceDisplay, padX, curY + 38, 'left', 24, '800');

  curY += 52;
  drawHairline(curY, colors.hairline, 0.75);
  curY += 10;

  // 8. BARCODE STRIP (Clean monochrome footer)
  ctx.save();
  const barcodeY = curY;
  const barcodeH = 14;
  const barPattern = [2, 1, 3, 1, 4, 2, 1, 3, 2, 1, 4, 1, 2, 3, 1, 4, 2, 1, 3, 2, 1, 3, 2, 1, 4, 2, 1, 3, 1, 2, 4];
  const barTotalW = barPattern.reduce((sum, w) => sum + w + 1.2, 0);
  let barCurX = (width - barTotalW) / 2;

  ctx.fillStyle = colors.barcode;
  barPattern.forEach((w) => {
    ctx.fillRect(barCurX, barcodeY, w, barcodeH);
    barCurX += w + 1.2;
  });

  ctx.font = fontStack(8, '500');
  ctx.fillStyle = colors.textSubtle;
  ctx.textAlign = 'center';
  ctx.fillText(slipNo, width / 2, barcodeY + barcodeH + 12);

  ctx.restore();

  // Instant async blob export without blocking image.decode() wait
  const exportResult = await new Promise<ReceiptImageResult>((resolve, reject) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob((b) => {
        if (b) {
          const dataUrl = URL.createObjectURL(b);
          resolve({ dataUrl, blob: b, fileName });
        } else {
          try {
            const fallbackUrl = canvas.toDataURL('image/png');
            resolve({ dataUrl: fallbackUrl, blob: dataUrlToBlob(fallbackUrl), fileName });
          } catch (fallbackErr) {
            reject(fallbackErr instanceof Error ? fallbackErr : new Error(String(fallbackErr)));
          }
        }
      }, 'image/png');
    } else {
      try {
        const dataUrl = canvas.toDataURL('image/png');
        const blob = dataUrlToBlob(dataUrl);
        resolve({ dataUrl, blob, fileName });
      } catch (err) {
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    }
  });

  return exportResult;
}

/**
 * Triggers download of the generated receipt PNG on user action.
 */
export function downloadReceiptImage(dataUrl: string, fileName: string) {
  try {
    const link = document.createElement('a');
    link.download = fileName;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      if (link.parentNode) {
        link.parentNode.removeChild(link);
      }
    }, 200);
  } catch (err) {
    console.warn('downloadReceiptImage error:', err);
  }
}

/**
 * Copies the receipt PNG to the system clipboard (if supported).
 */
export async function copyReceiptImage(blob: Blob): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof window.ClipboardItem !== 'undefined') {
      const item = new ClipboardItem({ 'image/png': blob });
      await navigator.clipboard.write([item]);
      return true;
    }
  } catch (err) {
    console.error('Clipboard copy failed:', err);
  }
  return false;
}

/**
 * Native file share via Web Share API (if supported on mobile/tablet).
 */
export async function shareReceiptImage(blob: Blob, fileName: string, customerName: string): Promise<boolean> {
  if (isNativeAndroid()) {
    return shareNativeFile(blob, fileName, `CLYDE - ${customerName}`, `Transaction Receipt for ${customerName}`);
  }
  try {
    if (typeof navigator !== 'undefined' && 'canShare' in navigator && typeof File !== 'undefined') {
      const file = new File([blob], fileName, { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `CLYDE - ${customerName}`,
          text: `Transaction Receipt for ${customerName}`
        });
        return true;
      }
    }
  } catch (err) {
    if ((err as Error)?.name !== 'AbortError') {
      console.error('Web share failed:', err);
    }
  }
  return false;
}

/**
 * Generates a minimal, text-only bank-statement-style PDF containing either billed or unbilled
 * transactions for a credit card account. Renders onto crisp A4 canvas pages (guaranteeing full
 * Bengali & Taka glyph fidelity) and wraps them into a multi-page A4 PDF via jsPDF.
 */
export async function generateCreditCardStatementPdf(
  customer: Customer,
  statementTransactions: Transaction[] = [],
  meta?: CreditCardStatementMeta | null,
  lang: Language = 'en',
  statementType: 'billed' | 'unbilled' = 'billed',
  paymentProfile?: PaymentStashProfile | null
): Promise<CreditCardStatementPdfResult> {
  await ensureReceiptFontsLoaded();
  const pdfPaymentQrUrl = resolvePaymentQrUrl(paymentProfile);

  const isUnbilled = statementType === 'unbilled';
  const currencySymbol = getCurrencySymbol();
  const customerName = customer?.name?.trim() || (lang === 'bn' ? 'ক্রেডিট কার্ড হিসাব' : 'Credit Card Account');
  const customerPhone = customer?.phone?.trim() || (lang === 'bn' ? 'প্রযোজ্য নয়' : 'N/A');
  const outstandingDue = typeof customer?.outstandingDue === 'number' && !isNaN(customer.outstandingDue)
    ? customer.outstandingDue
    : Number(customer?.outstandingDue) || 0;
  const billingDay = meta?.billingDay || Math.min(31, Math.max(1, customer?.billingDay || 15));

  const cleanPrefix = customerName.replace(/[^\w\u0980-\u09FF]/g, '_').replace(/_+/g, '_').trim() || 'Card';
  const fileName = `${cleanPrefix}_${isUnbilled ? 'Unbilled' : 'Billed'}_Statement.pdf`;

  const sortedEntries = [...(Array.isArray(statementTransactions) ? statementTransactions : [])].sort(
    (a, b) => parseTxDate(a.date).getTime() - parseTxDate(b.date).getTime()
  );

  const totalStatementCharges = sortedEntries
    .filter((tx) => tx && tx.type === 'due')
    .reduce((sum, tx) => sum + (Number(tx.amount) || 0), 0);
  const totalStatementCredits = sortedEntries
    .filter((tx) => tx && tx.type === 'payment')
    .reduce((sum, tx) => sum + (Number(tx.amount) || 0), 0);

  const rawNet = Math.max(0, totalStatementCharges - totalStatementCredits);
  const statementBalance = isUnbilled
    ? (meta?.netUnbilledThisMonth ?? rawNet)
    : (meta?.billedStatementAmount ?? rawNet);
  const netEntriesDelta = totalStatementCharges - totalStatementCredits;
  const openingOrCarryDue = isUnbilled
    ? (meta?.unpaidCarryOver ?? 0)
    : Math.max(0, statementBalance - netEntriesDelta);
  const closedOnStr = (isUnbilled ? meta?.nextStatementDate : meta?.lastStatementDate)
    ? (isUnbilled ? meta!.nextStatementDate : meta!.lastStatementDate).toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      })
    : new Date().toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      });

  const now = new Date();
  const generatedStr = now.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });

  // A4 layout in logical pt — crisp 2.2x render for fast responsive generation and high legibility
  const pageW = 595;
  const pageH = 842;
  const scale = 2.2;
  const padX = 42;
  const rightX = pageW - padX;
  const yieldToMainThread = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

  const isClassicFonts =
    typeof localStorage !== 'undefined' && localStorage.getItem('clyde_font_pairing') === 'classic';

  const fontDisplay = (size: number, weight: '500' | '600' | 'bold' = 'bold') => {
    const w = weight === 'bold' && size >= 20 ? '300' : weight === 'bold' ? '500' : '400';
    if (lang === 'bn') {
      const bnFamily = isClassicFonts
        ? '"Bangla Taka", "Siyam Rupali Numerals", "Siyam Rupali Symbols", "Bricolage Grotesque", "Manrope", "Anek Bangla Letters", "Siyam Rupali Letters", "Noto Sans Bengali", sans-serif'
        : '"Bangla Taka", "Tiro Bangla Numerals", "Outfit", "Inter", "Noto Sans Bengali", sans-serif';
      return `${w} ${size}px ${bnFamily}`;
    }
    const family = isClassicFonts
      ? '"Bangla Taka", "Bricolage Grotesque", "Manrope", "Hind Siliguri", "Noto Sans Bengali", sans-serif'
      : '"Bangla Taka", "Outfit", "Inter", "Noto Sans Bengali", "Hind Siliguri", sans-serif';
    return `${w} ${size}px ${family}`;
  };

  const fontSans = (size: number, weight: 'normal' | '500' | '600' | 'bold' = 'normal') => {
    const w = weight === 'normal' ? '400' : '500';
    if (lang === 'bn') {
      const bnFamily = isClassicFonts
        ? '"Bangla Taka", "Siyam Rupali Numerals", "Siyam Rupali Symbols", "Manrope", "Siyam Rupali Letters", "Noto Sans Bengali", -apple-system, sans-serif'
        : '"Bangla Taka", "Tiro Bangla Numerals", "Inter", "Noto Sans Bengali", -apple-system, sans-serif';
      return `${w} ${size}px ${bnFamily}`;
    }
    const family = isClassicFonts
      ? '"Bangla Taka", "Manrope", "Hind Siliguri", "Noto Sans Bengali", -apple-system, sans-serif'
      : '"Bangla Taka", "Inter", "Noto Sans Bengali", "Hind Siliguri", -apple-system, sans-serif';
    return `${w} ${size}px ${family}`;
  };

  const monoFontDisabled =
    typeof localStorage !== 'undefined' && localStorage.getItem('clyde_mono_font_disabled') === 'true';

  const fontMono = (size: number, weight: 'normal' | '500' | '600' | 'bold' = 'normal') => {
    if (monoFontDisabled && lang !== 'bn') {
      return fontSans(size, weight);
    }
    const w = weight === 'normal' ? '400' : '500';
    if (lang === 'bn') {
      const bnFamily = isClassicFonts
        ? '"Bangla Taka", "Siyam Rupali Numerals", "Siyam Rupali Symbols", "IBM Plex Mono", "Geist Mono", "Siyam Rupali Letters", "Noto Sans Bengali", ui-monospace, monospace'
        : '"Bangla Taka", "Tiro Bangla Numerals", "JetBrains Mono", "Noto Sans Bengali", ui-monospace, monospace';
      return `${w} ${size}px ${bnFamily}`;
    }
    const family = isClassicFonts
      ? '"Bangla Taka", "IBM Plex Mono", "Geist Mono", "Hind Siliguri", ui-monospace, monospace'
      : '"Bangla Taka", "JetBrains Mono", "Hind Siliguri", ui-monospace, monospace';
    return `${w} ${size}px ${family}`;
  };

  const setTracking = (ctx: CanvasRenderingContext2D, spacing: string) => {
    if ('letterSpacing' in ctx) {
      (ctx as any).letterSpacing = spacing;
    }
  };

  // Render Bangla Statement PDF currency symbol (৳) subtly lighter without affecting English PDFs
  const drawPdfAmount = (
    pCtx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    align: 'left' | 'right',
    size: number,
    weight: 'normal' | '500' | '600' | 'bold' = 'normal'
  ) => {
    if (lang !== 'bn' || currencySymbol !== '৳' || !text.includes('৳')) {
      pCtx.textAlign = align;
      pCtx.font = fontMono(size, weight);
      pCtx.fillText(text, x, y);
      return;
    }

    const idx = text.indexOf('৳');
    const before = text.slice(0, idx);
    const after = text.slice(idx + 1);
    const mainFont = fontMono(size, weight);
    const bnFamily = isClassicFonts
      ? '"Bangla Taka", "Siyam Rupali Numerals", "Siyam Rupali Symbols", "IBM Plex Mono", "Geist Mono", "Siyam Rupali Letters", "Noto Sans Bengali", ui-monospace, monospace'
      : '"Bangla Taka", "Tiro Bangla Numerals", "JetBrains Mono", "Noto Sans Bengali", ui-monospace, monospace';
    const takaSize = Math.max(7, Math.round(size * 0.84 * 10) / 10);
    const takaFont = `300 ${takaSize}px ${bnFamily}`;

    pCtx.font = mainFont;
    const beforeW = before ? pCtx.measureText(before).width : 0;
    const afterW = after ? pCtx.measureText(after).width : 0;
    pCtx.font = takaFont;
    const takaW = pCtx.measureText('৳').width;
    const takaGap = after ? Math.max(2.2, size * 0.24) : 0;

    const totalW = beforeW + takaW + takaGap + afterW;
    let curX = align === 'right' ? x - totalW : x;

    pCtx.textAlign = 'left';
    if (before) {
      pCtx.font = mainFont;
      pCtx.fillText(before, curX, y);
      curX += beforeW;
    }

    pCtx.font = takaFont;
    pCtx.fillText('৳', curX, y);
    curX += takaW + takaGap;

    if (after) {
      pCtx.font = mainFont;
      pCtx.fillText(after, curX, y);
    }
  };

  // Pure monochrome editorial ink palette (no colors, no text boxes)
  const inkPrimary = '#09090B';
  const inkSecondary = '#3F3F46';
  const inkMuted = '#71717A';
  const hairline = '#E4E4E7';
  const rowHairline = '#F1F1F4';
  const anchorRule = '#18181B';

  const pages: HTMLCanvasElement[] = [];

  const createPageCanvas = () => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(pageW * scale);
    canvas.height = Math.round(pageH * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context is not available');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.scale(scale, scale);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, pageW, pageH);
    drawClydeWatermark(ctx, pageW, pageH, 320, 0.036, '#09090B', true);
    pages.push(canvas);
    return ctx;
  };

  const drawRule = (ctx: CanvasRenderingContext2D, y: number, color = hairline, lineWidth = 0.75) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.moveTo(padX, y);
    ctx.lineTo(rightX, y);
    ctx.stroke();
    ctx.restore();
  };

  const maskedAccNo = (customer?.id ? customer.id.replace(/[^a-zA-Z0-9]/g, '').slice(0, 10).toUpperCase() : '123567744').padEnd(10, '0');

  // Dates
  const startDate = sortedEntries.length > 0
    ? parseTxDate(sortedEntries[0].date)
    : (meta?.lastStatementDate || now);
  const endDate = isUnbilled
    ? now
    : (sortedEntries.length > 0 ? parseTxDate(sortedEntries[sortedEntries.length - 1].date) : now);
  const startDateNumStr = `${startDate.getMonth() + 1}/${startDate.getDate()}/${startDate.getFullYear()}`;
  const endDateNumStr = `${endDate.getMonth() + 1}/${endDate.getDate()}/${endDate.getFullYear()}`;
  const monthYearStr = isUnbilled
    ? (lang === 'bn' ? 'চলতি আনবিল্ড সাইকেল' : `Current Cycle (${endDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })})`)
    : endDate.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', { month: 'long', year: 'numeric' });

  // Cleanly balanced columns for legible 10pt-10.5pt entries
  const colDateX = padX;
  const colDescX = padX + 78;
  const colDescMaxW = 204;
  const colAmountX = padX + 368;
  const colFeesX = padX + 434;
  const colTotalX = rightX;

  const uniqueBillerId = customer?.id
    ? `CARD-ID-${customer.id.replace(/[^a-zA-Z0-9]/g, '').slice(0, 10).toUpperCase()}`
    : 'CARD-ID-8472910384';

  const drawBarcode = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, codeStr: string) => {
    ctx.save();
    ctx.fillStyle = inkPrimary;
    let seed = 0;
    for (let i = 0; i < codeStr.length; i++) {
      seed = (seed * 31 + codeStr.charCodeAt(i)) & 0xffffffff;
    }
    const numBars = 36;
    const barUnit = w / (numBars * 1.55);
    let curX = x;
    for (let i = 0; i < numBars; i++) {
      const isThick = ((seed >> (i % 22)) ^ (i * 5)) % 3 === 0;
      const bW = isThick ? barUnit * 1.55 : barUnit * 0.8;
      ctx.fillRect(curX, y, bW, h);
      curX += bW + barUnit * 0.7;
      if (curX > x + w) break;
    }
    ctx.restore();
  };

  const drawPageHeader = async (ctx: CanvasRenderingContext2D) => {
    // Architectural monochrome masthead hairline
    drawRule(ctx, 36, anchorRule, 1.4);

    // 1. Top Left: "Billed Statement" / "Unbilled Statement" modern geometric display title
    ctx.save();
    setTracking(ctx, '-0.5px');
    ctx.fillStyle = inkPrimary;
    ctx.font = fontDisplay(22, 'bold');
    ctx.textAlign = 'left';
    ctx.fillText(
      isUnbilled
        ? (lang === 'bn' ? 'আনবিল্ড স্টেটমেন্ট' : 'Unbilled Statement')
        : (lang === 'bn' ? 'বিল্ড স্টেটমেন্ট' : 'Billed Statement'),
      padX,
      68
    );
    ctx.restore();

    // ACCOUNT label & value
    ctx.save();
    setTracking(ctx, '0.9px');
    ctx.fillStyle = inkMuted;
    ctx.font = fontMono(8, '600');
    ctx.textAlign = 'left';
    ctx.fillText(lang === 'bn' ? 'হিসাব' : 'ACCOUNT', padX, 98);
    ctx.restore();

    ctx.fillStyle = inkPrimary;
    ctx.font = fontSans(10.5, '600');
    ctx.textAlign = 'left';
    ctx.fillText(`${customerName}  ·  ${maskedAccNo}`, padX, 113);

    // PERIOD label & value
    ctx.save();
    setTracking(ctx, '0.9px');
    ctx.fillStyle = inkMuted;
    ctx.font = fontMono(8, '600');
    ctx.fillText(lang === 'bn' ? 'সময়কাল' : 'PERIOD', padX, 134);
    ctx.restore();

    ctx.fillStyle = inkPrimary;
    ctx.font = fontMono(10, '500');
    ctx.fillText(`${startDateNumStr} — ${endDateNumStr}`, padX, 149);

    // 2. Top Right: Original Vector CLYDE Wordmark + Barcode + Unique Biller ID + Payment Details QR
    drawClydeWordmark(ctx, rightX, 45, 12.5, inkPrimary, true);

    const qrSize = 72;
    const barcodeW = 114;
    const barcodeH = 20;

    if (pdfPaymentQrUrl) {
      const qrX = rightX - qrSize;
      const qrY = 72;
      const barcodeX = qrX - barcodeW - 18;
      const barcodeY = 92;
      drawBarcode(ctx, barcodeX, barcodeY, barcodeW, barcodeH, uniqueBillerId);

      ctx.save();
      setTracking(ctx, '0.5px');
      ctx.textAlign = 'right';
      ctx.font = fontMono(7.75, 'normal');
      ctx.fillStyle = inkMuted;
      ctx.fillText(uniqueBillerId, barcodeX + barcodeW, barcodeY + barcodeH + 12);
      ctx.restore();

      await drawPaymentQrCanvas(ctx, pdfPaymentQrUrl, qrX, qrY, qrSize, false, inkMuted, lang, 'classic');
    } else {
      const barcodeX = rightX - barcodeW;
      const barcodeY = 82;
      drawBarcode(ctx, barcodeX, barcodeY, barcodeW, barcodeH, uniqueBillerId);

      ctx.save();
      setTracking(ctx, '0.5px');
      ctx.textAlign = 'right';
      ctx.font = fontMono(8, 'normal');
      ctx.fillStyle = inkMuted;
      ctx.fillText(uniqueBillerId, rightX, barcodeY + barcodeH + 12);
      ctx.restore();
    }

    drawRule(ctx, 166, hairline, 0.75);
  };

  const drawSummarySection = (ctx: CanvasRenderingContext2D, startY: number) => {
    ctx.save();
    setTracking(ctx, '-0.25px');
    ctx.fillStyle = inkPrimary;
    ctx.font = fontDisplay(14, 'bold');
    ctx.textAlign = 'left';
    ctx.fillText(lang === 'bn' ? 'সারসংক্ষেপ' : 'Summary', padX, startY);
    ctx.restore();

    drawRule(ctx, startY + 10, anchorRule, 1);

    const hdrY = startY + 25;
    ctx.save();
    setTracking(ctx, '0.9px');
    ctx.fillStyle = inkMuted;
    ctx.font = fontMono(8, '600');
    ctx.textAlign = 'left';
    ctx.fillText(lang === 'bn' ? 'সময়কাল' : 'PERIOD', padX, hdrY);

    ctx.textAlign = 'right';
    ctx.fillText(
      isUnbilled
        ? (lang === 'bn' ? 'পূর্বের বকেয়া বিল' : 'CARRY-OVER BILLED')
        : (lang === 'bn' ? 'প্রারম্ভিক স্থিতি' : 'OPENING BALANCE'),
      padX + 340,
      hdrY
    );
    ctx.fillText(
      isUnbilled
        ? (lang === 'bn' ? 'বর্তমান আনবিল্ড' : 'NET UNBILLED')
        : (lang === 'bn' ? 'সমাপনী স্থিতি' : 'CLOSING BALANCE'),
      rightX,
      hdrY
    );
    ctx.restore();

    drawRule(ctx, hdrY + 7, hairline, 0.5);

    const rowY = hdrY + 26;
    ctx.fillStyle = inkPrimary;
    ctx.textAlign = 'left';
    ctx.font = fontSans(11, '600');
    ctx.fillText(monthYearStr, padX, rowY);

    ctx.fillStyle = inkPrimary;
    drawPdfAmount(ctx, `${currencySymbol}${safeFormatNumber(openingOrCarryDue, lang)}`, padX + 340, rowY, 'right', 12, '600');
    drawPdfAmount(ctx, `${currencySymbol}${safeFormatNumber(statementBalance, lang)}`, rightX, rowY, 'right', 12, 'bold');

    drawRule(ctx, rowY + 13, hairline, 0.75);

    return rowY + 38;
  };

  const drawTransactionsHeader = (ctx: CanvasRenderingContext2D, startY: number) => {
    ctx.save();
    setTracking(ctx, '-0.25px');
    ctx.fillStyle = inkPrimary;
    ctx.font = fontDisplay(14, 'bold');
    ctx.textAlign = 'left';
    ctx.fillText(lang === 'bn' ? 'লেনদেনসমূহ' : 'Transactions', padX, startY);
    ctx.restore();

    drawRule(ctx, startY + 10, anchorRule, 1);

    const hdrY = startY + 25;
    ctx.save();
    setTracking(ctx, '0.9px');
    ctx.fillStyle = inkMuted;
    ctx.font = fontMono(8, '600');

    ctx.textAlign = 'left';
    ctx.fillText(lang === 'bn' ? 'তারিখ' : 'DATE', colDateX, hdrY);
    ctx.fillText(lang === 'bn' ? 'বিবরণ' : 'DESCRIPTION', colDescX, hdrY);

    ctx.textAlign = 'right';
    ctx.fillText(lang === 'bn' ? 'পরিমাণ' : 'AMOUNT', colAmountX, hdrY);
    ctx.fillText(lang === 'bn' ? 'ধরন' : 'TYPE', colFeesX, hdrY);
    ctx.fillText(lang === 'bn' ? 'মোট' : 'TOTAL', colTotalX, hdrY);
    ctx.restore();

    drawRule(ctx, hdrY + 7, hairline, 0.5);

    return hdrY + 16;
  };

  // Page 1 Setup
  let ctx = createPageCanvas();
  await drawPageHeader(ctx);

  let curY = 192;
  curY = drawSummarySection(ctx, curY);
  curY = drawTransactionsHeader(ctx, curY);

  if (sortedEntries.length === 0) {
    ctx.textAlign = 'center';
    ctx.font = fontSans(10.5, '500');
    ctx.fillStyle = inkMuted;
    ctx.fillText(
      isUnbilled
        ? (lang === 'bn'
            ? 'বর্তমান সাইকেলে কোনো আনবিল্ড লেনদেন পাওয়া যায়নি।'
            : 'No unbilled transactions in the current cycle yet.')
        : (lang === 'bn'
            ? 'বিলিং দিনে স্থানান্তরিত কোনো বিল্ড লেনদেন পাওয়া যায়নি।'
            : 'No billed transactions moved into statement yet.'),
      pageW / 2,
      curY + 30
    );
    curY += 56;
  } else {
    for (let rowIdx = 0; rowIdx < sortedEntries.length; rowIdx++) {
      const tx = sortedEntries[rowIdx];
      const txDate = parseTxDate(tx.date);
      const dateStr = `${txDate.getMonth() + 1}/${txDate.getDate()}/${txDate.getFullYear()}`;
      const isDue = tx.type === 'due';

      const rawDesc =
        tx.description?.trim() ||
        (isDue
          ? (lang === 'bn' ? 'কার্ড খরচ' : 'Purchase')
          : (lang === 'bn' ? 'কার্ড জমা' : 'Deposit'));

      ctx.font = fontSans(10.5, '500');
      const descLines = wrapCanvasLines(ctx, rawDesc, colDescMaxW);
      const rowH = descLines.length > 1 ? 37 : 24;

      if (curY + rowH > pageH - 108) {
        ctx = createPageCanvas();
        await drawPageHeader(ctx);
        curY = drawTransactionsHeader(ctx, 192);
      }

      if (rowIdx > 0 && curY > 210) {
        drawRule(ctx, curY - 2, rowHairline, 0.5);
      }

      const baselineY = curY + 14;

      // Date (Geist Mono)
      ctx.textAlign = 'left';
      ctx.font = fontMono(9.75, 'normal');
      ctx.fillStyle = inkSecondary;
      ctx.fillText(dateStr, colDateX, baselineY);

      // Description (Manrope)
      ctx.font = fontSans(10.5, '500');
      ctx.fillStyle = inkPrimary;
      descLines.forEach((line, lineIdx) => {
        ctx.fillText(line, colDescX, baselineY + lineIdx * 13.5);
      });

      // Amount (Geist Mono) — charges add to statement due (+), payments credit (-)
      const amountPrefix = isDue ? `+${currencySymbol}` : `-${currencySymbol}`;
      const amountStr = `${amountPrefix}${safeFormatNumber(tx.amount, lang)}`;
      ctx.fillStyle = inkPrimary;
      drawPdfAmount(ctx, amountStr, colAmountX, baselineY, 'right', 10, '500');

      // Type (Debit / Credit)
      ctx.textAlign = 'right';
      ctx.font = fontSans(9.5, '600');
      ctx.fillStyle = isDue ? '#b91c1c' : '#047857';
      ctx.fillText(
        isDue
          ? (lang === 'bn' ? 'ডেবিট' : 'Debit')
          : (lang === 'bn' ? 'ক্রেডিট' : 'Credit'),
        colFeesX,
        baselineY
      );

      // Total (Geist Mono)
      ctx.fillStyle = inkPrimary;
      drawPdfAmount(ctx, amountStr, colTotalX, baselineY, 'right', 10, '600');

      curY += rowH;
    }

    // Sub-row: MONTHLY TOTALS
    drawRule(ctx, curY + 4, anchorRule, 0.9);
    curY += 20;

    ctx.save();
    setTracking(ctx, '0.8px');
    ctx.textAlign = 'left';
    ctx.font = fontMono(8.25, 'bold');
    ctx.fillStyle = inkMuted;
    ctx.fillText(lang === 'bn' ? 'মাসিক সর্বমোট' : 'MONTHLY TOTALS', padX, curY);
    ctx.restore();

    const netAmount = totalStatementCharges - totalStatementCredits;
    const netAmountStr =
      netAmount < 0
        ? `-${currencySymbol}${safeFormatNumber(Math.abs(netAmount), lang)}`
        : `${currencySymbol}${safeFormatNumber(netAmount, lang)}`;
    ctx.fillStyle = inkPrimary;
    drawPdfAmount(ctx, netAmountStr, colAmountX, curY, 'right', 10.25, 'bold');
    ctx.textAlign = 'right';
    ctx.font = fontSans(9, '500');
    ctx.fillStyle = inkMuted;
    ctx.fillText('—', colFeesX, curY);
    drawPdfAmount(ctx, `${currencySymbol}${safeFormatNumber(statementBalance, lang)}`, colTotalX, curY, 'right', 10.25, 'bold');

    drawRule(ctx, curY + 10, hairline, 0.75);
  }

  // Stamp footer and disclaimer on all pages
  const totalPages = pages.length;
  pages.forEach((canvas, idx) => {
    const pCtx = canvas.getContext('2d');
    if (!pCtx) return;

    pCtx.save();

    const disclaimerY = pageH - 60;
    pCtx.font = fontSans(8.5, 'normal');
    pCtx.fillStyle = inkMuted;
    pCtx.textAlign = 'left';
    pCtx.fillText(
      lang === 'bn'
        ? 'এটি একটি কম্পিউটার-জেনারেটেড স্টেটমেন্ট। এতে কোনো স্বাক্ষর বা অনুমোদনের প্রয়োজন নেই।'
        : 'This is a computer-generated document. No signature or physical authentication is required.',
      padX,
      disclaimerY
    );

    drawRule(pCtx, pageH - 44, hairline, 0.65);

    drawClydeWordmark(pCtx, padX, pageH - 35.5, 9.5, inkPrimary, false);

    pCtx.font = fontMono(8.5, 'normal');
    pCtx.fillStyle = inkMuted;
    pCtx.textAlign = 'right';
    pCtx.fillText(
      lang === 'bn'
        ? `পৃষ্ঠা ${safeFormatNumber(idx + 1, 'bn')} / ${safeFormatNumber(totalPages, 'bn')}`
        : `Page ${idx + 1} of ${totalPages}`,
      rightX,
      pageH - 28
    );
    pCtx.restore();
  });

  await yieldToMainThread();

  // Assemble ultra-sharp PDF via native-encoded high-quality JPEG (avoids main-thread JS PNG/zlib lag)
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: false
  });

  const previewPages: string[] = [];
  for (let i = 0; i < pages.length; i++) {
    const canvas = pages[i];
    if (i > 0) doc.addPage();
    await yieldToMainThread();

    const blob = await new Promise<Blob | null>((resolve) => {
      if (typeof canvas.toBlob === 'function') {
        canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.96);
      } else {
        resolve(null);
      }
    });

    if (blob) {
      const bytes = new Uint8Array(await blob.arrayBuffer());
      doc.addImage(bytes, 'JPEG', 0, 0, 210, 297, undefined, 'NONE');
      previewPages.push(URL.createObjectURL(blob));
    } else {
      const jpgData = canvas.toDataURL('image/jpeg', 0.96);
      doc.addImage(jpgData, 'JPEG', 0, 0, 210, 297, undefined, 'NONE');
      previewPages.push(jpgData);
    }
  }

  await yieldToMainThread();
  const pdfBlob = doc.output('blob');

  // Build plain-text statement summary for clipboard copy
  const textLines: string[] = [
    `CLYDE — CREDIT CARD ${isUnbilled ? 'UNBILLED' : 'BILLED'} STATEMENT`,
    `Account: ${customerName}${customerPhone !== 'N/A' ? ` (${customerPhone})` : ''}`,
    `Statement Date: ${generatedStr} | ${isUnbilled ? 'Next Billing' : 'Closed On'}: ${closedOnStr} | Billing Day: ${billingDay}`,
    `${isUnbilled ? 'Unbilled' : 'Billed'} Entries: ${sortedEntries.length}`,
    `Total ${isUnbilled ? 'Unbilled' : 'Billed'} Debits: ${currencySymbol}${safeFormatNumber(totalStatementCharges, lang)}`,
    `Total ${isUnbilled ? 'Unbilled' : 'Billed'} Credits: ${currencySymbol}${safeFormatNumber(totalStatementCredits, lang)}`,
    `${isUnbilled ? 'Net Unbilled Due' : 'Unpaid Billed Due'}: ${currencySymbol}${safeFormatNumber(statementBalance, lang)}`,
    `Total Card Balance: ${outstandingDue < 0 ? '-' : ''}${currencySymbol}${safeFormatNumber(Math.abs(outstandingDue), lang)}`,
    `----------------------------------------`,
    ...sortedEntries.map((tx) => {
      const d = parseTxDate(tx.date).toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' });
      const sign = tx.type === 'due' ? '+' : '-';
      const desc = tx.description?.trim() || (tx.type === 'due' ? 'Card Charge' : 'Card Payment');
      return `${d} | ${desc} | ${sign}${currencySymbol}${safeFormatNumber(tx.amount, lang)}`;
    }),
    `----------------------------------------`
  ];

  return {
    kind: 'pdf',
    blob: pdfBlob,
    fileName,
    previewPages,
    plainTextSummary: textLines.join('\n'),
    billedCount: sortedEntries.length,
    statementType
  };
}

/**
 * Triggers download of a generated PDF Blob.
 */
export function downloadReceiptPdf(blob: Blob, fileName: string) {
  try {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = fileName;
    link.href = url;
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      if (link.parentNode) link.parentNode.removeChild(link);
      try { URL.revokeObjectURL(url); } catch {}
    }, 500);
  } catch (err) {
    console.warn('downloadReceiptPdf error:', err);
  }
}

/**
 * Copies plain-text bank statement summary to the clipboard.
 */
export async function copyPlainTextReceipt(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (err) {
    console.error('Text clipboard copy failed:', err);
  }
  return false;
}

/**
 * Native file share for PDF receipt via Web Share API.
 */
export async function shareReceiptPdf(blob: Blob, fileName: string, customerName: string): Promise<boolean> {
  if (isNativeAndroid()) {
    return shareNativeFile(
      blob,
      fileName,
      `CLYDE - ${customerName} Statement`,
      `Credit Card Statement PDF for ${customerName}`
    );
  }
  try {
    if (typeof navigator !== 'undefined' && 'canShare' in navigator && typeof File !== 'undefined') {
      const file = new File([blob], fileName, { type: 'application/pdf' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `CLYDE - ${customerName} Statement`,
          text: `Credit Card Billed Statement PDF for ${customerName}`
        });
        return true;
      }
    }
  } catch (err) {
    if ((err as Error)?.name !== 'AbortError') {
      console.error('Web share PDF failed:', err);
    }
  }
  return false;
}
