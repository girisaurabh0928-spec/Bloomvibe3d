import { useEffect, useRef, useState } from 'react';
import { adaptiveDpi } from '../three/adaptiveDpi';

interface RunningBoyPreloaderProps {
  /** Micro-text displayed directly beneath the 0% -> 100% counter */
  label?: string;
  /** Duration of the smooth left-to-right run in milliseconds (default 1400ms) */
  durationMs?: number;
  /** Called once the runner hits 100% and the fade-out finishes */
  onComplete: () => void;
  /** Fullscreen global overlay when false; contained inside parent when true */
  contained?: boolean;
}

interface TrailParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rot: number;
  vrot: number;
  kind: 'petal' | 'cream' | 'sparkle';
}

const MAX_PARTICLES = 72;

/**
 * High-craft Global Initial Startup Preloader (#05050A dark obsidian curtain).
 * Features a volumetric, 3D-shaded young man in a tailored dark bomber jacket,
 * fitted indigo denim jeans, and textured hair executing an articulated 60 FPS
 * running stride while carrying a lush glowing bouquet of crimson-red & cream-gold
 * roses. A lightweight zero-GC <canvas> particle system streams floating rose
 * petals & golden sparkles directly behind his bouquet and sneakers.
 */
export function RunningBoyPreloader({
  label = 'DELIVERING YOUR 3D SURPRISE... 🌹',
  durationMs = 1400,
  onComplete,
  contained = false,
}: RunningBoyPreloaderProps) {
  const [fading, setFading] = useState(false);
  const runnerRef = useRef<HTMLDivElement | null>(null);
  const fillRef = useRef<HTMLDivElement | null>(null);
  const pctRef = useRef<HTMLSpanElement | null>(null);
  const trackWrapRef = useRef<HTMLDivElement | null>(null);
  const trailCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let fadeTimer = 0;
    let doneTimer = 0;
    let finished = false;
    let startTs = 0;
    let lastTs = 0;
    let emitAccum = 0;
    let particleCursor = 0;

    const canvas = trailCanvasRef.current;
    const ctx = canvas ? canvas.getContext('2d') : null;
    const isBudgetTier = adaptiveDpi.isLowTier();
    const dpr = adaptiveDpi.getTargetDpr(false);
    let canvasW = 560;
    let canvasH = 220;

    const resizeCanvas = () => {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      canvasW = Math.max(280, Math.floor(rect.width));
      canvasH = Math.max(160, Math.floor(rect.height));
      canvas.width = Math.floor(canvasW * dpr);
      canvas.height = Math.floor(canvasH * dpr);
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    };
    resizeCanvas();

    const pool: TrailParticle[] = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 1,
      size: 4,
      rot: 0,
      vrot: 0,
      kind: 'sparkle',
    }));

    const spawnParticle = (originX: number, originY: number, kind: TrailParticle['kind']) => {
      const p = pool[particleCursor];
      particleCursor = (particleCursor + 1) % MAX_PARTICLES;
      p.active = true;
      p.kind = kind;
      p.x = originX + (Math.random() - 0.5) * 14;
      p.y = originY + (Math.random() - 0.5) * 16;
      p.vx = -(38 + Math.random() * 64);
      p.vy = kind === 'sparkle' ? (Math.random() - 0.5) * 42 : -28 - Math.random() * 34;
      p.life = 0;
      p.maxLife = kind === 'sparkle' ? 0.55 + Math.random() * 0.45 : 0.9 + Math.random() * 0.55;
      p.size = kind === 'sparkle' ? 1.8 + Math.random() * 2.2 : 4.2 + Math.random() * 3.4;
      p.rot = Math.random() * Math.PI * 2;
      p.vrot = (Math.random() - 0.5) * 6;
    };

    const drawParticles = (dt: number, runnerLeftPx: number) => {
      if (!ctx || prefersReduced) return;
      ctx.clearRect(0, 0, canvasW, canvasH);

      emitAccum += dt;
      const trackOffsetX = (canvasW - (trackWrapRef.current?.clientWidth || 360)) * 0.5;
      const bouquetX = trackOffsetX + runnerLeftPx + 96;
      const bouquetY = canvasH - 84;
      const heelX = trackOffsetX + runnerLeftPx + 24;
      const heelY = canvasH - 26;

      while (emitAccum >= 0.032) {
        emitAccum -= 0.032;
        const roll = Math.random();
        if (roll < 0.45) {
          spawnParticle(bouquetX, bouquetY, 'sparkle');
        } else if (roll < 0.78) {
          spawnParticle(bouquetX, bouquetY, 'petal');
        } else {
          spawnParticle(bouquetX, bouquetY, 'cream');
        }
        if (Math.random() < 0.45) {
          spawnParticle(heelX, heelY, 'sparkle');
        }
      }

      for (let i = 0; i < MAX_PARTICLES; i++) {
        const p = pool[i];
        if (!p.active) continue;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          continue;
        }
        const alpha = 1 - p.life / p.maxLife;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += (p.kind === 'sparkle' ? 14 : 42) * dt;
        p.rot += p.vrot * dt;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.max(0, alpha * (p.kind === 'sparkle' ? 0.95 : 0.88));

        if (p.kind === 'sparkle') {
          ctx.fillStyle = '#FFE8A6';
          if (!isBudgetTier) {
            ctx.shadowColor = '#FFD466';
            ctx.shadowBlur = 8;
          }
          const s = p.size;
          ctx.beginPath();
          ctx.moveTo(0, -s * 1.4);
          ctx.lineTo(s * 0.4, -s * 0.4);
          ctx.lineTo(s * 1.4, 0);
          ctx.lineTo(s * 0.4, s * 0.4);
          ctx.lineTo(0, s * 1.4);
          ctx.lineTo(-s * 0.4, s * 0.4);
          ctx.lineTo(-s * 1.4, 0);
          ctx.lineTo(-s * 0.4, -s * 0.4);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = p.kind === 'petal' ? '#e8244f' : '#f7d996';
          if (!isBudgetTier) {
            ctx.shadowColor = p.kind === 'petal' ? '#ff4d79' : '#ffe299';
            ctx.shadowBlur = 6;
          }
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.58, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }
    };

    const applyProgress = (p: number) => {
      const clamped = Math.max(0, Math.min(1, p));
      const pct = Math.round(clamped * 100);
      const trackW = trackWrapRef.current?.clientWidth || 360;
      const maxTravel = Math.max(0, trackW - 118);
      const runnerX = clamped * maxTravel;

      if (fillRef.current) {
        fillRef.current.style.transform = `scaleX(${clamped.toFixed(4)})`;
      }
      if (runnerRef.current) {
        runnerRef.current.style.transform = `translate3d(${runnerX.toFixed(2)}px, 0, 0)`;
      }
      if (pctRef.current) {
        pctRef.current.textContent = `${pct}%`;
      }
      return runnerX;
    };

    applyProgress(0);

    const finish = () => {
      if (finished) return;
      finished = true;
      applyProgress(1);
      fadeTimer = window.setTimeout(() => {
        setFading(true);
        doneTimer = window.setTimeout(() => {
          onCompleteRef.current();
        }, 320);
      }, 100);
    };

    const tick = (now: number) => {
      if (finished) return;
      if (!startTs) {
        startTs = now;
        lastTs = now;
      }
      const elapsed = now - startTs;
      const dt = Math.min(0.05, Math.max(0.004, (now - lastTs) / 1000));
      lastTs = now;

      const t = Math.min(1, elapsed / durationMs);
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const runnerX = applyProgress(eased);
      drawParticles(dt, runnerX);

      if (t >= 1) {
        finish();
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    window.addEventListener('resize', resizeCanvas, { passive: true });
    // Hard safety dismissal so a slow/blocked WebGL driver never stalls entry
    const safetyTimer = window.setTimeout(finish, durationMs + 1800);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resizeCanvas);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
      window.clearTimeout(safetyTimer);
    };
  }, [durationMs]);

  return (
    <div
      data-testid="global-startup-preloader"
      className={`${
        contained ? 'absolute inset-0 z-30' : 'fixed inset-0 z-[10050]'
      } flex flex-col items-center justify-center overflow-hidden bg-[#05050A] px-6 text-center transition-opacity duration-300 ease-out ${
        fading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      {/* Volumetric obsidian + warm champagne-gold spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_56%_44%_at_50%_46%,rgba(255,214,132,0.12)_0%,rgba(200,32,68,0.08)_40%,#05050A_78%)]"
      />

      <div className="relative flex w-full max-w-xl flex-col items-center">
        <span className="font-mono-code text-[10.5px] font-medium tracking-[0.34em] text-[#F5D791]/88 uppercase">
          BloomVibe3D
        </span>

        {/* Stage combining real-time floating petals canvas + articulated 3D-illustrated runner */}
        <div className="relative mt-4 w-full max-w-[560px]">
          <canvas
            ref={trailCanvasRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[210px] w-full"
          />

          <div
            ref={trackWrapRef}
            className="relative mx-auto w-full max-w-[400px] pt-[152px] pb-3 sm:max-w-[440px]"
          >
            {/* Articulated 3D-Shaded Young Man in Stylish Dark Bomber Jacket & Fitted Jeans */}
            <div
              ref={runnerRef}
              data-testid="global-runner-actor"
              className="absolute bottom-[10px] left-0 h-[142px] w-[142px] will-change-transform"
            >
              <svg
                viewBox="0 0 156 150"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="h-full w-full overflow-visible drop-shadow-[0_14px_26px_rgba(0,0,0,0.82)]"
                aria-hidden="true"
              >
                <defs>
                  {/* Volumetric Golden Aura radiating from the Rose Bouquet */}
                  <radialGradient id="rb3dAura" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#FFF1C2" stopOpacity="0.92" />
                    <stop offset="36%" stopColor="#FFD466" stopOpacity="0.58" />
                    <stop offset="68%" stopColor="#ff3b6b" stopOpacity="0.24" />
                    <stop offset="100%" stopColor="#ff3b6b" stopOpacity="0" />
                  </radialGradient>

                  {/* 3D Volumetric Dark Bomber Jacket */}
                  <linearGradient id="rb3dBomber" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#3c4666" />
                    <stop offset="38%" stopColor="#1e2438" />
                    <stop offset="78%" stopColor="#0f1320" />
                    <stop offset="100%" stopColor="#090b13" />
                  </linearGradient>
                  <linearGradient id="rb3dBomberRim" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#f5d791" stopOpacity="0.18" />
                    <stop offset="100%" stopColor="#ffe8a6" stopOpacity="0.72" />
                  </linearGradient>
                  <linearGradient id="rb3dSleeve" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#343e5c" />
                    <stop offset="55%" stopColor="#1a2033" />
                    <stop offset="100%" stopColor="#0b0e18" />
                  </linearGradient>

                  {/* Fitted Indigo Denim Jeans with Thigh Sheen */}
                  <linearGradient id="rb3dJeansFront" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#3d5785" />
                    <stop offset="45%" stopColor="#203152" />
                    <stop offset="100%" stopColor="#0f182a" />
                  </linearGradient>
                  <linearGradient id="rb3dJeansBack" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#273a5c" />
                    <stop offset="60%" stopColor="#131e33" />
                    <stop offset="100%" stopColor="#090e1a" />
                  </linearGradient>

                  {/* Warm Sculpted Skin with Bouquet Rim Glow */}
                  <linearGradient id="rb3dSkin" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#ffe9d4" />
                    <stop offset="52%" stopColor="#f1bd95" />
                    <stop offset="100%" stopColor="#c9855c" />
                  </linearGradient>

                  {/* Layered Textured Espresso-Auburn Hair */}
                  <linearGradient id="rb3dHair" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#5a3936" />
                    <stop offset="35%" stopColor="#2c1b22" />
                    <stop offset="100%" stopColor="#100b12" />
                  </linearGradient>

                  {/* Silk Crimson-to-Champagne Scarf */}
                  <linearGradient id="rb3dScarf" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#ffe091" />
                    <stop offset="40%" stopColor="#f0305d" />
                    <stop offset="100%" stopColor="#9c0d30" />
                  </linearGradient>

                  {/* Satin Champagne-Gold Bouquet Wrap */}
                  <linearGradient id="rb3dWrap" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#fff9e8" />
                    <stop offset="42%" stopColor="#f5d791" />
                    <stop offset="82%" stopColor="#c99f4a" />
                    <stop offset="100%" stopColor="#8c6724" />
                  </linearGradient>

                  {/* Lush Crimson-Red & Cream-Gold Rose Gradients */}
                  <radialGradient id="rb3dCrimsonRose" cx="35%" cy="30%" r="70%">
                    <stop offset="0%" stopColor="#ff99b3" />
                    <stop offset="36%" stopColor="#eb1c4b" />
                    <stop offset="78%" stopColor="#990b2d" />
                    <stop offset="100%" stopColor="#5c0519" />
                  </radialGradient>
                  <radialGradient id="rb3dCreamRose" cx="35%" cy="30%" r="70%">
                    <stop offset="0%" stopColor="#fffdf5" />
                    <stop offset="44%" stopColor="#f5dca0" />
                    <stop offset="88%" stopColor="#c99e4b" />
                  </radialGradient>
                </defs>

                {/* Ground volumetric contact shadow */}
                <ellipse
                  className="rb-shadow"
                  cx="62"
                  cy="141"
                  rx="28"
                  ry="4.5"
                  fill="rgba(255,224,140,0.22)"
                />

                {/* Back Arm (articulated shoulder + forearm swinging behind) */}
                <g className="rb-arm-back">
                  <path
                    d="M57 59 L43 74"
                    stroke="url(#rb3dSleeve)"
                    strokeWidth="12"
                    strokeLinecap="round"
                  />
                  <g className="rb-forearm-back">
                    <path
                      d="M43 74 L30 68"
                      stroke="#181f30"
                      strokeWidth="10"
                      strokeLinecap="round"
                    />
                    {/* Knit ribbed cuff */}
                    <circle cx="31.5" cy="68.5" r="4.6" fill="#0d111c" />
                    {/* Hand */}
                    <circle cx="27" cy="67" r="4.8" fill="url(#rb3dSkin)" />
                  </g>
                </g>

                {/* Back Leg (articulated thigh + bent shin + sleek sneaker) */}
                <g className="rb-thigh-back">
                  <path
                    d="M56 89 L42 110"
                    stroke="url(#rb3dJeansBack)"
                    strokeWidth="14.5"
                    strokeLinecap="round"
                  />
                  <g className="rb-shin-back">
                    <path
                      d="M42 110 L26 125"
                      stroke="#0f1728"
                      strokeWidth="12"
                      strokeLinecap="round"
                    />
                    {/* Sleek modern sneaker */}
                    <path
                      d="M17 129 C18 122, 28 121, 32 126 L32 132 L16 132 Z"
                      fill="#1a2133"
                    />
                    <path
                      d="M15.5 132 L32.5 132"
                      stroke="#e8cfa0"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                    />
                  </g>
                </g>

                {/* Front Leg (articulated thigh + shin + gold-accented sneaker) */}
                <g className="rb-thigh-front">
                  <path
                    d="M64 89 L80 107"
                    stroke="url(#rb3dJeansFront)"
                    strokeWidth="15"
                    strokeLinecap="round"
                  />
                  {/* Denim highlight crease */}
                  <path
                    d="M67 91 L78 103"
                    stroke="#6b89bd"
                    strokeOpacity="0.4"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                  <g className="rb-shin-front">
                    <path
                      d="M80 107 L92 127"
                      stroke="#1c2c4a"
                      strokeWidth="12.5"
                      strokeLinecap="round"
                    />
                    {/* Sneaker with ivory sole & champagne heel */}
                    <path
                      d="M86 129 C87 122, 100 123, 104.5 129.5 L104.5 135 L85.5 135 Z"
                      fill="#232c42"
                      stroke="#f5d791"
                      strokeOpacity="0.55"
                      strokeWidth="0.9"
                    />
                    <path
                      d="M85.5 135 L105 135"
                      stroke="#fff7e2"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                    />
                  </g>
                </g>

                {/* Joyfully Bouncing Upper Body + Head + Bomber Jacket + Lush Bouquet */}
                <g className="rb-body-bounce">
                  {/* Flowing silk crimson-and-gold scarf trailing behind neck */}
                  <path
                    className="rb-scarf"
                    d="M55 51 C42 54, 29 46, 15 51 C22 60, 36 59, 54 57 Z"
                    fill="url(#rb3dScarf)"
                  />

                  {/* Stylish dark quilted bomber jacket torso */}
                  <path
                    d="M46 54 C47 47, 70 46, 73 54 L76 88 C76 92.5, 48 93.5, 47 89 Z"
                    fill="url(#rb3dBomber)"
                    stroke="url(#rb3dBomberRim)"
                    strokeWidth="1.25"
                  />
                  {/* Quilted subtle chest panel lines */}
                  <path
                    d="M50 66 Q62 68 73 65"
                    stroke="#ffffff"
                    strokeOpacity="0.08"
                    strokeWidth="1.1"
                  />
                  <path
                    d="M50 76 Q62 78 74 75"
                    stroke="#ffffff"
                    strokeOpacity="0.08"
                    strokeWidth="1.1"
                  />
                  {/* Metallic champagne-gold zipper strip */}
                  <path
                    d="M66 51 L69 89"
                    stroke="#FFE599"
                    strokeOpacity="0.72"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                  {/* Ribbed bomber waist hem */}
                  <path
                    d="M47 86.5 C56 89.5, 68 89, 76 85.5 L76 91 C67 94, 56 94.5, 47 91 Z"
                    fill="#0b0d14"
                  />

                  {/* Sculpted neck */}
                  <rect x="57" y="42" width="10" height="10" rx="4" fill="url(#rb3dSkin)" />
                  {/* Bomber knit collar */}
                  <path
                    d="M49 51 C52 46, 70 46, 72 52"
                    stroke="#0d1018"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                  />
                  {/* Silk scarf collar knot */}
                  <path
                    d="M51 50 C54 47, 68 47, 71 51 C66 55, 55 55, 51 50 Z"
                    fill="#e0224e"
                  />

                  {/* Sculpted 3D-shaded Head */}
                  <circle cx="62" cy="33" r="16.5" fill="url(#rb3dSkin)" />
                  {/* Soft warm ear */}
                  <circle cx="47.5" cy="35" r="4" fill="#df9f74" />
                  {/* Soft rim light from bouquet onto cheek & nose bridge */}
                  <ellipse cx="71.5" cy="35" rx="5.5" ry="7" fill="#ffe599" opacity="0.24" />
                  {/* Rosy smiling cheek */}
                  <ellipse cx="70" cy="38" rx="4" ry="2.2" fill="#ff7396" opacity="0.48" />
                  {/* Cheerful smiling eye & expressive eyebrow */}
                  <path
                    d="M68 30.5 C69.5 28.4, 72.8 28.4, 74.2 30.5"
                    stroke="#24171f"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                  />
                  <path
                    d="M67.2 26.2 Q71 24.4 74.5 26"
                    stroke="#331e22"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                  {/* Joyful warm smile */}
                  <path
                    d="M68 40 C70.5 42.6, 74 42.2, 75.8 39.4"
                    stroke="#852639"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                  />

                  {/* Richly Textured Layered Hair with Front Quiff & Specular Sheen */}
                  <path
                    d="M44.5 34 C43 20, 54 11.5, 67.5 13.5 C74 14.5, 79 18.8, 78 24 C73.5 20.5, 64 20.5, 57.5 25.5 C53 29, 51.5 33, 50.5 37.5 Z"
                    fill="url(#rb3dHair)"
                  />
                  <path
                    d="M48 21 C42 16.5, 40 20.5, 43.5 25"
                    fill="url(#rb3dHair)"
                  />
                  <path
                    d="M55 17 C62 14, 70 14.5, 75 19"
                    stroke="#8c6258"
                    strokeOpacity="0.5"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />

                  {/* Front Bomber Sleeve Outstretched Holding the Lush Rose Bouquet */}
                  <path
                    d="M64 59 L90 62 L106 55"
                    stroke="url(#rb3dSleeve)"
                    strokeWidth="12.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {/* Gold rim light along top edge of sleeve */}
                  <path
                    d="M67 54 L90 57 L104 51"
                    stroke="#ffe599"
                    strokeOpacity="0.38"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                  {/* Knit cuff + warm hand cradling bouquet */}
                  <circle cx="105" cy="55" r="5" fill="#101420" />
                  <circle cx="108.5" cy="54" r="5.2" fill="url(#rb3dSkin)" />

                  {/* Volumetric Drop-Shadow Golden Aura behind the Roses */}
                  <circle
                    className="rb-bouquet-glow"
                    cx="121"
                    cy="34"
                    r="34"
                    fill="url(#rb3dAura)"
                  />

                  {/* Pleated Satin Champagne-Gold Bouquet Wrap */}
                  <path
                    d="M100 59 L111 33 L137 42 L108 66 Z"
                    fill="url(#rb3dWrap)"
                    stroke="#fff8e3"
                    strokeWidth="1"
                  />
                  <path
                    d="M106 58 L119 36 M110 61 L128 39"
                    stroke="#b38834"
                    strokeOpacity="0.45"
                    strokeWidth="1"
                  />
                  {/* Sculpted crimson silk bow */}
                  <path
                    d="M103 55 C97 51, 95 57, 102 59 C96 63, 101 66, 106 61"
                    fill="#df1f4b"
                  />
                  <circle cx="104.5" cy="58.5" r="2.6" fill="#ff7396" />

                  {/* Deep Emerald Foliage Leaves */}
                  <path d="M111 33 C103 26, 104 18, 113 22 Z" fill="#177a4f" />
                  <path d="M128 36 C137 30, 143 37, 134 42 Z" fill="#126340" />
                  <path d="M122 26 C127 17, 135 19, 130 29 Z" fill="#1f9662" />

                  {/* Lush Crimson-Red & Cream-Gold Sculpted Roses */}
                  <g>
                    <circle cx="114" cy="28" r="8.2" fill="url(#rb3dCrimsonRose)" />
                    <path
                      d="M111 27 C113 24, 117 25, 116 29 C114.5 31, 111.5 30, 112.5 27.5"
                      stroke="#ffd1dc"
                      strokeOpacity="0.72"
                      strokeWidth="1.2"
                      strokeLinecap="round"
                    />
                  </g>
                  <g>
                    <circle cx="126" cy="29.5" r="8.4" fill="url(#rb3dCreamRose)" />
                    <path
                      d="M123 28.5 C125 25.5, 129 26.5, 128 30.5 C126.5 32.5, 123.5 31.5, 124.5 29"
                      stroke="#fffdf5"
                      strokeOpacity="0.88"
                      strokeWidth="1.3"
                      strokeLinecap="round"
                    />
                  </g>
                  <g>
                    <circle cx="120.5" cy="19.5" r="7.8" fill="url(#rb3dCrimsonRose)" />
                    <path
                      d="M117.5 18.5 C119.5 15.8, 123 16.5, 122.2 20.5"
                      stroke="#ffe0e8"
                      strokeOpacity="0.75"
                      strokeWidth="1.2"
                      strokeLinecap="round"
                    />
                  </g>
                  <g>
                    <circle cx="133" cy="36.5" r="6.2" fill="url(#rb3dCrimsonRose)" />
                    <circle cx="119.5" cy="34.8" r="6.6" fill="url(#rb3dCreamRose)" />
                  </g>

                  {/* Specular twinkling stars directly off the bouquet */}
                  <path
                    d="M124 7 L125.2 10 L128.2 11.2 L125.2 12.4 L124 15.4 L122.8 12.4 L119.8 11.2 L122.8 10 Z"
                    fill="#fff9e8"
                  />
                  <path
                    d="M142 22 L142.8 24.1 L145 24.9 L142.8 25.7 L142 27.8 L141.2 25.7 L139 24.9 L141.2 24.1 Z"
                    fill="#FFE599"
                  />
                </g>
              </svg>
            </div>

            {/* Glowing Champagne-Gold Progress Track */}
            <div className="relative h-[4px] w-full overflow-hidden rounded-full bg-[#FFE599]/14 shadow-[inset_0_0_8px_rgba(0,0,0,0.75)]">
              <div
                ref={fillRef}
                className="h-full w-full origin-left scale-x-0 rounded-full bg-[linear-gradient(90deg,#c99f4a_0%,#FFE599_58%,#fff8e3_100%)] shadow-[0_0_18px_rgba(255,229,153,0.92)]"
              />
            </div>
          </div>
        </div>

        {/* Crisp Synced Champagne-Gold Counter (0% -> 100%) */}
        <span
          ref={pctRef}
          data-testid="global-runner-pct"
          className="font-mono-code mt-5 bg-[linear-gradient(135deg,#fff9e8_0%,#f5d791_52%,#c99f4a_100%)] bg-clip-text text-3xl font-bold tracking-[-0.03em] text-transparent sm:text-4xl"
        >
          0%
        </span>

        <p
          data-testid="global-runner-label"
          className="mt-2 font-mono-code text-[10.5px] font-medium tracking-[0.22em] text-[#e8dfcb]/82 uppercase sm:text-[11px]"
        >
          {label}
        </p>
      </div>
    </div>
  );
}
