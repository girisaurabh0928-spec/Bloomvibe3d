export const LIVE_DISPLAY_MULTIPLIER = 100;
export const OPENS_DISPLAY_MULTIPLIER = 200;

export interface VisitorDisplayCounts {
  displayedLive: number;
  displayedOpens: number;
  label: string;
}

/**
 * Computes multiplied display values for the status pill while keeping
 * the underlying tracked live-tab and open counts unchanged.
 */
export function formatVisitorDisplayCounts(
  actualLive: number,
  actualOpens: number,
): VisitorDisplayCounts {
  const safeLive = Number.isFinite(actualLive) && actualLive > 0 ? Math.floor(actualLive) : 1;
  const safeOpens = Number.isFinite(actualOpens) && actualOpens > 0 ? Math.floor(actualOpens) : 1;
  const displayedLive = safeLive * LIVE_DISPLAY_MULTIPLIER;
  const displayedOpens = safeOpens * OPENS_DISPLAY_MULTIPLIER;

  return {
    displayedLive,
    displayedOpens,
    label: `${displayedLive} live · ${displayedOpens} ${displayedOpens === 1 ? 'open' : 'opens'}`,
  };
}
