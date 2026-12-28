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
  craftedForName?: string;
  glowStyle?: React.CSSProperties;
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
  craftedForName,
  glowStyle,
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
  const isPausedNow = paused || !inView;
  const isPausedRef = useRef(isPausedNow);
  isPausedRef.current = isPausedNow;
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
              paused: isPausedRef.current,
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
            ctrl.setPaused(isPausedRef.current);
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
      style={glowStyle}
      className={`contain-layout-paint card-3d-aura relative w-full overflow-hidden rounded-[20px] border border-[#E7E5E4] ${className}`}
    >
      {/* Dedicated isolated WebGL canvas container (zero sibling backdrop-filter over canvas) */}
      {webglFailed ? (
        <div
          className={`flex flex-col items-center justify-center px-6 text-center ${
            viewportClassName ?? (compact ? 'h-[310px] w-full' : 'h-[400px] w-full sm:h-[460px]')
          }`}
        >
          <p className="font-editorial-italic text-2xl font-normal text-[#1C1917]">{template.name}</p>
          <p className="mt-1 text-xs text-[#57534E]">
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

      {/* Frosted white/stone top-left minimal spec label */}
      <div className="pointer-events-none absolute left-3 top-3 z-20 rounded-full border border-[#E7E5E4]/90 bg-white/85 px-2.5 py-1 text-[10px] font-medium text-[#57534E] backdrop-blur-md">
        <span className="font-mono-code text-[#1C1917]">#{formatTemplateNumber(template.id)}</span>
        <span className="mx-1.5 opacity-40">·</span>
        <span>drag 360°</span>
      </div>

      {/* Subtle frosted recipient badge over the warm studio scene */}
      {craftedForName && (
        <div className="pointer-events-none absolute inset-x-3 top-11 z-20 flex justify-center sm:top-3">
          <p
            data-testid="crafted-for-badge"
            className="max-w-full truncate rounded-full border border-[#E7E5E4]/90 bg-white/85 px-3.5 py-1 text-xs font-medium tracking-[0.01em] text-[#1C1917] lowercase backdrop-blur-md sm:px-4 sm:py-1.5 sm:text-sm"
          >
            crafted for {craftedForName}
          </p>
        </div>
      )}

      {/* Dedication caption placed cleanly at bottom without obstructing center blooms */}
      {showDedication && !showControls && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#F6EFE8]/95 via-[#F6EFE8]/68 to-transparent px-4 pb-4 pt-12 text-center">
          <p className="font-editorial-italic text-xl font-normal text-[#1C1917] sm:text-2xl">
            {dedicationText}
          </p>
          {message && (
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#57534E] sm:text-sm">
              {message}
            </p>
          )}
          {fromName && (
            <p className="mt-1 text-xs font-medium text-[#BE123C]">
              With love, {fromName}
            </p>
          )}
        </div>
      )}

      {/* Collapsible Bottom Control Dock — frosted white/stone styling over warm ivory studio */}
      {showControls && !webglFailed && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex flex-col items-center px-3">
          {showDedication && (
            <div className="mb-2 rounded-full bg-white/65 px-3 py-0.5 text-center backdrop-blur-sm">
              <p className="font-editorial-italic text-lg font-normal text-[#1C1917] sm:text-xl">
                {dedicationText}
              </p>
              {fromName && (
                <p className="text-[11px] font-medium text-[#BE123C]">
                  With love, {fromName}
                </p>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setDockOpen((o) => !o)}
            aria-expanded={dockOpen}
            className="pointer-events-auto mb-1 flex items-center gap-1 rounded-full border border-[#E7E5E4]/90 bg-white/85 px-3 py-1 text-[11px] font-medium text-[#1C1917] backdrop-blur-md transition hover:bg-white"
          >
            {dockOpen ? (
              <>
                <ChevronDown className="h-3 w-3" />
                <span>Hide controls</span>
              </>
            ) : (
              <>
                <ChevronUp className="h-3 w-3" />
                <span>Controls</span>
              </>
            )}
          </button>

          {dockOpen && (
            <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-[#E7E5E4] bg-white/92 px-2.5 py-2 backdrop-blur-md">
              <button
                type="button"
                onClick={handleReplay}
                className="flex min-h-[32px] items-center gap-1 rounded-full bg-[#1C1917] px-3 py-1 text-[11px] font-medium text-[#FFFFFF] transition hover:bg-[#292524] whitespace-nowrap"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Replay</span>
              </button>

              <div className="flex items-center rounded-full border border-[#E7E5E4] bg-[#F5F5F4] p-0.5">
                <button
                  type="button"
                  onClick={() => handleVesselChange('silk')}
                  className={`min-h-[28px] rounded-full px-2.5 py-1 text-[11px] font-medium transition whitespace-nowrap ${
                    vessel === 'silk'
                      ? 'bg-[#FFFFFF] text-[#1C1917]'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  Silk Ribbon
                </button>
                <button
                  type="button"
                  onClick={() => handleVesselChange('crystal')}
                  className={`min-h-[28px] rounded-full px-2.5 py-1 text-[11px] font-medium transition whitespace-nowrap ${
                    vessel === 'crystal'
                      ? 'bg-[#FFFFFF] text-[#1C1917]'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  Crystal Vase
                </button>
              </div>

              <button
                type="button"
                onClick={handleButterfliesToggle}
                className={`flex min-h-[32px] items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-medium transition whitespace-nowrap ${
                  butterflies
                    ? 'border-[#1C1917]/25 bg-[#F5F5F4] text-[#1C1917]'
                    : 'border-[#E7E5E4] bg-white text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                <Sparkles className="h-3 w-3" />
                <span>Butterflies</span>
              </button>

              <button
                type="button"
                onClick={handleResetCam}
                className="flex min-h-[32px] items-center gap-1 rounded-full border border-[#E7E5E4] bg-white px-3 py-1 text-[11px] font-medium text-[#57534E] transition hover:text-[#1C1917] whitespace-nowrap"
              >
                <Compass className="h-3 w-3" />
                <span>Reset</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
