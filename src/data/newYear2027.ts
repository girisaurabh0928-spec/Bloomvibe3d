export const NEW_YEAR_PRESETS = [
  'Wishing You an Extraordinary 2027 ✨',
  "Here's to Magic & New Beginnings 🥂",
  'Happy New Year, My Favorite Person ❤️',
  '2027 Belongs to Us 🌟',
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
): string {
  const safePath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const cleanOrigin = baseOrigin.replace(/\/+$/, '');
  const params = new URLSearchParams();
  params.set('theme', 'newyear2027');
  if (presetIndex > 0 && presetIndex < NEW_YEAR_PRESETS.length) {
    params.set('ny', String(presetIndex));
  }
  return `${cleanOrigin}${safePath}?${params.toString()}`;
}

export function buildNewYearShareMessage(url: string, presetMessage: string): string {
  return `✨ ${presetMessage}\n🎁 Open your New Year 2027 surprise:\n${url}`;
}
