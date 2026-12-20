import React, { useEffect, useState } from 'react';
import { HashtagCircleIcon } from '@solar-icons/react/dynamic';
import { SolarIcon, DynamicSolarComponent } from '../components/SolarIcon';
import type { SolarIconWeightId } from './accentTheme';
import { SOLAR_ICON_CATALOG, SOLAR_SLUG_BY_ID, SolarCatalogEntry } from './solarIconCatalog';

// Lazy glob map across all 1,747 dynamic icons in @solar-icons/react/dynamic (explicitly excluding barrel index.mjs)
const rawDynamicModules = import.meta.glob<Record<string, DynamicSolarComponent>>([
  '/node_modules/@solar-icons/react/dist/icons/dynamic/*.mjs',
  '!/node_modules/@solar-icons/react/dist/icons/dynamic/index.mjs',
]);

const moduleLoaderBySlug = new Map<string, () => Promise<Record<string, DynamicSolarComponent>>>();
for (const [pathKey, loader] of Object.entries(rawDynamicModules)) {
  const filename = pathKey.split('/').pop();
  if (!filename) continue;
  const slug = filename.replace(/\.mjs$/, '').toLowerCase();
  moduleLoaderBySlug.set(slug, loader);
}

const SYNC_ICON_CACHE = new Map<string, DynamicSolarComponent>();
const IN_FLIGHT = new Map<string, Promise<DynamicSolarComponent | null>>();
const FAILED_IDS = new Set<string>();
const EXACT_ID_BY_LOWER = new Map<string, string>();
for (const entry of SOLAR_ICON_CATALOG) {
  EXACT_ID_BY_LOWER.set(entry.id.toLowerCase(), entry.id);
}

let catalogWarmupStarted = false;

export function registerSyncSolarIcons(entries: Array<[string, DynamicSolarComponent]>) {
  for (const [id, comp] of entries) {
    SYNC_ICON_CACHE.set(id, comp);
    SYNC_ICON_CACHE.set(id.toLowerCase(), comp);
  }
}

export function getCanonicalSolarIconId(id?: string | null): string | null {
  if (!id) return null;
  const trimmed = id.trim();
  if (!trimmed) return null;
  return EXACT_ID_BY_LOWER.get(trimmed.toLowerCase()) || trimmed;
}

export function getCachedSolarIcon(id?: string | null): DynamicSolarComponent | null {
  if (!id) return null;
  return SYNC_ICON_CACHE.get(id) || SYNC_ICON_CACHE.get(id.toLowerCase()) || null;
}

export async function loadSolarIconById(id?: string | null): Promise<DynamicSolarComponent | null> {
  const canonical = getCanonicalSolarIconId(id);
  if (!canonical) return null;

  const cached = getCachedSolarIcon(canonical);
  if (cached) return cached;

  if (FAILED_IDS.has(canonical)) return null;

  const existing = IN_FLIGHT.get(canonical);
  if (existing) return existing;

  const slug = SOLAR_SLUG_BY_ID[canonical];
  if (!slug) return null;

  const loader = moduleLoaderBySlug.get(slug.toLowerCase());
  if (!loader) return null;

  const promise = loader()
    .then((mod) => {
      const comp = (mod && (mod[canonical] || Object.values(mod)[0])) as DynamicSolarComponent | undefined;
      if (comp) {
        SYNC_ICON_CACHE.set(canonical, comp);
        SYNC_ICON_CACHE.set(canonical.toLowerCase(), comp);
        return comp;
      }
      FAILED_IDS.add(canonical);
      return null;
    })
    .catch(() => {
      FAILED_IDS.add(canonical);
      return null;
    })
    .finally(() => {
      IN_FLIGHT.delete(canonical);
    });

  IN_FLIGHT.set(canonical, promise);
  return promise;
}

/**
 * Concurrently preloads batches of native Solar icons so grids & suggestion strips
 * snap into place rapidly without queueing individual React mount lifecycles.
 */
export async function prefetchNativeSolarIcons(ids: Array<string | null | undefined>, concurrency = 18): Promise<void> {
  const pending = Array.from(
    new Set(
      ids
        .map((id) => getCanonicalSolarIconId(id))
        .filter((id): id is string => Boolean(id && !getCachedSolarIcon(id) && !FAILED_IDS.has(id) && SOLAR_SLUG_BY_ID[id]))
    )
  );
  if (pending.length === 0) return;

  let cursor = 0;
  const workerCount = Math.min(concurrency, pending.length);
  const workers = Array.from({ length: workerCount }, async () => {
    while (cursor < pending.length) {
      const nextId = pending[cursor++];
      if (nextId) {
        await loadSolarIconById(nextId);
      }
    }
  });
  await Promise.all(workers);
}

export function warmupNativeSolarCatalog(count = 120): void {
  if (catalogWarmupStarted || typeof window === 'undefined') return;
  catalogWarmupStarted = true;
  const batchIds = SOLAR_ICON_CATALOG.slice(0, count).map((e) => e.id);
  const run = () => {
    void prefetchNativeSolarIcons(batchIds, 16);
  };
  if ('requestIdleCallback' in window && typeof (window as any).requestIdleCallback === 'function') {
    (window as any).requestIdleCallback(run, { timeout: 1400 });
  } else {
    window.setTimeout(run, 400);
  }
}

export function useSolarIconComponent(
  id?: string | null,
  fallback: DynamicSolarComponent = HashtagCircleIcon
): DynamicSolarComponent | null {
  const canonical = getCanonicalSolarIconId(id);
  const cached = getCachedSolarIcon(canonical) || getCachedSolarIcon(id);
  const [, setLoadedTick] = useState(0);
  const [failedId, setFailedId] = useState<string | null>(null);

  useEffect(() => {
    setFailedId(null);
    if (!canonical || getCachedSolarIcon(canonical) || !SOLAR_SLUG_BY_ID[canonical] || FAILED_IDS.has(canonical)) {
      return;
    }
    let active = true;

    loadSolarIconById(canonical).then((comp) => {
      if (!active) return;
      if (comp) {
        setLoadedTick((v) => v + 1);
      } else {
        setFailedId(canonical);
      }
    });
    return () => {
      active = false;
    };
  }, [canonical]);

  if (cached) return cached;
  if (canonical && SOLAR_SLUG_BY_ID[canonical] && !FAILED_IDS.has(canonical) && failedId !== canonical) {
    return null;
  }
  return fallback;
}

export const LazySolarIcon: React.FC<{
  iconId?: string | null;
  fallback?: DynamicSolarComponent;
  weight?: SolarIconWeightId;
  className?: string;
  style?: React.CSSProperties;
}> = ({ iconId, fallback = HashtagCircleIcon, weight, className = 'w-4 h-4', style }) => {
  const IconComp = useSolarIconComponent(iconId, fallback);
  if (!IconComp) {
    return React.createElement('span', {
      'aria-hidden': true,
      className: `${className} inline-block rounded-full border-[1.75px] border-current/25 border-t-current animate-spin shrink-0`,
      style,
    });
  }
  return React.createElement(SolarIcon, { icon: IconComp, weight, className, style });
};

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'for', 'to', 'from', 'via', 'with', 'in', 'on', 'at', 'of', 'by', 'my',
  'new', 'old', 'paid', 'received', 'given', 'taken', 'জন্য', 'থেকে', 'বাবদ', 'দিয়ে', 'টি', 'টা',
]);

const KEYWORD_SYNONYMS: Record<string, string[]> = {
  monitor: ['monitor', 'display', 'screen', 'tv'],
  screen: ['display', 'monitor', 'tv'],
  computer: ['monitor', 'laptop', 'cpu'],
  pc: ['monitor', 'laptop', 'cpu'],
  laptop: ['laptop', 'devices'],
  macbook: ['laptop'],
  phone: ['smartphone', 'phone', 'iphone'],
  mobile: ['smartphone', 'phone'],
  recharge: ['smartphone', 'bolt'],
  food: ['plate', 'pizza', 'burger', 'cup'],
  lunch: ['plate', 'pizza', 'burger'],
  dinner: ['plate', 'pizza'],
  breakfast: ['cup hot', 'donut', 'plate'],
  coffee: ['cup hot', 'cup'],
  tea: ['cup hot', 'cup'],
  grocery: ['cart', 'bag', 'apple'],
  shopping: ['cart', 'bag'],
  rent: ['home', 'buildings'],
  house: ['home'],
  home: ['home'],
  room: ['bed', 'armchair', 'home'],
  car: ['car', 'wheel'],
  taxi: ['car'],
  uber: ['car'],
  ride: ['car', 'bicycle', 'bus'],
  bike: ['bicycling', 'bicycle'],
  bus: ['bus'],
  train: ['tram'],
  metro: ['tram'],
  fuel: ['gas station'],
  petrol: ['gas station'],
  wifi: ['wifi router'],
  internet: ['wifi router', 'global'],
  router: ['wifi router'],
  electricity: ['bolt', 'lamp'],
  power: ['bolt', 'battery'],
  water: ['waterdrop'],
  medicine: ['pill', 'syringe', 'stethoscope'],
  pharmacy: ['pill', 'stethoscope'],
  doctor: ['stethoscope', 'heart pulse'],
  hospital: ['hospital', 'stethoscope'],
  book: ['book', 'notebook'],
  tuition: ['academic cap', 'book'],
  school: ['academic cap'],
  clothes: ['t shirt', 'coat hanger'],
  shirt: ['t shirt'],
  gift: ['gift'],
  flight: ['airplane'],
  ticket: ['ticket'],
  bank: ['bank', 'card'],
  salary: ['wallet', 'banknote', 'coins'],
  cash: ['banknote', 'wallet'],
  মনিটর: ['monitor', 'display'],
  কম্পিউটার: ['monitor', 'laptop'],
  ল্যাপটপ: ['laptop'],
  মোবাইল: ['smartphone'],
  ফোন: ['phone', 'smartphone'],
  খাবার: ['plate', 'pizza'],
  নাশতা: ['cup hot', 'plate'],
  কফি: ['cup hot'],
  চা: ['cup hot'],
  বাজার: ['cart', 'bag'],
  ভাড়া: ['home', 'buildings'],
  বাড়ি: ['home'],
  গাড়ি: ['car'],
  বাইক: ['bicycling'],
  বাস: ['bus'],
  ট্রেন: ['tram'],
  বিমান: ['airplane'],
  ওষুধ: ['pill'],
  ডাক্তার: ['stethoscope'],
  ওয়াইফাই: ['wifi router'],
  ইন্টারনেট: ['wifi router', 'global'],
  বিদ্যুৎ: ['bolt'],
  পানি: ['waterdrop'],
  বই: ['book'],
  পোশাক: ['t shirt'],
  উপহার: ['gift'],
};

export function searchNativeSolarIcons(query: string, limit = 6): SolarCatalogEntry[] {
  const raw = query.trim().toLowerCase();
  if (raw.length < 2) return [];

  const tokens = raw
    .split(/[\s,./()\-:;+|]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  const effectiveTokens = tokens.length > 0 ? tokens : raw.length >= 2 ? [raw] : [];
  if (effectiveTokens.length === 0) return [];

  // Expand search terms cleanly with synonym hints while keeping typed words top-weighted
  const weightedTerms: Array<{ term: string; exactBonus: number; isDirect: boolean }> = [];
  const seenTerms = new Set<string>();
  const addTerm = (term: string, exactBonus: number, isDirect: boolean) => {
    const clean = term.toLowerCase().trim();
    if (!clean || seenTerms.has(clean)) return;
    seenTerms.add(clean);
    weightedTerms.push({ term: clean, exactBonus, isDirect });
  };

  addTerm(raw, 160, true);
  for (const tok of effectiveTokens) {
    addTerm(tok, 130, true);
    const syns = KEYWORD_SYNONYMS[tok];
    if (syns) {
      for (const s of syns) addTerm(s, 70, false);
    }
  }

  const scored: Array<{ entry: SolarCatalogEntry; score: number }> = [];
  for (const entry of SOLAR_ICON_CATALOG) {
    const labelLower = entry.label.toLowerCase();
    const labelWords = labelLower.split(' ');
    let bestScore = 0;

    for (const { term, exactBonus, isDirect } of weightedTerms) {
      if (labelLower === term) {
        bestScore = Math.max(bestScore, exactBonus + 90);
      } else if (labelWords.includes(term)) {
        bestScore = Math.max(bestScore, exactBonus + 55);
      } else if (labelLower.startsWith(term)) {
        bestScore = Math.max(bestScore, exactBonus + 40);
      } else if (labelWords.some((w) => w.startsWith(term))) {
        bestScore = Math.max(bestScore, exactBonus + 24);
      } else if (entry.searchKey.includes(term)) {
        bestScore = Math.max(bestScore, isDirect ? 55 : 30);
      }
    }

    if (bestScore > 0) {
      // Slight brevity preference so base icons (Monitor) outrank long suffixes (MonitorCamera)
      bestScore -= Math.min(18, Math.max(0, entry.label.length - 8) * 0.4);
      scored.push({ entry, score: bestScore });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.entry.label.localeCompare(b.entry.label));
  return scored.slice(0, limit).map((item) => item.entry);
}
