import React from 'react';

export function DashboardSkeleton() {
  return (
    <div className="space-y-8 pb-6" aria-busy="true" aria-label="Loading workspace">
      {/* Open-Canvas Hero Total Outstanding Silhouette */}
      <div className="px-1 pt-2 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div className="h-2.5 w-32 rounded-full skeleton-shimmer" />
          <div className="h-2.5 w-16 rounded-full skeleton-shimmer opacity-70" />
        </div>

        <div className="h-12 sm:h-14 w-56 sm:w-72 rounded-2xl skeleton-shimmer" />

        <div className="flex items-center gap-2.5 pt-0.5">
          <div className="h-10 w-28 rounded-full skeleton-shimmer" />
          <div className="h-10 w-24 rounded-full skeleton-shimmer opacity-80" />
        </div>

        {/* Hairline Summary Strip */}
        <div className="border-t border-slate-900/[0.06] dark:border-white/[0.06] pt-4 grid grid-cols-3 gap-4">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="space-y-2">
              <div className="h-2 w-14 rounded-full skeleton-shimmer opacity-70" />
              <div className="h-4 w-20 rounded-lg skeleton-shimmer" />
            </div>
          ))}
        </div>
      </div>

      {/* Today's Pulse Horizontal Strip */}
      <div className="space-y-3">
        <div className="px-1 flex items-center justify-between">
          <div className="h-2.5 w-24 rounded-full skeleton-shimmer" />
          <div className="h-2.5 w-14 rounded-full skeleton-shimmer opacity-60" />
        </div>

        <div className="flex md:grid md:grid-cols-3 gap-3 sm:gap-4 overflow-hidden">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="w-[82%] sm:w-[48%] md:w-full shrink-0 surface-glass border rounded-[26px] p-5 space-y-5"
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

      {/* Collection Rate Stage */}
      <div className="surface-glass border rounded-[26px] p-5 sm:p-6 flex items-center justify-between gap-4">
        <div className="flex-1 space-y-3">
          <div className="h-2.5 w-28 rounded-full skeleton-shimmer" />
          <div className="h-4 w-44 rounded-lg skeleton-shimmer" />
          <div className="h-[5px] w-full max-w-xs rounded-full skeleton-shimmer opacity-75" />
        </div>
        <div className="w-16 h-16 rounded-full skeleton-shimmer shrink-0" />
      </div>

      {/* Horizontal Capsule Priority Receivables */}
      <div className="space-y-3">
        <div className="px-1 flex items-center justify-between">
          <div className="h-2.5 w-32 rounded-full skeleton-shimmer" />
          <div className="h-2.5 w-16 rounded-full skeleton-shimmer opacity-60" />
        </div>
        <div className="flex gap-3 overflow-hidden">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="w-[248px] shrink-0 surface-glass border rounded-full px-3.5 py-2.5 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full skeleton-shimmer shrink-0" />
                <div className="space-y-2">
                  <div className="h-3 w-20 rounded-full skeleton-shimmer" />
                  <div className="h-3.5 w-16 rounded-full skeleton-shimmer opacity-80" />
                </div>
              </div>
              <div className="w-9 h-9 rounded-full skeleton-shimmer shrink-0" />
            </div>
          ))}
        </div>
      </div>

      {/* Hairline Recent Activity Rows */}
      <div className="space-y-3">
        <div className="px-1">
          <div className="h-2.5 w-28 rounded-full skeleton-shimmer" />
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
  return (
    <div
      className="relative min-h-[100dvh] app-canvas-bg text-slate-900 dark:text-slate-100 flex flex-col md:flex-row no-select overflow-x-clip"
      aria-busy="true"
      aria-label="Loading CLYDE"
    >
      <div aria-hidden="true" className="app-ambient-backdrop">
        <div className="app-ambient-grid" />
        <div className="app-ambient-noise" />
      </div>

      {/* Desktop Left Floating Sidebar Skeleton */}
      <aside className="hidden md:flex flex-col w-60 lg:w-64 shrink-0 sticky top-3 md:m-3 md:mr-0 h-[calc(100vh-1.5rem)] rounded-3xl exec-sidebar z-20 justify-between p-4 lg:p-5">
        <div className="space-y-7">
          <div className="px-2 pt-1">
            <div className="h-4 w-20 rounded-md skeleton-shimmer" />
          </div>
          <div className="space-y-2">
            {[0, 1, 2, 3, 4].map((idx) => (
              <div key={idx} className="h-10 w-full rounded-2xl skeleton-shimmer opacity-75" />
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between pt-3 border-t border-slate-900/[0.06] dark:border-white/[0.06]">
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
      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        {/* Transparent Mobile Top Bar Skeleton (matches floating borderless navbar) */}
        <header className="md:hidden px-4 sm:px-5 pt-4 pb-2 flex items-center justify-between">
          <div className="h-4 w-20 rounded-md skeleton-shimmer" />
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full skeleton-shimmer" />
            <div className="w-8 h-8 rounded-full skeleton-shimmer" />
          </div>
        </header>

        <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-28 md:py-7">
          <DashboardSkeleton />
        </main>
      </div>

      {/* Mobile Floating Bottom Dock Skeleton */}
      <div className="md:hidden fixed bottom-[max(0.85rem,env(safe-area-inset-bottom))] inset-x-4 z-30 flex items-center justify-between gap-2.5 pointer-events-none">
        <div className="flex-1 h-[62px] rounded-full glass-chrome-bottom glass-chrome-bottom-shadow border border-slate-900/[0.07] dark:border-white/[0.08] px-4 flex items-center justify-around">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="w-6 h-6 rounded-full skeleton-shimmer opacity-80" />
          ))}
        </div>
        <div className="w-[54px] h-[54px] rounded-full skeleton-shimmer shrink-0" />
      </div>
    </div>
  );
}
