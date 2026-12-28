import { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { createHeartTreeScene, type HeartTreeController } from '../canvas/heartTreeEngine';

export interface BloomingHeartTreeCanvasProps {
  craftedForName?: string;
  paused?: boolean;
  replaySignal?: number;
  viewportClassName?: string;
  className?: string;
  glowStyle?: React.CSSProperties;
  onFirstFrameReady?: () => void;
}

const LEAD_PHRASE = '... make it count';
const SUB_PHRASE = "here's to a year that blooms";

/**
 * Cream-blush (#F7EFEA → #F2DCD5) editorial canvas pairing the animated
 * Blooming Heart Tree on the right with typed Playfair italic & Great Vibes
 * calligraphic birthday typography on the left.
 */
export function BloomingHeartTreeCanvas({
  craftedForName,
  paused = false,
  replaySignal = 0,
  viewportClassName = 'h-[44dvh] sm:h-[48dvh]',
  className = '',
  glowStyle,
  onFirstFrameReady,
}: BloomingHeartTreeCanvasProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctrlRef = useRef<HeartTreeController | null>(null);
  const onReadyRef = useRef(onFirstFrameReady);
  onReadyRef.current = onFirstFrameReady;

  const [typingRatio, setTypingRatio] = useState(0);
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
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const ctrl = createHeartTreeScene(canvas, {
      paused: paused || !inView,
      onFirstFrameReady: () => onReadyRef.current?.(),
      onTypingProgress: (ratio) => setTypingRatio(ratio),
    });
    ctrlRef.current = ctrl;

    return () => {
      ctrl.dispose();
      ctrlRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    ctrlRef.current?.setPaused(paused || !inView);
  }, [paused, inView]);

  useEffect(() => {
    if (replaySignal > 0) {
      ctrlRef.current?.replay();
    }
  }, [replaySignal]);

  const leadCount = Math.round(Math.min(1, typingRatio / 0.42) * LEAD_PHRASE.length);
  const scriptOpacity = Math.max(0, Math.min(1, (typingRatio - 0.32) / 0.42));
  const subOpacity = Math.max(0, Math.min(1, (typingRatio - 0.62) / 0.38));

  const cleanName = craftedForName?.trim();

  return (
    <div
      ref={rootRef}
      dir="ltr"
      data-testid="heart-tree-viewport"
      data-paused={String(paused || !inView)}
      style={glowStyle}
      onPointerDown={(e) => {
        ctrlRef.current?.bloomAtClientPoint(e.clientX, e.clientY);
      }}
      className={`contain-layout-paint relative w-full cursor-pointer overflow-hidden rounded-[20px] border border-[#E7E5E4] bg-[#F7EFEA] select-none ${viewportClassName} ${className}`}
    >
      <canvas
        ref={canvasRef}
        data-testid="heart-tree-canvas"
        aria-label="Interactive blooming heart tree birthday artwork"
        className="absolute inset-0 block h-full w-full"
      />

      {/* Soft cream readability fade behind left editorial copy */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-[68%] bg-gradient-to-r from-[#F7EFEA]/88 via-[#F7EFEA]/46 to-transparent sm:w-[54%]"
      />

      {/* Top-left subtle edition metadata (unboxed clean ink typography) */}
      <div className="pointer-events-none absolute left-4 top-3 z-20 flex items-center gap-2 font-mono-code text-[10px] tracking-[0.12em] text-[#6d4b42]/80 lowercase sm:left-7 sm:top-4">
        <span>birthday edition</span>
        <span aria-hidden="true">·</span>
        <span>tap anywhere to interact</span>
      </div>

      {/* Left-side Editorial Typed + Calligraphic Birthday Typography */}
      <div className="pointer-events-none absolute inset-y-0 left-4 z-20 flex max-w-[58%] flex-col justify-center pr-2 sm:left-9 sm:max-w-[46%] lg:left-12">
        {cleanName && (
          <p
            data-testid="crafted-for-badge"
            className="mb-2 inline-flex w-fit max-w-full items-center gap-1.5 truncate rounded-full border border-[#c97a89]/45 bg-[#fff8f5]/85 px-3 py-0.5 text-[11px] font-semibold tracking-[0.01em] text-[#7c3444] shadow-sm sm:px-3.5 sm:py-1 sm:text-xs"
          >
            crafted for {cleanName}
          </p>
        )}

        <p
          data-testid="heart-tree-typed-lead"
          className="font-editorial-italic min-h-[1.4em] text-sm font-normal tracking-[0.01em] text-[#6d4840] sm:text-lg lg:text-xl"
        >
          {LEAD_PHRASE.slice(0, leadCount)}
          {leadCount < LEAD_PHRASE.length && (
            <span className="ml-0.5 inline-block h-[0.95em] w-[1.5px] bg-[#9b4858] align-middle opacity-75" />
          )}
        </p>

        <h2
          data-testid="heart-tree-script-title"
          className="font-script mt-0.5 text-[42px] font-normal leading-[1.04] text-[#3a1a1d] transition-[opacity,transform] duration-500 sm:text-[64px] lg:text-[78px]"
          style={{
            opacity: scriptOpacity,
            transform: `translate3d(0, ${(1 - scriptOpacity) * 14}px, 0)`,
            transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
            textShadow: '0 2px 18px rgba(232, 93, 117, 0.22)',
          }}
        >
          Happy Birthday
        </h2>

        <p
          data-testid="heart-tree-subtitle"
          className="mt-1.5 max-w-[148px] text-[11px] font-medium leading-relaxed text-[#6b4640] transition-[opacity,transform] duration-500 sm:mt-2 sm:max-w-xs sm:text-sm"
          style={{
            opacity: subOpacity,
            transform: `translate3d(0, ${(1 - subOpacity) * 10}px, 0)`,
            transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          {SUB_PHRASE}
        </p>
      </div>

      {/* Discreet bottom-left replay control */}
      <div className="absolute bottom-3 left-4 z-20 sm:bottom-4 sm:left-9 lg:left-12">
        <button
          type="button"
          data-testid="heart-tree-replay-btn"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            ctrlRef.current?.replay();
          }}
          className="flex min-h-[30px] items-center gap-1.5 rounded-full border border-[#6e453b]/22 bg-[#fff9f6]/80 px-3 text-[11px] font-medium tracking-[0.02em] text-[#4c2824] lowercase transition hover:border-[#c25b6e]/55 hover:bg-white"
        >
          <RotateCcw className="h-3 w-3" />
          <span>replay</span>
        </button>
      </div>
    </div>
  );
}
