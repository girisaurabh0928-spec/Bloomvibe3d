import { useCallback, useEffect, useRef, useState } from 'react';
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
import { AdSlot } from './AdSlot';
import { trackEvent } from '../utils/analytics';
import { MAX_PARAM_LENGTH, sanitizeShareText } from '../utils/security';
import { sanitizeRecipientName } from '../data/seasonalHub';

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
  const [yesAccepted, setYesAccepted] = useState(
    (skipSeal && !isReceiverLink) || !isUncatchable,
  );
  const [replayKey, setReplayKey] = useState(0);
  const [evasionAttempts, setEvasionAttempts] = useState(0);
  const [yesScale, setYesScale] = useState(1);
  const [noText, setNoText] = useState(sanitizeShareText(template.noLabel, 40) || 'No 😅');
  const [noPos, setNoPos] = useState<{ x: number; y: number } | null>(null);
  const [showBookmarkTip, setShowBookmarkTip] = useState(false);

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

  const handleOpenGift = useCallback(
    (e?: React.SyntheticEvent<HTMLElement>) => {
      if (unboxingStartedRef.current || unboxing || stage !== 'sealed') return;
      unboxingStartedRef.current = true;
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
      if (onUnboxOverride) {
        onUnboxOverride();
        return;
      }
      setStage('bloom');
      setUnboxing(false);
    },
    [stage, unboxing, template.id, template.name, isReceiverLink, onUnboxOverride],
  );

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

  if (stage === 'sealed') {
    return (
      <div
        className="fixed inset-0 z-[85] flex cursor-pointer flex-col items-center justify-center overflow-hidden p-5 text-center select-none"
        style={{
          background:
            'radial-gradient(ellipse 68% 58% at 50% 46%, rgba(200, 29, 37, 0.28) 0%, rgba(92, 12, 24, 0.16) 44%, #0d0910 80%), #0d0910',
        }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="gift-modal-title"
        data-testid="gift-box-sealed-stage"
        onPointerDown={(e) => {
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
          onPointerDown={(e) => e.stopPropagation()}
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

        <p className="font-mono-code text-[11px] font-medium lowercase tracking-[0.22em] text-[#e6c786]/85">
          bloomvibe3d
        </p>

        <p className="font-display mt-2 text-2xl font-normal lowercase tracking-[-0.02em] text-[#f7eff3] sm:text-3xl">
          made this for you.
        </p>
        {customToName ? (
          <p
            data-testid="crafted-for-badge-sealed"
            className="badge-crafted-gold mt-2 inline-block max-w-full truncate rounded-full px-4 py-1 text-xs font-medium lowercase sm:text-sm"
          >
            crafted for {customToName}
          </p>
        ) : null}
        {(payload.toName.trim() || payload.fromName.trim()) && (
          <p className="mt-1.5 text-xs font-normal lowercase text-[#f5d6ba]/85">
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
          />
        </div>

        <h2
          id="gift-modal-title"
          className="font-display text-lg font-normal lowercase tracking-tight text-white/92 sm:text-xl"
        >
          {unboxing
            ? 'opening...'
            : sealedSubtitle || 'tap anywhere to open'}
        </h2>
        <p className="mt-1.5 text-xs lowercase text-[#d4c3cb]/72">
          tap the box to unwrap
        </p>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#07040a]/92 p-3 backdrop-blur-xl sm:p-5"
      role="dialog"
      aria-modal="true"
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

        <div className="flex-1 overflow-y-auto p-5 sm:p-6">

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

              <div className="mt-6 w-full">
                <AdSlot slotNumber={10} compact />
              </div>
            </div>
          )}

          {stage === 'bloom' && (
            <div className="space-y-3.5">
              {template.categoryId === 'birthday-special' ? (
                <BloomingHeartTreeCanvas
                  craftedForName={customToName || undefined}
                  replaySignal={replayKey}
                  viewportClassName="h-[360px] sm:h-[430px]"
                />
              ) : template.categoryId === 'cute-apology' ? (
                <MinimalOccasion3DViewport
                  variant="sorry-orb"
                  craftedForName={customToName || undefined}
                  caption="made this for you."
                  subCaption="i messed up, let's talk"
                  replaySignal={replayKey}
                  viewportClassName="h-[360px] sm:h-[430px]"
                />
              ) : (
                <Bouquet3DViewport
                  template={template}
                  toName={recipientName}
                  message={loveMessage}
                  fromName={senderName}
                  craftedForName={customToName || undefined}
                  replaySignal={replayKey}
                  initialElapsed={isReceiverLink ? 0 : 4.2}
                  viewportClassName={
                    isUncatchable && !yesAccepted
                      ? 'h-[260px] sm:h-[310px]'
                      : 'h-[360px] sm:h-[430px]'
                  }
                  showControls
                  showDedication={false}
                />
              )}

              {/* Live simultaneous Yes/No prank question paired directly below the slowly blooming 3D bouquet */}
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
                <div className="rounded-2xl border border-white/8 bg-[#121018]/75 px-4 py-3.5 text-center">
                  <p className="font-display text-lg font-normal lowercase tracking-[-0.01em] text-[#f5eef1] sm:text-xl">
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

              {isReceiverLink ? (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    data-testid="send-back-bouquet-btn"
                    onClick={(e) => {
                      onVibe(e);
                      onSendBack(template);
                    }}
                    className="btn-vibe btn-send-back-glow flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold tracking-[-0.01em] sm:text-base"
                  >
                    <span>🌹 Send a Free 3D Bouquet Back</span>
                  </button>

                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={handleReplay}
                      className="btn-vibe btn-code-glow inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-medium text-[#f5d6ba]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{replayLabel}</span>
                    </button>

                    <button
                      type="button"
                      data-testid="bookmark-hint-btn"
                      onClick={() => setShowBookmarkTip((prev) => !prev)}
                      className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-[#f5d6ba]/25 bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-[#f5e3cc] transition hover:border-[#f5d6ba]/50 hover:bg-white/[0.08]"
                    >
                      <span>Bookmark for Next Occasion ⭐</span>
                    </button>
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
              ) : (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={handleReplay}
                    className="btn-vibe btn-code-glow flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-[#f5d6ba]"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>{replayLabel}</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      onVibe(e);
                      onSendBack(template);
                    }}
                    className="btn-vibe btn-rose-glow flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
                  >
                    <Send className="h-4 w-4" />
                    <span>Send One Back</span>
                  </button>
                </div>
              )}

              <AdSlot slotNumber={10} compact />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
