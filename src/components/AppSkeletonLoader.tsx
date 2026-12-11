import React, { useEffect, useState } from 'react';
import { ClydeMark } from './ClydeLogo';
import {
  isWatermarkEnabled,
  getSavedThemePalette,
  applyThemePalette,
  applyBackgroundTexture,
} from '../lib/accentTheme';

function useSkeletonAtmosphere() {
  const [watermarkOn, setWatermarkOn] = useState<boolean>(() => isWatermarkEnabled());

  useEffect(() => {
    try {
      applyThemePalette(getSavedThemePalette());
      applyBackgroundTexture();
    } catch {}

    const syncWatermark = () => setWatermarkOn(isWatermarkEnabled());
    window.addEventListener('clyde-watermark-changed', syncWatermark);
    window.addEventListener('storage', syncWatermark);
    return () => {
      window.removeEventListener('clyde-watermark-changed', syncWatermark);
      window.removeEventListener('storage', syncWatermark);
    };
  }, []);

  return { watermarkOn };
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-8 sm:space-y-10 pb-16 max-w-6xl mx-auto" aria-busy="true" aria-label="Loading workspace">
      {/* 0. Open-Canvas Greeting, Weather & Reminders Strip (Cardless) */}
      <section className="pt-1 sm:pt-2 pb-[14px] border-b border-slate-900/[0.07] dark:border-white/[0.07] space-y-4">
        <div className="flex items-start sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="h-2.5 w-24 rounded-full skeleton-shimmer opacity-75" />
            <div className="h-7 sm:h-8 w-44 sm:w-56 rounded-xl skeleton-shimmer" />
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div className="space-y-1.5 flex flex-col items-end">
              <div className="h-4 w-20 rounded-lg skeleton-shimmer" />
              <div className="h-2.5 w-24 rounded-full skeleton-shimmer opacity-70" />
            </div>
            <div className="w-8 h-8 rounded-full skeleton-shimmer" />
          </div>
        </div>
        <div className="pt-3 border-t border-slate-900/[0.05] dark:border-white/[0.06] flex items-center justify-between gap-3">
          <div className="h-3 w-48 rounded-full skeleton-shimmer opacity-70" />
          <div className="h-3 w-16 rounded-full skeleton-shimmer opacity-60" />
        </div>
      </section>

      {/* 1. Open-Canvas Hero Total Outstanding Silhouette (No Card) */}
      <section className="pt-1 pb-2 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div className="h-2.5 w-32 rounded-full skeleton-shimmer" />
          <div className="h-2.5 w-24 rounded-full skeleton-shimmer opacity-70" />
        </div>

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pt-0.5">
          <div className="h-12 sm:h-14 w-56 sm:w-72 rounded-2xl skeleton-shimmer" />
          <div className="flex items-center gap-2.5 pt-0.5">
            <div className="h-11 w-32 rounded-full skeleton-shimmer" />
            <div className="h-11 w-32 rounded-full skeleton-shimmer opacity-80" />
          </div>
        </div>

        {/* Hairline Summary Strip */}
        <div className="border-t border-slate-900/[0.08] dark:border-white/[0.08] pt-4 grid grid-cols-3 gap-4">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="space-y-2">
              <div className="h-2 w-16 rounded-full skeleton-shimmer opacity-70" />
              <div className="h-5 w-20 rounded-lg skeleton-shimmer" />
            </div>
          ))}
        </div>
      </section>

      {/* 2. Cardless Tag Intelligence Pie Chart Stage */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="h-2.5 w-28 rounded-full skeleton-shimmer" />
          <div className="h-8 w-28 rounded-full surface-glass border p-1 flex items-center gap-1">
            <div className="h-full flex-1 rounded-full skeleton-shimmer" />
            <div className="h-full flex-1 rounded-full skeleton-shimmer opacity-55" />
          </div>
        </div>

        <div className="py-5 border-y border-slate-900/[0.08] dark:border-white/[0.08]">
          <div className="flex flex-col sm:flex-row sm:items-center gap-6 sm:gap-8">
            {/* Precision Donut Ring Skeleton */}
            <div className="relative w-[132px] h-[132px] shrink-0 mx-auto sm:mx-0 flex items-center justify-center">
              <svg width="132" height="132" viewBox="0 0 132 132" className="w-full h-full">
                <circle
                  cx="66"
                  cy="66"
                  r="59"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="9.5"
                  className="text-slate-900/[0.06] dark:text-white/[0.07]"
                />
                <circle
                  cx="66"
                  cy="66"
                  r="59"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="9.5"
                  strokeDasharray="135 235"
                  strokeLinecap="round"
                  className="text-slate-900/[0.10] dark:text-white/[0.12] animate-pulse"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5">
                <div className="h-5 w-10 rounded-md skeleton-shimmer" />
                <div className="h-2.5 w-12 rounded-full skeleton-shimmer opacity-70" />
              </div>
            </div>

            {/* Right: Summary Metrics + Spectrum Bar + Hairline Category Rows */}
            <div className="flex-1 min-w-0 space-y-4">
              <div className="flex items-baseline justify-between gap-3">
                <div className="h-5 w-36 rounded-lg skeleton-shimmer" />
                <div className="h-3 w-24 rounded-full skeleton-shimmer opacity-70" />
              </div>
              <div className="h-[5px] w-full rounded-full skeleton-shimmer opacity-80" />
              <div className="divide-y divide-slate-900/[0.055] dark:divide-white/[0.055]">
                {[0, 1, 2].map((row) => (
                  <div key={row} className="py-2 first:pt-0.5 last:pb-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="h-2.5 w-4 rounded skeleton-shimmer opacity-60" />
                        <div className="w-3.5 h-3.5 rounded-full skeleton-shimmer" />
                        <div className="h-3 w-24 rounded-full skeleton-shimmer" />
                      </div>
                      <div className="h-3 w-20 rounded-full skeleton-shimmer" />
                    </div>
                    <div className="ml-[26px] h-[2px] w-[72%] rounded-full skeleton-shimmer opacity-60" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Today's Pulse Horizontal Carousel (3 Cards) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="h-2.5 w-24 rounded-full skeleton-shimmer" />
        </div>

        <div className="horizontal-snap-strip flex md:grid md:grid-cols-3 gap-3.5 overflow-hidden">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="w-[82%] sm:w-[48%] md:w-full shrink-0 surface-glass border rounded-[26px] p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex items-center justify-between">
                <div className="h-2.5 w-24 rounded-full skeleton-shimmer" />
                <div className="w-7 h-7 rounded-full skeleton-shimmer" />
              </div>
              <div className="h-8 w-32 rounded-xl skeleton-shimmer" />
              <div className="flex items-center justify-between gap-3">
                <div className="h-2.5 w-24 rounded-full skeleton-shimmer opacity-75" />
                <div className="w-16 h-1.5 rounded-full skeleton-shimmer" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 4. Priority Receivables Cards (matches 3-up rounded-[26px] layout) */}
      <div className="space-y-3">
        <div className="h-2.5 w-32 rounded-full skeleton-shimmer" />
        <div className="horizontal-snap-strip flex md:grid md:grid-cols-3 gap-3.5 overflow-hidden">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="w-[80%] sm:w-[46%] md:w-full shrink-0 surface-glass border rounded-[26px] px-4 py-3.5 flex items-center justify-between gap-3.5"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-full skeleton-shimmer shrink-0" />
                <div className="space-y-2">
                  <div className="h-3.5 w-24 rounded-full skeleton-shimmer" />
                  <div className="h-4 w-20 rounded-lg skeleton-shimmer opacity-85" />
                </div>
              </div>
              <div className="w-10 h-10 rounded-full skeleton-shimmer shrink-0" />
            </div>
          ))}
        </div>
      </div>

      {/* 5. Hairline Recent Activity Rows */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="h-5 w-32 rounded-lg skeleton-shimmer" />
          <div className="h-8 w-36 rounded-full surface-glass border skeleton-shimmer opacity-60" />
        </div>
        <div className="surface-glass border rounded-[26px] px-5 divide-y divide-slate-900/[0.05] dark:divide-white/[0.05]">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex items-center justify-between py-3.5 gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full skeleton-shimmer shrink-0" />
                <div className="space-y-1.5">
                  <div className="h-3.5 w-28 rounded-lg skeleton-shimmer" />
                  <div className="h-2.5 w-16 rounded-full skeleton-shimmer opacity-70" />
                </div>
              </div>
              <div className="h-4 w-20 rounded-lg skeleton-shimmer" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AppShellSkeleton() {
  const { watermarkOn } = useSkeletonAtmosphere();

  return (
    <div
      className="relative min-h-[100dvh] app-canvas-bg text-slate-900 dark:text-slate-100 flex flex-col md:flex-row no-select overflow-x-clip"
      aria-busy="true"
      aria-label="Loading CLYDE"
    >
      {/* Ambient Atmosphere Backdrop matching user theme, texture & intensity */}
      <div aria-hidden="true" className="app-ambient-backdrop">
        <div className="app-ambient-grid" />
        <div className="app-ambient-noise" />
      </div>

      {/* Architectural Geometrical Canvas Lines matching authenticated shell */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden z-0">
        <svg
          viewBox="0 0 1200 900"
          fill="none"
          preserveAspectRatio="xMidYMin slice"
          className="pointer-events-none w-full h-[108dvh] opacity-[0.05] dark:opacity-[0.06]"
        >
          <circle cx="900" cy="240" r="320" stroke="currentColor" strokeWidth="0.75" />
          <circle cx="900" cy="240" r="460" stroke="currentColor" strokeWidth="0.6" strokeDasharray="5 7" />
          <circle cx="240" cy="720" r="280" stroke="currentColor" strokeWidth="0.6" />
          <line x1="0" y1="240" x2="1200" y2="240" stroke="currentColor" strokeWidth="0.5" />
          <line x1="900" y1="0" x2="900" y2="900" stroke="currentColor" strokeWidth="0.5" />
          <path d="M120 820 L980 60" stroke="currentColor" strokeWidth="0.55" />
        </svg>
      </div>

      {/* Conditional Corner CLYDE Watermark */}
      {watermarkOn && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed -right-12 -bottom-14 sm:-right-10 sm:-bottom-16 z-0 opacity-[0.028] dark:opacity-[0.038] text-slate-950 dark:text-white select-none"
        >
          <ClydeMark size={320} label="" className="w-[240px] h-[360px] sm:w-[320px] sm:h-[482px]" />
        </div>
      )}

      {/* Desktop Left Floating Sidebar Skeleton */}
      <aside className="hidden md:flex flex-col w-60 lg:w-64 shrink-0 sticky top-3 md:m-3 md:mr-0 h-[calc(100vh-1.5rem)] rounded-3xl exec-sidebar z-20 justify-between p-4 lg:p-5 overflow-hidden">
        <div aria-hidden="true" className="exec-sidebar-glass" />
        <div className="relative z-10 space-y-7">
          <div className="px-2 pt-1">
            <div className="h-4 w-20 rounded-md skeleton-shimmer" />
          </div>
          <div className="space-y-2">
            {[0, 1, 2, 3, 4].map((idx) => (
              <div key={idx} className="h-10 w-full rounded-2xl skeleton-shimmer opacity-75" />
            ))}
          </div>
        </div>
        <div className="relative z-10 flex items-center justify-between pt-3 border-t border-slate-900/[0.06] dark:border-white/[0.06]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full skeleton-shimmer" />
            <div className="space-y-1.5">
              <div className="h-2.5 w-20 rounded-full skeleton-shimmer" />
              <div className="h-2 w-12 rounded-full skeleton-shimmer opacity-70" />
            </div>
          </div>
          <div className="w-8 h-8 rounded-full skeleton-shimmer" />
        </div>
      </aside>

      {/* Main Open-Canvas Content Stage */}
      <div className="flex-1 flex flex-col min-w-0 relative z-10 pb-24 md:pb-6">
        {/* Transparent Mobile Top Bar Skeleton */}
        <header className="md:hidden px-4 pt-3 pb-1.5 flex items-center justify-between">
          <div className="h-4 w-20 rounded-md skeleton-shimmer" />
          <div className="flex items-center gap-1.5">
            <div className="w-9 h-9 rounded-full skeleton-shimmer" />
            <div className="w-9 h-9 rounded-full skeleton-shimmer" />
            <div className="w-9 h-9 rounded-full skeleton-shimmer" />
          </div>
        </header>

        <main className="relative flex-1 max-w-6xl w-full mx-auto mt-1 sm:mt-4 pt-2 sm:pt-6 px-4 pb-12 sm:px-6">
          <DashboardSkeleton />
        </main>
      </div>

      {/* Mobile Floating Bottom Dock Skeleton */}
      <div className="md:hidden fixed bottom-4 inset-x-4 z-40 flex justify-center pointer-events-none">
        <div className="w-full max-w-[420px] h-[56px] flex items-center justify-between gap-2.5">
          <div className="flex-1 h-[56px] rounded-full glass-chrome-bottom glass-chrome-bottom-shadow border border-slate-950/[0.08] dark:border-white/[0.11] px-4 flex items-center justify-around">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="w-6 h-6 rounded-full skeleton-shimmer opacity-80" />
            ))}
          </div>
          <div className="w-[56px] h-[56px] rounded-full glass-fab-btn skeleton-shimmer shrink-0" />
        </div>
      </div>
    </div>
  );
}
