import { useEffect, useRef, useState } from 'react';

interface AdSlotProps {
  slotNumber: number;
  label?: string;
  compact?: boolean;
  onImpression?: (slotId: string) => void;
}

export function AdSlot({ slotNumber, label = 'Advertisement', compact = false, onImpression }: AdSlotProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);
  const countedRef = useRef(false);
  const slotId = `ad-slot-${slotNumber}`;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    let observer: IntersectionObserver | null = null;
    let delayTimer = 0;
    let idleHandle = 0;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (handle: number) => void;
    };

    const startObserving = () => {
      if (typeof IntersectionObserver === 'undefined') {
        setVisible(true);
        if (!countedRef.current) {
          countedRef.current = true;
          onImpression?.(slotId);
        }
        return;
      }

      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              setVisible(true);
              if (!countedRef.current) {
                countedRef.current = true;
                onImpression?.(slotId);
              }
              observer?.disconnect();
            }
          }
        },
        { rootMargin: '120px 0px' },
      );

      observer.observe(el);
    };

    const rafId = window.requestAnimationFrame(() => {
      if (typeof win.requestIdleCallback === 'function') {
        idleHandle = win.requestIdleCallback(startObserving, { timeout: 600 });
      } else {
        delayTimer = window.setTimeout(startObserving, 180);
      }
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      if (idleHandle && typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(idleHandle);
      }
      window.clearTimeout(delayTimer);
      observer?.disconnect();
    };
  }, [slotId, onImpression]);

  return (
    <div
      id={slotId}
      ref={ref}
      aria-label={`${label} ${slotNumber}`}
      className={`mx-auto flex w-fit max-w-full flex-col items-center justify-center rounded-xl border border-white/8 bg-[#150e19]/65 text-center ${
        compact ? 'min-w-[260px] px-4 py-2.5' : 'min-w-[280px] px-6 py-4 sm:min-w-[336px]'
      }`}
    >
      <span className="text-[10px] font-medium tracking-[0.14em] text-[#b4a0aa] uppercase">
        {label}
      </span>
      <div
        className={`mt-1.5 flex w-full items-center justify-center rounded-lg border border-dashed border-white/10 ${
          compact ? 'h-[50px] px-5' : 'h-[72px] px-6'
        } ${visible ? 'bg-[#1b1221]' : 'skeleton-shimmer'}`}
      >
        <p className="text-xs text-[#cbbcc3]">
          {visible ? 'Partner sponsorship space' : 'Loading partner space'}
        </p>
      </div>
    </div>
  );
}
