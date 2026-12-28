export const MAX_PARAM_LENGTH = 140;
export const SHARE_ACTION_COOLDOWN_MS = 1500;

const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

// Strip full dangerous blocks first (`<script>...</script>`, `<iframe>...</iframe>`, `<style>...</style>`)
const SCRIPT_BLOCK_RE = /<script\b[^>]*>[\s\S]*?<\/script\s*>/gi;
const IFRAME_BLOCK_RE = /<iframe\b[^>]*>[\s\S]*?<\/iframe\s*>/gi;
const STYLE_BLOCK_RE = /<style\b[^>]*>[\s\S]*?<\/style\s*>/gi;

// Strip unclosed or standalone HTML tags & inline injection vectors
const ANY_HTML_TAG_RE = /<\/?[a-zA-Z!/?][^>]*>?/g;
const EVENT_HANDLER_RE = /\bon[a-z]{2,20}\s*=/gi;
const UNSAFE_SCHEME_RE = /(?:javascript|vbscript|data\s*:\s*text\/html)\s*:/gi;
const ANGLE_BRACKETS_RE = /[<>]/g;

// External links & domains (http://, https://, www., .com, .in, .xyz, and common shorteners/TLDs)
const EXTERNAL_URL_RE =
  /(?:https?:\/\/|ftp:\/\/|www\.)\S*/gi;
const EXTERNAL_DOMAIN_RE =
  /\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|in|xyz|net|org|io|co|ru|tk|top|click|link|online|site|club|vip|icu|biz|info|ly|gg|cc|tv)\b(?:\/\S*)?/gi;
const BARE_TLD_RE = /\.(?:com|in|xyz)\b(?:\/\S*)?/gi;

// Targeted phishing / scam phrases
const PHISHING_PATTERNS: readonly RegExp[] = [
  /\bphishing\b/gi,
  /\bverify\s+(?:your\s+)?account\b/gi,
  /\bconfirm\s+(?:your\s+)?password\b/gi,
  /\breset\s+(?:your\s+)?password\b/gi,
  /\burgent\s+action\s+required\b/gi,
  /\bbank\s+account\b/gi,
  /\bcredit\s+card\b/gi,
  /\bcvv\b/gi,
  /\b(?:share|enter|send)\s+(?:your\s+)?otp\b/gi,
  /\bone[- ]time\s+password\b/gi,
  /\bseed\s+phrase\b/gi,
  /\bwallet\s+connect\b/gi,
  /\bclaim\s+(?:your\s+)?(?:prize|reward|bonus|airdrop)\b/gi,
  /\blottery\s+winner\b/gi,
  /\bfree\s+crypto\b/gi,
  /\bairdrop\s+claim\b/gi,
  /\bbitcoin\s+giveaway\b/gi,
  /\bmetamask\b/gi,
  /\bcashapp\b/gi,
  /\bwire\s+transfer\b/gi,
  /\bkyc\s+verification\b/gi,
  /\bupi\s+pin\b/gi,
  /\blogin\s+here\b/gi,
  /\bclick\s+here\s+to\s+claim\b/gi,
];

// Curated strict profanity / slur / abusive word list with word-boundary checks
const PROFANITY_RE =
  /\b(?:f+u+c+k+(?:ing|ed|er|ers|s)?|s+h+i+t+(?:ty|s|ting)?|b+i+t+c+h+(?:es|ing|y)?|a+s+s+h+o+l+e+s?|b+a+s+t+a+r+d+s?|c+u+n+t+s?|w+h+o+r+e+s?|s+l+u+t+s?|d+i+c+k+h+e+a+d+s?|m+o+t+h+e+r+f+u+c+k+e+r+s?|n+i+g+g+(?:a|er|ers|as)|f+a+g+g+o+t+s?|r+e+t+a+r+d+(?:ed|s)?|k+i+l+l+\s+y+o+u+r+s+e+l+f+|kys|r+a+p+e+(?:d|s|ist)?)\b/gi;

export interface SanitizeTextOptions {
  maxLength?: number;
  allowNewlines?: boolean;
  filterAbuseAndLinks?: boolean;
}

export interface SanitizedShareResult {
  text: string;
  wasModified: boolean;
  blockedReasons: Array<'xss' | 'link' | 'phishing' | 'profanity' | 'length'>;
}

/**
 * Escapes HTML special characters for safe embedding into HTML/attribute strings.
 */
export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Strips all HTML tags, script/iframe blocks, inline event handlers, and unsafe URI schemes,
 * producing harmless plain text bounded by `maxLength` (strictly capped at MAX_PARAM_LENGTH = 140
 * by default).
 */
export function sanitizePlainText(
  raw: string | null | undefined,
  options: SanitizeTextOptions = {},
): string {
  if (!raw) return '';
  const maxLength = Math.max(1, Math.min(options.maxLength ?? MAX_PARAM_LENGTH, MAX_PARAM_LENGTH));

  let text = String(raw).replace(CONTROL_CHARS_RE, '');

  // Iteratively strip nested/obfuscated tags and executable fragments
  let prev = '';
  let passes = 0;
  while (text !== prev && passes < 4) {
    prev = text;
    passes += 1;
    text = text
      .replace(SCRIPT_BLOCK_RE, ' ')
      .replace(IFRAME_BLOCK_RE, ' ')
      .replace(STYLE_BLOCK_RE, ' ')
      .replace(ANY_HTML_TAG_RE, ' ')
      .replace(EVENT_HANDLER_RE, ' ')
      .replace(UNSAFE_SCHEME_RE, ' ');
  }

  text = text.replace(ANGLE_BRACKETS_RE, '');

  if (options.filterAbuseAndLinks) {
    text = filterUnsafeShareContent(text).text;
  }

  if (options.allowNewlines) {
    text = text
      .replace(/\r\n?/g, '\n')
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  } else {
    text = text.replace(/\s+/g, ' ').trim();
  }

  return text.slice(0, maxLength).trim();
}

/**
 * Filters external links (`http://`, `https://`, `www.`, `.com`, `.in`, `.xyz`), phishing phrases,
 * and offensive/abusive language from shared messages and URL parameters.
 */
export function filterUnsafeShareContent(raw: string): SanitizedShareResult {
  let text = raw;
  const reasons = new Set<'xss' | 'link' | 'phishing' | 'profanity' | 'length'>();

  if (
    SCRIPT_BLOCK_RE.test(text) ||
    IFRAME_BLOCK_RE.test(text) ||
    EVENT_HANDLER_RE.test(text) ||
    UNSAFE_SCHEME_RE.test(text) ||
    /[<>]/.test(text)
  ) {
    reasons.add('xss');
    text = sanitizePlainText(text, { maxLength: MAX_PARAM_LENGTH, filterAbuseAndLinks: false });
  }
  SCRIPT_BLOCK_RE.lastIndex = 0;
  IFRAME_BLOCK_RE.lastIndex = 0;
  EVENT_HANDLER_RE.lastIndex = 0;
  UNSAFE_SCHEME_RE.lastIndex = 0;

  if (EXTERNAL_URL_RE.test(text)) {
    reasons.add('link');
  }
  EXTERNAL_URL_RE.lastIndex = 0;
  text = text.replace(EXTERNAL_URL_RE, '[link removed]');

  if (EXTERNAL_DOMAIN_RE.test(text)) {
    reasons.add('link');
  }
  EXTERNAL_DOMAIN_RE.lastIndex = 0;
  text = text.replace(EXTERNAL_DOMAIN_RE, '[link removed]');

  BARE_TLD_RE.lastIndex = 0;
  if (BARE_TLD_RE.test(text)) {
    reasons.add('link');
    BARE_TLD_RE.lastIndex = 0;
    text = text.replace(BARE_TLD_RE, '[link removed]');
  }

  for (const re of PHISHING_PATTERNS) {
    re.lastIndex = 0;
    if (re.test(text)) {
      reasons.add('phishing');
      re.lastIndex = 0;
      text = text.replace(re, '[blocked]');
    }
  }

  PROFANITY_RE.lastIndex = 0;
  if (PROFANITY_RE.test(text)) {
    reasons.add('profanity');
    PROFANITY_RE.lastIndex = 0;
    text = text.replace(PROFANITY_RE, '***');
  }

  const collapsed = text.replace(/\s+/g, ' ').trim();
  if (collapsed.length > MAX_PARAM_LENGTH) {
    reasons.add('length');
  }

  const bounded = collapsed.slice(0, MAX_PARAM_LENGTH).trim();

  return {
    text: bounded,
    wasModified: reasons.size > 0 || bounded !== raw.trim(),
    blockedReasons: Array.from(reasons),
  };
}

/**
 * End-to-end strict sanitizer for untrusted URL query params (`?msg=`, `?to=`, `?from=`,
 * `?wish=`, `?q=`, `?y=`, `?n=`) and user text inputs before rendering.
 */
export function sanitizeShareText(
  raw: string | null | undefined,
  maxLength = MAX_PARAM_LENGTH,
): string {
  const cap = Math.max(1, Math.min(maxLength, MAX_PARAM_LENGTH));
  const plain = sanitizePlainText(raw, {
    maxLength: cap,
    allowNewlines: false,
    filterAbuseAndLinks: true,
  });
  return plain;
}

export const MAX_CARE_NOTE_LENGTH = 220;

/**
 * Sanitizes custom Digital Care Letter content (up to 220 chars) for URL `?note=` params
 * and display while keeping every XSS, link, phishing, and profanity filter active.
 */
export function sanitizeCareNote(
  raw: string | null | undefined,
  maxLength = MAX_CARE_NOTE_LENGTH,
): string {
  if (!raw) return '';
  const cap = Math.max(1, Math.min(maxLength, MAX_CARE_NOTE_LENGTH));
  let text = String(raw).replace(CONTROL_CHARS_RE, '');

  let prev = '';
  let passes = 0;
  while (text !== prev && passes < 4) {
    prev = text;
    passes += 1;
    text = text
      .replace(SCRIPT_BLOCK_RE, ' ')
      .replace(IFRAME_BLOCK_RE, ' ')
      .replace(STYLE_BLOCK_RE, ' ')
      .replace(ANY_HTML_TAG_RE, ' ')
      .replace(EVENT_HANDLER_RE, ' ')
      .replace(UNSAFE_SCHEME_RE, ' ');
  }

  text = text.replace(ANGLE_BRACKETS_RE, '');
  text = text.replace(EXTERNAL_URL_RE, '[link removed]');
  EXTERNAL_URL_RE.lastIndex = 0;
  text = text.replace(EXTERNAL_DOMAIN_RE, '[link removed]');
  EXTERNAL_DOMAIN_RE.lastIndex = 0;
  text = text.replace(BARE_TLD_RE, '[link removed]');
  BARE_TLD_RE.lastIndex = 0;

  for (const re of PHISHING_PATTERNS) {
    re.lastIndex = 0;
    text = text.replace(re, '[blocked]');
  }
  PROFANITY_RE.lastIndex = 0;
  text = text.replace(PROFANITY_RE, '***');

  text = text
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return text.slice(0, cap).trim();
}

/**
 * Light live-input sanitizer for the Care Letter textarea so typing spaces and newlines
 * feels natural while stripping HTML/script tags and enforcing the 220-char cap.
 */
export function sanitizeCareNoteInput(raw: string): string {
  return String(raw || '')
    .replace(CONTROL_CHARS_RE, '')
    .replace(SCRIPT_BLOCK_RE, '')
    .replace(IFRAME_BLOCK_RE, '')
    .replace(STYLE_BLOCK_RE, '')
    .replace(ANY_HTML_TAG_RE, '')
    .replace(ANGLE_BRACKETS_RE, '')
    .replace(/\r\n?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .slice(0, MAX_CARE_NOTE_LENGTH);
}

/**
 * Validates `?theme=` strictly against an allowlist of known tabs.
 */
export function sanitizeThemeParam(raw: string | null | undefined): 'bouquets' | 'newyear2027' {
  if (!raw || raw.length > 32) return 'bouquets';
  return raw.trim().toLowerCase() === 'newyear2027' ? 'newyear2027' : 'bouquets';
}

/**
 * Validates that a candidate URL uses only safe `http:` or `https:` schemes (never `javascript:` or `data:`).
 */
export function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url, 'https://bloomvibe3d.app');
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export interface BotCheckEnv {
  webdriver?: boolean;
  userAgent?: string;
}

/**
 * Pure predicate to detect automated headless browser / spam bot signatures.
 */
export function isBotSignature(env: BotCheckEnv): boolean {
  if (env.webdriver === true) return true;
  const ua = env.userAgent ?? '';
  if (/HeadlessChrome|PhantomJS|SlimerJS|Puppeteer|Playwright/i.test(ua)) {
    return true;
  }
  return false;
}

/**
 * Checks whether the current browser session exposes automated bot / headless signatures
 * (such as `navigator.webdriver === true`) so counter inflation and automated impression floods
 * can be ignored safely.
 */
export function isAutomatedBotClient(): boolean {
  if (typeof navigator === 'undefined') return false;
  return isBotSignature({
    webdriver: Boolean(navigator.webdriver),
    userAgent: typeof navigator.userAgent === 'string' ? navigator.userAgent : '',
  });
}

/**
 * Client-side per-action rate limiter (default 1 action per 1.5s) against rapid-fire share/copy spam.
 */
export class ActionRateLimiter {
  private lastActionByKey = new Map<string, number>();

  constructor(private readonly defaultCooldownMs = SHARE_ACTION_COOLDOWN_MS) {}

  public tryAcquire(actionKey: string, cooldownMs = this.defaultCooldownMs, now = Date.now()): boolean {
    const prev = this.lastActionByKey.get(actionKey);
    if (prev !== undefined && now - prev < cooldownMs) {
      return false;
    }
    this.lastActionByKey.set(actionKey, now);
    return true;
  }

  public remainingMs(actionKey: string, cooldownMs = this.defaultCooldownMs, now = Date.now()): number {
    const prev = this.lastActionByKey.get(actionKey);
    if (prev === undefined) return 0;
    return Math.max(0, cooldownMs - (now - prev));
  }

  public reset(actionKey?: string): void {
    if (actionKey) {
      this.lastActionByKey.delete(actionKey);
    } else {
      this.lastActionByKey.clear();
    }
  }
}

export const globalActionRateLimiter = new ActionRateLimiter(SHARE_ACTION_COOLDOWN_MS);

export function canPerformThrottledAction(
  actionKey = 'share_copy',
  cooldownMs = SHARE_ACTION_COOLDOWN_MS,
): boolean {
  return globalActionRateLimiter.tryAcquire(actionKey, cooldownMs, Date.now());
}
