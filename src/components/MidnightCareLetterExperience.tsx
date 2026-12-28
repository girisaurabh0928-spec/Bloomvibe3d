import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Heart, RotateCcw } from 'lucide-react';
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
import { TRANSLATIONS, type LocaleCode } from '../i18n/translations';

interface MidnightCareLetterExperienceProps {
  recipientName: string;
  onRecipientNameChange: (raw: string) => void;
  noteMessage: string;
  onNoteMessageChange: (next: string) => void;
  autoOpenOnLoad?: boolean;
  locale?: LocaleCode;
  paused?: boolean;
  onFirstFrameReady?: () => void;
  onTriggerVibe?: (event?: React.MouseEvent<HTMLElement>, pitch?: number) => void;
}

type RevealPhase = 'sealed' | 'unsealing' | 'flap' | 'revealed';

interface DustMote {
  id: number;
  left: string;
  top: string;
  size: number;
  opacity: number;
  duration: string;
  delay: string;
  driftX: string;
}

const GOLD_DUST_MOTES: readonly DustMote[] = [
  { id: 1, left: '8%', top: '76%', size: 2.5, opacity: 0.42, duration: '11s', delay: '0s', driftX: '14px' },
  { id: 2, left: '16%', top: '34%', size: 3.5, opacity: 0.3, duration: '13s', delay: '-3s', driftX: '-10px' },
  { id: 3, left: '24%', top: '88%', size: 2, opacity: 0.38, duration: '9.5s', delay: '-5s', driftX: '16px' },
  { id: 4, left: '31%', top: '20%', size: 4, opacity: 0.2, duration: '14s', delay: '-1.5s', driftX: '8px' },
  { id: 5, left: '42%', top: '68%', size: 2.5, opacity: 0.36, duration: '10.5s', delay: '-6s', driftX: '-12px' },
  { id: 6, left: '53%', top: '16%', size: 3, opacity: 0.26, duration: '12.5s', delay: '-2s', driftX: '10px' },
  { id: 7, left: '62%', top: '82%', size: 3.5, opacity: 0.34, duration: '11.5s', delay: '-4.2s', driftX: '-14px' },
  { id: 8, left: '71%', top: '28%', size: 2, opacity: 0.4, duration: '9.8s', delay: '-7s', driftX: '12px' },
  { id: 9, left: '79%', top: '64%', size: 4.5, opacity: 0.18, duration: '15s', delay: '-3.6s', driftX: '-8px' },
  { id: 10, left: '88%', top: '42%', size: 2.5, opacity: 0.35, duration: '10.8s', delay: '-1.2s', driftX: '-12px' },
  { id: 11, left: '93%', top: '80%', size: 3, opacity: 0.3, duration: '12s', delay: '-5.5s', driftX: '-10px' },
  { id: 12, left: '12%', top: '56%', size: 4.5, opacity: 0.16, duration: '16s', delay: '-8s', driftX: '15px' },
  { id: 13, left: '47%', top: '90%', size: 2, opacity: 0.38, duration: '10s', delay: '-2.5s', driftX: '6px' },
  { id: 14, left: '66%', top: '48%', size: 2.5, opacity: 0.28, duration: '13.5s', delay: '-6.8s', driftX: '11px' },
  { id: 15, left: '84%', top: '18%', size: 3, opacity: 0.25, duration: '14.5s', delay: '-4s', driftX: '-9px' },
  { id: 16, left: '28%', top: '48%', size: 2, opacity: 0.32, duration: '11.2s', delay: '-9s', driftX: '9px' },
  { id: 17, left: '75%', top: '89%', size: 2.5, opacity: 0.36, duration: '10.2s', delay: '-0.8s', driftX: '-13px' },
  { id: 18, left: '36%', top: '12%', size: 2.5, opacity: 0.28, duration: '12.8s', delay: '-4.8s', driftX: '10px' },
];

/**
 * Tactile New York / Silicon Valley boutique digital letter experience set on a
 * radial velvet wine-obsidian canvas with blush-ivory cotton paper, embossed gold
 * wax seal, automatic 0.4s 3D opening choreography, and word-by-word reveal.
 */
export function MidnightCareLetterExperience({
  recipientName,
  onRecipientNameChange,
  noteMessage,
  onNoteMessageChange,
  locale = 'en',
  paused = false,
  onFirstFrameReady,
  onTriggerVibe,
}: MidnightCareLetterExperienceProps) {
  const [phase, setPhase] = useState<RevealPhase>('sealed');
  const [sequenceKey, setSequenceKey] = useState(0);
  const timersRef = useRef<number[]>([]);
  const onReadyRef = useRef(onFirstFrameReady);
  onReadyRef.current = onFirstFrameReady;

  const clearSequenceTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  // Report ready immediately since the cotton-paper letter stage uses zero WebGL blocking assets
  useEffect(() => {
    onReadyRef.current?.();
  }, []);

  // Automatic 0.4s cinematic reveal: dissolve seal -> fold 3D flap -> glide lined parchment upward
  useEffect(() => {
    clearSequenceTimers();
    setPhase('sealed');

    const t1 = window.setTimeout(() => setPhase('unsealing'), 400);
    const t2 = window.setTimeout(() => setPhase('flap'), 860);
    const t3 = window.setTimeout(() => setPhase('revealed'), 1320);

    timersRef.current = [t1, t2, t3];
    return clearSequenceTimers;
  }, [sequenceKey, clearSequenceTimers]);

  const handleReplay = (e?: React.MouseEvent<HTMLElement>) => {
    onTriggerVibe?.(e, 1.04);
    setSequenceKey((prev) => prev + 1);
  };

  const careCopy = TRANSLATIONS[locale].careLetter;
  const cleanRecipient = useMemo(() => sanitizeRecipientName(recipientName), [recipientName]);
  const embossedRecipient = cleanRecipient || careCopy.forYouFallback;
  const salutationName = cleanRecipient || careCopy.salutationYou;

  const effectiveMessage = useMemo(() => {
    const clean = sanitizeCareNote(noteMessage);
    return clean || careCopy.defaultMessage || DEFAULT_CARE_NOTE_MESSAGE;
  }, [noteMessage, careCopy.defaultMessage]);

  const messageWords = useMemo(
    () =>
      effectiveMessage
        .split(/(\s+)/)
        .filter((token) => token.length > 0),
    [effectiveMessage],
  );

  // Track exact non-whitespace word count so the signature fades in gracefully after the last word
  const totalAnimatedWords = useMemo(
    () => messageWords.filter((token) => token.trim().length > 0).length,
    [messageWords],
  );

  const shareUrl = useMemo(() => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://bloomvibe3d.app';
    return buildCareNoteShareUrl(origin, effectiveMessage, cleanRecipient);
  }, [effectiveMessage, cleanRecipient]);

  const handleSelectPreset = (message: string, e: React.MouseEvent<HTMLButtonElement>) => {
    onTriggerVibe?.(e, 1.02);
    onNoteMessageChange(message);
    setSequenceKey((prev) => prev + 1);
  };

  const handleEditorChange = (raw: string) => {
    onNoteMessageChange(sanitizeCareNoteInput(raw));
  };

  const flapOpen = phase === 'flap' || phase === 'revealed';
  const letterRevealed = phase === 'revealed';
  const sealDissolved = phase !== 'sealed';

  return (
    <div data-testid="midnight-care-letter-experience" className="contents">
      {/* Velvet Wine-Obsidian Stage (#2D0E1E -> #14060D) with Floating Champagne-Gold Dust */}
      <div
        data-testid="velvet-letter-stage"
        className="note-wine-stage relative mx-auto h-[570px] w-full overflow-hidden rounded-[24px] border border-[#E8CFAF]/20 shadow-[0_28px_80px_rgba(7,1,4,0.65)] sm:h-[610px]"
      >
        {/* Ultra-subtle radial warm halo centered behind the rising parchment */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 56% 48% at 50% 42%, rgba(223, 186, 132, 0.11) 0%, rgba(110, 34, 62, 0.14) 48%, transparent 78%)',
          }}
        />

        {/* Gentle floating warm champagne-gold bokeh dust */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {GOLD_DUST_MOTES.map((mote) => (
            <span
              key={mote.id}
              className="animate-gold-dust absolute rounded-full bg-[#F1D59F]"
              style={{
                left: mote.left,
                top: mote.top,
                width: `${mote.size}px`,
                height: `${mote.size}px`,
                boxShadow: `0 0 ${mote.size * 3.5}px rgba(241, 213, 159, 0.65)`,
                '--dust-opacity': String(mote.opacity),
                '--dust-duration': mote.duration,
                '--dust-delay': mote.delay,
                '--dust-drift-x': mote.driftX,
              } as React.CSSProperties}
            />
          ))}
        </div>

        {/* Quiet top-left whisper label + top-right frosted Replay button */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-40 flex items-center justify-between px-4 py-3.5 sm:px-6 sm:py-4">
          <span className="font-mono-code text-[10px] tracking-[0.14em] text-[#E9D1BC]/70 lowercase sm:text-[11px]">
            {cleanRecipient
              ? `${careCopy.privateNotePrefix} ${cleanRecipient}`
              : careCopy.privateNoteBrand}
          </span>

          <button
            type="button"
            data-testid="care-letter-replay-btn"
            onClick={handleReplay}
            aria-label={careCopy.replayReveal}
            className="pointer-events-auto inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-[#E8CFAF]/25 bg-[#1D0813]/65 px-3 text-[11px] font-medium text-[#F7ECE3] backdrop-blur-md transition duration-200 hover:border-[#E8CFAF]/45 hover:bg-[#2D0E1E]/85 active:scale-[0.97]"
          >
            <RotateCcw className="h-3 w-3 text-[#E4C17A]" />
            <span>{careCopy.replay}</span>
          </button>
        </div>

        {/* Physical Multi-Layered Blush-Ivory Cotton Envelope & Rising Gold-Trimmed Parchment */}
        <div dir="ltr" className="absolute inset-x-0 bottom-7 flex justify-center px-3 sm:bottom-9 sm:px-6">
          <div className="relative h-[190px] w-full max-w-[344px] [perspective:1200px] sm:h-[220px] sm:max-w-[432px]">
            {/* Grounded ambient contact shadow beneath the heavy cotton envelope */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-3 left-1/2 h-8 w-[88%] -translate-x-1/2 rounded-full bg-black/55 blur-xl"
            />

            {/* Layer 1: Envelope Back Cotton Wall + Subtle Gold Foil Interior Lining */}
            <div
              aria-hidden="true"
              className="note-cotton-grain absolute inset-0 z-10 overflow-hidden rounded-[12px] border border-[#DFC9C2] bg-[#E5D0CA] shadow-[inset_0_12px_28px_rgba(90,33,44,0.16)]"
            >
              <div
                className="absolute inset-2 rounded-[8px] border border-[#C6A165]/30"
                style={{
                  background:
                    'linear-gradient(155deg, rgba(252,248,244,0.32) 0%, rgba(196,157,100,0.08) 52%, rgba(90,33,44,0.1) 100%)',
                }}
              />
            </div>

            {/* Layer 2: Hinged 3D Cotton Top Flap (sits above when sealed, drops behind rising letter when open) */}
            <div
              className={`pointer-events-none absolute inset-x-0 top-0 h-[112px] origin-top [transform-style:preserve-3d] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] sm:h-[128px] ${
                letterRevealed ? 'z-10' : 'z-40'
              } ${flapOpen ? '[transform:rotateX(-176deg)]' : '[transform:rotateX(0deg)]'}`}
            >
              {/* Outer blush-ivory cotton flap face */}
              <svg
                aria-hidden="true"
                viewBox="0 0 432 128"
                preserveAspectRatio="none"
                className="h-full w-full drop-shadow-[0_10px_18px_rgba(32,8,16,0.28)] [backface-visibility:hidden]"
              >
                <defs>
                  <linearGradient id="cottonFlapOuter" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#F5EAE6" />
                    <stop offset="70%" stopColor="#EFE0DC" />
                    <stop offset="100%" stopColor="#E4CFC9" />
                  </linearGradient>
                  <linearGradient id="goldEdgeHighlight" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="rgba(198,161,101,0.12)" />
                    <stop offset="50%" stopColor="rgba(198,161,101,0.58)" />
                    <stop offset="100%" stopColor="rgba(198,161,101,0.12)" />
                  </linearGradient>
                </defs>
                <path
                  d="M2 2 Q216 0 430 2 L224 122 Q216 127 208 122 Z"
                  fill="url(#cottonFlapOuter)"
                  stroke="rgba(146,102,94,0.24)"
                  strokeWidth="1.2"
                />
                <path
                  d="M16 5 L216 116 L416 5"
                  fill="none"
                  stroke="url(#goldEdgeHighlight)"
                  strokeWidth="1"
                />
              </svg>

              {/* Inner burgundy-gold foil lining visible once flap folds open */}
              <svg
                aria-hidden="true"
                viewBox="0 0 432 128"
                preserveAspectRatio="none"
                className="absolute inset-0 h-full w-full [backface-visibility:hidden] [transform:rotateX(180deg)]"
              >
                <defs>
                  <linearGradient id="flapInnerLining" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#E6D2CC" />
                    <stop offset="100%" stopColor="#D6BCB5" />
                  </linearGradient>
                </defs>
                <path
                  d="M2 2 L430 2 L224 122 Q216 127 208 122 Z"
                  fill="url(#flapInnerLining)"
                  stroke="rgba(198,161,101,0.34)"
                  strokeWidth="1"
                />
              </svg>
            </div>

            {/* Layer 3: Embossed Champagne-Gold Wax Seal Emblem (♥) — dissolves at 0.4s */}
            <div
              aria-hidden="true"
              data-testid="gold-wax-seal"
              className={`note-gold-seal pointer-events-none absolute left-1/2 top-[104px] z-50 flex h-[52px] w-[52px] items-center justify-center rounded-full border border-[#FBF0D3]/80 sm:top-[118px] sm:h-[58px] sm:w-[58px] ${
                sealDissolved
                  ? 'animate-seal-dissolve'
                  : '-translate-x-1/2 -translate-y-1/2 scale-100 opacity-100'
              }`}
            >
              {/* Inner debossed wax stamp ring */}
              <span className="flex h-[38px] w-[38px] items-center justify-center rounded-full border border-[#7E571B]/35 bg-[radial-gradient(circle_at_35%_30%,rgba(255,248,224,0.4)_0%,rgba(166,122,52,0.22)_100%)] shadow-[inset_0_2px_4px_rgba(92,58,14,0.4)] sm:h-[42px] sm:w-[42px]">
                <Heart className="h-4 w-4 fill-[#FFF8E6]/92 text-[#7A5316]/60 drop-shadow-[0_1px_0_rgba(255,252,240,0.65)] sm:h-[18px] sm:w-[18px]" />
              </span>
            </div>

            {/* Layer 4: Gold-Trimmed Lined Warm-Parchment Letter Card (#FCF8F4) emerging upward */}
            <div
              key={sequenceKey}
              data-testid="care-letter-card"
              aria-hidden={!letterRevealed}
              className={`absolute inset-x-3 bottom-[44px] z-20 mx-auto max-w-[318px] origin-bottom transition-all duration-[950ms] ease-[cubic-bezier(0.22,1,0.36,1)] sm:inset-x-4 sm:bottom-[58px] sm:max-w-[398px] ${
                letterRevealed
                  ? 'pointer-events-auto -translate-y-[104px] scale-100 opacity-100 sm:-translate-y-[112px]'
                  : 'pointer-events-none translate-y-[30px] scale-[0.94] opacity-0'
              }`}
            >
              <div className="note-parchment-lined relative overflow-hidden rounded-[12px] border border-[#D9C3A3] px-5 pb-[62px] pt-5 text-[#2D161C] shadow-[0_26px_65px_rgba(12,2,7,0.62),0_2px_8px_rgba(90,33,44,0.14)] ring-1 ring-inset ring-[#E9D7BC] sm:px-7 sm:pb-[66px] sm:pt-6">
                {/* Delicate antique-gold inner stationery frame */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-2.5 rounded-[8px] border border-[#C6A165]/38"
                />

                {/* Flowing Great Vibes Calligraphic Salutation */}
                <p
                  data-testid="care-letter-salutation"
                  dir={locale === 'ar' ? 'rtl' : 'ltr'}
                  className="font-script relative z-10 text-[30px] leading-[1.15] text-[#5A212C] sm:text-[34px]"
                >
                  {careCopy.salutationPrefix} {salutationName},
                </p>

                {/* Thin gold hairline flourish under salutation */}
                <div
                  aria-hidden="true"
                  className="relative z-10 mb-3 mt-1 h-px w-16 bg-gradient-to-r from-[#C6A165]/75 to-transparent"
                />

                {/* Smooth word-by-word reveal of the heartfelt USA care message */}
                <p
                  data-testid="care-letter-body"
                  dir={locale === 'ar' ? 'rtl' : 'ltr'}
                  className="font-editorial-italic relative z-10 whitespace-pre-wrap text-[17px] leading-[1.55] text-[#351B22] sm:text-[19px] sm:leading-[1.58]"
                >
                  {messageWords.map((token, idx) => {
                    if (/^\s+$/.test(token)) {
                      return token;
                    }
                    const wordOrdinal = messageWords
                      .slice(0, idx)
                      .filter((t) => t.trim().length > 0).length;
                    const delayMs = 220 + wordOrdinal * 58;
                    return (
                      <span
                        key={`${sequenceKey}-${idx}`}
                        className={letterRevealed ? 'animate-letter-word' : 'opacity-0'}
                        style={{ animationDelay: `${delayMs}ms` }}
                      >
                        {token}
                      </span>
                    );
                  })}
                </p>

                {/* Delicate cursive sign-off */}
                <p
                  data-testid="care-letter-signature"
                  dir={locale === 'ar' ? 'rtl' : 'ltr'}
                  className={`font-script relative z-10 mt-3.5 text-end text-[23px] leading-none text-[#6C2B38] sm:mt-4 sm:text-[26px] ${
                    letterRevealed ? 'animate-letter-word' : 'opacity-0'
                  }`}
                  style={{
                    animationDelay: `${260 + totalAnimatedWords * 58 + 180}ms`,
                  }}
                >
                  {careCopy.signOff}
                </p>
              </div>
            </div>

            {/* Layer 5: Front Blush-Ivory Cotton Pocket (#EFE0DC) with 3D inner crease shadows & Embossed [Name] */}
            <div
              onClick={handleReplay}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleReplay();
                }
              }}
              aria-label="Replay blush-ivory letter reveal"
              className="note-cotton-grain absolute inset-0 z-30 cursor-pointer overflow-hidden rounded-[12px] border border-[#DCC4BD]/85 bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E4C17A]/70"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 432 220"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                <defs>
                  <linearGradient id="pocketLeft" x1="0" y1="0" x2="1" y2="0.6">
                    <stop offset="0%" stopColor="#F1E3DF" />
                    <stop offset="100%" stopColor="#E4D0C9" />
                  </linearGradient>
                  <linearGradient id="pocketRight" x1="1" y1="0" x2="0" y2="0.6">
                    <stop offset="0%" stopColor="#F0E1DD" />
                    <stop offset="100%" stopColor="#E1CCC5" />
                  </linearGradient>
                  <linearGradient id="pocketBottom" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#F6ECE8" />
                    <stop offset="28%" stopColor="#EFE0DC" />
                    <stop offset="100%" stopColor="#E6D2CC" />
                  </linearGradient>
                </defs>

                {/* Left & Right cotton pocket side wings */}
                <polygon
                  points="0,0 216,118 0,220"
                  fill="url(#pocketLeft)"
                  stroke="rgba(146,102,94,0.16)"
                  strokeWidth="1"
                />
                <polygon
                  points="432,0 216,118 432,220"
                  fill="url(#pocketRight)"
                  stroke="rgba(146,102,94,0.16)"
                  strokeWidth="1"
                />

                {/* Crisp lower cotton-paper V-pocket overlay creating soft inner fold shadow */}
                <path
                  d="M0 220 L196 106 Q216 95 236 106 L432 220 Z"
                  fill="url(#pocketBottom)"
                  stroke="rgba(198,161,101,0.28)"
                  strokeWidth="1"
                />
              </svg>

              {/* Soft horizontal vignette along bottom envelope pocket so embossed name pops cleanly */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-[92px] bg-gradient-to-t from-[#E2CDC6]/55 via-transparent to-transparent sm:h-[104px]"
              />

              {/* Embossed Burgundy-Gold Cursive Recipient Name on Front Pocket */}
              <div className="pointer-events-none absolute inset-x-4 bottom-3.5 flex flex-col items-center sm:bottom-5">
                <span
                  data-testid="envelope-embossed-name"
                  className="font-script note-embossed-name max-w-full truncate px-2 text-[28px] leading-tight sm:text-[34px]"
                >
                  {embossedRecipient}
                </span>
                <span
                  aria-hidden="true"
                  className="mt-0.5 h-px w-12 bg-gradient-to-r from-transparent via-[#B88F4A]/55 to-transparent"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recipient Name & One-Tap Share Dock (encodes ?to=Name&note=Message) */}
      <ActionDock
        recipientName={recipientName}
        onRecipientNameChange={onRecipientNameChange}
        shareUrl={shareUrl}
        shareTitle={cleanRecipient ? `a private letter for ${cleanRecipient}` : 'a private letter'}
        shareText={effectiveMessage}
        analyticsId="sorry-3d-rose"
        analyticsName="Boutique Velvet Care Letter"
        locale={locale}
        className="mt-5"
      />

      {/* Sleek Customize Letter Card + Localized Emotional Care Presets */}
      <div
        data-testid="care-letter-editor"
        className="bv-surface mx-auto mt-4 w-full max-w-2xl rounded-[20px] border p-4 backdrop-blur-md sm:p-6"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-editorial-italic bv-ink text-2xl font-normal tracking-[-0.01em] sm:text-3xl">
            {careCopy.customizeHeading}
          </h2>
          <span
            data-testid="care-letter-char-count"
            className="font-mono-code bv-ink-muted text-[11px] tabular-nums"
          >
            {noteMessage.length} / {MAX_CARE_NOTE_LENGTH}
          </span>
        </div>

        <label htmlFor="care-letter-textarea" className="sr-only">
          {careCopy.customizeHeading}
        </label>
        <textarea
          id="care-letter-textarea"
          data-testid="care-letter-textarea"
          rows={3}
          maxLength={MAX_CARE_NOTE_LENGTH}
          value={noteMessage}
          onChange={(e) => handleEditorChange(e.target.value)}
          placeholder={careCopy.placeholder}
          className="bv-surface-subtle bv-input mt-3 w-full resize-none rounded-2xl border px-4 py-3 text-sm leading-relaxed outline-none focus:border-[#E8CFAF]/45"
        />

        {/* 3 One-Tap Emotional Care Presets */}
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={careCopy.customizeHeading}>
          {careCopy.presets.map((preset) => {
            const selected = effectiveMessage === preset.message;
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`care-preset-${preset.id}`}
                onClick={(e) => handleSelectPreset(preset.message, e)}
                className={`btn-vibe min-h-[34px] rounded-full border px-3.5 text-xs font-medium transition ${
                  selected ? 'bv-btn-primary border-transparent' : 'bv-btn-outline'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E8CFAF]/15 pt-3.5">
          <p className="bv-ink-muted font-mono-code max-w-full truncate text-[11px] sm:max-w-[390px]">
            {shareUrl}
          </p>
          <button
            type="button"
            data-testid="care-preview-toggle-btn"
            onClick={handleReplay}
            className="btn-vibe bv-btn-outline inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#DFBA84]" />
            <span>{careCopy.replayReveal}</span>
          </button>
        </div>
      </div>

      {/* Active 320x50 Adsterra banner cleanly integrated directly below customize/share controls */}
      <NewYearInlineStripAd active={!paused} className="mx-auto mt-4 w-full max-w-2xl" />
    </div>
  );
}
