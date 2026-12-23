import React from 'react';
import { triggerHaptic } from '../lib/haptics';

interface NeumorphicToggleVisualProps {
  checked: boolean;
  size?: 'sm' | 'md';
  tone?: 'blue' | 'emerald';
  className?: string;
}

export function NeumorphicToggleVisual({
  checked,
  size = 'md',
  tone = 'blue',
  className = '',
}: NeumorphicToggleVisualProps) {
  const isSm = size === 'sm';
  return (
    <span
      aria-hidden="true"
      className={`neu-toggle-track ${isSm ? 'neu-toggle-track--sm' : 'neu-toggle-track--md'} ${
        checked
          ? tone === 'emerald'
            ? 'neu-toggle-track--on-emerald'
            : 'neu-toggle-track--on'
          : 'neu-toggle-track--off'
      } ${className}`}
    >
      <span
        className={`neu-toggle-thumb ${isSm ? 'neu-toggle-thumb--sm' : 'neu-toggle-thumb--md'} ${
          checked
            ? isSm
              ? 'translate-x-[18px]'
              : 'translate-x-[24px]'
            : 'translate-x-0'
        }`}
      >
        <span
          className={`neu-toggle-dot ${isSm ? 'neu-toggle-dot--sm' : 'neu-toggle-dot--md'} ${
            checked
              ? tone === 'emerald'
                ? 'neu-toggle-dot--on-emerald'
                : 'neu-toggle-dot--on'
              : 'neu-toggle-dot--off'
          }`}
        />
      </span>
    </span>
  );
}

interface NeumorphicToggleProps {
  checked: boolean;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  size?: 'sm' | 'md';
  tone?: 'blue' | 'emerald';
  ariaLabel?: string;
  title?: string;
  disabled?: boolean;
  dataSound?: string;
  className?: string;
}

export default function NeumorphicToggle({
  checked,
  onClick,
  size = 'md',
  tone = 'blue',
  ariaLabel,
  title,
  disabled = false,
  dataSound = 'toggle',
  className = '',
}: NeumorphicToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      title={title}
      disabled={disabled}
      data-sound={dataSound}
      onClick={(e) => {
        if (!disabled) triggerHaptic('single');
        onClick(e);
      }}
      className={`inline-flex items-center justify-center shrink-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none select-none ${className}`}
    >
      <NeumorphicToggleVisual checked={checked} size={size} tone={tone} />
    </button>
  );
}
