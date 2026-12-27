import test from 'node:test';
import assert from 'node:assert/strict';
import { adaptiveDpi, detectLowTierDevice } from './adaptiveDpi.ts';

test('adaptiveDpi caps idle resolution at 1.5 and steps down during motion', () => {
  const originalWindow = (globalThis as { window?: unknown }).window;
  try {
    (globalThis as { window: { devicePixelRatio: number } }).window = { devicePixelRatio: 1 };
    assert.equal(adaptiveDpi.getTargetDpr(false), 1);

    (globalThis as { window: { devicePixelRatio: number } }).window = { devicePixelRatio: 2 };
    assert.equal(adaptiveDpi.getTargetDpr(false), 1.5);

    (globalThis as { window: { devicePixelRatio: number } }).window = { devicePixelRatio: 3 };
    assert.equal(adaptiveDpi.getTargetDpr(false), 1.5);

    // Trigger motion -> steps down to <= 1.25 on high-DPI screens
    adaptiveDpi.markMotion();
    const motionDpr = adaptiveDpi.getTargetDpr(false);
    assert.ok(motionDpr <= 1.25 && motionDpr >= 1);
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
