import test from 'node:test';
import assert from 'node:assert/strict';
import { adaptiveDpi } from './adaptiveDpi.ts';

test('adaptiveDpi caps high-DPI super-sampling at Math.min(dpr * 1.5, 3.5)', () => {
  const originalWindow = (globalThis as { window?: unknown }).window;
  try {
    // 1x display -> 1.5x super-sampled
    (globalThis as { window: { devicePixelRatio: number } }).window = { devicePixelRatio: 1 };
    assert.equal(adaptiveDpi.getTargetDpr(false), 1.5);

    // 2x Retina laptop -> 3.0x super-sampled
    (globalThis as { window: { devicePixelRatio: number } }).window = { devicePixelRatio: 2 };
    assert.equal(adaptiveDpi.getTargetDpr(false), 3.0);

    // 3x OLED iPhone -> clamped cleanly at 3.5x
    (globalThis as { window: { devicePixelRatio: number } }).window = { devicePixelRatio: 3 };
    assert.equal(adaptiveDpi.getTargetDpr(false), 3.5);
  } finally {
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = originalWindow;
    }
  }
});
