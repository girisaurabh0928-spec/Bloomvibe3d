import { adaptiveDpi } from '../three/adaptiveDpi';

export interface Fireworks2DCallbacks {
  paused?: boolean;
  onLaunch?: () => void;
  onBoom?: (intensity: number) => void;
}

export interface Fireworks2DController {
  triggerClusterAtClient: (clientX: number, clientY: number) => void;
  setPointerHold: (active: boolean, clientX?: number, clientY?: number) => void;
  triggerPresetCelebration: () => void;
  replayShow: () => void;
  setPaused: (paused: boolean) => void;
  dispose: () => void;
}

type BurstKind = 'chrysanthemum' | 'willow';

interface Rocket2D {
  active: boolean;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  secondaryColor: string;
  kind: BurstKind;
}

interface Spark2D {
  active: boolean;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  drag: number;
  gravity: number;
  life: number;
  maxLife: number;
  color: string;
  width: number;
  kind: BurstKind;
}

interface FlashPool2D {
  active: boolean;
  x: number;
  y: number;
  color: string;
  life: number;
  maxLife: number;
  radius: number;
}

const PALETTE: readonly string[] = [
  '#FFD700', // Bright Gold
  '#00F5FF', // Electric Cyan
  '#FF2E93', // Magenta-Pink
  '#00FF88', // Emerald
  '#FFFFFF', // Pure White
];

const COLOR_PAIRS: ReadonlyArray<[string, string]> = [
  ['#FFD700', '#FFFFFF'],
  ['#00F5FF', '#FFFFFF'],
  ['#FF2E93', '#FFD700'],
  ['#00FF88', '#00F5FF'],
  ['#FFD700', '#FF2E93'],
  ['#FFFFFF', '#00F5FF'],
];

const MAX_ROCKETS = 44;
const MAX_SPARKS = 1600;
const MAX_FLASHES = 24;

export function createFireworks2DOverlay(
  canvas: HTMLCanvasElement,
  callbacks: Fireworks2DCallbacks = {},
): Fireworks2DController {
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) {
    return {
      triggerClusterAtClient: () => {},
      setPointerHold: () => {},
      triggerPresetCelebration: () => {},
      replayShow: () => {},
      setPaused: () => {},
      dispose: () => {},
    };
  }

  const reducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let width = 360;
  let height = 300;
  let dpr = 1;

  const resize = () => {
    const parent = canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    width = Math.max(240, Math.floor(rect.width));
    height = Math.max(180, Math.floor(rect.height));
    dpr = adaptiveDpi.getTargetDpr(false);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  const unsubAdaptive = adaptiveDpi.subscribe(() => {
    resize();
  });

  // Pre-bake cached radial glow flash sprites per palette color once (zero per-frame gradient allocations)
  const flashSprites = new Map<string, HTMLCanvasElement>();
  const getFlashSprite = (color: string): HTMLCanvasElement => {
    let sprite = flashSprites.get(color);
    if (sprite) return sprite;
    const sz = 64;
    sprite = document.createElement('canvas');
    sprite.width = sz;
    sprite.height = sz;
    const sctx = sprite.getContext('2d');
    if (sctx) {
      const grad = sctx.createRadialGradient(sz / 2, sz / 2, 0, sz / 2, sz / 2, sz / 2);
      grad.addColorStop(0, color);
      grad.addColorStop(0.32, color);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, sz, sz);
    }
    flashSprites.set(color, sprite);
    return sprite;
  };
  for (let i = 0; i < PALETTE.length; i++) {
    getFlashSprite(PALETTE[i]);
  }

  const rockets: Rocket2D[] = Array.from({ length: MAX_ROCKETS }, () => ({
    active: false,
    x: 0,
    y: 0,
    prevX: 0,
    prevY: 0,
    vx: 0,
    vy: 0,
    targetY: 100,
    color: '#FFD700',
    secondaryColor: '#FFFFFF',
    kind: 'chrysanthemum',
  }));

  const sparks: Spark2D[] = Array.from({ length: MAX_SPARKS }, () => ({
    active: false,
    x: 0,
    y: 0,
    prevX: 0,
    prevY: 0,
    vx: 0,
    vy: 0,
    drag: 0.96,
    gravity: 60,
    life: 0,
    maxLife: 1.5,
    color: '#FFD700',
    width: 2,
    kind: 'chrysanthemum',
  }));

  const flashes: FlashPool2D[] = Array.from({ length: MAX_FLASHES }, () => ({
    active: false,
    x: 0,
    y: 0,
    color: '#FFD700',
    life: 0,
    maxLife: 0.65,
    radius: 64,
  }));

  let sparkCursor = 0;
  let flashCursor = 0;
  let colorCycleIdx = 0;
  const scheduledTimers = new Set<number>();

  const scheduleTimer = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      scheduledTimers.delete(id);
      fn();
    }, ms);
    scheduledTimers.add(id);
  };

  const spawnBurst = (
    cx: number,
    cy: number,
    primaryColor?: string,
    secondaryColor?: string,
    kindOverride?: BurstKind,
    intensity = 1,
  ) => {
    const pair = COLOR_PAIRS[colorCycleIdx % COLOR_PAIRS.length];
    colorCycleIdx++;
    const mainCol = primaryColor ?? pair[0];
    const secCol = secondaryColor ?? pair[1];
    const kind: BurstKind = kindOverride ?? (Math.random() < 0.44 ? 'willow' : 'chrysanthemum');

    // Glow flash + horizontal water mirror source
    const f = flashes[flashCursor];
    flashCursor = (flashCursor + 1) % MAX_FLASHES;
    f.active = true;
    f.x = cx;
    f.y = cy;
    f.color = mainCol;
    f.life = 0;
    f.maxLife = kind === 'willow' ? 1.15 : 0.78;
    f.radius = (width < 520 ? 52 : 76) * intensity;

    const isNarrow = width < 520;
    const baseCount = kind === 'willow' ? (isNarrow ? 48 : 74) : isNarrow ? 56 : 86;
    const count = Math.max(22, Math.floor(baseCount * intensity * adaptiveDpi.getParticleFactor()));
    const baseSpeed = (isNarrow ? 115 : 165) * intensity;

    for (let i = 0; i < count; i++) {
      const s = sparks[sparkCursor];
      sparkCursor = (sparkCursor + 1) % MAX_SPARKS;

      const angle =
        kind === 'chrysanthemum'
          ? (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.14
          : Math.random() * Math.PI * 2;
      const ringBias =
        kind === 'chrysanthemum'
          ? i % 3 === 0
            ? 0.98
            : 0.52 + Math.random() * 0.5
          : 0.35 + Math.random() * 0.75;
      const speed = baseSpeed * ringBias;

      s.active = true;
      s.x = cx;
      s.y = cy;
      s.prevX = cx;
      s.prevY = cy;
      s.vx = Math.cos(angle) * speed;
      s.vy = Math.sin(angle) * speed - (kind === 'willow' ? 16 : 6);
      s.drag = kind === 'willow' ? 0.938 : 0.955;
      s.gravity = kind === 'willow' ? 92 : 68;
      s.life = 0;
      s.maxLife = kind === 'willow' ? 1.45 + Math.random() * 0.65 : 0.95 + Math.random() * 0.55;
      s.color = i % 5 === 0 ? '#FFFFFF' : i % 3 === 0 ? secCol : mainCol;
      s.width = kind === 'willow' ? (isNarrow ? 2.1 : 2.5) : isNarrow ? 1.9 : 2.3;
      s.kind = kind;
    }
  };

  const launchRocket = (
    targetXRatio?: number,
    targetYRatio?: number,
    pairIdx?: number,
    kindOverride?: BurstKind,
  ) => {
    const slot = rockets.find((r) => !r.active);
    if (!slot) return;

    const horizonY = height * 0.67;
    const tx = width * (targetXRatio ?? 0.1 + Math.random() * 0.8);
    // Burst inside the upper 65% of the sky (y: 10% to 45%)
    const ty = height * (targetYRatio ?? 0.1 + Math.random() * 0.35);
    const startX = tx + (Math.random() - 0.5) * (width * 0.08);
    const startY = horizonY + 4;

    const dy = Math.max(40, startY - ty);
    const gravity = 280;
    const vy = -Math.sqrt(2 * gravity * dy) * 1.04;
    const flightTime = Math.abs(vy) / gravity;
    const vx = (tx - startX) / Math.max(0.28, flightTime);

    const pair = COLOR_PAIRS[(pairIdx ?? colorCycleIdx++) % COLOR_PAIRS.length];
    slot.active = true;
    slot.x = startX;
    slot.y = startY;
    slot.prevX = startX;
    slot.prevY = startY;
    slot.vx = vx;
    slot.vy = vy;
    slot.targetY = ty;
    slot.color = pair[0];
    slot.secondaryColor = pair[1];
    slot.kind = kindOverride ?? (Math.random() < 0.42 ? 'willow' : 'chrysanthemum');

    callbacks.onLaunch?.();
  };

  const launchSalvo = () => {
    const count = Math.random() < 0.45 ? 3 : 4;
    for (let i = 0; i < count; i++) {
      const bandMin = 0.1 + (i / count) * 0.72;
      const bandMax = bandMin + 0.18;
      const xRatio = bandMin + Math.random() * (bandMax - bandMin);
      const yRatio = 0.1 + Math.random() * 0.34; // 10% to 44%
      const pairIdx = Math.floor(Math.random() * COLOR_PAIRS.length);
      if (i === 0) {
        launchRocket(xRatio, yRatio, pairIdx);
      } else {
        scheduleTimer(() => launchRocket(xRatio, yRatio, pairIdx), i * 95);
      }
    }
  };

  const seedOpeningSky = () => {
    if (reducedMotion) {
      spawnBurst(width * 0.24, height * 0.22, '#FFD700', '#FFFFFF', 'willow', 1.05);
      spawnBurst(width * 0.76, height * 0.2, '#00F5FF', '#FF2E93', 'chrysanthemum', 1.05);
      return;
    }
    spawnBurst(width * 0.22, height * 0.22, '#FFD700', '#FFFFFF', 'willow', 1.15);
    scheduleTimer(
      () => spawnBurst(width * 0.76, height * 0.2, '#00F5FF', '#FFFFFF', 'chrysanthemum', 1.1),
      110,
    );
    scheduleTimer(
      () => spawnBurst(width * 0.5, height * 0.16, '#FF2E93', '#FFD700', 'chrysanthemum', 1.12),
      230,
    );
    launchSalvo();
  };

  const triggerClusterAtClient = (clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const lx = Math.max(24, Math.min(width - 24, clientX - rect.left));
    const ly = Math.max(24, Math.min(height * 0.58, clientY - rect.top));

    const c1 = PALETTE[Math.floor(Math.random() * PALETTE.length)];
    const c2 = PALETTE[Math.floor(Math.random() * PALETTE.length)];
    spawnBurst(lx, ly, c1, '#FFFFFF', 'chrysanthemum', 1.2);
    callbacks.onBoom?.(1.1);

    scheduleTimer(() => {
      spawnBurst(
        Math.max(20, lx - width * 0.11),
        Math.max(22, ly - height * 0.06),
        '#FFD700',
        c2,
        'willow',
        1.05,
      );
      callbacks.onBoom?.(0.9);
    }, 95);

    scheduleTimer(() => {
      spawnBurst(
        Math.min(width - 20, lx + width * 0.11),
        Math.max(22, ly + height * 0.04),
        c2 === c1 ? '#00FF88' : c2,
        '#FFFFFF',
        'chrysanthemum',
        1.05,
      );
      callbacks.onBoom?.(0.95);
    }, 185);
  };

  let holdActive = false;
  let holdX = width * 0.5;
  let holdY = height * 0.25;
  let holdCooldown = 0;

  const setPointerHold = (active: boolean, clientX?: number, clientY?: number) => {
    holdActive = active;
    if (active && clientX !== undefined && clientY !== undefined) {
      const rect = canvas.getBoundingClientRect();
      holdX = Math.max(24, Math.min(width - 24, clientX - rect.left));
      holdY = Math.max(24, Math.min(height * 0.56, clientY - rect.top));
      holdCooldown = 0.2;
    }
  };

  const triggerPresetCelebration = () => {
    spawnBurst(width * 0.2, height * 0.22, '#FFD700', '#FFFFFF', 'willow', 1.2);
    spawnBurst(width * 0.8, height * 0.22, '#FF2E93', '#00F5FF', 'chrysanthemum', 1.2);
    scheduleTimer(() => {
      spawnBurst(width * 0.5, height * 0.16, '#00FF88', '#FFFFFF', 'chrysanthemum', 1.25);
      callbacks.onBoom?.(1.15);
    }, 160);
  };

  const replayShow = () => {
    scheduledTimers.forEach((id) => window.clearTimeout(id));
    scheduledTimers.clear();
    rockets.forEach((r) => {
      r.active = false;
    });
    sparks.forEach((s) => {
      s.active = false;
    });
    flashes.forEach((f) => {
      f.active = false;
    });
    seedOpeningSky();
  };

  let hasStarted = !callbacks.paused;
  if (hasStarted) {
    seedOpeningSky();
  }

  let salvoTimer = 0;
  let elapsed = 0;
  let lastNow = performance.now();
  let rafId = 0;
  let extPaused = Boolean(callbacks.paused);
  let paused = extPaused || document.hidden;

  const tick = (now: number) => {
    if (paused) return;
    const dt = Math.min(0.04, Math.max(0.004, (now - lastNow) / 1000));
    lastNow = now;
    elapsed += dt;

    // Continuous non-stop launcher: 3-4 rockets every 0.5s
    if (!reducedMotion) {
      salvoTimer += dt;
      if (salvoTimer >= 0.5) {
        salvoTimer = 0;
        launchSalvo();
      }

      if (holdActive) {
        holdCooldown -= dt;
        if (holdCooldown <= 0) {
          const jitterX = Math.max(24, Math.min(width - 24, holdX + (Math.random() - 0.5) * 90));
          const jitterY = Math.max(24, Math.min(height * 0.56, holdY + (Math.random() - 0.5) * 44));
          const col = PALETTE[Math.floor(Math.random() * PALETTE.length)];
          spawnBurst(jitterX, jitterY, col, '#FFFFFF', undefined, 0.95);
          callbacks.onBoom?.(0.85);
          holdCooldown = 0.19;
        }
      }
    }

    // Clear with subtle persistence via destination-out so sky/text below stay razor-sharp & dark
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    const horizonY = height * 0.67;

    // 1. Update & draw ascending bright rockets + ember tails
    for (let i = 0; i < MAX_ROCKETS; i++) {
      const r = rockets[i];
      if (!r.active) continue;

      r.prevX = r.x;
      r.prevY = r.y;
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.vy += 280 * dt;

      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(r.prevX, r.prevY);
      ctx.lineTo(r.x, r.y);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(r.x, r.y, 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Mirror rocket streak faintly onto lower water surface
      const reflY = horizonY + (horizonY - r.y) * 0.36;
      if (reflY > horizonY && reflY < height) {
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = r.color;
        const streakW = 14 + Math.sin(elapsed * 9 + i) * 4;
        ctx.fillRect(r.x - streakW * 0.5, reflY, streakW, 2);
        ctx.globalAlpha = 1;
      }

      if (r.y <= r.targetY || r.vy >= -22) {
        r.active = false;
        spawnBurst(r.x, r.y, r.color, r.secondaryColor, r.kind, 1.08);
        callbacks.onBoom?.(0.9);
      }
    }

    // 2. Draw explosion core halos & shimmering horizontal water reflections
    for (let i = 0; i < MAX_FLASHES; i++) {
      const f = flashes[i];
      if (!f.active) continue;

      f.life += dt;
      const p = f.life / f.maxLife;
      if (p >= 1) {
        f.active = false;
        continue;
      }

      const alpha = Math.pow(1 - p, 1.7);
      const r = f.radius * (0.45 + p * 0.65);
      const sprite = getFlashSprite(f.color);
      ctx.globalAlpha = alpha * 0.42;
      ctx.drawImage(sprite, f.x - r, f.y - r, r * 2, r * 2);

      // Mirror multi-band shimmering horizontal water reflection streaks below horizon
      const baseReflY = horizonY + Math.max(4, (horizonY - f.y) * 0.44);
      const bands = 5;
      for (let b = 0; b < bands; b++) {
        const wy = baseReflY + b * 6.5;
        if (wy >= height - 2) break;
        const waveShift = Math.sin(elapsed * 7.5 + wy * 0.24 + i) * (5 + b * 2);
        const streakLen = Math.max(14, f.radius * (1.05 - b * 0.14));
        ctx.globalAlpha = alpha * (0.34 - b * 0.055);
        ctx.fillStyle = f.color;
        ctx.fillRect(f.x - streakLen * 0.5 + waveShift, wy, streakLen, 2.2);
      }
      ctx.globalAlpha = 1;
    }

    // 3. Update & draw crisp glowing chrysanthemum & willow sparks + water reflections
    for (let i = 0; i < MAX_SPARKS; i++) {
      const s = sparks[i];
      if (!s.active) continue;

      s.life += dt;
      const p = s.life / s.maxLife;
      if (p >= 1) {
        s.active = false;
        continue;
      }

      s.prevX = s.x;
      s.prevY = s.y;
      const damping = Math.pow(s.drag, dt * 60);
      s.vx *= damping;
      s.vy = s.vy * damping + s.gravity * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;

      if (s.y >= horizonY) {
        s.active = false;
        continue;
      }

      const alpha = p < 0.15 ? 1 : Math.max(0, 1 - Math.pow((p - 0.15) / 0.85, 1.55));
      if (alpha <= 0.02) continue;

      ctx.globalAlpha = alpha;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.width * (0.55 + 0.45 * (1 - p));
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s.prevX, s.prevY);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();

      // Bright crisp spark tip
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.width * 0.68, 0, Math.PI * 2);
      ctx.fill();

      // Every 4th spark mirrors a shimmering horizontal glinting streak across the water
      if ((i & 3) === 0) {
        const reflY = horizonY + (horizonY - s.y) * 0.42;
        if (reflY > horizonY && reflY < height - 2) {
          const shimmerW = 7 + Math.sin(elapsed * 10 + i) * 3.5;
          ctx.globalAlpha = alpha * 0.24;
          ctx.fillStyle = s.color;
          ctx.fillRect(s.x - shimmerW * 0.5, reflY, shimmerW, 1.6);
        }
      }
    }

    ctx.restore();
    rafId = window.requestAnimationFrame(tick);
  };

  const syncPaused = () => {
    const nextPaused = extPaused || document.hidden;
    if (nextPaused === paused && rafId !== 0) return;
    paused = nextPaused;
    if (!paused) {
      resize();
      if (!hasStarted) {
        hasStarted = true;
        seedOpeningSky();
      }
      lastNow = performance.now();
      window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(tick);
    } else {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
      scheduledTimers.forEach((id) => window.clearTimeout(id));
      scheduledTimers.clear();
    }
  };

  const onVisibility = () => {
    syncPaused();
  };

  let resizeObserver: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined' && canvas.parentElement) {
    resizeObserver = new ResizeObserver(() => {
      if (!extPaused) resize();
    });
    resizeObserver.observe(canvas.parentElement);
  }

  window.addEventListener('resize', resize, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  lastNow = performance.now();
  if (!paused) {
    rafId = window.requestAnimationFrame(tick);
  }

  return {
    triggerClusterAtClient,
    setPointerHold,
    triggerPresetCelebration,
    replayShow,
    setPaused: (nextExtPaused: boolean) => {
      extPaused = nextExtPaused;
      syncPaused();
    },
    dispose: () => {
      unsubAdaptive();
      window.cancelAnimationFrame(rafId);
      scheduledTimers.forEach((id) => window.clearTimeout(id));
      scheduledTimers.clear();
      resizeObserver?.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
      ctx.clearRect(0, 0, width, height);
    },
  };
}
