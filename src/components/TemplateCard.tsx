import { useEffect, useRef } from 'react';
import { formatTemplateNumber } from '../data/templates';
import type { BloomTemplate } from '../types';

type SharedRenderer = typeof import('../three/sharedBouquetRenderer')['sharedBouquetRenderer'];

interface TemplateCardProps {
  template: BloomTemplate;
  highlighted?: boolean;
  onShare: (template: BloomTemplate, event: React.MouseEvent<HTMLButtonElement>) => void;
  onSeeCode: (template: BloomTemplate, event: React.MouseEvent<HTMLButtonElement>) => void;
}

export function TemplateCard({
  template,
  highlighted = false,
  onShare,
  onSeeCode,
}: TemplateCardProps) {
  const slotRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<SharedRenderer | null>(null);
  const draggingRef = useRef(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const el = slotRef.current;
    const canvas = canvasRef.current;
    if (!el || !canvas) return;
    let cancelled = false;
    let unregister: (() => void) | undefined;
    const rafId = window.requestAnimationFrame(() => {
      if (cancelled) return;
      void import('../three/sharedBouquetRenderer').then(({ sharedBouquetRenderer }) => {
        if (cancelled) return;
        rendererRef.current = sharedBouquetRenderer;
        unregister = sharedBouquetRenderer.register(template, el, canvas);
      });
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      unregister?.();
    };
  }, [template]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    touchStartRef.current = { x: e.clientX, y: e.clientY };
    if (e.pointerType === 'mouse') {
      draggingRef.current = true;
      rendererRef.current?.startDrag(template.id, e.clientX, e.clientY);
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') {
      if (!draggingRef.current) return;
      rendererRef.current?.moveDrag(template.id, e.clientX, e.clientY);
      return;
    }

    // Smart touch handling: let vertical page scrolling flow naturally; capture horizontal drag for 360° spin
    const start = touchStartRef.current;
    if (!start) return;
    if (!draggingRef.current) {
      const dx = Math.abs(e.clientX - start.x);
      const dy = Math.abs(e.clientY - start.y);
      if (dx > 8 && dx > dy * 1.2) {
        draggingRef.current = true;
        rendererRef.current?.startDrag(template.id, e.clientX, e.clientY);
      } else if (dy > 10) {
        touchStartRef.current = null;
      }
      return;
    }
    rendererRef.current?.moveDrag(template.id, e.clientX, e.clientY);
  };

  const handlePointerUp = () => {
    touchStartRef.current = null;
    if (draggingRef.current) {
      draggingRef.current = false;
      rendererRef.current?.endDrag(template.id);
    }
  };

  const num = formatTemplateNumber(template.id);

  return (
    <article
      data-testid={`template-card-${template.id}`}
      className={`card-surface card-perf-contain group relative flex flex-col overflow-hidden rounded-[20px] transition-colors duration-200 ${
        highlighted ? 'ring-2 ring-[#BE123C]/50' : ''
      }`}
    >
      {/* Minimal corner number index */}
      <span
        data-testid={`card-number-${num}`}
        className="font-mono-code pointer-events-none absolute left-3 top-3 z-20 rounded-full border border-[#E7E5E4]/90 bg-white/85 px-2 py-0.5 text-[10px] font-medium text-[#57534E] backdrop-blur-md"
      >
        #{num}
      </span>

      {/* 3D bouquet slot */}
      <div
        ref={slotRef}
        data-testid={`card-3d-slot-${template.id}`}
        data-3d-state="paused"
        role="img"
        aria-label={`Interactive 3D bouquet #${num}: ${template.name}. Drag left or right to rotate 360 degrees.`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className="card-3d-aura bv-border relative h-[360px] w-full cursor-grab border-b active:cursor-grabbing"
        style={{ touchAction: 'pan-y' }}
      >
        <canvas
          ref={canvasRef}
          width={300}
          height={360}
          aria-hidden="true"
          className="pointer-events-none block h-full w-full"
        />
      </div>

      {/* Auto-matching action bar */}
      <div className="bv-surface flex items-center gap-2 px-3 py-2.5">
        <button
          type="button"
          onClick={(e) => onShare(template, e)}
          aria-label={`Share bouquet #${num} ${template.name}`}
          className="btn-vibe bv-btn-primary flex min-h-[38px] min-w-0 flex-[1.45] items-center justify-center rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap"
        >
          <span>Share Link</span>
        </button>

        <button
          type="button"
          onClick={(e) => onSeeCode(template, e)}
          aria-label={`See code for bouquet #${num} ${template.name}`}
          className="btn-vibe bv-btn-outline flex min-h-[38px] min-w-0 flex-1 items-center justify-center rounded-full border px-3 py-1.5 text-xs font-medium whitespace-nowrap"
        >
          <span>Code</span>
        </button>
      </div>
    </article>
  );
}
