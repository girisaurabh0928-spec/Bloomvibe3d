import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Code2, Copy, Eye, Share2, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { NewYearInlineStripAd } from './AdsterraUnits';
import {
  NEW_YEAR_PRESETS,
  buildNewYearShareMessage,
  buildNewYearShareUrl,
} from '../data/newYear2027';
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

interface NewYear2027SceneProps {
  initialPresetIndex?: number;
  paused?: boolean;
  onPresetChange?: (index: number) => void;
  onPreviewGiftBox?: (presetIndex: number) => void;
  onOpenCodeModal?: (shareUrl: string, message: string) => void;
  fullScreenReveal?: boolean;
  onBackToBouquets?: () => void;
}

export function NewYear2027Scene({
  initialPresetIndex = 0,
  paused = false,
  onPresetChange,
  onPreviewGiftBox,
  onOpenCodeModal,
  fullScreenReveal = false,
  onBackToBouquets,
}: NewYear2027SceneProps) {
  const [presetIdx, setPresetIdx] = useState(initialPresetIndex);
  const [copied, setCopied] = useState(false);
  const [soundOn, setSoundOn] = useState(isFireworksSoundEnabled);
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

  const activeMessage = NEW_YEAR_PRESETS[presetIdx] ?? NEW_YEAR_PRESETS[0];

  const shareUrl = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://bloomvibe3d.app';
    const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
    return buildNewYearShareUrl(origin, pathname, presetIdx);
  }, [presetIdx]);

  const shareMessage = useMemo(
    () => buildNewYearShareMessage(shareUrl, activeMessage),
    [shareUrl, activeMessage],
  );

  const whatsappUrl = useMemo(
    () => `https://wa.me/?text=${encodeURIComponent(shareMessage)}`,
    [shareMessage],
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
    setPresetIdx(idx);
    onPresetChange?.(idx);
    unlockFireworksAudio();
    fireworks2dRef.current?.triggerPresetCelebration();
    controllerRef.current?.triggerGrandFinale();
  };

  const handleReplayFinale = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    unlockFireworksAudio();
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

  const handleCopy = async () => {
    trackEvent('bouquet_shared', {
      template_id: 'newyear2027',
      template_name: 'New Year 2027',
      method: 'copy',
    });
    await copyPayload();
  };

  const handleShare = async () => {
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
          text: activeMessage,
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
          ? 'fixed inset-0 z-[82] flex flex-col bg-[#02040a] pb-[70px]'
          : 'mx-auto flex w-full max-w-7xl flex-col pb-[78px] pt-1 min-[769px]:pt-2 min-[769px]:pb-[70px]'
      }
    >
      {/* Ultra-Cinematic 3D Waterfront Pyrotechnic & Drone Light Show Stage */}
      <div
        data-testid="newyear-sky-stage"
        onPointerDown={handleSkyPointerDown}
        onPointerMove={handleSkyPointerMove}
        className={`contain-layout-paint relative order-1 w-full cursor-crosshair overflow-hidden select-none bg-[#02040a] ${
          fullScreenReveal
            ? 'flex-1'
            : 'h-[38dvh] min-h-[210px] rounded-2xl border border-[#FFE599]/18 shadow-[0_32px_90px_rgba(0,0,0,0.9)] min-[769px]:h-auto min-[769px]:min-h-[66vh] min-[769px]:rounded-3xl'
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

        {/* Crisp gold headline layered cleanly IN FRONT of z-[5] fireworks with dark outer halo & 2.4s zoom pulse */}
        <div className="pointer-events-none absolute inset-x-0 top-[26%] z-[20] flex flex-col items-center justify-center px-3 text-center min-[769px]:top-[28%]">
          <h1
            data-testid="newyear-headline"
            className="animate-ny-title-pulse flex flex-col items-center leading-none select-none"
          >
            <span
              data-testid="newyear-headline-top"
              className="ny-subtitle-crisp text-[18px] font-black tracking-[0.22em] uppercase sm:text-[26px] min-[769px]:text-[34px]"
            >
              HAPPY NEW YEAR
            </span>
            <span className="ny-title-shadow mt-1 text-[46px] font-black tracking-[0.12em] text-[#FFD86B] sm:text-[64px] min-[769px]:text-[84px]">
              2027
            </span>
          </h1>
        </div>

        {/* Top overlay bar (Back button on fullscreen reveal + floating Sound On/Off toggle icon) */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between px-3 py-2 min-[769px]:px-5 min-[769px]:py-4">
          {fullScreenReveal ? (
            <button
              type="button"
              data-testid="newyear-back-btn"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onBackToBouquets?.();
              }}
              className="pointer-events-auto inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-white/[0.16] bg-[#040812]/62 px-4 text-xs font-medium tracking-wide text-[#f5efe0] backdrop-blur-xl transition hover:border-[#FFE599]/45 hover:bg-white/[0.12]"
            >
              <span aria-hidden="true">←</span>
              <span>BloomVibe3D</span>
            </button>
          ) : (
            <button
              type="button"
              data-testid="newyear-replay-pill"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={handleReplayFinale}
              className="pointer-events-auto inline-flex min-h-[30px] items-center gap-1.5 rounded-full border border-[#FFE599]/28 bg-[#040812]/66 px-2.5 text-[10px] font-medium tracking-[0.14em] text-[#FFE599] uppercase backdrop-blur-xl transition hover:border-[#FFE599]/60 hover:bg-[#FFE599]/14 min-[769px]:min-h-[34px] min-[769px]:px-3.5 min-[769px]:tracking-[0.16em]"
            >
              <Sparkles className="h-3 w-3" />
              <span>Replay Show</span>
            </button>
          )}

          <div className="flex items-center gap-2">
            {fullScreenReveal && (
              <span className="hidden font-mono-code rounded-full border border-[#FFE599]/28 bg-[#040812]/62 px-3.5 py-1 text-[10px] tracking-[0.22em] text-[#FFE599] uppercase backdrop-blur-xl sm:inline-block">
                Grand Finale
              </span>
            )}
            <button
              type="button"
              data-testid="newyear-sound-toggle"
              aria-label={soundOn ? 'Mute fireworks sound effects' : 'Enable fireworks sound effects'}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={handleToggleSound}
              className="pointer-events-auto inline-flex min-h-[30px] items-center gap-1.5 rounded-full border border-[#FFE599]/35 bg-[#040812]/72 px-2.5 text-[11px] font-medium tracking-wide text-[#FFE599] backdrop-blur-xl transition hover:border-[#FFE599]/70 hover:bg-[#FFE599]/16 min-[769px]:min-h-[34px] min-[769px]:px-3"
            >
              {soundOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5 opacity-75" />}
              <span>{soundOn ? 'Sound On' : 'Muted'}</span>
            </button>
          </div>
        </div>

        {/* Active preset wish & tap hint resting delicately over the lower ocean reflection */}
        <div
          className={`pointer-events-none absolute inset-x-0 z-[15] flex flex-col items-center px-3 text-center min-[769px]:px-4 ${
            fullScreenReveal ? 'bottom-[74px]' : 'bottom-2 min-[769px]:bottom-5'
          }`}
        >
          <p
            data-testid="newyear-active-message"
            className="max-w-full truncate rounded-full border border-[#FFE599]/24 bg-[#040812]/64 px-3 py-1 text-[11px] font-medium tracking-[0.02em] text-[#FFF6DC] backdrop-blur-md min-[769px]:px-4 min-[769px]:py-1.5 min-[769px]:text-sm"
          >
            {activeMessage}
          </p>
          <p className="mt-1 font-mono-code text-[8px] tracking-[0.12em] text-[#dcd2bc]/78 uppercase min-[769px]:mt-2 min-[769px]:text-[10px] min-[769px]:tracking-[0.18em]">
            Tap or hold anywhere to fire Finale Volley rockets
          </p>
        </div>

        {/* Floating minimal action bar during receiver full-screen gift reveal */}
        {fullScreenReveal && (
          <div className="pointer-events-none absolute inset-x-0 bottom-4 z-20 flex flex-wrap items-center justify-center gap-2.5 px-4 safe-pb">
            <button
              type="button"
              data-testid="newyear-finale-btn"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={handleReplayFinale}
              className="pointer-events-auto inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#FFE599]/40 bg-[#FFE599]/14 px-5 text-xs font-semibold text-[#FFF6DA] backdrop-blur-xl transition hover:bg-[#FFE599]/22"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#FFE599]" />
              <span>Launch Finale</span>
            </button>

            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                void handleShare();
              }}
              className="pointer-events-auto inline-flex min-h-[42px] items-center gap-2 rounded-full border border-white/[0.18] bg-[#040812]/65 px-5 text-xs font-semibold text-white backdrop-blur-xl transition hover:bg-white/[0.14]"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>{copied ? 'Link Copied!' : 'Send Back 2027'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Glowing Primary Action Row directly below 3D card on mobile (zero black gap) */}
      {!fullScreenReveal && (
        <div
          data-testid="newyear-mobile-primary-actions"
          className="relative z-20 order-2 mt-2.5 grid grid-cols-2 gap-2.5 opacity-100 min-[769px]:hidden"
        >
          <button
            type="button"
            data-testid="newyear-mobile-share-btn"
            onClick={() => void handleShare()}
            className="btn-glow-gold flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-extrabold tracking-[-0.01em] opacity-100 transition-transform active:scale-[0.98]"
          >
            <span className="whitespace-nowrap">
              {copied ? 'Link Copied! ✨' : 'Share Surprise 🚀'}
            </span>
          </button>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="newyear-mobile-whatsapp-btn"
            onClick={() =>
              trackEvent('bouquet_shared', {
                template_id: 'newyear2027',
                template_name: 'New Year 2027',
                method: 'whatsapp',
              })
            }
            className="btn-glow-whatsapp flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-extrabold tracking-[-0.01em] opacity-100 transition-transform active:scale-[0.98]"
          >
            <span className="whitespace-nowrap">Send on WhatsApp 💬</span>
          </a>
        </div>
      )}

      {/* 320x50 Adsterra banner immediately 10px below the two glowing buttons on mobile (and below desktop controls) */}
      {!fullScreenReveal && (
        <NewYearInlineStripAd
          active={!paused}
          className="order-3 mt-[10px] min-[769px]:order-4 min-[769px]:mt-4"
        />
      )}

      {/* Remaining New Year controls right below the 320x50 bar on mobile (and right below 3D card on desktop) */}
      {!fullScreenReveal && (
        <div
          data-testid="newyear-share-panel"
          className="contain-layout-paint order-4 mt-3 rounded-3xl border border-white/[0.09] bg-[#070b14]/92 p-4 shadow-2xl backdrop-blur-xl min-[769px]:order-3 min-[769px]:mt-4 sm:p-6"
        >
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono-code text-[10px] tracking-[0.24em] text-[#FFE599]/85 uppercase">
                Zero-Typing 1-Click Share
              </p>
              <h2 className="mt-1 text-lg font-semibold tracking-[-0.02em] text-[#F8F5EE] sm:text-xl">
                Choose a New Year 2027 Wish
              </h2>
            </div>
            <p className="truncate font-mono-code text-[11px] text-[#A8A49B]">
              {shareUrl}
            </p>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {NEW_YEAR_PRESETS.map((msg, idx) => {
              const selected = idx === presetIdx;
              return (
                <button
                  key={msg}
                  type="button"
                  data-testid={`newyear-preset-${idx}`}
                  onClick={() => handleSelectPreset(idx)}
                  className={`flex min-h-[48px] items-center justify-between rounded-2xl border px-4 py-3 text-left text-sm transition ${
                    selected
                      ? 'border-[#FFE599]/60 bg-[#FFE599]/[0.1] text-[#FFF8E6] shadow-[0_0_24px_rgba(255,229,153,0.14)]'
                      : 'border-white/[0.09] bg-white/[0.025] text-[#D8D4CC] hover:border-white/22 hover:bg-white/[0.055]'
                  }`}
                >
                  <span className="pr-3 font-medium">{msg}</span>
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full transition ${
                      selected ? 'bg-[#FFE599]' : 'bg-white/15'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 min-[769px]:grid-cols-5">
            <button
              type="button"
              data-testid="newyear-copy-btn"
              onClick={() => void handleCopy()}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#FFE599]/45 bg-[linear-gradient(135deg,#FFE599_0%,#D4AC5A_100%)] px-3.5 text-xs font-semibold text-[#110e07] shadow-[0_8px_26px_rgba(255,229,153,0.2)] transition hover:brightness-105"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? 'Copied!' : 'Copy Link'}</span>
            </button>

            <button
              type="button"
              data-testid="newyear-share-btn"
              onClick={() => void handleShare()}
              className="btn-glow-gold hidden min-h-[44px] items-center justify-center gap-2 rounded-xl px-3.5 text-xs font-extrabold opacity-100 transition-transform active:scale-[0.98] min-[769px]:flex"
            >
              <Share2 className="h-4 w-4" />
              <span>Share Surprise 🚀</span>
            </button>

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
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#FFE599]/28 bg-white/[0.05] px-3.5 text-xs font-semibold text-[#FFF1BA] transition hover:border-[#FFE599]/55 hover:bg-[#FFE599]/[0.1]"
            >
              <Code2 className="h-4 w-4 text-[#FFE599]" />
              <span className="whitespace-nowrap">See Code 💻</span>
            </button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="newyear-whatsapp-btn"
              onClick={() =>
                trackEvent('bouquet_shared', {
                  template_id: 'newyear2027',
                  template_name: 'New Year 2027',
                  method: 'whatsapp',
                })
              }
              className="btn-glow-whatsapp hidden min-h-[44px] items-center justify-center gap-2 rounded-xl px-3.5 text-xs font-extrabold opacity-100 transition-transform active:scale-[0.98] min-[769px]:flex"
            >
              <span>Send on WhatsApp 💬</span>
            </a>

            <button
              type="button"
              data-testid="newyear-preview-gift-btn"
              onClick={() => onPreviewGiftBox?.(presetIdx)}
              className="col-span-2 flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#FFE599]/28 bg-[#FFE599]/[0.07] px-3.5 text-xs font-semibold text-[#FFE599] transition hover:bg-[#FFE599]/[0.14] min-[769px]:col-span-1"
            >
              <Eye className="h-4 w-4" />
              <span>Preview Gift Box</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
