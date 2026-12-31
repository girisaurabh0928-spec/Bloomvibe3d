import { sanitizeShareText } from '../utils/security';
import { buildShareMessage } from '../utils/shareLink';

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
  _pathname = '/',
  presetIndex = 0,
  toName?: string,
): string {
  const cleanOrigin = baseOrigin.replace(/\/+$/, '');
  const params = new URLSearchParams();
  params.set('t', '2');
  if (presetIndex > 0 && presetIndex < NEW_YEAR_PRESETS.length) {
    params.set('p', String(presetIndex));
  }
  const safeTo = sanitizeShareText(toName, 25);
  if (safeTo) {
    params.set('n', safeTo);
  }
  return `${cleanOrigin}/?${params.toString()}`;
}

export function buildNewYearShareMessage(
  url: string,
  _presetMessage: string,
  toName?: string | null,
): string {
  return buildShareMessage(url, toName);
}
