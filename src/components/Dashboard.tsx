import React, { useMemo, useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import { Customer, Transaction, Reminder  } from '../types';
import {
  ArrowRightUpIcon,
  ArrowLeftDownIcon,
  ArrowRightIcon,
  AddCircleIcon,
  AltArrowRightIcon,
  ClipboardListIcon,
  ChatRoundDotsIcon,
  CalendarIcon,
  MapPointIcon,
  BellIcon,
  ClockCircleIcon,
} from '@solar-icons/react/dynamic';
import { motion  } from 'motion/react';
import { translations, formatNumber, Language  } from '../lib/translations';
import { useCurrency, useNumberFormat  } from '../lib/currency';
import { triggerHaptic  } from '../lib/haptics';
import AnalyticsManager from './AnalyticsManager';
import WeatherLocationModal, { WeatherGlyph } from './WeatherLocationModal';
import TagDistributionChart from './TagDistributionChart';
import { ClydeMark  } from './ClydeLogo';
import { SolarIcon  } from './SolarIcon';
import { openExternalLink } from '../lib/externalLinks';
import {
  WeatherData,
  WeatherLocation,
  describeWeatherCode,
  fetchCurrentWeather,
  loadCachedWeather,
  loadSavedWeatherLocation,
  saveWeatherLocation
 } from '../lib/weather';
import { SpotlightCard, StaggerReveal, ScrollParallaxStage, CircularGauge, areTransitionsDisabled, CountUpSpan  } from './MotionPrimitives';

const DASH_TIME_FORMATTER_EN = new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit' });
const DASH_TIME_FORMATTER_BN = new Intl.DateTimeFormat('bn-BD', { hour: '2-digit', minute: '2-digit' });

const parseFirestoreDate = (dateVal: any): Date => {
  if (!dateVal) return new Date();
  if (dateVal instanceof Date) return dateVal;
  if (typeof dateVal.toDate === 'function') return dateVal.toDate();
  if (dateVal.seconds !== undefined) return new Date(dateVal.seconds * 1000);
  const parsed = new Date(dateVal);
  return isNaN(parsed.getTime()) ? new Date() : parsed;
};

interface DashboardProps {
  customers: Customer[];
  transactions: Transaction[];
  tagTransactions?: Transaction[];
  transactionsCount: number;
  monthlySummaries: any[];
  sixMonthChartData?: Array<{ id: string; dues: number; payments: number; count?: number }>;
  onOpenQuickEntry: () => void;
  onSelectCustomer: (id: string) => void;
  lang: Language;
  onViewDailyTxs: () => void;
  userName?: string;
  greetingMessage?: string;
  reminders?: Reminder[];
  showDashboardReminders?: boolean;
  showTagChart?: boolean;
  onOpenReminders?: () => void;
  onOpenManageTags?: () => void;
}

const Dashboard = React.memo(function Dashboard({
  customers,
  transactions,
  tagTransactions,
  transactionsCount,
  monthlySummaries,
  sixMonthChartData,
  onOpenQuickEntry,
  onSelectCustomer,
  lang,
  onViewDailyTxs,
  userName = '',
  greetingMessage = '',
  reminders = [],
  showDashboardReminders = true,
  showTagChart = true,
  onOpenReminders,
  onOpenManageTags,
}: DashboardProps) {
  const t = translations[lang];
  const { symbol: currencySymbol } = useCurrency();
  useNumberFormat();
  const [journalFilter, setJournalFilter] = useState<'all' | 'due' | 'payment'>('all');
  const [weatherLocation, setWeatherLocation] = useState<WeatherLocation>(() => loadSavedWeatherLocation());
  const [weather, setWeather] = useState<WeatherData | null>(() => loadCachedWeather(loadSavedWeatherLocation()));
  const [isLoadingWeather, setIsLoadingWeather] = useState(false);
  const [isWeatherModalOpen, setIsWeatherModalOpen] = useState(false);
  const [deferredAnalyticsReady, setDeferredAnalyticsReady] = useState(() => {
    if (typeof window === 'undefined') return true;
    return window.innerWidth >= 768 || areTransitionsDisabled();
  });

  useEffect(() => {
    if (deferredAnalyticsReady) return;
    let timerId: number | null = null;
    const rafId = window.requestAnimationFrame(() => {
      timerId = window.setTimeout(() => {
        React.startTransition(() => {
          setDeferredAnalyticsReady(true);
        });
      }, 280);
    });
    return () => {
      window.cancelAnimationFrame(rafId);
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [deferredAnalyticsReady]);

  const loadWeatherFor = useCallback((loc: WeatherLocation, forceRefresh = false) => {
    setWeatherLocation(loc);
    saveWeatherLocation(loc);
    if (!forceRefresh) {
      const cached = loadCachedWeather(loc);
      if (cached) {
        setWeather(cached);
        setIsLoadingWeather(false);
        return;
      }
    }
    const startedAt = Date.now();
    setIsLoadingWeather(true);
    fetchCurrentWeather(loc, { forceRefresh })
      .then((data) => {
        setWeather(data);
      })
      .catch(() => {
        // Keep last known weather on offline/transient failure
      })
      .finally(() => {
        if (forceRefresh) {
          const elapsed = Date.now() - startedAt;
          const remaining = Math.max(0, 620 - elapsed);
          if (remaining > 0) {
            window.setTimeout(() => setIsLoadingWeather(false), remaining);
            return;
          }
        }
        setIsLoadingWeather(false);
      });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const cached = loadCachedWeather(weatherLocation);
    if (cached) {
      setWeather(cached);
      return () => controller.abort();
    }
    setIsLoadingWeather(true);
    fetchCurrentWeather(weatherLocation, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setWeather(data);
        }
      })
      .catch(() => {
        // Silent fallback when offline
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingWeather(false);
        }
      });
    return () => controller.abort();
  }, [weatherLocation]);

  const upcomingReminders = useMemo(() => {
    if (!showDashboardReminders || !reminders.length) return [];
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    const getEffectiveDueDate = (r: Reminder): Date | null => {
      if (r.type === 'emi' && r.emiDayOfMonth) {
        const candidate = new Date(now.getFullYear(), now.getMonth(), r.emiDayOfMonth);
        if (candidate.getTime() < todayStart) {
          return new Date(now.getFullYear(), now.getMonth() + 1, r.emiDayOfMonth);
        }
        return candidate;
      }
      if (r.dueDate) return parseFirestoreDate(r.dueDate);
      return null;
    };

    return reminders
      .filter((r) => r.active)
      .map((r) => {
        const dueDate = getEffectiveDueDate(r);
        const dayDiff = dueDate
          ? Math.round((new Date(dueDate.getFullYear(), dueDate.getMonth(), dueDate.getDate()).getTime() - todayStart) / 86400000)
          : 9999;
        return { reminder: r, dueDate, dayDiff };
      })
      .sort((a, b) => a.dayDiff - b.dayDiff)
      .slice(0, 3);
  }, [reminders, showDashboardReminders]);

  const weatherMeta = useMemo(() => {
    if (!weather) return null;
    return describeWeatherCode(weather.weatherCode, weather.isDay, lang);
  }, [weather, lang]);
  const filterTrackRef = useRef<HTMLDivElement>(null);
  const [hasUserToggledFilter, setHasUserToggledFilter] = useState(false);
  const [pillRect, setPillRect] = useState<{ x: number; w: number; ready: boolean }>({
    x: 4,
    w: 0,
    ready: false,
  });

  const stats = useMemo(() => {
    const totalOutstanding = customers.reduce((sum, c) => sum + (c.outstandingDue > 0 ? c.outstandingDue : 0), 0);
    const activeDebtorsCount = customers.filter(c => c.outstandingDue > 0).length;
    const settledCount = customers.filter(c => c.outstandingDue === 0).length;
    const totalOverpaid = customers.reduce((sum, c) => sum + (c.outstandingDue < 0 ? Math.abs(c.outstandingDue) : 0), 0);
    const activeCreditorsCount = customers.filter(c => c.outstandingDue < 0).length;

    const midnight = new Date();
    midnight.setHours(0, 0, 0, 0);
    const todayDateStr = midnight.toDateString();

    const todayTxs = transactions.filter(tx => {
      const txDate = parseFirestoreDate(tx.date);
      return txDate.toDateString() === todayDateStr || txDate >= midnight;
    });

    const duesToday = todayTxs
      .filter(tx => tx.type === 'due')
      .reduce((sum, tx) => sum + tx.amount, 0);

    const paymentsToday = todayTxs
      .filter(tx => tx.type === 'payment')
      .reduce((sum, tx) => sum + tx.amount, 0);

    const duesCountToday = todayTxs.filter(tx => tx.type === 'due').length;
    const paymentsCountToday = todayTxs.filter(tx => tx.type === 'payment').length;

    const topDebtors = [...customers]
      .filter(c => c.outstandingDue > 0)
      .sort((a, b) => b.outstandingDue - a.outstandingDue)
      .slice(0, 6);

    return {
      totalOutstanding,
      activeDebtorsCount,
      settledCount,
      totalOverpaid,
      activeCreditorsCount,
      duesToday,
      paymentsToday,
      duesCountToday,
      paymentsCountToday,
      topDebtors,
      todayTxs
    };
  }, [customers, transactions]);

  const paymentRatio = useMemo(() => {
    const totalActiveActions = stats.duesToday + stats.paymentsToday;
    if (totalActiveActions === 0) return 0;
    return Math.round((stats.paymentsToday / totalActiveActions) * 100);
  }, [stats]);

  const filteredTxs = useMemo(() => {
    if (journalFilter === 'all') return stats.todayTxs;
    return stats.todayTxs.filter(tx => tx.type === journalFilter);
  }, [stats.todayTxs, journalFilter]);

  useLayoutEffect(() => {
    const track = filterTrackRef.current;
    if (!track) return;

    const measure = () => {
      const activeBtn = track.querySelector<HTMLButtonElement>(
        `button[data-qfilter="${journalFilter}"]`
      );
      if (!activeBtn) return;
      const x = activeBtn.offsetLeft;
      const w = activeBtn.offsetWidth;
      if (w > 0) {
        setPillRect((prev) =>
          prev.ready && prev.x === x && prev.w === w ? prev : { x, w, ready: true }
        );
      }
    };

    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(track);
      track.querySelectorAll('button').forEach((btn) => ro.observe(btn));
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure, { passive: true });
    return () => window.removeEventListener('resize', measure);
  }, [journalFilter, lang, stats.todayTxs.length, stats.paymentsCountToday, stats.duesCountToday]);

  const getWhatsAppDueLink = (c: Customer) => {
    let phoneNum = c.phone ? c.phone.replace(/[^0-9]/g, '') : '';
    if (phoneNum.startsWith('01')) phoneNum = '88' + phoneNum;
    const msg = lang === 'bn'
      ? `আসসালামু আলাইকুম ${c.name}। আপনার কাছে আমাদের বকেয়া পাওনা ${currencySymbol}${formatNumber(c.outstandingDue, 'bn')}। সম্ভব হলে অনুগ্রহ করে দ্রুত পরিশোধ করুন। ধন্যবাদ!`
      : `Hi ${c.name}, friendly reminder that your outstanding due is ${currencySymbol}${formatNumber(c.outstandingDue, 'en')}. Please clear it at your earliest convenience. Thank you!`;
    return `https://wa.me/${phoneNum}?text=${encodeURIComponent(msg)}`;
  };

  const { todayFormattedShort, todayFormattedFull } = useMemo(() => {
    const locale = lang === 'bn' ? 'bn-BD' : 'en-US';
    const now = new Date();
    try {
      return {
        todayFormattedShort: now.toLocaleDateString(locale, {
          weekday: 'short',
          month: 'short',
          day: 'numeric'
        }),
        todayFormattedFull: now.toLocaleDateString(locale, {
          weekday: 'long',
          month: 'long',
          day: 'numeric'
        })
      };
    } catch {
      return { todayFormattedShort: '', todayFormattedFull: '' };
    }
  }, [lang]);

  const subheaderTracking = lang === 'bn' ? 'tracking-normal text-xs font-medium' : 'micro-mono-label font-normal';
  const compactSubheaderTracking = lang === 'bn' ? 'tracking-normal text-[11px] font-medium' : 'micro-mono-label font-normal';

  const efficiencyStatusLabel = useMemo(() => {
    if (stats.duesToday === 0 && stats.paymentsToday === 0) {
      return lang === 'bn' ? 'স্থিতিশীল' : 'Standby';
    }
    if (paymentRatio >= 70) return lang === 'bn' ? 'চমৎকার আদায়' : 'Strong Flow';
    if (paymentRatio >= 40) return lang === 'bn' ? 'মাঝারি আদায়' : 'Balanced';
    return lang === 'bn' ? 'বাকি বেশি' : 'Credit Heavy';
  }, [stats.duesToday, stats.paymentsToday, paymentRatio, lang]);

  const totalTodayVolume = stats.paymentsToday + stats.duesToday;
  const paymentSharePct = totalTodayVolume > 0 ? Math.round((stats.paymentsToday / totalTodayVolume) * 100) : 0;
  const dueSharePct = totalTodayVolume > 0 ? Math.round((stats.duesToday / totalTodayVolume) * 100) : 0;

  const displayGreeting = greetingMessage || (lang === 'bn' ? 'স্বাগতম' : 'Welcome back');
  const displayFirstName = useMemo(() => {
    const clean = (userName || '').trim();
    if (!clean) return lang === 'bn' ? 'ব্যবহারকারী' : 'Guest';
    return clean;
  }, [userName, lang]);

  return (
    <div data-view="dashboard" className="space-y-8 sm:space-y-10 no-select pb-16 max-w-6xl mx-auto">
      {/* =========================================================================
          0. GREET, WEATHER & UPCOMING REMINDERS STAGE (Scroll-to-Shrink)
          ========================================================================= */}
      <ScrollParallaxStage rangePx={190}>
        <section
          className={`dash-anim-fade relative pt-1 sm:pt-2 ${
            showDashboardReminders && upcomingReminders.length === 0 ? 'pb-[13px]' : 'pb-[14px]'
          } border-b border-slate-900/[0.07] dark:border-white/[0.07] space-y-4`}
        >
          <div className="flex items-start sm:items-end justify-between gap-4">
            {/* Left: Greeting + User Name */}
            <div className="min-w-0 space-y-0.5">
              <p className={`text-slate-500 dark:text-slate-400 ${lang === 'bn' ? 'text-xs font-medium' : 'micro-mono-label font-normal'}`}>
                {displayGreeting}
              </p>
              <h1 className="font-display text-2xl sm:text-[32px] font-light tracking-[-0.03em] text-slate-950 dark:text-white leading-[1.12] truncate">
                {displayFirstName}
              </h1>
            </div>

            {/* Right: Clickable Open Weather Bar */}
            <button
              type="button"
              id="dashboard_weather_btn"
              onClick={() => {
                triggerHaptic('single');
                setIsWeatherModalOpen(true);
              }}
              className="group shrink-0 flex items-center gap-2.5 sm:gap-3 py-1.5 px-2.5 -mr-2.5 rounded-2xl hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.06] transition-colors cursor-pointer text-right touch-press"
              title={lang === 'bn' ? 'আবহাওয়া ও অবস্থান পরিবর্তন করুন' : 'Change weather location'}
            >
              <div className="min-w-0">
                <div className="flex items-baseline justify-end gap-1.5">
                  <span className="font-display text-lg sm:text-xl font-light tabular-nums text-slate-950 dark:text-white leading-none">
                    {weather ? `${formatNumber(weather.temperature, lang)}°` : '--°'}
                  </span>
                  {weatherMeta && (
                    <span className="text-[11px] sm:text-xs font-normal text-slate-600 dark:text-slate-300 truncate max-w-[110px] sm:max-w-[150px]">
                      {weatherMeta.label}
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-end gap-1 mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-light">
                  <SolarIcon icon={MapPointIcon} size={12} className="shrink-0 opacity-75 group-hover:text-[var(--accent-color)] transition-colors" />
                  <span className="truncate max-w-[120px] sm:max-w-[160px]">{weatherLocation.name}</span>
                </div>
              </div>

              <div className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center shrink-0">
                <WeatherGlyph
                  kind={weatherMeta?.icon || 'partly-cloudy'}
                  className="w-5 h-5 sm:w-6 sm:h-6 stroke-[1.5]"
                  style={{ color: '#F59E0B' }}
                />
              </div>
            </button>
          </div>

          {/* Below: Toggleable Upcoming Reminders Strip */}
          {showDashboardReminders && (
            <div className="pt-3 border-t border-slate-900/[0.05] dark:border-white/[0.06]">
              {upcomingReminders.length > 0 ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                      <SolarIcon icon={BellIcon} size={14} allowAccentPrimary />
                      <span className={lang === 'bn' ? 'text-[11px] font-medium' : 'micro-mono-label font-normal'}>
                        {lang === 'bn' ? 'আসন্ন রিমাইন্ডার' : 'Upcoming Reminders'}
                      </span>
                    </div>
                    {onOpenReminders && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('single');
                          onOpenReminders();
                        }}
                        className="text-[11px] font-medium text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white inline-flex items-center gap-0.5 cursor-pointer transition-colors"
                      >
                        <span>{lang === 'bn' ? 'সব দেখুন' : 'View all'}</span>
                        <SolarIcon icon={AltArrowRightIcon} size={12} />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {upcomingReminders.map(({ reminder, dueDate, dayDiff }) => {
                      const isOverdue = dayDiff < 0;
                      const isToday = dayDiff === 0;
                      const dueText = !dueDate
                        ? (lang === 'bn' ? 'নির্ধারিত তারিখ নেই' : 'Scheduled')
                        : isOverdue
                          ? (lang === 'bn' ? `${formatNumber(Math.abs(dayDiff), 'bn')} দিন অতিবাহিত` : `${Math.abs(dayDiff)}d overdue`)
                          : isToday
                            ? (lang === 'bn' ? 'আজ বাকি' : 'Due today')
                            : dayDiff === 1
                              ? (lang === 'bn' ? 'আগামীকাল' : 'Tomorrow')
                              : dueDate.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', { month: 'short', day: 'numeric' });

                      return (
                        <button
                          key={reminder.id}
                          type="button"
                          onClick={() => {
                            triggerHaptic('single');
                            onOpenReminders?.();
                          }}
                          className="w-full text-left py-2.5 px-3.5 rounded-2xl bg-slate-900/[0.03] hover:bg-slate-900/[0.06] dark:bg-white/[0.035] dark:hover:bg-white/[0.07] border border-slate-900/[0.05] dark:border-white/[0.06] transition-colors flex items-center justify-between gap-2.5 cursor-pointer touch-press relative overflow-hidden"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-slate-900 dark:text-white truncate">
                              {reminder.customerName || reminder.notes || (lang === 'bn' ? 'রিমাইন্ডার' : 'Reminder')}
                            </p>
                            <div className={`flex items-center gap-1 mt-0.5 text-[11px] font-normal ${
                              isOverdue
                                ? 'text-rose-600 dark:text-rose-400'
                                : isToday
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-slate-500 dark:text-slate-400'
                            }`}>
                              <SolarIcon icon={ClockCircleIcon} size={12} className="shrink-0" />
                              <span className="truncate">{dueText}</span>
                            </div>
                          </div>
                          {typeof reminder.installmentAmount === 'number' && reminder.installmentAmount > 0 && (
                            <span className="font-mono text-xs font-medium tabular-nums text-slate-800 dark:text-slate-200 shrink-0">
                              {currencySymbol}{formatNumber(reminder.installmentAmount, lang)}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
                  <div className="flex items-center gap-2 min-w-0">
                    <SolarIcon icon={BellIcon} size={14} className="opacity-70 shrink-0" />
                    <span className="truncate font-light">
                      {lang === 'bn' ? 'কোনো আসন্ন রিমাইন্ডার নেই' : 'No upcoming reminders scheduled'}
                    </span>
                  </div>
                  {onOpenReminders && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('single');
                        onOpenReminders();
                      }}
                      className="text-[11px] font-medium text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white inline-flex items-center gap-0.5 shrink-0 cursor-pointer transition-colors"
                    >
                      <span>{lang === 'bn' ? 'রিমাইন্ডার' : 'Reminders'}</span>
                      <SolarIcon icon={AltArrowRightIcon} size={12} />
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      </ScrollParallaxStage>

      {/* =========================================================================
          1. TOTAL OUTSTANDING SUMMARY (Open Canvas Background Layout)
          ========================================================================= */}
      <ScrollParallaxStage rangePx={260}>
        <section className="dash-anim-fade relative pt-1 pb-2 space-y-5">
          <div className="relative z-10 space-y-2">
            {/* Full-width Header Row */}
            <div className="flex items-center justify-between gap-3 w-full">
              <span className={`block text-slate-600 dark:text-slate-300 ${subheaderTracking}`}>
                {t.totalOutstanding}
              </span>

              <div className={`flex items-center gap-1.5 ${lang === 'bn' ? 'text-xs font-medium' : 'micro-mono-label font-normal'} text-slate-500 dark:text-slate-400 shrink-0 whitespace-nowrap`}>
                <SolarIcon icon={CalendarIcon} size={14} className="opacity-75 shrink-0" />
                <span className="sm:hidden">{todayFormattedShort}</span>
                <span className="hidden sm:inline">{todayFormattedFull}</span>
              </div>
            </div>

            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pt-0.5">
              <div className="flex-1 min-w-0">
                <div className="hero-balance-display font-light text-slate-950 dark:text-white tracking-[-0.04em] flex items-baseline gap-2.5 flex-wrap">
                  <span className="font-extralight opacity-45 text-[0.68em] leading-none">{currencySymbol}</span>
                  <span>
                    <CountUpSpan value={stats.totalOutstanding} lang={lang} enabled={true} />
                  </span>
                </div>
              </div>

              {/* Action Capsules */}
              <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
                <button
                  onClick={() => {
                    triggerHaptic('single');
                    onOpenQuickEntry();
                  }}
                  className="touch-press flex-1 sm:flex-none px-5 py-3 rounded-full font-medium text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition-all"
                  style={{
                    backgroundColor: 'var(--accent-color)',
                    color: 'var(--accent-contrast)',
                    boxShadow: '0 10px 24px -8px var(--accent-glow), inset 0 1px 0 rgba(255,255,255,0.28)'
                  }}
                  id="dash_quick_entry_btn"
                >
                  <SolarIcon icon={AddCircleIcon} size={16} weight="Linear" className="shrink-0" />
                  <span className="truncate">{lang === 'bn' ? 'হিসাব লিখুন' : 'Quick Entry'}</span>
                </button>

                <button
                  onClick={() => {
                    triggerHaptic('single');
                    onViewDailyTxs();
                  }}
                  className="touch-press flex-1 sm:flex-none px-5 py-3 rounded-full surface-glass-interactive border text-slate-900 dark:text-white font-medium text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                  id="dash_daily_journal_btn"
                >
                  <span className="truncate">{lang === 'bn' ? 'দৈনিক খাতা' : 'Daily Journal'}</span>
                  <SolarIcon icon={ArrowRightIcon} size={15} className="shrink-0 opacity-75" />
                </button>
              </div>
            </div>
          </div>

          {/* Open Hairline Telemetry Bar */}
          <div className="relative z-10 pt-4 border-t border-slate-900/[0.08] dark:border-white/[0.08] grid grid-cols-3 gap-4">
            <div className="space-y-1">
              <div className={`text-slate-500 dark:text-slate-400 truncate ${compactSubheaderTracking}`}>
                {lang === 'bn' ? (
                  <span>দেনাদার</span>
                ) : (
                  <>
                    <span className="sm:hidden">Debtors</span>
                    <span className="hidden sm:inline">Active Debtors</span>
                  </>
                )}
              </div>
              <div className="text-lg sm:text-2xl font-display font-light text-slate-950 dark:text-white tabular-nums leading-none">
                <CountUpSpan value={stats.activeDebtorsCount} lang={lang} enabled={true} />
                <span className="text-[11px] font-sans font-normal text-slate-400 dark:text-slate-500 ml-1">
                  {lang === 'bn' ? 'জন' : 'clients'}
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <div className={`text-slate-500 dark:text-slate-400 truncate ${compactSubheaderTracking}`}>
                {lang === 'bn' ? 'মোট লেনদেন' : 'Entries'}
              </div>
              <div className="text-lg sm:text-2xl font-display font-light text-slate-950 dark:text-white tabular-nums leading-none">
                <CountUpSpan value={transactionsCount} lang={lang} enabled={true} />
                <span className="text-[11px] font-sans font-normal text-slate-400 dark:text-slate-500 ml-1">
                  {lang === 'bn' ? 'টি' : 'logs'}
                </span>
              </div>
            </div>

            <div className="space-y-1">
              {stats.totalOverpaid > 0 ? (
                <>
                  <div className={`text-slate-500 dark:text-slate-400 truncate ${compactSubheaderTracking}`}>
                    {lang === 'bn' ? (
                      <span>অগ্রিম জমা</span>
                    ) : (
                      <>
                        <span className="sm:hidden">Advance</span>
                        <span className="hidden sm:inline">Advance Credit</span>
                      </>
                    )}
                  </div>
                  <div
                    className="text-lg sm:text-2xl font-display font-light tabular-nums leading-none truncate text-ledger-green"
                  >
                    <CountUpSpan value={stats.totalOverpaid} lang={lang} prefix={`${currencySymbol} `} enabled={true} />
                  </div>
                </>
              ) : (
                <>
                  <div className={`text-slate-500 dark:text-slate-400 truncate ${compactSubheaderTracking}`}>
                    {lang === 'bn' ? 'পরিশোধিত' : 'Settled'}
                  </div>
                  <div className="text-lg sm:text-2xl font-display font-light text-slate-950 dark:text-white tabular-nums leading-none">
                    <CountUpSpan value={stats.settledCount} lang={lang} enabled={true} />
                    <span className="text-[11px] font-sans font-normal text-slate-400 dark:text-slate-500 ml-1">
                      {lang === 'bn' ? 'জন' : 'clear'}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        </section>
      </ScrollParallaxStage>

      {/* Modern Animated Pie Chart Based on Tag Segments */}
      {showTagChart && (
        <TagDistributionChart
          transactions={tagTransactions ?? transactions}
          lang={lang}
          onManageTags={onOpenManageTags}
        />
      )}

      {/* =========================================================================
          2. TODAY'S PULSE CAROUSEL (Geometrical Pattern Cards + Smooth Pill Bars)
          ========================================================================= */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className={`text-slate-600 dark:text-slate-300 ${subheaderTracking}`}>
            {lang === 'bn' ? 'আজকের লেনদেন প্রবাহ' : "Today's Pulse"}
          </span>
        </div>

        <div className="horizontal-snap-strip flex md:grid md:grid-cols-3 gap-3.5 snap-x snap-mandatory hide-scrollbar">
          {/* Card 1: Collected Today */}
          <StaggerReveal index={0} staggerMs={45} className="w-[82%] sm:w-[48%] md:w-full snap-start shrink-0">
            <SpotlightCard className="h-full surface-glass rounded-[26px] p-5 flex flex-col justify-between gap-3.5 relative overflow-hidden">
              <svg aria-hidden="true" className="pointer-events-none absolute -right-6 -bottom-6 w-28 h-28 opacity-[0.06] dark:opacity-[0.075]" viewBox="0 0 100 100">
                <circle cx="70" cy="70" r="46" fill="none" stroke="currentColor" strokeWidth="1" />
                <circle cx="70" cy="70" r="28" fill="none" stroke="currentColor" strokeWidth="0.8" />
              </svg>

              <div className="relative z-10 flex items-center justify-between">
                <span className={`text-ledger-green ${subheaderTracking}`}>
                  {t.paymentsToday}
                </span>
                <div className="w-7 h-7 rounded-full bg-ledger-green-subtle flex items-center justify-center text-ledger-green shrink-0">
                  <SolarIcon icon={ArrowLeftDownIcon} size={14} />
                </div>
              </div>

              <div className="relative z-10 space-y-3">
                <div className="flex items-end justify-between gap-3">
                  <div className="text-3xl sm:text-4xl font-display font-light text-ledger-green tabular-nums tracking-tight leading-none flex items-baseline gap-1">
                    {lang === 'bn' && (
                      <span className="font-extralight opacity-45 text-[0.72em] leading-none">{currencySymbol}</span>
                    )}
                    <CountUpSpan value={stats.paymentsToday} lang={lang} prefix={lang === 'bn' ? '' : `${currencySymbol} `} enabled={true} />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <div className="text-xs font-normal text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <span className="font-mono font-medium text-slate-900 dark:text-white">
                      <CountUpSpan value={stats.paymentsCountToday} lang={lang} enabled={true} />
                    </span>
                    <span>{lang === 'bn' ? 'টি জমা রসিদ' : 'receipts logged'}</span>
                  </div>
                  {/* Minimalist Precision Hairline Meter */}
                  <div className="w-16 h-1.5 rounded-full bg-slate-900/[0.07] dark:bg-white/[0.09] overflow-hidden shrink-0">
                    <div
                      className="h-full rounded-full progress-bar-texture transition-all duration-500"
                      style={{
                        width: `${Math.max(paymentSharePct > 0 ? 14 : 0, paymentSharePct)}%`,
                        backgroundColor: 'var(--ledger-green)'
                      }}
                    />
                  </div>
                </div>
              </div>
            </SpotlightCard>
          </StaggerReveal>

          {/* Card 2: Dues Issued Today */}
          <StaggerReveal index={1} staggerMs={45} className="w-[82%] sm:w-[48%] md:w-full snap-start shrink-0">
            <SpotlightCard className="h-full surface-glass rounded-[26px] p-5 flex flex-col justify-between gap-3.5 relative overflow-hidden">
              <svg aria-hidden="true" className="pointer-events-none absolute -right-6 -bottom-6 w-28 h-28 opacity-[0.06] dark:opacity-[0.075]" viewBox="0 0 100 100">
                <path d="M12 88 Q52 24 94 22" fill="none" stroke="currentColor" strokeWidth="1" />
                <path d="M32 96 Q64 46 98 46" fill="none" stroke="currentColor" strokeWidth="0.8" />
                <circle cx="82" cy="76" r="14" fill="currentColor" fillOpacity="0.25" />
              </svg>

              <div className="relative z-10 flex items-center justify-between">
                <span className={`text-ledger-red ${subheaderTracking}`}>
                  {t.duesToday}
                </span>
                <div className="w-7 h-7 rounded-full bg-ledger-red-subtle flex items-center justify-center text-ledger-red shrink-0">
                  <SolarIcon icon={ArrowRightUpIcon} size={14} />
                </div>
              </div>

              <div className="relative z-10 space-y-3">
                <div className="text-3xl sm:text-4xl font-display font-light text-ledger-red tabular-nums tracking-tight leading-none flex items-baseline gap-1">
                  {lang === 'bn' && (
                    <span className="font-extralight opacity-45 text-[0.72em] leading-none">+{currencySymbol}</span>
                  )}
                  <CountUpSpan value={stats.duesToday} lang={lang} prefix={lang === 'bn' ? '' : `+${currencySymbol} `} enabled={true} />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <div className="text-xs font-normal text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <span className="font-mono font-medium text-slate-900 dark:text-white">
                      <CountUpSpan value={stats.duesCountToday} lang={lang} enabled={true} />
                    </span>
                    <span>{lang === 'bn' ? 'টি বাকি চালান' : 'dues issued'}</span>
                  </div>
                  <div className="w-16 h-1.5 rounded-full bg-slate-900/[0.07] dark:bg-white/[0.09] overflow-hidden shrink-0">
                    <div
                      className="h-full rounded-full progress-bar-texture transition-all duration-500"
                      style={{
                        width: `${Math.max(dueSharePct > 0 ? 14 : 0, dueSharePct)}%`,
                        backgroundColor: 'var(--ledger-red)'
                      }}
                    />
                  </div>
                </div>
              </div>
            </SpotlightCard>
          </StaggerReveal>

          {/* Card 3: Collection Efficiency Radial Arc Gauge */}
          <StaggerReveal index={2} staggerMs={45} className="w-[82%] sm:w-[48%] md:w-full snap-start shrink-0">
            <SpotlightCard className="h-full surface-glass rounded-[26px] p-5 flex items-center justify-between gap-4 relative overflow-hidden">
              {/* Subtle left-anchored contour texture — intentionally masked clear of right percentage gauge */}
              <svg
                aria-hidden="true"
                className="pointer-events-none absolute -left-8 -bottom-8 w-40 h-40 opacity-[0.055] dark:opacity-[0.075] text-slate-900 dark:text-white"
                viewBox="0 0 120 120"
                style={{
                  maskImage: 'radial-gradient(circle at 25% 78%, black 10%, transparent 72%)',
                  WebkitMaskImage: 'radial-gradient(circle at 25% 78%, black 10%, transparent 72%)',
                }}
              >
                <circle cx="28" cy="92" r="28" fill="none" stroke="currentColor" strokeWidth="1" />
                <circle cx="28" cy="92" r="46" fill="none" stroke="currentColor" strokeWidth="0.9" />
                <circle cx="28" cy="92" r="64" fill="none" stroke="currentColor" strokeWidth="0.8" />
                <circle cx="28" cy="92" r="82" fill="none" stroke="currentColor" strokeWidth="0.7" />
              </svg>

              <div className="relative z-10 space-y-3 min-w-0">
                <div>
                  <span className={`text-slate-600 dark:text-slate-300 block ${subheaderTracking}`}>
                    {lang === 'bn' ? 'আদায়ের হার' : t.efficiency}
                  </span>
                  <span className="text-sm font-medium text-slate-950 dark:text-white block mt-1">
                    {efficiencyStatusLabel}
                  </span>
                </div>

                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-normal space-y-0.5">
                  {stats.duesToday === 0 && stats.paymentsToday === 0 ? (
                    <span>{lang === 'bn' ? 'আজ কোনো লেনদেন নেই' : 'No volume recorded today'}</span>
                  ) : (
                    <span>
                      {lang === 'bn' ? 'মোট প্রবাহ' : 'Volume'}:{' '}
                      <strong className="font-mono font-medium text-slate-900 dark:text-white">
                        <CountUpSpan value={totalTodayVolume} lang={lang} prefix={currencySymbol} enabled={true} />
                      </strong>
                    </span>
                  )}
                </div>
              </div>

              <CircularGauge
                percent={paymentRatio}
                size={68}
                strokeWidth={4.5}
                className="relative z-10"
                label={
                  <span className="text-sm font-display font-normal text-slate-950 dark:text-white tabular-nums">
                    <CountUpSpan value={paymentRatio} lang={lang} suffix="%" enabled={true} />
                  </span>
                }
              />
            </SpotlightCard>
          </StaggerReveal>
        </div>
      </div>

      {/* =========================================================================
          3. PRIORITY RECEIVABLES CARDS (Clean Horizontal Capsule Cards)
          ========================================================================= */}
      {stats.topDebtors.length > 0 && (
        <section className="space-y-3">
          <span className={`text-slate-600 dark:text-slate-300 block ${subheaderTracking}`}>
            {lang === 'bn' ? 'শীর্ষ বকেয়া অ্যাকাউন্ট' : 'Priority Receivables'}
          </span>

          <div className="horizontal-snap-strip flex md:grid md:grid-cols-3 gap-3.5 snap-x snap-mandatory hide-scrollbar">
            {stats.topDebtors.slice(0, 3).map((debtor, idx) => {
              const initial = debtor.name.trim().charAt(0).toUpperCase() || 'C';
              return (
                <StaggerReveal key={debtor.id} index={idx} staggerMs={45} className="w-[80%] sm:w-[46%] md:w-full shrink-0 snap-start">
                  <SpotlightCard
                    onClick={() => onSelectCustomer(debtor.id)}
                    className="h-full surface-glass-interactive rounded-[26px] px-4 py-3.5 flex items-center justify-between gap-3.5 relative overflow-hidden cursor-pointer touch-press"
                  >
                    <div aria-hidden="true" className="geo-card-pattern geo-pattern-orbits opacity-30" />

                    <div className="relative z-10 flex items-center gap-3.5 min-w-0 flex-1">
                      {debtor.photoUrl ? (
                        <div className="p-[2px] rounded-full border border-slate-900/[0.12] dark:border-white/[0.16] bg-white/80 dark:bg-white/[0.06] shrink-0 shadow-2xs">
                          <img
                            src={debtor.photoUrl}
                            alt={debtor.name}
                            loading="lazy"
                            decoding="async"
                            className="w-11 h-11 rounded-full object-cover block"
                            draggable={false}
                          />
                        </div>
                      ) : (
                        <div className="p-[2px] rounded-full border border-slate-900/[0.1] dark:border-white/[0.14] bg-white/75 dark:bg-white/[0.05] shrink-0">
                          <div className="w-10 h-10 rounded-full bg-ledger-red-subtle flex items-center justify-center font-display font-medium text-sm text-ledger-red">
                            {initial}
                          </div>
                        </div>
                      )}

                      <div className="min-w-0 flex-1 text-left space-y-1">
                        <span className="text-[14px] sm:text-[15px] font-medium text-slate-950 dark:text-white truncate block leading-snug">
                          {debtor.name}
                        </span>
                        <div className="text-base sm:text-[17px] font-mono font-medium text-ledger-red tabular-nums tracking-tight leading-none truncate flex items-baseline gap-1">
                          {lang === 'bn' && (
                            <span className="font-light opacity-55 text-[0.82em] leading-none">{currencySymbol}</span>
                          )}
                          <CountUpSpan value={debtor.outstandingDue} lang={lang} prefix={lang === 'bn' ? '' : `${currencySymbol} `} enabled={true} />
                        </div>
                      </div>
                    </div>

                    {debtor.phone && (
                      <a
                        href={getWhatsAppDueLink(debtor)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => {
                          e.stopPropagation();
                          triggerHaptic('single');
                          openExternalLink(getWhatsAppDueLink(debtor), e);
                        }}
                        className="relative z-10 touch-press w-10 h-10 rounded-full surface-subcard border border-slate-900/[0.07] dark:border-white/[0.09] flex items-center justify-center text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/12 transition-colors shrink-0"
                        title={lang === 'bn' ? 'হোয়াটসঅ্যাপে তাগাদা পাঠান' : 'Send WhatsApp Reminder'}
                        aria-label={lang === 'bn' ? 'হোয়াটসঅ্যাপ' : 'WhatsApp'}
                      >
                        <SolarIcon icon={ChatRoundDotsIcon} size={17} />
                      </a>
                    )}
                  </SpotlightCard>
                </StaggerReveal>
              );
            })}
          </div>
        </section>
      )}

      {/* =========================================================================
          4. TODAY'S QUICK BOOK JOURNAL
          ========================================================================= */}
      <section className="space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-lg sm:text-xl font-display font-normal text-slate-950 dark:text-white tracking-tight">
              {t.quickBook}
            </h2>
            <span className="text-[11px] font-mono font-normal text-slate-400 dark:text-slate-500">
              {formatNumber(filteredTxs.length, lang)} {lang === 'bn' ? 'টি' : 'entries'}
            </span>
          </div>

          <div
            ref={filterTrackRef}
            className="surface-glass inline-flex items-center p-1 rounded-full self-start sm:self-auto select-none relative"
          >
            {pillRect.ready && (
              <motion.div
                aria-hidden="true"
                initial={{ opacity: 0, x: pillRect.x, width: pillRect.w }}
                animate={{ opacity: 1, x: pillRect.x, width: pillRect.w }}
                transition={{
                  opacity: { duration: 0.22, ease: 'easeOut' },
                  x: hasUserToggledFilter
                    ? { type: 'spring', stiffness: 520, damping: 38 }
                    : { duration: 0 },
                  width: hasUserToggledFilter
                    ? { type: 'spring', stiffness: 520, damping: 38 }
                    : { duration: 0 },
                }}
                className={`pointer-events-none absolute top-1 bottom-1 left-0 bg-white/95 dark:bg-white/[0.14] rounded-full shadow-xs border-2 transition-colors duration-200 z-0 ${
                  journalFilter === 'payment'
                    ? 'border-emerald-500/75'
                    : journalFilter === 'due'
                    ? 'border-rose-500/75'
                    : 'border-slate-950/35 dark:border-white/40'
                }`}
              />
            )}

            <button
              type="button"
              data-qfilter="all"
              onClick={() => {
                triggerHaptic('tick');
                setHasUserToggledFilter(true);
                setJournalFilter('all');
              }}
              className={`relative z-10 px-4 py-1.5 text-xs font-medium rounded-full transition-colors cursor-pointer flex items-center gap-1.5 ${
                journalFilter === 'all'
                  ? 'text-slate-950 dark:text-white'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <span>{lang === 'bn' ? 'সব' : 'All'}</span>
              <span className="text-[10px] font-mono opacity-60">{formatNumber(stats.todayTxs.length, lang)}</span>
            </button>

            <button
              type="button"
              data-qfilter="payment"
              onClick={() => {
                triggerHaptic('tick');
                setHasUserToggledFilter(true);
                setJournalFilter('payment');
              }}
              className={`relative z-10 px-4 py-1.5 text-xs font-medium rounded-full transition-colors cursor-pointer flex items-center gap-1.5 ${
                journalFilter === 'payment'
                  ? 'text-ledger-green'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <span>{lang === 'bn' ? 'আদায়' : 'Got'}</span>
              <span className="text-[10px] font-mono opacity-60">{formatNumber(stats.paymentsCountToday, lang)}</span>
            </button>

            <button
              type="button"
              data-qfilter="due"
              onClick={() => {
                triggerHaptic('tick');
                setHasUserToggledFilter(true);
                setJournalFilter('due');
              }}
              className={`relative z-10 px-4 py-1.5 text-xs font-medium rounded-full transition-colors cursor-pointer flex items-center gap-1.5 ${
                journalFilter === 'due'
                  ? 'text-ledger-red'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <span>{lang === 'bn' ? 'বাকি' : 'Given'}</span>
              <span className="text-[10px] font-mono opacity-60">{formatNumber(stats.duesCountToday, lang)}</span>
            </button>
          </div>
        </div>

        <div className="surface-glass rounded-[26px] overflow-hidden relative">
          {filteredTxs.length > 0 && (
            <div aria-hidden="true" className="geo-card-pattern geo-pattern-dots opacity-45" />
          )}
          {filteredTxs.length === 0 ? (
            <div className="relative z-10 p-10 sm:p-12 text-center text-slate-500 dark:text-slate-400 flex flex-col items-center gap-3">
              <SolarIcon icon={ClipboardListIcon} size={28} className="opacity-45" />
              <div>
                <p className="font-medium text-sm text-slate-950 dark:text-white">{t.noActivity}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-light">{t.recentPayments}</p>
              </div>
              <button
                type="button"
                onClick={onViewDailyTxs}
                className="touch-press mt-1 px-4 py-2 text-xs font-medium text-slate-900 dark:text-white surface-subcard rounded-full transition-colors cursor-pointer border"
              >
                {lang === 'bn' ? 'পুরানো খাতা দেখুন' : 'Browse past daily records'}
              </button>
            </div>
          ) : (
            <div className="relative z-10 divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
              {filteredTxs.slice(0, 6).map((tx, idx) => (
                <StaggerReveal key={tx.id} index={idx} staggerMs={45}>
                  <div
                    onClick={() => onSelectCustomer(tx.customerId)}
                    className="px-4 py-3.5 sm:px-5 sm:py-4 flex items-center justify-between hover:bg-slate-900/[0.025] dark:hover:bg-white/[0.03] transition-colors cursor-pointer group"
                  >
                    <div className="flex items-center gap-3.5 min-w-0 pr-3">
                      <div
                        className={`w-9 h-9 rounded-full shrink-0 flex items-center justify-center ${
                          tx.type === 'due'
                            ? 'bg-ledger-red-subtle text-ledger-red'
                            : 'bg-ledger-green-subtle text-ledger-green'
                        }`}
                      >
                        {tx.type === 'due' ? (
                          <SolarIcon icon={ArrowRightUpIcon} size={16} />
                        ) : (
                          <SolarIcon icon={ArrowLeftDownIcon} size={16} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-950 dark:text-white truncate group-hover:opacity-80 transition-opacity">
                          {tx.customerName}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5 font-light">
                          {tx.description || (tx.type === 'due' ? t.dueTrigger : t.paymentTrigger)}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div
                        className={`text-base font-medium tabular-nums font-mono ${
                          tx.type === 'due' ? 'text-ledger-red' : 'text-ledger-green'
                        }`}
                      >
                        {tx.type === 'due' ? '+' : '-'} {currencySymbol}{formatNumber(tx.amount, lang)}
                      </div>
                      <div className="text-[11px] text-slate-400 dark:text-slate-500 font-mono mt-0.5 tabular-nums flex items-center justify-end gap-1.5">
                        {tx.isEdited && (
                          <span className="font-sans font-normal">
                            {lang === 'bn' ? 'সম্পাদিত ·' : 'Edited ·'}
                          </span>
                        )}
                        <span>
                          {(lang === 'bn' ? DASH_TIME_FORMATTER_BN : DASH_TIME_FORMATTER_EN).format(parseFirestoreDate(tx.date))}
                        </span>
                      </div>
                    </div>
                  </div>
                </StaggerReveal>
              ))}

              {filteredTxs.length > 0 && (
                <div className="p-3 bg-slate-900/[0.015] dark:bg-white/[0.02] flex justify-center">
                  <button
                    onClick={onViewDailyTxs}
                    className="touch-press py-1 px-3 text-xs font-medium text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>{lang === 'bn' ? 'আজকের সব লেনদেন দেখুন' : 'View All Daily Transactions'}</span>
                    <SolarIcon icon={AltArrowRightIcon} size={14} />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* =========================================================================
          5. INTEGRATED MONTHLY ANALYTICS & INSIGHTS
          ========================================================================= */}
      {deferredAnalyticsReady ? (
        <div className="pt-2">
          <AnalyticsManager
            customers={customers}
            monthlySummaries={monthlySummaries}
            sixMonthChartData={sixMonthChartData}
            lang={lang}
            animateOnDesktop={true}
            onSelectCustomer={onSelectCustomer}
          />
        </div>
      ) : (
        <div aria-hidden="true" className="pt-2 min-h-[680px]" />
      )}
      {/* Weather & Location Selector Popup (kept prepared on Dashboard for instant open) */}
      <WeatherLocationModal
        isOpen={isWeatherModalOpen}
        onClose={() => setIsWeatherModalOpen(false)}
        weather={weather}
        currentLocation={weatherLocation}
        isLoadingWeather={isLoadingWeather}
        onSelectLocation={loadWeatherFor}
        lang={lang}
      />
    </div>
  );
});

export default Dashboard;
