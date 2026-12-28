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
export const SHARE_MESSAGE_HEADER = '🎁✨ Open Babe, This is for You ❤️ ✨🎁\n👇 Tap to unwrap your surprise:';
export const SHARE_MESSAGE_PREFIX = `${SHARE_MESSAGE_HEADER}\n`;

export function buildShareMessage(url: string): string {
  return `${SHARE_MESSAGE_PREFIX}${url}`;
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
 * Builds an ultra-tiny shareable URL (e.g. https://origin/?t=1).
 * Only appends query params when the sender enters custom values.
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
    params.set('t', numeric);
  }

  if (custom) {
    const q = cleanText(custom.question, 140);
    const y = cleanText(custom.yesLabel, 40);
    const n = cleanText(custom.noLabel, 40);
    const to = cleanText(custom.toName, 60);
    const from = cleanText(custom.fromName, 60);
    const msg = cleanText(custom.message, MAX_PARAM_LENGTH);
    const defaultMsg = cleanText(custom.defaultMessage, MAX_PARAM_LENGTH);

    if (q) params.set('q', q);
    if (y) params.set('y', y);
    if (n) params.set('n', n);
    if (to) params.set('to', to);
    if (from) params.set('from', from);
    if (msg && msg !== defaultMsg) params.set('msg', msg);
  }

  if (params.toString().length > 0 && !params.has('t')) {
    params.set('t', numeric);
  }
  params.set('gift', '1');

  return `${cleanOrigin}${safePath}?${params.toString()}`;
}

/**
 * Generates rich HTML anchor markup for copying clickable link text into chats/emails/notes.
 */
export function buildRichShareHtml(shortUrl: string): string {
  const verifiedUrl = isSafeHttpUrl(shortUrl) ? shortUrl : 'https://bloomvibe3d.app/';
  const escaped = escapeHtml(verifiedUrl);
  return `🎁✨ Open Babe, This is for You ❤️ ✨🎁<br/>👇 Tap to unwrap your surprise:<br/><a href="${escaped}">${escaped}</a>`;
}

/**
 * Builds a zero-backend UTF-8 safe shareable URL encoding templateId, toName, message, and fromName.
 */
export function buildShareUrl(baseOrigin: string, payload: SharePayload, pathname = '/'): string {
  const safePath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const cleanOrigin = baseOrigin.replace(/\/+$/, '');
  const params = new URLSearchParams();

  params.set('t', payload.templateId.replace(/^#/, '').padStart(3, '0'));
  const to = cleanText(payload.toName, 60);
  const msg = cleanText(payload.message, MAX_PARAM_LENGTH);
  const from = cleanText(payload.fromName, 60);
  if (to) params.set('to', to);
  if (msg) params.set('msg', msg);
  if (from) params.set('from', from);

  return `${cleanOrigin}${safePath}?${params.toString()}`;
}

/**
 * Parses a URL query string into a sanitized, bounded SharePayload, or null if not a gift link.
 */
export function parseShareParams(search: string): SharePayload | null {
  if (!search || (!search.includes('t=') && !search.includes('gift='))) {
    return null;
  }

  try {
    const params = new URLSearchParams(search);
    const rawId = params.get('t');
    const isGiftFlag = params.get('gift') === '1';

    let templateId = DEFAULT_FALLBACK_ID;
    if (rawId) {
      const cleanedDigits = rawId.replace(/^#/, '').trim();
      if (!/^\d{1,3}$/.test(cleanedDigits)) {
        return null;
      }
      templateId = cleanedDigits.padStart(3, '0') || DEFAULT_FALLBACK_ID;
    } else if (!isGiftFlag) {
      return null;
    }

    const toName = cleanText(params.get('to'), 60);
    const message = cleanText(params.get('msg') ?? params.get('wish'), MAX_PARAM_LENGTH);
    const fromName = cleanText(params.get('from'), 60);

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
