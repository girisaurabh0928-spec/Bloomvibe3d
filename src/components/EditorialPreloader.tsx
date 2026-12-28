import { useEffect, useRef, useState } from 'react';

interface EditorialPreloaderProps {
  onComplete?: () => void;
}

/**
 * Minimalist warm-ivory editorial curtain with the italic serif BloomVibe wordmark,
 * tiny rose-crimson accent dot, and a razor-thin 1.5px hairline progress bar gliding
 * smoothly across in 0.7s before dissolving into the main experience.
 */
export function EditorialPreloader({ onComplete }: EditorialPreloaderProps) {
  const [fading, setFading] = useState(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => {
      setFading(true);
    }, 700);
    const doneTimer = window.setTimeout(() => {
      onCompleteRef.current?.();
    }, 1050);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  return (
    <div
      data-testid="global-startup-preloader"
      aria-hidden="true"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#FAF7F2] transition-opacity duration-[350ms] ease-out ${
        fading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <div className="flex flex-col items-center">
        <div className="flex items-baseline gap-1.5">
          <span className="font-editorial-italic text-[34px] font-normal leading-none tracking-[-0.02em] text-[#1C1917] sm:text-[38px]">
            BloomVibe
          </span>
          <span
            className="h-[5px] w-[5px] shrink-0 rounded-full bg-[#BE123C]"
            style={{ transform: 'translateY(-2px)' }}
          />
        </div>

        <div className="mt-5 h-[1.5px] w-[130px] overflow-hidden rounded-full bg-[#E7E5E4]">
          <div className="animate-editorial-hairline h-full w-full origin-left bg-[#1C1917]" />
        </div>
      </div>
    </div>
  );
}
