/**
 * Dynamic Hardware-Aware & Live-FPS Adaptive Performance Scaling controller.
 *
 * - High-end devices (>4 cores & >4GB RAM, fast network, healthy battery): crisp DPR (1.5; 1.35 in scroll motion) with 100% particle density.
 * - Budget/low-RAM devices (<=4 cores or <=4GB RAM), slow connections (2g/3g/saveData),
 *   low battery (<=20% unplugged), or sustained live FPS drops (<48 FPS):
 *   scales WebGL/2D pixelRatio to 1.15 (1.0 in scroll motion) and reduces particles by 45% (0.55).
 */

export type PerformanceTier = 'high' | 'budget';

export interface NetworkConnectionSpec {
  effectiveType?: string;
  saveData?: boolean;
}

export interface HardwareSpec {
  hardwareConcurrency?: number;
  deviceMemory?: number;
  slowNetwork?: boolean;
  lowBattery?: boolean;
}

export type AdaptiveListener = (inMotion: boolean, dpr: number, tier: PerformanceTier) => void;

const MOTION_IDLE_DELAY_MS = 180;
const LOW_FPS_THRESHOLD = 48;
const RECOVERY_FPS_THRESHOLD = 57;
const MIN_SAMPLES_DOWNGRADE = 24;
const MIN_SAMPLES_RECOVERY = 45;
const DOWNGRADE_COOLDOWN_MS = 12000;
const LOW_BATTERY_THRESHOLD = 0.2;

export function isSlowNetwork(connection?: NetworkConnectionSpec | null): boolean {
  if (!connection) return false;
  if (connection.saveData === true) return true;
  const eff = typeof connection.effectiveType === 'string'
    ? connection.effectiveType.trim().toLowerCase()
    : '';
  return eff === 'slow-2g' || eff === '2g' || eff === '3g';
}

export function isSlowConnection(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { connection?: NetworkConnectionSpec };
  return isSlowNetwork(nav.connection);
}

export function computeHardwareTier(spec: HardwareSpec): PerformanceTier {
  if (spec.slowNetwork === true || spec.lowBattery === true) {
    return 'budget';
  }
  const cores =
    typeof spec.hardwareConcurrency === 'number' &&
    Number.isFinite(spec.hardwareConcurrency) &&
    spec.hardwareConcurrency > 0
      ? spec.hardwareConcurrency
      : 8;
  const mem =
    typeof spec.deviceMemory === 'number' &&
    Number.isFinite(spec.deviceMemory) &&
    spec.deviceMemory > 0
      ? spec.deviceMemory
      : 8;

  return cores <= 4 || mem <= 4 ? 'budget' : 'high';
}

export function computeTargetDpr(
  deviceDpr: number,
  tier: PerformanceTier,
  inMotion = false,
): number {
  const safeDpr = Math.max(1, Number.isFinite(deviceDpr) ? deviceDpr : 1);
  if (tier === 'budget') {
    return Math.min(safeDpr, inMotion ? 1.0 : 1.15);
  }
  return Math.min(safeDpr, inMotion ? 1.35 : 1.5);
}

export function computeParticleFactor(tier: PerformanceTier): number {
  return tier === 'budget' ? 0.55 : 1.0;
}

export function detectLowTierDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    computeHardwareTier({
      hardwareConcurrency: navigator.hardwareConcurrency,
      deviceMemory: (navigator as { deviceMemory?: number }).deviceMemory,
      slowNetwork: isSlowConnection(),
    }) === 'budget'
  );
}

export class FpsAdaptiveMonitor {
  private samples: number[] = [];
  private downgraded = false;
  private downgradedAtMs = 0;

  public recordDelta(dtSec: number, nowMs: number): boolean {
    if (!Number.isFinite(dtSec) || dtSec <= 0.001 || dtSec > 0.25) {
      return false;
    }
    this.samples.push(dtSec);
    if (this.samples.length > MIN_SAMPLES_RECOVERY) {
      this.samples.shift();
    }

    if (!this.downgraded && this.samples.length >= MIN_SAMPLES_DOWNGRADE) {
      const len = MIN_SAMPLES_DOWNGRADE;
      let sum = 0;
      for (let i = this.samples.length - len; i < this.samples.length; i += 1) {
        sum += this.samples[i];
      }
      const avgFps = len / sum;
      if (avgFps < LOW_FPS_THRESHOLD) {
        this.downgraded = true;
        this.downgradedAtMs = nowMs;
        this.samples = [];
        return true;
      }
    } else if (
      this.downgraded &&
      nowMs - this.downgradedAtMs >= DOWNGRADE_COOLDOWN_MS &&
      this.samples.length >= MIN_SAMPLES_RECOVERY
    ) {
      let sum = 0;
      for (let i = 0; i < this.samples.length; i += 1) {
        sum += this.samples[i];
      }
      const avgFps = this.samples.length / sum;
      if (avgFps >= RECOVERY_FPS_THRESHOLD) {
        this.downgraded = false;
        this.samples = [];
        return true;
      }
    }
    return false;
  }

  public isDowngraded(): boolean {
    return this.downgraded;
  }

  public reset() {
    this.samples = [];
    this.downgraded = false;
    this.downgradedAtMs = 0;
  }
}

class AdaptiveDpiController {
  private inMotion = false;
  private lowBattery = false;
  private idleTimer: number | null = null;
  private listeners = new Set<AdaptiveListener>();
  private attached = false;
  private fpsMonitor = new FpsAdaptiveMonitor();

  private ensureListeners() {
    if (this.attached || typeof window === 'undefined') return;
    this.attached = true;

    const onActivity = () => {
      this.markMotion();
    };

    window.addEventListener('scroll', onActivity, { passive: true });
    window.addEventListener('wheel', onActivity, { passive: true });
    window.addEventListener('touchmove', onActivity, { passive: true });

    const nav = navigator as Navigator & {
      getBattery?: () => Promise<{
        level: number;
        charging: boolean;
        addEventListener?: (type: string, listener: () => void) => void;
      }>;
    };
    if (typeof nav.getBattery === 'function') {
      void nav
        .getBattery()
        .then((battery) => {
          const syncBattery = () => {
            const nextLow = !battery.charging && battery.level <= LOW_BATTERY_THRESHOLD;
            if (nextLow !== this.lowBattery) {
              this.lowBattery = nextLow;
              this.notify();
            }
          };
          syncBattery();
          battery.addEventListener?.('levelchange', syncBattery);
          battery.addEventListener?.('chargingchange', syncBattery);
        })
        .catch(() => {
          // Ignore unsupported/restricted Battery API implementations
        });
    }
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

  public getHardwareTier(): PerformanceTier {
    if (typeof navigator === 'undefined') return 'high';
    return computeHardwareTier({
      hardwareConcurrency: navigator.hardwareConcurrency,
      deviceMemory: (navigator as { deviceMemory?: number }).deviceMemory,
      slowNetwork: isSlowConnection(),
      lowBattery: this.lowBattery,
    });
  }

  public getTier(): PerformanceTier {
    if (this.getHardwareTier() === 'budget' || this.fpsMonitor.isDowngraded()) {
      return 'budget';
    }
    return 'high';
  }

  public isLowTier(): boolean {
    return this.getTier() === 'budget';
  }

  public isMobileViewport(): boolean {
    return typeof window !== 'undefined' && window.innerWidth < 768;
  }

  public getParticleFactor(): number {
    return computeParticleFactor(this.getTier());
  }

  public getTargetDpr(isSoftwareGl = false): number {
    if (isSoftwareGl) return 1;
    const base = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const target = computeTargetDpr(base, this.getTier(), this.inMotion);
    return this.isMobileViewport() ? Math.min(target, 1.25) : target;
  }

  public reportFrame(dtSec: number, nowMs = performance.now()) {
    const hardware = this.getHardwareTier();
    if (hardware === 'budget') return;
    if (this.fpsMonitor.recordDelta(dtSec, nowMs)) {
      this.notify();
    }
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
    const tier = this.getTier();
    const dpr = this.getTargetDpr(false);
    for (const listener of this.listeners) {
      listener(this.inMotion, dpr, tier);
    }
  }
}

export const adaptiveDpi = new AdaptiveDpiController();
