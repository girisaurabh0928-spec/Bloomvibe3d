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
import { trackEvent } from '../utils/analytics';

interface NewYear2027SceneProps {
  initialPresetIndex?: number;
  onPresetChange?: (index: number) => void;
  onPreviewGiftBox?: (presetIndex: number) => void;
  onOpenCodeModal?: (shareUrl: string, message: string) => void;
  fullScreenReveal?: boolean;
  onBackToBouquets?: () => void;
}

export function NewYear2027Scene({
  initialPresetIndex = 0,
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
  const controllerRef = useRef<NewYearDroneController | null>(null);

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
    if (!canvas) return;

    const controller = createNewYear2027DroneScene(canvas, {
      onFlareWhistle: () => playFlareWhistle(),
      onDetonation: () => playGrandDetonation(),
      onLaunch: () => playFireworkLaunch(),
      onBoom: (intensity) => playFireworkBoom(intensity),
      onGrandVolley: () => playGrandVolleyChime(),
    });
    controllerRef.current = controller;

    return () => {
      controllerRef.current = null;
      controller.dispose();
    };
  }, []);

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
    controllerRef.current?.triggerVolleyAtClient(e.clientX, e.clientY);
  };

  const handleSelectPreset = (idx: number) => {
    setPresetIdx(idx);
    onPresetChange?.(idx);
    unlockFireworksAudio();
    controllerRef.current?.triggerGrandFinale();
  };

  const handleReplayFinale = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    unlockFireworksAudio();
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
      className={
        fullScreenReveal
          ? 'fixed inset-0 z-[82] flex flex-col bg-[#02040a] pb-[70px]'
          : 'mx-auto w-full max-w-7xl space-y-4 pb-[70px] pt-2'
      }
    >
      {/* Ultra-Cinematic 3D Waterfront Pyrotechnic & Drone Light Show Stage */}
      <div
        data-testid="newyear-sky-stage"
        onPointerDown={handleSkyPointerDown}
        className={`relative w-full cursor-crosshair overflow-hidden select-none bg-[#02040a] ${
          fullScreenReveal
            ? 'flex-1'
            : 'min-h-[62vh] rounded-3xl border border-[#FFE599]/18 shadow-[0_32px_90px_rgba(0,0,0,0.9)] sm:min-h-[68vh]'
        }`}
      >
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="absolute inset-0 block h-full w-full"
        />

        {/* Accessible screen-reader headline matching 3D drone swarm formation */}
        <h1 data-testid="newyear-headline" className="sr-only">
          HAPPY NEW YEAR 2027
        </h1>

        {/* Top overlay bar (Back button on fullscreen reveal + floating Sound On/Off toggle icon) */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between px-4 py-4 sm:px-5">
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
              className="pointer-events-auto inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#FFE599]/28 bg-[#040812]/66 px-3.5 text-[10px] font-medium tracking-[0.16em] text-[#FFE599] uppercase backdrop-blur-xl transition hover:border-[#FFE599]/60 hover:bg-[#FFE599]/14"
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
              className="pointer-events-auto inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#FFE599]/35 bg-[#040812]/72 px-3 text-[11px] font-medium tracking-wide text-[#FFE599] backdrop-blur-xl transition hover:border-[#FFE599]/70 hover:bg-[#FFE599]/16"
            >
              {soundOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5 opacity-75" />}
              <span>{soundOn ? 'Sound On' : 'Muted'}</span>
            </button>
          </div>
        </div>

        {/* Active preset wish & tap hint resting delicately over the lower ocean reflection */}
        <div
          className={`pointer-events-none absolute inset-x-0 z-10 flex flex-col items-center px-4 text-center ${
            fullScreenReveal ? 'bottom-[74px]' : 'bottom-4 sm:bottom-5'
          }`}
        >
          <p
            data-testid="newyear-active-message"
            className="rounded-full border border-[#FFE599]/24 bg-[#040812]/64 px-4 py-1.5 text-xs font-medium tracking-[0.02em] text-[#FFF6DC] backdrop-blur-md sm:text-sm"
          >
            {activeMessage}
          </p>
          <p className="mt-2 font-mono-code text-[9.5px] tracking-[0.18em] text-[#dcd2bc]/78 uppercase sm:text-[10px]">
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

      {/* Zero-Typing 1-Click Preset Messages & Gift Box Share Controls */}
      {!fullScreenReveal && (
        <div
          data-testid="newyear-share-panel"
          className="rounded-3xl border border-white/[0.09] bg-[#070b14]/92 p-5 shadow-2xl backdrop-blur-xl sm:p-6"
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

          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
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
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/[0.14] bg-white/[0.06] px-3.5 text-xs font-semibold text-[#F8F5EE] transition hover:bg-white/[0.12]"
            >
              <Share2 className="h-4 w-4 text-[#FFE599]" />
              <span>Share</span>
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
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#25d366]/35 bg-[#25d366]/12 px-3.5 text-xs font-semibold text-[#A7F3C2] transition hover:bg-[#25d366]/20"
            >
              <span>WhatsApp</span>
            </a>

            <button
              type="button"
              data-testid="newyear-preview-gift-btn"
              onClick={() => onPreviewGiftBox?.(presetIdx)}
              className="col-span-2 flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#FFE599]/28 bg-[#FFE599]/[0.07] px-3.5 text-xs font-semibold text-[#FFE599] transition hover:bg-[#FFE599]/[0.14] sm:col-span-1"
            >
              <Eye className="h-4 w-4" />
              <span>Preview Gift Box</span>
            </button>
          </div>

          <NewYearInlineStripAd />
        </div>
      )}
    </section>
  );
}
