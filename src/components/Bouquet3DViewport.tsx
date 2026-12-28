import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw, Sparkles, Compass } from 'lucide-react';
import type { BloomTemplate } from '../types';
import { formatTemplateNumber } from '../data/templates';
import type { BouquetSceneController } from '../three/bouquetScene';
import type { VesselStyle } from '../three/botanicalGeometry';

interface Bouquet3DViewportProps {
  template: BloomTemplate;
  toName?: string;
  message?: string;
  fromName?: string;
  compact?: boolean;
  showControls?: boolean;
  showDedication?: boolean;
  initialElapsed?: number;
  paused?: boolean;
  replaySignal?: number;
  className?: string;
  viewportClassName?: string;
  onPhaseChange?: (phase: 'stems' | 'petals' | 'sway') => void;
  onFirstFrameReady?: () => void;
}

export function Bouquet3DViewport({
  template,
  toName,
  message,
  fromName,
  compact = false,
  showControls = true,
  showDedication = true,
  initialElapsed = 0,
  paused = false,
  replaySignal = 0,
  className = '',
  viewportClassName,
  onPhaseChange,
  onFirstFrameReady,
}: Bouquet3DViewportProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<BouquetSceneController | null>(null);
  const onPhaseRef = useRef(onPhaseChange);
  onPhaseRef.current = onPhaseChange;
  const onReadyRef = useRef(onFirstFrameReady);
  onReadyRef.current = onFirstFrameReady;

  const [webglFailed, setWebglFailed] = useState(false);
  const [inView, setInView] = useState(true);
  const [phase, setPhase] = useState<'stems' | 'petals' | 'sway'>(
    initialElapsed < 2 ? 'stems' : initialElapsed < 4.5 ? 'petals' : 'sway',
  );
  const [vessel, setVessel] = useState<VesselStyle>(
    Number(template.id) % 2 === 0 ? 'crystal' : 'silk',
  );
  const [butterflies, setButterflies] = useState(true);
  const [dockOpen, setDockOpen] = useState(false);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInView(entry.isIntersecting);
      },
      { rootMargin: '120px 0px 120px 0px', threshold: 0.01 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    setWebglFailed(false);

    let cancelled = false;
    let rafId = 0;

    rafId = window.requestAnimationFrame(() => {
      if (cancelled) return;
      void import('../three/bouquetScene')
        .then(({ createBouquetScene }) => {
          if (cancelled) return;
          try {
            const ctrl = createBouquetScene({
              container: mount,
              template,
              vessel: Number(template.id) % 2 === 0 ? 'crystal' : 'silk',
              showButterflies: true,
              compact,
              initialElapsed,
              paused,
              onPhaseChange: (p) => {
                setPhase(p);
                onPhaseRef.current?.(p);
              },
              onFirstFrameReady: () => {
                onReadyRef.current?.();
              },
              onContextLost: () => {
                setWebglFailed(true);
                onReadyRef.current?.();
              },
            });
            if (cancelled) {
              ctrl.dispose();
              return;
            }
            controllerRef.current = ctrl;
            setVessel(Number(template.id) % 2 === 0 ? 'crystal' : 'silk');
            setButterflies(true);
          } catch {
            setWebglFailed(true);
            onReadyRef.current?.();
          }
        })
        .catch(() => {
          if (!cancelled) {
            setWebglFailed(true);
            onReadyRef.current?.();
          }
        });
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      controllerRef.current?.dispose();
      controllerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [template, compact, initialElapsed]);

  useEffect(() => {
    const isPaused = paused || !inView;
    controllerRef.current?.setPaused(isPaused);
    if (!inView && !paused) {
      void import('../three/sharedBouquetRenderer').then(({ sharedBouquetRenderer }) => {
        sharedBouquetRenderer.wakeIfNeeded();
      });
    }
  }, [paused, inView]);

  useEffect(() => {
    if (replaySignal > 0) {
      controllerRef.current?.replay();
    }
  }, [replaySignal]);

  const handleVesselChange = (next: VesselStyle) => {
    setVessel(next);
    controllerRef.current?.setVessel(next);
  };

  const handleButterfliesToggle = () => {
    const next = !butterflies;
    setButterflies(next);
    controllerRef.current?.setShowButterflies(next);
  };

  const handleReplay = () => {
    controllerRef.current?.replay();
  };

  const handleResetCam = () => {
    controllerRef.current?.resetCamera();
  };

  const dedicationText = toName?.trim()
    ? `I Love You So Much, ${toName.trim()} ❤️`
    : template.headline;

  return (
    <div
      ref={rootRef}
      data-testid="bouquet-3d-viewport"
      data-bloom-phase={phase}
      data-paused={String(paused || !inView)}
      className={`contain-layout-paint relative w-full overflow-hidden rounded-2xl border border-white/12 bg-[#110a15] ${className}`}
    >
      {/* Dedicated isolated WebGL canvas container (zero sibling backdrop-filter over canvas) */}
      {webglFailed ? (
        <div
          className={`flex flex-col items-center justify-center bg-[#0d0812] px-6 text-center ${
            viewportClassName ?? (compact ? 'h-[310px] w-full' : 'h-[400px] w-full sm:h-[460px]')
          }`}
        >
          <p className="font-display text-lg font-semibold text-[#ffd8e2]">{template.name}</p>
          <p className="mt-1 text-xs text-[#cbbcc3]">
            3D WebGL preview is unavailable on this browser context.
          </p>
        </div>
      ) : (
        <div
          ref={mountRef}
          className={`w-full cursor-grab active:cursor-grabbing ${
            viewportClassName ?? (compact ? 'h-[320px] sm:h-[360px]' : 'h-[390px] sm:h-[470px]')
          }`}
        />
      )}

      {/* Subtle top-left minimal spec label (solid translucent rgba, no backdrop-filter) */}
      <div className="pointer-events-none absolute left-3 top-3 rounded-lg bg-[#0d0910]/80 px-2.5 py-1 text-[11px] font-medium text-[#f5d6ba]">
        <span className="font-mono-code">#{formatTemplateNumber(template.id)}</span>
        <span className="mx-1.5 opacity-50">·</span>
        <span>Drag 360°</span>
      </div>

      {/* Dedication caption placed cleanly at bottom without obstructing center blooms */}
      {showDedication && !showControls && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0d0910] via-[#0d0910]/72 to-transparent px-4 pb-4 pt-12 text-center">
          <p className="font-display text-lg font-semibold text-[#ffd8e2] sm:text-2xl">
            {dedicationText}
          </p>
          {message && (
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#e8d9e0] sm:text-sm">
              {message}
            </p>
          )}
          {fromName && (
            <p className="mt-1 text-xs font-medium text-[#f5d6ba]">
              With love, {fromName}
            </p>
          )}
        </div>
      )}

      {/* Collapsible Bottom Control Dock (Cinema / Zen Mode) — solid rgba, zero blur over WebGL */}
      {showControls && !webglFailed && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex flex-col items-center px-3">
          {showDedication && (
            <div className="mb-2 text-center drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
              <p className="font-display text-base font-semibold text-[#ffd8e2] sm:text-xl">
                {dedicationText}
              </p>
              {fromName && (
                <p className="text-[11px] font-medium text-[#f5d6ba]">
                  With love, {fromName}
                </p>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setDockOpen((o) => !o)}
            aria-expanded={dockOpen}
            className="pointer-events-auto mb-1 flex items-center gap-1 rounded-t-lg border border-b-0 border-white/12 bg-[#140d18]/92 px-3 py-1 text-[11px] font-medium text-[#e6d7de] transition hover:text-white"
          >
            {dockOpen ? (
              <>
                <ChevronDown className="h-3 w-3" />
                <span>Hide Controls</span>
              </>
            ) : (
              <>
                <ChevronUp className="h-3 w-3" />
                <span>3D Controls</span>
              </>
            )}
          </button>

          {dockOpen && (
            <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-xl border border-white/14 bg-[#140d18]/94 px-2.5 py-2 shadow-2xl">
              <button
                type="button"
                onClick={handleReplay}
                className="flex min-h-[34px] items-center gap-1 rounded-lg bg-[#f45b84] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[#e14b74] whitespace-nowrap"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Replay Bloom</span>
              </button>

              <div className="flex items-center rounded-lg bg-[#211629] p-0.5">
                <button
                  type="button"
                  onClick={() => handleVesselChange('silk')}
                  className={`min-h-[30px] rounded-md px-2.5 py-1 text-[11px] font-medium transition whitespace-nowrap ${
                    vessel === 'silk'
                      ? 'bg-[#f5d6ba] text-[#140d18]'
                      : 'text-[#d8c8d0] hover:text-white'
                  }`}
                >
                  Silk Ribbon
                </button>
                <button
                  type="button"
                  onClick={() => handleVesselChange('crystal')}
                  className={`min-h-[30px] rounded-md px-2.5 py-1 text-[11px] font-medium transition whitespace-nowrap ${
                    vessel === 'crystal'
                      ? 'bg-[#f5d6ba] text-[#140d18]'
                      : 'text-[#d8c8d0] hover:text-white'
                  }`}
                >
                  Crystal Vase
                </button>
              </div>

              <button
                type="button"
                onClick={handleButterfliesToggle}
                className={`flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition whitespace-nowrap ${
                  butterflies
                    ? 'border-[#f5d6ba]/40 bg-[#f5d6ba]/15 text-[#f5d6ba]'
                    : 'border-white/12 bg-white/5 text-[#cbbcc3] hover:text-white'
                }`}
              >
                <Sparkles className="h-3 w-3" />
                <span>Butterflies</span>
              </button>

              <button
                type="button"
                onClick={handleResetCam}
                className="flex min-h-[34px] items-center gap-1 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-[#e6d7de] transition hover:bg-white/10 whitespace-nowrap"
              >
                <Compass className="h-3 w-3" />
                <span>Reset 360°</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
