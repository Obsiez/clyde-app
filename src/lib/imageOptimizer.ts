export interface OptimizedPhotoResult {
  dataUrl: string;
  width: number;
  height: number;
  byteSize: number;
}

export interface PhotoCropRect {
  sx: number;
  sy: number;
  sSize: number;
  rotationDeg?: 0 | 90 | 180 | 270;
}

const MAX_RAW_PHOTO_BYTES = 12 * 1024 * 1024; // 12 MB
const TARGET_DATAURL_CHARS = 14000; // ~10.5 KB binary payload
const HARD_MAX_DATAURL_CHARS = 24000; // ~18 KB absolute ceiling

const IMAGE_EXTENSION_RE = /\.(png|jpe?g|webp|gif|bmp|avif|svg|heic|heif|jfif|tiff?|ico)$/i;
const HEIC_EXTENSION_RE = /\.(heic|heif)$/i;
const HEIC_MIME_RE = /^image\/(heic|heif)(-sequence)?$/i;

export function isSupportedImageFile(file?: File | null): boolean {
  if (!file) return false;
  if (file.type && file.type.startsWith('image/')) return true;
  if (file.name && IMAGE_EXTENSION_RE.test(file.name)) return true;
  // Some mobile/desktop pickers omit both MIME type and extension; allow downstream magic-byte check when type is empty
  return !file.type;
}

function isLikelyHeicFile(file: File): boolean {
  if (file.type && HEIC_MIME_RE.test(file.type.trim())) return true;
  if (file.name && HEIC_EXTENSION_RE.test(file.name.trim())) return true;
  return false;
}

async function convertHeicToJpegFile(file: File): Promise<File> {
  const { heicTo } = await import('heic-to');
  const jpegBlob = await heicTo({
    blob: file,
    type: 'image/jpeg',
    quality: 0.92,
  });
  const baseName = (file.name || 'photo').replace(/\.[^.]+$/, '') || 'photo';
  return new File([jpegBlob], `${baseName}.jpg`, {
    type: 'image/jpeg',
    lastModified: file.lastModified || Date.now(),
  });
}

async function canBrowserDecodeImage(file: Blob): Promise<boolean> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(file);
      bmp.close();
      return true;
    } catch {
      // Fallback to HTMLImageElement check
    }
  }
  if (typeof Image === 'undefined') return false;
  return await new Promise<boolean>((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve((img.naturalWidth || img.width) > 0);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(false);
    };
    img.src = url;
  });
}

/**
 * Normalizes HEIC/HEIF (and other image files whose MIME type may be missing)
 * into a browser-decodable File so cropper previews and canvas exports work seamlessly.
 */
export async function prepareImageFileForBrowser(
  file: File,
  maxBytes: number = MAX_RAW_PHOTO_BYTES
): Promise<File> {
  if (!isSupportedImageFile(file)) {
    throw new Error('UNSUPPORTED_TYPE');
  }
  if (file.size <= 0) {
    throw new Error('INVALID_IMAGE');
  }
  if (file.size > maxBytes) {
    throw new Error('FILE_TOO_LARGE');
  }

  if (isLikelyHeicFile(file)) {
    try {
      return await convertHeicToJpegFile(file);
    } catch {
      // If browser supports HEIC natively (e.g. Safari), allow native decode if possible
      if (await canBrowserDecodeImage(file)) {
        return file;
      }
      throw new Error('INVALID_IMAGE');
    }
  }

  // Fast path: standard formats (PNG, JPG, WebP, AVIF, GIF, etc.) decode natively without loading heic-to
  if (await canBrowserDecodeImage(file)) {
    return file;
  }

  // Fallback: check magic bytes in case a HEIC file was renamed or lacks a MIME type
  try {
    const { isHeic } = await import('heic-to');
    if (await isHeic(file)) {
      return await convertHeicToJpegFile(file);
    }
  } catch {
    // Ignore and throw unsupported/invalid error below
  }

  throw new Error(file.type && !file.type.startsWith('image/') ? 'UNSUPPORTED_TYPE' : 'INVALID_IMAGE');
}

export function isSafeCustomerPhotoDataUrl(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  if (val.length === 0 || val.length > 26000) return false;
  return /^data:image\/(webp|jpeg|jpg|png);base64,[A-Za-z0-9+/=]+$/i.test(val);
}

async function loadImageForAvatar(file: File): Promise<{
  source: ImageBitmap | HTMLImageElement;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => {
          try {
            bitmap.close();
          } catch {}
        },
      };
    } catch {
      // Fallback to HTMLImageElement
    }
  }

  return await new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(url),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('INVALID_IMAGE'));
    };
    img.src = url;
  });
}

/**
 * Crops (custom or centered square) and optimizes a client contact photo into a crisp
 * 128x128 WebP avatar (~3-10 KB) so Firestore documents stay tiny without sacrificing clarity.
 */
export async function optimizeCustomerPhoto(
  file: File,
  cropRect?: PhotoCropRect
): Promise<OptimizedPhotoResult> {
  const preparedFile = await prepareImageFileForBrowser(file, MAX_RAW_PHOTO_BYTES);
  const loaded = await loadImageForAvatar(preparedFile);
  const canvas = document.createElement('canvas');
  let rotatedCanvas: HTMLCanvasElement | null = null;

  try {
    const rawW = Math.max(1, loaded.width);
    const rawH = Math.max(1, loaded.height);
    const rot = cropRect?.rotationDeg ?? 0;

    let drawSource: CanvasImageSource = loaded.source;
    let srcW = rawW;
    let srcH = rawH;

    if (rot === 90 || rot === 180 || rot === 270) {
      const isQuarter = rot === 90 || rot === 270;
      srcW = isQuarter ? rawH : rawW;
      srcH = isQuarter ? rawW : rawH;
      rotatedCanvas = document.createElement('canvas');
      rotatedCanvas.width = srcW;
      rotatedCanvas.height = srcH;
      const rCtx = rotatedCanvas.getContext('2d');
      if (rCtx) {
        rCtx.imageSmoothingEnabled = true;
        rCtx.imageSmoothingQuality = 'high';
        rCtx.translate(srcW / 2, srcH / 2);
        rCtx.rotate((rot * Math.PI) / 180);
        rCtx.drawImage(loaded.source, -rawW / 2, -rawH / 2, rawW, rawH);
        drawSource = rotatedCanvas;
      } else {
        srcW = rawW;
        srcH = rawH;
      }
    }

    const defaultSize = Math.min(srcW, srcH);

    let sx = Math.floor((srcW - defaultSize) / 2);
    let sy = Math.floor((srcH - defaultSize) / 2);
    let cropSize = defaultSize;

    if (cropRect && Number.isFinite(cropRect.sSize) && cropRect.sSize > 0) {
      cropSize = Math.max(1, Math.min(cropRect.sSize, srcW, srcH));
      sx = Math.max(0, Math.min(cropRect.sx, srcW - cropSize));
      sy = Math.max(0, Math.min(cropRect.sy, srcH - cropSize));
    }

    const renderSquare = (
      dim: number,
      mime: string,
      quality: number
    ): { dataUrl: string; w: number; h: number } | null => {
      canvas.width = dim;
      canvas.height = dim;
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return null;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, dim, dim);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(drawSource, sx, sy, cropSize, cropSize, 0, 0, dim, dim);

      const dataUrl = canvas.toDataURL(mime, quality);
      if (!dataUrl || !dataUrl.startsWith(`data:${mime}`)) return null;
      return { dataUrl, w: dim, h: dim };
    };

    const attempts: Array<{ dim: number; mime: string; quality: number }> = [
      { dim: 128, mime: 'image/webp', quality: 0.78 },
      { dim: 128, mime: 'image/webp', quality: 0.68 },
      { dim: 128, mime: 'image/webp', quality: 0.56 },
      { dim: 96, mime: 'image/webp', quality: 0.68 },
      { dim: 96, mime: 'image/webp', quality: 0.52 },
      { dim: 128, mime: 'image/jpeg', quality: 0.72 },
      { dim: 96, mime: 'image/jpeg', quality: 0.62 },
      { dim: 80, mime: 'image/jpeg', quality: 0.54 },
    ];

    let best: { dataUrl: string; w: number; h: number } | null = null;
    for (const attempt of attempts) {
      const res = renderSquare(attempt.dim, attempt.mime, attempt.quality);
      if (!res) continue;
      if (!best || res.dataUrl.length < best.dataUrl.length) {
        best = res;
      }
      if (res.dataUrl.length <= TARGET_DATAURL_CHARS) {
        const base64Part = res.dataUrl.split(',')[1] || '';
        return {
          dataUrl: res.dataUrl,
          width: res.w,
          height: res.h,
          byteSize: Math.round((base64Part.length * 3) / 4),
        };
      }
    }

    if (best && best.dataUrl.length <= HARD_MAX_DATAURL_CHARS) {
      const base64Part = best.dataUrl.split(',')[1] || '';
      return {
        dataUrl: best.dataUrl,
        width: best.w,
        height: best.h,
        byteSize: Math.round((base64Part.length * 3) / 4),
      };
    }

    throw new Error('OUTPUT_TOO_LARGE');
  } finally {
    loaded.cleanup();
    canvas.width = 0;
    canvas.height = 0;
    if (rotatedCanvas) {
      rotatedCanvas.width = 0;
      rotatedCanvas.height = 0;
    }
  }
}
