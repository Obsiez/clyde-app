import type React from 'react';

/**
 * Safely launches external URLs (WhatsApp, SMS, tel:, external websites) without
 * navigating the current document frame — preventing Chromium / Android WebView from
 * rendering a white top loading progress bar over the app.
 */
export function openExternalLink(
  url: string,
  event?: Pick<React.MouseEvent<HTMLElement>, 'preventDefault' | 'stopPropagation'>
) {
  if (!url) return;
  if (event?.preventDefault) {
    event.preventDefault();
  }

  const trimmed = url.trim();
  const isNativeScheme = /^(sms|tel|mailto):/i.test(trimmed);

  if (isNativeScheme) {
    if (typeof document === 'undefined') return;
    try {
      const iframe = document.createElement('iframe');
      iframe.setAttribute('aria-hidden', 'true');
      iframe.tabIndex = -1;
      iframe.style.position = 'fixed';
      iframe.style.width = '1px';
      iframe.style.height = '1px';
      iframe.style.opacity = '0';
      iframe.style.border = '0';
      iframe.style.pointerEvents = 'none';
      iframe.style.left = '-9999px';
      iframe.style.top = '-9999px';
      iframe.src = trimmed;
      document.body.appendChild(iframe);
      window.setTimeout(() => {
        try {
          iframe.remove();
        } catch {}
      }, 1500);
      return;
    } catch {
      // Fallback below
    }
  }

  try {
    const win = window.open(trimmed, '_blank', 'noopener,noreferrer');
    if (win) return;
  } catch {}

  try {
    const anchor = document.createElement('a');
    anchor.href = trimmed;
    anchor.target = isNativeScheme ? '_self' : '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    window.setTimeout(() => {
      try {
        anchor.remove();
      } catch {}
    }, 300);
  } catch {}
}
