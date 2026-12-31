export const RETURN_GIFT_BUTTON_TEXT_HI =
  'मुझे भी कोई अच्छा-सा गिफ़्ट भेज दो इसी पे ढूँढ के 🎁';

export const RETURN_GIFT_BUTTON_TEXT_EN =
  'Send me a sweet gift back from here too 🎁';

/**
 * Returns true when the visitor appears to be in India or prefers Hindi:
 * - browser language starts with `hi` (e.g. `hi`, `hi-IN`), OR
 * - resolved IANA timezone is `Asia/Kolkata` or `Asia/Calcutta`.
 */
export function isIndianVisitor(
  languageInput?: string | readonly string[] | null,
  timeZoneInput?: string | null,
): boolean {
  const candidates: string[] = [];

  if (typeof languageInput === 'string') {
    candidates.push(languageInput);
  } else if (Array.isArray(languageInput)) {
    for (const lang of languageInput) {
      if (typeof lang === 'string') candidates.push(lang);
    }
  } else if (typeof navigator !== 'undefined') {
    if (typeof navigator.language === 'string') {
      candidates.push(navigator.language);
    }
    if (Array.isArray(navigator.languages)) {
      for (const lang of navigator.languages) {
        if (typeof lang === 'string') candidates.push(lang);
      }
    }
  }

  for (const lang of candidates) {
    if (lang.trim().toLowerCase().startsWith('hi')) {
      return true;
    }
  }

  let tz = '';
  if (typeof timeZoneInput === 'string') {
    tz = timeZoneInput.trim();
  } else if (timeZoneInput === undefined) {
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
    } catch {
      tz = '';
    }
  }

  const normalizedTz = tz.toLowerCase();
  return normalizedTz === 'asia/kolkata' || normalizedTz === 'asia/calcutta';
}

export function getReturnGiftButtonText(
  languageInput?: string | readonly string[] | null,
  timeZoneInput?: string | null,
): string {
  return isIndianVisitor(languageInput, timeZoneInput)
    ? RETURN_GIFT_BUTTON_TEXT_HI
    : RETURN_GIFT_BUTTON_TEXT_EN;
}
