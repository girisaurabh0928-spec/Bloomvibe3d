import type { SyntheticEvent } from 'react';

interface LuxuryGiftBoxProps {
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  mode?: 'preview' | 'interactive';
  unboxing?: boolean;
  onOpen?: (e?: SyntheticEvent<HTMLElement>) => void;
}

const GOLD_RIBBON_VERTICAL =
  'linear-gradient(90deg, #9a7026 0%, #c59b48 22%, #e6c786 44%, #fff6d9 52%, #e6c786 62%, #c59b48 82%, #926920 100%)';
const GOLD_RIBBON_HORIZONTAL =
  'linear-gradient(180deg, #9a7026 0%, #c59b48 24%, #e6c786 45%, #fff6d9 52%, #e6c786 62%, #c59b48 82%, #926920 100%)';
const GOLD_LOOP_LEFT =
  'linear-gradient(135deg, #fff6da 0%, #e6c786 38%, #c59b48 75%, #8f6720 100%)';
const GOLD_LOOP_RIGHT =
  'linear-gradient(225deg, #fff6da 0%, #e6c786 38%, #c59b48 75%, #8f6720 100%)';
const CRIMSON_TEXTURING =
  'repeating-linear-gradient(45deg, rgba(255,255,255,0.025) 0px, rgba(255,255,255,0.025) 1px, transparent 1px, transparent 3px), repeating-linear-gradient(-45deg, rgba(0,0,0,0.06) 0px, rgba(0,0,0,0.06) 1px, transparent 1px, transparent 3px)';

/**
 * Classic luxury matte-textured crimson red gift box (#c81d25 to #8a0e14)
 * tied with glossy metallic champagne-gold ribbons (#e6c786 / #c59b48),
 * a large multi-loop 3D champagne-gold bow on top, and a glowing centered "OPEN 🎁" button.
 */
export function LuxuryGiftBox({
  mode = 'interactive',
  unboxing = false,
  onOpen,
}: LuxuryGiftBoxProps) {
  const isCompact = mode === 'preview';

  return (
    <div
      data-testid={isCompact ? 'luxury-gift-box-preview' : 'luxury-gift-box-stage'}
      role={isCompact ? undefined : 'button'}
      tabIndex={isCompact ? undefined : 0}
      aria-label={isCompact ? undefined : 'Open Babe, This is for You — tap anywhere to unwrap'}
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
      className={`relative mx-auto flex select-none flex-col items-center justify-center ${
        isCompact ? 'py-2' : 'cursor-pointer py-5 outline-none focus-visible:ring-2 focus-visible:ring-[#e6c786]/70 focus-visible:ring-offset-4 focus-visible:ring-offset-[#0d0910] rounded-3xl'
      }`}
    >
      {/* Warm Crimson & Champagne-Gold Studio Glow Behind Box */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute rounded-full blur-2xl transition-all duration-500 ${
          unboxing ? 'scale-150 opacity-95' : 'animate-gift-glow opacity-70'
        } ${isCompact ? 'h-32 w-32' : 'h-56 w-56 sm:h-64 sm:w-64'}`}
        style={{
          background:
            'radial-gradient(circle, rgba(230, 199, 134, 0.34) 0%, rgba(200, 29, 37, 0.42) 48%, transparent 76%)',
        }}
      />

      {/* Interactive Box Container */}
      <div
        className={`relative flex flex-col items-center ${
          unboxing ? 'scale-105 transition-transform duration-500' : 'animate-gift-shake'
        }`}
      >
        {/* Lid + Multi-Loop Bow Unit (Pops off together on OPEN click) */}
        <div
          aria-hidden="true"
          className={`relative z-20 flex flex-col items-center transition-all duration-500 ${
            unboxing ? 'animate-gift-lid-pop' : ''
          }`}
        >
          {/* Large Multi-Loop 3D Metallic Champagne-Gold Bow */}
          <div
            className={`relative z-30 flex items-end justify-center ${
              isCompact ? '-mb-2.5 h-9 w-28' : '-mb-3.5 h-16 w-44 sm:h-[72px] sm:w-52'
            }`}
          >
            {/* Back Outer Wide Left Loop */}
            <div
              className={`absolute bottom-0 rounded-tl-full rounded-tr-[85%] rounded-bl-full border border-[#fff5d6]/55 shadow-lg ${
                isCompact
                  ? 'left-2 h-6 w-11 -rotate-[22deg]'
                  : 'left-1.5 h-11 w-20 -rotate-[22deg] sm:h-12 sm:w-24'
              }`}
              style={{ background: GOLD_LOOP_LEFT }}
            >
              <div className="m-1.5 h-1/2 w-2/3 rounded-full bg-gradient-to-br from-[#6f4b14]/45 to-transparent" />
            </div>

            {/* Back Outer Wide Right Loop */}
            <div
              className={`absolute bottom-0 rounded-tr-full rounded-tl-[85%] rounded-br-full border border-[#fff5d6]/55 shadow-lg ${
                isCompact
                  ? 'right-2 h-6 w-11 rotate-[22deg]'
                  : 'right-1.5 h-11 w-20 rotate-[22deg] sm:h-12 sm:w-24'
              }`}
              style={{ background: GOLD_LOOP_RIGHT }}
            >
              <div className="ml-auto mr-1.5 mt-1.5 h-1/2 w-2/3 rounded-full bg-gradient-to-bl from-[#6f4b14]/45 to-transparent" />
            </div>

            {/* Front Inner Left Loop */}
            <div
              className={`relative z-10 -mr-2 rounded-tl-full rounded-tr-full rounded-bl-full border border-[#fff8e2]/65 shadow-[0_6px_14px_rgba(0,0,0,0.45)] ${
                isCompact ? 'h-5 w-8 -rotate-[8deg]' : 'h-9 w-14 -rotate-[8deg] sm:h-10 sm:w-16'
              }`}
              style={{ background: GOLD_LOOP_LEFT }}
            />

            {/* Sculpted Metallic Center Ribbon Knot */}
            <div
              className={`relative z-20 -mx-1 rounded-full border border-[#fff8e4]/80 shadow-[0_4px_12px_rgba(0,0,0,0.55)] ${
                isCompact ? 'h-4 w-4' : 'h-7 w-7 sm:h-8 sm:w-8'
              }`}
              style={{
                background:
                  'radial-gradient(circle at 32% 28%, #fff8e2 0%, #e6c786 48%, #c59b48 78%, #8f6720 100%)',
              }}
            />

            {/* Front Inner Right Loop */}
            <div
              className={`relative z-10 -ml-2 rounded-tl-full rounded-tr-full rounded-br-full border border-[#fff8e2]/65 shadow-[0_6px_14px_rgba(0,0,0,0.45)] ${
                isCompact ? 'h-5 w-8 rotate-[8deg]' : 'h-9 w-14 rotate-[8deg] sm:h-10 sm:w-16'
              }`}
              style={{ background: GOLD_LOOP_RIGHT }}
            />
          </div>

          {/* Textured Crimson Box Lid with Glossy Champagne-Gold Trim & Vertical Ribbon */}
          <div
            className={`relative z-20 overflow-hidden rounded-t-xl rounded-b-lg border border-[#e6c786]/50 shadow-[0_12px_22px_-6px_rgba(0,0,0,0.78)] ${
              isCompact ? 'h-6 w-[134px]' : 'h-10 w-52 sm:h-12 sm:w-60'
            }`}
            style={{
              backgroundImage: `${CRIMSON_TEXTURING}, linear-gradient(155deg, #d1232b 0%, #c81d25 46%, #8a0e14 100%)`,
            }}
          >
            {/* Subtle Matte Highlight on Lid Top */}
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
              style={{
                background:
                  'linear-gradient(90deg, transparent 5%, rgba(255,215,215,0.45) 50%, transparent 95%)',
              }}
            />
            {/* Champagne-Gold Lower Lid Edge Trim */}
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px]"
              style={{
                background:
                  'linear-gradient(90deg, #9a7026 0%, #e6c786 30%, #fff6d9 50%, #e6c786 70%, #9a7026 100%)',
              }}
            />
            {/* Vertical Champagne-Gold Lid Ribbon */}
            <div
              className={`mx-auto h-full border-x border-[#fff4d4]/45 shadow-inner ${
                isCompact ? 'w-5' : 'w-8 sm:w-9'
              }`}
              style={{ background: GOLD_RIBBON_VERTICAL }}
            />
          </div>
        </div>

        {/* Deep Matte-Textured Crimson Red Gift Box Body */}
        <div
          className={`relative z-10 -mt-0.5 flex items-center justify-center rounded-b-2xl rounded-t-sm border border-[#e6c786]/35 shadow-[0_26px_52px_-12px_rgba(0,0,0,0.9)] ${
            isCompact ? 'h-24 w-[122px]' : 'h-40 w-52 sm:h-48 sm:w-60'
          }`}
          style={{
            backgroundImage: `${CRIMSON_TEXTURING}, radial-gradient(ellipse 90% 75% at 50% 18%, #c81d25 0%, #a5141b 55%, #8a0e14 100%)`,
          }}
        >
          {/* Clipped inner decorative layers (shadow, ribbons, surge glow) */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-b-2xl rounded-t-sm">
            {/* Under-Lid Cast Drop Shadow for True 3D Overhang */}
            <div className="absolute inset-x-0 top-0 z-10 h-3.5 bg-gradient-to-b from-black/55 to-transparent" />

            {/* Vertical Metallic Champagne-Gold Ribbon */}
            <div
              className={`absolute inset-y-0 left-1/2 -translate-x-1/2 border-x border-[#fff4d4]/40 shadow-[0_0_12px_rgba(0,0,0,0.35)] ${
                isCompact ? 'w-5' : 'w-8 sm:w-9'
              }`}
              style={{ background: GOLD_RIBBON_VERTICAL }}
            />

            {/* Horizontal Metallic Champagne-Gold Ribbon */}
            <div
              className={`absolute inset-x-0 top-1/2 -translate-y-1/2 border-y border-[#fff4d4]/40 shadow-[0_2px_10px_rgba(0,0,0,0.38)] ${
                isCompact ? 'h-4' : 'h-7 sm:h-8'
              }`}
              style={{ background: GOLD_RIBBON_HORIZONTAL }}
            />

            {/* Warm Champagne & Crimson Light Surge When Lid Pops Open */}
            {unboxing && (
              <div
                className="absolute inset-0 z-20 animate-pulse"
                style={{
                  background:
                    'radial-gradient(circle at 50% 10%, #fff8e2 0%, rgba(230,199,134,0.85) 35%, rgba(200,29,37,0.6) 72%, transparent 100%)',
                }}
              />
            )}
          </div>

          {/* Sleek Glowing "Open Babe, This is for You ❤️" Centerpiece (unclipped rounded pill) */}
          {isCompact ? (
            <span
              data-testid="gift-box-open-badge"
              className="relative z-20 inline-flex items-center justify-center gap-1 rounded-full border-2 border-[#fff3d2]/85 px-2.5 py-1 text-[9px] font-bold leading-tight text-white shadow-[0_4px_18px_rgba(0,0,0,0.55),0_0_20px_rgba(230,199,134,0.8)] whitespace-nowrap"
              style={{
                background: 'linear-gradient(135deg, #c81d25 0%, #9b1118 55%, #7a0b10 100%)',
              }}
            >
              <span>OPEN ❤️</span>
            </span>
          ) : (
            <button
              type="button"
              data-testid="gift-box-open-btn"
              disabled={unboxing}
              onClick={(e) => {
                e.stopPropagation();
                onOpen?.(e);
              }}
              className="btn-vibe relative z-30 inline-flex min-h-[48px] max-w-[290px] cursor-pointer items-center justify-center gap-1.5 rounded-full border-2 border-[#fff4d4]/95 px-5 py-2.5 text-center text-xs font-bold leading-snug tracking-wide text-white shadow-[0_8px_28px_rgba(0,0,0,0.65),0_0_32px_rgba(230,199,134,0.92)] hover:scale-105 hover:shadow-[0_8px_32px_rgba(0,0,0,0.65),0_0_42px_rgba(255,244,212,1)] disabled:scale-110 disabled:opacity-85 sm:min-h-[52px] sm:max-w-none sm:px-7 sm:text-sm sm:whitespace-nowrap"
              style={{
                background: 'linear-gradient(135deg, #c81d25 0%, #9f1219 52%, #7e0c12 100%)',
              }}
            >
              <span>{unboxing ? 'Opening… ✨' : 'Open Babe, This is for You ❤️'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
