import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Check, Pencil } from 'lucide-react';
import { formatTemplateNumber } from '../data/templates';
import type { BloomTemplate } from '../types';
import { getMagicalOriginConfig, getTemplateOriginIndex } from '../three/magicalOrigins';
import { buildShareHeader, buildShareMessage, buildShortShareUrl } from '../utils/shareLink';
import { trackEvent } from '../utils/analytics';
import { canPerformThrottledAction } from '../utils/security';

type SharedRenderer = typeof import('../three/sharedBouquetRenderer')['sharedBouquetRenderer'];

interface TemplateCardProps {
  template: BloomTemplate;
  highlighted?: boolean;
  onShare: (template: BloomTemplate, event: React.MouseEvent<HTMLButtonElement>) => void;
  onSeeCode?: (template: BloomTemplate, event: React.MouseEvent<HTMLButtonElement>) => void;
}

export function TemplateCard({
  template,
  highlighted = false,
  onShare,
}: TemplateCardProps) {
  const slotRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<SharedRenderer | null>(null);
  const draggingRef = useRef(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const [copied, setCopied] = useState(false);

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

  const handleQuickSendLink = async () => {
    if (!canPerformThrottledAction(`card_send_${template.id}`)) return;
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://bloomvibe3d.app';
    const shareUrl = buildShortShareUrl(origin, template.id, '/');
    const shareHeader = buildShareHeader();
    const sharePayload = buildShareMessage(shareUrl);
    trackEvent('bouquet_shared', {
      template_id: template.id,
      template_name: template.name,
      method: 'share',
    });
    try {
      await navigator.clipboard.writeText(sharePayload);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = sharePayload;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: template.name,
          text: shareHeader,
          url: shareUrl,
        });
      } catch {
        // User dismissed native share sheet; link already copied
      }
    }
  };

  const num = formatTemplateNumber(template.id);
  const originIndex = getTemplateOriginIndex(template.id);
  const originConfig = getMagicalOriginConfig(originIndex);

  return (
    <article
      data-testid={`template-card-${template.id}`}
      data-origin-index={originIndex}
      data-origin-slug={originConfig.slug}
      className={`card-surface card-perf-contain group relative flex flex-col overflow-hidden rounded-[22px] transition-colors duration-200 ${
        highlighted ? 'ring-1 ring-[#1C1917]/40' : ''
      }`}
    >
      {/* Deep midnight obsidian 3D jewelry showcase */}
      <div
        ref={slotRef}
        data-testid={`card-3d-slot-${template.id}`}
        data-3d-state="paused"
        data-origin-index={originIndex}
        role="img"
        aria-label={`Interactive 3D bouquet #${num}: ${template.name} (${originConfig.name}). Drag left or right to rotate 360 degrees.`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className="bv-border relative h-[352px] w-full cursor-grab border-b active:cursor-grabbing"
        style={{ touchAction: 'pan-y', backgroundImage: originConfig.cardBackdropCss }}
      >
        <canvas
          ref={canvasRef}
          width={300}
          height={352}
          aria-hidden="true"
          className="pointer-events-none block h-full w-full"
        />
      </div>

      {/* Editorial matte card footer */}
      <div className="bv-surface flex flex-col px-4 pb-4 pt-3.5">
        <h3
          className="font-editorial-italic bv-ink truncate text-[20px] font-normal leading-tight tracking-[-0.02em]"
          title={template.name}
        >
          {template.name}
        </h3>

        <div className="mt-3 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleQuickSendLink()}
            aria-label={`Send link for ${template.name}`}
            className="btn-vibe bv-btn-primary flex min-h-[36px] min-w-0 flex-1 items-center justify-center gap-1 rounded-full px-2 py-1.5 text-[11.5px] font-medium tracking-[-0.01em] whitespace-nowrap transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] sm:text-[12px]"
          >
            <span>{copied ? 'Copied' : 'Send Link'}</span>
            {copied ? (
              <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
            ) : (
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={(e) => onShare(template, e)}
            aria-label={`Personalize ${template.name}`}
            className="btn-vibe bv-btn-outline flex min-h-[36px] min-w-0 flex-1 items-center justify-center gap-1 rounded-full border px-2 py-1.5 text-[11.5px] font-medium tracking-[-0.01em] whitespace-nowrap transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] sm:text-[12px]"
          >
            <Pencil className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>Personalize</span>
          </button>
        </div>
      </div>
    </article>
  );
}
