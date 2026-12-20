import React, { createContext, useContext, useEffect, useState } from 'react';
import { SolarProvider  } from '@solar-icons/react';
import type { AltArrowDownIcon } from '@solar-icons/react/dynamic';
type DynamicIconProps = React.ComponentProps<typeof AltArrowDownIcon>;
import {
  getSavedAccentColor,
  getSavedIconCombo,
  getSavedIconCustomPrimary,
  getSavedIconCustomSecondary,
  getSavedIconFillOpacity,
  getSavedIconStyle,
  getIconResolvedColors,
  IconColorComboId,
  IconStyleId,
  SolarIconWeightId,
  syncIconRootCssVariables,
  toSolarWeight,
} from '../lib/accentTheme';

export interface SolarThemeContextValue {
  style: IconStyleId;
  weight: SolarIconWeightId;
  combo: IconColorComboId;
  fillOpacity: number;
  accentHex: string;
  primaryColorOnSurface: string | undefined;
  secondaryColor: string;
  secondaryOpacity: number;
}

const SolarThemeContext = createContext<SolarThemeContextValue>({
  style: 'line-duotone',
  weight: 'LineDuotone',
  combo: 'monochrome',
  fillOpacity: 50,
  accentHex: '#2E3035',
  primaryColorOnSurface: undefined,
  secondaryColor: '#64748B',
  secondaryOpacity: 0.5,
});

export function useSolarIconTheme() {
  return useContext(SolarThemeContext);
}

export const SolarThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [style, setStyle] = useState<IconStyleId>(() => getSavedIconStyle());
  const [combo, setCombo] = useState<IconColorComboId>(() => getSavedIconCombo());
  const [fillOpacity, setFillOpacity] = useState<number>(() => getSavedIconFillOpacity());
  const [customPrimary, setCustomPrimary] = useState<string>(() => getSavedIconCustomPrimary());
  const [customSecondary, setCustomSecondary] = useState<string>(() => getSavedIconCustomSecondary());
  const [accentHex, setAccentHex] = useState<string>(() => getSavedAccentColor());
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : true
  );
  const lastDarkRef = React.useRef<boolean>(isDark);

  useEffect(() => {
    syncIconRootCssVariables();

    const onIconChanged = () => {
      const darkNow = document.documentElement.classList.contains('dark');
      lastDarkRef.current = darkNow;
      setIsDark(darkNow);
      setAccentHex(getSavedAccentColor(darkNow));
      setStyle(getSavedIconStyle());
      setCombo(getSavedIconCombo(darkNow));
      setFillOpacity(getSavedIconFillOpacity());
      setCustomPrimary(getSavedIconCustomPrimary());
      setCustomSecondary(getSavedIconCustomSecondary());
    };

    const onAccentChanged = () => {
      setAccentHex(getSavedAccentColor());
    };

    const observer =
      typeof MutationObserver !== 'undefined'
        ? new MutationObserver(() => {
            const darkNow = document.documentElement.classList.contains('dark');
            if (darkNow === lastDarkRef.current) return;
            lastDarkRef.current = darkNow;
            setIsDark(darkNow);
            setCombo(getSavedIconCombo(darkNow));
            setFillOpacity(getSavedIconFillOpacity());
            setAccentHex(getSavedAccentColor(darkNow));
            syncIconRootCssVariables(darkNow);
          })
        : null;

    if (observer) {
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['class'],
      });
    }

    window.addEventListener('clyde-icon-theme-changed', onIconChanged);
    window.addEventListener('solar-icon-theme-changed', onIconChanged);
    window.addEventListener('accent-color-changed', onAccentChanged);
    return () => {
      observer?.disconnect();
      window.removeEventListener('clyde-icon-theme-changed', onIconChanged);
      window.removeEventListener('solar-icon-theme-changed', onIconChanged);
      window.removeEventListener('accent-color-changed', onAccentChanged);
    };
  }, []);

  const resolved = getIconResolvedColors(combo, accentHex, isDark, customPrimary, customSecondary);
  const secondaryOpacity = fillOpacity / 100;
  const weight = toSolarWeight(style);

  return (
    <SolarThemeContext.Provider
      value={{
        style,
        weight,
        combo,
        fillOpacity,
        accentHex,
        primaryColorOnSurface: resolved.primaryColorOnSurface,
        secondaryColor: resolved.secondaryColor,
        secondaryOpacity,
      }}
    >
      <SolarProvider
        color="currentColor"
        secondaryColor={resolved.secondaryColor}
        secondaryOpacity={secondaryOpacity}
        strokeWidth={1.5}
      >
        {children}
      </SolarProvider>
    </SolarThemeContext.Provider>
  );
};

export type DynamicSolarComponent = React.ComponentType<DynamicIconProps>;

interface SolarIconProps extends Omit<DynamicIconProps, 'weight'> {
  icon: DynamicSolarComponent;
  weight?: SolarIconWeightId;
  /** When true, applies active icon combo primary tint on neutral UI surfaces */
  allowAccentPrimary?: boolean;
}

/**
 * Theme-synchronized Icon wrapper.
 * Automatically binds active icon style (Linear, LineDuo, BoldDuo, Solid),
 * duotone color combination, and duotone fill opacity from user theme settings.
 */
export const SolarIcon: React.FC<SolarIconProps> = ({
  icon: IconComponent,
  weight: weightOverride,
  allowAccentPrimary = false,
  color,
  secondaryColor,
  secondaryOpacity,
  strokeWidth,
  className = '',
  ...rest
}) => {
  const ctx = useSolarIconTheme();
  const resolvedWeight = weightOverride ?? ctx.weight;
  const resolvedColor =
    color !== undefined
      ? color
      : allowAccentPrimary && ctx.primaryColorOnSurface
      ? ctx.primaryColorOnSurface
      : undefined;

  return (
    <IconComponent
      weight={resolvedWeight}
      color={resolvedColor}
      secondaryColor={secondaryColor ?? ctx.secondaryColor}
      secondaryOpacity={secondaryOpacity ?? ctx.secondaryOpacity}
      strokeWidth={strokeWidth ?? 1.5}
      className={`clyde-themed-icon ${className}`}
      {...rest}
    />
  );
};
