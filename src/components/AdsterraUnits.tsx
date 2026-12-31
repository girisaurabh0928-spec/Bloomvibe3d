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

function scheduleAfterIdle(fn: () => void, delayMs = 250): () => void {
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
      idleId = w.requestIdleCallback(run, { timeout: 600 });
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

function useDeferredReady(delayMs = 250): boolean {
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
  const ready = useDeferredReady(250);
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
        aria-label={collapsed ? 'Show sponsored strip' : 'Collapse sponsored strip'}
        data-testid="adsterra-bottom-toggle"
        className="bv-ad-frame bv-ink-muted pointer-events-auto flex items-center gap-1 rounded-t-md border border-b-0 px-2.5 py-0.5 text-[10px] font-medium tracking-[0.18em] uppercase opacity-80 transition-opacity duration-200 hover:opacity-100"
      >
        {collapsed ? <ChevronUp className="h-2.5 w-2.5" /> : <ChevronDown className="h-2.5 w-2.5" />}
        <span>{collapsed ? 'Sponsored' : 'Hide'}</span>
      </button>

      <div
        className={`bv-ad-bar pointer-events-auto w-full flex-col items-center justify-center border-t px-2 py-2 safe-pb ${
          collapsed ? 'hidden' : 'flex'
        }`}
      >
        <span className="bv-ink-muted mb-1 text-[10px] font-medium tracking-[0.18em] uppercase opacity-65">
          Sponsored
        </span>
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
export function CodeModalMediumRectAd({
  dark = false,
  className = 'my-6',
  active = true,
}: {
  dark?: boolean;
  className?: string;
  active?: boolean;
} = {}) {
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
      enqueueAtOptionsScript(container, MEDIUM_RECT_KEY, 300, 250, () => cancelled);
    }, 250);

    return () => {
      cancelled = true;
      cancelSchedule();
    };
  }, [active]);

  return (
    <div
      data-testid="adsterra-code-rect"
      className={`mx-auto flex w-fit max-w-full flex-col items-center rounded-[22px] border px-4 py-3.5 text-center ${
        dark
          ? 'border-white/10 bg-[#0d0a12]/90'
          : 'bv-ad-frame'
      } ${className}`}
    >
      <span
        className={`mb-2 text-[10px] font-medium tracking-[0.18em] uppercase ${
          dark ? 'text-[#b4a0aa]/80' : 'bv-ink-muted opacity-75'
        }`}
      >
        Sponsored
      </span>
      <div
        ref={containerRef}
        data-testid="adsterra-code-rect-container"
        className={`flex h-[250px] w-[300px] max-w-full items-center justify-center overflow-hidden rounded-lg border ${
          dark
            ? 'border-white/10 bg-[#070709]'
            : 'bv-ad-slot'
        }`}
      />
    </div>
  );
}

export { CodeModalMediumRectAd as MediumRectAdCard };

/**
 * Inline 320x50 Banner rendered directly below the 5 action buttons inside the
 * New Year 2027 control card and directly below the return-gift button on
 * shared recipient views. Uses the exact same active Adsterra 320x50 key
 * (`46b693ada14f5ed0400101ff0ce9f9a9`) via the serialized `window.atOptions` queue.
 */
export function NewYearInlineStripAd({
  className = 'mt-6',
  active = true,
  dark = false,
}: {
  className?: string;
  active?: boolean;
  dark?: boolean;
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
    }, 250);

    return () => {
      cancelled = true;
      cancelSchedule();
    };
  }, [active]);

  return (
    <div
      data-testid="newyear-inline-320x50-ad"
      className={`flex flex-col items-center justify-center rounded-[20px] border px-3 py-2.5 text-center ${
        dark
          ? 'border-white/10 bg-[#0d0a12]/90'
          : 'bv-ad-frame px-4 py-3.5 rounded-[22px]'
      } ${className}`}
    >
      <span
        className={`mb-1.5 text-[10px] font-medium tracking-[0.18em] uppercase ${
          dark ? 'text-[#b4a0aa]/80' : 'bv-ink-muted opacity-75'
        }`}
      >
        Sponsored
      </span>
      <div
        ref={containerRef}
        data-testid="newyear-inline-320x50-container"
        className={`flex h-[50px] w-[320px] max-w-full items-center justify-center overflow-hidden rounded-lg border ${
          dark
            ? 'border-white/10 bg-[#070709]'
            : 'bv-ad-slot min-h-[54px] w-full max-w-[340px]'
        }`}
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
    }, 250);

    return () => {
      cancelled = true;
      cancelSchedule();
      script?.parentNode?.removeChild(script);
    };
  }, [isOpen]);

  return (
    <div
      data-testid="share-modal-native-ad"
      className="bv-ad-frame mx-auto mt-6 flex w-full max-w-[360px] flex-col items-center justify-center rounded-[22px] border px-4 py-4 text-center"
    >
      <span className="bv-ink-muted mb-2 text-[10px] font-medium tracking-[0.18em] uppercase opacity-75">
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
