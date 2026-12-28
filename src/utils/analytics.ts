import { isAutomatedBotClient } from './security';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (command: string, targetOrEvent: string, params?: Record<string, unknown>) => void;
  }
}

/**
 * Lightweight, non-blocking GA4 event helper. No-ops safely if gtag hasn't
 * loaded yet, is blocked by an ad blocker, or when accessed by automated bots.
 */
export function trackEvent(
  eventName: 'gift_unboxed' | 'bouquet_shared' | 'code_viewed',
  params?: Record<string, string | number | boolean>,
): void {
  if (isAutomatedBotClient()) return;
  if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
    window.gtag('event', eventName, params);
  }
}
