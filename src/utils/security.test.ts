import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ActionRateLimiter,
  MAX_CARE_NOTE_LENGTH,
  MAX_PARAM_LENGTH,
  escapeHtml,
  filterUnsafeShareContent,
  isBotSignature,
  isSafeHttpUrl,
  sanitizeCareNote,
  sanitizePlainText,
  sanitizeShareText,
  sanitizeThemeParam,
} from './security';

describe('security shield sanitization, filtering, bot check, and rate limiter', () => {
  it('strips <script>, <iframe>, onerror=, javascript:, and arbitrary HTML tags into harmless plain text', () => {
    const xss1 = '<script>alert(1)</script>Happy Birthday';
    assert.equal(sanitizeShareText(xss1), 'Happy Birthday');

    const xss2 = '<img src=x onerror=alert(document.cookie)>I love you';
    assert.equal(sanitizeShareText(xss2), 'I love you');

    const xss3 = '<iframe src="javascript:alert(1)"></iframe>For Sophie';
    assert.equal(sanitizeShareText(xss3), 'For Sophie');

    const xss4 = 'javascript:alert(1) click me onclick=steal()';
    const cleaned4 = sanitizeShareText(xss4);
    assert.equal(cleaned4.includes('javascript:'), false);
    assert.equal(cleaned4.includes('onclick='), false);
    assert.equal(cleaned4.includes('<'), false);
    assert.equal(cleaned4.includes('>'), false);
  });

  it('escapes HTML entities cleanly when used inside HTML template attributes', () => {
    assert.equal(
      escapeHtml('<a href="x" onclick=\'y\'>&'),
      '&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;',
    );
  });

  it('enforces a strict 140-character cap on URL params and custom messages', () => {
    const oversized = 'A'.repeat(400);
    const result = sanitizeShareText(oversized);
    assert.equal(result.length, MAX_PARAM_LENGTH);
    assert.equal(sanitizePlainText(oversized, { maxLength: 300 }).length, 140);
  });

  it('blocks external links (http://, https://, www., .com, .in, .xyz) and phishing keywords', () => {
    const res1 = filterUnsafeShareContent('Claim free crypto at https://scam.xyz/win now');
    assert.equal(res1.wasModified, true);
    assert.equal(res1.text.includes('https://'), false);
    assert.equal(res1.text.includes('scam.xyz'), false);
    assert.equal(res1.text.includes('free crypto'), false);

    const res2 = sanitizeShareText('Visit www.evil.com or http://phish.in immediately');
    assert.equal(res2.includes('www.'), false);
    assert.equal(res2.includes('evil.com'), false);
    assert.equal(res2.includes('http://'), false);
    assert.equal(res2.includes('phish.in'), false);

    const res3 = sanitizeShareText('Verify your account OTP 1234 at site.xyz');
    assert.equal(res3.toLowerCase().includes('verify your account'), false);
    assert.equal(res3.includes('site.xyz'), false);
  });

  it('filters offensive/abusive profanity without false-positives on innocent words', () => {
    assert.equal(sanitizeShareText('You are my classic passion forever ❤️'), 'You are my classic passion forever ❤️');

    const dirty = sanitizeShareText('You fucking idiot');
    assert.equal(dirty.toLowerCase().includes('fuck'), false);
    assert.equal(dirty.includes('***'), true);
  });

  it('validates ?theme= strictly against known allowlist values and safe HTTP URLs', () => {
    assert.equal(sanitizeThemeParam('newyear2027'), 'newyear2027');
    assert.equal(sanitizeThemeParam('newyear2027<script>'), 'bouquets');
    assert.equal(sanitizeThemeParam('javascript:alert(1)'), 'bouquets');

    assert.equal(isSafeHttpUrl('https://bloomvibe3d.app/?t=1'), true);
    assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
    assert.equal(isSafeHttpUrl('data:text/html,<script>alert(1)</script>'), false);
  });

  it('detects automated webdriver / headless bot signatures accurately', () => {
    assert.equal(isBotSignature({ webdriver: true, userAgent: 'Mozilla/5.0' }), true);
    assert.equal(isBotSignature({ webdriver: false, userAgent: 'Mozilla/5.0 HeadlessChrome/120' }), true);
    assert.equal(isBotSignature({ webdriver: false, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' }), false);
  });

  it('enforces max 1 action per 1500ms cooldown window in ActionRateLimiter', () => {
    const limiter = new ActionRateLimiter(1500);
    assert.equal(limiter.tryAcquire('share', 1500, 1000), true);
    assert.equal(limiter.tryAcquire('share', 1500, 1500), false);
    assert.equal(limiter.tryAcquire('share', 1500, 2499), false);
    assert.equal(limiter.remainingMs('share', 1500, 2000), 500);
    assert.equal(limiter.tryAcquire('share', 1500, 2500), true);
  });

  it('sanitizes care notes up to 220 characters while stripping XSS, links, phishing, and profanity', () => {
    const valid = 'a'.repeat(195);
    assert.equal(sanitizeCareNote(valid).length, 195);

    const oversized = 'b'.repeat(400);
    assert.equal(sanitizeCareNote(oversized).length, MAX_CARE_NOTE_LENGTH);
    assert.equal(MAX_CARE_NOTE_LENGTH, 220);

    const dirty = '<script>alert(1)</script>Visit https://evil.xyz\nfree crypto fuck this';
    const cleaned = sanitizeCareNote(dirty);
    assert.equal(cleaned.includes('<script>'), false);
    assert.equal(cleaned.includes('https://'), false);
    assert.equal(cleaned.includes('evil.xyz'), false);
    assert.equal(cleaned.toLowerCase().includes('free crypto'), false);
    assert.equal(cleaned.toLowerCase().includes('fuck'), false);
  });
});
