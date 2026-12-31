import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw, Sparkles, Compass } from 'lucide-react';
import type { BloomTemplate } from '../types';
import type { BouquetSceneController } from '../three/bouquetScene';
import type { VesselStyle } from '../three/botanicalGeometry';
import { getMagicalOriginConfig, getTemplateOriginIndex } from '../three/magicalOrigins';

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
  const [sceneReady, setSceneReady] = useState(false);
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
    setSceneReady(false);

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
                setSceneReady(true);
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

  const originIndex = getTemplateOriginIndex(template.id);
  const originConfig = getMagicalOriginConfig(originIndex);
  const isDarkOrigin = originConfig.theme === 'dark';

  const dedicationText = toName?.trim()
    ? `I Love You So Much, ${toName.trim()} ❤️`
    : template.headline;

  return (
    <div
      ref={rootRef}
      data-testid="bouquet-3d-viewport"
      data-origin-index={originIndex}
      data-origin-slug={originConfig.slug}
      data-bloom-phase={phase}
      data-paused={String(paused || !inView)}
      style={{ backgroundImage: originConfig.backdropCss, ...glowStyle }}
      className={`contain-layout-paint relative w-full overflow-hidden rounded-[22px] border border-[rgba(28,25,23,0.08)] ${className}`}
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

      {/* Lightweight instant visual placeholder while WebGL mounts asynchronously */}
      {!webglFailed && !sceneReady && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center transition-opacity duration-200"
        >
          <div className="flex flex-col items-center gap-2.5">
            <span
              className="h-14 w-14 rounded-full opacity-55"
              style={{
                background:
                  'radial-gradient(circle, rgba(244,114,182,0.55) 0%, rgba(212,175,55,0.22) 48%, transparent 74%)',
              }}
            />
            <span className="font-editorial-italic text-sm tracking-[-0.01em] text-[#F5EFE6]/65">
              {template.name}
            </span>
          </div>
        </div>
      )}

      {/* Whisper-quiet one-tap Replay button at top-right */}
      {!webglFailed && (
        <button
          type="button"
          data-testid="bouquet-replay-origin-btn"
          onClick={handleReplay}
          title={`Replay ${originConfig.name}`}
          aria-label={`Replay ${originConfig.name} animation`}
          className={`absolute right-3.5 top-3.5 z-20 inline-flex min-h-[30px] items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium tracking-[0.01em] transition-all duration-200 active:scale-95 ${
            isDarkOrigin
              ? 'border-white/15 bg-[#070709]/80 text-[#F5EFE6] hover:border-white/30 hover:bg-[#070709]/95'
              : 'border-[rgba(28,25,23,0.12)] bg-white/90 text-[#1C1917] hover:bg-white'
          }`}
        >
          <RotateCcw className="h-3 w-3" />
          <span>Replay</span>
        </button>
      )}

      {/* Editorial recipient badge */}
      {craftedForName && (
        <div className="pointer-events-none absolute inset-x-4 top-3.5 z-20 flex justify-start sm:justify-center">
          <p
            data-testid="crafted-for-badge"
            className={`font-editorial-italic max-w-[72%] truncate rounded-full border px-4 py-1 text-[15px] leading-snug tracking-[-0.02em] sm:text-base ${
              isDarkOrigin
                ? 'border-white/15 bg-[#070709]/78 text-[#FAF7F2]'
                : 'border-[rgba(28,25,23,0.1)] bg-white/90 text-[#1C1917]'
            }`}
          >
            Curated for {craftedForName}
          </p>
        </div>
      )}

      {/* Dedication caption placed cleanly at bottom without obstructing center blooms */}
      {showDedication && !showControls && (
        <div
          className={`pointer-events-none absolute inset-x-0 bottom-0 px-4 pb-4 pt-12 text-center ${
            isDarkOrigin
              ? 'bg-gradient-to-t from-black/75 via-black/40 to-transparent'
              : 'bg-gradient-to-t from-[#F6EFE8]/95 via-[#F6EFE8]/68 to-transparent'
          }`}
        >
          <p
            className={`font-editorial-italic text-xl font-normal sm:text-2xl ${
              isDarkOrigin ? 'text-[#FFF9F0]' : 'text-[#1C1917]'
            }`}
          >
            {dedicationText}
          </p>
          {message && (
            <p
              className={`mx-auto mt-1 max-w-md text-xs leading-relaxed sm:text-sm ${
                isDarkOrigin ? 'text-white/80' : 'text-[#57534E]'
              }`}
            >
              {message}
            </p>
          )}
          {fromName && (
            <p
              className={`mt-1 text-xs font-medium ${
                isDarkOrigin ? 'text-[#F6D58E]' : 'text-[#BE123C]'
              }`}
            >
              With love, {fromName}
            </p>
          )}
        </div>
      )}

      {/* Collapsible Bottom Control Dock — solid translucent matte styling over obsidian showcase (zero backdrop-blur over WebGL) */}
      {showControls && !webglFailed && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3.5 z-20 flex flex-col items-center px-3">
          {showDedication && (
            <div
              className={`mb-2 rounded-full px-3.5 py-0.5 text-center ${
                isDarkOrigin ? 'bg-[#070709]/80 text-[#FAF7F2]' : 'bg-white/90 text-[#1C1917]'
              }`}
            >
              <p className="font-editorial-italic text-lg font-normal tracking-[-0.02em] sm:text-xl">
                {dedicationText}
              </p>
              {fromName && (
                <p
                  className={`text-[11px] font-medium ${
                    isDarkOrigin ? 'text-[#E8CFA0]' : 'text-[#BE123C]'
                  }`}
                >
                  With love, {fromName}
                </p>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setDockOpen((o) => !o)}
            aria-expanded={dockOpen}
            className={`pointer-events-auto mb-1.5 flex items-center gap-1 rounded-full border px-3.5 py-1 text-[11px] font-medium tracking-[0.01em] transition-all duration-200 ${
              isDarkOrigin
                ? 'border-white/15 bg-[#070709]/82 text-[#FAF7F2]/90 hover:border-white/30 hover:bg-[#070709]/95'
                : 'border-[rgba(28,25,23,0.12)] bg-white/92 text-[#1C1917] hover:bg-white'
            }`}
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
            <div
              className={`pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-full border px-3 py-2 ${
                isDarkOrigin
                  ? 'border-white/15 bg-[#070709]/92 text-[#FAF7F2]'
                  : 'border-[rgba(28,25,23,0.1)] bg-white/95 text-[#1C1917]'
              }`}
            >
              <button
                type="button"
                onClick={handleReplay}
                className={`flex min-h-[32px] items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium transition-all duration-200 whitespace-nowrap ${
                  isDarkOrigin
                    ? 'bg-[#FAF7F2] text-[#1C1917] hover:bg-white'
                    : 'bg-[#1C1917] text-[#FAF7F2] hover:bg-[#292524]'
                }`}
              >
                <RotateCcw className="h-3 w-3" />
                <span>Replay</span>
              </button>

              <div
                className={`flex items-center rounded-full border p-0.5 ${
                  isDarkOrigin
                    ? 'border-white/15 bg-white/10'
                    : 'border-[rgba(28,25,23,0.08)] bg-[#F5F5F4]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleVesselChange('silk')}
                  className={`min-h-[28px] rounded-full px-2.5 py-1 text-[11px] font-medium transition-all duration-200 whitespace-nowrap ${
                    vessel === 'silk'
                      ? isDarkOrigin
                        ? 'bg-[#FAF7F2] text-[#1C1917]'
                        : 'bg-[#FFFFFF] text-[#1C1917]'
                      : isDarkOrigin
                        ? 'text-white/75 hover:text-white'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  Silk Ribbon
                </button>
                <button
                  type="button"
                  onClick={() => handleVesselChange('crystal')}
                  className={`min-h-[28px] rounded-full px-2.5 py-1 text-[11px] font-medium transition-all duration-200 whitespace-nowrap ${
                    vessel === 'crystal'
                      ? isDarkOrigin
                        ? 'bg-[#FAF7F2] text-[#1C1917]'
                        : 'bg-[#FFFFFF] text-[#1C1917]'
                      : isDarkOrigin
                        ? 'text-white/75 hover:text-white'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  Crystal Vase
                </button>
              </div>

              <button
                type="button"
                onClick={handleButterfliesToggle}
                className={`flex min-h-[32px] items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-medium transition-all duration-200 whitespace-nowrap ${
                  butterflies
                    ? isDarkOrigin
                      ? 'border-white/30 bg-white/15 text-[#FAF7F2]'
                      : 'border-[#1C1917]/25 bg-[#F5F5F4] text-[#1C1917]'
                    : isDarkOrigin
                      ? 'border-white/12 bg-transparent text-white/70 hover:text-white'
                      : 'border-[rgba(28,25,23,0.1)] bg-white text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                <Sparkles className="h-3 w-3" />
                <span>Butterflies</span>
              </button>

              <button
                type="button"
                onClick={handleResetCam}
                className={`flex min-h-[32px] items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-medium transition-all duration-200 whitespace-nowrap ${
                  isDarkOrigin
                    ? 'border-white/12 bg-transparent text-white/75 hover:text-white'
                    : 'border-[rgba(28,25,23,0.1)] bg-white text-[#57534E] hover:text-[#1C1917]'
                }`}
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
