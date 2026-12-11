import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  FingerprintIcon,
  ShieldCheckIcon,
  Logout2Icon,
  Sun2Icon,
  MoonIcon,
  GlobalIcon,
  RestartIcon,
} from '@solar-icons/react/dynamic';
import { AnimatePresence, motion } from 'motion/react';
import { SolarIcon } from './SolarIcon';
import { ClydeMark, ClydeWordmark } from './ClydeLogo';
import { verifyBiometricCredential } from '../lib/biometrics';
import { triggerHaptic } from '../lib/haptics';
import { Language } from '../lib/translations';
import { usePrefersReducedMotion } from './MotionPrimitives';
import { isWatermarkEnabled } from '../lib/accentTheme';

interface BiometricLockScreenProps {
  userId: string;
  userEmail?: string | null;
  userName?: string | null;
  lang: Language;
  onLangChange: (lang: Language) => void;
  theme: 'light' | 'dark';
  onThemeChange: (theme: 'light' | 'dark', origin?: { x: number; y: number }) => void;
  onUnlocked: () => void;
  onSignOut: () => void;
}

export default function BiometricLockScreen({
  userId,
  userEmail,
  userName,
  lang,
  onLangChange,
  theme,
  onThemeChange,
  onUnlocked,
  onSignOut,
}: BiometricLockScreenProps) {
  const [verifying, setVerifying] = useState(false);
  const [verifiedSuccess, setVerifiedSuccess] = useState(false);
  const [authFailed, setAuthFailed] = useState(false);
  const [watermarkOn, setWatermarkOn] = useState<boolean>(() => isWatermarkEnabled());
  const reducedMotion = usePrefersReducedMotion();
  const busyRef = useRef(false);

  useEffect(() => {
    const syncWatermark = () => setWatermarkOn(isWatermarkEnabled());
    window.addEventListener('clyde-watermark-changed', syncWatermark);
    window.addEventListener('storage', syncWatermark);
    return () => {
      window.removeEventListener('clyde-watermark-changed', syncWatermark);
      window.removeEventListener('storage', syncWatermark);
    };
  }, []);

  const displayName = (userName || userEmail?.split('@')[0] || 'CLYDE Member').trim();
  const displayInitial = displayName.charAt(0).toUpperCase() || 'C';

  const handleAuthenticate = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    triggerHaptic('single');
    setVerifying(true);
    setAuthFailed(false);

    const res = await verifyBiometricCredential(userId);
    if (res.success) {
      setVerifiedSuccess(true);
      setVerifying(false);
      setAuthFailed(false);
      triggerHaptic('double');
      window.setTimeout(() => {
        onUnlocked();
      }, reducedMotion ? 80 : 280);
    } else {
      busyRef.current = false;
      setVerifying(false);
      setAuthFailed(true);
      triggerHaptic([120, 80, 120]);
    }
  }, [userId, onUnlocked, reducedMotion]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      handleAuthenticate();
    }, 320);
    return () => window.clearTimeout(timer);
  }, [handleAuthenticate]);

  const statusKey = verifiedSuccess
    ? 'unlocked'
    : verifying
      ? 'verifying'
      : authFailed
        ? 'failed'
        : 'ready';

  const statusHeadline = verifiedSuccess
    ? lang === 'bn'
      ? 'যাচাই সম্পন্ন'
      : 'Unlocked'
    : verifying
      ? lang === 'bn'
        ? 'পরিচয় যাচাই চলছে'
        : 'Verifying Identity'
      : authFailed
        ? lang === 'bn'
          ? 'যাচাই প্রয়োজন — আবার চেষ্টা করুন'
          : 'Verification Required'
        : lang === 'bn'
          ? 'খতিয়ান আনলক করুন'
          : 'Unlock Ledger';

  const statusSubtitle = verifiedSuccess
    ? lang === 'bn'
      ? 'আপনার খতিয়ান প্রস্তুত করা হচ্ছে'
      : 'Opening your workspace'
    : verifying
      ? lang === 'bn'
        ? 'ডিভাইস পাসকি বা সেন্সর নিশ্চিত করুন'
        : 'Confirm with Face ID, Touch ID, or passkey'
      : authFailed
        ? lang === 'bn'
          ? 'বায়োমেট্রিক যাচাই মিলেনি · পুনরায় সেন্সর স্পর্শ করুন'
          : 'Verification did not complete · Tap sensor to try again'
        : lang === 'bn'
          ? 'নিরাপদ প্রবেশের জন্য বায়োমেট্রিক সেন্সর স্পর্শ করুন'
          : 'Touch sensor or tap below to verify access';

  return (
    <div
      id="biometric_auth_view"
      className="min-h-[100dvh] app-canvas-bg text-slate-900 dark:text-slate-100 flex flex-col justify-between px-5 py-6 sm:p-8 no-select transition-colors relative overflow-hidden"
    >
      {/* Matching App / Login Atmosphere Backdrop */}
      <div className="app-ambient-backdrop" aria-hidden="true">
        <div className="app-ambient-grid" />
        <div className="app-ambient-noise" />
      </div>

      {/* Matching Architectural Geometrical Canvas Lines from Login / App Background */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1200 900"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.05] dark:opacity-[0.06]"
      >
        <circle cx="900" cy="240" r="320" stroke="currentColor" strokeWidth="0.75" />
        <circle cx="900" cy="240" r="460" stroke="currentColor" strokeWidth="0.6" strokeDasharray="5 7" />
        <circle cx="240" cy="720" r="280" stroke="currentColor" strokeWidth="0.6" />
        <line x1="0" y1="240" x2="1200" y2="240" stroke="currentColor" strokeWidth="0.5" />
        <line x1="900" y1="0" x2="900" y2="900" stroke="currentColor" strokeWidth="0.5" />
        <path d="M120 820 L980 60" stroke="currentColor" strokeWidth="0.55" />
      </svg>

      {watermarkOn && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed -right-12 -bottom-14 sm:-right-10 sm:-bottom-16 z-0 opacity-[0.028] dark:opacity-[0.038] text-slate-950 dark:text-white select-none"
        >
          <ClydeMark size={320} label="" className="w-[240px] h-[360px] sm:w-[320px] sm:h-[482px]" />
        </div>
      )}

      {/* Clean Top Utility Row — Theme & Language Controls */}
      <header className="relative z-10 w-full max-w-4xl mx-auto flex items-center justify-end pt-0.5">
        <div className="hidden md:flex items-center gap-2">
          <button
            type="button"
            onClick={(e) => {
              triggerHaptic('single');
              const iconEl = e.currentTarget.querySelector('svg');
              const rect = (iconEl ?? e.currentTarget).getBoundingClientRect();
              onThemeChange(theme === 'dark' ? 'light' : 'dark', {
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height / 2,
              });
            }}
            className="touch-press px-3.5 py-2 surface-glass-interactive border rounded-full text-slate-800 dark:text-slate-200 cursor-pointer flex items-center gap-2 text-xs font-medium"
          >
            <SolarIcon icon={theme === 'dark' ? Sun2Icon : MoonIcon} size={14} />
            <span>{theme === 'dark' ? (lang === 'bn' ? 'লাইট' : 'Light') : (lang === 'bn' ? 'ডার্ক' : 'Dark')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('single');
              onLangChange(lang === 'bn' ? 'en' : 'bn');
            }}
            className="touch-press px-3.5 py-2 surface-glass-interactive border rounded-full font-medium text-xs text-slate-800 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <SolarIcon icon={GlobalIcon} size={14} />
            <span>{lang === 'bn' ? 'English' : 'বাংলা'}</span>
          </button>
        </div>
      </header>

      {/* Center Stage — Prominent CLYDE Wordmark Text Logo Above Fingerprint Sensor */}
      <main className="relative z-10 w-full max-w-sm mx-auto flex flex-col items-center text-center my-auto py-8 space-y-8 animate-reveal">
        <div className="text-slate-950 dark:text-white opacity-95">
          <ClydeWordmark height={24} />
        </div>

        {/* Interactive Biometric Ring & Sensor Orb */}
        <div className="relative flex flex-col items-center">
          <div className="relative flex items-center justify-center w-36 h-36">
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute inset-2 rounded-full blur-xl transition-opacity duration-300 ${
                verifying || verifiedSuccess || authFailed ? 'opacity-70' : 'opacity-40'
              }`}
              style={{
                background: verifiedSuccess
                  ? 'radial-gradient(circle, rgba(16, 185, 129, 0.28) 0%, transparent 72%)'
                  : authFailed
                    ? 'radial-gradient(circle, rgba(225, 29, 72, 0.24) 0%, transparent 72%)'
                    : 'radial-gradient(circle, var(--accent-glow) 0%, transparent 72%)',
              }}
            />

            <svg
              aria-hidden="true"
              viewBox="0 0 144 144"
              className={`pointer-events-none absolute inset-0 w-full h-full ${
                verifying && !reducedMotion ? 'animate-spin' : ''
              }`}
              style={verifying && !reducedMotion ? { animationDuration: '1.6s' } : undefined}
            >
              <circle
                cx="72"
                cy="72"
                r="66"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
                className={
                  authFailed
                    ? 'text-ledger-red opacity-35 transition-colors duration-300'
                    : 'text-slate-900/[0.08] dark:text-white/[0.1] transition-colors duration-300'
                }
              />
              {(verifying || verifiedSuccess) && (
                <circle
                  cx="72"
                  cy="72"
                  r="66"
                  fill="none"
                  stroke={verifiedSuccess ? '#10b981' : 'var(--accent-color)'}
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeDasharray={verifiedSuccess ? '415 415' : '96 319'}
                  className="transition-all duration-300"
                />
              )}
            </svg>

            <button
              type="button"
              onClick={handleAuthenticate}
              disabled={verifying || verifiedSuccess}
              aria-label={lang === 'bn' ? 'বায়োমেট্রিক দিয়ে আনলক করুন' : 'Authenticate with Biometrics'}
              className={`touch-press relative w-28 h-28 rounded-full border flex items-center justify-center transition-all duration-200 cursor-pointer focus-visible:outline-none ${
                verifiedSuccess
                  ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-500 shadow-lg scale-[1.03]'
                  : verifying
                    ? 'surface-hero-glass text-[var(--accent-color)] scale-[0.98]'
                    : authFailed
                      ? 'surface-hero-glass text-ledger-red border-ledger-red-subtle'
                      : 'surface-hero-glass text-slate-950 dark:text-white hover:scale-[1.02]'
              }`}
            >
              {verifiedSuccess ? (
                <SolarIcon icon={ShieldCheckIcon} size={42} />
              ) : (
                <SolarIcon icon={FingerprintIcon} size={42} />
              )}
            </button>
          </div>

          <div className="mt-6 min-h-[68px] flex flex-col items-center justify-start">
            <AnimatePresence mode="wait">
              <motion.div
                key={statusKey}
                initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-1.5 text-center"
              >
                <h1
                  className={`text-2xl sm:text-[26px] font-display font-light tracking-tight text-balance transition-colors duration-200 ${
                    authFailed
                      ? 'text-ledger-red'
                      : verifiedSuccess
                        ? 'text-ledger-green'
                        : 'text-slate-950 dark:text-white'
                  }`}
                >
                  {statusHeadline}
                </h1>
                <p
                  className={`text-xs sm:text-[13px] font-light max-w-[260px] mx-auto leading-relaxed transition-colors duration-200 ${
                    authFailed
                      ? 'text-ledger-red opacity-85'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {statusSubtitle}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* Clean Unboxed Identity Lockup */}
        <div className="w-full pt-5 border-t border-slate-900/[0.08] dark:border-white/[0.08] flex items-center justify-center gap-3">
          <div
            aria-hidden="true"
            className="w-9 h-9 rounded-full bg-slate-950 dark:bg-white text-white dark:text-slate-950 font-display font-normal text-sm flex items-center justify-center shrink-0"
          >
            {displayInitial}
          </div>
          <div className="text-left min-w-0">
            <div className="text-sm font-medium text-slate-950 dark:text-white truncate leading-tight">
              {displayName}
            </div>
            {userEmail && (
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {userEmail}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Bottom Thumb-Zone Actions */}
      <footer className="relative z-10 w-full max-w-sm mx-auto space-y-2.5 pb-2">
        <button
          type="button"
          onClick={handleAuthenticate}
          disabled={verifying || verifiedSuccess}
          className="touch-press w-full py-3.5 px-6 rounded-full font-medium text-sm flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-65 whitespace-nowrap shrink-0"
          style={{
            backgroundColor: verifiedSuccess ? '#10b981' : 'var(--accent-color)',
            color: verifiedSuccess ? '#FFFFFF' : 'var(--accent-contrast)',
            boxShadow: '0 12px 26px -10px var(--accent-glow), inset 0 1px 0 rgba(255,255,255,0.22)',
          }}
        >
          {verifiedSuccess ? (
            <>
              <SolarIcon icon={ShieldCheckIcon} size={17} />
              <span>{lang === 'bn' ? 'আনলক হচ্ছে...' : 'Unlocking...'}</span>
            </>
          ) : verifying ? (
            <>
              <SolarIcon icon={RestartIcon} size={17} className={reducedMotion ? '' : 'animate-spin'} />
              <span>{lang === 'bn' ? 'যাচাই চলছে...' : 'Verifying...'}</span>
            </>
          ) : authFailed ? (
            <>
              <SolarIcon icon={FingerprintIcon} size={17} />
              <span>{lang === 'bn' ? 'আবার চেষ্টা করুন' : 'Try Again'}</span>
            </>
          ) : (
            <>
              <SolarIcon icon={FingerprintIcon} size={17} />
              <span>{lang === 'bn' ? 'বায়োমেট্রিক দিয়ে খুলুন' : 'Authenticate'}</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('double');
            onSignOut();
          }}
          className="touch-press w-full py-2.5 text-slate-500 hover:text-ledger-red dark:text-slate-400 font-medium text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
        >
          <SolarIcon icon={Logout2Icon} size={14} />
          <span>{lang === 'bn' ? 'অন্য অ্যাকাউন্ট / লগআউট' : 'Switch Account'}</span>
        </button>
      </footer>
    </div>
  );
}
