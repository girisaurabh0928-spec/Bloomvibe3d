import test from 'node:test';
import assert from 'node:assert/strict';
import { computeNextNoPosition, rectsOverlap } from './evasion';

test('evasion stays strictly within safe container bounds and avoids Yes button', () => {
  const yesRect = { x: 140, y: 70, width: 120, height: 50 };

  for (let i = 0; i < 20; i += 1) {
    const result = computeNextNoPosition({
      containerWidth: 400,
      containerHeight: 196,
      buttonWidth: 110,
      buttonHeight: 44,
      yesRect,
      currentX: 280,
      currentY: 140,
      attempt: i,
      messageCount: 10,
      edgePadding: 8,
    });

    assert.ok(result.x >= 8 && result.x <= 400 - 110 - 8, `x out of bounds: ${result.x}`);
    assert.ok(result.y >= 8 && result.y <= 196 - 44 - 8, `y out of bounds: ${result.y}`);
    assert.ok(result.yesScale > 1 && result.yesScale <= 1.62);
    assert.ok(result.messageIndex >= 0 && result.messageIndex < 10);

    const noBox = { x: result.x, y: result.y, width: 110, height: 44 };
    assert.equal(rectsOverlap(noBox, yesRect, 14), false, 'No button should not overlap Yes button');
  }
});

test('yesScale grows smoothly and caps at 1.62', () => {
  const first = computeNextNoPosition({
    containerWidth: 320,
    containerHeight: 180,
    buttonWidth: 100,
    buttonHeight: 44,
    attempt: 0,
    messageCount: 5,
  });
  const many = computeNextNoPosition({
    containerWidth: 320,
    containerHeight: 180,
    buttonWidth: 100,
    buttonHeight: 44,
    attempt: 30,
    messageCount: 5,
  });
  assert.ok(first.yesScale > 1);
  assert.equal(many.yesScale, 1.62);
});
