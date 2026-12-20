import React from 'react';
import {
  PlateIcon,
  Routing2Icon,
  Home2Icon,
  HeartPulseIcon,
  UserRoundedIcon,
  Bag2Icon,
  SquareAcademicCapIcon,
  BillListIcon,
  BankIcon,
  GiftIcon,
  AirplaneIcon,
  UsersGroupRoundedIcon,
  PawIcon,
  HashtagCircleIcon,
  TagIcon as SolarTagIcon,
  Banknote2Icon,
  CardIcon,
  SmartphoneIcon,
  Buildings2Icon,
  GlobalIcon,
  ArrowRightUpIcon,
  ArrowLeftDownIcon,
  AltArrowLeftIcon,
  AltArrowRightIcon,
  CupHotIcon,
  PizzaIcon,
  AppleIcon,
  CartLarge2Icon,
  GasStationIcon,
  BusIcon,
  TramIcon,
  BicyclingIcon,
  WrenchIcon,
  SledgehammerIcon,
  ScissorsIcon,
  TShirtIcon,
  WatchSquareIcon,
  DiamondIcon,
  CameraIcon,
  MusicNoteIcon,
  ClapperboardPlayIcon,
  GamepadIcon,
  Book2Icon,
  SuitcaseIcon,
  LaptopIcon,
  TvIcon,
  WiFiRouterIcon,
  BoltIcon,
  FireIcon,
  WaterdropsIcon,
  Sun2Icon,
  MoonIcon,
  UmbrellaIcon,
  StethoscopeIcon,
  PillIcon,
  DumbbellIcon,
  SmileCircleIcon,
  CakeIcon,
  WineglassIcon,
  BoxIcon,
  DeliveryIcon,
  Shop2Icon,
  WalletMoneyIcon,
  CoinsIcon,
  PiggyBankIcon,
  CalculatorIcon,
  DocumentTextIcon,
  FolderIcon,
  KeyIcon,
  LockKeyholeMinimalisticIcon,
  BellIcon,
  StarIcon,
  HeartIcon,
  MedalStarIcon,
} from '@solar-icons/react/dynamic';
import { SolarIcon, DynamicSolarComponent  } from '../components/SolarIcon';
import { Language  } from './translations';
import { Transaction, CustomTagDefinition, UserTagConfig  } from '../types';
import { prepareImageFileForBrowser  } from './imageOptimizer';
import { SOLAR_ICON_CATALOG } from './solarIconCatalog';
import {
  registerSyncSolarIcons,
  loadSolarIconById,
  prefetchNativeSolarIcons,
  useSolarIconComponent,
  LazySolarIcon,
  searchNativeSolarIcons,
  getCanonicalSolarIconId,
} from './solarIconLoader';

export interface TagMeta {
  id: string;
  en: string;
  bn: string;
  shortDescEn: string;
  shortDescBn: string;
  icon: DynamicSolarComponent;
  iconName?: string;
  color: string;
  isCustom?: boolean;
  logoDataUrl?: string | null;
  imageOnly?: boolean;
  shared?: boolean;
  enabled?: boolean;
  type?: 'due' | 'payment';
}

export const EXPENSE_TAGS: TagMeta[] = [
  { id: 'food', en: 'Food', bn: 'খাবার', shortDescEn: 'Food', shortDescBn: 'খাবার', icon: PlateIcon, color: '#F97316', type: 'due' },
  { id: 'transport', en: 'Transport', bn: 'যাতায়াত', shortDescEn: 'Transport', shortDescBn: 'যাতায়াত', icon: Routing2Icon, color: '#3B82F6', type: 'due' },
  { id: 'housing', en: 'Housing', bn: 'বাসা-ভাড়া', shortDescEn: 'Housing', shortDescBn: 'বাসা-ভাড়া', icon: Home2Icon, color: '#8B5CF6', type: 'due' },
  { id: 'health', en: 'Health', bn: 'চিকিৎসা', shortDescEn: 'Health', shortDescBn: 'চিকিৎসা', icon: HeartPulseIcon, color: '#EF4444', type: 'due' },
  { id: 'personal', en: 'Personal', bn: 'ব্যক্তিগত', shortDescEn: 'Personal', shortDescBn: 'ব্যক্তিগত', icon: UserRoundedIcon, color: '#EC4899', type: 'due' },
  { id: 'shopping', en: 'Shopping', bn: 'কেনাকাটা', shortDescEn: 'Shopping', shortDescBn: 'কেনাকাটা', icon: Bag2Icon, color: '#06B6D4', type: 'due' },
  { id: 'education', en: 'Education', bn: 'শিক্ষা', shortDescEn: 'Education', shortDescBn: 'শিক্ষা', icon: SquareAcademicCapIcon, color: '#10B981', type: 'due' },
  { id: 'bills', en: 'Bills', bn: 'বিল', shortDescEn: 'Bills', shortDescBn: 'বিল', icon: BillListIcon, color: '#F59E0B', type: 'due' },
  { id: 'finance', en: 'Finance', bn: 'ফাইন্যান্স', shortDescEn: 'Finance', shortDescBn: 'ফাইন্যান্স', icon: BankIcon, color: '#6366F1', type: 'due' },
  { id: 'gifts', en: 'Gifts', bn: 'উপহার', shortDescEn: 'Gift', shortDescBn: 'উপহার', icon: GiftIcon, color: '#F43F5E', type: 'due' },
  { id: 'travel', en: 'Travel', bn: 'ভ্রমণ', shortDescEn: 'Travel', shortDescBn: 'ভ্রমণ', icon: AirplaneIcon, color: '#0EA5E9', type: 'due' },
  { id: 'family', en: 'Family', bn: 'পরিবার', shortDescEn: 'Family', shortDescBn: 'পরিবার', icon: UsersGroupRoundedIcon, color: '#14B8A6', type: 'due' },
  { id: 'pets', en: 'Pets', bn: 'পোষা প্রাণী', shortDescEn: 'Pets', shortDescBn: 'পোষা প্রাণী', icon: PawIcon, color: '#D97706', type: 'due' },
  { id: 'other', en: 'Other', bn: 'অন্যান্য', shortDescEn: 'Other', shortDescBn: 'অন্যান্য', icon: SolarTagIcon, color: '#64748B', type: 'due' },
];

export const PAYMENT_TAGS: TagMeta[] = [
  { id: 'cash', en: 'Cash', bn: 'নগদ', shortDescEn: 'Cash', shortDescBn: 'নগদ', icon: Banknote2Icon, color: '#10B981', type: 'payment' },
  { id: 'card', en: 'Card', bn: 'কার্ড', shortDescEn: 'Card', shortDescBn: 'কার্ড', icon: CardIcon, color: '#3B82F6', type: 'payment' },
  { id: 'mobile', en: 'Mobile', bn: 'মোবাইল', shortDescEn: 'Mobile', shortDescBn: 'মোবাইল', icon: SmartphoneIcon, color: '#EC4899', type: 'payment' },
  { id: 'bank', en: 'Bank', bn: 'ব্যাংক', shortDescEn: 'Bank', shortDescBn: 'ব্যাংক', icon: Buildings2Icon, color: '#8B5CF6', type: 'payment' },
  { id: 'online', en: 'Online', bn: 'অনলাইন', shortDescEn: 'Online', shortDescBn: 'অনলাইন', icon: GlobalIcon, color: '#06B6D4', type: 'payment' },
  { id: 'other', en: 'Other', bn: 'অন্যান্য', shortDescEn: 'Other', shortDescBn: 'অন্যান্য', icon: SolarTagIcon, color: '#64748B', type: 'payment' },
];

export const ALL_TAGS: TagMeta[] = [...EXPENSE_TAGS, ...PAYMENT_TAGS.filter(p => !EXPENSE_TAGS.some(e => e.id === p.id))];

export const TAG_LIMITS = {
  due: {
    maxEnabled: 25,
    maxTotal: 50,
    defaultCount: EXPENSE_TAGS.length,
  },
  payment: {
    maxEnabled: 25,
    maxTotal: 50,
    defaultCount: PAYMENT_TAGS.length,
  },
} as const;

// 50 curated Solar Icons distinct from default due & payment tags
export const CUSTOM_TAG_ICONS: ReadonlyArray<{ id: string; icon: DynamicSolarComponent; label: string }> = [
  { id: 'Coffee', icon: CupHotIcon, label: 'Coffee' },
  { id: 'Pizza', icon: PizzaIcon, label: 'Pizza' },
  { id: 'Apple', icon: AppleIcon, label: 'Groceries' },
  { id: 'ShoppingCart', icon: CartLarge2Icon, label: 'Cart' },
  { id: 'Fuel', icon: GasStationIcon, label: 'Fuel' },
  { id: 'Bus', icon: BusIcon, label: 'Bus' },
  { id: 'Train', icon: TramIcon, label: 'Train' },
  { id: 'Bike', icon: BicyclingIcon, label: 'Bike' },
  { id: 'Wrench', icon: WrenchIcon, label: 'Repair' },
  { id: 'Hammer', icon: SledgehammerIcon, label: 'Hardware' },
  { id: 'Scissors', icon: ScissorsIcon, label: 'Salon' },
  { id: 'Shirt', icon: TShirtIcon, label: 'Apparel' },
  { id: 'Watch', icon: WatchSquareIcon, label: 'Watch' },
  { id: 'Gem', icon: DiamondIcon, label: 'Jewelry' },
  { id: 'Camera', icon: CameraIcon, label: 'Photo' },
  { id: 'Music', icon: MusicNoteIcon, label: 'Music' },
  { id: 'Film', icon: ClapperboardPlayIcon, label: 'Cinema' },
  { id: 'Gamepad2', icon: GamepadIcon, label: 'Gaming' },
  { id: 'Book', icon: Book2Icon, label: 'Books' },
  { id: 'Briefcase', icon: SuitcaseIcon, label: 'Work' },
  { id: 'Laptop', icon: LaptopIcon, label: 'Tech' },
  { id: 'Tv', icon: TvIcon, label: 'Media' },
  { id: 'Wifi', icon: WiFiRouterIcon, label: 'Internet' },
  { id: 'Zap', icon: BoltIcon, label: 'Electric' },
  { id: 'Flame', icon: FireIcon, label: 'Gas' },
  { id: 'Droplets', icon: WaterdropsIcon, label: 'Water' },
  { id: 'Sun', icon: Sun2Icon, label: 'Day' },
  { id: 'Moon', icon: MoonIcon, label: 'Night' },
  { id: 'Umbrella', icon: UmbrellaIcon, label: 'Insurance' },
  { id: 'Stethoscope', icon: StethoscopeIcon, label: 'Clinic' },
  { id: 'Pill', icon: PillIcon, label: 'Medicine' },
  { id: 'Dumbbell', icon: DumbbellIcon, label: 'Fitness' },
  { id: 'Baby', icon: SmileCircleIcon, label: 'Family Care' },
  { id: 'Cake', icon: CakeIcon, label: 'Bakery' },
  { id: 'Wine', icon: WineglassIcon, label: 'Drinks' },
  { id: 'Package', icon: BoxIcon, label: 'Parcel' },
  { id: 'Truck', icon: DeliveryIcon, label: 'Delivery' },
  { id: 'Store', icon: Shop2Icon, label: 'Shop' },
  { id: 'Wallet', icon: WalletMoneyIcon, label: 'Wallet' },
  { id: 'Coins', icon: CoinsIcon, label: 'Coins' },
  { id: 'PiggyBank', icon: PiggyBankIcon, label: 'Savings' },
  { id: 'Calculator', icon: CalculatorIcon, label: 'Tax' },
  { id: 'FileText', icon: DocumentTextIcon, label: 'Invoice' },
  { id: 'Folder', icon: FolderIcon, label: 'Files' },
  { id: 'Key', icon: KeyIcon, label: 'Rent/Key' },
  { id: 'Lock', icon: LockKeyholeMinimalisticIcon, label: 'Security' },
  { id: 'Bell', icon: BellIcon, label: 'Alert' },
  { id: 'Star', icon: StarIcon, label: 'VIP' },
  { id: 'Heart', icon: HeartIcon, label: 'Care' },
  { id: 'Award', icon: MedalStarIcon, label: 'Bonus' },
];

const CUSTOM_TAG_ICON_MAP: Record<string, DynamicSolarComponent> = {};
CUSTOM_TAG_ICONS.forEach((entry) => {
  CUSTOM_TAG_ICON_MAP[entry.id] = entry.icon;
  CUSTOM_TAG_ICON_MAP[entry.id.toLowerCase()] = entry.icon;
  CUSTOM_TAG_ICON_MAP[`${entry.id}Icon`] = entry.icon;
  CUSTOM_TAG_ICON_MAP[`${entry.id.toLowerCase()}icon`] = entry.icon;
});

function formatIconLabel(pascalId: string): string {
  return pascalId
    .replace(/Icon$/, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Za-z])([0-9])/g, '$1 $2')
    .trim();
}

export interface TagIconOption {
  id: string;
  icon: DynamicSolarComponent;
  label: string;
  searchKey: string;
}

ALL_TAGS.forEach((t) => {
  CUSTOM_TAG_ICON_MAP[`Tag_${t.id}`] = t.icon;
  CUSTOM_TAG_ICON_MAP[`tag_${t.id}`] = t.icon;
});

registerSyncSolarIcons(
  Object.entries(CUSTOM_TAG_ICON_MAP)
);

const CURATED_ICON_OPTIONS: TagIconOption[] = [
  ...CUSTOM_TAG_ICONS.map((entry) => {
    const spaced = formatIconLabel(entry.id);
    return {
      id: entry.id,
      icon: entry.icon,
      label: entry.label,
      searchKey: `${entry.id.toLowerCase()} ${spaced.toLowerCase()} ${entry.label.toLowerCase()}`,
    };
  }),
  ...ALL_TAGS.filter((t) => t.id !== 'other').map((t) => ({
    id: `Tag_${t.id}`,
    icon: t.icon,
    label: t.en,
    searchKey: `${t.en.toLowerCase()} ${t.id.toLowerCase()}`,
  })),
];

const seenCuratedNormalized = new Set<string>(
  CURATED_ICON_OPTIONS.map((o) => o.id.replace(/Icon$/i, '').toLowerCase())
);

export const ALL_TAG_ICONS: ReadonlyArray<TagIconOption> = [
  ...CURATED_ICON_OPTIONS,
  ...SOLAR_ICON_CATALOG.filter((entry) => {
    const base = entry.id.replace(/Icon$/i, '').toLowerCase();
    return !seenCuratedNormalized.has(base);
  }).map((entry) => ({
    id: entry.id,
    icon: HashtagCircleIcon,
    label: entry.label,
    searchKey: entry.searchKey,
  })),
];

export function getCustomTagIconComponent(iconName?: string | null): DynamicSolarComponent {
  if (iconName) {
    if (CUSTOM_TAG_ICON_MAP[iconName]) {
      return CUSTOM_TAG_ICON_MAP[iconName];
    }
    const lower = iconName.toLowerCase();
    if (CUSTOM_TAG_ICON_MAP[lower]) {
      return CUSTOM_TAG_ICON_MAP[lower];
    }
  }
  return HashtagCircleIcon;
}

export const CUSTOM_TAG_COLORS = [
  '#059669',
  '#3B82F6',
  '#F97316',
  '#EC4899',
  '#8B5CF6',
  '#EF4444',
  '#06B6D4',
  '#F59E0B',
  '#6366F1',
  '#14B8A6',
];

export const DEFAULT_TAG_CONFIG: UserTagConfig = {
  disabledDueTags: [],
  disabledPaymentTags: [],
  sharedDefaultTags: [],
  customTags: [],
};

const EXPENSE_DEFAULT_MAP: Record<string, TagMeta> = {};
EXPENSE_TAGS.forEach(t => { EXPENSE_DEFAULT_MAP[t.id] = t; });

const PAYMENT_DEFAULT_MAP: Record<string, TagMeta> = {};
PAYMENT_TAGS.forEach(t => { PAYMENT_DEFAULT_MAP[t.id] = t; });

const COMBINED_DEFAULT_MAP: Record<string, TagMeta> = {
  ...EXPENSE_DEFAULT_MAP,
  ...PAYMENT_DEFAULT_MAP,
};

let currentTagConfig: UserTagConfig = DEFAULT_TAG_CONFIG;
let customDueMap: Record<string, TagMeta> = {};
let customPaymentMap: Record<string, TagMeta> = {};

function customDefToMeta(def: CustomTagDefinition): TagMeta {
  return {
    id: def.id,
    en: def.name,
    bn: def.name,
    shortDescEn: def.name,
    shortDescBn: def.name,
    icon: getCustomTagIconComponent(def.iconName),
    iconName: def.iconName || undefined,
    color: def.color || '#059669',
    isCustom: true,
    logoDataUrl: def.logoDataUrl || null,
    imageOnly: Boolean(def.imageOnly && def.logoDataUrl),
    shared: Boolean(def.shared),
    enabled: Boolean(def.enabled),
    type: def.type,
  };
}

function isSafeLogoDataUrl(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  if (val.length === 0 || val.length > 52000) return false;
  return /^data:image\/(webp|png|jpeg|jpg);base64,[A-Za-z0-9+/=]+$/i.test(val);
}

export function sanitizeTagConfig(raw?: Partial<UserTagConfig> | null): UserTagConfig {
  const rawDisabledDue = Array.isArray(raw?.disabledDueTags) ? raw!.disabledDueTags : [];
  const rawDisabledPayment = Array.isArray(raw?.disabledPaymentTags) ? raw!.disabledPaymentTags : [];
  const rawSharedDefaults = Array.isArray(raw?.sharedDefaultTags) ? raw!.sharedDefaultTags : [];
  const rawCustom = Array.isArray(raw?.customTags) ? raw!.customTags : [];

  const disabledDueTags = Array.from(
    new Set(
      rawDisabledDue
        .map((id) => String(id || '').toLowerCase().trim())
        .filter((id) => Boolean(EXPENSE_DEFAULT_MAP[id]))
    )
  );

  const disabledPaymentTags = Array.from(
    new Set(
      rawDisabledPayment
        .map((id) => String(id || '').toLowerCase().trim())
        .filter((id) => Boolean(PAYMENT_DEFAULT_MAP[id]))
    )
  );

  const sharedDefaultTags = Array.from(
    new Set(
      rawSharedDefaults
        .map((id) => String(id || '').toLowerCase().trim())
        .filter((id) => id !== 'other' && Boolean(COMBINED_DEFAULT_MAP[id]))
    )
  );

  const maxCustomDue = Math.max(0, TAG_LIMITS.due.maxTotal - TAG_LIMITS.due.defaultCount);
  const maxCustomPayment = Math.max(0, TAG_LIMITS.payment.maxTotal - TAG_LIMITS.payment.defaultCount);

  const seenIds = new Set<string>();
  const dueCustoms: CustomTagDefinition[] = [];
  const paymentCustoms: CustomTagDefinition[] = [];

  for (const item of rawCustom) {
    if (!item || typeof item !== 'object') continue;
    const type: 'due' | 'payment' = item.type === 'payment' ? 'payment' : 'due';
    const id = String(item.id || '').trim();
    const name = String(item.name || '').trim().slice(0, 32);
    if (!id || !name || seenIds.has(id.toLowerCase())) continue;
    seenIds.add(id.toLowerCase());

    const safeLogo = isSafeLogoDataUrl(item.logoDataUrl) ? item.logoDataUrl : null;
    const rawIconName = typeof item.iconName === 'string' ? item.iconName.trim() : '';
    const safeIconName = rawIconName || null;
    const color =
      typeof item.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(item.color.trim())
        ? item.color.trim()
        : '#059669';

    const cleaned: CustomTagDefinition = {
      id,
      type,
      name,
      color,
      iconName: safeIconName,
      logoDataUrl: safeLogo,
      imageOnly: Boolean(item.imageOnly && safeLogo),
      shared: Boolean(item.shared),
      enabled: item.enabled !== false,
      createdAt: item.createdAt || undefined,
      updatedAt: item.updatedAt || undefined,
    };

    if (type === 'due' && dueCustoms.length < maxCustomDue) {
      dueCustoms.push(cleaned);
    } else if (type === 'payment' && paymentCustoms.length < maxCustomPayment) {
      paymentCustoms.push(cleaned);
    }
  }

  // Enforce enabled cap per category cleanly (disable overflow if corrupted/legacy payload exceeds cap)
  const enforceEnabledCap = (
    defaults: TagMeta[],
    disabledIds: string[],
    customs: CustomTagDefinition[],
    maxEnabled: number
  ) => {
    const disabledSet = new Set(disabledIds);
    const enabledDefaultCount = defaults.filter((d) => !disabledSet.has(d.id)).length;
    let remainingSlots = Math.max(0, maxEnabled - enabledDefaultCount);
    return customs.map((c) => {
      if (!c.enabled) return c;
      if (remainingSlots > 0) {
        remainingSlots -= 1;
        return c;
      }
      return { ...c, enabled: false };
    });
  };

  const finalDueCustoms = enforceEnabledCap(
    EXPENSE_TAGS,
    disabledDueTags,
    dueCustoms,
    TAG_LIMITS.due.maxEnabled
  );
  const finalPaymentCustoms = enforceEnabledCap(
    PAYMENT_TAGS,
    disabledPaymentTags,
    paymentCustoms,
    TAG_LIMITS.payment.maxEnabled
  );

  return {
    disabledDueTags,
    disabledPaymentTags,
    sharedDefaultTags,
    customTags: [...finalDueCustoms, ...finalPaymentCustoms],
    updatedAt: typeof raw?.updatedAt === 'string' ? raw.updatedAt : undefined,
  };
}

function rebuildCustomMaps(config: UserTagConfig) {
  const nextDue: Record<string, TagMeta> = {};
  const nextPay: Record<string, TagMeta> = {};
  config.customTags.forEach((def) => {
    const meta = customDefToMeta(def);
    if (def.type === 'due') {
      nextDue[def.id.toLowerCase()] = meta;
    } else {
      nextPay[def.id.toLowerCase()] = meta;
    }
  });
  customDueMap = nextDue;
  customPaymentMap = nextPay;
}

export function getUserTagConfig(): UserTagConfig {
  return currentTagConfig;
}

export function setUserTagConfigState(nextConfig?: Partial<UserTagConfig> | null): UserTagConfig {
  const sanitized = sanitizeTagConfig(nextConfig);
  currentTagConfig = sanitized;
  rebuildCustomMaps(sanitized);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('tag-config-changed', { detail: sanitized }));
  }
  return sanitized;
}

export function resetUserTagConfigState(): void {
  currentTagConfig = DEFAULT_TAG_CONFIG;
  customDueMap = {};
  customPaymentMap = {};
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('tag-config-changed', { detail: DEFAULT_TAG_CONFIG }));
  }
}

export function useTagConfig(): UserTagConfig {
  const [config, setConfig] = React.useState<UserTagConfig>(() => getUserTagConfig());
  React.useEffect(() => {
    const sync = () => setConfig(getUserTagConfig());
    sync();
    window.addEventListener('tag-config-changed', sync);
    return () => window.removeEventListener('tag-config-changed', sync);
  }, []);
  return config;
}

export function getTagCounts(config: UserTagConfig, type: 'due' | 'payment') {
  const defaults = type === 'due' ? EXPENSE_TAGS : PAYMENT_TAGS;
  const limits = TAG_LIMITS[type];
  const disabledSet = new Set(
    (type === 'due' ? config.disabledDueTags : config.disabledPaymentTags).map((id) => id.toLowerCase())
  );
  const customList = config.customTags.filter((c) => c.type === type);
  const enabledDefaultCount = defaults.filter((d) => !disabledSet.has(d.id)).length;
  const enabledCustomCount = customList.filter((c) => c.enabled).length;
  return {
    enabledDefaultCount,
    enabledCustomCount,
    enabledCount: enabledDefaultCount + enabledCustomCount,
    totalCount: defaults.length + customList.length,
    customCount: customList.length,
    maxEnabled: limits.maxEnabled,
    maxTotal: limits.maxTotal,
  };
}

export function isTagDisabled(tagId?: string | null, type?: 'due' | 'payment'): boolean {
  if (!tagId) return false;
  const normalized = tagId.toLowerCase().trim();
  if (!normalized) return false;

  const isDueDefaultDisabled = currentTagConfig.disabledDueTags.some(
    (id) => id.toLowerCase() === normalized
  );
  const isPaymentDefaultDisabled = currentTagConfig.disabledPaymentTags.some(
    (id) => id.toLowerCase() === normalized
  );

  const customDue = customDueMap[normalized];
  const customPayment = customPaymentMap[normalized];

  if (type === 'due') {
    if (customDue) return !customDue.enabled;
    if (EXPENSE_DEFAULT_MAP[normalized]) return isDueDefaultDisabled;
    if (customPayment) return !customPayment.enabled;
    if (PAYMENT_DEFAULT_MAP[normalized]) return isPaymentDefaultDisabled;
    return false;
  }
  if (type === 'payment') {
    if (customPayment) return !customPayment.enabled;
    if (PAYMENT_DEFAULT_MAP[normalized]) return isPaymentDefaultDisabled;
    if (customDue) return !customDue.enabled;
    if (EXPENSE_DEFAULT_MAP[normalized]) return isDueDefaultDisabled;
    return false;
  }
  if (customDue) return !customDue.enabled;
  if (customPayment) return !customPayment.enabled;
  if (EXPENSE_DEFAULT_MAP[normalized]) return isDueDefaultDisabled;
  if (PAYMENT_DEFAULT_MAP[normalized]) return isPaymentDefaultDisabled;
  return false;
}

export function getTagMeta(tagId?: string | null, type?: 'due' | 'payment'): TagMeta | null {
  if (!tagId) return null;
  const normalized = tagId.toLowerCase().trim();
  if (!normalized) return null;

  if (type === 'due') {
    return customDueMap[normalized] || EXPENSE_DEFAULT_MAP[normalized] || customPaymentMap[normalized] || PAYMENT_DEFAULT_MAP[normalized] || null;
  }
  if (type === 'payment') {
    return customPaymentMap[normalized] || PAYMENT_DEFAULT_MAP[normalized] || customDueMap[normalized] || EXPENSE_DEFAULT_MAP[normalized] || null;
  }
  return (
    customDueMap[normalized] ||
    customPaymentMap[normalized] ||
    COMBINED_DEFAULT_MAP[normalized] ||
    null
  );
}

export function getTagDefaultDescription(tagId: string, lang: Language, type?: 'due' | 'payment'): string {
  const meta = getTagMeta(tagId, type);
  if (!meta) return '';
  return lang === 'bn' ? meta.shortDescBn : meta.shortDescEn;
}

export function recordTagUsage(tagId: string): void {
  if (typeof window === 'undefined' || !tagId) return;
  try {
    const raw = localStorage.getItem('easy_due_tag_usage_counts');
    const map: Record<string, number> = raw ? JSON.parse(raw) : {};
    const norm = tagId.toLowerCase().trim();
    map[norm] = (map[norm] || 0) + 1;
    localStorage.setItem('easy_due_tag_usage_counts', JSON.stringify(map));
  } catch {}
}

export function getTagUsageCounts(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem('easy_due_tag_usage_counts');
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function getSortedTags(
  type: 'due' | 'payment',
  transactions: Transaction[] = [],
  config: UserTagConfig = currentTagConfig
): TagMeta[] {
  const defaults = type === 'due' ? EXPENSE_TAGS : PAYMENT_TAGS;
  const oppositeDefaults = type === 'due' ? PAYMENT_TAGS : EXPENSE_TAGS;
  const ownDisabledSet = new Set(
    (type === 'due' ? config.disabledDueTags : config.disabledPaymentTags).map((id) => id.toLowerCase())
  );
  const oppositeDisabledSet = new Set(
    (type === 'due' ? config.disabledPaymentTags : config.disabledDueTags).map((id) => id.toLowerCase())
  );
  const sharedDefaultSet = new Set(
    (config.sharedDefaultTags || []).map((id) => id.toLowerCase())
  );

  const enabledDefaults = defaults.filter((d) => !ownDisabledSet.has(d.id.toLowerCase()));
  const enabledCustoms = config.customTags
    .filter((c) => c.type === type && c.enabled)
    .map(customDefToMeta);

  const ownPrimaryList = [...enabledDefaults, ...enabledCustoms].slice(0, TAG_LIMITS[type].maxEnabled);
  const seenIds = new Set(ownPrimaryList.map((t) => t.id.toLowerCase()));

  const sharedCustoms = config.customTags
    .filter((c) => c.type !== type && c.shared && c.enabled && !seenIds.has(c.id.toLowerCase()))
    .map(customDefToMeta);
  sharedCustoms.forEach((t) => seenIds.add(t.id.toLowerCase()));

  const sharedDefaults = oppositeDefaults.filter(
    (d) =>
      d.id !== 'other' &&
      sharedDefaultSet.has(d.id.toLowerCase()) &&
      !oppositeDisabledSet.has(d.id.toLowerCase()) &&
      !seenIds.has(d.id.toLowerCase())
  );

  const activeList = [...ownPrimaryList, ...sharedCustoms, ...sharedDefaults];
  const countMap: Record<string, number> = { ...getTagUsageCounts() };

  transactions.forEach((tx) => {
    if (tx.type === type && tx.tag) {
      const normalized = tx.tag.toLowerCase().trim();
      countMap[normalized] = (countMap[normalized] || 0) + 1;
    }
  });

  return activeList.sort((a, b) => {
    const countA = countMap[a.id.toLowerCase()] || 0;
    const countB = countMap[b.id.toLowerCase()] || 0;
    if (countB !== countA) return countB - countA;
    return 0;
  });
}

export interface OptimizedTagLogoResult {
  dataUrl: string;
  width: number;
  height: number;
  byteSize: number;
  dominantColor: string | null;
}

const MAX_RAW_TAG_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_TAG_DATAURL_CHARS = 38000; // ~28 KB base64 image payload per logo

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0').toUpperCase())
      .join('')
  );
}

function extractDominantAccentColor(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): string | null {
  try {
    const data = ctx.getImageData(0, 0, width, height).data;
    const vibrantBuckets = new Map<number, { rSum: number; gSum: number; bSum: number; weight: number }>();
    const fallbackBuckets = new Map<number, { rSum: number; gSum: number; bSum: number; weight: number }>();

    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 128) continue;

      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const delta = max - min;
      const lum = (max + min) / 510; // 0..1
      const sat = delta === 0 ? 0 : delta / (255 - Math.abs(max + min - 255) || 1);

      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      const alphaWeight = a / 255;

      // Prefer vivid brand accents (avoid near-white backgrounds & near-black outlines)
      if (sat >= 0.22 && lum >= 0.14 && lum <= 0.86) {
        const w = alphaWeight * (0.4 + sat * 1.8);
        const existing = vibrantBuckets.get(key);
        if (existing) {
          existing.rSum += r * w;
          existing.gSum += g * w;
          existing.bSum += b * w;
          existing.weight += w;
        } else {
          vibrantBuckets.set(key, { rSum: r * w, gSum: g * w, bSum: b * w, weight: w });
        }
      } else if (!(r > 240 && g > 240 && b > 240)) {
        const w = alphaWeight;
        const existing = fallbackBuckets.get(key);
        if (existing) {
          existing.rSum += r * w;
          existing.gSum += g * w;
          existing.bSum += b * w;
          existing.weight += w;
        } else {
          fallbackBuckets.set(key, { rSum: r * w, gSum: g * w, bSum: b * w, weight: w });
        }
      }
    }

    const pickTop = (buckets: Map<number, { rSum: number; gSum: number; bSum: number; weight: number }>) => {
      let best: { rSum: number; gSum: number; bSum: number; weight: number } | null = null;
      for (const bkt of buckets.values()) {
        if (!best || bkt.weight > best.weight) best = bkt;
      }
      if (!best || best.weight <= 0) return null;
      return rgbToHex(best.rSum / best.weight, best.gSum / best.weight, best.bSum / best.weight);
    };

    return pickTop(vibrantBuckets) || pickTop(fallbackBuckets);
  } catch {
    return null;
  }
}

async function loadImageSourceFromFile(file: File): Promise<{
  source: ImageBitmap | HTMLImageElement;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => {
          try { bitmap.close(); } catch {}
        },
      };
    } catch {
      // Fallback to HTMLImageElement below
    }
  }

  return await new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(url),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('INVALID_IMAGE'));
    };
    img.src = url;
  });
}

export async function optimizeTagLogoImage(file: File): Promise<OptimizedTagLogoResult> {
  const preparedFile = await prepareImageFileForBrowser(file, MAX_RAW_TAG_IMAGE_BYTES);
  const loaded = await loadImageSourceFromFile(preparedFile);
  const canvas = document.createElement('canvas');
  try {
    const srcW = Math.max(1, loaded.width);
    const srcH = Math.max(1, loaded.height);
    const colorState: { current: string | null; extracted: boolean } = {
      current: null,
      extracted: false,
    };

    const renderAtMaxEdge = (maxEdge: number, mime: string, quality?: number): { dataUrl: string; w: number; h: number } | null => {
      const scale = Math.min(1, maxEdge / Math.max(srcW, srcH));
      const targetW = Math.max(16, Math.round(srcW * scale));
      const targetH = Math.max(16, Math.round(srcH * scale));
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d', { alpha: true });
      if (!ctx) return null;
      ctx.clearRect(0, 0, targetW, targetH);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(loaded.source, 0, 0, targetW, targetH);
      if (!colorState.extracted) {
        colorState.extracted = true;
        colorState.current = extractDominantAccentColor(ctx, targetW, targetH);
      }
      const dataUrl = quality !== undefined ? canvas.toDataURL(mime, quality) : canvas.toDataURL(mime);
      if (!dataUrl || !dataUrl.startsWith(`data:${mime}`)) return null;
      return { dataUrl, w: targetW, h: targetH };
    };

    const attempts: Array<{ maxEdge: number; mime: string; quality?: number }> = [
      { maxEdge: 96, mime: 'image/webp', quality: 0.86 },
      { maxEdge: 96, mime: 'image/webp', quality: 0.72 },
      { maxEdge: 96, mime: 'image/webp', quality: 0.56 },
      { maxEdge: 72, mime: 'image/webp', quality: 0.68 },
      { maxEdge: 56, mime: 'image/webp', quality: 0.6 },
      { maxEdge: 72, mime: 'image/png' },
      { maxEdge: 48, mime: 'image/png' },
    ];

    let best: { dataUrl: string; w: number; h: number } | null = null;
    for (const attempt of attempts) {
      const res = renderAtMaxEdge(attempt.maxEdge, attempt.mime, attempt.quality);
      if (!res) continue;
      if (!best || res.dataUrl.length < best.dataUrl.length) {
        best = res;
      }
      if (res.dataUrl.length <= MAX_TAG_DATAURL_CHARS) {
        const base64Part = res.dataUrl.split(',')[1] || '';
        const byteSize = Math.round((base64Part.length * 3) / 4);
        return {
          dataUrl: res.dataUrl,
          width: res.w,
          height: res.h,
          byteSize,
          dominantColor: colorState.current,
        };
      }
    }

    if (best && best.dataUrl.length <= 48000) {
      const base64Part = best.dataUrl.split(',')[1] || '';
      return {
        dataUrl: best.dataUrl,
        width: best.w,
        height: best.h,
        byteSize: Math.round((base64Part.length * 3) / 4),
        dominantColor: colorState.current,
      };
    }

    throw new Error('OUTPUT_TOO_LARGE');
  } finally {
    loaded.cleanup();
    canvas.width = 0;
    canvas.height = 0;
  }
}

export interface TagIconProps {
  tag?: string | null;
  customIcon?: string | null;
  type?: 'due' | 'payment';
  className?: string;
  style?: React.CSSProperties;
}

export const TagIcon: React.FC<TagIconProps> = ({
  tag,
  customIcon,
  type = 'due',
  className = 'w-4 h-4',
  style,
}) => {
  useTagConfig();
  const meta = getTagMeta(tag, type);
  const disabled = isTagDisabled(tag, type);
  const defaultFallback = type === 'due' ? ArrowRightUpIcon : ArrowLeftDownIcon;
  const resolvedCustom = useSolarIconComponent(customIcon || meta?.iconName, meta?.icon || defaultFallback);

  if (customIcon) {
    return resolvedCustom
      ? <SolarIcon icon={resolvedCustom} className={className} style={style} />
      : <span aria-hidden="true" className={`${className} inline-block rounded-full bg-current opacity-20 animate-pulse shrink-0`} style={style} />;
  }

  if (meta && meta.enabled !== false && !disabled) {
    if (meta.logoDataUrl) {
      return (
        <img
          src={meta.logoDataUrl}
          alt={meta.en}
          className={`${className} object-contain rounded-sm`}
          style={style}
          draggable={false}
        />
      );
    }
    const IconComp = meta.iconName ? (resolvedCustom || meta.icon) : meta.icon;
    return <SolarIcon icon={IconComp} className={className} style={style} />;
  }
  if (type === 'due') {
    return <SolarIcon icon={ArrowRightUpIcon} className={className} style={style} />;
  }
  return <SolarIcon icon={ArrowLeftDownIcon} className={className} style={style} />;
};

export function useHorizontalDragWheelScroll(
  containerRef: React.RefObject<HTMLDivElement | null>,
  depKey?: unknown
) {
  const [scrollEdges, setScrollEdges] = React.useState<{ left: boolean; right: boolean }>({
    left: false,
    right: false,
  });
  const [isDragging, setIsDragging] = React.useState(false);
  const dragStateRef = React.useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startScrollLeft: number;
  }>({
    active: false,
    moved: false,
    startX: 0,
    startScrollLeft: 0,
  });
  const suppressClickRef = React.useRef(false);

  const updateEdges = React.useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    const left = el.scrollLeft > 4;
    const right = maxScroll > 4 && el.scrollLeft < maxScroll - 4;
    setScrollEdges((prev) =>
      prev.left === left && prev.right === right ? prev : { left, right }
    );
  }, [containerRef]);

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    updateEdges();

    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth + 1) return;
      const absY = Math.abs(e.deltaY);
      const absX = Math.abs(e.deltaX);
      if (absY === 0 && absX === 0) return;
      const lineStep = e.deltaMode === 1 ? 28 : e.deltaMode === 2 ? el.clientWidth * 0.85 : 1;
      const delta = absY > absX ? e.deltaY * lineStep : e.deltaX * lineStep;
      if (delta !== 0) {
        e.preventDefault();
        e.stopPropagation();
        el.scrollLeft += delta;
      }
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('scroll', updateEdges, { passive: true });
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(updateEdges);
      ro.observe(el);
    }

    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('scroll', updateEdges);
      ro?.disconnect();
    };
  }, [containerRef, updateEdges, depKey]);

  const onPointerDown = React.useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      const el = containerRef.current;
      if (!el || el.scrollWidth <= el.clientWidth + 1) return;
      dragStateRef.current = {
        active: true,
        moved: false,
        startX: e.clientX,
        startScrollLeft: el.scrollLeft,
      };
      suppressClickRef.current = false;
    },
    [containerRef]
  );

  const onPointerMove = React.useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const state = dragStateRef.current;
      if (!state.active) return;
      const el = containerRef.current;
      if (!el) return;
      const dx = e.clientX - state.startX;
      if (!state.moved && Math.abs(dx) > 5) {
        state.moved = true;
        suppressClickRef.current = true;
        setIsDragging(true);
        try {
          el.setPointerCapture(e.pointerId);
        } catch {}
      }
      if (state.moved) {
        el.scrollLeft = state.startScrollLeft - dx;
      }
    },
    [containerRef]
  );

  const finishDrag = React.useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const state = dragStateRef.current;
      if (!state.active) return;
      const wasMoved = state.moved;
      state.active = false;
      state.moved = false;
      setIsDragging(false);
      const el = containerRef.current;
      if (el) {
        try {
          if (el.hasPointerCapture(e.pointerId)) {
            el.releasePointerCapture(e.pointerId);
          }
        } catch {}
      }
      if (wasMoved) {
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 0);
      }
    },
    [containerRef]
  );

  const onClickCapture = React.useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (suppressClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
      suppressClickRef.current = false;
    }
  }, []);

  const scrollByStep = React.useCallback(
    (dir: -1 | 1) => {
      const el = containerRef.current;
      if (!el) return;
      const step = Math.max(140, Math.round(el.clientWidth * 0.65));
      el.scrollBy({ left: dir * step, behavior: 'smooth' });
    },
    [containerRef]
  );

  return {
    scrollEdges,
    isDragging,
    scrollByStep,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: finishDrag,
      onPointerCancel: finishDrag,
      onClickCapture,
    },
  };
}

const TAG_SUGGESTION_KEYWORDS: Record<string, string[]> = {
  // Due / expense categories
  food: ['food', 'lunch', 'dinner', 'breakfast', 'meal', 'tea', 'coffee', 'snack', 'biryani', 'grocery', 'groceries', 'rice', 'fish', 'meat', 'fruit', 'vegetable', 'hotel', 'restaurant', 'cafe', 'খাবার', 'নাস্তা', 'চা', 'কফি', 'ভাত', 'মাছ', 'মাংস', 'বাজার', 'মুদি', 'রেস্তোরাঁ', 'খাদ্য'],
  transport: ['uber', 'pathao', 'cng', 'rickshaw', 'bus', 'train', 'fuel', 'petrol', 'octane', 'diesel', 'gas', 'toll', 'parking', 'ride', 'fare', 'taxi', 'auto', 'bike', 'car', 'ভাড়া', 'যাতায়াত', 'গাড়ি', 'বাস', 'রিকশা', 'সিএনজি', 'পাঠাও', 'উবার', 'তেল', 'জ্বালানি'],
  housing: ['rent', 'house', 'flat', 'room', 'apartment', 'home', 'service charge', 'maintenance', 'repair', 'plumber', 'electrician', 'বাসা', 'বাড়ি', 'ভাড়া', 'ফ্ল্যাট', 'রুম', 'মেইনটেন্যান্স'],
  health: ['doctor', 'medicine', 'pharmacy', 'hospital', 'clinic', 'checkup', 'medical', 'dental', 'health', 'xray', 'lab', 'ঔষধ', 'ওষুধ', 'ডাক্তার', 'হাসপাতাল', 'ক্লিনিক', 'চিকিৎসা', 'ফার্মেসি', 'টেস্ট'],
  personal: ['salon', 'haircut', 'barber', 'gym', 'personal', 'care', 'laundry', 'tailor', 'লন্ড্রি', 'ব্যক্তিগত', 'সেলুন'],
  shopping: ['daraz', 'shop', 'shopping', 'shirt', 'pant', 'shoe', 'dress', 'cloth', 'bag', 'aarong', 'ecstasy', 'bata', 'apex', 'mall', 'order', 'কেনাকাটা', 'শপিং', 'দারাজ', 'জামা', 'জুতা', 'পোশাক', 'ব্যাগ', 'আড়ং'],
  education: ['school', 'college', 'university', 'tuition', 'exam', 'book', 'books', 'pen', 'course', 'coaching', 'fee', 'টিউশন', 'বই', 'খাতা', 'স্কুল', 'কলেজ', 'ফি', 'কোচিং', 'পরীক্ষা', 'শিক্ষা'],
  bills: ['bill', 'electric', 'electricity', 'desco', 'dpdc', 'nesco', 'wasa', 'water', 'gas bill', 'titas', 'internet', 'wifi', 'broadband', 'recharge', 'utility', 'বিদ্যুৎ', 'পানি', 'গ্যাস', 'ইন্টারনেট', 'ওয়াইফাই', 'ওয়াইফাই', 'বিল', 'রিচার্জ'],
  finance: ['loan', 'emi', 'installment', 'interest', 'tax', 'vat', 'insurance', 'dps', 'kisti', 'কিস্তি', 'লোন', 'ঋণ', 'ইএমআই', 'ট্যাক্স'],
  gifts: ['gift', 'present', 'eid', 'salami', 'birthday', 'wedding', 'anniversary', 'cake', 'flower', 'উপহার', 'গিফট', 'সালামি', 'ঈদ', 'জন্মদিন', 'বিয়ে', 'কেক'],
  travel: ['travel', 'trip', 'tour', 'flight', 'ticket', 'air', 'resort', 'sylhet', 'sajek', 'visa', 'passport', 'ভ্রমণ', 'ট্যুর', 'টিকিট', 'রিসোর্ট', 'ফ্লাইট'],
  family: ['family', 'mom', 'dad', 'mother', 'father', 'sister', 'brother', 'wife', 'kid', 'kids', 'baby', 'মা', 'বাবা', 'পরিবার', 'বাচ্চা', 'ভাই', 'বোন'],
  pets: ['pet', 'cat', 'dog', 'vet', 'litter', 'পোষা', 'বিড়াল', 'কুকুর'],
  // Payment methods
  cash: ['cash', 'hand', 'নগদ', 'ক্যাশ', 'হাতে'],
  card: ['card', 'visa', 'mastercard', 'amex', 'debit', 'credit', 'pos', 'কার্ড', 'ভিসা', 'মাস্টারকার্ড'],
  mobile: ['bkash', 'nagad', 'rocket', 'upay', 'tap', 'cellfin', 'mfs', 'mobile', 'বিকাশ', 'নগদ', 'রকেট', 'উপায়', 'সেলফিন', 'মোবাইল'],
  bank: ['bank', 'npsb', 'beftn', 'rtgs', 'eft', 'cheque', 'check', 'deposit', 'brac', 'city', 'ebl', 'dbbl', 'mtb', 'ibl', 'prime', 'ucb', 'ব্যাংক', 'চেক', 'ডিপোজিট', 'ট্রান্সফার'],
  online: ['online', 'sslcommerz', 'portwallet', 'ibanking', 'app', 'অনলাইন', 'পেমেন্ট', 'অ্যাপ'],
};

function matchesKeyword(raw: string, tokens: string[], keyword: string): boolean {
  const kw = keyword.trim().toLowerCase();
  if (kw.length < 2) return false;
  // Use exact token matching for short ASCII keywords so 'car' does not match 'card'
  if (/^[a-z0-9]+$/.test(kw) && kw.length <= 4) {
    return tokens.includes(kw);
  }
  return raw.includes(kw);
}

/** Silently suggests the most likely tag from the description text without disrupting input. */
export function suggestTagFromDescription(
  description: string | undefined,
  type: 'due' | 'payment',
  tagConfig?: UserTagConfig,
  transactions: Transaction[] = []
): TagMeta | null {
  const raw = (description || '').trim().toLowerCase();
  if (raw.length < 2) return null;

  const config = tagConfig ?? currentTagConfig;
  const enabledTags = getSortedTags(type, transactions, config);
  if (enabledTags.length === 0) return null;

  const tokens = raw.split(/[\s,./()\-:;+|]+/).filter(Boolean);

  // 1. Direct match against custom/default tag names (prioritize custom tags)
  const sortedForMatch = [...enabledTags].sort((a, b) => Number(Boolean(b.isCustom)) - Number(Boolean(a.isCustom)));
  for (const tag of sortedForMatch) {
    if (tag.id === 'other') continue;
    const candidates = [tag.en, tag.bn, tag.shortDescEn, tag.shortDescBn];
    if (candidates.some((label) => label && matchesKeyword(raw, tokens, label))) {
      return tag;
    }
  }

  // 2. Match built-in bilingual keyword dictionary
  for (const tag of enabledTags) {
    const keywords = TAG_SUGGESTION_KEYWORDS[tag.id];
    if (keywords && keywords.some((kw) => matchesKeyword(raw, tokens, kw))) {
      return tag;
    }
  }

  // 3. Fallback: match previous tagged entries of the same type with overlapping words
  if (tokens.some((t) => t.length >= 3)) {
    const validIds = new Set(enabledTags.map((t) => t.id));
    for (const tx of transactions) {
      if (tx.type !== type || !tx.tag || !validIds.has(tx.tag) || !tx.description) continue;
      const prevTokens = tx.description.toLowerCase().split(/[\s,./()\-:;+|]+/).filter((t) => t.length >= 3);
      if (prevTokens.some((pt) => tokens.includes(pt))) {
        return enabledTags.find((t) => t.id === tx.tag) ?? null;
      }
    }
  }

  return null;
}

interface TagPickerBarProps {
  type: 'due' | 'payment';
  selectedTag: string | null;
  onSelectTag: (tagId: string | null) => void;
  selectedCustomIcon?: string | null;
  onSelectCustomIcon?: (iconId: string | null) => void;
  description?: string;
  transactions?: Transaction[];
  lang: Language;
  className?: string;
  softTone?: boolean;
}

export const TagPickerBar: React.FC<TagPickerBarProps> = ({
  type,
  selectedTag,
  onSelectTag,
  selectedCustomIcon = null,
  onSelectCustomIcon,
  description = '',
  transactions = [],
  lang,
  className = '',
  softTone = false,
}) => {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const tagConfig = useTagConfig();

  // Strictly sort by most-used counts; never jump selected tag to front or shuffle mid-interaction
  const sortedTags = React.useMemo(
    () => getSortedTags(type, transactions, tagConfig),
    [type, transactions, tagConfig]
  );

  React.useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollLeft = 0;
    }
  }, [type]);

  const rawQuery = description.trim();
  const hasSearchQuery = rawQuery.length >= 2;
  const [isSuggestingIcons, setIsSuggestingIcons] = React.useState(false);

  const matchedTags = React.useMemo(() => {
    if (!hasSearchQuery) return [];
    const lower = rawQuery.toLowerCase();
    const tokens = lower.split(/[\s,./()\-:;+|]+/).filter((t) => t.length >= 2);
    const activeTokens = tokens.length > 0 ? tokens : [lower];

    const matchesToken = (tagItem: TagMeta, tok: string) => {
      const fields = [tagItem.id, tagItem.en, tagItem.bn, tagItem.shortDescEn, tagItem.shortDescBn];
      if (fields.some((f) => f && f.toLowerCase().includes(tok))) return true;
      const kws = TAG_SUGGESTION_KEYWORDS[tagItem.id];
      return Boolean(kws && kws.some((kw) => kw.toLowerCase().includes(tok)));
    };

    // Progressive shrinking search: as more words are typed, narrow to tags matching ALL typed tokens
    const allTokensMatched = sortedTags.filter((tagItem) =>
      activeTokens.every((tok) => matchesToken(tagItem, tok))
    );
    if (allTokensMatched.length > 0) return allTokensMatched;

    // Fallback when user adds descriptive trailing words (e.g. "coffee morning") — rank by token hits
    const scoredTags = sortedTags
      .map((tagItem) => ({
        tagItem,
        hits: activeTokens.reduce((acc, tok) => acc + (matchesToken(tagItem, tok) ? 1 : 0), 0),
      }))
      .filter((entry) => entry.hits > 0)
      .sort((a, b) => b.hits - a.hits);

    if (scoredTags.length > 0) {
      const topHits = scoredTags[0].hits;
      return scoredTags.filter((e) => e.hits === topHits).map((e) => e.tagItem);
    }

    const txSuggested = suggestTagFromDescription(rawQuery, type, tagConfig, transactions);
    return txSuggested ? [txSuggested] : [];
  }, [hasSearchQuery, rawQuery, sortedTags, type, tagConfig, transactions]);

  const matchedNativeIcons = React.useMemo(() => {
    if (!hasSearchQuery || !onSelectCustomIcon) return [];
    return searchNativeSolarIcons(rawQuery, 6);
  }, [hasSearchQuery, rawQuery, onSelectCustomIcon]);

  React.useEffect(() => {
    if (!hasSearchQuery || !onSelectCustomIcon) {
      setIsSuggestingIcons(false);
      return;
    }
    setIsSuggestingIcons(true);
    let active = true;
    const ids = matchedNativeIcons.map((ic) => ic.id);
    const minDoneTimer = window.setTimeout(() => {
      if (active) setIsSuggestingIcons(false);
    }, 360);

    if (ids.length > 0) {
      void prefetchNativeSolarIcons(ids, 6).then(() => {
        if (active) {
          window.clearTimeout(minDoneTimer);
          setIsSuggestingIcons(false);
        }
      });
    }

    return () => {
      active = false;
      window.clearTimeout(minDoneTimer);
    };
  }, [hasSearchQuery, rawQuery, matchedNativeIcons, onSelectCustomIcon]);

  // Always shrink assign tags list once query is active so user never faces clutter while typing words
  const isFiltering = hasSearchQuery;
  const visibleTags = React.useMemo(() => {
    if (!isFiltering) return sortedTags;
    // Keep currently selected tag visible so user never loses active selection
    if (selectedTag && !matchedTags.some((t) => t.id === selectedTag)) {
      const sel = sortedTags.find((t) => t.id === selectedTag);
      return sel ? [sel, ...matchedTags] : matchedTags;
    }
    return matchedTags;
  }, [isFiltering, sortedTags, matchedTags, selectedTag]);

  const canonicalCustomIcon = getCanonicalSolarIconId(selectedCustomIcon);
  const pinnedCustomIconOption = React.useMemo(() => {
    if (!canonicalCustomIcon) return null;
    if (matchedNativeIcons.some((ic) => ic.id === canonicalCustomIcon)) return null;
    return {
      id: canonicalCustomIcon,
      slug: '',
      label: formatIconLabel(canonicalCustomIcon),
      searchKey: '',
    };
  }, [canonicalCustomIcon, matchedNativeIcons]);

  const { scrollEdges, isDragging, scrollByStep, handlers } = useHorizontalDragWheelScroll(
    containerRef,
    `${type}-${visibleTags.length}-${matchedNativeIcons.length}-${canonicalCustomIcon || ''}`
  );

  const activeMeta = selectedTag ? getTagMeta(selectedTag, type) : null;
  const activeTagIcon = useSolarIconComponent(activeMeta?.iconName, activeMeta?.icon || HashtagCircleIcon);

  return (
    <div className={`space-y-1.5 ${className}`}>
      <div className="flex items-center justify-between gap-2 px-0.5 min-h-[20px]">
        <span className={lang === 'bn' ? 'text-[11px] font-medium text-slate-500 dark:text-slate-400' : 'micro-mono-label font-medium'}>
          {lang === 'bn' ? 'ট্যাগ বা আইকন নির্বাচন করুন' : 'Assign Tag or Icon'}
        </span>
        {activeMeta ? (
          <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1">
            {activeMeta.logoDataUrl ? (
              <img
                src={activeMeta.logoDataUrl}
                alt={lang === 'bn' ? activeMeta.bn : activeMeta.en}
                className={activeMeta.imageOnly ? 'h-4 w-auto max-w-[44px] object-contain rounded-xs' : 'w-3.5 h-3.5 object-contain rounded-xs'}
                draggable={false}
              />
            ) : (
              <SolarIcon
                icon={activeMeta.iconName ? (activeTagIcon || activeMeta.icon) : activeMeta.icon}
                className="w-3 h-3"
                style={{ color: activeMeta.color }}
              />
            )}
            {!(activeMeta.imageOnly && activeMeta.logoDataUrl) && (
              <span>{lang === 'bn' ? activeMeta.bn : activeMeta.en}</span>
            )}
          </span>
        ) : canonicalCustomIcon ? (
          <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1">
            <LazySolarIcon iconId={canonicalCustomIcon} className="w-3 h-3" />
            <span>{formatIconLabel(canonicalCustomIcon)}</span>
          </span>
        ) : isSuggestingIcons ? (
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full border-[1.5px] border-current/25 border-t-current animate-spin inline-block" aria-hidden="true" />
            <span>{lang === 'bn' ? 'খোঁজা হচ্ছে...' : 'Suggesting...'}</span>
          </span>
        ) : null}
      </div>

      {/* Horizontally scrollable tag & live native-icon strip */}
      <div className="relative group/tagstrip">
        {scrollEdges.left && (
          <button
            type="button"
            tabIndex={-1}
            aria-label="Scroll tags left"
            onClick={() => scrollByStep(-1)}
            className="hidden sm:flex absolute left-0 top-1/2 -translate-y-1/2 z-10 w-6 h-6 rounded-full surface-glass-interactive border items-center justify-center text-slate-700 dark:text-slate-200 shadow-sm cursor-pointer transition-opacity"
          >
            <SolarIcon icon={AltArrowLeftIcon} className="w-3.5 h-3.5" />
          </button>
        )}

        <div
          ref={containerRef}
          {...handlers}
          className={`flex items-center gap-2 overflow-x-auto hide-scrollbar py-1.5 px-1 select-none whitespace-nowrap min-h-[42px] ${
            isDragging ? 'cursor-grabbing' : 'sm:cursor-grab'
          }`}
        >
          {isFiltering && visibleTags.length === 0 && matchedNativeIcons.length === 0 && !pinnedCustomIconOption && (
            <span className="text-xs text-slate-400 dark:text-slate-500 px-1.5">
              {isSuggestingIcons
                ? (lang === 'bn' ? 'সংশ্লিষ্ট ট্যাগ খোঁজা হচ্ছে...' : 'Finding matching tags & icons...')
                : (lang === 'bn' ? 'কোনো মিল পাওয়া যায়নি' : 'No matching tags or icons')}
            </span>
          )}
          {pinnedCustomIconOption && onSelectCustomIcon && (
            <button
              key={`pinned-icon-${pinnedCustomIconOption.id}`}
              type="button"
              onClick={() => onSelectCustomIcon(null)}
              className={`touch-press shrink-0 px-3.5 py-1.5 ${
                softTone ? 'rounded-xl' : 'rounded-full'
              } text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-all duration-150 ${
                softTone
                  ? 'bg-[var(--accent-subtle)] text-slate-950 dark:text-white border border-[var(--accent-subtle-border)]'
                  : 'sig-btn-surface sig-no-shadow border'
              }`}
              title={pinnedCustomIconOption.label}
            >
              <LazySolarIcon iconId={pinnedCustomIconOption.id} weight="Bold" className="w-3.5 h-3.5 shrink-0" />
              <span className="whitespace-nowrap">{pinnedCustomIconOption.label}</span>
            </button>
          )}

          {visibleTags.map((tagItem) => {
            const isSelected = selectedTag === tagItem.id;
            const tagName = lang === 'bn' ? tagItem.bn : tagItem.en;
            const isImageOnly = Boolean(tagItem.imageOnly && tagItem.logoDataUrl);

            return (
              <button
                key={tagItem.id}
                type="button"
                title={tagName}
                aria-label={tagName}
                onClick={() => {
                  if (!isSelected) recordTagUsage(tagItem.id);
                  onSelectTag(isSelected ? null : tagItem.id);
                  if (!isSelected && onSelectCustomIcon) {
                    onSelectCustomIcon(null);
                  }
                }}
                className={`touch-press shrink-0 ${isImageOnly ? 'px-3 py-1.5' : 'px-3.5 py-1.5'} ${
                  softTone ? 'rounded-xl' : 'rounded-full'
                } text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-all duration-150 ${
                  isSelected
                    ? softTone
                      ? 'bg-[var(--accent-subtle)] text-slate-950 dark:text-white border border-[var(--accent-subtle-border)] font-medium'
                      : 'sig-btn-surface sig-no-shadow border font-medium'
                    : softTone
                    ? 'bg-slate-900/[0.028] dark:bg-white/[0.04] border border-slate-900/[0.07] dark:border-white/[0.08] text-slate-700 dark:text-slate-300 hover:bg-slate-900/[0.055] dark:hover:bg-white/[0.07]'
                    : 'surface-subcard border text-slate-700 dark:text-slate-300 hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.06]'
                }`}
              >
                {tagItem.logoDataUrl ? (
                  <img
                    src={tagItem.logoDataUrl}
                    alt={tagName}
                    className={
                      isImageOnly
                        ? 'h-4 w-auto max-w-[52px] object-contain rounded-xs shrink-0'
                        : 'w-4 h-4 object-contain rounded-xs shrink-0'
                    }
                    draggable={false}
                  />
                ) : (
                  <LazySolarIcon
                    iconId={tagItem.iconName}
                    fallback={tagItem.icon}
                    weight={isSelected ? 'Bold' : undefined}
                    className="w-3.5 h-3.5 shrink-0"
                    style={{ color: isSelected && !softTone ? undefined : tagItem.color }}
                  />
                )}
                {!isImageOnly && (
                  <span className="whitespace-nowrap">{tagName}</span>
                )}
              </button>
            );
          })}

          {matchedNativeIcons.map((iconEntry) => {
            const isIconSelected = canonicalCustomIcon === iconEntry.id;
            return (
              <button
                key={`native-icon-${iconEntry.id}`}
                type="button"
                title={iconEntry.label}
                aria-label={`${lang === 'bn' ? 'আইকন ব্যবহার করুন:' : 'Use icon:'} ${iconEntry.label}`}
                onClick={() => {
                  if (!onSelectCustomIcon) return;
                  if (isIconSelected) {
                    onSelectCustomIcon(null);
                  } else {
                    onSelectTag(null);
                    onSelectCustomIcon(iconEntry.id);
                  }
                }}
                className={`touch-press shrink-0 px-3 py-1.5 ${
                  softTone ? 'rounded-xl' : 'rounded-full'
                } text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-all duration-150 ${
                  isIconSelected
                    ? softTone
                      ? 'bg-[var(--accent-subtle)] text-slate-950 dark:text-white border border-[var(--accent-subtle-border)] font-medium'
                      : 'sig-btn-surface sig-no-shadow border font-medium'
                    : softTone
                    ? 'bg-slate-900/[0.028] dark:bg-white/[0.04] border border-slate-900/[0.07] dark:border-white/[0.08] text-slate-700 dark:text-slate-300 hover:bg-slate-900/[0.055] dark:hover:bg-white/[0.07]'
                    : 'surface-subcard border text-slate-700 dark:text-slate-300 hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.06]'
                }`}
              >
                <LazySolarIcon iconId={iconEntry.id} weight={isIconSelected ? 'Bold' : undefined} className="w-3.5 h-3.5 shrink-0" />
                <span className="whitespace-nowrap">{iconEntry.label}</span>
              </button>
            );
          })}
        </div>

        {scrollEdges.right && (
          <button
            type="button"
            tabIndex={-1}
            aria-label="Scroll tags right"
            onClick={() => scrollByStep(1)}
            className="hidden sm:flex absolute right-0 top-1/2 -translate-y-1/2 z-10 w-6 h-6 rounded-full surface-glass-interactive border items-center justify-center text-slate-700 dark:text-slate-200 shadow-sm cursor-pointer transition-opacity"
          >
            <SolarIcon icon={AltArrowRightIcon} className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};

