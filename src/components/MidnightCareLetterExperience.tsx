import { useEffect, useMemo, useState } from 'react';
import { Heart, Mail, MailOpen, X } from 'lucide-react';
import { MinimalOccasion3DViewport } from './MinimalOccasion3DViewport';
import { ActionDock } from './ActionDock';
import { NewYearInlineStripAd } from './AdsterraUnits';
import {
  CARE_NOTE_PRESETS,
  DEFAULT_CARE_NOTE_MESSAGE,
  buildCareNoteShareUrl,
} from '../data/careNote';
import {
  MAX_CARE_NOTE_LENGTH,
  sanitizeCareNote,
  sanitizeCareNoteInput,
} from '../utils/security';
import { sanitizeRecipientName } from '../data/seasonalHub';

interface MidnightCareLetterExperienceProps {
  recipientName: string;
  onRecipientNameChange: (raw: string) => void;
  noteMessage: string;
  onNoteMessageChange: (next: string) => void;
  autoOpenOnLoad?: boolean;
  paused?: boolean;
  onFirstFrameReady?: () => void;
  onTriggerVibe?: (event?: React.MouseEvent<HTMLElement>, pitch?: number) => void;
}

/**
 * Interactive USA-style Digital Care Letter & Wax-Sealed Envelope experience layered
 * over the Midnight Note starry-rain 3D glass heart orb.
 */
export function MidnightCareLetterExperience({
  recipientName,
  onRecipientNameChange,
  noteMessage,
  onNoteMessageChange,
  autoOpenOnLoad = false,
  paused = false,
  onFirstFrameReady,
  onTriggerVibe,
}: MidnightCareLetterExperienceProps) {
  const [letterOpen, setLetterOpen] = useState(false);

  // Auto-open the wax-sealed envelope after 1.2s when opened via a shared ?note= link
  useEffect(() => {
    if (!autoOpenOnLoad) return undefined;
    const timer = window.setTimeout(() => {
      setLetterOpen(true);
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [autoOpenOnLoad]);

  const cleanRecipient = useMemo(() => sanitizeRecipientName(recipientName), [recipientName]);
  const effectiveMessage = useMemo(() => {
    const clean = sanitizeCareNote(noteMessage);
    return clean || DEFAULT_CARE_NOTE_MESSAGE;
  }, [noteMessage]);

  const shareUrl = useMemo(() => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://bloomvibe3d.app';
    return buildCareNoteShareUrl(origin, effectiveMessage, cleanRecipient);
  }, [effectiveMessage, cleanRecipient]);

  const handleToggleEnvelope = (e: React.MouseEvent<HTMLButtonElement>) => {
    onTriggerVibe?.(e, letterOpen ? 0.94 : 1.06);
    setLetterOpen((open) => !open);
  };

  const handleSelectPreset = (message: string, e: React.MouseEvent<HTMLButtonElement>) => {
    onTriggerVibe?.(e, 1.02);
    onNoteMessageChange(message);
    setLetterOpen(true);
  };

  const handleEditorChange = (raw: string) => {
    onNoteMessageChange(sanitizeCareNoteInput(raw));
  };

  return (
    <div data-testid="midnight-care-letter-experience" className="contents">
      {/* Dark midnight-blue starry rain glass heart stage + tactile wax-sealed envelope */}
      <div className="relative w-full">
        <MinimalOccasion3DViewport
          variant="sorry-orb"
          craftedForName={cleanRecipient || undefined}
          caption="made this for you."
          subCaption=""
          hideBottomCaption
          paused={paused}
          onFirstFrameReady={onFirstFrameReady}
          viewportClassName="h-[56dvh] min-h-[380px] sm:h-[62dvh] sm:min-h-[440px]"
        />

        {/* Soft bottom vignette anchoring the vellum envelope inside the starry midnight sky */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-44 rounded-b-[20px] bg-gradient-to-t from-[#040812]/90 via-[#040812]/45 to-transparent"
        />

        {/* Unfolding warm ivory-parchment letter card sliding smoothly up from the envelope */}
        <div
          data-testid="care-letter-card"
          aria-hidden={!letterOpen}
          className={`absolute inset-x-4 bottom-8 z-30 mx-auto max-w-[440px] transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] sm:inset-x-0 sm:bottom-10 ${
            letterOpen
              ? 'pointer-events-auto translate-y-0 scale-100 opacity-100'
              : 'pointer-events-none translate-y-12 scale-95 opacity-0'
          }`}
        >
          <div className="relative overflow-hidden rounded-[18px] border border-[#E7DDD0] bg-[#FAF5EE] px-5 py-4 text-[#1C1917] shadow-[0_24px_60px_rgba(2,4,10,0.68)] ring-1 ring-inset ring-[#D6C8B8]/70 sm:px-6 sm:py-5">
            <button
              type="button"
              data-testid="care-letter-close-btn"
              onClick={handleToggleEnvelope}
              aria-label="Fold letter back into envelope"
              className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full border border-[#E5DACB] bg-white/75 text-[#57534E] transition hover:bg-white hover:text-[#1C1917]"
            >
              <X className="h-3.5 w-3.5" />
            </button>

            <p
              data-testid="care-letter-salutation"
              className="font-editorial-italic pr-6 text-[22px] leading-tight text-[#1C1917] sm:text-[24px]"
            >
              for {cleanRecipient || 'you'},
            </p>
            <div className="my-2 h-px w-10 bg-[#BE123C]/45" aria-hidden="true" />

            <p
              data-testid="care-letter-body"
              className="font-editorial-italic max-h-[140px] overflow-y-auto whitespace-pre-wrap text-[17px] leading-[1.42] text-[#292524] sm:text-[19px]"
            >
              {effectiveMessage}
            </p>

            <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#E5DACB]/80 pt-2.5">
              <span className="font-mono-code text-[10px] tracking-[0.12em] text-[#78716C] lowercase">
                sent with care
              </span>
              <button
                type="button"
                onClick={handleToggleEnvelope}
                className="text-[11px] font-medium text-[#57534E] underline decoration-[#D6C8B8] underline-offset-4 transition hover:text-[#1C1917]"
              >
                fold letter
              </button>
            </div>
          </div>
        </div>

        {/* Sleek tactile midnight-vellum envelope with soft silver/rose wax seal */}
        <div className="pointer-events-none absolute inset-x-0 bottom-5 z-20 flex flex-col items-center px-4">
          <button
            type="button"
            data-testid="wax-seal-envelope-btn"
            aria-expanded={letterOpen}
            aria-label={letterOpen ? 'Fold care letter' : 'Tap to open letter'}
            onClick={handleToggleEnvelope}
            className="pointer-events-auto group relative h-[96px] w-[196px] cursor-pointer rounded-[12px] border border-white/15 bg-gradient-to-b from-[#1A202D] to-[#0E121A] shadow-[0_16px_42px_rgba(2,4,10,0.72)] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E7CED4]/70 [perspective:900px]"
          >
            {/* Subtle envelope pocket V-crease lines */}
            <svg
              aria-hidden="true"
              viewBox="0 0 196 96"
              className="pointer-events-none absolute inset-0 h-full w-full rounded-[12px]"
            >
              <path
                d="M2 94 L98 46 L194 94"
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="1"
              />
              <path
                d="M2 2 L98 54 L194 2"
                fill="rgba(255,255,255,0.025)"
                stroke="rgba(255,255,255,0.07)"
                strokeWidth="1"
              />
            </svg>

            {/* CSS 3D hinged triangular envelope flap */}
            <div
              className={`pointer-events-none absolute inset-x-0 top-0 h-[56px] origin-top transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] [transform-style:preserve-3d] ${
                letterOpen ? '[transform:rotateX(-178deg)]' : '[transform:rotateX(0deg)]'
              }`}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 196 56"
                className="h-full w-full drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)]"
              >
                <path
                  d="M2 2 Q98 4 194 2 L102 52 Q98 55 94 52 Z"
                  fill="#1D2433"
                  stroke="rgba(255,255,255,0.16)"
                  strokeWidth="1"
                />
              </svg>
            </div>

            {/* Soft silver / dusty-rose wax seal centered over the flap */}
            <span
              className={`pointer-events-none absolute left-1/2 top-[44px] z-10 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[#F3DFE4]/55 shadow-[0_6px_18px_rgba(185,132,146,0.42),inset_0_2px_4px_rgba(255,255,255,0.48)] transition-all duration-500 ${
                letterOpen
                  ? 'scale-75 opacity-0'
                  : 'scale-100 opacity-100 group-hover:scale-105'
              } bg-[radial-gradient(circle_at_35%_30%,#F2DCE1_0%,#C89AA6_52%,#8E6270_100%)]`}
            >
              <Heart className="h-3.5 w-3.5 fill-[#FFF5F7]/90 text-[#FFF5F7]" />
            </span>

            {/* Subtle envelope prompt inside bottom edge */}
            <span className="font-mono-code pointer-events-none absolute inset-x-0 bottom-2 text-center text-[9px] tracking-[0.14em] text-white/65 lowercase">
              {letterOpen ? 'letter open' : 'tap to open letter'}
            </span>
          </button>
        </div>
      </div>

      {/* Recipient Name & One-Tap Share Dock (encodes ?note=...&to=...) */}
      <ActionDock
        recipientName={recipientName}
        onRecipientNameChange={onRecipientNameChange}
        shareUrl={shareUrl}
        shareTitle={cleanRecipient ? `a midnight note for ${cleanRecipient}` : 'a midnight note'}
        shareText={effectiveMessage}
        analyticsId="sorry-3d-rose"
        analyticsName="Midnight Note Care Letter"
        className="mt-5"
      />

      {/* Dark-Glass Custom Letter Editor & 3 USA-Style Emotional Care Presets */}
      <div
        data-testid="care-letter-editor"
        className="bv-surface mx-auto mt-4 w-full max-w-2xl rounded-[20px] border p-4 sm:p-6"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-editorial-italic bv-ink text-2xl font-normal tracking-[-0.01em] sm:text-3xl">
            Write a care letter
          </h2>
          <span
            data-testid="care-letter-char-count"
            className="font-mono-code bv-ink-muted text-[11px] tabular-nums"
          >
            {noteMessage.length} / {MAX_CARE_NOTE_LENGTH}
          </span>
        </div>

        <label htmlFor="care-letter-textarea" className="sr-only">
          Custom emotional care letter message
        </label>
        <textarea
          id="care-letter-textarea"
          data-testid="care-letter-textarea"
          rows={3}
          maxLength={MAX_CARE_NOTE_LENGTH}
          value={noteMessage}
          onChange={(e) => handleEditorChange(e.target.value)}
          placeholder="Write something honest, warm, or reassuring..."
          className="bv-surface-subtle bv-input mt-3 w-full resize-none rounded-2xl border px-4 py-3 text-sm leading-relaxed outline-none focus:border-white/25"
        />

        {/* 3 One-Tap USA-Style Emotional Care Presets */}
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Care letter presets">
          {CARE_NOTE_PRESETS.map((preset) => {
            const selected = effectiveMessage === preset.message;
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`care-preset-${preset.id}`}
                onClick={(e) => handleSelectPreset(preset.message, e)}
                className={`btn-vibe min-h-[34px] rounded-full border px-3.5 text-xs font-medium transition ${
                  selected
                    ? 'bv-btn-primary border-transparent'
                    : 'bv-btn-outline'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-3.5">
          <p className="bv-ink-muted truncate font-mono-code max-w-full text-[11px] sm:max-w-[380px]">
            {shareUrl}
          </p>
          <button
            type="button"
            data-testid="care-preview-toggle-btn"
            onClick={handleToggleEnvelope}
            className="btn-vibe bv-btn-outline inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium"
          >
            {letterOpen ? (
              <>
                <MailOpen className="h-3.5 w-3.5" />
                <span>Fold Letter</span>
              </>
            ) : (
              <>
                <Mail className="h-3.5 w-3.5" />
                <span>Open Letter</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Active 320x50 Adsterra banner cleanly visible directly below letter controls */}
      <NewYearInlineStripAd active={!paused} className="mx-auto mt-4 w-full max-w-2xl" />
    </div>
  );
}
