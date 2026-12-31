import type { SyntheticEvent } from 'react';
import { Heart } from 'lucide-react';

interface LuxuryGiftBoxProps {
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  mode?: 'preview' | 'interactive';
  unboxing?: boolean;
  onOpen?: (e?: SyntheticEvent<HTMLElement>) => void;
  recipientName?: string;
}

const GOLD_RIBBON_VERTICAL =
  'linear-gradient(90deg, #9a7026 0%, #d4af37 25%, #fbe8a6 50%, #d4af37 75%, #9a7026 100%)';
const GOLD_RIBBON_HORIZONTAL =
  'linear-gradient(180deg, #9a7026 0%, #d4af37 25%, #fbe8a6 50%, #d4af37 75%, #9a7026 100%)';

/**
 * Authentic New York / Silicon Valley boutique luxury gift box:
 * matte ivory-blush & velvet-obsidian (#F5ECE6 / #2D0E1E) with champagne-gold
 * silk ribbon (#D4AF37) and an embossed gold wax seal (♥).
 */
export function LuxuryGiftBox({
  mode = 'interactive',
  unboxing = false,
  onOpen,
  recipientName = '',
}: LuxuryGiftBoxProps) {
  const isCompact = mode === 'preview';
  const cleanTo = recipientName.trim();
  const titleText = cleanTo ? `a little something for ${cleanTo}` : 'a little something for you';

  return (
    <div
      data-testid={isCompact ? 'luxury-gift-box-preview' : 'luxury-gift-box-stage'}
      role={isCompact ? undefined : 'button'}
      tabIndex={isCompact ? undefined : 0}
      aria-label={isCompact ? undefined : `${titleText} — tap to unbox`}
      onPointerUp={isCompact ? undefined : (e) => onOpen?.(e)}
      onClick={isCompact ? undefined : (e) => onOpen?.(e)}
      onKeyDown={
        isCompact
          ? undefined
          : (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onOpen?.(e);
              }
            }
      }
      className={`relative mx-auto flex select-none flex-col items-center justify-center touch-manipulation ${
        isCompact
          ? 'py-2'
          : 'w-full cursor-pointer rounded-3xl py-4 outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/70 focus-visible:ring-offset-4 focus-visible:ring-offset-[#14060D]'
      }`}
    >
      {/* Warm Velvet Wine & Champagne Gold Glow */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute rounded-full blur-2xl transition-opacity duration-[250ms] ${
          unboxing ? 'scale-125 opacity-95' : 'animate-gift-glow opacity-60'
        } ${isCompact ? 'h-32 w-32' : 'h-56 w-56 sm:h-64 sm:w-64'}`}
        style={{
          background:
            'radial-gradient(circle, rgba(212, 175, 55, 0.28) 0%, rgba(92, 26, 52, 0.38) 50%, transparent 78%)',
        }}
      />

      {/* Box Container — all inner layers pointer-events-none so nothing blocks taps */}
      <div
        className={`pointer-events-none relative flex flex-col items-center ${
          unboxing ? 'scale-105 transition-transform duration-[250ms] ease-out' : 'animate-gift-shake'
        }`}
      >
        {/* Recipient Title above box */}
        {!isCompact && (
          <div className="pointer-events-none mb-4 text-center">
            <h2
              data-testid="boutique-gift-heading"
              className="font-editorial-italic text-2xl font-normal tracking-[-0.01em] text-[#FCF8F4] sm:text-3xl"
            >
              {titleText}
            </h2>
          </div>
        )}

        {/* Lid + Wax Seal Unit (Pops off on unbox) */}
        <div
          aria-hidden="true"
          className={`pointer-events-none relative z-20 flex flex-col items-center transition-transform duration-[250ms] ${
            unboxing ? 'animate-gift-lid-pop' : ''
          }`}
        >
          {/* Box Lid (#EFE0DC Cotton Paper) */}
          <div
            className={`pointer-events-none relative z-20 overflow-hidden rounded-t-[14px] rounded-b-[6px] border border-[#DCC4BD] shadow-[0_10px_24px_rgba(20,6,13,0.45)] ${
              isCompact ? 'h-6 w-[134px]' : 'h-11 w-52 sm:h-12 sm:w-60'
            }`}
            style={{
              background: 'linear-gradient(155deg, #F9F2EF 0%, #EFE0DC 65%, #D6BCB5 100%)',
            }}
          >
            {/* Vertical Champagne-Gold Silk Ribbon */}
            <div
              className={`pointer-events-none mx-auto h-full border-x border-[#FBF0D3]/60 shadow-inner ${
                isCompact ? 'w-5' : 'w-7 sm:w-8'
              }`}
              style={{ background: GOLD_RIBBON_VERTICAL }}
            />
          </div>

          {/* Embossed Champagne-Gold Wax Seal Emblem (♥) on Lid */}
          <div
            aria-hidden="true"
            className="pointer-events-none note-gold-seal absolute left-1/2 top-1/2 z-40 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[#FBF0D3]/80 shadow-[0_4px_12px_rgba(45,14,30,0.35)] sm:h-10 sm:w-10"
          >
            <span className="pointer-events-none flex h-6 w-6 items-center justify-center rounded-full border border-[#7E571B]/35 bg-[radial-gradient(circle_at_35%_30%,rgba(255,248,224,0.4)_0%,rgba(166,122,52,0.22)_100%)] sm:h-7 sm:w-7">
              <Heart className="pointer-events-none h-3 w-3 fill-[#FFF8E6]/92 text-[#7A5316]/60 sm:h-3.5 sm:w-3.5" />
            </span>
          </div>
        </div>

        {/* Velvet Obsidian / Matte Blush-Ivory Box Body (#1D0813 / #EAE0DC) */}
        <div
          className={`pointer-events-none relative z-10 -mt-1 flex items-center justify-center rounded-b-[20px] rounded-t-sm border border-[#DCC4BD]/80 shadow-[0_24px_55px_rgba(7,1,4,0.75)] ${
            isCompact ? 'h-24 w-[122px]' : 'h-38 w-52 sm:h-44 sm:w-60'
          }`}
          style={{
            background:
              'linear-gradient(155deg, #2D0E1E 0%, #1D0813 52%, #14060D 100%)',
          }}
        >
          {/* Vertical & Horizontal Silk Ribbons */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-b-[20px]">
            <div
              className={`pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 border-x border-[#FBF0D3]/40 ${
                isCompact ? 'w-5' : 'w-7 sm:w-8'
              }`}
              style={{ background: GOLD_RIBBON_VERTICAL }}
            />
            <div
              className={`pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 border-y border-[#FBF0D3]/40 ${
                isCompact ? 'h-4' : 'h-6 sm:h-7'
              }`}
              style={{ background: GOLD_RIBBON_HORIZONTAL }}
            />
          </div>

          {/* Minimalist Boutiquesque "Unbox ✨" / "Tap to unbox" Pill (pure visual; outer box handles tap) */}
          {isCompact ? (
            <span
              data-testid="gift-box-open-badge"
              className="pointer-events-none relative z-20 inline-flex items-center justify-center whitespace-nowrap rounded-full border border-[#D4AF37]/55 bg-[#2D0E1E]/85 px-3 py-1 text-[10px] font-medium text-[#FCF8F4] shadow-md backdrop-blur-md"
            >
              <span>Unbox ✨</span>
            </span>
          ) : (
            <span
              data-testid="gift-box-open-btn"
              className="pointer-events-none relative z-30 inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#E8CFAF]/45 bg-[#2D0E1E]/85 px-6 py-2.5 text-center text-xs font-medium tracking-wide text-[#FCF8F4] shadow-[0_8px_25px_rgba(14,4,9,0.65)] backdrop-blur-xl sm:min-h-[48px] sm:px-7 sm:text-sm"
            >
              <span>{unboxing ? 'Unboxing… ✨' : 'Tap to unbox'}</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
