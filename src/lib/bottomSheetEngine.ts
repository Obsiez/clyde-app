import { triggerHaptic } from './haptics';

const customCloseHandlers = new WeakMap<HTMLElement, () => void>();
const baseBackdropOpacities = new WeakMap<HTMLElement, number>();

export function registerBottomSheetClose(sheet: HTMLElement | null, onClose: () => void): void {
  if (!sheet) return;
  customCloseHandlers.set(sheet, onClose);
}

export function unregisterBottomSheetClose(sheet: HTMLElement | null): void {
  if (!sheet) return;
  customCloseHandlers.delete(sheet);
}

interface DragSample {
  y: number;
  t: number;
}

interface ActiveDragState {
  sheet: HTMLElement;
  overlay: HTMLElement;
  backdrop: HTMLElement | null;
  backdropBaseOpacity: number;
  scrollContainer: HTMLElement | null;
  startedInHandle: boolean;
  startX: number;
  startY: number;
  dragOriginY: number;
  sheetHeight: number;
  currentY: number;
  mode: 'pending' | 'scrolling' | 'dragging' | 'ignored';
  crossedThreshold: boolean;
  samples: DragSample[];
  pointerId: number | null;
}

let initialized = false;
let activeDrag: ActiveDragState | null = null;

function isReducedMotion(): boolean {
  if (typeof document === 'undefined' || typeof window === 'undefined') return false;
  if (document.documentElement.classList.contains('reduce-motion')) return true;
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

function isMobileSheetViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 640;
}

function isInteractiveDragExcluded(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest(
      'input[type="range"], input[type="color"], textarea, select, [data-scroll-safe-slider], [data-no-sheet-drag], [data-keypad-root="true"], canvas, .recharts-wrapper'
    )
  );
}

function findBottomSheet(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null;
  const candidate = target.closest('[data-bottom-sheet="true"], .glass-modal') as HTMLElement | null;
  if (!candidate) return null;
  if (candidate.dataset.bottomSheetDisabled === 'true') return null;
  if (candidate.dataset.sheetDismissing === 'true') return null;
  if (candidate.classList.contains('animate-keypad-up')) return null;

  const isSheet =
    candidate.dataset.bottomSheet === 'true' ||
    candidate.classList.contains('rounded-t-[2rem]') ||
    candidate.classList.contains('rounded-t-3xl') ||
    candidate.classList.contains('rounded-t-[28px]') ||
    candidate.classList.contains('rounded-t-[30px]');

  if (!isSheet) return null;

  const parent = candidate.parentElement;
  if (!parent) return null;

  const parentPos = window.getComputedStyle(parent).position;
  if (parentPos !== 'fixed' && parentPos !== 'absolute') return null;

  return candidate;
}

function findBackdrop(overlay: HTMLElement, sheet: HTMLElement): HTMLElement | null {
  const directChildren = Array.from(overlay.children) as HTMLElement[];
  for (const child of directChildren) {
    if (child === sheet) continue;
    if (child.dataset.bottomSheetBackdrop === 'true') return child;
    if (child.classList.contains('animate-backdrop-blur')) return child;
    if (child.classList.contains('inset-0')) return child;
  }
  return null;
}

function isTouchInHandleZone(target: EventTarget | null, sheet: HTMLElement, clientY: number): boolean {
  const rect = sheet.getBoundingClientRect();
  if (clientY - rect.top <= 52) {
    return true;
  }
  if (target instanceof Element) {
    if (target.closest('[data-sheet-handle="true"]')) return true;
  }
  return false;
}

function findScrollableAncestor(target: EventTarget | null, sheet: HTMLElement): HTMLElement | null {
  if (!(target instanceof Element)) return null;
  let el: HTMLElement | null = target as HTMLElement;
  while (el && el !== sheet.parentElement) {
    const style = window.getComputedStyle(el);
    const overflowY = style.overflowY;
    const isScrollable = (overflowY === 'auto' || overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 2;
    if (isScrollable) {
      return el;
    }
    if (el === sheet) break;
    el = el.parentElement;
  }
  return null;
}

function beginDragging(state: ActiveDragState, currentClientY: number) {
  state.mode = 'dragging';
  state.dragOriginY = currentClientY;
  state.sheetHeight = Math.max(180, state.sheet.getBoundingClientRect().height || 400);
  state.samples = [{ y: currentClientY, t: performance.now() }];

  // Override entrance animation fill-mode so inline GPU transform takes immediate effect
  state.sheet.style.setProperty('animation', 'none', 'important');
  state.sheet.style.transition = 'none';
  state.sheet.style.willChange = 'transform';

  if (state.backdrop) {
    if (!baseBackdropOpacities.has(state.backdrop)) {
      const computed = parseFloat(window.getComputedStyle(state.backdrop).opacity || '1');
      baseBackdropOpacities.set(state.backdrop, Number.isFinite(computed) && computed > 0 ? computed : 1);
    }
    state.backdropBaseOpacity = baseBackdropOpacities.get(state.backdrop) ?? 1;
    state.backdrop.style.setProperty('animation', 'none', 'important');
    state.backdrop.style.transition = 'none';
    state.backdrop.style.willChange = 'opacity';
  }
}

function applyDragOffset(state: ActiveDragState, clientY: number) {
  const now = performance.now();
  state.samples.push({ y: clientY, t: now });
  while (state.samples.length > 6 && now - state.samples[0].t > 120) {
    state.samples.shift();
  }

  const rawY = clientY - state.dragOriginY;
  // Pull-down tracks 1:1 with finger; pulling upward gives gentle damped resistance (no expand)
  const y = rawY >= 0 ? rawY : -Math.pow(-rawY, 0.65) * 0.45;
  state.currentY = y;

  state.sheet.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;

  if (state.backdrop) {
    const progress = Math.max(0, Math.min(1, Math.max(0, y) / (state.sheetHeight * 0.92)));
    const nextOpacity = state.backdropBaseOpacity * (1 - progress);
    state.backdrop.style.opacity = nextOpacity.toFixed(3);
  }

  const threshold = Math.min(140, Math.max(88, state.sheetHeight * 0.3));
  if (y >= threshold && !state.crossedThreshold) {
    state.crossedThreshold = true;
    triggerHaptic('soft');
  } else if (y < threshold - 16 && state.crossedThreshold) {
    state.crossedThreshold = false;
  }
}

function computeReleaseVelocity(samples: DragSample[]): number {
  if (samples.length < 2) return 0;
  const latest = samples[samples.length - 1];
  let earliest = samples[0];
  for (let i = samples.length - 2; i >= 0; i--) {
    if (latest.t - samples[i].t <= 100) {
      earliest = samples[i];
    } else {
      break;
    }
  }
  const dt = latest.t - earliest.t;
  if (dt <= 4) return 0;
  return (latest.y - earliest.y) / dt;
}

function cleanupSheetStyles(sheet: HTMLElement, backdrop: HTMLElement | null) {
  sheet.style.transition = '';
  sheet.style.transform = '';
  sheet.style.willChange = '';
  if (backdrop) {
    backdrop.style.transition = '';
    backdrop.style.opacity = '';
    backdrop.style.willChange = '';
  }
}

function snapBack(state: ActiveDragState) {
  const { sheet, backdrop, backdropBaseOpacity } = state;
  const duration = isReducedMotion() ? 0 : 240;

  if (duration === 0) {
    cleanupSheetStyles(sheet, backdrop);
    return;
  }

  sheet.style.transition = `transform ${duration}ms cubic-bezier(0.22, 1, 0.36, 1)`;
  sheet.style.transform = 'translate3d(0, 0, 0)';
  if (backdrop) {
    backdrop.style.transition = `opacity ${duration}ms cubic-bezier(0.22, 1, 0.36, 1)`;
    backdrop.style.opacity = String(backdropBaseOpacity);
  }

  window.setTimeout(() => {
    if (activeDrag?.sheet !== sheet) {
      cleanupSheetStyles(sheet, backdrop);
    }
  }, duration + 30);
}

function triggerSheetClose(sheet: HTMLElement, backdrop: HTMLElement | null) {
  const customClose = customCloseHandlers.get(sheet);
  if (customClose) {
    customClose();
    return;
  }
  if (backdrop) {
    backdrop.click();
    return;
  }
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
}

function dismissSheet(state: ActiveDragState, velocity: number) {
  const { sheet, backdrop, sheetHeight, currentY } = state;
  sheet.dataset.sheetDismissing = 'true';

  const remaining = Math.max(0, sheetHeight + 48 - currentY);
  const speedAdjusted = velocity > 0.35 ? remaining / velocity : 230;
  const duration = isReducedMotion() ? 0 : Math.max(145, Math.min(250, Math.round(speedAdjusted)));

  const finalize = () => {
    triggerSheetClose(sheet, backdrop);
    window.setTimeout(() => {
      if (sheet.isConnected) {
        delete sheet.dataset.sheetDismissing;
        snapBack(state);
      }
    }, 60);
  };

  if (duration === 0) {
    finalize();
    return;
  }

  sheet.style.transition = `transform ${duration}ms cubic-bezier(0.32, 0.72, 0, 1)`;
  sheet.style.transform = `translate3d(0, ${Math.ceil(sheetHeight + 48)}px, 0)`;

  if (backdrop) {
    backdrop.style.transition = `opacity ${duration}ms ease-out`;
    backdrop.style.opacity = '0';
  }

  window.setTimeout(finalize, duration);
}

function finishDrag(state: ActiveDragState) {
  if (state.mode !== 'dragging') return;
  const velocity = computeReleaseVelocity(state.samples);
  const threshold = Math.min(140, Math.max(88, state.sheetHeight * 0.3));
  const shouldDismiss =
    (state.currentY >= threshold && velocity > -0.25) ||
    (state.currentY >= 36 && velocity > 0.55);

  if (shouldDismiss) {
    if (!state.crossedThreshold) {
      triggerHaptic('soft');
    }
    dismissSheet(state, velocity);
  } else {
    snapBack(state);
  }
}

function onTouchStart(e: TouchEvent) {
  if (!isMobileSheetViewport() || e.touches.length !== 1) return;
  if (isInteractiveDragExcluded(e.target)) return;

  const sheet = findBottomSheet(e.target);
  if (!sheet || !sheet.parentElement) return;

  const touch = e.touches[0];
  const overlay = sheet.parentElement;
  const backdrop = findBackdrop(overlay, sheet);
  const scrollContainer = findScrollableAncestor(e.target, sheet);
  const startedInHandle = isTouchInHandleZone(e.target, sheet, touch.clientY);

  // Strict two-swipe rule: if inner scrollable content was NOT at top (0%) when gesture started,
  // lock this ENTIRE swipe to scrolling only — never dismiss!
  const startedScrolledDown = Boolean(!startedInHandle && scrollContainer && scrollContainer.scrollTop > 1);

  activeDrag = {
    sheet,
    overlay,
    backdrop,
    backdropBaseOpacity: 1,
    scrollContainer,
    startedInHandle,
    startX: touch.clientX,
    startY: touch.clientY,
    dragOriginY: touch.clientY,
    sheetHeight: Math.max(180, sheet.getBoundingClientRect().height || 400),
    currentY: 0,
    mode: startedScrolledDown ? 'scrolling' : 'pending',
    crossedThreshold: false,
    samples: [{ y: touch.clientY, t: performance.now() }],
    pointerId: null,
  };
}

function onTouchMove(e: TouchEvent) {
  const state = activeDrag;
  if (!state || e.touches.length !== 1 || state.mode === 'ignored' || state.mode === 'scrolling') {
    return;
  }

  const touch = e.touches[0];
  const dx = touch.clientX - state.startX;
  const dy = touch.clientY - state.startY;

  if (state.mode === 'pending') {
    if (Math.abs(dx) < 4 && Math.abs(dy) < 4) {
      if (state.startedInHandle && dy >= 0 && e.cancelable) {
        e.preventDefault();
      }
      return;
    }

    if (Math.abs(dx) > Math.abs(dy) * 1.15) {
      state.mode = 'ignored';
      return;
    }

    if (state.startedInHandle && dy > 0) {
      beginDragging(state, touch.clientY);
      if (e.cancelable) e.preventDefault();
      applyDragOffset(state, touch.clientY);
      return;
    }

    const scrollTop = state.scrollContainer ? state.scrollContainer.scrollTop : 0;
    if (dy > 0 && scrollTop <= 1) {
      beginDragging(state, touch.clientY);
      if (e.cancelable) e.preventDefault();
      applyDragOffset(state, touch.clientY);
      return;
    }

    // Inner list scrolling (never transitions into dismiss during the same swipe)
    state.mode = 'scrolling';
    return;
  }

  if (state.mode === 'dragging') {
    if (e.cancelable) e.preventDefault();
    applyDragOffset(state, touch.clientY);
  }
}

function onTouchEnd() {
  const state = activeDrag;
  activeDrag = null;
  if (!state) return;
  finishDrag(state);
}

// Pointer drag fallback for desktop narrow viewport testing (handle/header zone only)
function onPointerDown(e: PointerEvent) {
  if (e.pointerType === 'touch' || e.button !== 0 || !isMobileSheetViewport()) return;
  if (isInteractiveDragExcluded(e.target)) return;

  const sheet = findBottomSheet(e.target);
  if (!sheet || !sheet.parentElement) return;
  if (!isTouchInHandleZone(e.target, sheet, e.clientY)) return;

  const overlay = sheet.parentElement;
  const backdrop = findBackdrop(overlay, sheet);
  activeDrag = {
    sheet,
    overlay,
    backdrop,
    backdropBaseOpacity: 1,
    scrollContainer: null,
    startedInHandle: true,
    startX: e.clientX,
    startY: e.clientY,
    dragOriginY: e.clientY,
    sheetHeight: Math.max(180, sheet.getBoundingClientRect().height || 400),
    currentY: 0,
    mode: 'pending',
    crossedThreshold: false,
    samples: [{ y: e.clientY, t: performance.now() }],
    pointerId: e.pointerId,
  };
}

function onPointerMove(e: PointerEvent) {
  const state = activeDrag;
  if (!state || state.pointerId === null || e.pointerId !== state.pointerId) return;
  const dy = e.clientY - state.startY;
  if (state.mode === 'pending') {
    if (Math.abs(dy) < 5) return;
    if (dy <= 0) {
      state.mode = 'ignored';
      return;
    }
    beginDragging(state, e.clientY);
  }
  if (state.mode === 'dragging') {
    applyDragOffset(state, e.clientY);
  }
}

function onPointerUp(e: PointerEvent) {
  const state = activeDrag;
  if (!state || state.pointerId === null || e.pointerId !== state.pointerId) return;
  activeDrag = null;
  finishDrag(state);
}

export function initBottomSheetEngine(): () => void {
  if (initialized || typeof document === 'undefined') {
    return () => {};
  }
  initialized = true;

  document.addEventListener('touchstart', onTouchStart, { passive: true, capture: true });
  document.addEventListener('touchmove', onTouchMove, { passive: false, capture: true });
  document.addEventListener('touchend', onTouchEnd, { passive: true, capture: true });
  document.addEventListener('touchcancel', onTouchEnd, { passive: true, capture: true });
  document.addEventListener('pointerdown', onPointerDown, { passive: true });
  document.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('pointerup', onPointerUp, { passive: true });
  document.addEventListener('pointercancel', onPointerUp, { passive: true });

  return () => {
    document.removeEventListener('touchstart', onTouchStart, { capture: true } as EventListenerOptions);
    document.removeEventListener('touchmove', onTouchMove, { capture: true } as EventListenerOptions);
    document.removeEventListener('touchend', onTouchEnd, { capture: true } as EventListenerOptions);
    document.removeEventListener('touchcancel', onTouchEnd, { capture: true } as EventListenerOptions);
    document.removeEventListener('pointerdown', onPointerDown);
    document.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerup', onPointerUp);
    document.removeEventListener('pointercancel', onPointerUp);
    initialized = false;
  };
}
