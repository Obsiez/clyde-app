import { useEffect, useRef } from 'react';

export interface BackLayerEntry {
  id: string;
  onBack: () => void;
  poppedByBrowser: boolean;
}

type AppRoutePopHandler = (state: any) => void;

const backStack: BackLayerEntry[] = [];
const pushedHistoryIds: string[] = [];
const pendingClosedIds = new Set<string>();

let layerSeq = 0;
let programmaticPopPending = 0;
let reconcileScheduled = false;
let initialized = false;
let appRoutePopHandler: AppRoutePopHandler | null = null;
let lastPopProcessedAt = 0;

function scheduleHistoryReconcile() {
  if (reconcileScheduled || typeof window === 'undefined') return;
  reconcileScheduled = true;

  queueMicrotask(() => {
    reconcileScheduled = false;
    let popsNeeded = 0;

    while (pushedHistoryIds.length > 0) {
      const topId = pushedHistoryIds[pushedHistoryIds.length - 1];
      if (!pendingClosedIds.has(topId)) break;
      pushedHistoryIds.pop();
      pendingClosedIds.delete(topId);
      popsNeeded += 1;
    }

    // Any closed ID that wasn't at the top stays inert; avoid desyncing deeper history
    pendingClosedIds.clear();

    if (popsNeeded > 0) {
      programmaticPopPending += 1;
      try {
        if (popsNeeded === 1) {
          window.history.back();
        } else {
          window.history.go(-popsNeeded);
        }
      } catch {
        programmaticPopPending = Math.max(0, programmaticPopPending - 1);
      }
    }
  });
}

function handleGlobalPopStateCapture(e: PopStateEvent) {
  if (programmaticPopPending > 0) {
    programmaticPopPending -= 1;
    e.stopImmediatePropagation();
    return;
  }

  // Guard against ultra-fast duplicate synthetic popstate bursts within 24ms
  const now = performance.now();
  if (now - lastPopProcessedAt < 24) {
    e.stopImmediatePropagation();
    return;
  }
  lastPopProcessedAt = now;

  if (backStack.length > 0) {
    const top = backStack.pop()!;
    top.poppedByBrowser = true;
    const histIdx = pushedHistoryIds.lastIndexOf(top.id);
    if (histIdx !== -1) {
      pushedHistoryIds.splice(histIdx, 1);
    }
    e.stopImmediatePropagation();
    try {
      top.onBack();
    } catch (err) {
      console.warn('[backNavigation] Layer onBack error:', err);
    }
    return;
  }

  if (appRoutePopHandler) {
    e.stopImmediatePropagation();
    try {
      appRoutePopHandler(e.state);
    } catch (err) {
      console.warn('[backNavigation] Route pop handler error:', err);
    }
  }
}

export function ensureBackNavigationInitialized() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  window.addEventListener('popstate', handleGlobalPopStateCapture, true);
}

export function setAppRoutePopHandler(handler: AppRoutePopHandler | null) {
  ensureBackNavigationInitialized();
  appRoutePopHandler = handler;
}

export function hasActiveBackLayer(): boolean {
  return backStack.length > 0;
}

export function registerBackLayer(idPrefix: string, onBack: () => void): () => void {
  ensureBackNavigationInitialized();

  const id = `${idPrefix}_${++layerSeq}`;
  const entry: BackLayerEntry = {
    id,
    onBack,
    poppedByBrowser: false,
  };

  backStack.push(entry);
  pushedHistoryIds.push(id);

  try {
    const currentState =
      window.history.state && typeof window.history.state === 'object'
        ? window.history.state
        : {};
    window.history.pushState(
      {
        ...currentState,
        __clydeLayerId: id,
      },
      '',
      window.location.href
    );
  } catch {}

  let cleanedUp = false;
  return () => {
    if (cleanedUp) return;
    cleanedUp = true;

    const stackIdx = backStack.findIndex((item) => item.id === id);
    if (stackIdx !== -1) {
      backStack.splice(stackIdx, 1);
    }

    if (!entry.poppedByBrowser) {
      pendingClosedIds.add(id);
      scheduleHistoryReconcile();
    }
  };
}

/**
 * Registers an overlay/dialog/subpanel into CLYDE's strict LIFO back-navigation stack.
 * Every Back gesture unwinds strictly one layer at a time (popup-on-popup -> popup -> view -> tab).
 */
export function useBackLayer(isOpen: boolean, onBack: () => void, idPrefix = 'layer') {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (!isOpen) return;
    const unregister = registerBackLayer(idPrefix, () => {
      onBackRef.current();
    });
    return unregister;
  }, [isOpen, idPrefix]);
}
