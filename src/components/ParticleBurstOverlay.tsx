import { useEffect, useRef } from 'react';
import { adaptiveDpi } from '../three/adaptiveDpi';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vr: number;
  life: number;
  maxLife: number;
  color: string;
  shape: 'heart' | 'petal' | 'spark';
}

const MAX_PARTICLES = 140;
const BURST_COLORS = ['#f45b84', '#ff9bb5', '#f5d6ba', '#ffd1dc', '#f07152', '#ffffff'];

let globalEmitBurst: ((x: number, y: number, count?: number, celebration?: boolean) => void) | null = null;

export function triggerVibeBurst(x: number, y: number, count = 14, celebration = false): void {
  globalEmitBurst?.(x, y, count, celebration);
}

export function triggerConfettiCelebration(): void {
  if (typeof window === 'undefined') return;
  const cx = window.innerWidth / 2;
  const cy = window.innerHeight * 0.42;
  triggerVibeBurst(cx, cy, 58, true);
  window.setTimeout(() => triggerVibeBurst(cx * 0.55, cy * 0.85, 28, true), 180);
  window.setTimeout(() => triggerVibeBurst(cx * 1.45, cy * 0.85, 28, true), 320);
}

function drawHeart(ctx: CanvasRenderingContext2D, s: number): void {
  ctx.beginPath();
  ctx.moveTo(0, s * 0.35);
  ctx.bezierCurveTo(-s, -s * 0.35, -s * 0.55, -s * 1.1, 0, -s * 0.45);
  ctx.bezierCurveTo(s * 0.55, -s * 1.1, s, -s * 0.35, 0, s * 0.35);
  ctx.fill();
}

export function ParticleBurstOverlay() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const pool: Particle[] = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 4,
      rotation: 0,
      vr: 0,
      life: 0,
      maxLife: 40,
      color: '#f45b84',
      shape: 'spark',
    }));
    let cursor = 0;

    const resize = () => {
      const dpr = adaptiveDpi.getTargetDpr(false);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });
    const unsubAdaptive = adaptiveDpi.subscribe((inMotion) => {
      if (!inMotion) resize();
    });

    const onVisibility = () => {
      if (document.hidden && rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
        for (let i = 0; i < MAX_PARTICLES; i += 1) {
          pool[i].active = false;
        }
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    const step = () => {
      if (document.hidden) {
        rafRef.current = null;
        return;
      }
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      let anyActive = false;
      for (let i = 0; i < MAX_PARTICLES; i += 1) {
        const p = pool[i];
        if (!p.active) continue;
        p.life += 1;
        if (p.life >= p.maxLife) {
          p.active = false;
          continue;
        }
        anyActive = true;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.shape === 'spark' ? 0.08 : 0.14;
        p.vx *= 0.985;
        p.rotation += p.vr;

        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;

        if (p.shape === 'heart') {
          drawHeart(ctx, p.size);
        } else if (p.shape === 'petal') {
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 0.55, p.size * 0.95, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (anyActive) {
        rafRef.current = window.requestAnimationFrame(step);
      } else {
        rafRef.current = null;
      }
    };

    globalEmitBurst = (x: number, y: number, count = 14, celebration = false) => {
      if (prefersReduced) return;
      const scaledCount = Math.max(4, Math.round(count * adaptiveDpi.getParticleFactor()));
      const emitCount = Math.min(scaledCount, MAX_PARTICLES);

      for (let i = 0; i < emitCount; i += 1) {
        const p = pool[cursor];
        cursor = (cursor + 1) % MAX_PARTICLES;
        const angle = Math.random() * Math.PI * 2;
        const speed = celebration ? 2.5 + Math.random() * 7.2 : 1.6 + Math.random() * 4.4;
        const roll = Math.random();
        p.active = true;
        p.x = x;
        p.y = y;
        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed - (celebration ? 4.2 : 1.8);
        p.size = celebration ? 5 + Math.random() * 7 : 4 + Math.random() * 5;
        p.rotation = Math.random() * Math.PI * 2;
        p.vr = (Math.random() - 0.5) * 0.16;
        p.life = 0;
        p.maxLife = celebration ? 68 + Math.random() * 42 : 34 + Math.random() * 20;
        p.color = BURST_COLORS[Math.floor(Math.random() * BURST_COLORS.length)];
        p.shape = roll < 0.42 ? 'heart' : roll < 0.78 ? 'petal' : 'spark';
      }

      if (rafRef.current === null) {
        rafRef.current = window.requestAnimationFrame(step);
      }
    };

    return () => {
      globalEmitBurst = null;
      unsubAdaptive();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[90] h-full w-full"
    />
  );
}
