import test from 'node:test';
import assert from 'node:assert/strict';
import { adaptiveDpi, detectLowTierDevice } from './adaptiveDpi.ts';

test('adaptiveDpi caps idle resolution at 2.0 and steps to 1.25 during motion', () => {
  const originalWindow = (globalThis as { window?: unknown }).window;
  try {
    (globalThis as { window: { devicePixelRatio: number } }).window = { devicePixelRatio: 1 };
    assert.equal(adaptiveDpi.getTargetDpr(false), 1);

    (globalThis as { window: { devicePixelRatio: number } }).window = { devicePixelRatio: 2 };
    assert.equal(adaptiveDpi.getTargetDpr(false), 2);

    (globalThis as { window: { devicePixelRatio: number } }).window = { devicePixelRatio: 3 };
    assert.equal(adaptiveDpi.getTargetDpr(false), 2);

    // Trigger motion -> clamps to 1.25 on 2x/3x screens
    adaptiveDpi.markMotion();
    assert.equal(adaptiveDpi.getTargetDpr(false), 1.25);
  } finally {
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = originalWindow;
    }
  }
});

test('detectLowTierDevice handles standard environment safely', () => {
  assert.equal(typeof detectLowTierDevice(), 'boolean');
  const factor = adaptiveDpi.getParticleFactor();
  assert.ok(factor === 0.5 || factor === 1);
});
