declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (command: string, targetOrEvent: string, params?: Record<string, unknown>) => void;
  }
}

/**
 * Lightweight, non-blocking GA4 event helper. No-ops safely if gtag hasn't
 * loaded yet or is blocked by an ad blocker.
 */
export function trackEvent(
  eventName: 'gift_unboxed' | 'bouquet_shared' | 'code_viewed',
  params?: Record<string, string | number | boolean>,
): void {
  if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
    window.gtag('event', eventName, params);
  }
}
