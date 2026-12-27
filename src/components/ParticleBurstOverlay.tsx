import { useEffect, useRef } from 'react';

interface Particle {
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
  const particlesRef = useRef<Particle[]>([]);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    const onVisibility = () => {
      if (document.hidden && rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
        particlesRef.current.length = 0;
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

      const list = particlesRef.current;
      for (let i = list.length - 1; i >= 0; i -= 1) {
        const p = list[i];
        p.life += 1;
        if (p.life >= p.maxLife) {
          const last = list.length - 1;
          if (i !== last) {
            list[i] = list[last];
          }
          list.pop();
          continue;
        }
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

      if (list.length > 0) {
        rafRef.current = window.requestAnimationFrame(step);
      } else {
        rafRef.current = null;
      }
    };

    globalEmitBurst = (x: number, y: number, count = 14, celebration = false) => {
      if (prefersReduced) return;
      const maxParticles = 140;
      const available = Math.max(0, maxParticles - particlesRef.current.length);
      const emitCount = Math.min(count, available);

      for (let i = 0; i < emitCount; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const speed = celebration ? 2.5 + Math.random() * 7.2 : 1.6 + Math.random() * 4.4;
        const roll = Math.random();
        const shape: Particle['shape'] = roll < 0.42 ? 'heart' : roll < 0.78 ? 'petal' : 'spark';
        particlesRef.current.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (celebration ? 4.2 : 1.8),
          size: celebration ? 5 + Math.random() * 7 : 4 + Math.random() * 5,
          rotation: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.16,
          life: 0,
          maxLife: celebration ? 68 + Math.random() * 42 : 34 + Math.random() * 20,
          color: BURST_COLORS[Math.floor(Math.random() * BURST_COLORS.length)],
          shape,
        });
      }

      if (rafRef.current === null && particlesRef.current.length > 0) {
        rafRef.current = window.requestAnimationFrame(step);
      }
    };

    return () => {
      globalEmitBurst = null;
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
