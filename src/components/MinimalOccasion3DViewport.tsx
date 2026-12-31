import { useEffect, useRef, useState } from 'react';
import { Compass, RotateCcw } from 'lucide-react';
import type {
  MinimalOccasionSceneController,
  MinimalOccasionVariant,
} from '../three/minimalOccasionScenes';

export interface MinimalOccasion3DViewportProps {
  variant: MinimalOccasionVariant;
  craftedForName?: string;
  hideBottomCaption?: boolean;
  caption: string;
  subCaption?: string;
  paused?: boolean;
  replaySignal?: number;
  viewportClassName?: string;
  className?: string;
  glowStyle?: React.CSSProperties;
  onFirstFrameReady?: () => void;
}

/**
 * Clean, Apple/Silicon-Valley style 3D viewport wrapper for the Birthday Iridescent Glass Halo
 * and Sorry Midnight-Blue Liquid-Glass Orb / Rose experiences.
 */
export function MinimalOccasion3DViewport({
  variant,
  craftedForName,
  hideBottomCaption = false,
  caption,
  subCaption,
  paused = false,
  replaySignal = 0,
  viewportClassName = 'h-[44dvh] sm:h-[48dvh]',
  className = '',
  glowStyle,
  onFirstFrameReady,
}: MinimalOccasion3DViewportProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<MinimalOccasionSceneController | null>(null);
  const onReadyRef = useRef(onFirstFrameReady);
  onReadyRef.current = onFirstFrameReady;

  const [webglFailed, setWebglFailed] = useState(false);
  const [inView, setInView] = useState(true);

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
    const rafId = window.requestAnimationFrame(() => {
      if (cancelled) return;
      void import('../three/minimalOccasionScenes')
        .then(({ createMinimalOccasionScene }) => {
          if (cancelled || !mount.isConnected) return;
          try {
            const ctrl = createMinimalOccasionScene({
              container: mount,
              variant,
              paused: paused || !inView,
              onFirstFrameReady: () => onReadyRef.current?.(),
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
  }, [variant]);

  useEffect(() => {
    controllerRef.current?.setPaused(paused || !inView);
  }, [paused, inView]);

  useEffect(() => {
    if (replaySignal > 0) {
      controllerRef.current?.replay();
    }
  }, [replaySignal]);

  const badgeLabel =
    variant === 'birthday-halo'
      ? 'edition · glass halo'
      : 'midnight note · tap anywhere to interact';

  return (
    <div
      ref={rootRef}
      data-testid={`minimal-3d-${variant}`}
      data-paused={String(paused || !inView)}
      style={glowStyle}
      className={`contain-layout-paint bv-stage-frame relative w-full overflow-hidden rounded-[22px] border border-white/[0.08] ${
        variant === 'birthday-halo' ? 'bg-[#07060a]' : 'bg-[#040812]'
      } ${className}`}
    >
      {webglFailed ? (
        <div
          className={`flex flex-col items-center justify-center px-6 text-center ${viewportClassName}`}
        >
          <p className="font-display text-lg font-medium tracking-tight text-white/90 lowercase">
            {caption}
          </p>
        </div>
      ) : (
        <div
          ref={mountRef}
          className={`w-full cursor-grab active:cursor-grabbing ${viewportClassName}`}
        />
      )}

      {/* Minimal top-left studio label (unboxed clean editorial text) */}
      <div className="pointer-events-none absolute left-4 top-3 z-20 font-mono-code text-[10px] tracking-[0.12em] text-white/65 lowercase">
        {badgeLabel}
      </div>

      {/* Glowing champagne-gold personalized recipient badge over the 3D scene */}
      {craftedForName && (
        <div className="pointer-events-none absolute inset-x-3 top-10 z-20 flex justify-center sm:top-3">
          <p
            data-testid="crafted-for-badge"
            className="font-editorial-italic max-w-full truncate rounded-full border border-white/15 bg-[#070709]/80 px-4 py-1 text-[15px] tracking-[-0.02em] text-[#FAF7F2] sm:text-base"
          >
            Curated for {craftedForName}
          </p>
        </div>
      )}

      {/* Minimalist lowercase editorial caption + understated reset/replay controls */}
      {!hideBottomCaption && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3.5 z-20 flex flex-col items-center gap-1.5 px-4 text-center">
        <p
          data-testid="minimal-occasion-caption"
          className="font-editorial-italic text-2xl font-normal tracking-[-0.01em] text-[#FAFAFA] lowercase sm:text-[28px]"
        >
          {caption}
        </p>
        {subCaption && (
          <p className="text-xs font-normal tracking-[0.01em] text-[#A1A1AA] lowercase">
            {subCaption}
          </p>
        )}

        <div className="pointer-events-auto mt-1 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => controllerRef.current?.replay()}
            className="flex min-h-[28px] items-center gap-1 rounded-full border border-white/[0.1] bg-[#09090B]/75 px-3 text-[11px] font-medium text-[#D4D4D8] lowercase transition hover:border-white/25 hover:text-[#FAFAFA]"
          >
            <RotateCcw className="h-3 w-3" />
            <span>replay</span>
          </button>
          <button
            type="button"
            onClick={() => controllerRef.current?.resetCamera()}
            className="flex min-h-[28px] items-center gap-1 rounded-full border border-white/[0.1] bg-[#09090B]/75 px-3 text-[11px] font-medium text-[#D4D4D8] lowercase transition hover:border-white/25 hover:text-[#FAFAFA]"
          >
            <Compass className="h-3 w-3" />
            <span>reset</span>
          </button>
        </div>
      </div>
      )}
    </div>
  );
}
