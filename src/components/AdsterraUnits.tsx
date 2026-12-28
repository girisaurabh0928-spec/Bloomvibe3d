import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { isAutomatedBotClient } from '../utils/security';

const MOBILE_STRIP_KEY = '46b693ada14f5ed0400101ff0ce9f9a9';
const MEDIUM_RECT_KEY = 'b657ed04d5370b308353009b938ffa86';
const NATIVE_BANNER_KEY = '711d99badcd4e82623d6774cde896182';

/**
 * Serializes direct DOM injection of Adsterra `atOptions` + invoke scripts so
 * multiple banners on the same page never overwrite the global `window.atOptions`
 * object while another banner's script is still reading it.
 */
let atOptionsQueue: Promise<void> = Promise.resolve();

function setupEmptyAdAutoCollapse(container: HTMLElement | null): void {
  if (!container) return;
  const timerId = window.setTimeout(() => {
    if (!container.isConnected) return;
    const hasContent =
      container.querySelector('iframe, img, video, embed, object') !== null ||
      container.children.length > 0 &&
        Array.from(container.children).some((el) => el.clientHeight > 12);
    if (!hasContent) {
      const parentCard = container.closest(
        '[data-testid="adsterra-bottom-strip"], [data-testid="adsterra-code-rect"], [data-testid="newyear-inline-320x50-ad"], [data-testid="share-modal-native-ad"]',
      ) as HTMLElement | null;
      if (parentCard) {
        parentCard.style.display = 'none';
      } else {
        container.style.display = 'none';
      }
    }
  }, 3500);
  // store or cleanup if needed
  void timerId;
}

function enqueueAtOptionsScript(
  container: HTMLElement,
  key: string,
  width: number,
  height: number,
  isCancelled: () => boolean,
): void {
  atOptionsQueue = atOptionsQueue.then(
    () =>
      new Promise<void>((resolve) => {
        if (isCancelled() || !container.isConnected || isAutomatedBotClient()) {
          resolve();
          return;
        }

        container.innerHTML = '';

        const optionsScript = document.createElement('script');
        optionsScript.type = 'text/javascript';
        optionsScript.text = `window.atOptions = { 'key': '${key}', 'format': 'iframe', 'height': ${height}, 'width': ${width}, 'params': {} };`;

        const invokeScript = document.createElement('script');
        invokeScript.type = 'text/javascript';
        invokeScript.setAttribute('data-cfasync', 'false');
        invokeScript.src = `https://bicea.org/22/${key}`;

        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timerId);
          setupEmptyAdAutoCollapse(container);
          resolve();
        };

        const timerId = window.setTimeout(() => {
          finish();
        }, 2500);
        invokeScript.onload = finish;
        invokeScript.onerror = finish;

        container.appendChild(optionsScript);
        container.appendChild(invokeScript);
      }),
  );
}

function scheduleAfterIdle(fn: () => void, delayMs = 150): () => void {
  let cancelled = false;
  let timerId = 0;
  let idleId = 0;
  const rafId = window.requestAnimationFrame(() => {
    if (cancelled) return;
    const run = () => {
      timerId = window.setTimeout(() => {
        if (!cancelled) fn();
      }, delayMs);
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      idleId = w.requestIdleCallback(run, { timeout: 350 });
    } else {
      run();
    }
  });

  return () => {
    cancelled = true;
    window.cancelAnimationFrame(rafId);
    const w = window as Window & { cancelIdleCallback?: (id: number) => void };
    if (idleId && typeof w.cancelIdleCallback === 'function') {
      w.cancelIdleCallback(idleId);
    }
    window.clearTimeout(timerId);
  };
}

function useDeferredReady(delayMs = 150): boolean {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    return scheduleAfterIdle(() => {
      setReady(true);
    }, delayMs);
  }, [delayMs]);

  return ready;
}

/**
 * 320x50 Fixed Bottom Strip Banner with subtle collapse/hide toggle so it never
 * obscures the 3D bouquet or gift box screen. Injects real DOM <script> tags
 * directly inside the container div and toggles visibility via CSS so the live
 * ad stays mounted when collapsed or temporarily hidden behind modals.
 */
export function MobileBottomAdStrip({ hidden = false }: { hidden?: boolean }) {
  const ready = useDeferredReady(150);
  const [collapsed, setCollapsed] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!ready) return;
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    enqueueAtOptionsScript(container, MOBILE_STRIP_KEY, 320, 50, () => cancelled);

    return () => {
      cancelled = true;
    };
  }, [ready]);

  if (!ready) return null;

  return (
    <div
      data-testid="adsterra-bottom-strip"
      className={`fixed inset-x-0 bottom-0 z-[9999] flex-col items-center pointer-events-none ${
        hidden ? 'hidden' : 'flex'
      }`}
    >
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        aria-expanded={!collapsed}
        aria-label={collapsed ? 'Show sponsor strip' : 'Collapse sponsor strip'}
        data-testid="adsterra-bottom-toggle"
        className="bv-ad-frame bv-ink-secondary pointer-events-auto flex items-center gap-1 rounded-t-md border border-b-0 px-2.5 py-0.5 text-[9px] font-medium tracking-[0.14em] uppercase"
      >
        {collapsed ? <ChevronUp className="h-2.5 w-2.5" /> : <ChevronDown className="h-2.5 w-2.5" />}
        <span>{collapsed ? 'Ad' : 'Hide'}</span>
      </button>

      <div
        className={`bv-ad-bar pointer-events-auto w-full items-center justify-center border-t px-2 py-1 backdrop-blur-md safe-pb ${
          collapsed ? 'hidden' : 'flex'
        }`}
      >
        <div
          ref={containerRef}
          data-testid="adsterra-bottom-strip-container"
          className="bv-ad-slot flex h-[50px] w-[320px] max-w-full items-center justify-center overflow-hidden rounded-md border"
        />
      </div>
    </div>
  );
}

/**
 * 300x250 Medium Rectangle Banner rendered inside the "See Code" modal and
 * partner sponsorship box. Injects real DOM <script> tags directly inside
 * the container div via the serialized `window.atOptions` queue.
 */
export function CodeModalMediumRectAd() {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    const cancelSchedule = scheduleAfterIdle(() => {
      enqueueAtOptionsScript(container, MEDIUM_RECT_KEY, 300, 250, () => cancelled);
    }, 150);

    return () => {
      cancelled = true;
      cancelSchedule();
    };
  }, []);

  return (
    <div
      data-testid="adsterra-code-rect"
      className="bv-ad-frame mx-auto flex w-fit max-w-full flex-col items-center rounded-2xl border px-3 py-2.5 text-center"
    >
      <span className="bv-ink-muted mb-1.5 text-[9px] font-medium tracking-[0.18em] uppercase">
        Sponsored
      </span>
      <div
        ref={containerRef}
        data-testid="adsterra-code-rect-container"
        className="bv-ad-slot flex h-[250px] w-[300px] max-w-full items-center justify-center overflow-hidden rounded-lg border"
      />
    </div>
  );
}

export { CodeModalMediumRectAd as MediumRectAdCard };

/**
 * Inline 320x50 Banner rendered directly below the 5 action buttons inside the
 * New Year 2027 control card. Uses the exact same active Adsterra 320x50 key
 * (`46b693ada14f5ed0400101ff0ce9f9a9`) via the serialized `window.atOptions` queue.
 */
export function NewYearInlineStripAd({
  className = 'mt-4',
  active = true,
}: {
  className?: string;
  active?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const injectedRef = useRef(false);

  useEffect(() => {
    if (!active || injectedRef.current) return;
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    const cancelSchedule = scheduleAfterIdle(() => {
      if (cancelled || injectedRef.current) return;
      injectedRef.current = true;
      enqueueAtOptionsScript(container, MOBILE_STRIP_KEY, 320, 50, () => cancelled);
    }, 150);

    return () => {
      cancelled = true;
      cancelSchedule();
    };
  }, [active]);

  return (
    <div
      data-testid="newyear-inline-320x50-ad"
      className={`bv-ad-frame flex flex-col items-center justify-center rounded-2xl border px-3 py-2 text-center ${className}`}
    >
      <span className="bv-ink-muted mb-1 text-[9px] font-medium tracking-[0.18em] uppercase">
        Sponsored
      </span>
      <div
        ref={containerRef}
        data-testid="newyear-inline-320x50-container"
        className="bv-ad-slot flex min-h-[54px] w-full max-w-[340px] items-center justify-center overflow-hidden rounded-lg border"
      />
    </div>
  );
}

/**
 * Dynamic Native Banner rendered inside the "Share" modal right below the
 * "Preview Receiver's Gift Box Reveal" button. This is the sole instance of
 * `#container-711d99badcd4e82623d6774cde896182` in the entire app. Removes any
 * old script instance and appends a fresh async script directly inside the
 * container whenever the modal opens (`isOpen === true`).
 */
export function ShareModalNativeBannerAd({ isOpen }: { isOpen: boolean }) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let script: HTMLScriptElement | null = null;

    const cancelSchedule = scheduleAfterIdle(() => {
      if (cancelled || !container.isConnected || isAutomatedBotClient()) return;

      const oldScripts = document.querySelectorAll(
        `script[src*="${NATIVE_BANNER_KEY}"], script[data-bv-ad="${NATIVE_BANNER_KEY}"]`,
      );
      oldScripts.forEach((node) => node.parentNode?.removeChild(node));

      container.innerHTML = '';

      script = document.createElement('script');
      script.async = true;
      script.setAttribute('fetchpriority', 'high');
      script.setAttribute('data-cfasync', 'false');
      script.setAttribute('data-bv-ad', NATIVE_BANNER_KEY);
      script.src = `https://bicea.org/21/${NATIVE_BANNER_KEY}`;
      container.appendChild(script);
      setupEmptyAdAutoCollapse(container);
    }, 150);

    return () => {
      cancelled = true;
      cancelSchedule();
      script?.parentNode?.removeChild(script);
    };
  }, [isOpen]);

  return (
    <div
      data-testid="share-modal-native-ad"
      className="bv-ad-frame mx-auto flex w-full max-w-[360px] flex-col items-center justify-center rounded-2xl border px-4 py-3 text-center"
    >
      <span className="bv-ink-muted mb-1.5 text-[9px] font-medium tracking-[0.18em] uppercase">
        Sponsored
      </span>
      <div
        ref={containerRef}
        id={`container-${NATIVE_BANNER_KEY}`}
        data-testid="share-modal-native-container"
        className="bv-ad-slot flex min-h-[120px] w-full items-center justify-center overflow-hidden rounded-lg border px-2 py-1"
      />
    </div>
  );
}
