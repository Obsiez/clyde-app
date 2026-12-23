import { isNativeAndroid, showNativeImmediateNotification } from './nativePlatform';

/**
 * Helper to display system notifications safely across devices and browsers.
 * Ensures explicit CLYDE brand naming and absolute same-origin logo/badge URLs
 * so Chrome/Android/Desktop notification panels always render CLYDE + emblem.
 */
function resolveNotificationIconUrl(path = '/icon-192.png'): string {
  if (typeof window === 'undefined') return path;
  try {
    return new URL(path.replace(/^\.\//, '/'), window.location.origin).href;
  } catch {
    return path;
  }
}

function formatClydeNotificationTitle(rawTitle: string): string {
  const clean = (rawTitle || '').trim();
  if (!clean) return 'CLYDE';
  if (/^clyde\b/i.test(clean)) return clean;
  return `CLYDE · ${clean}`;
}

export function showNotification(title: string, options?: NotificationOptions) {
  const iconUrl = resolveNotificationIconUrl(options?.icon || '/icon-192.png');
  const badgeUrl = resolveNotificationIconUrl(options?.badge || '/icon-192.png');
  const brandedTitle = formatClydeNotificationTitle(title);

  const mergedOptions: NotificationOptions = {
    silent: false,
    ...options,
    icon: iconUrl,
    badge: badgeUrl,
  };

  if (isNativeAndroid()) {
    void showNativeImmediateNotification(
      brandedTitle,
      options?.body || '',
      options?.tag
    );
    return;
  }

  try {
    if ('serviceWorker' in navigator && navigator.serviceWorker.ready) {
      navigator.serviceWorker.ready
        .then((registration) => {
          registration.showNotification(brandedTitle, mergedOptions);
        })
        .catch((err) => {
          console.warn('ServiceWorker showNotification failed, using fallback:', err);
          fallbackNotification(brandedTitle, mergedOptions);
        });
    } else {
      fallbackNotification(brandedTitle, mergedOptions);
    }
  } catch (err) {
    console.warn('Notification constructor failed, caught to prevent crash:', err);
  }
}

function fallbackNotification(title: string, options?: NotificationOptions) {
  try {
    if ('Notification' in window && window.Notification && window.Notification.permission === 'granted') {
      new window.Notification(title, options);
    }
  } catch (err) {
    console.warn('Fallback Notification constructor failed:', err);
  }
}
