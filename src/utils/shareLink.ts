import type { SharePayload } from '../types';
import {
  MAX_PARAM_LENGTH,
  escapeHtml,
  isSafeHttpUrl,
  sanitizeShareText,
} from './security';

const DEFAULT_FALLBACK_ID = '001';

/**
 * Strips dangerous HTML/scripts, filters abuse/phishing/links, and enforces max 140-char cap.
 */
function cleanText(value: string | null | undefined, maxLen = MAX_PARAM_LENGTH): string {
  return sanitizeShareText(value, Math.min(maxLen, MAX_PARAM_LENGTH));
}

export const SHARE_LINK_TEXT = 'Babe, this is for you — click here ❤️';
export const UNIVERSAL_HINDI_SHARE_TEXT = 'आपके लिए कुछ है यहाँ पर, खोलो और देख लो ✨👇';
export const SHARE_MESSAGE_HEADER = UNIVERSAL_HINDI_SHARE_TEXT;
export const SHARE_MESSAGE_PREFIX = `${SHARE_MESSAGE_HEADER}\n`;

export function buildShareHeader(toName?: string | null): string {
  const cleanTo = cleanText(toName, 60);
  return cleanTo ? `${cleanTo}, ${UNIVERSAL_HINDI_SHARE_TEXT}` : UNIVERSAL_HINDI_SHARE_TEXT;
}

export function buildShareMessage(url: string, toName?: string | null): string {
  return `${buildShareHeader(toName)}\n${url}`;
}

export interface ShortShareCustomFields {
  toName?: string;
  message?: string;
  defaultMessage?: string;
  fromName?: string;
  question?: string;
  yesLabel?: string;
  noLabel?: string;
}

/**
 * Builds an ultra-short shareable URL using 1-character query params:
 * - Default template #1:  https://origin/?g=1
 * - Template #4 + Maya:   https://origin/?b=4&n=Maya
 * - Template #1 + Maya:   https://origin/?g=1&n=Maya
 */
export function buildShortShareUrl(
  baseOrigin: string,
  templateId: string,
  pathname = '/',
  custom?: ShortShareCustomFields,
): string {
  const safePath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const cleanOrigin = baseOrigin.replace(/\/+$/, '');
  const numeric = String(parseInt(templateId.replace(/^#/, ''), 10) || 1);
  const params = new URLSearchParams();

  if (numeric !== '1') {
    params.set('b', numeric);
  } else {
    params.set('g', '1');
  }

  if (custom) {
    const q = cleanText(custom.question, 140);
    const y = cleanText(custom.yesLabel, 40);
    const x = cleanText(custom.noLabel, 40);
    const to = cleanText(custom.toName, 60);
    const from = cleanText(custom.fromName, 60);
    const msg = cleanText(custom.message, MAX_PARAM_LENGTH);
    const defaultMsg = cleanText(custom.defaultMessage, MAX_PARAM_LENGTH);

    if (to) params.set('n', to);
    if (from) params.set('f', from);
    if (msg && msg !== defaultMsg) params.set('m', msg);
    if (q) params.set('q', q);
    if (y) params.set('y', y);
    if (x) params.set('x', x);
  }

  return `${cleanOrigin}${safePath}?${params.toString()}`;
}

/**
 * Generates rich HTML anchor markup for copying clickable link text into chats/emails/notes.
 */
export function buildRichShareHtml(shortUrl: string, toName?: string | null): string {
  const verifiedUrl = isSafeHttpUrl(shortUrl) ? shortUrl : 'https://bloomvibe3d.app/';
  const escaped = escapeHtml(verifiedUrl);
  const escapedHeader = escapeHtml(buildShareHeader(toName));
  return `${escapedHeader}<br/><a href="${escaped}">${escaped}</a>`;
}

/**
 * Builds a compact zero-backend UTF-8 safe shareable URL using 1-character params.
 */
export function buildShareUrl(baseOrigin: string, payload: SharePayload, pathname = '/'): string {
  const safePath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const cleanOrigin = baseOrigin.replace(/\/+$/, '');
  const numeric = String(parseInt(payload.templateId.replace(/^#/, ''), 10) || 1);
  const params = new URLSearchParams();

  if (numeric !== '1') {
    params.set('b', numeric);
  } else {
    params.set('g', '1');
  }
  const to = cleanText(payload.toName, 60);
  const msg = cleanText(payload.message, MAX_PARAM_LENGTH);
  const from = cleanText(payload.fromName, 60);
  if (to) params.set('n', to);
  if (msg) params.set('m', msg);
  if (from) params.set('f', from);

  return `${cleanOrigin}${safePath}?${params.toString()}`;
}

/**
 * Parses compact (?g=1, ?b=4&n=Mahi) and legacy (?t=004&to=Mahi&gift=1) URL query strings
 * into a sanitized SharePayload, or null if not a bouquet/gift link.
 */
export function parseShareParams(search: string): SharePayload | null {
  if (
    !search ||
    (!search.includes('g=') &&
      !search.includes('b=') &&
      !search.includes('t=') &&
      !search.includes('gift='))
  ) {
    return null;
  }

  try {
    const params = new URLSearchParams(search);
    const rawCompactId = params.get('b') ?? params.get('g');
    const rawLegacyId = params.get('t');
    const isGiftFlag = params.get('gift') === '1';

    let templateId = DEFAULT_FALLBACK_ID;
    if (rawCompactId) {
      const cleanedDigits = rawCompactId.replace(/^#/, '').trim();
      if (!/^\d{1,3}$/.test(cleanedDigits)) {
        return null;
      }
      templateId = cleanedDigits.padStart(3, '0') || DEFAULT_FALLBACK_ID;
    } else if (rawLegacyId) {
      // Bare ?t=2 (without gift=1) is reserved for the compact New Year 2027 link
      if (rawLegacyId.trim() === '2' && !isGiftFlag) {
        return null;
      }
      const cleanedDigits = rawLegacyId.replace(/^#/, '').trim();
      if (!/^\d{1,3}$/.test(cleanedDigits)) {
        return null;
      }
      templateId = cleanedDigits.padStart(3, '0') || DEFAULT_FALLBACK_ID;
    } else if (!isGiftFlag) {
      return null;
    }

    const toName = cleanText(params.get('n') ?? params.get('to'), 60);
    const message = cleanText(params.get('m') ?? params.get('msg') ?? params.get('wish'), MAX_PARAM_LENGTH);
    const fromName = cleanText(params.get('f') ?? params.get('from'), 60);

    return {
      templateId,
      toName,
      message,
      fromName,
    };
  } catch {
    return null;
  }
}

/**
 * Safely encodes a UTF-8 string into URL-safe Base64 for optional compact inspection/copy.
 */
export function encodeUtf8Token(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Safely decodes a URL-safe Base64 token back into UTF-8 text.
 */
export function decodeUtf8Token(token: string): string {
  const padded = token.replace(/-/g, '+').replace(/_/g, '/');
  const mod = padded.length % 4;
  const full = mod === 0 ? padded : `${padded}${'='.repeat(4 - mod)}`;
  const binary = atob(full);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}
