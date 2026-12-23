import { isNativeAndroid, triggerNativeVibration } from './nativePlatform';

export const isIOSDevice = (): boolean => {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
};

export const isHapticsEnabled = (): boolean => {
  if (typeof localStorage === 'undefined') return true;
  const stored = localStorage.getItem('haptics');
  return stored === null ? true : stored === 'true';
};

let lastIosHapticTimestamp = 0;
let lastGlobalHapticTimestamp = 0;
let lastGlobalHapticKind: 'single' | 'double' | 'keypad' | 'tick' | 'other' = 'other';

function fireSingleIosSwitchClick() {
  if (typeof document === 'undefined') return;
  try {
    const label = document.createElement('label');
    label.ariaHidden = 'true';
    label.style.position = 'fixed';
    label.style.bottom = '0px';
    label.style.left = '0px';
    label.style.width = '1px';
    label.style.height = '1px';
    label.style.opacity = '0.01';
    label.style.zIndex = '-1';
    label.style.overflow = 'hidden';

    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    label.appendChild(input);

    const container = document.body || document.head;
    if (!container) return;

    container.appendChild(label);
    label.click();
    container.removeChild(label);
  } catch {}
}

function triggerIosHaptic(deduplicateWindowMs = 60) {
  const now = Date.now();
  if (now - lastIosHapticTimestamp < deduplicateWindowMs) return;
  lastIosHapticTimestamp = now;
  fireSingleIosSwitchClick();
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  const handleIosInteractiveGesture = (e: Event) => {
    if (!isIOSDevice() || !isHapticsEnabled()) return;
    const target = e.target as HTMLElement | null;
    if (!target || typeof target.closest !== 'function') return;
    if (target.closest('[data-keypad-root="true"]')) return;

    const interactive = target.closest(
      'button:not(:disabled), [role="button"], a[href], input[type="checkbox"], input[type="radio"], select, summary'
    );
    if (interactive) {
      triggerIosHaptic(110);
    }
  };

  document.addEventListener('click', handleIosInteractiveGesture, { capture: true, passive: true });

  // Guarantee EVERY modal close/X/cancel button delivers crisp feedback even if a handler omits triggerHaptic
  const handleCloseButtonHaptic = (e: Event) => {
    if (isIOSDevice() || !isHapticsEnabled()) return;
    const target = e.target as HTMLElement | null;
    if (!target || typeof target.closest !== 'function') return;
    const closeBtn = target.closest(
      'button[aria-label="Close"], button[aria-label="বন্ধ করুন"], button[title="Close"], button[title="বন্ধ করুন"], button[data-modal-close="true"], button[id*="close"]'
    ) as HTMLButtonElement | null;
    if (closeBtn && !closeBtn.disabled) {
      triggerHaptic('soft');
    }
  };
  document.addEventListener('click', handleCloseButtonHaptic, { capture: true, passive: true });
}

export type HapticType = 'single' | 'double' | 'tick' | 'keypad' | 'soft' | 'medium' | 'punchy' | 'level3' | number | number[];

let lastTickHapticTimestamp = 0;

export const triggerHaptic = (type: HapticType = 'single') => {
  if (!isHapticsEnabled()) return;

  const now = performance.now();

  if (type === 'tick') {
    if (now - lastTickHapticTimestamp < 42) return;
    lastTickHapticTimestamp = now;
  }

  // Smart deduplication: prevents accidental single+single=double or double+single=triple
  // when a reusable component (like NeumorphicToggle) AND its parent handler both call triggerHaptic.
  const incomingKind: 'single' | 'double' | 'keypad' | 'tick' | 'other' =
    type === 'double' || Array.isArray(type)
      ? 'double'
      : type === 'keypad'
      ? 'keypad'
      : type === 'tick'
      ? 'tick'
      : type === 'single' || type === 'soft'
      ? 'single'
      : 'other';

  const sinceLast = now - lastGlobalHapticTimestamp;
  if (incomingKind !== 'keypad' && incomingKind !== 'tick') {
    if (sinceLast < 120) {
      return;
    }
  }
  lastGlobalHapticTimestamp = now;
  lastGlobalHapticKind = incomingKind;

  if (isIOSDevice()) {
    triggerIosHaptic(type === 'keypad' || type === 'tick' ? 45 : 80);
    return;
  }

  // Intensity-calibrated vibration (Levels 1-5)
  // Large duration spread (10ms -> 95ms) + amplitude spread (65 -> 255) ensures EVERY level feels unmistakably distinct
  const rawIntensity = parseInt(localStorage.getItem('haptic_intensity') || '3', 10);
  const clampedIntensity = Number.isFinite(rawIntensity) ? Math.max(1, Math.min(5, rawIntensity)) : 3;
  const intensity = type === 'level3' ? 3 : clampedIntensity;

  // Wide physical duration + amplitude spread so Level 1 always engages Android actuators cleanly
  // (min >= 15ms) and Levels 1 -> 5 feel unmistakably stronger on both ERM and LRA hardware.
  const LEVEL_DURATION_MS = [0, 16, 26, 38, 52, 70][intensity];
  const LEVEL_AMPLITUDE = [0, 95, 135, 175, 215, 255][intensity];

  let nativePattern: number | number[];
  let nativeAmplitude = LEVEL_AMPLITUDE;
  let webPattern: number | number[];

  if (typeof type === 'number') {
    const scale = [0, 0.55, 0.78, 1.05, 1.38, 1.8][intensity];
    const ms = Math.max(15, Math.round(type * scale));
    nativePattern = ms;
    webPattern = ms;
  } else if (Array.isArray(type)) {
    const scale = [0, 0.55, 0.78, 1.05, 1.38, 1.8][intensity];
    const scaled = type.map((val, idx) =>
      idx % 2 === 0 ? Math.max(15, Math.round(val * scale)) : Math.max(38, Math.round(val))
    );
    nativePattern = scaled;
    webPattern = scaled;
  } else if (type === 'keypad') {
    nativePattern = [0, 16, 25, 36, 48, 64][intensity];
    nativeAmplitude = [0, 95, 135, 175, 215, 255][intensity];
    webPattern = nativePattern;
  } else if (type === 'tick') {
    nativePattern = [0, 15, 22, 31, 42, 56][intensity];
    nativeAmplitude = [0, 90, 128, 168, 208, 248][intensity];
    webPattern = nativePattern;
  } else if (type === 'soft') {
    nativePattern = [0, 15, 24, 34, 46, 62][intensity];
    nativeAmplitude = [0, 92, 132, 172, 212, 252][intensity];
    webPattern = nativePattern;
  } else if (type === 'medium') {
    nativePattern = [0, 18, 28, 42, 56, 74][intensity];
    nativeAmplitude = [0, 105, 145, 185, 225, 255][intensity];
    webPattern = nativePattern;
  } else if (type === 'punchy') {
    nativePattern = [0, 22, 34, 48, 64, 84][intensity];
    nativeAmplitude = [0, 120, 160, 198, 232, 255][intensity];
    webPattern = nativePattern;
  } else if (type === 'double') {
    const pulse = [0, 16, 26, 38, 52, 68][intensity];
    nativePattern = [pulse, 58, pulse];
    webPattern = nativePattern;
  } else {
    nativePattern = LEVEL_DURATION_MS;
    webPattern = LEVEL_DURATION_MS;
  }

  if (isNativeAndroid()) {
    triggerNativeVibration(nativePattern, nativeAmplitude);
    return;
  }

  try {
    if (window.navigator?.vibrate) {
      window.navigator.vibrate(webPattern);
    }
  } catch {}
};
