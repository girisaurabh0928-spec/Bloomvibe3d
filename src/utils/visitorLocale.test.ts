import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RETURN_GIFT_BUTTON_TEXT_EN,
  RETURN_GIFT_BUTTON_TEXT_HI,
  getReturnGiftButtonText,
  isIndianVisitor,
} from './visitorLocale';

test('detects Hindi language tags as Indian visitors', () => {
  assert.equal(isIndianVisitor('hi', 'UTC'), true);
  assert.equal(isIndianVisitor('hi-IN', 'America/New_York'), true);
  assert.equal(isIndianVisitor('HI-in', 'Europe/London'), true);
  assert.equal(isIndianVisitor(['en-US', 'hi-IN'], 'UTC'), true);
  assert.equal(
    getReturnGiftButtonText('hi-IN', 'UTC'),
    RETURN_GIFT_BUTTON_TEXT_HI,
  );
});

test('detects Asia/Kolkata and Asia/Calcutta timezones as Indian visitors', () => {
  assert.equal(isIndianVisitor('en-IN', 'Asia/Kolkata'), true);
  assert.equal(isIndianVisitor('en-US', 'Asia/Calcutta'), true);
  assert.equal(isIndianVisitor('en-GB', 'asia/kolkata'), true);
  assert.equal(
    getReturnGiftButtonText('en-US', 'Asia/Kolkata'),
    RETURN_GIFT_BUTTON_TEXT_HI,
  );
});

test('falls back to English for international visitors', () => {
  assert.equal(isIndianVisitor('en-US', 'America/New_York'), false);
  assert.equal(isIndianVisitor('en-GB', 'Europe/London'), false);
  assert.equal(isIndianVisitor('fr-FR', 'Europe/Paris'), false);
  assert.equal(isIndianVisitor('en-IN', 'America/Los_Angeles'), false);
  assert.equal(isIndianVisitor('', ''), false);
  assert.equal(isIndianVisitor(null, null), false);
  assert.equal(
    getReturnGiftButtonText('en-US', 'America/New_York'),
    RETURN_GIFT_BUTTON_TEXT_EN,
  );
});
