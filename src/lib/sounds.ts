// Web Audio API + Android Notification Stream UI sound effects engine
// Zero external assets, 100% offline, uniform perceived loudness across all channels
import { isNativeAndroid, playNativeSound } from './nativePlatform';

export type SoundChannel = 'keypad' | 'click' | 'touch' | 'toggle' | 'swipe';
export type SoundProfileId = 'studio' | 'soft' | 'mechanical' | 'glass';
export type ChannelTonePreset = 'deep' | 'balanced' | 'crisp' | 'bright';

export interface SoundSettings {
  profile: SoundProfileId;
  volume: number; // 0 - 100
  channels: Record<SoundChannel, boolean>;
  tones: Record<SoundChannel, ChannelTonePreset>;
}

const SOUND_SETTINGS_KEY = 'clyde_sound_settings_v1';
const LEGACY_KEYPAD_SOUND_KEY = 'custom_keypad_sound_enabled';

export const SOUND_PROFILE_OPTIONS: Array<{
  id: SoundProfileId;
  name: string;
  nameBn: string;
  desc: string;
  descBn: string;
}> = [
  {
    id: 'studio',
    name: 'Studio Acoustic',
    nameBn: 'স্টুডিও অ্যাকোস্টিক',
    desc: 'Warm balanced studio clicks',
    descBn: 'উষ্ণ ও ভারসাম্যপূর্ণ স্টুডিও সাউন্ড',
  },
  {
    id: 'soft',
    name: 'Soft Matte',
    nameBn: 'সফট ম্যাট',
    desc: 'Subtle hushed felt feedback',
    descBn: 'হালকা ও মৃদু স্পর্শ সাউন্ড',
  },
  {
    id: 'mechanical',
    name: 'Tactile Crisp',
    nameBn: 'ট্যাকটাইল ক্রিস্প',
    desc: 'Defined mechanical snap',
    descBn: 'স্পষ্ট মেকানিক্যাল ক্লিক',
  },
  {
    id: 'glass',
    name: 'Glass Harmonic',
    nameBn: 'গ্লাস হারমোনিক',
    desc: 'Clean melodic chimes',
    descBn: 'পরিচ্ছন্ন সুরেলা গ্লাস টোন',
  },
];

export const CHANNEL_TONE_OPTIONS: Array<{
  id: ChannelTonePreset;
  name: string;
  nameBn: string;
  multiplier: number;
}> = [
  { id: 'deep', name: 'Deep', nameBn: 'গভীর', multiplier: 0.72 },
  { id: 'balanced', name: 'Warm', nameBn: 'স্বাভাবিক', multiplier: 1.0 },
  { id: 'crisp', name: 'Crisp', nameBn: 'ক্রিস্প', multiplier: 1.28 },
  { id: 'bright', name: 'Bright', nameBn: 'উজ্জ্বল', multiplier: 1.56 },
];

const DEFAULT_SOUND_SETTINGS: SoundSettings = {
  profile: 'studio',
  volume: 50,
  channels: {
    keypad: false,
    click: false,
    touch: false,
    toggle: false,
    swipe: false,
  },
  tones: {
    keypad: 'balanced',
    click: 'balanced',
    touch: 'deep',
    toggle: 'crisp',
    swipe: 'balanced',
  },
};

let audioCtx: AudioContext | null = null;
const lastPlayedAt: Partial<Record<SoundChannel, number>> = {};

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function getSoundSettings(): SoundSettings {
  if (typeof window === 'undefined') return DEFAULT_SOUND_SETTINGS;
  try {
    const raw = localStorage.getItem(SOUND_SETTINGS_KEY);
    const legacyKeypad = localStorage.getItem(LEGACY_KEYPAD_SOUND_KEY);
    if (!raw) {
      return {
        ...DEFAULT_SOUND_SETTINGS,
        channels: {
          ...DEFAULT_SOUND_SETTINGS.channels,
          keypad: legacyKeypad === 'true',
        },
        tones: { ...DEFAULT_SOUND_SETTINGS.tones },
      };
    }
    const parsed = JSON.parse(raw);
    const keypadFlag =
      typeof parsed?.channels?.keypad === 'boolean'
        ? parsed.channels.keypad
        : legacyKeypad === 'true';

    return {
      profile: SOUND_PROFILE_OPTIONS.some((p) => p.id === parsed?.profile) ? parsed.profile : 'studio',
      volume: typeof parsed?.volume === 'number' ? Math.max(0, Math.min(100, Math.round(parsed.volume))) : 50,
      channels: {
        keypad: keypadFlag,
        click: Boolean(parsed?.channels?.click),
        touch: Boolean(parsed?.channels?.touch),
        toggle: Boolean(parsed?.channels?.toggle),
        swipe: Boolean(parsed?.channels?.swipe),
      },
      tones: {
        keypad: parsed?.tones?.keypad || 'balanced',
        click: parsed?.tones?.click || 'balanced',
        touch: parsed?.tones?.touch || 'deep',
        toggle: parsed?.tones?.toggle || 'crisp',
        swipe: parsed?.tones?.swipe || 'balanced',
      },
    };
  } catch {
    return DEFAULT_SOUND_SETTINGS;
  }
}

export function saveSoundSettings(next: SoundSettings): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SOUND_SETTINGS_KEY, JSON.stringify(next));
    localStorage.setItem(LEGACY_KEYPAD_SOUND_KEY, next.channels.keypad ? 'true' : 'false');
    window.dispatchEvent(new CustomEvent('clyde-sound-settings-changed', { detail: next }));
    window.dispatchEvent(new CustomEvent('keypad-sound-changed', { detail: { enabled: next.channels.keypad } }));
  } catch {}
}

export function updateSoundSettings(
  patch: Partial<Omit<SoundSettings, 'channels' | 'tones'>> & {
    channels?: Partial<Record<SoundChannel, boolean>>;
    tones?: Partial<Record<SoundChannel, ChannelTonePreset>>;
  }
): SoundSettings {
  const cur = getSoundSettings();
  const next: SoundSettings = {
    profile: patch.profile ?? cur.profile,
    volume: patch.volume !== undefined ? Math.max(0, Math.min(100, Math.round(patch.volume))) : cur.volume,
    channels: { ...cur.channels, ...(patch.channels || {}) },
    tones: { ...cur.tones, ...(patch.tones || {}) },
  };
  saveSoundSettings(next);
  return next;
}

export const isKeypadSoundEnabled = (): boolean => {
  if (typeof window === 'undefined') return false;
  if (localStorage.getItem('custom_keypad_enabled') === 'false') return false;
  return getSoundSettings().channels.keypad;
};

export const setKeypadSoundEnabled = (enabled: boolean): void => {
  updateSoundSettings({ channels: { keypad: enabled } });
};

function getToneMultiplier(preset: ChannelTonePreset): number {
  return CHANNEL_TONE_OPTIONS.find((t) => t.id === preset)?.multiplier ?? 1.0;
}

function getProfileParams(profile: SoundProfileId): {
  oscType: OscillatorType;
  accentWave: OscillatorType;
  decayScale: number;
  pitchScale: number;
  gainScale: number;
} {
  switch (profile) {
    case 'soft':
      return { oscType: 'sine', accentWave: 'sine', decayScale: 0.85, pitchScale: 0.78, gainScale: 0.78 };
    case 'mechanical':
      return { oscType: 'triangle', accentWave: 'square', decayScale: 0.72, pitchScale: 1.18, gainScale: 0.96 };
    case 'glass':
      return { oscType: 'sine', accentWave: 'triangle', decayScale: 1.35, pitchScale: 1.32, gainScale: 0.9 };
    case 'studio':
    default:
      return { oscType: 'sine', accentWave: 'triangle', decayScale: 1.0, pitchScale: 1.0, gainScale: 1.0 };
  }
}

export function playSound(
  channel: SoundChannel,
  variant: 'default' | 'tick' | 'delete' | 'done' | 'on' | 'off' = 'default',
  options?: { force?: boolean }
): void {
  if (typeof window === 'undefined') return;
  const settings = getSoundSettings();
  if (!options?.force) {
    if (!settings.channels[channel]) return;
    if (channel === 'keypad' && localStorage.getItem('custom_keypad_enabled') === 'false') return;
  }

  const nowMs = performance.now();
  const minGap = channel === 'keypad' || channel === 'touch' ? 18 : 35;
  if (!options?.force && nowMs - (lastPlayedAt[channel] || 0) < minGap) return;
  lastPlayedAt[channel] = nowMs;

  const vol01 = Math.max(0, Math.min(1, settings.volume / 100));
  if (vol01 <= 0.005) return;

  // On Android app: play via native AudioTrack routed to USAGE_NOTIFICATION_EVENT
  // so sounds respect the system notification stream with exact RMS loudness normalization.
  if (isNativeAndroid()) {
    playNativeSound(channel, vol01);
    return;
  }

  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const prof = getProfileParams(settings.profile);
    const toneMul = getToneMultiplier(settings.tones[channel]);
    // Equal-loudness normalized gain curve (compensates high-freq sensitivity so every channel feels identical in volume)
    const freqComp = toneMul > 1.1 ? 0.86 : toneMul < 0.85 ? 1.12 : 1.0;
    const masterGain = vol01 * 0.22 * prof.gainScale * freqComp;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (channel === 'keypad') {
      if (variant === 'delete') {
        const dur = 0.036 * prof.decayScale;
        osc.type = prof.oscType;
        osc.frequency.setValueAtTime(620 * toneMul * prof.pitchScale, now);
        osc.frequency.exponentialRampToValueAtTime(240 * toneMul, now + dur);
        gain.gain.setValueAtTime(masterGain, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + dur);
      } else if (variant === 'done') {
        const dur = 0.05 * prof.decayScale;
        osc.type = prof.accentWave;
        osc.frequency.setValueAtTime(700 * toneMul * prof.pitchScale, now);
        osc.frequency.exponentialRampToValueAtTime(920 * toneMul * prof.pitchScale, now + dur);
        gain.gain.setValueAtTime(masterGain, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + dur);
      } else {
        const dur = 0.028 * prof.decayScale;
        osc.type = prof.oscType;
        osc.frequency.setValueAtTime(760 * toneMul * prof.pitchScale, now);
        osc.frequency.exponentialRampToValueAtTime(340 * toneMul, now + dur);
        gain.gain.setValueAtTime(masterGain, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + dur);
      }
      return;
    }

    if (channel === 'click') {
      const dur = 0.03 * prof.decayScale;
      osc.type = prof.oscType;
      osc.frequency.setValueAtTime(780 * toneMul * prof.pitchScale, now);
      osc.frequency.exponentialRampToValueAtTime(320 * toneMul, now + dur);
      gain.gain.setValueAtTime(masterGain, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur);
      return;
    }

    if (channel === 'touch') {
      const dur = 0.026 * prof.decayScale;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660 * toneMul * prof.pitchScale, now);
      osc.frequency.exponentialRampToValueAtTime(280 * toneMul, now + dur);
      gain.gain.setValueAtTime(masterGain, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur);
      return;
    }

    if (channel === 'toggle') {
      const dur = 0.044 * prof.decayScale;
      const isOff = variant === 'off';
      osc.type = prof.accentWave;
      const startF = (isOff ? 780 : 620) * toneMul * prof.pitchScale;
      const endF = (isOff ? 540 : 860) * toneMul * prof.pitchScale;
      osc.frequency.setValueAtTime(startF, now);
      osc.frequency.exponentialRampToValueAtTime(endF, now + dur);
      gain.gain.setValueAtTime(masterGain, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur);
      return;
    }

    if (channel === 'swipe') {
      const dur = 0.056 * prof.decayScale;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(680 * toneMul * prof.pitchScale, now);
      filter.frequency.exponentialRampToValueAtTime(980 * toneMul * prof.pitchScale, now + dur);
      filter.Q.setValueAtTime(1.4, now);

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420 * toneMul * prof.pitchScale, now);
      osc.frequency.exponentialRampToValueAtTime(680 * toneMul * prof.pitchScale, now + dur);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(masterGain, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur);
    }
  } catch {
    // Graceful fallback if AudioContext cannot initialize
  }
}

export const playKeypadClick = (type: 'tick' | 'delete' | 'done' = 'tick'): void => {
  playSound('keypad', type);
};

let lastWheelTickAt = 0;

export const unlockWheelAudio = (): void => {
  try {
    getAudioContext();
  } catch {}
};

export const playWheelTick = (): void => {
  if (typeof window === 'undefined') return;
  const settings = getSoundSettings();
  const perfNow = performance.now();
  if (perfNow - lastWheelTickAt < 18) return;
  lastWheelTickAt = perfNow;

  if (isNativeAndroid()) {
    const vol01 = Math.max(0.18, Math.min(1, settings.volume / 100));
    playNativeSound('touch', vol01);
    return;
  }

  try {
    const ctx = getAudioContext();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.Q.setValueAtTime(1.8, now);

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1550, now);
    osc.frequency.exponentialRampToValueAtTime(380, now + 0.008);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.0012);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.011);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.012);
  } catch {}
};

// Lightweight global sound gesture listener for Touch, Click, and Toggle Slide events
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  let lastTouchSoundAt = 0;

  document.addEventListener(
    'click',
    (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || typeof target.closest !== 'function') return;
      if (target.closest('[data-keypad-root="true"]')) return;
      if (target.closest('[data-sound="none"]')) return;

      const interactive = target.closest(
        'button, [role="button"], a[href], [role="switch"], input[type="checkbox"], input[type="radio"], select, [data-sound]'
      ) as HTMLElement | null;
      if (!interactive) return;

      // Never play sound for disabled controls or no-op re-taps on already-selected options
      if (
        (interactive as HTMLButtonElement | HTMLInputElement).disabled ||
        interactive.getAttribute('aria-disabled') === 'true' ||
        interactive.closest('[aria-disabled="true"]') ||
        interactive.getAttribute('aria-selected') === 'true' ||
        interactive.getAttribute('data-sound-noop') === 'true'
      ) {
        return;
      }

      const now = performance.now();
      if (now - lastTouchSoundAt > 50) {
        lastTouchSoundAt = now;
        playSound('touch');
      }

      const explicit = target.closest('[data-sound]') as HTMLElement | null;
      const explicitChannel = explicit?.getAttribute('data-sound');
      if (explicitChannel === 'toggle') {
        const checked = explicit?.getAttribute('aria-checked');
        playSound('toggle', checked === 'true' ? 'off' : 'on');
        return;
      }
      if (explicitChannel === 'swipe') {
        playSound('swipe');
        return;
      }

      const switchEl = target.closest('[role="switch"], input[type="checkbox"], input[type="radio"]') as HTMLElement | null;
      if (switchEl) {
        const checked =
          switchEl instanceof HTMLInputElement
            ? switchEl.checked
            : switchEl.getAttribute('aria-checked') === 'true';
        playSound('toggle', checked ? 'on' : 'off');
        return;
      }

      const clickable = target.closest('button:not(:disabled), [role="button"], a[href], select');
      if (clickable) {
        playSound('click');
      }
    },
    { capture: true, passive: true }
  );
}
