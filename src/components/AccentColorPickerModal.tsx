import React, { useState, useEffect } from 'react';
import {
  CloseCircleIcon,
  CheckCircleIcon,
  Palette2Icon,
  RestartIcon,
  Home2Icon,
  Wallet2Icon,
  Chart2Icon,
  BellIcon,
} from '@solar-icons/react/dynamic';
import {
  THEME_PALETTES,
  DEFAULT_THEME_PALETTE,
  DEFAULT_THEME_INTENSITY,
  getSavedThemePalette,
  getSavedThemeIntensity,
  applyThemePalette,
  BackgroundTextureId,
  DEFAULT_BG_TEXTURE,
  DEFAULT_BG_TEXTURE_INTENSITY,
  getSavedBackgroundTexture,
  getSavedBackgroundTextureIntensity,
  applyBackgroundTexture,
  ICON_STYLE_OPTIONS,
  ICON_COLOR_COMBOS,
  IconStyleId,
  IconColorComboId,
  DEFAULT_ICON_STYLE,
  DEFAULT_ICON_COMBO,
  DEFAULT_ICON_FILL_OPACITY,
  DEFAULT_ICON_CUSTOM_PRIMARY,
  DEFAULT_ICON_CUSTOM_SECONDARY,
  getSavedIconStyle,
  getSavedIconCombo,
  getSavedIconFillOpacity,
  getSavedIconCustomPrimary,
  getSavedIconCustomSecondary,
  applyIconTheme,
} from '../lib/accentTheme';
import { triggerHaptic  } from '../lib/haptics';
import { Language, formatNumber  } from '../lib/translations';
import ScrollSafeSlider from './ScrollSafeSlider';
import ModalPortal from './ModalPortal';
import { SolarIcon  } from './SolarIcon';

interface AccentColorPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
}

export default function AccentColorPickerModal({
  isOpen,
  onClose,
  lang,
}: AccentColorPickerModalProps) {
  const [currentThemePalette, setCurrentThemePalette] = useState(getSavedThemePalette);
  const [surfaceIntensity, setSurfaceIntensity] = useState<number>(getSavedThemeIntensity);
  const [bgTexture, setBgTexture] = useState<BackgroundTextureId>(getSavedBackgroundTexture);
  const [bgTextureIntensity, setBgTextureIntensity] = useState<number>(getSavedBackgroundTextureIntensity);
  const [iconStyle, setIconStyle] = useState<IconStyleId>(getSavedIconStyle);
  const [iconCombo, setIconCombo] = useState<IconColorComboId>(getSavedIconCombo);
  const [iconFillOpacity, setIconFillOpacity] = useState<number>(getSavedIconFillOpacity);
  const [iconCustomPrimary, setIconCustomPrimary] = useState<string>(getSavedIconCustomPrimary);
  const [iconCustomSecondary, setIconCustomSecondary] = useState<string>(getSavedIconCustomSecondary);

  useEffect(() => {
    if (isOpen) {
      setCurrentThemePalette(getSavedThemePalette());
      setSurfaceIntensity(getSavedThemeIntensity());
      setBgTexture(getSavedBackgroundTexture());
      setBgTextureIntensity(getSavedBackgroundTextureIntensity());
      setIconStyle(getSavedIconStyle());
      setIconCombo(getSavedIconCombo());
      setIconFillOpacity(getSavedIconFillOpacity());
      setIconCustomPrimary(getSavedIconCustomPrimary());
      setIconCustomSecondary(getSavedIconCustomSecondary());
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        triggerHaptic('single');
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSelectThemePalette = (paletteId: string) => {
    triggerHaptic('single');
    setCurrentThemePalette(paletteId);
    applyThemePalette(paletteId, surfaceIntensity);
  };

  const handleIntensityChange = (newIntensity: number) => {
    setSurfaceIntensity(newIntensity);
    applyThemePalette(currentThemePalette, newIntensity);
  };

  const resetToDefault = () => {
    triggerHaptic('single');

    setSurfaceIntensity(DEFAULT_THEME_INTENSITY);
    setCurrentThemePalette(DEFAULT_THEME_PALETTE);
    applyThemePalette(DEFAULT_THEME_PALETTE, DEFAULT_THEME_INTENSITY);

    setIconStyle(DEFAULT_ICON_STYLE);
    setIconCombo(DEFAULT_ICON_COMBO);
    setIconFillOpacity(DEFAULT_ICON_FILL_OPACITY);
    setIconCustomPrimary(DEFAULT_ICON_CUSTOM_PRIMARY);
    setIconCustomSecondary(DEFAULT_ICON_CUSTOM_SECONDARY);
    applyIconTheme({
      style: DEFAULT_ICON_STYLE,
      combo: DEFAULT_ICON_COMBO,
      fillOpacity: DEFAULT_ICON_FILL_OPACITY,
      customPrimary: DEFAULT_ICON_CUSTOM_PRIMARY,
      customSecondary: DEFAULT_ICON_CUSTOM_SECONDARY,
    });

    setBgTexture(DEFAULT_BG_TEXTURE);
    setBgTextureIntensity(DEFAULT_BG_TEXTURE_INTENSITY);
    applyBackgroundTexture(DEFAULT_BG_TEXTURE, DEFAULT_BG_TEXTURE_INTENSITY);
  };

  const labelClass =
    lang === 'bn'
      ? 'text-[11px] font-medium tracking-normal text-slate-500 dark:text-slate-400 block'
      : 'micro-mono-label font-medium text-slate-500 dark:text-slate-400 block';

  const isDuotoneActive = iconStyle === 'line-duotone' || iconStyle === 'bold-duotone';

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden">
        <div
          onClick={() => {
            triggerHaptic('single');
            onClose();
          }}
          className="absolute inset-0 bg-slate-950/30 dark:bg-black/42 animate-backdrop-blur"
        />

        <div
          onClick={(e) => e.stopPropagation()}
          className="animate-slide-up relative z-10 w-full sm:max-w-lg glass-modal border rounded-t-[2rem] sm:rounded-3xl text-slate-900 dark:text-slate-100 max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl"
        >
          {/* Mobile drag handle */}
          <div className="flex justify-center pt-3 pb-1 sm:hidden shrink-0">
            <div className="w-10 h-1 rounded-full bg-slate-400/40 dark:bg-white/20 mx-auto" />
          </div>

          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-900/[0.06] dark:border-white/[0.06] px-5 sm:px-6 pt-3 sm:pt-5 pb-3.5 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-slate-900/[0.05] dark:bg-white/[0.08] border border-slate-900/[0.08] dark:border-white/[0.1] flex items-center justify-center shrink-0">
                <SolarIcon icon={Palette2Icon} allowAccentPrimary className="w-4 h-4 text-slate-950 dark:text-white" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-base font-medium tracking-tight text-slate-950 dark:text-white truncate">
                  {lang === 'bn' ? 'থিম ও আইকন স্টুডিও' : 'Theme & Icon Studio'}
                </h3>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('single');
                onClose();
              }}
              className="w-9 h-9 rounded-full bg-slate-900/[0.05] hover:bg-slate-900/[0.1] dark:bg-white/[0.06] dark:hover:bg-white/[0.12] border border-slate-900/[0.08] dark:border-white/[0.08] flex items-center justify-center transition-colors cursor-pointer text-slate-700 dark:text-slate-200 shrink-0 touch-press"
              aria-label={lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
            >
              <SolarIcon icon={CloseCircleIcon} className="w-4 h-4" />
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 min-h-0 overflow-y-auto hide-scrollbar p-5 sm:p-6 space-y-6">
            {/* Section 1: Surface Palette */}
            <div className="space-y-3">
              <label className={labelClass}>
                {lang === 'bn' ? 'সারফেস প্যালেট' : 'Surface Palette'}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {THEME_PALETTES.map((palette) => {
                  const isSelected = currentThemePalette === palette.id;
                  return (
                    <button
                      key={palette.id}
                      type="button"
                      onClick={() => handleSelectThemePalette(palette.id)}
                      className={`relative p-3 rounded-2xl flex flex-col gap-2 text-left transition-all cursor-pointer touch-press ${
                        isSelected
                          ? 'border-2 border-slate-950 dark:border-white bg-slate-950/[0.05] dark:bg-white/[0.1] shadow-sm'
                          : 'border border-slate-900/[0.08] dark:border-white/[0.08] bg-white/40 dark:bg-white/[0.03] hover:bg-white/70 dark:hover:bg-white/[0.07]'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <div className="flex items-center -space-x-1">
                          {palette.previewSwatches.map((hex, idx) => (
                            <span
                              key={idx}
                              className="w-4 h-4 rounded-full border border-white/50 dark:border-black/40 shadow-2xs"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                        {isSelected && (
                          <SolarIcon
                            icon={CheckCircleIcon}
                            weight="Bold"
                            className="w-4 h-4 text-slate-950 dark:text-white shrink-0"
                          />
                        )}
                      </div>
                      <span className="text-xs font-medium truncate text-slate-900 dark:text-white">
                        {lang === 'bn' ? palette.nameBn : palette.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Surface Depth Slider */}
              <div className="pt-1.5 space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className={lang === 'bn' ? 'text-[11px] font-medium tracking-normal' : 'micro-mono-label font-medium'}>
                    {lang === 'bn' ? 'সারফেস গভীরতা' : 'Surface Depth'}
                  </span>
                  <span className="font-mono text-[11px] tabular-nums">
                    {formatNumber(surfaceIntensity, lang)}%
                  </span>
                </div>
                <ScrollSafeSlider
                  min={0}
                  max={100}
                  step={1}
                  value={surfaceIntensity}
                  ariaLabel={lang === 'bn' ? 'সারফেস গভীরতা' : 'Surface Depth'}
                  onChange={(val) => {
                    triggerHaptic('tick');
                    handleIntensityChange(val);
                  }}
                />
              </div>
            </div>

            {/* Section 2: Icon Fill & Style */}
            <div className="space-y-3 pt-4 border-t border-slate-900/[0.06] dark:border-white/[0.06]">
              <div className="flex items-center justify-between gap-2">
                <label className={labelClass}>
                  {lang === 'bn' ? 'আইকন স্টাইল ও ফিল' : 'Icon Fill & Style'}
                </label>

                <div className="flex items-center gap-2 px-2.5 py-1 rounded-full bg-slate-900/[0.04] dark:bg-white/[0.06] text-slate-900 dark:text-white">
                  <SolarIcon icon={Wallet2Icon} allowAccentPrimary className="w-4 h-4" />
                  <SolarIcon icon={Chart2Icon} allowAccentPrimary className="w-4 h-4" />
                  <SolarIcon icon={BellIcon} allowAccentPrimary className="w-4 h-4" />
                </div>
              </div>

              {/* Style Weight Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {ICON_STYLE_OPTIONS.map((opt) => {
                  const isSelected = iconStyle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic('single');
                        setIconStyle(opt.id);
                        applyIconTheme({ style: opt.id });
                      }}
                      className={`p-2.5 rounded-2xl flex flex-col items-center gap-1.5 text-center transition-all cursor-pointer touch-press ${
                        isSelected
                          ? 'border-2 border-slate-950 dark:border-white bg-slate-950/[0.05] dark:bg-white/[0.1] shadow-sm'
                          : 'border border-slate-900/[0.08] dark:border-white/[0.08] bg-white/40 dark:bg-white/[0.03] hover:bg-white/70 dark:hover:bg-white/[0.07]'
                      }`}
                    >
                      <SolarIcon icon={Home2Icon} weight={opt.weight} allowAccentPrimary className="w-5 h-5" />
                      <span className="text-[11px] font-medium truncate text-slate-900 dark:text-white">
                        {lang === 'bn' ? opt.nameBn : opt.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Color Combo Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                {ICON_COLOR_COMBOS.map((combo) => {
                  const isSelected = iconCombo === combo.id;
                  const secondColor =
                    combo.id === 'custom'
                      ? iconCustomSecondary
                      : combo.secondaryHex;
                  const firstColor =
                    combo.id === 'custom' ? iconCustomPrimary : combo.primaryLight;
                  return (
                    <button
                      key={combo.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic('single');
                        setIconCombo(combo.id);
                        applyIconTheme({ combo: combo.id });
                      }}
                      className={`px-3 py-2 rounded-2xl flex items-center gap-2 text-left transition-all cursor-pointer touch-press ${
                        isSelected
                          ? 'border-2 border-slate-950 dark:border-white bg-slate-950/[0.05] dark:bg-white/[0.1] shadow-sm'
                          : 'border border-slate-900/[0.08] dark:border-white/[0.08] bg-white/40 dark:bg-white/[0.03] hover:bg-white/70 dark:hover:bg-white/[0.07]'
                      }`}
                    >
                      <div className="flex items-center -space-x-1 shrink-0">
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-white/50"
                          style={{ backgroundColor: firstColor }}
                        />
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-white/50"
                          style={{ backgroundColor: secondColor }}
                        />
                      </div>
                      <span className="text-[11px] font-medium truncate text-slate-900 dark:text-white">
                        {lang === 'bn' ? combo.nameBn : combo.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Conditional Custom Pickers */}
              {iconCombo === 'custom' && (
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <label className="surface-subcard border rounded-2xl px-3 py-2 flex items-center justify-between gap-2 cursor-pointer">
                    <span className="text-xs font-normal text-slate-700 dark:text-slate-200">
                      {lang === 'bn' ? 'মূল রঙ' : 'Primary'}
                    </span>
                    <div className="relative flex items-center gap-1.5">
                      <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                        {iconCustomPrimary}
                      </span>
                      <span
                        className="w-4 h-4 rounded-full border border-black/15 dark:border-white/25"
                        style={{ backgroundColor: iconCustomPrimary }}
                      />
                      <input
                        type="color"
                        value={iconCustomPrimary}
                        onChange={(e) => {
                          const hex = e.target.value.toUpperCase();
                          setIconCustomPrimary(hex);
                          applyIconTheme({ combo: 'custom', customPrimary: hex });
                        }}
                        className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                      />
                    </div>
                  </label>

                  <label className="surface-subcard border rounded-2xl px-3 py-2 flex items-center justify-between gap-2 cursor-pointer">
                    <span className="text-xs font-normal text-slate-700 dark:text-slate-200">
                      {lang === 'bn' ? 'ফিল টোন' : 'Fill Tone'}
                    </span>
                    <div className="relative flex items-center gap-1.5">
                      <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                        {iconCustomSecondary}
                      </span>
                      <span
                        className="w-4 h-4 rounded-full border border-black/15 dark:border-white/25"
                        style={{ backgroundColor: iconCustomSecondary }}
                      />
                      <input
                        type="color"
                        value={iconCustomSecondary}
                        onChange={(e) => {
                          const hex = e.target.value.toUpperCase();
                          setIconCustomSecondary(hex);
                          applyIconTheme({ combo: 'custom', customSecondary: hex });
                        }}
                        className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                      />
                    </div>
                  </label>
                </div>
              )}

              {/* Conditional Duotone Fill Opacity Slider */}
              {isDuotoneActive && (
                <div className="pt-1 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className={lang === 'bn' ? 'text-[11px] font-medium tracking-normal' : 'micro-mono-label font-medium'}>
                      {lang === 'bn' ? 'ডুওটোন ফিল স্বচ্ছতা' : 'Duotone Fill Opacity'}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums">
                      {formatNumber(iconFillOpacity, lang)}%
                    </span>
                  </div>
                  <ScrollSafeSlider
                    min={10}
                    max={100}
                    step={2}
                    value={iconFillOpacity}
                    ariaLabel={lang === 'bn' ? 'ডুওটোন ফিল স্বচ্ছতা' : 'Duotone Fill Opacity'}
                    onChange={(val) => {
                      triggerHaptic('tick');
                      setIconFillOpacity(val);
                      applyIconTheme({ fillOpacity: val });
                    }}
                  />
                </div>
              )}
            </div>

            {/* Section 4: Grain Texture */}
            <div className="space-y-3 pt-4 border-t border-slate-900/[0.06] dark:border-white/[0.06]">
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <label className={labelClass}>
                    {lang === 'bn' ? 'গ্রেন টেক্সচার' : 'Grain Texture'}
                  </label>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {lang === 'bn' ? 'ক্যানভাসে সূক্ষ্ম ফিল্ম-গ্রেইন ফিনিশ' : 'Subtle canvas grain finish'}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={bgTexture !== 'none'}
                  aria-label={lang === 'bn' ? 'গ্রেন টেক্সচার টগল' : 'Toggle Grain Texture'}
                  onClick={() => {
                    triggerHaptic('single');
                    const nextTex: BackgroundTextureId = bgTexture === 'none' ? 'grain' : 'none';
                    setBgTexture(nextTex);
                    applyBackgroundTexture(nextTex, bgTextureIntensity);
                  }}
                  className={`w-12 h-6 shrink-0 flex items-center rounded-full p-0.5 cursor-pointer transition-colors ${
                    bgTexture !== 'none' ? 'bg-slate-950 dark:bg-white' : 'bg-slate-900/15 dark:bg-white/15'
                  }`}
                >
                  <div className={`w-5 h-5 rounded-full shadow-xs transform transition-transform ${
                    bgTexture !== 'none'
                      ? 'translate-x-6 bg-white dark:bg-slate-950'
                      : 'translate-x-0 bg-white dark:bg-slate-200'
                  }`} />
                </button>
              </div>

              {bgTexture !== 'none' && (
                <div className="pt-1 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className={lang === 'bn' ? 'text-[11px] font-medium tracking-normal' : 'micro-mono-label font-medium'}>
                      {lang === 'bn' ? 'তীব্রতা' : 'Intensity'}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums">
                      {formatNumber(bgTextureIntensity, lang)}%
                    </span>
                  </div>
                  <ScrollSafeSlider
                    min={0}
                    max={100}
                    step={1}
                    value={bgTextureIntensity}
                    ariaLabel={lang === 'bn' ? 'তীব্রতা' : 'Intensity'}
                    onChange={(val) => {
                      triggerHaptic('tick');
                      setBgTextureIntensity(val);
                      applyBackgroundTexture(bgTexture, val);
                    }}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Modal Footer */}
          <div className="px-5 sm:px-6 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-4 flex items-center justify-between border-t border-slate-900/[0.06] dark:border-white/[0.06] bg-white/40 dark:bg-white/[0.02] backdrop-blur-md shrink-0">
            <button
              type="button"
              onClick={resetToDefault}
              className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white flex items-center gap-1.5 cursor-pointer py-1.5 px-2 rounded-full transition-colors"
            >
              <SolarIcon icon={RestartIcon} className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'ডিফল্ট রিসেট' : 'Reset Default'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('single');
                onClose();
              }}
              className="px-6 py-2.5 bg-slate-950 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-950 font-medium text-xs rounded-full cursor-pointer shadow-md active:scale-[0.97] transition-all"
            >
              {lang === 'bn' ? 'সম্পন্ন' : 'Done'}
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
