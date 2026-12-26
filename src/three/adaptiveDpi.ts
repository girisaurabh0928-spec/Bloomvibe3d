/**
 * Adaptive Device-Tier GPU Scaling controller.
 *
 * Automatically detects low-memory/mobile devices (hardwareConcurrency <= 4 or mobile UA)
 * and dynamically steps pixelRatio to 1.25 during active motion (scroll, wheel, touch, or drag),
 * stepping back up to 2.0 when idle for ultra-crisp stills at locked 60fps.
 */

type AdaptiveListener = (inMotion: boolean, dpr: number) => void;

const MOTION_IDLE_DELAY_MS = 180;

export function detectLowTierDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const cores = navigator.hardwareConcurrency || 8;
  const ua = navigator.userAgent || '';
  const isMobileUa = /Android|iPhone|iPad|iPod|Mobile|webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const deviceMem = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
  return cores <= 4 || isMobileUa || deviceMem <= 4;
}

class AdaptiveDpiController {
  private inMotion = false;
  private idleTimer: number | null = null;
  private listeners = new Set<AdaptiveListener>();
  private attached = false;

  private ensureListeners() {
    if (this.attached || typeof window === 'undefined') return;
    this.attached = true;

    const onActivity = () => {
      this.markMotion();
    };

    window.addEventListener('scroll', onActivity, { passive: true });
    window.addEventListener('wheel', onActivity, { passive: true });
    window.addEventListener('touchmove', onActivity, { passive: true });
  }

  public markMotion() {
    const wasInMotion = this.inMotion;
    this.inMotion = true;

    if (this.idleTimer !== null) {
      globalThis.clearTimeout(this.idleTimer);
    }

    if (!wasInMotion) {
      this.notify();
    }

    this.idleTimer = globalThis.setTimeout(() => {
      this.idleTimer = null;
      if (this.inMotion) {
        this.inMotion = false;
        this.notify();
      }
    }, MOTION_IDLE_DELAY_MS) as unknown as number;
  }

  public isLowTier(): boolean {
    return detectLowTierDevice();
  }

  public getParticleFactor(): number {
    return this.isLowTier() ? 0.5 : 1;
  }

  public getTargetDpr(_isSoftwareGl = false): number {
    const base = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    if (this.inMotion) {
      // Dynamic 1.25 DPR during active scroll/drag motion on capable/low-tier displays
      return Math.min(base, 1.25);
    }
    return Math.min(base, 2);
  }

  public isScrolling(): boolean {
    return this.inMotion;
  }

  public subscribe(listener: AdaptiveListener): () => void {
    this.ensureListeners();
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    const dpr = this.getTargetDpr(false);
    for (const listener of this.listeners) {
      listener(this.inMotion, dpr);
    }
  }
}

export const adaptiveDpi = new AdaptiveDpiController();
