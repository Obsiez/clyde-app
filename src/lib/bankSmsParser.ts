import { UserTagConfig } from '../types';
import { EXPENSE_TAGS, getTagMeta } from './tagSystem';

export interface ParsedBankSms {
  amount: number;
  merchant: string;
  rawMerchant: string;
  type: 'due' | 'payment';
  date: Date;
  matchedTagId?: string;
  matchedIconName?: string;
  cardHint?: string;
}

const MONTH_MAP: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  sept: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

/**
 * Cleans bank merchant noise while preserving recognizable brand names:
 * - "GOOGLE *YouTubePremium" -> "YouTubePremium"
 * - "Spotify P49B79A80D" -> "Spotify"
 * - "UBER *TRIP HELP.UBER" -> "UBER"
 */
export function cleanMerchantName(raw: string): string {
  let name = (raw || '').trim();
  // Remove leading processor prefixes like "GOOGLE *", "PAYPAL *", "SQ *", "TST* "
  name = name.replace(/^(?:GOOGLE|PAYPAL|SQ|STRIPE|TST|APPLE|FB|SP)\s*\*\s*/i, '');
  // Remove trailing reference codes (mixed alphanumeric >= 6 chars containing digits, e.g. P49B79A80D)
  name = name.replace(/\s+[A-Z0-9#_-]*\d[A-Z0-9#_-]{4,}$/i, '');
  // Remove trailing "CARD NO..." / "BAL..." / location/hash artifacts
  name = name.replace(/\s+(?:CARD\s*NO|BAL(?:ANCE)?|REF|TXN|AUTH).*$/i, '');
  name = name.replace(/\s+#\d+$/g, '');
  name = name.replace(/\s{2,}/g, ' ').trim();
  // Strip trailing punctuation
  name = name.replace(/[.,;:*\-_/]+$/, '').trim();
  return name || raw.trim() || 'Card Expense';
}

/**
 * Parses timestamps such as:
 * - "23:18 20-Dec-26"
 * - "08:16 26-Nov-2026"
 * - "20/12/2026 23:18"
 */
export function parseBankSmsDate(body: string, fallbackTimestamp?: number): Date {
  // Format 1: HH:MM DD-Mon-YY(YY)
  const f1 = body.match(/\b(\d{1,2}):(\d{2})(?::(\d{2}))?\s+(\d{1,2})[-/\s]([A-Za-z]{3,9})[-/\s](\d{2,4})\b/);
  if (f1) {
    const hour = parseInt(f1[1], 10);
    const min = parseInt(f1[2], 10);
    const sec = f1[3] ? parseInt(f1[3], 10) : 0;
    const day = parseInt(f1[4], 10);
    const mon = MONTH_MAP[f1[5].toLowerCase().slice(0, 3)];
    let year = parseInt(f1[6], 10);
    if (year < 100) year += 2000;
    if (mon !== undefined && day >= 1 && day <= 31 && hour >= 0 && hour <= 23) {
      return new Date(year, mon, day, hour, min, sec);
    }
  }

  // Format 2: DD-Mon-YY(YY) HH:MM
  const f2 = body.match(/\b(\d{1,2})[-/\s]([A-Za-z]{3,9})[-/\s](\d{2,4})\s+(\d{1,2}):(\d{2})\b/);
  if (f2) {
    const day = parseInt(f2[1], 10);
    const mon = MONTH_MAP[f2[2].toLowerCase().slice(0, 3)];
    let year = parseInt(f2[3], 10);
    if (year < 100) year += 2000;
    const hour = parseInt(f2[4], 10);
    const min = parseInt(f2[5], 10);
    if (mon !== undefined && day >= 1 && day <= 31) {
      return new Date(year, mon, day, hour, min, 0);
    }
  }

  // Format 3: DD-Mon-YY(YY) (no time)
  const f3 = body.match(/\b(\d{1,2})[-/]([A-Za-z]{3,9})[-/](\d{2,4})\b/);
  if (f3) {
    const day = parseInt(f3[1], 10);
    const mon = MONTH_MAP[f3[2].toLowerCase().slice(0, 3)];
    let year = parseInt(f3[3], 10);
    if (year < 100) year += 2000;
    if (mon !== undefined && day >= 1 && day <= 31) {
      return new Date(year, mon, day, 12, 0, 0);
    }
  }

  return fallbackTimestamp ? new Date(fallbackTimestamp) : new Date();
}

const KEYWORD_ICON_RULES: Array<{ test: RegExp; icon: string }> = [
  { test: /spotify|apple\s*music|gaana|soundcloud|tidal|music/i, icon: 'MusicNote2Icon' },
  { test: /youtube|netflix|disney|hbo|prime\s*video|chorki|hoichoi|cinema|movie/i, icon: 'ClapperboardPlayIcon' },
  { test: /tasty\s*treat|kfc|mcdonald|burger|pizza|coffee|cafe|starbucks|foodpanda|restaurant|bakers|sweets|biryani|tea/i, icon: 'CupHotIcon' },
  { test: /uber|pathao|obhai|fuel|petrol|octane|cng|metro|bus|ride|parking/i, icon: 'CarIcon' },
  { test: /flight|airline|biman|us-bangla|novoair|hotel|booking|agoda|airbnb/i, icon: 'PlaneIcon' },
  { test: /shwapno|agora|meena|unimart|daraz|amazon|chaldal|grocery|mart|super/i, icon: 'Bag4Icon' },
  { test: /pharmacy|med|hospital|clinic|lazz|doctor|health/i, icon: 'HealthIcon' },
  { test: /grameen|gp|robi|banglalink|airtel|teletalk|internet|wifi|broadband|bill|desco|wasa|dpdc/i, icon: 'BoltIcon' },
  { test: /google|chatgpt|openai|claude|icloud|adobe|microsoft|github|figma|canva|notion|subscription/i, icon: 'CloudStorageIcon' },
];

/**
 * Matches a cleaned merchant name against user-defined tags FIRST (case-insensitive),
 * then falls back to built-in keyword icon mapping, and finally default due tag.
 */
export function matchMerchantTagAndIcon(
  merchant: string,
  tagConfig?: UserTagConfig | null
): { tagId?: string; iconName?: string } {
  const normMerchant = merchant.toLowerCase().trim();
  if (!normMerchant) return {};

  // Priority 1: User-managed / custom tags (exact or substring match, case-insensitive)
  const customDueTags = (tagConfig?.customTags || []).filter((t) => t.enabled !== false && (t.type === 'due' || t.shared));
  for (const tag of customDueTags) {
    const tagName = (tag.name || '').toLowerCase().trim();
    if (tagName && (normMerchant === tagName || normMerchant.includes(tagName) || tagName.includes(normMerchant))) {
      return { tagId: tag.id, iconName: tag.iconName || undefined };
    }
  }

  // Priority 1b: Built-in tags
  for (const base of EXPENSE_TAGS) {
    const meta = getTagMeta(base.id, 'due');
    const labelEn = (meta?.en || base.en || '').toLowerCase().trim();
    if (labelEn && (normMerchant === labelEn || normMerchant.includes(labelEn))) {
      return { tagId: base.id };
    }
  }

  // Priority 2: Built-in keyword -> Solar icon mapping
  for (const rule of KEYWORD_ICON_RULES) {
    if (rule.test.test(normMerchant)) {
      return { iconName: rule.icon };
    }
  }

  // Priority 3: Default due settings
  return {};
}

export function smsMatchesSender(sender: string, body: string, linkedSender: string): boolean {
  const target = (linkedSender || '').trim().toLowerCase();
  if (!target) return false;
  const s = (sender || '').trim().toLowerCase();
  const b = (body || '').trim().toLowerCase();
  if (s === target || s.includes(target) || target.includes(s)) return true;
  // Also match trailing bank name line (e.g. "CITY BANK" at bottom of SMS)
  const compactTarget = target.replace(/\s+/g, '');
  const compactSender = s.replace(/\s+/g, '');
  if (compactTarget && compactSender && (compactSender.includes(compactTarget) || compactTarget.includes(compactSender))) {
    return true;
  }
  return b.includes(target);
}

/**
 * Extracts amount, cleaned merchant name, transaction type, date/time, and best tag/icon from bank SMS.
 */
export function parseBankSms(
  body: string,
  tagConfig?: UserTagConfig | null,
  fallbackTimestamp?: number
): ParsedBankSms | null {
  if (!body || !body.trim()) return null;

  // Exclude balance-only lines so "Bal BDT 2,643.60" is never mistaken for the transaction amount
  const txLineMatch = body.match(
    /(?:BDT|TK|৳|USD|\$)\s*([\d,]+(?:\.\d{1,2})?)\s+(?:has\s+been\s+)?(purchased|spent|charged|debited|paid|pos|withdrawn|credited|received|refunded)/i
  );

  let amount = 0;
  let isPayment = false;
  if (txLineMatch) {
    amount = parseFloat(txLineMatch[1].replace(/,/g, ''));
    isPayment = /credited|received|refunded/i.test(txLineMatch[2]);
  } else {
    // Secondary fallback: first currency amount NOT preceded by "Bal"
    const lines = body.split(/\r?\n/);
    for (const line of lines) {
      if (/\bbal(?:ance)?\b/i.test(line)) continue;
      const m = line.match(/(?:BDT|TK|৳|USD|\$)\s*([\d,]+(?:\.\d{1,2})?)/i);
      if (m) {
        amount = parseFloat(m[1].replace(/,/g, ''));
        isPayment = /credit|received|refund|payment\s+received|thank\s+you.*payment/i.test(body);
        break;
      }
    }
  }

  if (!amount || Number.isNaN(amount) || amount <= 0) return null;

  // Extract merchant after "purchased at" / "spent at" / "paid at" / "at"
  let rawMerchant = '';
  const merchMatch = body.match(
    /(?:purchased|spent|charged|paid|used)\s+(?:at|on)\s+([^\r\n]+?)(?:\s+on\s+\d|\s+via\s+|\s+CARD\s*NO|\s+Bal\b|$)/i
  );
  if (merchMatch) {
    rawMerchant = merchMatch[1].trim();
  } else {
    const genericAt = body.match(/\bat\s+([^\r\n]+)/i);
    if (genericAt) rawMerchant = genericAt[1].trim();
  }

  const merchant = cleanMerchantName(rawMerchant);
  const date = parseBankSmsDate(body, fallbackTimestamp);
  const cardMatch = body.match(/CARD\s*NO[:\s]*([0-9*xX-]+)/i);
  const { tagId, iconName } = matchMerchantTagAndIcon(merchant, tagConfig);

  return {
    amount,
    merchant,
    rawMerchant: rawMerchant || merchant,
    type: isPayment ? 'payment' : 'due',
    date,
    matchedTagId: tagId,
    matchedIconName: iconName,
    cardHint: cardMatch ? cardMatch[1] : undefined,
  };
}
