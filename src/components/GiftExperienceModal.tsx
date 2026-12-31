import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Send } from 'lucide-react';
import type { BloomTemplate, SharePayload } from '../types';
import { formatTemplateNumber } from '../data/templates';
import { DEFAULT_EVASION_MESSAGES } from '../data/loveNotes';
import { computeNextNoPosition } from '../utils/evasion';
import { playCelebrationChord, playEscapeBoop, startMusicBox, stopMusicBox, unlockAudio } from '../utils/audio';
import { Bouquet3DViewport } from './Bouquet3DViewport';
import { BloomingHeartTreeCanvas } from './BloomingHeartTreeCanvas';
import { MinimalOccasion3DViewport } from './MinimalOccasion3DViewport';
import { LuxuryGiftBox } from './LuxuryGiftBox';
import { triggerConfettiCelebration, triggerVibeBurst } from './ParticleBurstOverlay';
import { CodeModalMediumRectAd, NewYearInlineStripAd } from './AdsterraUnits';
import { trackEvent } from '../utils/analytics';
import { MAX_PARAM_LENGTH, sanitizeShareText } from '../utils/security';
import { sanitizeRecipientName } from '../data/seasonalHub';
import { getReturnGiftButtonText } from '../utils/visitorLocale';

interface GiftExperienceModalProps {
  template: BloomTemplate;
  payload: SharePayload;
  isYesLocked: boolean;
  skipSeal?: boolean;
  isReceiverLink?: boolean;
  sealedSubtitle?: string;
  onUnboxOverride?: () => void;
  onClose: () => void;
  onSendBack: (template: BloomTemplate) => void;
  onVibe: (event: React.MouseEvent<HTMLButtonElement>) => void;
  onReceiverStep?: (step: number) => void;
}

export function GiftExperienceModal({
  template,
  payload,
  isYesLocked,
  skipSeal = false,
  isReceiverLink = false,
  sealedSubtitle,
  onUnboxOverride,
  onClose,
  onSendBack,
  onVibe,
  onReceiverStep,
}: GiftExperienceModalProps) {
  const isUncatchable = template.kind === 'uncatchable';
  const [stage, setStage] = useState<'sealed' | 'prompt' | 'bloom'>(
    skipSeal ? 'bloom' : isReceiverLink ? 'sealed' : isUncatchable ? 'prompt' : 'sealed',
  );
  const [unboxing, setUnboxing] = useState(false);
  const [adsActive, setAdsActive] = useState(() => Boolean(skipSeal));
  const [yesAccepted, setYesAccepted] = useState(
    (skipSeal && !isReceiverLink) || !isUncatchable,
  );
  const [replayKey, setReplayKey] = useState(0);
  const [evasionAttempts, setEvasionAttempts] = useState(0);
  const [yesScale, setYesScale] = useState(1);
  const [noText, setNoText] = useState(sanitizeShareText(template.noLabel, 40) || 'No 😅');
  const [noPos, setNoPos] = useState<{ x: number; y: number } | null>(null);
  const [showBookmarkTip, setShowBookmarkTip] = useState(false);
  const unboxTimerRef = useRef<number>(0);
  const adDelayTimerRef = useRef<number>(0);

  const arenaRef = useRef<HTMLDivElement | null>(null);
  const yesBtnRef = useRef<HTMLButtonElement | null>(null);
  const noBtnRef = useRef<HTMLButtonElement | null>(null);

  const evasionLines = template.evasionMessages ?? DEFAULT_EVASION_MESSAGES;
  const customToName = sanitizeRecipientName(payload.toName);
  const recipientName = customToName || sanitizeShareText(payload.toName, 60) || 'My Love';
  const senderName = sanitizeShareText(payload.fromName, 60) || 'Someone who adores you';
  const loveMessage = sanitizeShareText(payload.message, MAX_PARAM_LENGTH) || template.defaultMessage;
  const safeHeadline = sanitizeShareText(template.headline, MAX_PARAM_LENGTH) || 'Will you be mine?';
  const safeYesLabel = sanitizeShareText(template.yesLabel, 40) || 'Yes 💖';
  const safeNoLabel = sanitizeShareText(template.noLabel, 40) || 'No 😅';
  const returnGiftButtonText = useMemo(() => getReturnGiftButtonText(), []);

  useEffect(() => {
    onReceiverStep?.(stage === 'sealed' ? 1 : stage === 'prompt' ? 2 : 3);
    if (stage === 'sealed' && !onUnboxOverride) {
      void import('../three/bouquetScene');
    }
    if (stage === 'bloom') {
      startMusicBox();
    } else {
      stopMusicBox();
    }
    return () => {
      stopMusicBox();
    };
  }, [stage, onReceiverStep]);

  const handleEscapeNo = useCallback(
    (e?: React.SyntheticEvent) => {
      if (e) {
        if ('preventDefault' in e) e.preventDefault();
        if ('stopPropagation' in e) e.stopPropagation();
      }
      unlockAudio();
      playEscapeBoop();

      const arena = arenaRef.current;
      const noBtn = noBtnRef.current;
      const yesBtn = yesBtnRef.current;
      if (!arena || !noBtn) return;

      const arenaRect = arena.getBoundingClientRect();
      const noRect = noBtn.getBoundingClientRect();
      const yesDomRect = yesBtn?.getBoundingClientRect();

      const result = computeNextNoPosition({
        containerWidth: Math.max(240, arenaRect.width),
        containerHeight: Math.max(170, arenaRect.height),
        buttonWidth: Math.min(180, noRect.width || 110),
        buttonHeight: noRect.height || 44,
        yesRect: yesDomRect
          ? {
              x: yesDomRect.left - arenaRect.left,
              y: yesDomRect.top - arenaRect.top,
              width: yesDomRect.width,
              height: yesDomRect.height,
            }
          : undefined,
        currentX: noPos?.x,
        currentY: noPos?.y,
        attempt: evasionAttempts,
        messageCount: evasionLines.length,
        edgePadding: 8,
      });

      setEvasionAttempts((prev) => prev + 1);
      setYesScale(result.yesScale);
      setNoText(evasionLines[result.messageIndex]);
      setNoPos({ x: result.x, y: result.y });
    },
    [evasionAttempts, evasionLines, noPos],
  );

  const handleAcceptYes = (e: React.MouseEvent<HTMLButtonElement>) => {
    onVibe(e);
    unlockAudio();
    playCelebrationChord();
    triggerConfettiCelebration();
    setYesAccepted(true);
    setStage('bloom');
    onReceiverStep?.(4);
  };

  const unboxingStartedRef = useRef(false);
  const sealedMountedAtRef = useRef<number>(
    typeof performance !== 'undefined' ? performance.now() : Date.now(),
  );

  const handleOpenGift = useCallback(
    (e?: React.SyntheticEvent<HTMLElement>) => {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (now - sealedMountedAtRef.current < 120) return;
      if (unboxingStartedRef.current || unboxing || stage !== 'sealed') return;
      unboxingStartedRef.current = true;
      setUnboxing(true);
      let cx = window.innerWidth / 2;
      let cy = window.innerHeight * 0.46;
      if (e && 'clientX' in e && 'clientY' in e) {
        const px = typeof e.clientX === 'number' ? e.clientX : 0;
        const py = typeof e.clientY === 'number' ? e.clientY : 0;
        if (px > 0 || py > 0) {
          cx = px;
          cy = py;
        }
      }
      unlockAudio();
      playCelebrationChord();
      triggerVibeBurst(cx, cy, 42, true);
      triggerVibeBurst(window.innerWidth / 2, window.innerHeight * 0.45, 28, true);
      triggerConfettiCelebration();
      trackEvent('gift_unboxed', {
        template_id: onUnboxOverride ? 'newyear2027' : template.id,
        template_name: onUnboxOverride ? 'New Year 2027' : template.name,
        is_receiver_link: isReceiverLink,
      });

      // Pure GPU-composited 250ms opacity/scale fade-out before switching stage & resuming 60 FPS scene
      window.clearTimeout(unboxTimerRef.current);
      unboxTimerRef.current = window.setTimeout(() => {
        if (onUnboxOverride) {
          onUnboxOverride();
          return;
        }
        setStage('bloom');
        setUnboxing(false);
        setReplayKey((k) => k + 1);
        // Defer Adsterra script injection until 300ms after box finishes opening
        window.clearTimeout(adDelayTimerRef.current);
        adDelayTimerRef.current = window.setTimeout(() => {
          setAdsActive(true);
        }, 300);
      }, 250);
    },
    [stage, unboxing, template.id, template.name, isReceiverLink, onUnboxOverride],
  );

  useEffect(() => {
    return () => {
      window.clearTimeout(unboxTimerRef.current);
      window.clearTimeout(adDelayTimerRef.current);
    };
  }, []);

  const handleReplay = (e: React.MouseEvent<HTMLButtonElement>) => {
    onVibe(e);
    setReplayKey((k) => k + 1);
    playCelebrationChord();
    onReceiverStep?.(5);
  };

  const canClose = !isYesLocked || yesAccepted;
  const replayLabel =
    template.categoryId === 'birthday-special'
      ? 'Replay Tree'
      : template.categoryId === 'cute-apology'
        ? 'Replay Heart'
        : 'Replay 6s Bloom';

  const isSealedStage = stage === 'sealed';
  const showPrewarmedBloom = isSealedStage && !onUnboxOverride;
  const activeScenePaused = isSealedStage && !unboxing;

  return (
    <>
      {isSealedStage && (
        <div
          className={`fixed inset-0 z-[85] flex cursor-pointer flex-col items-center justify-center overflow-hidden p-5 text-center select-none touch-manipulation transition-[opacity,transform] duration-[250ms] ease-out will-change-[opacity,transform] ${
            unboxing ? 'pointer-events-none scale-[1.04] opacity-0' : 'scale-100 opacity-100'
          }`}
          style={{
            background:
              'radial-gradient(ellipse 68% 58% at 50% 46%, rgba(200, 29, 37, 0.28) 0%, rgba(92, 12, 24, 0.16) 44%, #0d0910 80%), #0d0910',
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="gift-modal-title"
          data-testid="gift-box-sealed-stage"
          onPointerUp={(e) => {
            handleOpenGift(e);
          }}
          onClick={(e) => {
            handleOpenGift(e);
          }}
        >
          {/* Top bar — Back to Templates button stops propagation so it doesn't trigger unwrap */}
          <button
            type="button"
            data-testid="back-to-templates-btn"
            onPointerUp={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onVibe(e);
              onClose();
            }}
            className="btn-vibe absolute left-4 top-4 z-30 flex min-h-[36px] items-center gap-1.5 rounded-xl border border-white/14 bg-[#140d18]/85 px-3 py-1.5 text-xs font-semibold text-[#faf3f5] backdrop-blur-md hover:bg-white/16 whitespace-nowrap sm:left-6 sm:top-6"
          >
            <span aria-hidden="true">←</span>
            <span>Back to Templates</span>
          </button>

          <p className="pointer-events-none font-mono-code text-[11px] font-medium lowercase tracking-[0.22em] text-[#e6c786]/85">
            bloomvibe3d
          </p>

          <p className="pointer-events-none font-display mt-2 text-2xl font-normal lowercase tracking-[-0.02em] text-[#f7eff3] sm:text-3xl">
            made this for you.
          </p>
          {customToName ? (
            <p
              data-testid="crafted-for-badge-sealed"
              className="pointer-events-none font-editorial-italic mt-2 inline-block max-w-full truncate rounded-full border border-[#D4AF37]/35 bg-[#070709]/80 px-4 py-1 text-[15px] tracking-[-0.02em] text-[#FAF7F2] sm:text-base"
            >
              Curated for {customToName}
            </p>
          ) : null}
          {(payload.toName.trim() || payload.fromName.trim()) && (
            <p className="pointer-events-none mt-1.5 text-xs font-normal lowercase text-[#f5d6ba]/85">
              for {recipientName} · from {senderName}
            </p>
          )}

          <div className="my-3 w-full max-w-md sm:my-5">
            <LuxuryGiftBox
              primaryColor={template.palette.primary}
              secondaryColor={template.palette.secondary}
              accentColor={template.palette.accent}
              mode="interactive"
              unboxing={unboxing}
              onOpen={handleOpenGift}
              recipientName={recipientName}
            />
          </div>

          <p className="pointer-events-none mt-1 text-xs lowercase text-[#d4c3cb]/65">
            {sealedSubtitle || 'tap the box to unwrap'}
          </p>
        </div>
      )}

      {(!isSealedStage || showPrewarmedBloom) && (
        <div
          className={`fixed inset-0 z-[80] flex items-center justify-center bg-[#07040a]/92 p-3 backdrop-blur-xl sm:p-5 ${
            isSealedStage && !unboxing ? 'invisible pointer-events-none' : 'visible'
          }`}
          role="dialog"
          aria-modal={!isSealedStage}
          aria-hidden={isSealedStage && !unboxing}
          aria-labelledby="gift-modal-title"
          data-testid="gift-experience-modal"
          data-yes-locked={String(isYesLocked && !yesAccepted)}
        >
          <div className="animate-modal-3d modal-safe-h flex w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-white/14 bg-[#140d18] shadow-2xl">
        {/* Top bar — ALWAYS visible top-left Back to Templates button from second one */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5 sm:px-5 sm:py-3">
          <button
            type="button"
            data-testid="back-to-templates-btn"
            onClick={(e) => {
              onVibe(e);
              onClose();
            }}
            className="btn-vibe flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-xl border border-white/14 bg-white/8 px-3 py-1.5 text-xs font-semibold text-[#faf3f5] hover:bg-white/16 whitespace-nowrap"
          >
            <span aria-hidden="true">←</span>
            <span>Back to Templates</span>
          </button>

          <p className="font-mono-code truncate text-[11px] text-[#f5d6ba]">
            #{formatTemplateNumber(template.id)} · {template.name}
          </p>

          {!canClose && (
            <span className="hidden shrink-0 text-[11px] font-medium text-[#ff9bb5] sm:inline">
              Tap Yes to unlock
            </span>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5">

          {stage === 'prompt' && (
            <div className="flex flex-col items-center py-4 text-center">
              <p className="text-xs font-medium text-[#f5d6ba]">
                A tiny question for {recipientName}
              </p>
              <h2
                id="gift-modal-title"
                className="font-display mt-2 text-2xl font-semibold tracking-tight text-[#ffd8e2] sm:text-4xl"
              >
                {safeHeadline}
              </h2>
              <p className="mt-2 max-w-md text-sm text-[#d4c3cb]">
                {template.subtitle}
              </p>

              {/* Evasive button arena */}
              <div
                ref={arenaRef}
                data-testid="yes-lock-arena"
                className="relative mt-6 flex h-[196px] w-full items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-[#1a1120]/80 p-4"
              >
                <button
                  ref={yesBtnRef}
                  type="button"
                  data-testid="yes-lock-yes-btn"
                  onClick={handleAcceptYes}
                  style={{ transform: `scale(${yesScale})` }}
                  className="btn-vibe btn-rose-glow z-10 min-h-[50px] rounded-2xl px-8 py-3 text-base font-semibold text-white"
                >
                  {safeYesLabel}
                </button>

                <button
                  ref={noBtnRef}
                  type="button"
                  data-testid="yes-lock-no-btn"
                  onPointerEnter={handleEscapeNo}
                  onPointerDown={handleEscapeNo}
                  onTouchStart={handleEscapeNo}
                  onMouseEnter={handleEscapeNo}
                  onFocus={handleEscapeNo}
                  onClick={(e) => {
                    e.preventDefault();
                    handleEscapeNo(e);
                  }}
                  style={
                    noPos
                      ? {
                          position: 'absolute',
                          left: 0,
                          top: 0,
                          transform: `translate3d(${noPos.x}px, ${noPos.y}px, 0)`,
                          transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)',
                        }
                      : {
                          position: 'absolute',
                          right: '14px',
                          bottom: '14px',
                        }
                  }
                  className="z-20 min-h-[44px] rounded-xl border border-white/20 bg-[#2a1f32] px-4 py-2 text-xs font-medium text-[#f1e6ec] shadow-lg sm:text-sm whitespace-nowrap"
                >
                  {noText}
                </button>
              </div>

              {evasionAttempts > 0 && (
                <p className="mt-3 text-xs font-medium text-[#ff9bb5]">
                  Attempts to escape: {evasionAttempts} — nice try!
                </p>
              )}

              <div className="mt-5 w-full">
                <NewYearInlineStripAd className="my-0" active={adsActive} dark />
              </div>
            </div>
          )}

          {(stage === 'bloom' || showPrewarmedBloom) && (
            <div className="space-y-3" data-testid="recipient-bloom-layout">
              {/* 1st (Top): Active 3D/Canvas template (pre-warmed silently with paused RAF while sealed) */}
              <div data-testid="recipient-stage-slot">
                {template.categoryId === 'birthday-special' ? (
                  <BloomingHeartTreeCanvas
                    craftedForName={customToName || undefined}
                    replaySignal={replayKey}
                    paused={activeScenePaused}
                    viewportClassName="h-[38dvh] min-h-[250px] max-h-[340px] sm:h-[380px] sm:max-h-[400px]"
                  />
                ) : template.categoryId === 'cute-apology' ? (
                  <MinimalOccasion3DViewport
                    variant="sorry-orb"
                    craftedForName={customToName || undefined}
                    caption="made this for you."
                    subCaption="i messed up, let's talk"
                    replaySignal={replayKey}
                    paused={activeScenePaused}
                    viewportClassName="h-[38dvh] min-h-[250px] max-h-[340px] sm:h-[380px] sm:max-h-[400px]"
                  />
                ) : (
                  <Bouquet3DViewport
                    template={template}
                    toName={recipientName}
                    message={loveMessage}
                    fromName={senderName}
                    craftedForName={customToName || undefined}
                    replaySignal={replayKey}
                    paused={activeScenePaused}
                    initialElapsed={isReceiverLink ? 0 : 4.2}
                    viewportClassName={
                      isUncatchable && !yesAccepted
                        ? 'h-[240px] sm:h-[290px]'
                        : 'h-[38dvh] min-h-[250px] max-h-[340px] sm:h-[380px] sm:max-h-[400px]'
                    }
                    showControls
                    showDedication={false}
                  />
                )}
              </div>

              {/* 2nd (Immediately Below Template, Above the Ad): Primary return-gift pill button */}
              {isReceiverLink ? (
                <button
                  type="button"
                  data-testid="send-back-bouquet-btn"
                  onClick={(e) => {
                    onVibe(e);
                    onSendBack(template);
                  }}
                  className="btn-vibe btn-send-back-glow flex min-h-[48px] w-full items-center justify-center rounded-full px-5 py-2.5 text-center text-[13.5px] font-semibold leading-snug tracking-[-0.01em] sm:text-[15px]"
                >
                  <span>{returnGiftButtonText}</span>
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="send-back-bouquet-btn"
                  onClick={(e) => {
                    onVibe(e);
                    onSendBack(template);
                  }}
                  className="btn-vibe btn-rose-glow flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white"
                >
                  <Send className="h-4 w-4" />
                  <span>{returnGiftButtonText}</span>
                </button>
              )}

              {/* 3rd (Directly Below That Button, Visible Without Scrolling): First real active Adsterra banner (deferred 300ms after open) */}
              <div data-testid="recipient-primary-ad" className="w-full">
                <NewYearInlineStripAd className="my-0 w-full" active={adsActive} dark />
              </div>

              {/* 4th (Below the Ad): Recipient message card (or live prank question until accepted) */}
              {isUncatchable && !yesAccepted ? (
                <div
                  data-testid="live-receiver-question"
                  className="rounded-2xl border border-[#f45b84]/28 bg-[#1a1120]/85 px-4 py-3.5 text-center"
                >
                  <p className="text-[11px] font-medium text-[#f5d6ba]">
                    A question for {recipientName} while your bouquet blooms ✨
                  </p>
                  <h2
                    id="gift-modal-title"
                    className="font-display mt-1 text-xl font-semibold tracking-tight text-[#ffd8e2] sm:text-2xl"
                  >
                    {safeHeadline}
                  </h2>

                  <div
                    ref={arenaRef}
                    data-testid="yes-lock-arena"
                    className="relative mt-3 flex h-[132px] w-full items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[#120b17]/85 p-3"
                  >
                    <button
                      ref={yesBtnRef}
                      type="button"
                      data-testid="yes-lock-yes-btn"
                      onClick={handleAcceptYes}
                      style={{ transform: `scale(${yesScale})` }}
                      className="btn-vibe btn-rose-glow z-10 min-h-[46px] rounded-2xl px-7 py-2.5 text-sm font-semibold text-white sm:text-base"
                    >
                      {safeYesLabel}
                    </button>

                    <button
                      ref={noBtnRef}
                      type="button"
                      data-testid="yes-lock-no-btn"
                      onPointerEnter={handleEscapeNo}
                      onPointerDown={handleEscapeNo}
                      onTouchStart={handleEscapeNo}
                      onMouseEnter={handleEscapeNo}
                      onFocus={handleEscapeNo}
                      onClick={(e) => {
                        e.preventDefault();
                        handleEscapeNo(e);
                      }}
                      style={
                        noPos
                          ? {
                              position: 'absolute',
                              left: 0,
                              top: 0,
                              transform: `translate3d(${noPos.x}px, ${noPos.y}px, 0)`,
                              transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)',
                            }
                          : {
                              position: 'absolute',
                              right: '14px',
                              bottom: '14px',
                            }
                      }
                      className="z-20 min-h-[42px] rounded-xl border border-white/20 bg-[#2a1f32] px-4 py-2 text-xs font-medium text-[#f1e6ec] shadow-lg sm:text-sm whitespace-nowrap"
                    >
                      {noText}
                    </button>
                  </div>

                  {evasionAttempts > 0 && (
                    <p className="mt-2 text-xs font-medium text-[#ff9bb5]">
                      Attempts to escape: {evasionAttempts} — nice try!
                    </p>
                  )}
                </div>
              ) : (
                <div
                  data-testid="recipient-message-card"
                  className="rounded-2xl border border-white/10 bg-[#121018]/80 px-4 py-3.5 text-center"
                >
                  <p className="font-editorial-italic text-xl font-normal lowercase tracking-[-0.01em] text-[#f5eef1] sm:text-2xl">
                    {template.categoryId === 'birthday-special'
                      ? customToName
                        ? `happy birthday, ${customToName.toLowerCase()}.`
                        : 'happy birthday.'
                      : template.categoryId === 'cute-apology'
                        ? 'made this for you.'
                        : template.categoryId === 'miss-you'
                          ? 'same sky, different city.'
                          : customToName
                            ? `for you, ${customToName.toLowerCase()}.`
                            : 'thought of you today.'}
                  </p>
                  {loveMessage && (
                    <p className="mx-auto mt-1 max-w-lg text-xs leading-relaxed text-[#e6d7de] sm:text-sm">
                      {loveMessage}
                    </p>
                  )}
                  <p className="mt-1.5 text-xs font-normal lowercase text-[#f5d6ba]/85">
                    — {senderName.toLowerCase()}
                  </p>
                </div>
              )}

              {/* Replay & Bookmark controls below message card */}
              <div className="space-y-2" data-testid="recipient-controls">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={handleReplay}
                    className="btn-vibe inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full border border-[#f5d6ba]/25 bg-white/[0.05] px-4 py-1.5 text-xs font-medium text-[#f5d6ba] transition hover:border-[#f5d6ba]/45 hover:bg-white/[0.10]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{replayLabel}</span>
                  </button>

                  {isReceiverLink && (
                    <button
                      type="button"
                      data-testid="bookmark-hint-btn"
                      onClick={() => setShowBookmarkTip((prev) => !prev)}
                      className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-full border border-[#f5d6ba]/25 bg-white/[0.04] px-4 py-1.5 text-xs font-medium text-[#f5e3cc] transition hover:border-[#f5d6ba]/50 hover:bg-white/[0.08]"
                    >
                      <span>Bookmark for Next Occasion ⭐</span>
                    </button>
                  )}
                </div>

                {showBookmarkTip && (
                  <p
                    data-testid="bookmark-tip-text"
                    className="text-center text-[11px] text-[#f5d6ba]/90"
                  >
                    Press Ctrl+D / ⌘D (or Share → Add to Home Screen) to save BloomVibe3D for birthdays &amp; surprises.
                  </p>
                )}
              </div>

              {/* Second real active Adsterra banner at the bottom (deferred 300ms after open) */}
              <div data-testid="recipient-secondary-ad" className="pt-1">
                <CodeModalMediumRectAd dark active={adsActive} className="my-0" />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
      )}
    </>
  );
}
