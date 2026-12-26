/**
 * Adaptive 8K Super-Sampling controller.
 *
 * Uses ultra-sharp high-DPI (up to 3.5x) while viewing or interacting with a bouquet,
 * and steps down resolution during active wheel/touch scrolling to maintain 60fps.
 */

type AdaptiveListener = (scrolling: boolean, dpr: number) => void;

const SCROLL_IDLE_DELAY_MS = 180;

class AdaptiveDpiController {
  private scrolling = false;
  private idleTimer: number | null = null;
  private listeners = new Set<AdaptiveListener>();
  private attached = false;

  private ensureListeners() {
    if (this.attached || typeof window === 'undefined') return;
    this.attached = true;

    const onScrollActivity = () => {
      const wasScrolling = this.scrolling;
      this.scrolling = true;

      if (this.idleTimer !== null) {
        window.clearTimeout(this.idleTimer);
      }

      if (!wasScrolling) {
        this.notify();
      }

      this.idleTimer = window.setTimeout(() => {
        this.idleTimer = null;
        if (this.scrolling) {
          this.scrolling = false;
          this.notify();
        }
      }, SCROLL_IDLE_DELAY_MS);
    };

    window.addEventListener('scroll', onScrollActivity, { passive: true });
    window.addEventListener('wheel', onScrollActivity, { passive: true });
    window.addEventListener('touchmove', onScrollActivity, { passive: true });
  }

  public getTargetDpr(isSoftwareGl = false): number {
    const base = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    if (this.scrolling) {
      return Math.min(base, 1.25);
    }
    if (isSoftwareGl) {
      return Math.min(base * 1.5, 2.25);
    }
    return Math.min(base * 1.5, 3.5);
  }

  public isScrolling(): boolean {
    return this.scrolling;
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
      listener(this.scrolling, dpr);
    }
  }
}

export const adaptiveDpi = new AdaptiveDpiController();
