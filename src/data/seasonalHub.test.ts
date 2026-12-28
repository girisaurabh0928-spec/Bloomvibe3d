import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  EVERGREEN_MOODS,
  MAX_RECIPIENT_NAME_LENGTH,
  getMoodByPathname,
  getSeasonalSpotlight,
  isNewYearRoute,
  sanitizeRecipientName,
} from './seasonalHub.ts';

describe('seasonalHub — 365-day mood routes, recipient name, and seasonal calendar', () => {
  it('maps all 5 evergreen clean SEO routes and /new-year-2027 with bespoke 3D scene variants', () => {
    const expected: Record<string, string> = {
      '/bouquet-for-gf': 'love',
      '/birthday-3d-bouquet': 'birthday',
      '/sorry-3d-rose': 'sorry',
      '/miss-you-3d-card': 'miss-you',
      '/thank-you-3d-bouquet': 'thank-you',
    };

    assert.equal(EVERGREEN_MOODS.length, 5);
    for (const [route, id] of Object.entries(expected)) {
      assert.equal(getMoodByPathname(route)?.id, id);
      assert.equal(getMoodByPathname(`${route}/`)?.id, id);
    }
    assert.equal(getMoodByPathname('/birthday-3d-bouquet')?.sceneVariant, 'heart-tree');
    assert.equal(getMoodByPathname('/sorry-3d-rose')?.sceneVariant, 'sorry-orb');
    assert.equal(isNewYearRoute('/new-year-2027'), true);
    assert.equal(isNewYearRoute('/new-year-2027/'), true);
    assert.equal(isNewYearRoute('/'), false);
    assert.equal(getMoodByPathname('/'), null);
    assert.equal(getMoodByPathname('/unknown-path'), null);
  });

  it('sanitizes custom recipient names and enforces strict 25-character cap', () => {
    assert.equal(MAX_RECIPIENT_NAME_LENGTH, 25);
    assert.equal(sanitizeRecipientName('Priya'), 'Priya');
    assert.equal(sanitizeRecipientName('<script>alert(1)</script>Alex'), 'Alex');
    assert.equal(sanitizeRecipientName('https://evil.com Maya'), '[link removed] Maya');
    const longName = sanitizeRecipientName('A'.repeat(40));
    assert.equal(longName.length, 25);
  });

  it('detects the right seasonal spotlight badge across the 12-month calendar', () => {
    assert.equal(getSeasonalSpotlight(new Date(2026, 11, 28)).badgeText, 'New Year 2027 🎆');
    assert.equal(getSeasonalSpotlight(new Date(2027, 0, 2)).badgeText, 'New Year 2027 🎆');
    assert.equal(getSeasonalSpotlight(new Date(2027, 1, 10)).badgeText, 'Rose & Valentine Week 🌹');
    assert.equal(getSeasonalSpotlight(new Date(2027, 4, 10)).badgeText, "Mother's Day 💐");
    assert.equal(getSeasonalSpotlight(new Date(2027, 7, 3)).badgeText, 'Friendship Day 🤝');
    assert.equal(
      getSeasonalSpotlight(new Date(2027, 2, 15)).badgeText,
      'Daily Love & Birthday Hub ✨',
    );
    assert.equal(
      getSeasonalSpotlight(new Date(2027, 9, 20)).badgeText,
      'Daily Love & Birthday Hub ✨',
    );
  });
});
