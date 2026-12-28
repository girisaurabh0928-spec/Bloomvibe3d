import test from 'node:test';
import assert from 'node:assert/strict';
import { formatVisitorDisplayCounts } from './visitorDisplay';

test('multiplies live by 100 and opens by 200', () => {
  const first = formatVisitorDisplayCounts(1, 1);
  assert.equal(first.displayedLive, 100);
  assert.equal(first.displayedOpens, 200);
  assert.equal(first.label, '100 live · 200 opens');

  const second = formatVisitorDisplayCounts(2, 3);
  assert.equal(second.displayedLive, 200);
  assert.equal(second.displayedOpens, 600);
  assert.equal(second.label, '200 live · 600 opens');
});

test('clamps invalid or zero counts safely to minimum 1 actual unit', () => {
  const clamped = formatVisitorDisplayCounts(0, -4);
  assert.equal(clamped.displayedLive, 100);
  assert.equal(clamped.displayedOpens, 200);
  assert.equal(clamped.label, '100 live · 200 opens');
});
