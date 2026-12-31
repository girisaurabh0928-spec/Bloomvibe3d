import { adaptiveDpi } from '../three/adaptiveDpi';

export interface HeartTreeController {
  replay: () => void;
  bloomAtClientPoint: (clientX: number, clientY: number) => void;
  setPaused: (paused: boolean) => void;
  dispose: () => void;
}

export interface HeartTreeOptions {
  paused?: boolean;
  onFirstFrameReady?: () => void;
  onTypingProgress?: (ratio: number) => void;
}

interface BranchSegment {
  x0: number;
  y0: number;
  cx: number;
  cy: number;
  x1: number;
  y1: number;
  w0: number;
  w1: number;
  startAt: number;
  duration: number;
}

interface CanopyHeart {
  nx: number; // normalized offset from canopy center (-1..1)
  ny: number; // normalized offset from canopy center (-1..1)
  size: number;
  rot: number;
  color: string;
  hiColor: string;
  shadowColor: string;
  bloomAt: number;
  swayPhase: number;
  swayAmp: number;
  depth: number; // 0 (back) .. 1 (front)
}

interface FallingPetal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vRot: number;
  color: string;
  alpha: number;
  swayPhase: number;
}

interface BurstHeart {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vRot: number;
  life: number;
  maxLife: number;
  color: string;
  hiColor: string;
}

interface GroundPetal {
  nx: number; // -1..1 spread around trunk base
  ny: number;
  size: number;
  rot: number;
  color: string;
}

const HEART_PALETTE: ReadonlyArray<{ color: string; hi: string; shadow: string; weight: number }> = [
  { color: '#E8909C', hi: '#FFE8DC', shadow: '#A84858', weight: 24 }, // luminous rose-gold
  { color: '#E85D75', hi: '#FFD1DC', shadow: '#A8324A', weight: 18 }, // rose coral
  { color: '#F2A2A8', hi: '#FFF0E8', shadow: '#BC6670', weight: 18 }, // soft rose-gold blush
  { color: '#F4C86A', hi: '#FFF6D4', shadow: '#B9872B', weight: 16 }, // champagne gold
  { color: '#D86B82', hi: '#FFC4D4', shadow: '#8C334A', weight: 12 }, // warm berry rose-gold
  { color: '#FBE0DA', hi: '#FFFFFF', shadow: '#CCA39A', weight: 12 }, // pearl blush
];

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function pickHeartColor(rand: () => number): { color: string; hi: string; shadow: string } {
  let roll = rand() * 100;
  for (let i = 0; i < HEART_PALETTE.length; i += 1) {
    roll -= HEART_PALETTE[i].weight;
    if (roll <= 0) {
      const p = HEART_PALETTE[i];
      return { color: p.color, hi: p.hi, shadow: p.shadow };
    }
  }
  const last = HEART_PALETTE[0];
  return { color: last.color, hi: last.hi, shadow: last.shadow };
}

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - (1 - c) ** 3;
}

function easeOutBack(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (c - 1) ** 3 + c1 * (c - 1) ** 2;
}

/** Parametric heart region check in normalized coords where center ≈ (0,0) and radius ≈ 1 */
function isInsideHeart(nx: number, ny: number): boolean {
  // Flip ny so positive is up inside heart math
  const x = nx * 1.18;
  const y = -ny * 1.18 - 0.12;
  const a = x * x + y * y - 1;
  return a * a * a - x * x * y * y * y <= 0;
}

interface GoldenRoot {
  x0: number;
  y0: number;
  cx: number;
  cy: number;
  x1: number;
  y1: number;
  w0: number;
  w1: number;
  startAt: number;
  duration: number;
}

function buildGoldenRoots(): GoldenRoot[] {
  return [
    { x0: -0.01, y0: 0.0, cx: -0.1, cy: 0.025, x1: -0.28, y1: 0.045, w0: 0.026, w1: 0.004, startAt: 0.0, duration: 1.2 },
    { x0: 0.01, y0: 0.0, cx: 0.11, cy: 0.025, x1: 0.29, y1: 0.045, w0: 0.026, w1: 0.004, startAt: 0.05, duration: 1.2 },
    { x0: -0.03, y0: 0.008, cx: -0.15, cy: 0.055, x1: -0.34, y1: 0.068, w0: 0.015, w1: 0.003, startAt: 0.2, duration: 1.15 },
    { x0: 0.03, y0: 0.008, cx: 0.16, cy: 0.055, x1: 0.35, y1: 0.068, w0: 0.015, w1: 0.003, startAt: 0.25, duration: 1.15 },
    { x0: -0.005, y0: 0.012, cx: -0.05, cy: 0.055, x1: -0.12, y1: 0.072, w0: 0.012, w1: 0.0025, startAt: 0.35, duration: 1.0 },
    { x0: 0.005, y0: 0.012, cx: 0.05, cy: 0.055, x1: 0.12, y1: 0.072, w0: 0.012, w1: 0.0025, startAt: 0.4, duration: 1.0 },
  ];
}

function buildBranches(): BranchSegment[] {
  const branches: BranchSegment[] = [];
  // Coordinates are in normalized tree space relative to trunk base (0, 0), upward is negative Y, height ≈ 1.0
  // Primary trunk starts cleanly on the ground line (y0: 0.0)
  branches.push({
    x0: 0,
    y0: 0.0,
    cx: -0.022,
    cy: -0.25,
    x1: 0.008,
    y1: -0.51,
    w0: 0.088,
    w1: 0.042,
    startAt: 0.0,
    duration: 0.62,
  });
  // Left root flare
  branches.push({
    x0: -0.022,
    y0: 0.004,
    cx: -0.095,
    cy: 0.022,
    x1: -0.21,
    y1: 0.024,
    w0: 0.036,
    w1: 0.005,
    startAt: 0.04,
    duration: 0.4,
  });
  // Right root flare
  branches.push({
    x0: 0.022,
    y0: 0.004,
    cx: 0.1,
    cy: 0.022,
    x1: 0.22,
    y1: 0.024,
    w0: 0.034,
    w1: 0.005,
    startAt: 0.06,
    duration: 0.4,
  });

  // Main upper boughs
  const primaryBoughs: BranchSegment[] = [
    { x0: -0.004, y0: -0.35, cx: -0.17, cy: -0.45, x1: -0.34, y1: -0.61, w0: 0.034, w1: 0.011, startAt: 0.28, duration: 0.5 },
    { x0: 0.006, y0: -0.37, cx: 0.18, cy: -0.47, x1: 0.35, y1: -0.63, w0: 0.032, w1: 0.011, startAt: 0.32, duration: 0.5 },
    { x0: 0.002, y0: -0.46, cx: -0.08, cy: -0.61, x1: -0.19, y1: -0.78, w0: 0.026, w1: 0.009, startAt: 0.42, duration: 0.46 },
    { x0: 0.008, y0: -0.47, cx: 0.1, cy: -0.62, x1: 0.2, y1: -0.79, w0: 0.025, w1: 0.009, startAt: 0.44, duration: 0.46 },
    { x0: 0.005, y0: -0.48, cx: 0.0, cy: -0.65, x1: 0.01, y1: -0.81, w0: 0.02, w1: 0.008, startAt: 0.48, duration: 0.42 },
  ];
  branches.push(...primaryBoughs);

  // Delicate secondary twigs
  branches.push(
    { x0: -0.19, y0: -0.48, cx: -0.26, cy: -0.47, x1: -0.36, y1: -0.48, w0: 0.015, w1: 0.005, startAt: 0.54, duration: 0.38 },
    { x0: -0.24, y0: -0.53, cx: -0.29, cy: -0.62, x1: -0.33, y1: -0.73, w0: 0.013, w1: 0.004, startAt: 0.58, duration: 0.38 },
    { x0: 0.2, y0: -0.5, cx: 0.29, cy: -0.49, x1: 0.39, y1: -0.49, w0: 0.014, w1: 0.005, startAt: 0.56, duration: 0.38 },
    { x0: 0.25, y0: -0.55, cx: 0.3, cy: -0.64, x1: 0.34, y1: -0.75, w0: 0.013, w1: 0.004, startAt: 0.6, duration: 0.38 },
    { x0: -0.1, y0: -0.64, cx: -0.17, cy: -0.68, x1: -0.25, y1: -0.7, w0: 0.011, w1: 0.004, startAt: 0.62, duration: 0.36 },
    { x0: 0.11, y0: -0.65, cx: 0.18, cy: -0.7, x1: 0.27, y1: -0.72, w0: 0.011, w1: 0.004, startAt: 0.64, duration: 0.36 },
  );

  return branches;
}

function buildCanopyHearts(count: number): CanopyHeart[] {
  const rand = seededRandom(20270422);
  const hearts: CanopyHeart[] = [];
  let attempts = 0;

  while (hearts.length < count && attempts < count * 20) {
    attempts += 1;
    const nx = (rand() * 2 - 1) * 1.02;
    const ny = (rand() * 2 - 1) * 1.02;
    if (!isInsideHeart(nx, ny)) continue;

    // Slight radial clustering for natural lush fullness + crisp edge contour
    const dist = Math.hypot(nx * 0.9, ny + 0.05);
    const depth = rand();
    const palette = pickHeartColor(rand);
    const baseSize = 0.032 + rand() * 0.044;
    const size = dist > 0.72 ? baseSize * 0.84 : baseSize * 1.04;

    hearts.push({
      nx,
      ny,
      size,
      rot: (rand() - 0.5) * 0.9,
      color: palette.color,
      hiColor: palette.hi,
      shadowColor: palette.shadow,
      bloomAt: 0.5 + Math.min(0.95, dist * 0.72) + rand() * 0.45,
      swayPhase: rand() * Math.PI * 2,
      swayAmp: 0.004 + rand() * 0.008,
      depth,
    });
  }

  // Sort back-to-front so lighter foreground hearts overlap naturally
  hearts.sort((a, b) => a.depth - b.depth);
  return hearts;
}

function buildGroundPetals(count: number): GroundPetal[] {
  const rand = seededRandom(99412);
  const list: GroundPetal[] = [];
  for (let i = 0; i < count; i += 1) {
    const p = pickHeartColor(rand);
    list.push({
      nx: (rand() * 2 - 1) * 1.15,
      ny: rand() * 0.045,
      size: 0.018 + rand() * 0.018,
      rot: (rand() - 0.5) * 2.4,
      color: p.color,
    });
  }
  return list;
}

const HEART_SPRITE_DIM = 96;
const HEART_SPRITE_CX = 48;
const HEART_SPRITE_CY = 54;
const HEART_SPRITE_UNIT = 44;

function bakeHeartSprite(
  color: string,
  hiColor: string,
  shadowColor: string,
  withShadow: boolean,
  withSpecular: boolean,
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const off = document.createElement('canvas');
  off.width = HEART_SPRITE_DIM;
  off.height = HEART_SPRITE_DIM;
  const octx = off.getContext('2d');
  if (!octx) return null;

  const s = HEART_SPRITE_UNIT;
  octx.save();
  octx.translate(HEART_SPRITE_CX, HEART_SPRITE_CY);
  octx.beginPath();
  octx.moveTo(0, s * 0.34);
  octx.bezierCurveTo(-s * 0.05, s * 0.25, -s * 0.58, -s * 0.02, -s * 0.58, -s * 0.34);
  octx.bezierCurveTo(-s * 0.58, -s * 0.68, -s * 0.16, -s * 0.72, 0, -s * 0.38);
  octx.bezierCurveTo(s * 0.16, -s * 0.72, s * 0.58, -s * 0.68, s * 0.58, -s * 0.34);
  octx.bezierCurveTo(s * 0.58, -s * 0.02, s * 0.05, s * 0.25, 0, s * 0.34);
  octx.closePath();

  if (withShadow) {
    octx.shadowColor = 'rgba(72, 24, 34, 0.18)';
    octx.shadowBlur = Math.max(2, s * 0.32);
    octx.shadowOffsetY = Math.max(1, s * 0.1);
  }

  const grad = octx.createRadialGradient(-s * 0.18, -s * 0.34, s * 0.04, 0, -s * 0.1, s * 0.78);
  grad.addColorStop(0, hiColor);
  grad.addColorStop(0.42, color);
  grad.addColorStop(1, shadowColor);
  octx.fillStyle = grad;
  octx.fill();

  if (withSpecular) {
    octx.shadowColor = 'transparent';
    octx.fillStyle = 'rgba(255,255,255,0.42)';
    octx.beginPath();
    octx.ellipse(-s * 0.22, -s * 0.34, s * 0.11, s * 0.065, -0.45, 0, Math.PI * 2);
    octx.fill();
  }
  octx.restore();
  return off;
}

function drawShadedHeart(
  ctx: CanvasRenderingContext2D,
  spriteCache: Map<string, HTMLCanvasElement | null>,
  x: number,
  y: number,
  size: number,
  rotation: number,
  color: string,
  hiColor: string,
  shadowColor: string,
  alpha = 1,
  withShadow = false,
): void {
  if (size <= 0.6 || alpha <= 0.01) return;
  const withSpecular = size >= 9 ? 1 : 0;
  const shadowFlag = withShadow ? 1 : 0;
  const key = `${color}|${hiColor}|${shadowColor}|${shadowFlag}|${withSpecular}`;
  let sprite = spriteCache.get(key);
  if (sprite === undefined) {
    sprite = bakeHeartSprite(color, hiColor, shadowColor, withShadow, withSpecular === 1);
    spriteCache.set(key, sprite);
  }
  if (!sprite) return;

  const scale = size / HEART_SPRITE_UNIT;
  const drawSize = HEART_SPRITE_DIM * scale;
  const ox = HEART_SPRITE_CX * scale;
  const oy = HEART_SPRITE_CY * scale;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  if (rotation !== 0) {
    ctx.rotate(rotation);
  }
  ctx.drawImage(sprite, -ox, -oy, drawSize, drawSize);
  ctx.restore();
}

function drawTaperedCurve(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  w0: number,
  w1: number,
  progress: number,
): void {
  if (progress <= 0.001) return;
  const steps = Math.max(4, Math.ceil(16 * progress));

  ctx.beginPath();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 0; i < steps; i += 1) {
    const tA = (i / steps) * progress;
    const tB = ((i + 1) / steps) * progress;
    const omtA = 1 - tA;
    const omtB = 1 - tB;

    const ax = omtA * omtA * x0 + 2 * omtA * tA * cx + tA * tA * x1;
    const ay = omtA * omtA * y0 + 2 * omtA * tA * cy + tA * tA * y1;
    const bx = omtB * omtB * x0 + 2 * omtB * tB * cx + tB * tB * x1;
    const by = omtB * omtB * y0 + 2 * omtB * tB * cy + tB * tB * y1;

    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.lineWidth = Math.max(1, w0 + (w1 - w0) * ((tA + tB) * 0.5));
    ctx.stroke();
  }
}

export function createHeartTreeScene(
  canvas: HTMLCanvasElement,
  options: HeartTreeOptions = {},
): HeartTreeController {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    options.onFirstFrameReady?.();
    options.onTypingProgress?.(1);
    return {
      replay() {},
      bloomAtClientPoint() {},
      setPaused() {},
      dispose() {},
    };
  }

  const reducedMotionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let prefersReduced = Boolean(reducedMotionQuery?.matches);
  let paused = Boolean(options.paused);
  let disposed = false;

  const particleFactor = adaptiveDpi.getParticleFactor();
  const spriteCache = new Map<string, HTMLCanvasElement | null>();

  const goldenRoots = buildGoldenRoots();
  const branches = buildBranches();
  const canopyHearts = buildCanopyHearts(Math.max(160, Math.round(380 * particleFactor)));
  const groundPetals = buildGroundPetals(Math.max(14, Math.round(38 * particleFactor)));

  const fallingPetals: FallingPetal[] = [];
  const fallingCount = Math.max(12, Math.round(30 * particleFactor));
  for (let i = 0; i < fallingCount; i += 1) {
    const p = pickHeartColor(Math.random);
    fallingPetals.push({
      x: 0.3 + Math.random() * 0.72,
      y: Math.random() * 1.1 - 0.1,
      vx: -(0.025 + Math.random() * 0.045),
      vy: 0.055 + Math.random() * 0.065,
      size: 6 + Math.random() * 8,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 1.8,
      color: p.color,
      alpha: 0.6 + Math.random() * 0.35,
      swayPhase: Math.random() * Math.PI * 2,
    });
  }

  // Pooled burst hearts for zero-GC tap interaction
  const burstPool: BurstHeart[] = Array.from({ length: 64 }, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    size: 10,
    rot: 0,
    vRot: 0,
    life: 0,
    maxLife: 1.5,
    color: '#E85D75',
    hiColor: '#FFB7C5',
  }));
  let burstCursor = 0;

  let width = 640;
  let height = 420;
  let dpr = adaptiveDpi.getTargetDpr(false);
  let elapsed = prefersReduced ? 4.5 : 0;
  let lastTs = performance.now();
  let lastReportedTyping = -1;
  let frameId = 0;
  let firstFrameSent = false;

  // Cached layout & gradients rebuilt only on viewport resize
  let isCompact = false;
  let baseX = 448;
  let baseY = 386;
  let treeScale = 268;
  let canopyCenterX = 448;
  let canopyCenterY = 220;
  let canopyRadius = 107;
  let cachedBgGrad: CanvasGradient | null = null;
  let cachedAuraGrad: CanvasGradient | null = null;
  let cachedShadowGrad: CanvasGradient | null = null;
  let cachedRootGlowGrad: CanvasGradient | null = null;
  let cachedTrunkGrad: CanvasGradient | null = null;

  const rebuildCachedGradients = () => {
    isCompact = width < 560;
    baseX = isCompact ? width * 0.72 : width * 0.7;
    baseY = height * 0.92;
    treeScale = isCompact ? Math.min(width * 0.56, height * 0.76) : Math.min(width * 0.42, height * 0.74);
    canopyCenterX = baseX;
    canopyCenterY = baseY - treeScale * 0.62;
    canopyRadius = treeScale * 0.4;

    cachedBgGrad = ctx.createLinearGradient(0, 0, width, height);
    cachedBgGrad.addColorStop(0, '#F7EFEA');
    cachedBgGrad.addColorStop(0.55, '#F5E6DF');
    cachedBgGrad.addColorStop(1, '#F2DCD5');

    cachedAuraGrad = ctx.createRadialGradient(
      canopyCenterX,
      canopyCenterY,
      canopyRadius * 0.1,
      canopyCenterX,
      canopyCenterY,
      canopyRadius * 1.48,
    );
    cachedAuraGrad.addColorStop(0, 'rgba(255, 224, 220, 0.72)');
    cachedAuraGrad.addColorStop(0.58, 'rgba(244, 198, 196, 0.25)');
    cachedAuraGrad.addColorStop(1, 'rgba(244, 198, 196, 0)');

    cachedShadowGrad = ctx.createRadialGradient(
      baseX,
      baseY + treeScale * 0.02,
      2,
      baseX,
      baseY + treeScale * 0.02,
      treeScale * 0.38,
    );
    cachedShadowGrad.addColorStop(0, '#5A3228');
    cachedShadowGrad.addColorStop(1, 'rgba(90, 50, 40, 0)');

    cachedRootGlowGrad = ctx.createRadialGradient(
      baseX,
      baseY + treeScale * 0.025,
      2,
      baseX,
      baseY + treeScale * 0.025,
      treeScale * 0.42,
    );
    cachedRootGlowGrad.addColorStop(0, 'rgba(255, 224, 138, 0.72)');
    cachedRootGlowGrad.addColorStop(0.45, 'rgba(244, 190, 96, 0.28)');
    cachedRootGlowGrad.addColorStop(1, 'rgba(244, 190, 96, 0)');

    cachedTrunkGrad = ctx.createLinearGradient(
      baseX - treeScale * 0.1,
      baseY,
      baseX + treeScale * 0.12,
      baseY - treeScale * 0.7,
    );
    cachedTrunkGrad.addColorStop(0, '#5E3818');
    cachedTrunkGrad.addColorStop(0.38, '#462619');
    cachedTrunkGrad.addColorStop(1, '#583526');
  };

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(240, rect.width || canvas.parentElement?.clientWidth || 640);
    height = Math.max(200, rect.height || canvas.parentElement?.clientHeight || 420);
    dpr = adaptiveDpi.getTargetDpr(false);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    rebuildCachedGradients();
  };
  resize();

  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  if (canvas.parentElement) ro?.observe(canvas.parentElement);
  const unsubAdaptive = adaptiveDpi.subscribe((_inMotion, nextDpr) => {
    if (disposed || Math.abs(nextDpr - dpr) < 0.04) return;
    dpr = nextDpr;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  });

  const render = (t: number, dt: number) => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 1. Warm cream-blush editorial backdrop (#F7EFEA -> #F2DCD5)
    if (cachedBgGrad) {
      ctx.fillStyle = cachedBgGrad;
      ctx.fillRect(0, 0, width, height);
    }

    // Soft radial blush backlight behind the blooming canopy
    if (cachedAuraGrad) {
      ctx.fillStyle = cachedAuraGrad;
      ctx.fillRect(0, 0, width, height);
    }

    // Soft grounded shadow ellipse beneath trunk
    // 5.5-second timing scale for Heart Tree creation animation
    const creationT = Math.min(5.5, t);
    const groundProgress = easeOutCubic(creationT / 1.5);
    if (cachedShadowGrad) {
      ctx.save();
      ctx.globalAlpha = 0.22 * groundProgress;
      ctx.fillStyle = cachedShadowGrad;
      ctx.beginPath();
      ctx.ellipse(baseX, baseY + treeScale * 0.02, treeScale * 0.38, treeScale * 0.045, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Subtle delicate cream horizon arc / grass line
    ctx.save();
    ctx.strokeStyle = 'rgba(110, 68, 56, 0.16)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(baseX - treeScale * 0.48 * groundProgress, baseY + treeScale * 0.026);
    ctx.lineTo(baseX + treeScale * 0.48 * groundProgress, baseY + treeScale * 0.026);
    ctx.stroke();
    ctx.restore();

    // 1.5. Glowing golden roots pulsing & fanning outward at trunk base (0.0s -> 1.8s)
    const rootPulse = 0.78 + Math.sin(t * 2.6) * 0.18;
    const rootAuraAlpha = easeOutCubic(creationT / 1.1) * (0.55 + 0.45 * (1 - easeOutCubic((creationT - 3.6) / 1.9)));
    if (cachedRootGlowGrad && rootAuraAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = rootAuraAlpha * rootPulse;
      ctx.fillStyle = cachedRootGlowGrad;
      ctx.beginPath();
      ctx.ellipse(baseX, baseY + treeScale * 0.028, treeScale * 0.44, treeScale * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    for (let i = 0; i < goldenRoots.length; i += 1) {
      const gr = goldenRoots[i];
      const rp = easeOutCubic((creationT - gr.startAt) / gr.duration);
      if (rp <= 0.001) continue;
      // Soft amber halo pass
      ctx.strokeStyle = `rgba(244, 196, 98, ${0.34 * rootPulse})`;
      drawTaperedCurve(
        ctx,
        baseX + gr.x0 * treeScale,
        baseY + gr.y0 * treeScale,
        baseX + gr.cx * treeScale,
        baseY + gr.cy * treeScale,
        baseX + gr.x1 * treeScale,
        baseY + gr.y1 * treeScale,
        gr.w0 * treeScale * 1.9,
        gr.w1 * treeScale * 1.6,
        rp,
      );
      // Crisp luminous champagne-gold root core
      ctx.strokeStyle = '#F6CE72';
      drawTaperedCurve(
        ctx,
        baseX + gr.x0 * treeScale,
        baseY + gr.y0 * treeScale,
        baseX + gr.cx * treeScale,
        baseY + gr.cy * treeScale,
        baseX + gr.x1 * treeScale,
        baseY + gr.y1 * treeScale,
        gr.w0 * treeScale,
        gr.w1 * treeScale,
        rp,
      );
    }
    ctx.restore();

    // 2. Organic rose-espresso trunk & branches rising from glowing golden roots
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, baseY + treeScale * 0.026);
    ctx.clip();

    if (cachedTrunkGrad) {
      ctx.strokeStyle = cachedTrunkGrad;
    }

    const branchTime = Math.max(0, (creationT - 0.55) * (3.8 / 4.95));
    for (let i = 0; i < branches.length; i += 1) {
      const b = branches[i];
      const p = easeOutCubic((branchTime - b.startAt * 1.8) / (b.duration * 1.6));
      if (p <= 0) continue;
      drawTaperedCurve(
        ctx,
        baseX + b.x0 * treeScale,
        baseY + b.y0 * treeScale,
        baseX + b.cx * treeScale,
        baseY + b.cy * treeScale,
        baseX + b.x1 * treeScale,
        baseY + b.y1 * treeScale,
        b.w0 * treeScale,
        b.w1 * treeScale,
        p,
      );
    }
    ctx.restore();

    // 3. Fallen petals resting on the base ground line (fade in once canopy blooms)
    const groundPetalAlpha = easeOutCubic((creationT - 3.0) / 2.0);
    if (groundPetalAlpha > 0.01) {
      for (let i = 0; i < groundPetals.length; i += 1) {
        const gp = groundPetals[i];
        drawShadedHeart(
          ctx,
          spriteCache,
          baseX + gp.nx * treeScale * 0.42,
          baseY + gp.ny * treeScale + treeScale * 0.01,
          gp.size * treeScale * 0.45,
          gp.rot,
          gp.color,
          '#FFF2EE',
          gp.color,
          groundPetalAlpha * 0.65,
          false,
        );
      }
    }

    // 4. Hundreds of 3D-shaded hearts blooming into a swaying heart-shaped canopy over 5.5s
    const swayTime = prefersReduced ? 0 : t;
    for (let i = 0; i < canopyHearts.length; i += 1) {
      const h = canopyHearts[i];
      const localT = (creationT - h.bloomAt * 3.5) / 1.8;
      if (localT <= 0) continue;
      const pop = easeOutBack(localT);
      const swayX = Math.sin(swayTime * 1.15 + h.swayPhase) * h.swayAmp * treeScale * (0.4 + h.depth * 0.6);
      const swayY = Math.cos(swayTime * 0.92 + h.swayPhase) * h.swayAmp * treeScale * 0.45;

      const hx = canopyCenterX + h.nx * canopyRadius + swayX;
      const hy = canopyCenterY + h.ny * canopyRadius + swayY;
      const hs = h.size * treeScale * Math.min(1.12, pop);
      const hRot = h.rot + Math.sin(swayTime * 0.85 + h.swayPhase) * 0.08;

      drawShadedHeart(
        ctx,
        spriteCache,
        hx,
        hy,
        hs,
        hRot,
        h.color,
        h.hiColor,
        h.shadowColor,
        Math.min(1, localT * 1.4),
        h.depth > 0.72,
      );
    }

    // 5. Drifting falling heart petals once canopy begins blooming
    if (t > 1.0) {
      const petalFade = easeOutCubic((t - 1.0) / 0.85);
      for (let i = 0; i < fallingPetals.length; i += 1) {
        const fp = fallingPetals[i];
        if (!prefersReduced && dt > 0) {
          fp.x += (fp.vx + Math.sin(t * 1.2 + fp.swayPhase) * 0.018) * dt;
          fp.y += fp.vy * dt;
          fp.rot += fp.vRot * dt;
          if (fp.y > 1.08 || fp.x < -0.08) {
            fp.x = (isCompact ? 0.36 : 0.48) + Math.random() * 0.56;
            fp.y = 0.04 + Math.random() * 0.28;
            fp.rot = Math.random() * Math.PI * 2;
          }
        }
        drawShadedHeart(
          ctx,
          spriteCache,
          fp.x * width,
          fp.y * height,
          fp.size,
          fp.rot,
          fp.color,
          '#FFF5F2',
          fp.color,
          fp.alpha * petalFade,
          false,
        );
      }
    }

    // 6. Interactive tap burst hearts (zero-GC pool)
    for (let i = 0; i < burstPool.length; i += 1) {
      const bh = burstPool[i];
      if (!bh.active) continue;
      if (!prefersReduced && dt > 0) {
        bh.life += dt;
        if (bh.life >= bh.maxLife) {
          bh.active = false;
          continue;
        }
        bh.vy -= 18 * dt; // soft upward float
        bh.x += bh.vx * dt;
        bh.y += bh.vy * dt;
        bh.rot += bh.vRot * dt;
      }
      const alpha = Math.max(0, 1 - bh.life / bh.maxLife);
      drawShadedHeart(
        ctx,
        spriteCache,
        bh.x,
        bh.y,
        bh.size * (0.75 + 0.45 * (1 - alpha)),
        bh.rot,
        bh.color,
        bh.hiColor,
        bh.color,
        alpha * 0.95,
        true,
      );
    }

    // Notify left-side editorial typewriter overlay
    const typingRatio = Math.max(0, Math.min(1, (t - 0.18) / 1.65));
    if (Math.abs(typingRatio - lastReportedTyping) > 0.025 || (typingRatio === 1 && lastReportedTyping !== 1)) {
      lastReportedTyping = typingRatio;
      options.onTypingProgress?.(typingRatio);
    }

    if (!firstFrameSent) {
      firstFrameSent = true;
      options.onFirstFrameReady?.();
    }
  };

  const tick = () => {
    if (disposed || paused || document.hidden) return;
    const now = performance.now();
    const dt = Math.min(0.15, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    if (!prefersReduced) {
      elapsed += dt;
      adaptiveDpi.reportFrame(dt, now);
    }
    render(elapsed, dt);
    frameId = window.requestAnimationFrame(tick);
  };

  const onVisibilityChange = () => {
    if (!document.hidden && !paused && !disposed) {
      lastTs = performance.now();
      frameId = window.requestAnimationFrame(tick);
    }
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  const onReducedMotionChange = (e: MediaQueryListEvent) => {
    prefersReduced = e.matches;
    if (prefersReduced) {
      elapsed = 4.5;
      render(elapsed, 0);
    }
  };
  reducedMotionQuery?.addEventListener?.('change', onReducedMotionChange);

  // Initial synchronous frame
  render(elapsed, 0.016);
  if (!paused && !document.hidden) {
    lastTs = performance.now();
    frameId = window.requestAnimationFrame(tick);
  }

  return {
    replay() {
      elapsed = prefersReduced ? 4.5 : 0;
      lastReportedTyping = -1;
      options.onTypingProgress?.(prefersReduced ? 1 : 0);
      lastTs = performance.now();
      render(elapsed, 0.016);
      if (!paused && !document.hidden && !disposed) {
        window.cancelAnimationFrame(frameId);
        frameId = window.requestAnimationFrame(tick);
      }
    },
    bloomAtClientPoint(clientX: number, clientY: number) {
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      for (let i = 0; i < 10; i += 1) {
        const bh = burstPool[burstCursor % burstPool.length];
        burstCursor += 1;
        const p = pickHeartColor(Math.random);
        const angle = (Math.PI * 2 * i) / 10 + (Math.random() - 0.5) * 0.4;
        const speed = 42 + Math.random() * 68;
        bh.active = true;
        bh.x = x;
        bh.y = y;
        bh.vx = Math.cos(angle) * speed;
        bh.vy = Math.sin(angle) * speed - 35;
        bh.size = 9 + Math.random() * 11;
        bh.rot = (Math.random() - 0.5) * 1.1;
        bh.vRot = (Math.random() - 0.5) * 2.4;
        bh.life = 0;
        bh.maxLife = 1.1 + Math.random() * 0.7;
        bh.color = p.color;
        bh.hiColor = p.hi;
      }
    },
    setPaused(nextPaused: boolean) {
      if (paused === nextPaused) return;
      paused = nextPaused;
      if (paused) {
        window.cancelAnimationFrame(frameId);
      } else if (!document.hidden && !disposed) {
        lastTs = performance.now();
        frameId = window.requestAnimationFrame(tick);
      }
    },
    dispose() {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      unsubAdaptive();
      ro?.disconnect();
      spriteCache.clear();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      reducedMotionQuery?.removeEventListener?.('change', onReducedMotionChange);
    },
  };
}
