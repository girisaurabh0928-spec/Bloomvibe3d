import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Code2, Eye, Share2, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { CodeModalMediumRectAd, NewYearInlineStripAd } from './AdsterraUnits';
import { ActionDock } from './ActionDock';
import {
  NEW_YEAR_PRESETS,
  buildNewYearShareMessage,
  buildNewYearShareUrl,
} from '../data/newYear2027';
import { buildShareHeader } from '../utils/shareLink';
import { getReturnGiftButtonText } from '../utils/visitorLocale';
import {
  createNewYear2027DroneScene,
  type NewYearDroneController,
} from '../three/newYear2027DroneScene';
import {
  isFireworksSoundEnabled,
  playFireworkBoom,
  playFireworkLaunch,
  playFlareWhistle,
  playGrandDetonation,
  playGrandVolleyChime,
  setFireworksSoundEnabled,
  unlockFireworksAudio,
} from '../utils/fireworksAudio';
import {
  createFireworks2DOverlay,
  type Fireworks2DController,
} from '../utils/fireworks2dCanvas';
import { trackEvent } from '../utils/analytics';
import {
  MAX_PARAM_LENGTH,
  canPerformThrottledAction,
  sanitizeShareText,
} from '../utils/security';
import {
  sanitizeRecipientInput,
  sanitizeRecipientName,
} from '../data/seasonalHub';
import { TRANSLATIONS, type LocaleCode } from '../i18n/translations';

interface NewYear2027SceneProps {
  initialPresetIndex?: number;
  customWish?: string;
  recipientName?: string;
  onRecipientNameChange?: (name: string) => void;
  locale?: LocaleCode;
  isReceiverLink?: boolean;
  onSendBackBouquet?: () => void;
  paused?: boolean;
  onPresetChange?: (index: number) => void;
  onPreviewGiftBox?: (presetIndex: number) => void;
  onOpenCodeModal?: (shareUrl: string, message: string) => void;
  fullScreenReveal?: boolean;
  onBackToBouquets?: () => void;
  viewportClassName?: string;
}

export function NewYear2027Scene({
  initialPresetIndex = 0,
  customWish,
  recipientName: externalRecipientName,
  onRecipientNameChange,
  locale = 'en',
  isReceiverLink = false,
  onSendBackBouquet,
  paused = false,
  onPresetChange,
  onPreviewGiftBox,
  onOpenCodeModal,
  fullScreenReveal = false,
  onBackToBouquets,
  viewportClassName,
}: NewYear2027SceneProps) {
  const [presetIdx, setPresetIdx] = useState(initialPresetIndex);
  const [wishOverride, setWishOverride] = useState(() =>
    sanitizeShareText(customWish, MAX_PARAM_LENGTH),
  );
  const [localRecipientName, setLocalRecipientName] = useState(() =>
    sanitizeRecipientName(externalRecipientName),
  );
  const [showBookmarkTip, setShowBookmarkTip] = useState(false);
  const [copied, setCopied] = useState(false);
  const [soundOn, setSoundOn] = useState(isFireworksSoundEnabled);
  const [headlineKey, setHeadlineKey] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlay2dRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<NewYearDroneController | null>(null);
  const fireworks2dRef = useRef<Fireworks2DController | null>(null);
  const pointerHeldRef = useRef(false);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    setPresetIdx(initialPresetIndex);
  }, [initialPresetIndex]);

  useEffect(() => {
    setWishOverride(sanitizeShareText(customWish, MAX_PARAM_LENGTH));
  }, [customWish]);

  useEffect(() => {
    if (externalRecipientName !== undefined) {
      setLocalRecipientName(sanitizeRecipientName(externalRecipientName));
    }
  }, [externalRecipientName]);

  const effectiveRecipient = sanitizeRecipientName(
    externalRecipientName !== undefined ? externalRecipientName : localRecipientName,
  );

  const handleRecipientChange = (raw: string) => {
    const clean = sanitizeRecipientInput(raw);
    setLocalRecipientName(clean);
    onRecipientNameChange?.(clean);
  };

  const nyCopy = TRANSLATIONS[locale].newYear;
  const activeMessage = wishOverride || nyCopy.presets[presetIdx] || nyCopy.presets[0] || NEW_YEAR_PRESETS[0];
  const returnGiftButtonText = useMemo(() => getReturnGiftButtonText(), []);

  const shareUrl = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://bloomvibe3d.app';
    const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
    return buildNewYearShareUrl(origin, pathname, presetIdx, effectiveRecipient);
  }, [presetIdx, effectiveRecipient]);

  const shareMessage = useMemo(
    () => buildNewYearShareMessage(shareUrl, activeMessage, effectiveRecipient),
    [shareUrl, activeMessage, effectiveRecipient],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const overlay2d = overlay2dRef.current;
    if (!canvas) return;

    let disposed = false;
    let timerId = 0;

    if (overlay2d) {
      fireworks2dRef.current = createFireworks2DOverlay(overlay2d, {
        paused: pausedRef.current,
        onLaunch: () => playFireworkLaunch(),
        onBoom: (intensity) => playFireworkBoom(intensity),
      });
    }

    const onWinPointerUp = () => {
      pointerHeldRef.current = false;
      fireworks2dRef.current?.setPointerHold(false);
    };
    window.addEventListener('pointerup', onWinPointerUp, { passive: true });
    window.addEventListener('pointercancel', onWinPointerUp, { passive: true });

    const rafId = window.requestAnimationFrame(() => {
      timerId = window.setTimeout(() => {
        if (disposed || !canvas.isConnected) return;
        const controller = createNewYear2027DroneScene(canvas, {
          paused: pausedRef.current,
          onFlareWhistle: () => playFlareWhistle(),
          onDetonation: () => playGrandDetonation(),
          onGrandVolley: () => playGrandVolleyChime(),
        });
        controllerRef.current = controller;
      }, 60);
    });

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      window.removeEventListener('pointerup', onWinPointerUp);
      window.removeEventListener('pointercancel', onWinPointerUp);
      fireworks2dRef.current?.dispose();
      fireworks2dRef.current = null;
      controllerRef.current?.dispose();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    controllerRef.current?.setPaused(paused);
    fireworks2dRef.current?.setPaused(paused);
  }, [paused]);

  const handleToggleSound = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const next = !soundOn;
    setSoundOn(next);
    setFireworksSoundEnabled(next);
    if (next) {
      playGrandVolleyChime();
    }
  };

  const handleSkyPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    unlockFireworksAudio();
    pointerHeldRef.current = true;
    fireworks2dRef.current?.triggerClusterAtClient(e.clientX, e.clientY);
    fireworks2dRef.current?.setPointerHold(true, e.clientX, e.clientY);
    controllerRef.current?.triggerVolleyAtClient(e.clientX, e.clientY);
  };

  const handleSkyPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointerHeldRef.current) return;
    fireworks2dRef.current?.setPointerHold(true, e.clientX, e.clientY);
  };

  const handleSelectPreset = (idx: number) => {
    setWishOverride('');
    setPresetIdx(idx);
    onPresetChange?.(idx);
    unlockFireworksAudio();
    fireworks2dRef.current?.triggerPresetCelebration();
    controllerRef.current?.triggerGrandFinale();
  };

  const handleReplayFinale = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    unlockFireworksAudio();
    setHeadlineKey((k) => k + 1);
    fireworks2dRef.current?.replayShow();
    controllerRef.current?.replayChoreography();
  };

  const copyPayload = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(shareMessage);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = shareMessage;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  }, [shareMessage]);

  const handleShare = async () => {
    if (!canPerformThrottledAction('ny_share_copy')) return;
    trackEvent('bouquet_shared', {
      template_id: 'newyear2027',
      template_name: 'New Year 2027',
      method: 'share',
    });
    await copyPayload();
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: 'Happy New Year 2027 🎆',
          text: buildShareHeader(effectiveRecipient),
          url: shareUrl,
        });
      } catch {
        // User dismissed share sheet; text already copied
      }
    }
  };

  return (
    <section
      data-testid="newyear-2027-scene"
      data-paused={String(paused)}
      className={
        fullScreenReveal
          ? 'fixed inset-0 z-[82] overflow-y-auto bg-[#070709] pb-8 safe-pb'
          : 'mx-auto flex w-full max-w-5xl flex-col pb-[78px] pt-1 min-[769px]:pb-[70px]'
      }
    >
      {/* Ultra-Cinematic 3D Waterfront Pyrotechnic & Drone Light Show Stage */}
      <div
        data-testid="newyear-sky-stage"
        onPointerDown={handleSkyPointerDown}
        onPointerMove={handleSkyPointerMove}
        className={`contain-layout-paint relative order-1 w-full cursor-crosshair overflow-hidden select-none bg-[#04060c] ${
          fullScreenReveal
            ? 'h-[40dvh] min-h-[250px] max-h-[360px] shrink-0 sm:h-[46dvh] sm:max-h-[420px]'
            : viewportClassName || 'bv-stage-frame h-[44dvh] min-h-[260px] rounded-[22px] border border-white/[0.08] min-[769px]:h-[52dvh] min-[769px]:max-h-[450px]'
        }`}
      >
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="absolute inset-0 z-0 block h-full w-full"
        />
        <canvas
          ref={overlay2dRef}
          data-testid="newyear-fireworks-2d"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[5] block h-full w-full"
        />

        {/* Subtle bottom edge vignette melting seamlessly into the #09090B obsidian page */}
        {!fullScreenReveal && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-[12] h-20 bg-gradient-to-t from-[#09090B]/70 to-transparent"
          />
        )}

        {/* Clean, bold, gently zooming HAPPY NEW YEAR 2027 headline centered over fireworks */}
        <div className="pointer-events-none absolute inset-x-0 top-[28%] z-[20] flex flex-col items-center justify-center px-3 text-center min-[769px]:top-[30%]">
          {effectiveRecipient && (
            <p
              data-testid="ny-crafted-for-badge"
              className="font-editorial-italic mb-2.5 max-w-full truncate rounded-full border border-white/15 bg-[#070709]/80 px-4 py-1 text-[15px] tracking-[-0.02em] text-[#FAF7F2] sm:text-base"
            >
              Curated for {effectiveRecipient}
            </p>
          )}
          <h1
            key={headlineKey}
            data-testid="newyear-headline"
            className="animate-ny-materialize flex flex-col items-center leading-none select-none"
          >
            <span
              data-testid="newyear-headline-top"
              className="ny-subtitle-crisp text-[20px] font-black tracking-[0.22em] uppercase sm:text-[28px] min-[769px]:text-[36px]"
            >
              HAPPY NEW YEAR
            </span>
            <span className="ny-title-shadow mt-1.5 text-[52px] font-black tracking-[0.12em] text-[#FFD86B] sm:text-[72px] min-[769px]:text-[92px]">
              2027
            </span>
          </h1>
        </div>

        {/* Minimal frosted icon buttons at top corners */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between p-3 min-[769px]:p-4">
          {fullScreenReveal ? (
            <button
              type="button"
              data-testid="newyear-back-btn"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onBackToBouquets?.();
              }}
              aria-label="Back to BloomVibe"
              className="pointer-events-auto inline-flex h-9 items-center gap-1.5 rounded-full border border-white/15 bg-[#070709]/80 px-3.5 text-[13px] font-medium text-[#FAF7F2] transition-all duration-200 hover:border-white/30 hover:bg-[#070709]/95"
            >
              <span aria-hidden="true">←</span>
              <span>BloomVibe</span>
            </button>
          ) : (
            <button
              type="button"
              data-testid="newyear-replay-pill"
              aria-label="Replay fireworks show"
              title="Replay show"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={handleReplayFinale}
              className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#070709]/80 text-[#FFE599] transition-all duration-200 hover:border-[#FFE599]/50 hover:bg-[#070709]/95"
            >
              <Sparkles className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            data-testid="newyear-sound-toggle"
            aria-label={soundOn ? 'Mute fireworks sound effects' : 'Enable fireworks sound effects'}
            title={soundOn ? 'Mute sound' : 'Unmute sound'}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={handleToggleSound}
            className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#070709]/80 text-[#FAF7F2] transition-all duration-200 hover:border-white/30 hover:bg-[#070709]/95"
          >
            {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 opacity-70" />}
          </button>
        </div>
      </div>

      {/* Exact shared-link recipient layout below the 2027 stage */}
      {fullScreenReveal && (
        <div
          data-testid="ny-recipient-stack"
          className="mx-auto flex w-full max-w-xl flex-col gap-3 px-4 pt-3.5"
        >
          {/* 2nd: Primary return-gift pill button immediately below template, above the ad */}
          {onSendBackBouquet && (
            <button
              type="button"
              data-testid="ny-send-back-bouquet-btn"
              onClick={() => onSendBackBouquet()}
              className="btn-vibe btn-send-back-glow flex min-h-[48px] w-full items-center justify-center rounded-full px-5 py-2.5 text-center text-[13.5px] font-semibold leading-snug tracking-[-0.01em] sm:text-[15px]"
            >
              <span>{returnGiftButtonText}</span>
            </button>
          )}

          {/* 3rd: First real active Adsterra 320x50 banner directly below button */}
          <div data-testid="ny-recipient-primary-ad" className="w-full">
            <NewYearInlineStripAd className="my-0 w-full" active={!paused} dark />
          </div>

          {/* 4th: Recipient message card below the ad */}
          <div
            data-testid="ny-recipient-message-card"
            className="rounded-2xl border border-white/10 bg-[#121018]/80 px-4 py-3.5 text-center"
          >
            <p className="font-editorial-italic text-xl font-normal lowercase tracking-[-0.01em] text-[#f5eef1] sm:text-2xl">
              {effectiveRecipient
                ? `happy new year 2027, ${effectiveRecipient.toLowerCase()}.`
                : 'happy new year 2027.'}
            </p>
            <p className="mx-auto mt-1 max-w-lg text-xs leading-relaxed text-[#e6d7de] sm:text-sm">
              {activeMessage}
            </p>
          </div>

          {/* Replay, Share & Bookmark controls */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              data-testid="newyear-finale-btn"
              onClick={handleReplayFinale}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#FFE599]/35 bg-[#FFE599]/12 px-4 text-xs font-medium text-[#FFF6DA] transition hover:bg-[#FFE599]/20"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#FFE599]" />
              <span>{nyCopy.launchFinale}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                void handleShare();
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-4 text-xs font-medium text-white transition hover:bg-white/[0.12]"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>{copied ? nyCopy.linkCopied : nyCopy.sendBack2027}</span>
            </button>

            {isReceiverLink && (
              <button
                type="button"
                data-testid="ny-bookmark-hint-btn"
                onClick={() => setShowBookmarkTip((prev) => !prev)}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-[#f5d6ba]/25 bg-white/[0.04] px-4 text-xs font-medium text-[#f5e3cc] transition hover:border-[#f5d6ba]/50 hover:bg-white/[0.08]"
              >
                <span>Bookmark for Next Occasion ⭐</span>
              </button>
            )}
          </div>

          {isReceiverLink && showBookmarkTip && (
            <p className="text-center text-[11px] text-[#f5d6ba]/90">
              Press Ctrl+D / ⌘D (or Share → Add to Home Screen) to save BloomVibe3D for birthdays &amp; surprises.
            </p>
          )}

          {/* Second real active Adsterra 300x250 banner at the bottom */}
          <div data-testid="ny-recipient-secondary-ad" className="pt-1">
            <CodeModalMediumRectAd dark className="my-0" />
          </div>
        </div>
      )}

      {/* Single sleek pill ActionDock right below stage */}
      {!fullScreenReveal && (
        <ActionDock
          recipientName={externalRecipientName !== undefined ? externalRecipientName : localRecipientName}
          onRecipientNameChange={handleRecipientChange}
          shareUrl={shareUrl}
          shareTitle={nyCopy.shareTitle}
          shareText={activeMessage}
          analyticsId="newyear2027"
          analyticsName="New Year 2027"
          locale={locale}
          className="order-2 mt-4"
        />
      )}

      {/* 320x50 Adsterra banner cleanly separated with 24px vertical breathing room */}
      {!fullScreenReveal && (
        <NewYearInlineStripAd active={!paused} className="order-3 mt-6" />
      )}

      {/* Auto-matched wishes & tools card below inline ad */}
      {!fullScreenReveal && (
        <div
          data-testid="newyear-share-panel"
          className="contain-layout-paint bv-surface order-4 mt-6 rounded-[22px] border p-5 sm:p-7"
        >
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-editorial-italic bv-ink text-2xl font-normal tracking-[-0.02em] sm:text-3xl">
                {nyCopy.chooseWishHeading}
              </h2>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {nyCopy.presets.map((msg, idx) => {
              const selected = idx === presetIdx;
              return (
                <button
                  key={`${locale}-${idx}`}
                  type="button"
                  data-testid={`newyear-preset-${idx}`}
                  onClick={() => handleSelectPreset(idx)}
                  className={`flex min-h-[44px] items-center justify-between rounded-xl border px-3.5 py-2.5 text-start text-xs transition sm:text-sm ${
                    selected
                      ? 'bv-btn-primary border-transparent'
                      : 'bv-surface-subtle bv-ink-secondary hover:opacity-95'
                  }`}
                >
                  <span className="pe-3 font-normal">{msg}</span>
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full transition ${
                      selected ? 'bg-current' : 'bg-current opacity-30'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="newyear-see-code-btn"
              onClick={() => {
                trackEvent('code_viewed', {
                  template_id: 'newyear2027',
                  template_name: 'New Year 2027',
                });
                onOpenCodeModal?.(shareUrl, activeMessage);
              }}
              className="btn-vibe bv-btn-outline flex min-h-[38px] items-center justify-center gap-1.5 rounded-full border px-4 text-xs font-medium"
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>{nyCopy.seeCode}</span>
            </button>

            <button
              type="button"
              data-testid="newyear-preview-gift-btn"
              onClick={() => onPreviewGiftBox?.(presetIdx)}
              className="btn-vibe bv-btn-outline flex min-h-[38px] items-center justify-center gap-1.5 rounded-full border px-4 text-xs font-medium"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>{nyCopy.previewGiftBox}</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
