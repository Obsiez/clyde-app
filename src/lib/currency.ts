import { useEffect, useState  } from 'react';

export type CurrencyCode = 'BDT' | 'USD' | 'EUR' | 'GBP' | 'INR' | 'JPY' | 'CAD' | 'AUD';

export interface CurrencyOption {
  code: CurrencyCode;
  symbol: string;
  nameEn: string;
  nameBn: string;
}

export const CURRENCY_STORAGE_KEY = 'clyde_currency';

export const CURRENCY_OPTIONS: CurrencyOption[] = [
  { code: 'BDT', symbol: '৳', nameEn: 'Bangladeshi Taka', nameBn: 'বাংলাদেশি টাকা' },
  { code: 'USD', symbol: '$', nameEn: 'US Dollar', nameBn: 'মার্কিন ডলার' },
  { code: 'EUR', symbol: '€', nameEn: 'Euro', nameBn: 'ইউরো' },
  { code: 'GBP', symbol: '£', nameEn: 'British Pound', nameBn: 'ব্রিটিশ পাউন্ড' },
  { code: 'INR', symbol: '₹', nameEn: 'Indian Rupee', nameBn: 'ভারতীয় রুপি' },
  { code: 'JPY', symbol: '¥', nameEn: 'Japanese Yen', nameBn: 'জাপানি ইয়েন' },
  { code: 'CAD', symbol: 'C$', nameEn: 'Canadian Dollar', nameBn: 'কানাডিয়ান ডলার' },
  { code: 'AUD', symbol: 'A$', nameEn: 'Australian Dollar', nameBn: 'অস্ট্রেলিয়ান ডলার' },
];

export type NumberFormatLocale = 'en-IN' | 'en-US' | 'en-GB' | 'de-DE';

export interface NumberFormatOption {
  id: NumberFormatLocale;
  label: string;
  labelBn: string;
  sample: string;
}

export const NUMBER_FORMAT_STORAGE_KEY = 'clyde_number_format';

export const NUMBER_FORMAT_OPTIONS: NumberFormatOption[] = [
  { id: 'en-IN', label: 'SA', labelBn: 'দক্ষিণ এশিয়া (SA)', sample: '1,25,000' },
  { id: 'en-US', label: 'US / Intl', labelBn: 'আন্তর্জাতিক (US)', sample: '125,000' },
  { id: 'en-GB', label: 'UK / ISO', labelBn: 'ব্রিটিশ (UK)', sample: '125,000.00' },
  { id: 'de-DE', label: 'Europe', labelBn: 'ইউরোপ (EU)', sample: '125.000' },
];

export function getSavedNumberFormat(): NumberFormatLocale {
  try {
    if (typeof localStorage === 'undefined') return 'en-IN';
    const stored = localStorage.getItem(NUMBER_FORMAT_STORAGE_KEY);
    if (stored === 'en-IN' || stored === 'en-US' || stored === 'en-GB' || stored === 'de-DE') {
      return stored;
    }
  } catch {}
  return 'en-IN';
}

export function setSavedNumberFormat(locale: NumberFormatLocale): void {
  const safe: NumberFormatLocale =
    locale === 'en-IN' || locale === 'en-US' || locale === 'en-GB' || locale === 'de-DE'
      ? locale
      : 'en-IN';
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(NUMBER_FORMAT_STORAGE_KEY, safe);
    }
  } catch {}
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('number-format-changed', { detail: { locale: safe } }));
  }
}

export function useNumberFormat(): NumberFormatLocale {
  const [locale, setLocale] = useState<NumberFormatLocale>(() => getSavedNumberFormat());

  useEffect(() => {
    const handleCustom = (e: Event) => {
      const next = (e as CustomEvent)?.detail?.locale;
      if (next === 'en-IN' || next === 'en-US' || next === 'en-GB' || next === 'de-DE') {
        setLocale(next);
      } else {
        setLocale(getSavedNumberFormat());
      }
    };
    const handleStorage = (e: StorageEvent) => {
      if (!e.key || e.key === NUMBER_FORMAT_STORAGE_KEY) {
        setLocale(getSavedNumberFormat());
      }
    };
    window.addEventListener('number-format-changed', handleCustom);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('number-format-changed', handleCustom);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  return locale;
}

export function isValidCurrencyCode(val: any): val is CurrencyCode {
  return CURRENCY_OPTIONS.some((c) => c.code === val);
}

export function getSavedCurrencyCode(): CurrencyCode {
  try {
    if (typeof localStorage === 'undefined') return 'BDT';
    const stored = localStorage.getItem(CURRENCY_STORAGE_KEY);
    if (isValidCurrencyCode(stored)) return stored;
  } catch {
    // ignore storage errors
  }
  return 'BDT';
}

export function getCurrencyOption(code?: CurrencyCode): CurrencyOption {
  const target = code ?? getSavedCurrencyCode();
  return CURRENCY_OPTIONS.find((c) => c.code === target) || CURRENCY_OPTIONS[0];
}

export function getCurrencySymbol(code?: CurrencyCode): string {
  return getCurrencyOption(code).symbol;
}

export function setSavedCurrencyCode(code: CurrencyCode): void {
  const safeCode: CurrencyCode = isValidCurrencyCode(code) ? code : 'BDT';
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CURRENCY_STORAGE_KEY, safeCode);
    }
  } catch {
    // ignore storage errors
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('currency-changed', { detail: { code: safeCode } }));
  }
}

export function useCurrency() {
  const [code, setCode] = useState<CurrencyCode>(() => getSavedCurrencyCode());

  useEffect(() => {
    const handleCustom = (e: Event) => {
      const next = (e as CustomEvent)?.detail?.code;
      if (isValidCurrencyCode(next)) {
        setCode(next);
      } else {
        setCode(getSavedCurrencyCode());
      }
    };
    const handleStorage = (e: StorageEvent) => {
      if (!e.key || e.key === CURRENCY_STORAGE_KEY) {
        setCode(getSavedCurrencyCode());
      }
    };
    window.addEventListener('currency-changed', handleCustom);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('currency-changed', handleCustom);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const option = getCurrencyOption(code);
  return {
    code: option.code,
    symbol: option.symbol,
    option,
  };
}
