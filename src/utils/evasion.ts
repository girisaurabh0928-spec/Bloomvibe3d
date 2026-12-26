export interface RectBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface EvasionResult {
  x: number;
  y: number;
  yesScale: number;
  messageIndex: number;
}

/**
 * Checks whether two axis-aligned rectangles overlap with an optional safety margin.
 */
export function rectsOverlap(a: RectBox, b: RectBox, padding = 10): boolean {
  return !(
    a.x + a.width + padding <= b.x ||
    a.x >= b.x + b.width + padding ||
    a.y + a.height + padding <= b.y ||
    a.y >= b.y + b.height + padding
  );
}

/**
 * Computes the next safe, non-overlapping teleport position inside a container for the uncatchable "No" button.
 */
export function computeNextNoPosition(params: {
  containerWidth: number;
  containerHeight: number;
  buttonWidth: number;
  buttonHeight: number;
  yesRect?: RectBox;
  currentX?: number;
  currentY?: number;
  attempt: number;
  messageCount: number;
  edgePadding?: number;
  randomFn?: () => number;
}): EvasionResult {
  const {
    containerWidth,
    containerHeight,
    buttonWidth,
    buttonHeight,
    yesRect,
    currentX,
    currentY,
    attempt,
    messageCount,
    edgePadding = 12,
    randomFn = Math.random,
  } = params;

  const minX = edgePadding;
  const minY = edgePadding;
  const maxX = Math.max(minX, containerWidth - buttonWidth - edgePadding);
  const maxY = Math.max(minY, containerHeight - buttonHeight - edgePadding);

  let chosenX = minX;
  let chosenY = minY;
  let bestScore = -1;

  const candidates: Array<[number, number]> = [
    [minX, minY],
    [maxX, minY],
    [minX, maxY],
    [maxX, maxY],
  ];

  for (let i = 0; i < 28; i += 1) {
    const rawX = i < 24 ? minX + randomFn() * (maxX - minX) : candidates[i - 24][0];
    const rawY = i < 24 ? minY + randomFn() * (maxY - minY) : candidates[i - 24][1];
    const candidateX = Math.round(Math.min(maxX, Math.max(minX, rawX)));
    const candidateY = Math.round(Math.min(maxY, Math.max(minY, rawY)));
    const candidateBox: RectBox = {
      x: candidateX,
      y: candidateY,
      width: buttonWidth,
      height: buttonHeight,
    };

    const overlapsYes = yesRect ? rectsOverlap(candidateBox, yesRect, 14) : false;
    if (overlapsYes && bestScore >= 1000) {
      continue;
    }

    const distance =
      currentX !== undefined && currentY !== undefined
        ? Math.hypot(candidateX - currentX, candidateY - currentY)
        : 100;

    const score = (overlapsYes ? 0 : 1000) + distance;
    if (score > bestScore) {
      bestScore = score;
      chosenX = candidateX;
      chosenY = candidateY;
    }
    if (!overlapsYes && distance >= 90 && i < 24) {
      break;
    }
  }

  const nextAttempt = Math.max(1, attempt + 1);
  const yesScale = Math.min(1.62, Number((1 + nextAttempt * 0.08).toFixed(2)));
  const messageIndex = messageCount > 0 ? (nextAttempt - 1) % messageCount : 0;

  return {
    x: Math.round(Math.min(maxX, Math.max(minX, chosenX))),
    y: Math.round(Math.min(maxY, Math.max(minY, chosenY))),
    yesScale,
    messageIndex,
  };
}
