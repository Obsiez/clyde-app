import { Capacitor, registerPlugin } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications';
import { Network } from '@capacitor/network';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { GoogleAuthProvider, signInWithCredential, signOut as firebaseSignOut } from 'firebase/auth';
import { auth } from '../firebase';
import { hasActiveBackLayer } from './backNavigation';
import type { Reminder } from '../types';
import { formatNumber, type Language } from './translations';

// ---------------------------------------------------------------------------
// Platform Detection
// ---------------------------------------------------------------------------
export function isNativePlatform(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function isNativeAndroid(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Custom Native Plugins (Android Java/Kotlin bridge in android/app/src/main/java)
// ---------------------------------------------------------------------------
export interface NativePickedContact {
  name: string;
  phoneNumbers: string[];
  photoDataUrl?: string | null;
  hasPhoto?: boolean;
}

interface ClydeContactsPlugin {
  pickContact(options: { includePhoto: boolean }): Promise<NativePickedContact>;
}

interface ClydeBiometricPlugin {
  isAvailable(): Promise<{ available: boolean; biometryType: string }>;
  authenticate(options: {
    title: string;
    subtitle?: string;
    negativeButtonText?: string;
  }): Promise<{ verified: boolean; cancelled?: boolean; error?: string }>;
}

interface ClydeSystemUiPlugin {
  getInsets(): Promise<{ top: number; bottom: number }>;
  setTheme(options: { color: string; isDark: boolean }): Promise<void>;
}

interface ClydeHapticsPlugin {
  oneShot(options: { duration: number; amplitude: number }): Promise<void>;
  pattern(options: { timings: number[]; amplitude: number }): Promise<void>;
}

interface ClydeNotificationsPlugin {
  ensurePermission(): Promise<{ granted: boolean }>;
  showNow(options: { id: number; title: string; body: string }): Promise<{ shown: boolean; reason?: string }>;
}

interface ClydeSharePlugin {
  shareFile(options: {
    base64: string;
    fileName: string;
    mimeType: string;
    title: string;
    text?: string;
  }): Promise<{ shared: boolean }>;
  saveToDownloads(options: {
    base64?: string;
    textContent?: string;
    fileName: string;
    mimeType: string;
  }): Promise<{ saved: boolean; fileName?: string; path?: string }>;
}

export interface PendingBankSmsItem {
  customerId: string;
  customerName: string;
  sender: string;
  body: string;
  receivedAt: number;
}

export interface NativeSmsSenderOption {
  sender: string;
  preview: string;
  date: number;
}

interface ClydeSmsPlugin {
  ensurePermission(): Promise<{ granted: boolean }>;
  syncBindings(options: { bindings: Array<{ customerId: string; customerName: string; sender: string }> }): Promise<void>;
  drainPendingSms(): Promise<{ items: PendingBankSmsItem[] }>;
  getRecentSmsSenders(): Promise<{ senders: NativeSmsSenderOption[]; granted: boolean }>;
  addListener(
    eventName: 'bankSmsReceived',
    listenerFunc: (item: PendingBankSmsItem) => void
  ): Promise<{ remove: () => Promise<void> }>;
}

interface ClydeSoundPlugin {
  play(options: { channel: string; volume: number }): Promise<void>;
}

export const ClydeContacts = registerPlugin<ClydeContactsPlugin>('ClydeContacts');
export const ClydeBiometric = registerPlugin<ClydeBiometricPlugin>('ClydeBiometric');
export const ClydeSystemUi = registerPlugin<ClydeSystemUiPlugin>('ClydeSystemUi');
export const ClydeHaptics = registerPlugin<ClydeHapticsPlugin>('ClydeHaptics');
export const ClydeNotifications = registerPlugin<ClydeNotificationsPlugin>('ClydeNotifications');
export const ClydeShare = registerPlugin<ClydeSharePlugin>('ClydeShare');
export const ClydeSms = registerPlugin<ClydeSmsPlugin>('ClydeSms');
export const ClydeSound = registerPlugin<ClydeSoundPlugin>('ClydeSound');

export function playNativeSound(channel: string, volume01: number): void {
  if (!isNativeAndroid()) return;
  ClydeSound.play({ channel, volume: volume01 }).catch(() => {});
}

export async function getRecentNativeSmsSenders(): Promise<{ senders: NativeSmsSenderOption[]; granted: boolean }> {
  if (!isNativeAndroid()) return { senders: [], granted: false };
  try {
    const res = await ClydeSms.getRecentSmsSenders();
    return {
      senders: Array.isArray(res?.senders) ? res.senders : [],
      granted: Boolean(res?.granted),
    };
  } catch {
    return { senders: [], granted: false };
  }
}

export async function ensureNativeSmsPermission(): Promise<boolean> {
  if (!isNativeAndroid()) return false;
  try {
    const res = await ClydeSms.ensurePermission();
    return Boolean(res?.granted);
  } catch {
    return false;
  }
}

export async function syncNativeBankSmsBindings(
  bindings: Array<{ customerId: string; customerName: string; sender: string }>
): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await ClydeSms.syncBindings({ bindings });
  } catch {}
}

export async function drainPendingNativeBankSms(): Promise<PendingBankSmsItem[]> {
  if (!isNativeAndroid()) return [];
  try {
    const res = await ClydeSms.drainPendingSms();
    return Array.isArray(res?.items) ? res.items : [];
  } catch {
    return [];
  }
}

export function subscribeNativeBankSms(cb: (item: PendingBankSmsItem) => void): () => void {
  if (!isNativeAndroid()) return () => {};
  let removeFn: (() => void) | null = null;
  ClydeSms.addListener('bankSmsReceived', cb)
    .then((handle) => {
      removeFn = () => {
        void handle.remove();
      };
    })
    .catch(() => {});
  return () => {
    if (removeFn) removeFn();
  };
}

export async function saveNativeOrWebDownload(
  data: Blob | string,
  fileName: string,
  mimeType = 'application/octet-stream'
): Promise<boolean> {
  if (isNativeAndroid()) {
    try {
      if (typeof data === 'string') {
        if (data.startsWith('data:')) {
          const res = await ClydeShare.saveToDownloads({
            base64: data,
            fileName,
            mimeType,
          });
          return Boolean(res?.saved);
        }
        const res = await ClydeShare.saveToDownloads({
          textContent: data,
          fileName,
          mimeType,
        });
        return Boolean(res?.saved);
      }
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(reader.error || new Error('Failed to read blob'));
        reader.readAsDataURL(data);
      });
      const res = await ClydeShare.saveToDownloads({
        base64,
        fileName,
        mimeType: data.type || mimeType,
      });
      return Boolean(res?.saved);
    } catch (err) {
      console.warn('[nativePlatform] Native saveToDownloads failed:', err);
      return false;
    }
  }

  try {
    let href: string;
    let revokeLater = false;
    if (typeof data === 'string') {
      if (data.startsWith('data:')) {
        href = data;
      } else {
        href = URL.createObjectURL(new Blob([data], { type: mimeType }));
        revokeLater = true;
      }
    } else {
      href = URL.createObjectURL(data);
      revokeLater = true;
    }
    const link = document.createElement('a');
    link.download = fileName;
    link.href = href;
    document.body.appendChild(link);
    link.click();
    window.setTimeout(() => {
      if (link.parentNode) link.parentNode.removeChild(link);
      if (revokeLater) {
        try {
          URL.revokeObjectURL(href);
        } catch {}
      }
    }, 350);
    return true;
  } catch (err) {
    console.warn('[nativePlatform] Web download failed:', err);
    return false;
  }
}

export async function shareNativeFile(
  blob: Blob,
  fileName: string,
  title: string,
  text?: string
): Promise<boolean> {
  if (!isNativeAndroid()) return false;
  try {
    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error || new Error('Failed to read file'));
      reader.readAsDataURL(blob);
    });
    const res = await ClydeShare.shareFile({
      base64,
      fileName,
      mimeType: blob.type || (fileName.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/png'),
      title,
      text: text || '',
    });
    return Boolean(res?.shared);
  } catch (err) {
    console.warn('[nativePlatform] Native share failed:', err);
    return false;
  }
}

// ---------------------------------------------------------------------------
// Contact Photo Import Preference
// ---------------------------------------------------------------------------
const PULL_CONTACT_PHOTO_KEY = 'clyde_pull_contact_photo';

export function getPullContactPhotoEnabled(): boolean {
  if (typeof localStorage === 'undefined') return true;
  const stored = localStorage.getItem(PULL_CONTACT_PHOTO_KEY);
  return stored === null ? true : stored === 'true';
}

export function setPullContactPhotoEnabled(enabled: boolean): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(PULL_CONTACT_PHOTO_KEY, String(enabled));
    window.dispatchEvent(new CustomEvent('clyde-pull-contact-photo-changed', { detail: { enabled } }));
  } catch {}
}

export async function pickNativeContact(includePhoto?: boolean): Promise<NativePickedContact | null> {
  if (!isNativeAndroid()) return null;
  const shouldIncludePhoto = includePhoto ?? getPullContactPhotoEnabled();
  try {
    const result = await ClydeContacts.pickContact({ includePhoto: shouldIncludePhoto });
    if (!result) return null;
    return {
      name: result.name || '',
      phoneNumbers: Array.isArray(result.phoneNumbers) ? result.phoneNumbers : [],
      photoDataUrl: result.photoDataUrl || null,
      hasPhoto: Boolean(result.hasPhoto),
    };
  } catch (err: any) {
    const msg = String(err?.message || err || '').toLowerCase();
    if (msg.includes('cancel') || msg.includes('abort')) {
      return null;
    }
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Native Android BiometricPrompt
// ---------------------------------------------------------------------------
export async function checkNativeBiometricAvailable(): Promise<boolean> {
  if (!isNativeAndroid()) return false;
  try {
    const res = await ClydeBiometric.isAvailable();
    return Boolean(res?.available);
  } catch {
    return false;
  }
}

export async function authenticateNativeBiometric(options?: {
  title?: string;
  subtitle?: string;
  negativeButtonText?: string;
}): Promise<{ success: boolean; error?: string }> {
  if (!isNativeAndroid()) {
    return { success: false, error: 'NOT_NATIVE_ANDROID' };
  }
  try {
    const res = await ClydeBiometric.authenticate({
      title: options?.title || 'CLYDE Security',
      subtitle: options?.subtitle || 'Verify your fingerprint to unlock your ledger',
      negativeButtonText: options?.negativeButtonText || 'Cancel',
    });
    if (res?.verified) {
      return { success: true };
    }
    if (res?.cancelled) {
      return { success: false, error: 'USER_CANCELLED' };
    }
    return { success: false, error: res?.error || 'BIOMETRIC_FAILED' };
  } catch (err: any) {
    const msg = String(err?.message || err || '').toLowerCase();
    if (msg.includes('cancel') || msg.includes('negative')) {
      return { success: false, error: 'USER_CANCELLED' };
    }
    return { success: false, error: String(err?.message || 'BIOMETRIC_ERROR') };
  }
}

// ---------------------------------------------------------------------------
// Native Status Bar (strictly ignores top notification bar area)
// ---------------------------------------------------------------------------
export async function syncNativeStatusBar(theme: 'light' | 'dark'): Promise<void> {
  if (!isNativePlatform()) return;
  const color = theme === 'dark' ? '#0D0D0E' : '#F4F5F6';
  const isDark = theme === 'dark';
  try {
    if (isNativeAndroid()) {
      await ClydeSystemUi.setTheme({ color, isDark });
    }
    // Transparent overlay lets the website's own canvas color + grain texture fill behind the status bar;
    // --clyde-safe-top keeps all headers & interactive UI strictly below the clock and icons.
    await StatusBar.setOverlaysWebView({ overlay: true });
    await StatusBar.setBackgroundColor({ color: '#00000000' });
    await StatusBar.setStyle({
      style: isDark ? Style.Dark : Style.Light,
    });
  } catch (err) {
    console.warn('[nativePlatform] StatusBar sync failed:', err);
  }
}

// ---------------------------------------------------------------------------
// Native Splash Screen
// ---------------------------------------------------------------------------
let splashHidden = false;

export async function hideNativeSplashScreen(): Promise<void> {
  if (!isNativePlatform() || splashHidden) return;
  splashHidden = true;
  try {
    await SplashScreen.hide({ fadeOutDuration: 260 });
  } catch {}
}

// ---------------------------------------------------------------------------
// Native Hardware Back Button & App Shell Init
// ---------------------------------------------------------------------------
let shellInitialized = false;

export async function initNativeAppShell(theme: 'light' | 'dark'): Promise<void> {
  if (!isNativePlatform() || shellInitialized) return;
  shellInitialized = true;

  document.documentElement.classList.add('capacitor-native');
  if (isNativeAndroid()) {
    document.documentElement.classList.add('capacitor-android');
    // Actively pull exact native status bar & cutout insets on cold boot so headers never collide
    try {
      const insets = await ClydeSystemUi.getInsets();
      if (insets && typeof insets.top === 'number' && insets.top > 0) {
        document.documentElement.style.setProperty('--clyde-safe-top', `${insets.top}px`);
      }
      if (insets && typeof insets.bottom === 'number' && insets.bottom >= 0) {
        document.documentElement.style.setProperty('--clyde-safe-bottom', `${insets.bottom}px`);
      }
    } catch {}
  }

  await syncNativeStatusBar(theme);

  // Route Android system back gesture/button cleanly through CLYDE's LIFO popup stack
  try {
    await CapApp.addListener('backButton', ({ canGoBack }) => {
      if (hasActiveBackLayer()) {
        window.history.back();
        return;
      }
      if (canGoBack && window.history.length > 1) {
        window.history.back();
        return;
      }
      CapApp.minimizeApp();
    });
  } catch (err) {
    console.warn('[nativePlatform] Failed to attach backButton listener:', err);
  }
}

// ---------------------------------------------------------------------------
// Native Haptics Bridge
// ---------------------------------------------------------------------------
export function triggerNativeHaptic(kind: 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'selection'): boolean {
  if (!isNativePlatform()) return false;
  try {
    if (isNativeAndroid()) {
      const duration =
        kind === 'selection' ? 12 : kind === 'light' ? 18 : kind === 'medium' ? 28 : kind === 'heavy' ? 42 : 24;
      const amplitude =
        kind === 'selection' ? 75 : kind === 'light' ? 120 : kind === 'medium' ? 180 : kind === 'heavy' ? 255 : 200;
      void ClydeHaptics.oneShot({ duration, amplitude }).catch(() => {});
      return true;
    }
    if (kind === 'selection') {
      void Haptics.selectionStart().then(() => Haptics.selectionEnd()).catch(() => {});
    } else if (kind === 'success') {
      void Haptics.notification({ type: NotificationType.Success }).catch(() => {});
    } else if (kind === 'warning') {
      void Haptics.notification({ type: NotificationType.Warning }).catch(() => {});
    } else if (kind === 'heavy') {
      void Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => {});
    } else if (kind === 'medium') {
      void Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
    } else {
      void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
    }
    return true;
  } catch {
    return false;
  }
}

export function triggerNativeVibration(
  durationOrPattern: number | number[],
  amplitude: number
): boolean {
  if (!isNativeAndroid()) return false;
  try {
    const safeAmp = Math.max(1, Math.min(255, Math.round(amplitude)));
    if (Array.isArray(durationOrPattern)) {
      const timings = durationOrPattern.map((v) => Math.max(1, Math.round(v)));
      void ClydeHaptics.pattern({ timings, amplitude: safeAmp }).catch(() => {});
    } else {
      const duration = Math.max(6, Math.round(durationOrPattern));
      void ClydeHaptics.oneShot({ duration, amplitude: safeAmp }).catch(() => {});
    }
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Native Google Sign-In via Android Credential Manager (NO Chrome Redirect)
// ---------------------------------------------------------------------------
export async function signInWithNativeGoogle(): Promise<void> {
  const result = await FirebaseAuthentication.signInWithGoogle();
  const idToken = result?.credential?.idToken;
  if (!idToken) {
    throw new Error('Google sign-in did not return an ID token. Check default_web_client_id / google-services.json setup.');
  }
  const credential = GoogleAuthProvider.credential(idToken);
  await signInWithCredential(auth, credential);
}

export async function signOutNativeGoogleIfNeeded(): Promise<void> {
  if (isNativePlatform()) {
    try {
      await FirebaseAuthentication.signOut();
    } catch {}
  }
  await firebaseSignOut(auth);
}

// ---------------------------------------------------------------------------
// Native Network Connectivity Monitor (for Offline Entry Sync Status)
// ---------------------------------------------------------------------------
export async function getNativeOnlineStatus(): Promise<boolean> {
  if (!isNativePlatform()) {
    return typeof navigator !== 'undefined' ? navigator.onLine : true;
  }
  try {
    const status = await Network.getStatus();
    return Boolean(status.connected);
  } catch {
    return typeof navigator !== 'undefined' ? navigator.onLine : true;
  }
}

export function subscribeNetworkStatus(onChange: (connected: boolean) => void): () => void {
  const handleOnline = () => onChange(true);
  const handleOffline = () => onChange(false);

  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);

  let removeCapListener: (() => void) | null = null;
  if (isNativePlatform()) {
    Network.addListener('networkStatusChange', (status) => {
      onChange(Boolean(status.connected));
    })
      .then((handle) => {
        removeCapListener = () => {
          void handle.remove();
        };
      })
      .catch(() => {});
  }

  return () => {
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
    if (removeCapListener) removeCapListener();
  };
}

// ---------------------------------------------------------------------------
// Native Local Notifications Scheduler (fires even when app is closed)
// ---------------------------------------------------------------------------
const REMINDER_CHANNEL_ID = 'clyde_reminders';
const DAILY_SUMMARY_NOTIF_ID = 900001;
let channelReady = false;

function hashToNotificationId(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  // Keep in positive safe 32-bit int range away from reserved IDs
  return (Math.abs(hash) % 800000) + 1000;
}

export async function ensureNativeNotificationChannel(): Promise<boolean> {
  if (!isNativeAndroid()) return false;
  try {
    // Use native ClydeNotifications plugin first so Android 13+ runtime dialog always prompts reliably
    const nativePerm = await ClydeNotifications.ensurePermission().catch(() => null);
    let granted = Boolean(nativePerm?.granted);

    if (!granted) {
      const perm = await LocalNotifications.checkPermissions();
      granted = perm.display === 'granted';
      if (!granted && perm.display !== 'denied') {
        const req = await LocalNotifications.requestPermissions();
        granted = req.display === 'granted';
      }
    }
    if (!granted) return false;

    if (!channelReady) {
      await LocalNotifications.createChannel({
        id: REMINDER_CHANNEL_ID,
        name: 'CLYDE Reminders',
        description: 'Payment follow-ups, monthly EMI alerts, and daily cash summaries',
        importance: 4, // High (heads-up notification)
        visibility: 1, // Public on lockscreen
        vibration: true,
        sound: 'default',
      }).catch(() => {});
      channelReady = true;
    }
    return true;
  } catch (err) {
    console.warn('[nativePlatform] Notification channel setup failed:', err);
    return false;
  }
}

export async function showNativeImmediateNotification(
  title: string,
  body: string,
  tag?: string
): Promise<boolean> {
  if (!isNativeAndroid()) return false;
  try {
    const id = hashToNotificationId(`${tag || title}_${Date.now()}`);
    const perm = await ClydeNotifications.ensurePermission();
    if (!perm?.granted) return false;
    const res = await ClydeNotifications.showNow({ id, title, body });
    return Boolean(res?.shown);
  } catch (err) {
    console.warn('[nativePlatform] Immediate notification failed:', err);
    return false;
  }
}

export async function syncNativeReminderSchedules(
  reminders: Reminder[],
  lang: Language,
  currencySymbol: string
): Promise<void> {
  if (!isNativeAndroid()) return;
  const ready = await ensureNativeNotificationChannel();
  if (!ready) return;

  try {
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length > 0) {
      await LocalNotifications.cancel({
        notifications: pending.notifications.map((n) => ({ id: n.id })),
      });
    }

    const notifications: LocalNotificationSchema[] = [];
    const now = new Date();
    const nowMs = now.getTime();

    for (const rem of reminders) {
      if (!rem.active) continue;

      if (rem.type === 'emi') {
        const dueDay = rem.emiDayOfMonth || new Date(rem.dueDate).getDate() || 1;
        let targetDate = new Date(now.getFullYear(), now.getMonth(), dueDay, 9, 0, 0, 0);
        if (targetDate.getTime() < nowMs - 24 * 60 * 60 * 1000) {
          targetDate = new Date(now.getFullYear(), now.getMonth() + 1, dueDay, 9, 0, 0, 0);
        }

        const amountStr = rem.installmentAmount
          ? ` (${currencySymbol}${formatNumber(rem.installmentAmount, lang)})`
          : '';

        // Schedule 7-day advance daily reminders at 9:00 AM
        for (let daysBefore = 7; daysBefore >= 0; daysBefore--) {
          const alertDate = new Date(targetDate.getTime() - daysBefore * 24 * 60 * 60 * 1000);
          if (alertDate.getTime() <= nowMs + 5000) continue;

          const body =
            daysBefore === 0
              ? lang === 'bn'
                ? `আজ ${rem.customerName}-এর মাসিক কিস্তি${amountStr} পরিশোধের শেষ দিন!`
                : `Today is the due date for ${rem.customerName} monthly installment${amountStr}!`
              : daysBefore === 1
              ? lang === 'bn'
                ? `আগামীকাল ${rem.customerName}-এর কিস্তি${amountStr} দেওয়ার সময় এসেছে।`
                : `Tomorrow is the due date for ${rem.customerName} installment${amountStr}.`
              : lang === 'bn'
              ? `আর মাত্র ${formatNumber(daysBefore, 'bn')} দিন বাকি: ${rem.customerName}-এর মাসিক কিস্তি${amountStr}।`
              : `${daysBefore} days remaining: ${rem.customerName} monthly installment${amountStr}.`;

          notifications.push({
            id: hashToNotificationId(`emi_${rem.id}_${daysBefore}`),
            title: lang === 'bn' ? 'CLYDE · কিস্তি রিমাইন্ডার' : 'CLYDE · EMI Reminder',
            body,
            channelId: REMINDER_CHANNEL_ID,
            smallIcon: 'ic_stat_clyde',
            iconColor: '#FFFFFF',
            schedule: { at: alertDate, allowWhileIdle: true },
          });
        }
      } else {
        const dueDate = new Date(rem.dueDate);
        if (!Number.isNaN(dueDate.getTime()) && dueDate.getTime() > nowMs + 5000) {
          notifications.push({
            id: hashToNotificationId(`rem_${rem.id}`),
            title: lang === 'bn' ? 'CLYDE · বকেয়া তাগাদা' : 'CLYDE · Reminder',
            body:
              lang === 'bn'
                ? `${rem.customerName}: ${rem.notes || 'বকেয়া আদায়ের ফলো-আপ করার সময় হয়েছে।'}`
                : `${rem.customerName}: ${rem.notes || 'Time to follow up on pending dues.'}`,
            channelId: REMINDER_CHANNEL_ID,
            smallIcon: 'ic_stat_clyde',
            iconColor: '#FFFFFF',
            schedule: { at: dueDate, allowWhileIdle: true },
          });
        }
      }
    }

    // Repeating daily 8:00 PM reminder check
    notifications.push({
      id: DAILY_SUMMARY_NOTIF_ID,
      title: lang === 'bn' ? 'CLYDE · দৈনিক হিসাব' : 'CLYDE · Daily Check-in',
      body:
        lang === 'bn'
          ? 'আজকের নগদ আদায় ও বকেয়া খতিয়ান দেখে নিন।'
          : "Tap to review today's cash collection and ledger summary.",
      channelId: REMINDER_CHANNEL_ID,
      smallIcon: 'ic_stat_clyde',
      iconColor: '#FFFFFF',
      schedule: {
        on: { hour: 20, minute: 0 },
        repeats: true,
        allowWhileIdle: true,
      },
    });

    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
    }
  } catch (err) {
    console.warn('[nativePlatform] Failed to sync native reminder schedules:', err);
  }
}
