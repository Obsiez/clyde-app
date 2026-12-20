import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftIcon,
  CheckCircleIcon,
  CopyIcon,
  SquareShareLineIcon,
  BankIcon,
  MoonIcon,
  QrCodeIcon,
  RefreshIcon,
  SmartphoneIcon,
  Sun2Icon,
  CloseCircleIcon,
} from '@solar-icons/react/dynamic';
import { toast  } from 'sonner';
import { BankAccountEntry, MfsAccountEntry, PaymentStashProfile  } from '../types';
import { triggerHaptic  } from '../lib/haptics';
import {
  fetchPaymentStashForViewer,
  getBankLogoUrl,
  getMfsLogoUrl,
  getMfsPresetMeta,
  getOwnerQrId,
  preloadPaymentLogos,
} from '../lib/paymentStash';
import { Language  } from '../lib/translations';
import { openExternalLink } from '../lib/externalLinks';
import { useBackLayer } from '../lib/backNavigation';
import { ClydeWordmark  } from './ClydeLogo';
import { SolarIcon  } from './SolarIcon';
import ModalPortal, { useModalScrollLock } from './ModalPortal';

function CopyActionButton({
  copied,
  onClick,
  lang,
}: {
  copied: boolean;
  onClick: () => void;
  lang: Language;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-live="polite"
      aria-label={copied ? (lang === 'bn' ? 'কপি হয়েছে' : 'Copied') : (lang === 'bn' ? 'কপি করুন' : 'Copy')}
      title={copied ? (lang === 'bn' ? 'কপি হয়েছে' : 'Copied') : (lang === 'bn' ? 'কপি করুন' : 'Copy')}
      className="w-10 h-10 -mr-1.5 inline-grid place-items-center bg-transparent border-0 p-0 cursor-pointer touch-press shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 dark:focus-visible:ring-white/25 rounded-lg"
    >
      <span
        aria-hidden={copied}
        className={`col-start-1 row-start-1 flex items-center justify-center text-slate-400 hover:text-slate-900 dark:text-slate-500 dark:hover:text-white transition-[opacity,transform,color] duration-200 ease-out ${
          copied ? 'opacity-0 scale-75 pointer-events-none' : 'opacity-100 scale-100'
        }`}
      >
        <SolarIcon icon={CopyIcon} className="w-[18px] h-[18px]" />
      </span>

      <span
        aria-hidden={!copied}
        className={`col-start-1 row-start-1 flex items-center justify-center text-emerald-600 dark:text-emerald-400 transition-[opacity,transform] duration-200 ease-out ${
          copied ? 'opacity-100 scale-100' : 'opacity-0 scale-75 pointer-events-none'
        }`}
      >
        <SolarIcon icon={CheckCircleIcon} className="w-[19px] h-[19px]" />
      </span>
    </button>
  );
}

interface PaymentStashContentProps {
  profile: PaymentStashProfile | null;
  loading: boolean;
  lang: Language;
  onScanAnother?: () => void;
  onBackToApp?: () => void;
}

export function PaymentStashReadOnlyContent({
  profile,
  loading,
  lang,
  onScanAnother,
  onBackToApp,
}: PaymentStashContentProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const [brokenAvatar, setBrokenAvatar] = useState(false);

  useEffect(() => {
    setBrokenAvatar(false);
  }, [profile?.ownerPhotoUrl]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopy = async (text: string, key: string) => {
    if (!text) return;
    triggerHaptic('single');
    try {
      await navigator.clipboard.writeText(text);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      setCopiedKey(key);
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
        copyTimerRef.current = null;
      }, 1900);
    } catch {
      toast.error(lang === 'bn' ? 'কপি করা যায়নি' : 'Failed to copy');
    }
  };

  const handleCopyAllBank = (bank: BankAccountEntry) => {
    const lines = [
      `Bank Name: ${bank.bankName}`,
      `Account Name: ${bank.accountName}`,
      `Account Number: ${bank.accountNumber}`,
    ];
    if (bank.branchName) lines.push(`Branch Name: ${bank.branchName}`);
    if (bank.routingNumber) lines.push(`Routing Number: ${bank.routingNumber}`);
    handleCopy(lines.join('\n'), `bank-all-${bank.id}`);
  };

  if (loading && !profile) {
    return (
      <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
        <SolarIcon icon={RefreshIcon} className="w-6 h-6 animate-spin" />
        <span className="text-xs font-medium">
          {lang === 'bn' ? 'পেমেন্ট তথ্য লোড হচ্ছে...' : 'Loading payment details...'}
        </span>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="py-12 px-4 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl surface-subcard border mx-auto flex items-center justify-center text-slate-400">
          <SolarIcon icon={QrCodeIcon} className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h3 className="font-display text-base font-medium text-slate-950 dark:text-white">
            {lang === 'bn' ? 'পেমেন্ট তথ্য পাওয়া যায়নি' : 'Payment Details Not Found'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
            {lang === 'bn'
              ? 'এই ব্যবহারকারীর কোনো পেমেন্ট তথ্য এখনো যুক্ত করা হয়নি।'
              : 'No payment information has been added for this account yet.'}
          </p>
        </div>
        {onBackToApp && (
          <button
            type="button"
            onClick={onBackToApp}
            className="mt-2 px-4 py-2 rounded-full sig-btn-surface border text-xs font-medium cursor-pointer touch-press"
          >
            {lang === 'bn' ? 'ফিরে যান' : 'Go Back'}
          </button>
        )}
      </div>
    );
  }

  const mfsList = profile.mfsAccounts || [];
  const bankList = profile.bankAccounts || [];
  const hasAny = mfsList.length > 0 || bankList.length > 0;
  const qrId = profile.qrId || getOwnerQrId(profile.ownerUid);

  return (
    <div className="payment-details-surface space-y-5">
      {/* Owner Header Card */}
      <div className="surface-subcard border rounded-3xl p-4 sm:p-5 flex items-center gap-3.5">
        {profile.ownerPhotoUrl && !brokenAvatar ? (
          <img
            src={profile.ownerPhotoUrl}
            alt={profile.ownerName}
            loading="eager"
            decoding="sync"
            onError={() => setBrokenAvatar(true)}
            referrerPolicy="no-referrer"
            className="w-13 h-13 rounded-full object-cover border border-slate-900/10 dark:border-white/15 shrink-0"
          />
        ) : (
          <div className="w-13 h-13 rounded-full sig-btn-surface border font-display font-medium text-lg flex items-center justify-center shrink-0">
            {(profile.ownerName || 'C').charAt(0).toUpperCase()}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <span className={lang === 'bn' ? 'text-[10.5px] font-medium text-slate-500 dark:text-slate-400 block' : 'micro-mono-label font-medium text-slate-500 dark:text-slate-400 block'}>
            {lang === 'bn' ? 'অ্যাকাউন্ট মালিক' : 'Owner Account'}
          </span>
          <h2 className="font-display text-lg font-medium text-slate-950 dark:text-white truncate leading-snug">
            {profile.ownerName}
          </h2>
          <div className="text-[11px] font-mono font-medium text-slate-400 mt-0.5">
            ID: {qrId}
          </div>
        </div>
      </div>

      {!hasAny && (
        <div className="p-6 rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500 dark:text-slate-400">
          {lang === 'bn'
            ? 'এই ব্যবহারকারী এখনো কোনো MFS বা ব্যাংক অ্যাকাউন্ট যোগ করেননি।'
            : 'No payment accounts have been added yet.'}
        </div>
      )}

      {/* MFS Section */}
      {mfsList.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h3 className={lang === 'bn' ? 'text-xs font-medium text-slate-600 dark:text-slate-300' : 'micro-mono-label font-medium text-slate-500 dark:text-slate-400'}>
              {lang === 'bn' ? 'মোবাইল ব্যাংকিং' : 'Mobile Banking'}
            </h3>
            <span className="font-mono text-[11px] text-slate-400">{mfsList.length}</span>
          </div>

          <div className="space-y-2">
            {mfsList.map((mfs: MfsAccountEntry) => {
              const preset = getMfsPresetMeta(mfs.provider);
              const presetLogo = getMfsLogoUrl(mfs.provider);
              const logoUrl = mfs.provider === 'other' ? (mfs.customLogoUrl || null) : presetLogo;
              const displayProvider = preset
                ? lang === 'bn'
                  ? `${preset.name} (${preset.nameBn})`
                  : preset.name
                : mfs.customName || (lang === 'bn' ? 'মোবাইল ব্যাংকিং' : 'Mobile Banking');
              const isCopied = copiedKey === `mfs-${mfs.id}`;

              return (
                <div
                  key={mfs.id}
                  className="surface-subcard border rounded-2xl p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-11 h-11 aspect-square flex items-center justify-center shrink-0">
                      {logoUrl ? (
                        <img
                          src={logoUrl}
                          alt={displayProvider}
                          loading="eager"
                          decoding="sync"
                          className="max-w-full max-h-full w-auto h-auto object-contain block"
                          draggable={false}
                        />
                      ) : (
                        <SolarIcon icon={SmartphoneIcon} className="w-6 h-6 text-slate-700 dark:text-slate-200" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-slate-950 dark:text-white truncate">
                        {displayProvider}
                      </div>
                      <div className="font-mono text-sm sm:text-base font-medium text-slate-900 dark:text-slate-100 tracking-wide mt-0.5 select-all truncate">
                        {mfs.number}
                      </div>
                    </div>
                  </div>

                  <CopyActionButton
                    copied={isCopied}
                    onClick={() => handleCopy(mfs.number, `mfs-${mfs.id}`)}
                    lang={lang}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Bank Section */}
      {bankList.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h3 className={lang === 'bn' ? 'text-xs font-medium text-slate-600 dark:text-slate-300' : 'micro-mono-label font-medium text-slate-500 dark:text-slate-400'}>
              {lang === 'bn' ? 'ব্যাংক অ্যাকাউন্ট' : 'Bank Accounts'}
            </h3>
            <span className="font-mono text-[11px] text-slate-400">{bankList.length}</span>
          </div>

          <div className="space-y-3">
            {bankList.map((bank: BankAccountEntry) => {
              const allCopied = copiedKey === `bank-all-${bank.id}`;
              const bankLogo = bank.logoUrl || getBankLogoUrl(bank.bankId, bank.bankName);

              return (
                <div
                  key={bank.id}
                  className="surface-subcard border rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 aspect-square flex items-center justify-center shrink-0">
                        {bankLogo ? (
                          <img
                            src={bankLogo}
                            alt={bank.bankName}
                            loading="eager"
                            decoding="sync"
                            className="max-w-full max-h-full w-auto h-auto object-contain block"
                            draggable={false}
                          />
                        ) : (
                          <SolarIcon icon={BankIcon} className="w-5 h-5 text-slate-700 dark:text-slate-200" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="font-display text-sm font-medium text-slate-950 dark:text-white truncate">
                          {bank.bankName}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-300 font-medium truncate">
                          {bank.accountName}
                        </div>
                      </div>
                    </div>

                    <CopyActionButton
                      copied={allCopied}
                      onClick={() => handleCopyAllBank(bank)}
                      lang={lang}
                    />
                  </div>

                  {/* Account Number */}
                  <div className="rounded-xl bg-white/60 dark:bg-black/25 border border-slate-900/[0.07] dark:border-white/[0.07] px-3 py-2.5">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                      {lang === 'bn' ? 'অ্যাকাউন্ট নম্বর' : 'Account Number'}
                    </div>
                    <div className="font-mono text-sm font-medium text-slate-950 dark:text-white select-all truncate mt-0.5">
                      {bank.accountNumber}
                    </div>
                  </div>

                  {/* Optional Branch & Routing */}
                  {(bank.branchName || bank.routingNumber) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {bank.branchName && (
                        <div className="rounded-xl bg-slate-900/[0.03] dark:bg-white/[0.03] border border-slate-900/[0.06] dark:border-white/[0.06] px-3 py-2 min-w-0">
                          <div className="text-[10px] text-slate-400 font-medium">
                            {lang === 'bn' ? 'শাখা' : 'Branch'}
                          </div>
                          <div className="font-medium text-slate-800 dark:text-slate-200 truncate">
                            {bank.branchName}
                          </div>
                        </div>
                      )}

                      {bank.routingNumber && (
                        <div className="rounded-xl bg-slate-900/[0.03] dark:bg-white/[0.03] border border-slate-900/[0.06] dark:border-white/[0.06] px-3 py-2 min-w-0">
                          <div className="text-[10px] text-slate-400 font-medium">
                            {lang === 'bn' ? 'রাউটিং নম্বর' : 'Routing Number'}
                          </div>
                          <div className="font-mono font-medium text-slate-800 dark:text-slate-200 truncate">
                            {bank.routingNumber}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {onScanAnother && (
        <button
          type="button"
          onClick={onScanAnother}
          className="w-full py-3 px-4 rounded-full sig-btn-surface border text-xs sm:text-sm font-medium flex items-center justify-center gap-2 cursor-pointer transition-colors touch-press shadow-xs"
        >
          <SolarIcon icon={QrCodeIcon} weight="Bold" className="w-4 h-4" />
          <span>{lang === 'bn' ? 'আরেকটি QR স্ক্যান করুন' : 'Scan Another QR'}</span>
        </button>
      )}
    </div>
  );
}

/* ============================================================================
 * FULLSCREEN STANDALONE PAYMENT DETAILS PAGE (External Camera / Browser)
 * ============================================================================ */
interface StandaloneStashPageProps {
  ownerUid: string;
  inlineFallback: PaymentStashProfile | null;
  lang: Language;
  onLangChange: (lang: Language) => void;
  theme: 'light' | 'dark';
  onThemeChange: (theme: 'light' | 'dark', origin?: { x: number; y: number }) => void;
  onContinueToApp: () => void;
}

export function StandalonePaymentStashPage({
  ownerUid,
  inlineFallback,
  lang,
  onLangChange,
  theme,
  onThemeChange,
  onContinueToApp,
}: StandaloneStashPageProps) {
  const [profile, setProfile] = useState<PaymentStashProfile | null>(inlineFallback);
  const [loading, setLoading] = useState<boolean>(!inlineFallback);
  const [hasInstalledApp, setHasInstalledApp] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(!inlineFallback);
    fetchPaymentStashForViewer(ownerUid, inlineFallback).then((resolved) => {
      if (!active) return;
      if (resolved) setProfile(resolved);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [ownerUid, inlineFallback]);

  useEffect(() => {
    preloadPaymentLogos();
    const isStandalone =
      typeof window !== 'undefined' &&
      (window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true);
    if (isStandalone) {
      setHasInstalledApp(false);
      return;
    }
    const navAny = navigator as any;
    if (typeof navAny?.getInstalledRelatedApps === 'function') {
      navAny
        .getInstalledRelatedApps()
        .then((apps: any[]) => {
          if (Array.isArray(apps) && apps.length > 0) {
            setHasInstalledApp(true);
          }
        })
        .catch(() => {});
    }
  }, []);

  const handleOpenInstalledApp = () => {
    triggerHaptic('single');
    openExternalLink(window.location.href);
  };

  return (
    <div className="min-h-[100dvh] relative bg-white dark:bg-[#090D14] text-slate-900 dark:text-slate-100 px-4 py-5 sm:px-6 sm:py-8 no-select transition-colors">
      <div aria-hidden="true" className="app-ambient-backdrop">
        <div className="app-ambient-grid" />
        <div className="app-ambient-noise" />
      </div>

      <div className="relative z-10 max-w-lg mx-auto space-y-5">
        {/* Top Utility Header */}
        <header className="flex items-center justify-between gap-2">
          <div className="flex items-center min-w-0">
            <ClydeWordmark height={17} />
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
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
              className="touch-press surface-glass-interactive w-9 h-9 border rounded-full flex items-center justify-center cursor-pointer"
              title="Toggle theme"
            >
              {theme === 'dark' ? <SolarIcon icon={Sun2Icon} className="w-4 h-4" /> : <SolarIcon icon={MoonIcon} className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('single');
                onLangChange(lang === 'bn' ? 'en' : 'bn');
              }}
              className="touch-press surface-glass-interactive px-3 h-9 border rounded-full text-xs font-medium cursor-pointer"
            >
              {lang === 'bn' ? 'EN' : 'বাংলা'}
            </button>
          </div>
        </header>

        {hasInstalledApp && (
          <div className="surface-glass border rounded-2xl p-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-medium text-slate-950 dark:text-white truncate">
                {lang === 'bn' ? 'CLYDE অ্যাপ ইনস্টল করা আছে' : 'CLYDE App Installed'}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {lang === 'bn' ? 'সরাসরি অ্যাপে খুলুন' : 'Open payment details inside the app'}
              </div>
            </div>
            <button
              type="button"
              onClick={handleOpenInstalledApp}
              className="px-3 py-1.5 rounded-full sig-btn-surface border text-xs font-medium flex items-center gap-1 cursor-pointer shrink-0"
            >
              <SolarIcon icon={SquareShareLineIcon} weight="Bold" className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'অ্যাপে খুলুন' : 'Open App'}</span>
            </button>
          </div>
        )}

        <div className="surface-hero-glass geo-card-pattern border rounded-[28px] p-4 sm:p-6 shadow-xl">
          <PaymentStashReadOnlyContent
            profile={profile}
            loading={loading}
            lang={lang}
          />
        </div>

        <div className="text-center pt-1">
          <button
            type="button"
            onClick={onContinueToApp}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full surface-glass-interactive border text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer touch-press"
          >
            <SolarIcon icon={ArrowLeftIcon} className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'লগইন / মূল অ্যাপে যান' : 'Sign in / Open CLYDE'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * IN-APP PAYMENT DETAILS VIEWER MODAL
 * ============================================================================ */
interface PaymentStashViewerModalProps {
  isOpen: boolean;
  ownerUid: string;
  inlineFallback: PaymentStashProfile | null;
  lang: Language;
  onClose: () => void;
  onScanAnother?: () => void;
}

export function PaymentStashViewerModal({
  isOpen,
  ownerUid,
  inlineFallback,
  lang,
  onClose,
  onScanAnother,
}: PaymentStashViewerModalProps) {
  useModalScrollLock(isOpen);
  useBackLayer(isOpen, () => {
    triggerHaptic('tick');
    onClose();
  }, 'payment-viewer');

  const [profile, setProfile] = useState<PaymentStashProfile | null>(inlineFallback);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    if (!isOpen || !ownerUid) return;
    let active = true;
    setProfile(inlineFallback);
    setLoading(!inlineFallback);

    fetchPaymentStashForViewer(ownerUid, inlineFallback).then((resolved) => {
      if (!active) return;
      if (resolved) setProfile(resolved);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [isOpen, ownerUid, inlineFallback]);

  return (
    <ModalPortal lockScroll={false}>
      {isOpen && (
        <div className="fixed inset-0 z-[148] flex items-end sm:items-center justify-center p-0 sm:p-4 no-select overflow-hidden">
          <div
            className="absolute inset-0 bg-slate-950/30 dark:bg-black/42 animate-backdrop-blur"
            onClick={onClose}
          />
          <div
            onClick={(e) => e.stopPropagation()}
            className="payment-details-surface glass-modal w-full sm:max-w-lg rounded-t-[2rem] sm:rounded-[28px] border shadow-2xl overflow-hidden flex flex-col relative z-10 max-h-[88dvh] animate-slide-up"
          >
              <div className="flex items-center justify-center pt-3 pb-1 sm:hidden shrink-0">
                <div className="w-10 h-1 bg-slate-400/40 dark:bg-white/20 rounded-full" />
              </div>

              <div className="px-5 pt-3 sm:pt-5 pb-3.5 border-b border-slate-900/[0.06] dark:border-white/[0.06] flex items-center justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <h3 className="font-display text-base font-medium text-slate-950 dark:text-white truncate">
                    {lang === 'bn' ? 'পেমেন্ট তথ্য' : 'Payment Details'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-8 h-8 rounded-full bg-slate-900/[0.05] hover:bg-slate-900/[0.1] dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-700 dark:text-white flex items-center justify-center cursor-pointer shrink-0"
                  aria-label="Close"
                >
                  <SolarIcon icon={CloseCircleIcon} weight="Bold" className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto hide-scrollbar p-4 sm:p-5">
                <PaymentStashReadOnlyContent
                  profile={profile}
                  loading={loading}
                  lang={lang}
                  onBackToApp={onClose}
                />
              </div>

              {onScanAnother && (
                <div className="px-4 sm:px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-4 border-t border-slate-900/[0.06] dark:border-white/[0.06] bg-white/40 dark:bg-white/[0.02] shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('single');
                      onScanAnother();
                    }}
                    className="w-full py-3 px-4 rounded-full sig-btn-surface border text-xs sm:text-sm font-medium flex items-center justify-center gap-2 cursor-pointer touch-press shadow-xs"
                  >
                    <SolarIcon icon={QrCodeIcon} weight="Bold" className="w-4 h-4" />
                    <span>{lang === 'bn' ? 'আরেকটি QR স্ক্যান করুন' : 'Scan Another QR'}</span>
                  </button>
                </div>
              )}
          </div>
        </div>
      )}
    </ModalPortal>
  );
}
