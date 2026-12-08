import React from 'react';
import { Language  } from '../lib/translations';
import { triggerHaptic  } from '../lib/haptics';
import { NativeDatePicker  } from './NativePickers';

export function formatLocalYyyyMmDd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getTodayDateStr(): string {
  return formatLocalYyyyMmDd(new Date());
}

export function getYesterdayDateStr(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return formatLocalYyyyMmDd(d);
}

export function clampToTodayDateStr(dateStr: string): string {
  const todayStr = getTodayDateStr();
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return todayStr;
  return dateStr > todayStr ? todayStr : dateStr;
}

export function buildTransactionDateFromStr(dateStr: string, preserveTimeFrom?: Date): Date {
  const safeStr = clampToTodayDateStr(dateStr);
  const [y, m, d] = safeStr.split('-').map(Number);
  const ref = preserveTimeFrom && !isNaN(preserveTimeFrom.getTime()) ? preserveTimeFrom : new Date();
  return new Date(y, m - 1, d, ref.getHours(), ref.getMinutes(), ref.getSeconds(), ref.getMilliseconds());
}

function formatShortPastDate(dateStr: string, lang: Language): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return dateStr;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  try {
    return dt.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', {
      month: 'short',
      day: 'numeric',
      year: dt.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
    });
  } catch {
    return dateStr;
  }
}

interface TransactionDatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (dateStr: string) => void;
  lang: Language;
  label?: string;
  compactLabelClassName?: string;
}

export default function TransactionDatePicker({
  value,
  onChange,
  lang,
  label,
  compactLabelClassName,
}: TransactionDatePickerProps) {
  const todayStr = getTodayDateStr();
  const yesterdayStr = getYesterdayDateStr();
  const activeValue = clampToTodayDateStr(value || todayStr);

  const isToday = activeValue === todayStr;
  const isYesterday = activeValue === yesterdayStr;
  const isCustomPast = !isToday && !isYesterday;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span
          className={
            compactLabelClassName ||
            (lang === 'bn'
              ? 'text-[11px] font-medium tracking-normal text-slate-500 dark:text-slate-400 block'
              : 'micro-mono-label font-medium block')
          }
        >
          {label || (lang === 'bn' ? 'লেনদেনের তারিখ' : 'Transaction Date')}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            triggerHaptic('tick');
            onChange(todayStr);
          }}
          className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer touch-press ${
            isToday
              ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950 shadow-2xs'
              : 'bg-slate-900/[0.04] hover:bg-slate-900/[0.08] dark:bg-white/[0.06] dark:hover:bg-white/[0.11] text-slate-700 dark:text-slate-200 border border-slate-900/[0.07] dark:border-white/[0.08]'
          }`}
        >
          {lang === 'bn' ? 'আজ' : 'Today'}
        </button>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('tick');
            onChange(yesterdayStr);
          }}
          className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer touch-press ${
            isYesterday
              ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950 shadow-2xs'
              : 'bg-slate-900/[0.04] hover:bg-slate-900/[0.08] dark:bg-white/[0.06] dark:hover:bg-white/[0.11] text-slate-700 dark:text-slate-200 border border-slate-900/[0.07] dark:border-white/[0.08]'
          }`}
        >
          {lang === 'bn' ? 'গতকাল' : 'Yesterday'}
        </button>

        <NativeDatePicker
          value={activeValue}
          maxDate={todayStr}
          lang={lang}
          title={lang === 'bn' ? 'পূর্বের তারিখ নির্বাচন করুন' : 'Pick previous date'}
          onChange={(nextVal) => {
            if (!nextVal) return;
            onChange(clampToTodayDateStr(nextVal));
          }}
          triggerLabel={
            isCustomPast
              ? formatShortPastDate(activeValue, lang)
              : lang === 'bn'
              ? 'পূর্বের তারিখ'
              : 'Pick Date'
          }
          triggerClassName={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer touch-press inline-flex items-center gap-1.5 ${
            isCustomPast
              ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950 shadow-2xs font-mono'
              : 'bg-slate-900/[0.04] hover:bg-slate-900/[0.08] dark:bg-white/[0.06] dark:hover:bg-white/[0.11] text-slate-700 dark:text-slate-200 border border-slate-900/[0.07] dark:border-white/[0.08]'
          }`}
        />
      </div>
    </div>
  );
}
