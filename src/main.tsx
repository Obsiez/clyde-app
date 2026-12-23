import {StrictMode } from 'react';
import {createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary  } from './ErrorBoundary.tsx';
import { prefetchPaymentStashFromSearch } from './lib/paymentStash';
import { initBottomSheetEngine } from './lib/bottomSheetEngine';
import { isNativePlatform } from './lib/nativePlatform';
import './index.css';

// Enable native Instagram/Facebook-style pull-down bottom sheet drag gestures globally on mobile
if (typeof window !== 'undefined') {
  initBottomSheetEngine();

  // Keep focused native-keyboard inputs centered & visible above the Android soft keyboard
  if (isNativePlatform()) {
    let imePaddingEl: { el: HTMLElement; origPadBottom: string } | null = null;
    let imeShiftedModal: { el: HTMLElement; origTransform: string; origTransition: string } | null = null;

    const clearImeAdjustments = () => {
      if (imePaddingEl) {
        const { el, origPadBottom } = imePaddingEl;
        imePaddingEl = null;
        if (document.body.contains(el)) {
          el.style.paddingBottom = origPadBottom;
        }
      }
      if (imeShiftedModal) {
        const { el, origTransform, origTransition } = imeShiftedModal;
        imeShiftedModal = null;
        if (document.body.contains(el)) {
          el.style.transition = 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)';
          if (origTransform) {
            el.style.setProperty('transform', origTransform);
          } else {
            el.style.removeProperty('transform');
          }
          window.setTimeout(() => {
            if (document.body.contains(el)) {
              el.style.transition = origTransition;
            }
          }, 190);
        }
      }
    };

    const alignFocusedNativeInput = () => {
      const target = document.activeElement as HTMLElement | null;
      if (!target) return;
      const tag = target.tagName;
      if (tag !== 'INPUT' && tag !== 'TEXTAREA') return;
      const mode = target.getAttribute('inputmode');
      if (mode === 'none') return;

      // Find nearest vertically scrollable container (modal body or main document)
      let scrollContainer: HTMLElement | null = null;
      let curr: HTMLElement | null = target.parentElement;
      while (curr && curr !== document.body && curr !== document.documentElement) {
        const style = window.getComputedStyle(curr);
        if (
          (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
          curr.scrollHeight > curr.clientHeight + 2
        ) {
          scrollContainer = curr;
          break;
        }
        curr = curr.parentElement;
      }

      const rawWinH = window.visualViewport ? window.visualViewport.height : window.innerHeight;
      const reportedIme = typeof (window as any).__clydeImeHeight === 'number' ? (window as any).__clydeImeHeight : 0;
      const screenH = window.screen?.height || rawWinH;
      // Failsafe: if WebView height hasn't shrunk yet while keyboard is reported open, subtract imeHeight
      const viewH =
        reportedIme > 60 && rawWinH > screenH - reportedIme + 40
          ? Math.max(220, rawWinH - reportedIme)
          : rawWinH;
      const rect = target.getBoundingClientRect();
      const safeTop = (typeof (window as any).__clydeSafeTop === 'number' ? (window as any).__clydeSafeTop : 28) + 18;
      const safeBottom = Math.max(safeTop + 72, viewH - 22);

      if (scrollContainer) {
        const cRect = scrollContainer.getBoundingClientRect();
        if (rect.bottom > safeBottom) {
          const overflow = Math.ceil(rect.bottom - safeBottom + 72);
          if (!imePaddingEl || imePaddingEl.el !== scrollContainer) {
            if (imePaddingEl && document.body.contains(imePaddingEl.el)) {
              imePaddingEl.el.style.paddingBottom = imePaddingEl.origPadBottom;
            }
            imePaddingEl = {
              el: scrollContainer,
              origPadBottom: scrollContainer.style.paddingBottom || '',
            };
          }
          scrollContainer.style.paddingBottom = `${overflow}px`;
        }
        const visTop = Math.max(safeTop, cRect.top);
        const visBot = Math.min(safeBottom, cRect.bottom);
        // Place focused field comfortably in upper/middle visible zone above the keyboard
        const desiredTop = visTop + Math.min(68, Math.max(16, (visBot - visTop) * 0.24));
        const delta = rect.top - desiredTop;
        if (rect.bottom > visBot || rect.top < visTop || delta > 18) {
          scrollContainer.scrollBy({ top: delta, behavior: 'smooth' });
        }
        return;
      }

      // Non-scrollable fixed modal card: shift the sheet upward if the input is near/below viewport bottom
      const modalCard = target.closest('.glass-modal, [data-bottom-sheet="true"]') as HTMLElement | null;
      if (modalCard) {
        if (rect.bottom > safeBottom) {
          const shift = Math.min(Math.max(0, rect.top - safeTop), Math.ceil(rect.bottom - safeBottom + 28));
          if (shift > 4) {
            if (!imeShiftedModal || imeShiftedModal.el !== modalCard) {
              imeShiftedModal = {
                el: modalCard,
                origTransform: modalCard.style.transform || '',
                origTransition: modalCard.style.transition || '',
              };
            }
            modalCard.style.transition = 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)';
            modalCard.style.setProperty('transform', `translate3d(0, -${shift}px, 0)`, 'important');
          }
        }
        return;
      }

      if (rect.bottom > safeBottom || rect.top < safeTop) {
        const desiredTop = safeTop + Math.min(64, Math.max(16, (safeBottom - safeTop) * 0.22));
        window.scrollBy({ top: rect.top - desiredTop, behavior: 'smooth' });
      }
    };

    document.addEventListener(
      'focusin',
      (e: FocusEvent) => {
        const target = e.target as HTMLElement | null;
        if (!target) return;
        const tag = target.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA') return;
        if ((target as HTMLInputElement).getAttribute('inputmode') === 'none') return;
        window.setTimeout(alignFocusedNativeInput, 120);
        window.setTimeout(alignFocusedNativeInput, 300);
      },
      true
    );

    document.addEventListener(
      'focusout',
      () => {
        window.setTimeout(() => {
          const active = document.activeElement as HTMLElement | null;
          if (!active || (active.tagName !== 'INPUT' && active.tagName !== 'TEXTAREA')) {
            clearImeAdjustments();
          }
        }, 140);
      },
      true
    );

    window.addEventListener('clyde-ime-changed', (ev: Event) => {
      const imeHeight = (ev as CustomEvent)?.detail?.imeHeight ?? 0;
      if (imeHeight > 0) {
        window.requestAnimationFrame(alignFocusedNativeInput);
        window.setTimeout(alignFocusedNativeInput, 160);
      } else {
        clearImeAdjustments();
      }
    });
  }
}

// Immediately prefetch public payment details via direct REST GET before React mounts
// so first-time / non-PWA visitors scanning a payment QR see live details as fast as possible.
if (typeof window !== 'undefined' && window.location.search) {
  prefetchPaymentStashFromSearch(window.location.search);
}

// Disable default browser contextmenu (desktop right-click menu & mobile long-press callout)
// while allowing native editable inputs and custom in-app press-and-hold gestures to operate
if (typeof window !== 'undefined') {
  window.addEventListener('contextmenu', (e: MouseEvent) => {
    const target = e.target as HTMLElement | null;
    const isEditable = target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable;
    if (!isEditable) {
      e.preventDefault();
    }
  });
}

// Register Service Worker for web/PWA installability (skip inside native Capacitor shell where assets are bundled locally)
if (typeof window !== 'undefined' && 'serviceWorker' in navigator && !isNativePlatform()) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js', { scope: './' })
      .catch((err) => {
        console.warn('Service worker registration failed:', err);
      });
  });
}

createRoot(document.getElementById('root')!).render(
 <StrictMode>
 <ErrorBoundary>
 <App />
 </ErrorBoundary>
 </StrictMode>,
);
