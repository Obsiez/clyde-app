// CLYDE Theme Engine: Accent Colors, Surface Palettes, Canvas Textures, Icon Styling & Font Pairing

export interface AccentOption {
  id: string;
  name: string;
  nameBn: string;
  lightHex: string;
  darkHex: string;
  previewHex: string;
}

export const UNIVERSAL_ACCENT_LIGHT = '#2E3035';
export const UNIVERSAL_ACCENT_DARK = '#8E929B';
export const DEFAULT_ACCENT_HEX = UNIVERSAL_ACCENT_LIGHT;
export const DEFAULT_THEME_PALETTE = 'monolith';
export const DEFAULT_THEME_INTENSITY = 50;

export const PRESET_ACCENTS: AccentOption[] = [];

export interface ThemePaletteOption {
  id: string;
  name: string;
  nameBn: string;
  desc: string;
  descBn: string;
  canvasDark: string;
  surfaceDark: string;
  elevatedDark: string;
  canvasLight: string;
  surfaceLight: string;
  previewSwatches: [string, string, string];
  scale: {
    50: string;
    100: string;
    200: string;
    300: string;
    400: string;
    500: string;
    600: string;
    700: string;
    800: string;
    900: string;
    950: string;
  };
}

export const THEME_PALETTES: ThemePaletteOption[] = [
  {
    id: 'monolith',
    name: 'CLYDE Monolith',
    nameBn: 'ক্লাইড মনোলিথ',
    desc: 'Signature warm charcoal & porcelain',
    descBn: 'স্বাক্ষর চারকোল ও পোর্সেলিন',
    canvasDark: '#0D0D0E',
    surfaceDark: '#161618',
    elevatedDark: '#202023',
    canvasLight: '#F4F5F6',
    surfaceLight: '#FFFFFF',
    previewSwatches: ['#0D0D0E', '#1F1F22', '#F4F5F6'],
    scale: {
      50: '#FAFAFA',
      100: '#F4F5F6',
      200: '#E5E7EB',
      300: '#D1D5DB',
      400: '#9CA3AF',
      500: '#6B7280',
      600: '#4B5563',
      700: '#374151',
      800: '#1F1F22',
      900: '#161618',
      950: '#0D0D0E',
    },
  },
  {
    id: 'obsidian',
    name: 'Obsidian Zinc',
    nameBn: 'অবসিডিয়ান জিংক',
    desc: 'Neutral carbon & zinc',
    descBn: 'নিউট্রাল কার্বন ও জিংক',
    canvasDark: '#09090B',
    surfaceDark: '#121215',
    elevatedDark: '#1A1A1F',
    canvasLight: '#F7F7F9',
    surfaceLight: '#FFFFFF',
    previewSwatches: ['#09090B', '#18181B', '#3F3F46'],
    scale: {
      50: '#FAFAFA',
      100: '#F4F4F5',
      200: '#E4E4E7',
      300: '#D4D4D8',
      400: '#A1A1AA',
      500: '#71717A',
      600: '#52525B',
      700: '#3F3F46',
      800: '#27272A',
      900: '#18181B',
      950: '#09090B',
    },
  },
  {
    id: 'oled',
    name: 'Pitch Black',
    nameBn: 'পিচ ব্ল্যাক',
    desc: 'True black high-contrast',
    descBn: 'ট্রু ব্ল্যাক হাই-কন্ট্রাস্ট',
    canvasDark: '#000000',
    surfaceDark: '#0A0A0A',
    elevatedDark: '#141414',
    canvasLight: '#FFFFFF',
    surfaceLight: '#FFFFFF',
    previewSwatches: ['#000000', '#121212', '#333333'],
    scale: {
      50: '#FAFAFA',
      100: '#F5F5F5',
      200: '#E5E5E5',
      300: '#D4D4D4',
      400: '#A3A3A3',
      500: '#737373',
      600: '#525252',
      700: '#404040',
      800: '#262626',
      900: '#171717',
      950: '#050505',
    },
  },
  {
    id: 'espresso',
    name: 'Warm Stone',
    nameBn: 'ওয়ার্ম স্টোন',
    desc: 'Warm umber & studio sand',
    descBn: 'উষ্ণ আম্বার ও স্টুডিও স্যান্ড',
    canvasDark: '#0F0D0B',
    surfaceDark: '#191613',
    elevatedDark: '#24201B',
    canvasLight: '#F8F6F3',
    surfaceLight: '#FFFFFF',
    previewSwatches: ['#0F0D0B', '#24201B', '#78716C'],
    scale: {
      50: '#FAFAF9',
      100: '#F5F5F4',
      200: '#E7E5E4',
      300: '#D6D3D1',
      400: '#A8A29E',
      500: '#78716C',
      600: '#57534E',
      700: '#44403C',
      800: '#292524',
      900: '#1C1917',
      950: '#0F0D0B',
    },
  },
  {
    id: 'forest',
    name: 'Alpine Pine',
    nameBn: 'অ্যালপাইন পাইন',
    desc: 'Botanical pine & sage',
    descBn: 'বোটানিক্যাল পাইন ও সেজ',
    canvasDark: '#060C09',
    surfaceDark: '#0C1611',
    elevatedDark: '#14241C',
    canvasLight: '#F4F8F6',
    surfaceLight: '#FFFFFF',
    previewSwatches: ['#060C09', '#11221A', '#2D4F3E'],
    scale: {
      50: '#F4F8F6',
      100: '#E6F2EC',
      200: '#CEE4D9',
      300: '#A9CEBC',
      400: '#77AC93',
      500: '#52886F',
      600: '#3D6B56',
      700: '#2E5242',
      800: '#1E362B',
      900: '#112119',
      950: '#060C09',
    },
  },
  {
    id: 'midnight',
    name: 'Nordic Slate',
    nameBn: 'নর্ডিক স্লেট',
    desc: 'Cool deep navy slate',
    descBn: 'ডিপ নেভি স্লেট',
    canvasDark: '#070A10',
    surfaceDark: '#0F1521',
    elevatedDark: '#172133',
    canvasLight: '#F5F7FB',
    surfaceLight: '#FFFFFF',
    previewSwatches: ['#070A10', '#0F1521', '#475569'],
    scale: {
      50: '#F8FAFC',
      100: '#F1F5F9',
      200: '#E2E8F0',
      300: '#CBD5E1',
      400: '#94A3B8',
      500: '#64748B',
      600: '#475569',
      700: '#334155',
      800: '#1E293B',
      900: '#0F172A',
      950: '#070A10',
    },
  },
];

const THEME_PALETTE_STORAGE_KEY = 'clyde_theme_palette';
const THEME_INTENSITY_STORAGE_KEY = 'clyde_theme_intensity';

export function getSavedAccentColor(isDarkOverride?: boolean): string {
  const isDark =
    isDarkOverride !== undefined
      ? isDarkOverride
      : typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
  return isDark ? UNIVERSAL_ACCENT_DARK : UNIVERSAL_ACCENT_LIGHT;
}

export function getSavedThemePalette(): string {
  try {
    const saved = localStorage.getItem(THEME_PALETTE_STORAGE_KEY);
    if (saved && THEME_PALETTES.some((p) => p.id === saved)) return saved;
    return DEFAULT_THEME_PALETTE;
  } catch {
    return DEFAULT_THEME_PALETTE;
  }
}

export function getSavedThemeIntensity(): number {
  try {
    const saved = localStorage.getItem(THEME_INTENSITY_STORAGE_KEY);
    if (saved !== null) {
      const parsed = Number(saved);
      if (!isNaN(parsed)) return Math.max(0, Math.min(100, parsed));
    }
    return DEFAULT_THEME_INTENSITY;
  } catch {
    return DEFAULT_THEME_INTENSITY;
  }
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const cleanHex = hex.replace('#', '');
  if (cleanHex.length === 3) {
    return {
      r: parseInt(cleanHex[0] + cleanHex[0], 16),
      g: parseInt(cleanHex[1] + cleanHex[1], 16),
      b: parseInt(cleanHex[2] + cleanHex[2], 16),
    };
  }
  if (cleanHex.length === 6) {
    return {
      r: parseInt(cleanHex.substring(0, 2), 16),
      g: parseInt(cleanHex.substring(2, 4), 16),
      b: parseInt(cleanHex.substring(4, 6), 16),
    };
  }
  return null;
}

export function mixHex(hexA: string, hexB: string, ratio: number): string {
  const rgbA = hexToRgb(hexA) || { r: 0, g: 0, b: 0 };
  const rgbB = hexToRgb(hexB) || { r: 0, g: 0, b: 0 };
  const t = Math.max(0, Math.min(1, ratio));
  const r = Math.round(rgbA.r * (1 - t) + rgbB.r * t);
  const g = Math.round(rgbA.g * (1 - t) + rgbB.g * t);
  const b = Math.round(rgbA.b * (1 - t) + rgbB.b * t);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`.toUpperCase();
}

function toEffectiveIntensity(sliderIntensity: number): number {
  const clamped = Math.max(0, Math.min(100, sliderIntensity));
  return 20 + (clamped / 100) * 60;
}

export function updateKeypadThemeVariables() {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const accentHexLight = UNIVERSAL_ACCENT_LIGHT;
  const accentHexDark = UNIVERSAL_ACCENT_DARK;
  const paletteId = getSavedThemePalette();
  const intensity = toEffectiveIntensity(getSavedThemeIntensity());
  const palette = THEME_PALETTES.find((p) => p.id === paletteId) || THEME_PALETTES[0];

  let canvasDark = palette.canvasDark;
  let surfaceDark = palette.surfaceDark;
  let elevatedDark = palette.elevatedDark;
  let canvasLight = palette.canvasLight;
  let surfaceLight = palette.surfaceLight;
  const adjustedScale = { ...palette.scale };

  if (intensity < 50) {
    const t = (50 - intensity) / 50;
    canvasDark = mixHex(palette.canvasDark, '#000000', t * 0.9);
    surfaceDark = mixHex(palette.surfaceDark, '#050507', t * 0.75);
    elevatedDark = mixHex(palette.elevatedDark, '#0C0C0F', t * 0.65);
    canvasLight = mixHex(palette.canvasLight, '#FFFFFF', t);
    surfaceLight = '#FFFFFF';
    adjustedScale[300] = mixHex(palette.scale[300], '#CBD5E1', t * 0.4);
    adjustedScale[700] = mixHex(palette.scale[700], '#1E293B', t * 0.5);
  } else if (intensity > 50) {
    const t = (intensity - 50) / 50;
    canvasDark = mixHex(palette.canvasDark, palette.scale[800], t * 0.75);
    surfaceDark = mixHex(palette.surfaceDark, palette.scale[700], t * 0.65);
    elevatedDark = mixHex(palette.elevatedDark, palette.scale[600], t * 0.55);
    canvasLight = mixHex(palette.canvasLight, palette.scale[200], t * 0.75);
    surfaceLight = mixHex('#FFFFFF', palette.scale[100], t * 0.65);
  }

  const keypadBgLight = mixHex(surfaceLight, accentHexLight, 0.03);
  const keypadBgDark = mixHex(surfaceDark, accentHexDark, 0.04);
  const keypadKeyLight = mixHex(canvasLight, accentHexLight, 0.02);
  const keypadKeyDark = mixHex(elevatedDark, accentHexDark, 0.035);
  const keypadActionLight = mixHex(adjustedScale[100], accentHexLight, 0.06);
  const keypadActionDark = mixHex(adjustedScale[800], accentHexDark, 0.08);
  const keypadPressedLight = mixHex(adjustedScale[200], accentHexLight, 0.14);
  const keypadPressedDark = mixHex(adjustedScale[700], accentHexDark, 0.16);
  const keypadBorderLight = mixHex(adjustedScale[300], accentHexLight, 0.10);
  const keypadBorderDark = mixHex(adjustedScale[700], accentHexDark, 0.14);

  root.style.setProperty('--keypad-bg-light', keypadBgLight);
  root.style.setProperty('--keypad-bg-dark', keypadBgDark);
  root.style.setProperty('--keypad-key-light', keypadKeyLight);
  root.style.setProperty('--keypad-key-dark', keypadKeyDark);
  root.style.setProperty('--keypad-action-light', keypadActionLight);
  root.style.setProperty('--keypad-action-dark', keypadActionDark);
  root.style.setProperty('--keypad-pressed-light', keypadPressedLight);
  root.style.setProperty('--keypad-pressed-dark', keypadPressedDark);
  root.style.setProperty('--keypad-border-light', keypadBorderLight);
  root.style.setProperty('--keypad-border-dark', keypadBorderDark);
}

export function syncUniversalAccentVariables(isDarkOverride?: boolean) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const isDark = isDocumentDark(isDarkOverride);
  const hex = isDark ? UNIVERSAL_ACCENT_DARK : UNIVERSAL_ACCENT_LIGHT;
  const contrast = isDark ? '#0D0D0E' : '#FFFFFF';
  const rgb = hexToRgb(hex) || (isDark ? { r: 142, g: 146, b: 155 } : { r: 46, g: 48, b: 53 });

  root.style.setProperty('--accent-color', hex);
  root.style.setProperty('--accent-contrast', contrast);
  root.style.setProperty('--accent-rgb', `${rgb.r}, ${rgb.g}, ${rgb.b}`);
  root.style.setProperty('--accent-subtle', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${isDark ? 0.14 : 0.08})`);
  root.style.setProperty('--accent-subtle-border', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${isDark ? 0.28 : 0.22})`);
  root.style.setProperty('--accent-glow', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${isDark ? 0.22 : 0.24})`);
}

export function applyAccentColor(_hex?: string) {
  syncUniversalAccentVariables();
  updateKeypadThemeVariables();
  syncIconRootCssVariables();
}

export function applyThemePalette(paletteId: string, intensityOverride?: number) {
  const palette = THEME_PALETTES.find((p) => p.id === paletteId) || THEME_PALETTES[0];
  const rawIntensity =
    intensityOverride !== undefined
      ? Math.max(0, Math.min(100, intensityOverride))
      : getSavedThemeIntensity();

  try {
    localStorage.setItem(THEME_PALETTE_STORAGE_KEY, palette.id);
    localStorage.setItem(THEME_INTENSITY_STORAGE_KEY, String(rawIntensity));
  } catch {}

  const intensity = toEffectiveIntensity(rawIntensity);
  const root = document.documentElement;

  let canvasDark = palette.canvasDark;
  let surfaceDark = palette.surfaceDark;
  let elevatedDark = palette.elevatedDark;
  let canvasLight = palette.canvasLight;
  let surfaceLight = palette.surfaceLight;

  const adjustedScale = { ...palette.scale };

  if (intensity < 50) {
    const t = (50 - intensity) / 50;
    canvasDark = mixHex(palette.canvasDark, '#000000', t * 0.9);
    surfaceDark = mixHex(palette.surfaceDark, '#050507', t * 0.75);
    elevatedDark = mixHex(palette.elevatedDark, '#0C0C0F', t * 0.65);

    canvasLight = mixHex(palette.canvasLight, '#FFFFFF', t);
    surfaceLight = '#FFFFFF';

    adjustedScale[950] = mixHex(palette.scale[950], '#000000', t * 0.9);
    adjustedScale[900] = mixHex(palette.scale[900], '#070709', t * 0.7);
    adjustedScale[800] = mixHex(palette.scale[800], '#121216', t * 0.5);
    adjustedScale[50] = mixHex(palette.scale[50], '#FFFFFF', t * 0.8);
    adjustedScale[100] = mixHex(palette.scale[100], '#FAFAFA', t * 0.6);
  } else if (intensity > 50) {
    const t = (intensity - 50) / 50;
    canvasDark = mixHex(palette.canvasDark, palette.scale[800], t * 0.75);
    surfaceDark = mixHex(palette.surfaceDark, palette.scale[700], t * 0.65);
    elevatedDark = mixHex(palette.elevatedDark, palette.scale[600], t * 0.55);

    canvasLight = mixHex(palette.canvasLight, palette.scale[200], t * 0.75);
    surfaceLight = mixHex('#FFFFFF', palette.scale[100], t * 0.65);

    adjustedScale[950] = mixHex(palette.scale[950], palette.scale[800], t * 0.7);
    adjustedScale[900] = mixHex(palette.scale[900], palette.scale[700], t * 0.6);
    adjustedScale[800] = mixHex(palette.scale[800], palette.scale[600], t * 0.45);
    adjustedScale[50] = mixHex(palette.scale[50], palette.scale[200], t * 0.6);
    adjustedScale[100] = mixHex(palette.scale[100], palette.scale[300], t * 0.45);
  }

  root.style.setProperty('--theme-bg-canvas', canvasDark);
  root.style.setProperty('--theme-bg-surface', surfaceDark);
  root.style.setProperty('--theme-bg-elevated', elevatedDark);
  root.style.setProperty('--theme-light-canvas', canvasLight);
  root.style.setProperty('--theme-light-surface', surfaceLight);

  const surfaceDarkRgb = hexToRgb(surfaceDark);
  if (surfaceDarkRgb) {
    root.style.setProperty('--theme-bg-surface-rgb', `${surfaceDarkRgb.r}, ${surfaceDarkRgb.g}, ${surfaceDarkRgb.b}`);
  }
  const surfaceLightRgb = hexToRgb(surfaceLight);
  if (surfaceLightRgb) {
    root.style.setProperty('--theme-light-surface-rgb', `${surfaceLightRgb.r}, ${surfaceLightRgb.g}, ${surfaceLightRgb.b}`);
  }

  root.style.setProperty('--theme-border-light', adjustedScale[300]);
  root.style.setProperty('--theme-border-dark', adjustedScale[700]);

  (Object.keys(adjustedScale) as unknown as Array<keyof typeof adjustedScale>).forEach((step) => {
    const hexVal = adjustedScale[step];
    root.style.setProperty(`--color-slate-${step}`, hexVal);
    root.style.setProperty(`--color-zinc-${step}`, hexVal);
  });

  updateKeypadThemeVariables();

  window.dispatchEvent(
    new CustomEvent('theme-palette-changed', {
      detail: { paletteId: palette.id, intensity: rawIntensity },
    })
  );
}

// =========================================================================
// CANVAS TEXTURE ENGINE (Fine Grain, Soft Noise, Matte Paper, Silk, Frost, Smooth)
// =========================================================================
export type BackgroundTextureId =
  | 'grain'
  | 'noise'
  | 'paper'
  | 'silk'
  | 'frosted'
  | 'none';

export type SurfaceGrainId = BackgroundTextureId;

export interface BackgroundTextureOption {
  id: BackgroundTextureId;
  name: string;
  nameBn: string;
  desc: string;
  descBn: string;
}

export const BACKGROUND_TEXTURES: BackgroundTextureOption[] = [
  {
    id: 'grain',
    name: 'Fine Grain',
    nameBn: 'ফাইন গ্রেইন',
    desc: 'Subtle studio micro-grain',
    descBn: 'সূক্ষ্ম স্টুডিও গ্রেইন',
  },
  {
    id: 'noise',
    name: 'Soft Noise',
    nameBn: 'সফট নয়েজ',
    desc: 'Organic soft emulsion',
    descBn: 'হালকা অর্গানিক টেক্সচার',
  },
  {
    id: 'paper',
    name: 'Cotton Grain',
    nameBn: 'কটন গ্রেইন',
    desc: 'Archival cotton weave',
    descBn: 'আর্কাইভাল কটন পেপার',
  },
  {
    id: 'silk',
    name: 'Brushed Silk',
    nameBn: 'ব্রাশড সিল্ক',
    desc: 'Fine horizontal grain',
    descBn: 'মসৃণ আনুভূমিক সিল্ক',
  },
  {
    id: 'frosted',
    name: 'Micro Frost',
    nameBn: 'মাইক্রো ফ্রস্ট',
    desc: 'Crisp mineral frost',
    descBn: 'সূক্ষ্ম ফ্রস্ট ফিনিশ',
  },
  {
    id: 'none',
    name: 'Smooth',
    nameBn: 'মসৃণ',
    desc: 'Pure un-textured canvas',
    descBn: 'কোনো টেক্সচার ছাড়া',
  },
];

export const SURFACE_GRAINS = BACKGROUND_TEXTURES;

const BG_TEXTURE_TYPE_KEY = 'clyde_bg_texture_type';
const BG_TEXTURE_INTENSITY_KEY = 'clyde_bg_texture_intensity';
const BG_TEXTURE_SCALE_KEY = 'clyde_bg_texture_scale';

export const DEFAULT_BG_TEXTURE: BackgroundTextureId = 'grain';
export const DEFAULT_BG_TEXTURE_INTENSITY = 50;
export const DEFAULT_BG_TEXTURE_SCALE = 20; // Locked at 20 * 6 = 120px tile size

// One-time migration: old builds stored default grain intensity as 45; bump to 50 cleanly once
if (typeof localStorage !== 'undefined') {
  try {
    const migKey = 'clyde_slider_defaults_v50';
    if (localStorage.getItem(migKey) !== 'done') {
      const existingGrain = localStorage.getItem(BG_TEXTURE_INTENSITY_KEY);
      if (existingGrain === null || existingGrain === '45') {
        localStorage.setItem(BG_TEXTURE_INTENSITY_KEY, '50');
      }
      const existingThemeInt = localStorage.getItem('clyde_theme_intensity');
      if (existingThemeInt === null || existingThemeInt === '45') {
        localStorage.setItem('clyde_theme_intensity', '50');
      }
      localStorage.setItem(migKey, 'done');
    }
  } catch {}
}

function migrateTextureId(raw: string | null): BackgroundTextureId {
  if (raw === 'none') return 'none';
  return 'grain';
}

export function getSavedBackgroundTexture(): BackgroundTextureId {
  try {
    return migrateTextureId(localStorage.getItem(BG_TEXTURE_TYPE_KEY));
  } catch {
    return DEFAULT_BG_TEXTURE;
  }
}

export function getSavedBackgroundTextureIntensity(): number {
  try {
    const saved = localStorage.getItem(BG_TEXTURE_INTENSITY_KEY);
    if (saved !== null) {
      const parsed = Number(saved);
      if (!isNaN(parsed)) return Math.max(0, Math.min(100, Math.round(parsed)));
    }
    return DEFAULT_BG_TEXTURE_INTENSITY;
  } catch {
    return DEFAULT_BG_TEXTURE_INTENSITY;
  }
}

export function getSavedBackgroundTextureScale(): number {
  return DEFAULT_BG_TEXTURE_SCALE;
}

export function applyBackgroundTexture(
  textureId?: BackgroundTextureId,
  intensityOverride?: number,
  _scaleOverride?: number
) {
  const rawType = textureId ?? getSavedBackgroundTexture();
  const validType: BackgroundTextureId = migrateTextureId(rawType);

  const rawIntensity =
    intensityOverride !== undefined
      ? Math.max(0, Math.min(100, Math.round(intensityOverride)))
      : getSavedBackgroundTextureIntensity();

  const lockedScale = DEFAULT_BG_TEXTURE_SCALE;

  try {
    localStorage.setItem(BG_TEXTURE_TYPE_KEY, validType);
    localStorage.setItem(BG_TEXTURE_INTENSITY_KEY, String(rawIntensity));
    localStorage.setItem(BG_TEXTURE_SCALE_KEY, String(lockedScale));
  } catch {}

  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.setAttribute('data-bg-texture', validType);

    // Rescaled so previous 70% intensity (0.0678) is now the exact 100% ceiling
    const alpha =
      rawIntensity <= 50
        ? (rawIntensity / 50) * 0.0186
        : 0.0186 + ((rawIntensity - 50) / 50) * 0.0492;

    root.style.setProperty('--bg-tex-alpha', alpha.toFixed(4));
    root.style.setProperty('--bg-tex-size', '128px');
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('background-texture-changed', {
        detail: { texture: validType, intensity: rawIntensity, scale: lockedScale },
      })
    );
  }
}

// =========================================================================
// ICON STYLE & FILL ENGINE (Zero "Solar" branding in UI copy)
// =========================================================================
export type IconStyleId = 'linear' | 'line-duotone' | 'bold-duotone' | 'bold';
export type SolarIconWeightId = 'Linear' | 'LineDuotone' | 'BoldDuotone' | 'Bold';

export type IconColorComboId =
  | 'monochrome'
  | 'slate-stone'
  | 'cobalt-mist'
  | 'emerald-sage'
  | 'amber-warm'
  | 'custom';

export interface IconStyleOption {
  id: IconStyleId;
  weight: SolarIconWeightId;
  name: string;
  nameBn: string;
  desc: string;
  descBn: string;
}

export interface IconComboOption {
  id: IconColorComboId;
  name: string;
  nameBn: string;
  desc: string;
  descBn: string;
  primaryLight: string;
  primaryDark: string;
  secondaryHex: string;
}

export const ICON_STYLE_OPTIONS: IconStyleOption[] = [
  {
    id: 'linear',
    weight: 'Linear',
    name: 'Linear',
    nameBn: 'লিনিয়ার',
    desc: 'Crisp single stroke',
    descBn: 'সূক্ষ্ম একক লাইন',
  },
  {
    id: 'line-duotone',
    weight: 'LineDuotone',
    name: 'Line Duo',
    nameBn: 'লাইন ডুও',
    desc: 'Fine stroke + fill',
    descBn: 'লাইন ও হালকা ফিল',
  },
  {
    id: 'bold-duotone',
    weight: 'BoldDuotone',
    name: 'Bold Duo',
    nameBn: 'বোল্ড ডুও',
    desc: 'Layered depth fill',
    descBn: 'দ্বৈত স্তরের ফিল',
  },
  {
    id: 'bold',
    weight: 'Bold',
    name: 'Solid',
    nameBn: 'সলিড',
    desc: 'Filled geometric',
    descBn: 'পূর্ণ সলিড আইকন',
  },
];

export const ICON_COLOR_COMBOS: IconComboOption[] = [
  {
    id: 'monochrome',
    name: 'Monochrome',
    nameBn: 'মনোক্রম',
    desc: 'Neutral slate pair',
    descBn: 'নিউট্রাল স্লেট জোড়া',
    primaryLight: '#18181B',
    primaryDark: '#F4F5F6',
    secondaryHex: '#9CA3AF',
  },
  {
    id: 'slate-stone',
    name: 'Slate & Mist',
    nameBn: 'স্লেট ও মিস্ট',
    desc: 'Deep slate + soft mist',
    descBn: 'গাঢ় স্লেট ও হালকা মিস্ট',
    primaryLight: '#334155',
    primaryDark: '#E2E8F0',
    secondaryHex: '#64748B',
  },
  {
    id: 'cobalt-mist',
    name: 'Cobalt & Ice',
    nameBn: 'কোবাল্ট ও আইস',
    desc: 'Deep blue + ice sky',
    descBn: 'গাঢ় নীল ও বরফ নীল',
    primaryLight: '#1E3A8A',
    primaryDark: '#E0EAFF',
    secondaryHex: '#38BDF8',
  },
  {
    id: 'emerald-sage',
    name: 'Sage & Pine',
    nameBn: 'সেজ ও পাইন',
    desc: 'Pine + emerald tint',
    descBn: 'পাইন ও এমারেল্ড',
    primaryLight: '#064E3B',
    primaryDark: '#D1FAE5',
    secondaryHex: '#10B981',
  },
  {
    id: 'amber-warm',
    name: 'Graphite & Gold',
    nameBn: 'গ্রাফাইট ও গোল্ড',
    desc: 'Stone + warm gold',
    descBn: 'গ্রাফাইট ও সোনালী',
    primaryLight: '#292524',
    primaryDark: '#F5F5F4',
    secondaryHex: '#F59E0B',
  },
  {
    id: 'custom',
    name: 'Custom Duo',
    nameBn: 'কাস্টম ডুও',
    desc: 'Pick two custom tones',
    descBn: 'নিজস্ব দুটি রঙ বাছুন',
    primaryLight: '#2563EB',
    primaryDark: '#93C5FD',
    secondaryHex: '#38BDF8',
  },
];

const ICON_STYLE_KEY = 'clyde_icon_style';
const ICON_COMBO_KEY = 'clyde_icon_combo';
const ICON_FILL_OPACITY_KEY = 'clyde_icon_fill_opacity';
const ICON_CUSTOM_PRIMARY_KEY = 'clyde_icon_custom_primary';
const ICON_CUSTOM_SECONDARY_KEY = 'clyde_icon_custom_secondary';

export const DEFAULT_ICON_STYLE: IconStyleId = 'line-duotone';
export const DEFAULT_ICON_COMBO: IconColorComboId = 'monochrome';
export const DEFAULT_ICON_FILL_OPACITY = 50;
export const DEFAULT_ICON_CUSTOM_PRIMARY = '#2E3035';
export const DEFAULT_ICON_CUSTOM_SECONDARY = '#64748B';

export function toSolarWeight(styleId: IconStyleId): SolarIconWeightId {
  return ICON_STYLE_OPTIONS.find((s) => s.id === styleId)?.weight || 'LineDuotone';
}

function isDocumentDark(isDarkOverride?: boolean): boolean {
  if (typeof isDarkOverride === 'boolean') return isDarkOverride;
  if (typeof document !== 'undefined') {
    return document.documentElement.classList.contains('dark');
  }
  return true;
}

export function getSavedIconStyle(): IconStyleId {
  try {
    const saved = localStorage.getItem(ICON_STYLE_KEY) as IconStyleId | null;
    if (saved && ICON_STYLE_OPTIONS.some((s) => s.id === saved)) return saved;
    return DEFAULT_ICON_STYLE;
  } catch {
    return DEFAULT_ICON_STYLE;
  }
}

export function getSavedIconCombo(isDarkOverride?: boolean): IconColorComboId {
  // Fixed per-mode presets while Icon Color Combos picker is hidden:
  // Dark -> Monochrome, Light -> Slate & Mist
  return isDocumentDark(isDarkOverride) ? 'monochrome' : 'slate-stone';
}

export function getSavedIconFillOpacity(): number {
  try {
    const saved = localStorage.getItem(ICON_FILL_OPACITY_KEY);
    if (saved !== null) {
      const n = Number(saved);
      if (!isNaN(n)) return Math.max(10, Math.min(100, Math.round(n)));
    }
    return DEFAULT_ICON_FILL_OPACITY;
  } catch {
    return DEFAULT_ICON_FILL_OPACITY;
  }
}

export function getSavedIconCustomPrimary(): string {
  try {
    const saved = localStorage.getItem(ICON_CUSTOM_PRIMARY_KEY);
    if (saved && /^#[0-9A-Fa-f]{6}$/.test(saved)) return saved;
    return DEFAULT_ICON_CUSTOM_PRIMARY;
  } catch {
    return DEFAULT_ICON_CUSTOM_PRIMARY;
  }
}

export function getSavedIconCustomSecondary(): string {
  try {
    const saved = localStorage.getItem(ICON_CUSTOM_SECONDARY_KEY);
    if (saved && /^#[0-9A-Fa-f]{6}$/.test(saved)) return saved;
    return DEFAULT_ICON_CUSTOM_SECONDARY;
  } catch {
    return DEFAULT_ICON_CUSTOM_SECONDARY;
  }
}

export interface IconThemeState {
  style: IconStyleId;
  combo: IconColorComboId;
  fillOpacity: number;
  customPrimary: string;
  customSecondary: string;
}

export function getIconResolvedColors(
  combo: IconColorComboId,
  accentHex: string,
  isDark: boolean,
  customPrimary?: string,
  customSecondary?: string
): {
  primaryColor: string;
  primaryColorOnSurface: string | undefined;
  secondaryColor: string;
} {
  if (combo === 'monochrome') {
    return {
      primaryColor: 'currentColor',
      primaryColorOnSurface: undefined,
      secondaryColor: isDark ? '#9CA3AF' : '#64748B',
    };
  }
  if (combo === 'custom') {
    const pLight = customPrimary || getSavedIconCustomPrimary();
    const pDark = mixHex(pLight, '#FFFFFF', 0.45);
    const sec = customSecondary || getSavedIconCustomSecondary();
    const resolvedP = isDark ? pDark : pLight;
    return {
      primaryColor: resolvedP,
      primaryColorOnSurface: resolvedP,
      secondaryColor: sec,
    };
  }
  const found = ICON_COLOR_COMBOS.find((c) => c.id === combo);
  if (found) {
    const resolvedP = isDark ? found.primaryDark : found.primaryLight;
    return {
      primaryColor: resolvedP,
      primaryColorOnSurface: resolvedP,
      secondaryColor: found.secondaryHex,
    };
  }
  return {
    primaryColor: 'currentColor',
    primaryColorOnSurface: undefined,
    secondaryColor: accentHex,
  };
}

export function syncIconRootCssVariables(isDarkOverride?: boolean) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const isDark = isDocumentDark(isDarkOverride);
  syncUniversalAccentVariables(isDark);
  const accentHex = getSavedAccentColor(isDark);
  const combo = getSavedIconCombo(isDark);
  const fillOpacity = getSavedIconFillOpacity() / 100;
  const resolved = getIconResolvedColors(
    combo,
    accentHex,
    isDark,
    getSavedIconCustomPrimary(),
    getSavedIconCustomSecondary()
  );

  root.style.setProperty('--clyde-icon-primary', resolved.primaryColor);
  root.style.setProperty('--clyde-icon-secondary', resolved.secondaryColor);
  root.style.setProperty('--clyde-icon-fill-opacity', fillOpacity.toFixed(2));
  root.style.setProperty('--solar-color', resolved.primaryColor);
  root.style.setProperty('--solar-secondary-color', resolved.secondaryColor);
  root.style.setProperty('--solar-secondary-opacity', fillOpacity.toFixed(2));

  // Sync Customizable Signature Button, Slider & Toggle Palette from Active Icon Color Combo
  const isMonochrome = combo === 'monochrome';
  let sigBg: string;
  let sigBgHover: string;
  let sigText: string;
  let sigBorder: string;
  let sigShadow: string;
  let sliderFill: string;
  let sliderThumb: string;
  let sliderRing: string;
  let neuDotOn: string;
  let neuDotGlow: string;
  let neuTrackOnLight: string;
  let neuTrackShadowLight: string;
  let neuTrackOnDark: string;
  let neuTrackShadowDark: string;

  // Quick backup of previous neutral charcoal monochrome accent for instant revert
  // (Light: rgba(54, 54, 56, 0.92) / #F5F5F6, Dark: rgba(66, 66, 68, 0.90) / #F2F2F3)
  const MONOCHROME_ACCENT_BACKUP = {
    light: { bg: 'rgba(54, 54, 56, 0.92)', hover: 'rgba(68, 68, 70, 0.96)', text: '#F5F5F6', border: 'rgba(0, 0, 0, 0.12)', sliderFill: '#464648' },
    dark: { bg: 'rgba(66, 66, 68, 0.90)', hover: 'rgba(82, 82, 85, 0.95)', text: '#F2F2F3', border: 'rgba(255, 255, 255, 0.14)', sliderFill: '#8A8A8E' },
  };
  void MONOCHROME_ACCENT_BACKUP;

  if (isMonochrome) {
    // Sign-In with Google pewter accent (#8E929B) paired with crisp black text (#0D0D0E)
    if (isDark) {
      sigBg = 'rgba(142, 146, 155, 0.92)';
      sigBgHover = 'rgba(156, 160, 169, 0.96)';
      sigText = '#0D0D0E';
      sigBorder = 'rgba(255, 255, 255, 0.18)';
      sigShadow = '0 6px 16px -8px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.28)';
      sliderFill = '#8E929B';
      sliderThumb = '#2C2C2E';
      sliderRing = '#B0B4BD';
      neuDotOn = '#E0E0E2';
      neuDotGlow = '0 0 7px rgba(224, 224, 226, 0.65)';
    } else {
      sigBg = 'rgba(142, 146, 155, 0.92)';
      sigBgHover = 'rgba(154, 158, 167, 0.96)';
      sigText = '#0D0D0E';
      sigBorder = 'rgba(15, 23, 42, 0.14)';
      sigShadow = '0 6px 16px -8px rgba(15, 23, 42, 0.20), inset 0 1px 0 rgba(255, 255, 255, 0.28)';
      sliderFill = '#8E929B';
      sliderThumb = '#F4F5F6';
      sliderRing = '#6B707A';
      neuDotOn = '#525254';
      neuDotGlow = '0 0 5px rgba(82, 82, 84, 0.42)';
    }
    neuTrackOnLight = 'linear-gradient(135deg, #dcdcdf 0%, #eaeaec 100%)';
    neuTrackShadowLight = 'inset 2px 3px 6px rgba(136, 136, 140, 0.48), inset -2px -2px 5px rgba(255, 255, 255, 0.90)';
    neuTrackOnDark = 'linear-gradient(135deg, #18181a 0%, #222224 100%)';
    neuTrackShadowDark = 'inset 2px 3px 6px rgba(0, 0, 0, 0.85), inset -1px -1px 5px rgba(255, 255, 255, 0.08), 0 0 0 1px rgba(255, 255, 255, 0.10)';
  } else {
    const basePrimaryLight =
      combo === 'custom'
        ? getSavedIconCustomPrimary()
        : ICON_COLOR_COMBOS.find((c) => c.id === combo)?.primaryLight || '#2E3035';
    const secHex = resolved.secondaryColor || '#64748B';
    const secRgb = hexToRgb(secHex) || { r: 100, g: 116, b: 139 };
    const priRgb = hexToRgb(basePrimaryLight) || { r: 46, g: 48, b: 53 };

    if (isDark) {
      const smokedBase = mixHex('#1C1E24', secHex, 0.24);
      const smokedHover = mixHex('#23262E', secHex, 0.32);
      const smokedRgb = hexToRgb(smokedBase) || { r: 34, g: 38, b: 46 };
      const smokedHoverRgb = hexToRgb(smokedHover) || { r: 44, g: 50, b: 60 };
      sigBg = `rgba(${smokedRgb.r}, ${smokedRgb.g}, ${smokedRgb.b}, 0.90)`;
      sigBgHover = `rgba(${smokedHoverRgb.r}, ${smokedHoverRgb.g}, ${smokedHoverRgb.b}, 0.95)`;
      sigText = '#EFF2F7';
      sigBorder = `rgba(${secRgb.r}, ${secRgb.g}, ${secRgb.b}, 0.24)`;
      sigShadow = `0 8px 20px -10px rgba(${secRgb.r}, ${secRgb.g}, ${secRgb.b}, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.12)`;
      sliderFill = mixHex(secHex, '#9CA3AF', 0.20);
      sliderThumb = mixHex('#22252C', secHex, 0.14);
      sliderRing = secHex;
      neuDotOn = mixHex(secHex, '#FFFFFF', 0.16);
      neuDotGlow = `0 0 8px rgba(${secRgb.r}, ${secRgb.g}, ${secRgb.b}, 0.78)`;
    } else {
      const lightSurface = mixHex('#1C1E24', basePrimaryLight, 0.76);
      const lightHover = mixHex(lightSurface, '#FFFFFF', 0.10);
      const lRgb = hexToRgb(lightSurface) || priRgb;
      const lhRgb = hexToRgb(lightHover) || priRgb;
      sigBg = `rgba(${lRgb.r}, ${lRgb.g}, ${lRgb.b}, 0.92)`;
      sigBgHover = `rgba(${lhRgb.r}, ${lhRgb.g}, ${lhRgb.b}, 0.96)`;
      sigText = '#F6F7FA';
      sigBorder = `rgba(${lRgb.r}, ${lRgb.g}, ${lRgb.b}, 0.22)`;
      sigShadow = `0 8px 18px -8px rgba(${lRgb.r}, ${lRgb.g}, ${lRgb.b}, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.16)`;
      sliderFill = basePrimaryLight;
      sliderThumb = '#F4F6FA';
      sliderRing = basePrimaryLight;
      neuDotOn = secHex;
      neuDotGlow = `0 0 7px rgba(${secRgb.r}, ${secRgb.g}, ${secRgb.b}, 0.65)`;
    }

    const trackLightA = mixHex('#dde3ef', secHex, 0.18);
    const trackLightB = mixHex('#eaedf6', secHex, 0.10);
    neuTrackOnLight = `linear-gradient(135deg, ${trackLightA} 0%, ${trackLightB} 100%)`;
    neuTrackShadowLight = `inset 2px 3px 6px rgba(${secRgb.r}, ${secRgb.g}, ${secRgb.b}, 0.32), inset -2px -2px 5px rgba(255, 255, 255, 0.92)`;

    const trackDarkA = mixHex('#0e1015', secHex, 0.14);
    const trackDarkB = mixHex('#151820', secHex, 0.22);
    neuTrackOnDark = `linear-gradient(135deg, ${trackDarkA} 0%, ${trackDarkB} 100%)`;
    neuTrackShadowDark = `inset 2px 3px 6px rgba(0, 0, 0, 0.84), inset -1px -1px 5px rgba(${secRgb.r}, ${secRgb.g}, ${secRgb.b}, 0.16), 0 0 0 1px rgba(${secRgb.r}, ${secRgb.g}, ${secRgb.b}, 0.20)`;
  }

  root.style.setProperty('--sig-bg', sigBg);
  root.style.setProperty('--sig-bg-hover', sigBgHover);
  root.style.setProperty('--sig-text', sigText);
  root.style.setProperty('--sig-border', sigBorder);
  root.style.setProperty('--sig-shadow', sigShadow);
  root.style.setProperty('--sig-slider-fill', sliderFill);
  root.style.setProperty('--sig-slider-thumb', sliderThumb);
  root.style.setProperty('--sig-slider-ring', sliderRing);
  root.style.setProperty('--neu-dot-on', neuDotOn);
  root.style.setProperty('--neu-dot-glow', neuDotGlow);
  root.style.setProperty('--neu-track-on-light', neuTrackOnLight);
  root.style.setProperty('--neu-track-shadow-light', neuTrackShadowLight);
  root.style.setProperty('--neu-track-on-dark', neuTrackOnDark);
  root.style.setProperty('--neu-track-shadow-dark', neuTrackShadowDark);
}

export function emitIconThemeChange(isDarkOverride?: boolean) {
  if (typeof window === 'undefined') return;
  const dark = isDocumentDark(isDarkOverride);
  const state: IconThemeState = {
    style: getSavedIconStyle(),
    combo: getSavedIconCombo(dark),
    fillOpacity: getSavedIconFillOpacity(),
    customPrimary: getSavedIconCustomPrimary(),
    customSecondary: getSavedIconCustomSecondary(),
  };
  window.dispatchEvent(new CustomEvent('clyde-icon-theme-changed', { detail: state }));
  window.dispatchEvent(new CustomEvent('solar-icon-theme-changed', { detail: state }));
}

export function applyIconTheme(patch: Partial<IconThemeState>) {
  const dark = isDocumentDark();
  const next: IconThemeState = {
    style: patch.style ?? getSavedIconStyle(),
    combo: patch.combo ?? getSavedIconCombo(dark),
    fillOpacity:
      patch.fillOpacity !== undefined
        ? Math.max(10, Math.min(100, Math.round(patch.fillOpacity)))
        : getSavedIconFillOpacity(),
    customPrimary: patch.customPrimary ?? getSavedIconCustomPrimary(),
    customSecondary: patch.customSecondary ?? getSavedIconCustomSecondary(),
  };

  try {
    localStorage.setItem(ICON_STYLE_KEY, next.style);
    localStorage.setItem(ICON_COMBO_KEY, next.combo);
    localStorage.setItem(ICON_FILL_OPACITY_KEY, String(next.fillOpacity));
    localStorage.setItem(ICON_CUSTOM_PRIMARY_KEY, next.customPrimary);
    localStorage.setItem(ICON_CUSTOM_SECONDARY_KEY, next.customSecondary);
  } catch {}

  syncIconRootCssVariables(dark);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('clyde-icon-theme-changed', { detail: next }));
    window.dispatchEvent(new CustomEvent('solar-icon-theme-changed', { detail: next }));
  }
}

// =========================================================================
// FONT PAIRING ENGINE (Studio Modern [Default] vs Editorial Classic)
// Applies seamlessly to both English and Bangla
// =========================================================================
export type FontPairingId = 'studio' | 'classic';

const FONT_PAIRING_KEY = 'clyde_font_pairing';
export const DEFAULT_FONT_PAIRING: FontPairingId = 'studio';

export interface FontPairingOption {
  id: FontPairingId;
  name: string;
  nameBn: string;
  desc: string;
  descBn: string;
  sampleEn: string;
  sampleBn: string;
}

export const FONT_PAIRING_OPTIONS: FontPairingOption[] = [
  {
    id: 'studio',
    name: 'Studio Modern',
    nameBn: 'স্টুডিও মডার্ন',
    desc: 'Outfit + Inter + JetBrains Mono',
    descBn: 'Noto Sans Bengali + Tiro Bangla',
    sampleEn: 'Outfit · Inter',
    sampleBn: 'নোটো স্যান্স · তিরো বাংলা',
  },
  {
    id: 'classic',
    name: 'Editorial Classic',
    nameBn: 'এডিটোরিয়াল ক্লাসিক',
    desc: 'Bricolage + Manrope + IBM Plex',
    descBn: 'Anek Bangla + Siyam Rupali',
    sampleEn: 'Bricolage · Manrope',
    sampleBn: 'অনেক বাংলা · সিয়াম রূপালী',
  },
];

export function getSavedFontPairing(): FontPairingId {
  try {
    const saved = localStorage.getItem(FONT_PAIRING_KEY);
    if (saved === 'studio' || saved === 'classic') return saved;
    return DEFAULT_FONT_PAIRING;
  } catch {
    return DEFAULT_FONT_PAIRING;
  }
}

export function applyFontPairing(pairingId?: FontPairingId) {
  const valid: FontPairingId = pairingId ?? getSavedFontPairing();
  try {
    localStorage.setItem(FONT_PAIRING_KEY, valid);
  } catch {}
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-font-pairing', valid);
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('font-pairing-changed', { detail: { pairing: valid } }));
  }
}

// =========================================================================
// DISABLE MONOSPACE FONT TOGGLE (ENGLISH ONLY)
// =========================================================================
const MONO_FONT_DISABLED_KEY = 'clyde_mono_font_disabled';

export function getSavedMonoFontDisabled(): boolean {
  try {
    return localStorage.getItem(MONO_FONT_DISABLED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function applyMonoFontDisabled(disabled?: boolean) {
  const val: boolean = typeof disabled === 'boolean' ? disabled : getSavedMonoFontDisabled();
  try {
    localStorage.setItem(MONO_FONT_DISABLED_KEY, String(val));
  } catch {}
  if (typeof document !== 'undefined') {
    if (val) {
      document.documentElement.setAttribute('data-disable-mono', 'true');
    } else {
      document.documentElement.removeAttribute('data-disable-mono');
    }
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('mono-font-changed', { detail: { disabled: val } }));
  }
}

// =========================================================================
// POPUP SURFACE MODE (TRANSPARENT / OPAQUE)
// =========================================================================
export type PopupSurfaceId = 'transparent' | 'opaque';
const POPUP_SURFACE_KEY = 'clyde_popup_surface';

export function getSavedPopupSurface(): PopupSurfaceId {
  try {
    const saved = localStorage.getItem(POPUP_SURFACE_KEY);
    return saved === 'opaque' ? 'opaque' : 'transparent';
  } catch {
    return 'transparent';
  }
}

export function applyPopupSurface(mode?: PopupSurfaceId) {
  const valid: PopupSurfaceId = mode === 'opaque' || mode === 'transparent' ? mode : getSavedPopupSurface();
  try {
    localStorage.setItem(POPUP_SURFACE_KEY, valid);
  } catch {}
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-popup-surface', valid);
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('popup-surface-changed', { detail: { surface: valid } }));
  }
}

// =========================================================================
// CORNER CLYDE WATERMARK TOGGLE
// =========================================================================
const WATERMARK_ENABLED_KEY = 'clyde_watermark_enabled';

export function isWatermarkEnabled(): boolean {
  try {
    return localStorage.getItem(WATERMARK_ENABLED_KEY) !== 'false';
  } catch {
    return true;
  }
}

export function setWatermarkEnabled(enabled: boolean) {
  try {
    localStorage.setItem(WATERMARK_ENABLED_KEY, enabled ? 'true' : 'false');
  } catch {}
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('clyde-watermark-changed', { detail: { enabled } }));
  }
}

// Initialize theme, canvas texture, font pairing & icon CSS variables immediately in browser context
if (typeof window !== 'undefined') {
  try {
    syncUniversalAccentVariables();
    applyThemePalette(getSavedThemePalette());
    applyBackgroundTexture();
    applyFontPairing(getSavedFontPairing());
    applyMonoFontDisabled(getSavedMonoFontDisabled());
    applyPopupSurface(getSavedPopupSurface());
    syncIconRootCssVariables();
  } catch {}
}
