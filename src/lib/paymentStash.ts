import { doc, getDoc, setDoc  } from 'firebase/firestore';
import { db, auth  } from '../firebase';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  BankAccountEntry,
  MfsAccountEntry,
  MfsPresetProviderId,
  PaymentStashProfile,
} from '../types';
import { cleanBangladeshiPhone  } from './phoneUtils';
import { Language  } from './translations';

export interface MfsPresetMeta {
  id: Exclude<MfsPresetProviderId, 'other'>;
  name: string;
  nameBn: string;
  logoFile: string;
  accent: string;
  requiredDigits: 11 | 12;
}

export const MFS_PRESETS: MfsPresetMeta[] = [
  {
    id: 'bkash',
    name: 'bKash',
    nameBn: 'বিকাশ',
    logoFile: 'BKash.svg',
    accent: '#E2136E',
    requiredDigits: 11,
  },
  {
    id: 'nagad',
    name: 'Nagad',
    nameBn: 'নগদ',
    logoFile: 'Nagad.svg',
    accent: '#F16522',
    requiredDigits: 11,
  },
  {
    id: 'rocket',
    name: 'Rocket',
    nameBn: 'রকেট',
    logoFile: 'Rocket.svg',
    accent: '#8B3392',
    requiredDigits: 12,
  },
  {
    id: 'upay',
    name: 'Upay',
    nameBn: 'উপায়',
    logoFile: 'Upay.svg',
    accent: '#0D56A3',
    requiredDigits: 11,
  },
  {
    id: 'mcash',
    name: 'mCash',
    nameBn: 'এমক্যাশ',
    logoFile: 'mCash.svg',
    accent: '#276A4A',
    requiredDigits: 11,
  },
  {
    id: 'gpay',
    name: 'gpay',
    nameBn: 'জিপে',
    logoFile: 'gpay.png',
    accent: '#1A73E8',
    requiredDigits: 11,
  },
];

export function getMfsPresetMeta(provider: MfsPresetProviderId): MfsPresetMeta | null {
  if (provider === 'other') return null;
  return MFS_PRESETS.find((p) => p.id === provider) || null;
}

export function getMfsLogoUrl(provider: MfsPresetProviderId): string | null {
  const preset = getMfsPresetMeta(provider);
  if (!preset) return null;
  return encodeURI(`${import.meta.env.BASE_URL}mfs logo/${preset.logoFile}`);
}

export interface BankDatabaseItem {
  id: string;
  name: string;
  shortName: string;
  logoFile: string;
  aliases: string[];
}

export const BANGLADESH_BANKS: BankDatabaseItem[] = [
  {
    id: 'brac',
    name: 'BRAC Bank PLC',
    shortName: 'BRAC',
    logoFile: 'BRAC Bank PLC.png',
    aliases: ['brac bank', 'brac bank plc', 'brac bank limited', 'brac bank ltd', 'brac', 'bbl'],
  },
  {
    id: 'dbbl',
    name: 'Dutch-Bangla Bank PLC',
    shortName: 'DBBL',
    logoFile: 'Dutch-Bangla Bank PLC.svg',
    aliases: [
      'dutch bangla bank',
      'dutch-bangla bank',
      'dutch-bangla bank (dbbl)',
      'dutch bangla bank plc',
      'dutch-bangla bank plc',
      'dutch bangla bank limited',
      'dutch bangla',
      'dbbl',
    ],
  },
  {
    id: 'city',
    name: 'City Bank PLC',
    shortName: 'City Bank',
    logoFile: 'City Bank PLC.png',
    aliases: ['the city bank', 'city bank', 'city bank plc', 'the city bank plc', 'city bank limited', 'cbl'],
  },
  {
    id: 'ebl',
    name: 'Eastern Bank PLC',
    shortName: 'EBL',
    logoFile: 'Eastern Bank PLC.png',
    aliases: ['eastern bank', 'eastern bank (ebl)', 'eastern bank plc', 'eastern bank limited', 'eastern bank ltd', 'ebl'],
  },
  {
    id: 'prime',
    name: 'Prime Bank PLC',
    shortName: 'Prime',
    logoFile: 'Prime Bank PLC.png',
    aliases: ['prime bank', 'prime bank plc', 'prime bank limited', 'prime bank ltd', 'prime'],
  },
  {
    id: 'pubali',
    name: 'Pubali Bank PLC',
    shortName: 'Pubali',
    logoFile: 'Pubali Bank PLC.png',
    aliases: ['pubali bank', 'pubali bank plc', 'pubali bank limited', 'pubali'],
  },
  {
    id: 'mtb',
    name: 'Mutual Trust Bank PLC',
    shortName: 'MTB',
    logoFile: 'Mutual Trust Bank PLC.png',
    aliases: [
      'mutual trust bank',
      'mutual trust bank (mtb)',
      'mutual trust bank plc',
      'mutual trust bank limited',
      'mutual trust',
      'mtb',
      'mtbl',
    ],
  },
  {
    id: 'ibbl',
    name: 'Islami Bank Bangladesh PLC',
    shortName: 'IBBL',
    logoFile: 'Islami Bank Bangladesh PLC.png',
    aliases: [
      'islami bank bangladesh',
      'islami bank bangladesh (ibbl)',
      'islami bank bangladesh plc',
      'islami bank bangladesh limited',
      'islami bank',
      'ibbl',
    ],
  },
  {
    id: 'aibl',
    name: 'Al-Arafah Islami Bank PLC',
    shortName: 'AIBL',
    logoFile: 'Al-Arafah Islami Bank PLC.png',
    aliases: [
      'al arafah islami bank',
      'al-arafah islami bank',
      'al-arafah islami bank plc',
      'al arafah islami bank limited',
      'al arafah',
      'aibl',
    ],
  },
  {
    id: 'sonali',
    name: 'Sonali Bank PLC',
    shortName: 'Sonali',
    logoFile: 'Sonali Bank PLC.png',
    aliases: ['sonali bank', 'sonali bank plc', 'sonali bank limited', 'sonali'],
  },
  {
    id: 'janata',
    name: 'Janata Bank PLC',
    shortName: 'Janata',
    logoFile: 'Janata Bank PLC.svg',
    aliases: ['janata bank', 'janata bank plc', 'janata bank limited', 'janata'],
  },
  {
    id: 'agrani',
    name: 'Agrani Bank PLC',
    shortName: 'Agrani',
    logoFile: 'Agrani Bank PLC.png',
    aliases: ['agrani bank', 'agrani bank plc', 'agrani bank limited', 'agrani'],
  },
  {
    id: 'scb',
    name: 'Standard Chartered Bank',
    shortName: 'SCB',
    logoFile: 'Standard Chartered Bank.png',
    aliases: ['standard chartered bank', 'standard chartered', 'scb', 'stanchart'],
  },
  {
    id: 'ab',
    name: 'AB Bank PLC',
    shortName: 'AB Bank',
    logoFile: 'AB Bank PLC.png',
    aliases: ['ab bank', 'ab bank plc', 'ab bank limited', 'arab bangladesh bank', 'abbl'],
  },
  {
    id: 'ucb',
    name: 'United Commercial Bank PLC',
    shortName: 'UCB',
    logoFile: 'United Commercial Bank PLC.png',
    aliases: ['united commercial bank', 'united commercial bank plc', 'united commercial bank limited', 'ucb', 'ucbl'],
  },
  {
    id: 'one',
    name: 'One Bank PLC',
    shortName: 'One Bank',
    logoFile: 'One Bank PLC.png',
    aliases: ['one bank', 'one bank plc', 'one bank limited', 'obl'],
  },
  {
    id: 'midland',
    name: 'Midland Bank Limited',
    shortName: 'Midland',
    logoFile: 'Midland Bank Limited.png',
    aliases: ['midland bank', 'midland bank limited', 'midland bank plc', 'midland', 'mdb'],
  },
  {
    id: 'jamuna',
    name: 'Jamuna Bank PLC',
    shortName: 'Jamuna',
    logoFile: 'Jamuna Bank PLC.png',
    aliases: ['jamuna bank', 'jamuna bank plc', 'jamuna bank limited', 'jamuna', 'jbl'],
  },
  {
    id: 'ific',
    name: 'IFIC Bank PLC',
    shortName: 'IFIC',
    logoFile: 'IFIC Bank PLC.png',
    aliases: ['ific bank', 'ific bank plc', 'ific bank limited', 'ific'],
  },
  {
    id: 'bankasia',
    name: 'Bank Asia PLC',
    shortName: 'Bank Asia',
    logoFile: 'Bank Asia PLC.svg',
    aliases: ['bank asia', 'bank asia plc', 'bank asia limited', 'asia bank'],
  },
  {
    id: 'hsbc',
    name: 'HSBC Bangladesh',
    shortName: 'HSBC',
    logoFile: 'HSBC Bangladesh.png',
    aliases: ['hsbc', 'hsbc bangladesh', 'hongkong and shanghai banking corporation'],
  },
];

export function getBankLogoUrl(bankId?: string, bankName?: string): string | null {
  if (bankId && bankId !== 'custom') {
    const byId = BANGLADESH_BANKS.find((b) => b.id === bankId);
    if (byId) {
      return encodeURI(`${import.meta.env.BASE_URL}bank logo/${byId.logoFile}`);
    }
  }
  if (bankName) {
    const matched = matchBangladeshBank(bankName);
    if (matched) {
      return encodeURI(`${import.meta.env.BASE_URL}bank logo/${matched.logoFile}`);
    }
  }
  return null;
}

const preloadedPaymentLogoImages = new Map<string, HTMLImageElement>();

export function preloadPaymentLogos(): void {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return;
  const urls: string[] = [];
  for (const preset of MFS_PRESETS) {
    const url = getMfsLogoUrl(preset.id);
    if (url) urls.push(url);
  }
  for (const bank of BANGLADESH_BANKS) {
    const url = getBankLogoUrl(bank.id);
    if (url) urls.push(url);
  }
  for (const url of urls) {
    if (preloadedPaymentLogoImages.has(url)) continue;
    const img = new Image();
    img.decoding = 'sync';
    img.src = url;
    if (typeof img.decode === 'function') {
      img.decode().catch(() => {});
    }
    preloadedPaymentLogoImages.set(url, img);
  }
}

function normalizeBankTokenString(str: string): string {
  return str
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[-_.,/]/g, ' ')
    .replace(/\b(plc|ltd|limited|the|bangladesh)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchBangladeshBank(rawName: string): BankDatabaseItem | null {
  const input = (rawName || '').trim();
  if (!input) return null;

  const lower = input.toLowerCase().replace(/\s+/g, ' ').trim();
  const normInput = normalizeBankTokenString(input);

  for (const bank of BANGLADESH_BANKS) {
    if (
      bank.id === lower ||
      bank.name.toLowerCase() === lower ||
      bank.shortName.toLowerCase() === lower ||
      bank.aliases.some((alias) => alias === lower)
    ) {
      return bank;
    }
  }

  if (normInput) {
    for (const bank of BANGLADESH_BANKS) {
      const candidates = [bank.name, bank.shortName, ...bank.aliases].map(normalizeBankTokenString);
      if (candidates.some((c) => c === normInput)) {
        return bank;
      }
    }
  }

  const inputTokens = new Set(normInput.split(' ').filter((t) => t.length >= 2 && t !== 'bank'));
  let bestBank: BankDatabaseItem | null = null;
  let bestScore = 0;

  for (const bank of BANGLADESH_BANKS) {
    const bankCandidates = [bank.name, bank.shortName, ...bank.aliases];
    for (const rawCand of bankCandidates) {
      const normCand = normalizeBankTokenString(rawCand);
      if (!normCand) continue;
      if (normInput && (normCand.includes(normInput) || normInput.includes(normCand))) {
        const lenScore = Math.min(normCand.length, normInput.length) + 10;
        if (lenScore > bestScore) {
          bestScore = lenScore;
          bestBank = bank;
        }
      }
      const candTokens = normCand.split(' ').filter((t) => t.length >= 2 && t !== 'bank');
      let overlap = 0;
      candTokens.forEach((t) => {
        if (inputTokens.has(t)) overlap += t.length + 2;
      });
      if (overlap > 0 && overlap > bestScore) {
        bestScore = overlap;
        bestBank = bank;
      }
    }
  }

  return bestScore >= 4 ? bestBank : null;
}

export interface ParsedBankDetailsResult {
  bankId: string;
  bankName: string;
  matchedFromDatabase: boolean;
  accountName: string;
  accountNumber: string;
  branchName: string;
  routingNumber: string;
  fieldsFound: number;
}

function toAsciiDigits(raw: string): string {
  return raw.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
}

export function parseBankDetailsText(rawText: string): ParsedBankDetailsResult {
  const result: ParsedBankDetailsResult = {
    bankId: '',
    bankName: '',
    matchedFromDatabase: false,
    accountName: '',
    accountNumber: '',
    branchName: '',
    routingNumber: '',
    fieldsFound: 0,
  };

  if (!rawText || !rawText.trim()) return result;

  let extractedBankName = '';
  let extractedDistrict = '';

  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  for (const line of lines) {
    const sepMatch = line.match(/^([^:=\-]+?)\s*[:=\-]\s*(.+)$/);
    if (!sepMatch) continue;

    const rawKey = sepMatch[1]
      .toLowerCase()
      .replace(/[.*•\-–—_]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const rawVal = sepMatch[2].trim();
    if (!rawVal) continue;

    if (/^(account\s*number|account\s*no|a\/c\s*no|a\/c\s*number|ac\s*no|ac\s*number|acc\s*no|a\/c|হিসাব\s*নম্বর|অ্যাকাউন্ট\s*নম্বর|একাউন্ট\s*নম্বর)$/.test(rawKey)) {
      const ascii = toAsciiDigits(rawVal).replace(/\s+/g, ' ').trim();
      const digitsOnly = ascii.replace(/[^0-9\-]/g, '');
      result.accountNumber = digitsOnly || ascii;
      continue;
    }

    if (/^(account\s*name|account\s*holder|holder\s*name|a\/c\s*name|ac\s*name|beneficiary\s*name|beneficiary|account\s*title|title|হিসাবের\s*নাম|অ্যাকাউন্টের\s*নাম|নাম)$/.test(rawKey)) {
      result.accountName = rawVal.replace(/\s+/g, ' ').trim();
      continue;
    }

    if (/^(routing\s*number|routing\s*no|routing|রাউটিং\s*নম্বর|রাউটিং)$/.test(rawKey)) {
      const digits = toAsciiDigits(rawVal).replace(/\D/g, '');
      result.routingNumber = digits || rawVal.trim();
      continue;
    }

    if (/^(branch\s*name|branch|sub\s*branch|শাখা|শাখার\s*নাম|ব্রাঞ্চ)$/.test(rawKey)) {
      result.branchName = rawVal.replace(/\s+/g, ' ').trim();
      continue;
    }

    if (/^(branch\s*district|district|জেলা)$/.test(rawKey)) {
      extractedDistrict = rawVal.replace(/\s+/g, ' ').trim();
      continue;
    }

    if (/^(bank\s*name|bank|ব্যাংকের\s*নাম|ব্যাংক)$/.test(rawKey)) {
      extractedBankName = rawVal.replace(/\s+/g, ' ').trim();
      continue;
    }
  }

  if (extractedDistrict) {
    if (!result.branchName) {
      result.branchName = extractedDistrict;
    } else if (!result.branchName.toLowerCase().includes(extractedDistrict.toLowerCase())) {
      result.branchName = `${result.branchName} (${extractedDistrict})`;
    }
  }

  if (extractedBankName) {
    const dbMatch = matchBangladeshBank(extractedBankName);
    if (dbMatch) {
      result.bankId = dbMatch.id;
      result.bankName = dbMatch.name;
      result.matchedFromDatabase = true;
    } else {
      result.bankId = 'custom';
      result.bankName = extractedBankName;
      result.matchedFromDatabase = false;
    }
  }

  result.fieldsFound = [
    result.bankName,
    result.accountName,
    result.accountNumber,
    result.branchName,
    result.routingNumber,
  ].filter(Boolean).length;

  return result;
}

export function cleanMfsNumberInput(raw: string, provider: MfsPresetProviderId): string {
  const cleaned = cleanBangladeshiPhone(raw);
  if (provider === 'rocket') {
    return cleaned.slice(0, 12);
  }
  return cleaned;
}

export function isValidMfsEntry(entry: Pick<MfsAccountEntry, 'provider' | 'number' | 'customName'>): {
  valid: boolean;
  reasonEn?: string;
  reasonBn?: string;
} {
  const digits = cleanBangladeshiPhone(entry.number);
  if (!digits) {
    return {
      valid: false,
      reasonEn: 'Please enter a valid number.',
      reasonBn: 'অনুগ্রহ করে একটি সঠিক নম্বর দিন।',
    };
  }
  if (entry.provider === 'rocket') {
    if (digits.length !== 12) {
      return {
        valid: false,
        reasonEn: 'Rocket requires a 12-digit number (11-digit mobile number + 1 extra digit).',
        reasonBn: 'রকেট নম্বরে অবশ্যই ১২ ডিজিট থাকতে হবে (১১ ডিজিট মোবাইল + ১ অতিরিক্ত ডিজিট)।',
      };
    }
  } else if (entry.provider === 'other') {
    if (!entry.customName?.trim()) {
      return {
        valid: false,
        reasonEn: 'Please enter the service name.',
        reasonBn: 'মোবাইল ব্যাংকিং সেবার নাম লিখুন।',
      };
    }
    if (digits.length < 5) {
      return {
        valid: false,
        reasonEn: 'Please enter a valid account or phone number.',
        reasonBn: 'সঠিক অ্যাকাউন্ট বা মোবাইল নম্বর দিন।',
      };
    }
  } else if (digits.length !== 11) {
    return {
      valid: false,
      reasonEn: 'Please enter an 11-digit mobile number.',
      reasonBn: 'অনুগ্রহ করে ১১ ডিজিটের মোবাইল নম্বর দিন।',
    };
  }
  return { valid: true };
}

/* ============================================================================
 * QR ID GENERATION, LOOKUP, STORAGE, AND CLOUD SYNC
 * ============================================================================ */

const STASH_LOCAL_PREFIX = 'clyde_payment_stash_v1_';
const QR_ID_MAP_KEY = 'clyde_payment_qr_id_map_v1';

const QR_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export function getOwnerQrId(ownerUid: string): string {
  const safeUid = (ownerUid || 'local-guest-session').trim();
  let h1 = 2166136261;
  let h2 = 33554467;
  for (let i = 0; i < safeUid.length; i++) {
    const ch = safeUid.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 16777619);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 16777619);
  }
  let part1 = '';
  let part2 = '';
  let a = h1 >>> 0;
  let b = h2 >>> 0;
  for (let i = 0; i < 4; i++) {
    part1 += QR_ALPHABET[a % QR_ALPHABET.length];
    a = Math.floor(a / QR_ALPHABET.length) ^ ((h2 >>> (i * 4)) & 0xff);
    part2 += QR_ALPHABET[b % QR_ALPHABET.length];
    b = Math.floor(b / QR_ALPHABET.length) ^ ((h1 >>> (i * 4)) & 0xff);
  }
  return `CL-${part1}-${part2}`;
}

export function normalizeQrIdKey(raw: string): string {
  const clean = (raw || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!clean) return '';
  if (clean.startsWith('CL') && clean.length === 10) {
    return `CL-${clean.slice(2, 6)}-${clean.slice(6, 10)}`;
  }
  return (raw || '').trim();
}

function saveLocalQrIdMapping(qrId: string, ownerUid: string) {
  if (typeof window === 'undefined' || !qrId || !ownerUid) return;
  try {
    const raw = localStorage.getItem(QR_ID_MAP_KEY);
    const map: Record<string, string> = raw ? JSON.parse(raw) : {};
    map[normalizeQrIdKey(qrId)] = ownerUid;
    map[ownerUid] = ownerUid;
    localStorage.setItem(QR_ID_MAP_KEY, JSON.stringify(map));
  } catch {}
}

function findLocalOwnerByQrId(qrId: string): string | null {
  if (typeof window === 'undefined' || !qrId) return null;
  const norm = normalizeQrIdKey(qrId);
  try {
    const raw = localStorage.getItem(QR_ID_MAP_KEY);
    const map: Record<string, string> = raw ? JSON.parse(raw) : {};
    if (map[norm]) return map[norm];
    if (map[qrId.trim()]) return map[qrId.trim()];

    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(STASH_LOCAL_PREFIX)) {
        const uid = k.slice(STASH_LOCAL_PREFIX.length);
        if (uid === qrId.trim() || normalizeQrIdKey(getOwnerQrId(uid)) === norm) {
          return uid;
        }
      }
    }
  } catch {}
  return null;
}

export function getDefaultPaymentStash(
  ownerUid: string,
  ownerName: string,
  ownerPhotoUrl?: string | null
): PaymentStashProfile {
  const uid = ownerUid || 'local-guest-session';
  return {
    ownerUid: uid,
    qrId: getOwnerQrId(uid),
    ownerName: ownerName || 'CLYDE User',
    ownerPhotoUrl: ownerPhotoUrl || null,
    mfsAccounts: [],
    bankAccounts: [],
    updatedAt: new Date().toISOString(),
  };
}

export function loadLocalPaymentStash(ownerUid: string): PaymentStashProfile | null {
  if (typeof window === 'undefined' || !ownerUid) return null;
  try {
    const raw = localStorage.getItem(`${STASH_LOCAL_PREFIX}${ownerUid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PaymentStashProfile;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      ownerUid: parsed.ownerUid || ownerUid,
      qrId: parsed.qrId || getOwnerQrId(parsed.ownerUid || ownerUid),
      ownerName: parsed.ownerName || 'CLYDE User',
      ownerPhotoUrl: parsed.ownerPhotoUrl ?? null,
      mfsAccounts: Array.isArray(parsed.mfsAccounts) ? parsed.mfsAccounts : [],
      bankAccounts: Array.isArray(parsed.bankAccounts) ? parsed.bankAccounts : [],
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export interface SavePaymentStashResult {
  cloudPublicSynced: boolean;
  cloudPrivateSynced: boolean;
  publicPermissionDenied: boolean;
}

export async function savePaymentStash(profile: PaymentStashProfile): Promise<SavePaymentStashResult> {
  const qrId = profile.qrId || getOwnerQrId(profile.ownerUid);
  const payload: PaymentStashProfile = {
    ...profile,
    qrId,
    updatedAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined' && payload.ownerUid) {
    try {
      localStorage.setItem(`${STASH_LOCAL_PREFIX}${payload.ownerUid}`, JSON.stringify(payload));
      saveLocalQrIdMapping(qrId, payload.ownerUid);
      window.dispatchEvent(new CustomEvent('clyde-payment-details-updated', { detail: payload }));
    } catch {}
  }

  let cloudPrivateSynced = false;
  let cloudPublicSynced = false;
  let publicPermissionDenied = false;

  const isGuest = !payload.ownerUid || payload.ownerUid === 'local-guest-session';
  if (!isGuest && auth.currentUser?.uid === payload.ownerUid) {
    const privateWrite = setDoc(
      doc(db, 'users', payload.ownerUid, 'payment_stash', 'profile'),
      payload
    )
      .then(() => {
        cloudPrivateSynced = true;
      })
      .catch((err) => {
        console.warn('Private payment details cloud sync failed:', err);
      });

    const publicWrite = Promise.all([
      setDoc(doc(db, 'payment_stashes', payload.ownerUid), payload),
      setDoc(doc(db, 'payment_qr_ids', normalizeQrIdKey(qrId)), {
        ownerUid: payload.ownerUid,
        qrId: normalizeQrIdKey(qrId),
        updatedAt: payload.updatedAt,
      }),
    ])
      .then(() => {
        cloudPublicSynced = true;
      })
      .catch((err: any) => {
        const msg = String(err?.code || err?.message || '');
        if (msg.includes('permission-denied') || msg.includes('Missing or insufficient permissions')) {
          publicPermissionDenied = true;
        }
        console.warn('Public payment details sync unavailable:', err);
      });

    await Promise.all([privateWrite, publicWrite]);
  }

  return { cloudPublicSynced, cloudPrivateSynced, publicPermissionDenied };
}

function parseFirestoreRestValue(value: any): any {
  if (!value || typeof value !== 'object') return undefined;
  if ('stringValue' in value) return value.stringValue;
  if ('integerValue' in value) return Number(value.integerValue);
  if ('doubleValue' in value) return Number(value.doubleValue);
  if ('booleanValue' in value) return Boolean(value.booleanValue);
  if ('nullValue' in value) return null;
  if ('timestampValue' in value) return value.timestampValue;
  if ('arrayValue' in value) {
    const values = value.arrayValue?.values;
    return Array.isArray(values) ? values.map(parseFirestoreRestValue) : [];
  }
  if ('mapValue' in value) {
    const fields = value.mapValue?.fields || {};
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = parseFirestoreRestValue(v);
    }
    return out;
  }
  return undefined;
}

const inFlightPublicStashFetches = new Map<string, Promise<PaymentStashProfile | null>>();

/**
 * Fast-path public Firestore REST GET for payment_stashes/{ownerUid}.
 * Avoids waiting on IndexedDB persistentLocalCache & WebChannel cold start
 * when a non-PWA / first-time visitor scans a payment QR code.
 */
export function fetchPublicStashViaRest(ownerUid: string): Promise<PaymentStashProfile | null> {
  if (!ownerUid || ownerUid === 'local-guest-session') return Promise.resolve(null);
  const existing = inFlightPublicStashFetches.get(ownerUid);
  if (existing) return existing;

  const projectId = firebaseConfig.projectId;
  const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
  if (!projectId) return Promise.resolve(null);

  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(dbId)}/documents/payment_stashes/${encodeURIComponent(ownerUid)}`;

  const promise = (async () => {
    const controller = new AbortController();
    const timer = typeof window !== 'undefined' ? window.setTimeout(() => controller.abort(), 4500) : null;
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (!res.ok) return null;
      const docJson = await res.json();
      const fields = docJson?.fields;
      if (!fields || typeof fields !== 'object') return null;

      const parsed: Record<string, any> = {};
      for (const [k, v] of Object.entries(fields)) {
        parsed[k] = parseFirestoreRestValue(v);
      }

      const profile: PaymentStashProfile = {
        ownerUid: parsed.ownerUid || ownerUid,
        qrId: parsed.qrId || getOwnerQrId(parsed.ownerUid || ownerUid),
        ownerName: parsed.ownerName || 'CLYDE User',
        ownerPhotoUrl: parsed.ownerPhotoUrl ?? null,
        mfsAccounts: Array.isArray(parsed.mfsAccounts) ? parsed.mfsAccounts : [],
        bankAccounts: Array.isArray(parsed.bankAccounts) ? parsed.bankAccounts : [],
        updatedAt: parsed.updatedAt || new Date().toISOString(),
      };

      try {
        localStorage.setItem(`${STASH_LOCAL_PREFIX}${ownerUid}`, JSON.stringify(profile));
      } catch {}

      return profile;
    } catch {
      return null;
    } finally {
      if (timer !== null && typeof window !== 'undefined') {
        window.clearTimeout(timer);
      }
      inFlightPublicStashFetches.delete(ownerUid);
    }
  })();

  inFlightPublicStashFetches.set(ownerUid, promise);
  return promise;
}

export function prefetchPaymentStashFromSearch(search: string): void {
  if (!search) return;
  try {
    const params = new URLSearchParams(search);
    const ownerUid = (params.get('pay') || params.get('stash') || '').trim();
    if (ownerUid && ownerUid !== 'local-guest-session') {
      void fetchPublicStashViaRest(ownerUid);
    }
  } catch {}
}

export async function fetchPaymentStashForViewer(
  ownerUid: string,
  fallbackProfile?: PaymentStashProfile | null
): Promise<PaymentStashProfile | null> {
  if (!ownerUid) return fallbackProfile || null;

  const isGuest = ownerUid === 'local-guest-session';
  if (!isGuest) {
    // 1. Fast direct REST GET (zero Firestore SDK / IndexedDB / WebChannel wait)
    const restData = await fetchPublicStashViaRest(ownerUid);
    if (restData) {
      return {
        ...restData,
        qrId: restData.qrId || getOwnerQrId(ownerUid),
        ownerPhotoUrl: restData.ownerPhotoUrl || fallbackProfile?.ownerPhotoUrl || null,
      };
    }

    // 2. Fallback to Firestore SDK (benefits from persistent local cache when offline)
    try {
      const pubSnap = await getDoc(doc(db, 'payment_stashes', ownerUid));
      if (pubSnap.exists()) {
        const data = pubSnap.data() as PaymentStashProfile;
        return {
          ...data,
          qrId: data.qrId || getOwnerQrId(ownerUid),
          ownerPhotoUrl: data.ownerPhotoUrl || fallbackProfile?.ownerPhotoUrl || null,
        };
      }
    } catch {
      // Fallback gracefully when offline or rules not yet deployed
    }

    if (auth.currentUser?.uid === ownerUid) {
      try {
        const privSnap = await getDoc(doc(db, 'users', ownerUid, 'payment_stash', 'profile'));
        if (privSnap.exists()) {
          const data = privSnap.data() as PaymentStashProfile;
          return {
            ...data,
            qrId: data.qrId || getOwnerQrId(ownerUid),
            ownerPhotoUrl: data.ownerPhotoUrl || fallbackProfile?.ownerPhotoUrl || null,
          };
        }
      } catch {
        // Ignore offline/cache error
      }
    }
  }

  const localCached = loadLocalPaymentStash(ownerUid);
  if (localCached && (!fallbackProfile || localCached.updatedAt >= fallbackProfile.updatedAt)) {
    return localCached;
  }

  return fallbackProfile || localCached || null;
}

export async function syncOwnerMetadataToPaymentStash(
  ownerUid: string,
  ownerName: string,
  ownerPhotoUrl?: string | null
): Promise<void> {
  if (!ownerUid || ownerUid === 'local-guest-session') return;
  if (auth.currentUser?.uid !== ownerUid) return;
  const cleanName = (ownerName || '').trim();
  const cleanPhoto = ownerPhotoUrl || null;
  if (!cleanName && !cleanPhoto) return;

  try {
    const existing = await fetchPaymentStashForViewer(ownerUid, loadLocalPaymentStash(ownerUid));
    if (!existing) {
      await savePaymentStash(getDefaultPaymentStash(ownerUid, cleanName || 'CLYDE Owner', cleanPhoto));
      return;
    }
    const needsNameUpdate = Boolean(cleanName && existing.ownerName !== cleanName);
    const needsPhotoUpdate = Boolean(cleanPhoto && existing.ownerPhotoUrl !== cleanPhoto);
    if (needsNameUpdate || needsPhotoUpdate) {
      await savePaymentStash({
        ...existing,
        ownerUid,
        qrId: existing.qrId || getOwnerQrId(ownerUid),
        ownerName: cleanName || existing.ownerName,
        ownerPhotoUrl: cleanPhoto ?? existing.ownerPhotoUrl ?? null,
      });
    }
  } catch {
    // Ignore background sync failures (offline / permissions)
  }
}

export async function resolvePaymentDetailsByQrId(rawInput: string): Promise<ParsedQrRouteTarget | null> {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) return null;

  const fromUrl = parsePaymentStashFromUrl(trimmed);
  if (fromUrl) return fromUrl;

  const normalizedId = normalizeQrIdKey(trimmed);

  const localUid = findLocalOwnerByQrId(trimmed);
  if (localUid) {
    const localProf = loadLocalPaymentStash(localUid);
    return {
      ownerUid: localUid,
      inlineProfile: localProf,
      rawUrl: trimmed,
    };
  }

  if (normalizedId) {
    try {
      const idSnap = await getDoc(doc(db, 'payment_qr_ids', normalizedId));
      if (idSnap.exists()) {
        const ownerUid = String((idSnap.data() as any)?.ownerUid || '').trim();
        if (ownerUid) {
          const profile = await fetchPaymentStashForViewer(ownerUid, null);
          return {
            ownerUid,
            inlineProfile: profile,
            rawUrl: trimmed,
          };
        }
      }
    } catch {
      // Ignore network/rule errors
    }
  }

  try {
    const directProfile = await fetchPaymentStashForViewer(trimmed, null);
    if (directProfile) {
      return {
        ownerUid: trimmed,
        inlineProfile: directProfile,
        rawUrl: trimmed,
      };
    }
  } catch {}

  return null;
}

// Compact UTF-8 safe base64url encoder/decoder so QR links remain valid offline & for guest mode
function toBase64Url(utf8Str: string): string {
  const bytes = new TextEncoder().encode(utf8Str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64u: string): string {
  const padLen = (4 - (b64u.length % 4)) % 4;
  const padded = b64u.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

interface CompactStashPayload {
  v: 1;
  n: string;
  p?: string;
  q?: string;
  u: string;
  m?: Array<[string, string, string?]>;
  b?: Array<[string, string, string, string, string?, string?]>;
}

export function encodeStashPayload(profile: PaymentStashProfile): string {
  const safeHttpPhoto =
    profile.ownerPhotoUrl && /^https?:\/\//i.test(profile.ownerPhotoUrl)
      ? profile.ownerPhotoUrl
      : undefined;

  const buildCompact = (includePhoto: boolean): CompactStashPayload => ({
    v: 1,
    n: profile.ownerName,
    ...(includePhoto && safeHttpPhoto ? { p: safeHttpPhoto } : {}),
    q: profile.qrId || getOwnerQrId(profile.ownerUid),
    u: profile.updatedAt,
    m: profile.mfsAccounts.map((m) => {
      const tuple: [string, string, string?] = [m.provider, m.number];
      if (m.customName) {
        tuple.push(m.customName);
      }
      return tuple;
    }),
    b: profile.bankAccounts.map((b) => {
      const tuple: [string, string, string, string, string?, string?] = [
        b.bankId,
        b.bankName,
        b.accountName,
        b.accountNumber,
      ];
      if (b.branchName || b.routingNumber) {
        tuple.push(b.branchName || '');
        if (b.routingNumber) tuple.push(b.routingNumber);
      }
      return tuple;
    }),
  });

  const withPhoto = toBase64Url(JSON.stringify(buildCompact(true)));
  if (withPhoto.length <= 1350 || !safeHttpPhoto) {
    return withPhoto;
  }
  return toBase64Url(JSON.stringify(buildCompact(false)));
}

export function decodeStashPayload(ownerUid: string, encoded: string): PaymentStashProfile | null {
  if (!encoded) return null;
  try {
    const json = fromBase64Url(encoded);
    const data = JSON.parse(json) as CompactStashPayload;
    if (!data || data.v !== 1) return null;
    return {
      ownerUid,
      qrId: data.q || getOwnerQrId(ownerUid),
      ownerName: data.n || 'CLYDE User',
      ownerPhotoUrl: data.p || null,
      updatedAt: data.u || new Date().toISOString(),
      mfsAccounts: Array.isArray(data.m)
        ? data.m.map((item, idx) => ({
            id: `mfs-${idx}`,
            provider: (item[0] as MfsPresetProviderId) || 'other',
            number: item[1] || '',
            customName: item[2] || undefined,
          }))
        : [],
      bankAccounts: Array.isArray(data.b)
        ? data.b.map((item, idx) => ({
            id: `bank-${idx}`,
            bankId: item[0] || 'custom',
            bankName: item[1] || '',
            accountName: item[2] || '',
            accountNumber: item[3] || '',
            branchName: item[4] || undefined,
            routingNumber: item[5] || undefined,
          }))
        : [],
    };
  } catch {
    return null;
  }
}

export interface ParsedQrRouteTarget {
  ownerUid: string;
  inlineProfile: PaymentStashProfile | null;
  rawUrl: string;
}

export function buildPaymentStashUrl(
  profile: PaymentStashProfile,
  includeInlineFallback: boolean = true
): string {
  const baseOrigin =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://clyde.app/';
  const cleanBase = baseOrigin.endsWith('/') || baseOrigin.endsWith('.html') ? baseOrigin : `${baseOrigin}/`;
  const params = new URLSearchParams();
  params.set('pay', profile.ownerUid || 'local-guest-session');
  if (includeInlineFallback) {
    const encoded = encodeStashPayload(profile);
    if (encoded.length <= 1350) {
      params.set('d', encoded);
    }
  }
  return `${cleanBase}?${params.toString()}`;
}

export function parsePaymentStashFromUrl(input: string): ParsedQrRouteTarget | null {
  if (!input || !input.trim()) return null;
  const trimmed = input.trim();

  try {
    let search = '';
    if (trimmed.startsWith('?')) {
      search = trimmed;
    } else if (/^https?:\/\//i.test(trimmed)) {
      const parsed = new URL(trimmed);
      search = parsed.search;
    } else if (trimmed.includes('pay=') || trimmed.includes('stash=')) {
      const idx = trimmed.indexOf('?');
      search = idx >= 0 ? trimmed.slice(idx) : `?${trimmed}`;
    } else {
      return null;
    }

    const params = new URLSearchParams(search);
    const ownerUid = (params.get('pay') || params.get('stash') || '').trim();
    if (!ownerUid) return null;

    const rawD = params.get('d') || '';
    const inlineProfile = rawD ? decodeStashPayload(ownerUid, rawD) : null;
    return {
      ownerUid,
      inlineProfile,
      rawUrl: trimmed,
    };
  } catch {
    return null;
  }
}

export function formatPaymentDetailsForMessage(
  profile: PaymentStashProfile | null,
  options: { includeMfs: boolean; includeBank: boolean; lang: Language }
): string {
  if (!profile) return '';
  const { includeMfs, includeBank, lang } = options;
  const sections: string[] = [];

  if (includeMfs && profile.mfsAccounts.length > 0) {
    const mfsLines = profile.mfsAccounts.map((m) => {
      const preset = getMfsPresetMeta(m.provider);
      const label = preset
        ? lang === 'bn'
          ? preset.nameBn
          : preset.name
        : m.customName || (lang === 'bn' ? 'মোবাইল ব্যাংকিং' : 'Mobile Banking');
      return `${label}: ${m.number}`;
    });
    sections.push(
      lang === 'bn'
        ? `মোবাইল ব্যাংকিং:\n${mfsLines.join('\n')}`
        : `Mobile Banking:\n${mfsLines.join('\n')}`
    );
  }

  if (includeBank && profile.bankAccounts.length > 0) {
    const bankBlocks = profile.bankAccounts.map((b) => {
      const lines =
        lang === 'bn'
          ? [
              `ব্যাংকের নাম: ${b.bankName}`,
              `অ্যাকাউন্টের নাম: ${b.accountName}`,
              `অ্যাকাউন্ট নম্বর: ${b.accountNumber}`,
            ]
          : [
              `Bank Name: ${b.bankName}`,
              `Account Name: ${b.accountName}`,
              `Account Number: ${b.accountNumber}`,
            ];
      if (b.branchName) {
        lines.push(lang === 'bn' ? `শাখা: ${b.branchName}` : `Branch Name: ${b.branchName}`);
      }
      if (b.routingNumber) {
        lines.push(lang === 'bn' ? `রাউটিং নম্বর: ${b.routingNumber}` : `Routing Number: ${b.routingNumber}`);
      }
      return lines.join('\n');
    });
    sections.push(
      lang === 'bn'
        ? `ব্যাংক অ্যাকাউন্ট:\n${bankBlocks.join('\n\n')}`
        : `Bank Account:\n${bankBlocks.join('\n\n')}`
    );
  }

  return sections.join('\n\n');
}
