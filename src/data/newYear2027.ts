import { sanitizeShareText } from '../utils/security';

export const NEW_YEAR_PRESETS = [
  "here's to 2027",
  'new energy, same favorite people',
  'wishing you a quiet, golden 2027',
  "cheers to what's next ✨",
] as const;

export function parseNewYearPresetIndex(raw: string | null): number {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0 || n >= NEW_YEAR_PRESETS.length) {
    return 0;
  }
  return n;
}

export function buildNewYearShareUrl(
  baseOrigin: string,
  pathname = '/',
  presetIndex = 0,
  toName?: string,
): string {
  const safePath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const cleanOrigin = baseOrigin.replace(/\/+$/, '');
  const params = new URLSearchParams();
  params.set('theme', 'newyear2027');
  if (presetIndex > 0 && presetIndex < NEW_YEAR_PRESETS.length) {
    params.set('ny', String(presetIndex));
  }
  const safeTo = sanitizeShareText(toName, 25);
  if (safeTo) {
    params.set('to', safeTo);
  }
  return `${cleanOrigin}${safePath}?${params.toString()}`;
}

export function buildNewYearShareMessage(url: string, presetMessage: string): string {
  const safeMsg = sanitizeShareText(presetMessage, 140) || NEW_YEAR_PRESETS[0];
  return `✨ ${safeMsg}\n🎁 Open your New Year 2027 surprise:\n${url}`;
}
