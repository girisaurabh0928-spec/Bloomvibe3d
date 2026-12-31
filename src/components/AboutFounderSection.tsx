import { ArrowUp } from 'lucide-react';
import { FOUNDER_PROFILE, TRANSLATIONS, type LocaleCode } from '../i18n/translations';

interface AboutFounderSectionProps {
  locale: LocaleCode;
  isAboutActive?: boolean;
  onExploreStudio?: () => void;
}

/**
 * Minimalist boutique About BloomVibe3D & Founder section honoring active
 * theme tokens (#FAF7F2 daylight / #09090B dark / #14060D wine).
 */
export function AboutFounderSection({
  locale,
  isAboutActive = false,
  onExploreStudio,
}: AboutFounderSectionProps) {
  const copy = TRANSLATIONS[locale].about;

  return (
    <section
      id="about-founder"
      data-testid="about-founder-section"
      aria-labelledby="about-founder-heading"
      className="section-perf-contain scroll-mt-24 pt-6 sm:pt-8"
    >
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 text-center">
          <h2
            id="about-founder-heading"
            className="font-editorial-italic bv-ink text-balance text-[34px] font-normal tracking-[-0.02em] sm:text-[42px]"
          >
            {copy.heading}
          </h2>
          <p className="bv-ink-secondary mx-auto mt-2 max-w-xl text-xs sm:text-sm">
            {copy.subheading}
          </p>
        </div>

        <article className="bv-surface bv-border rounded-[22px] border p-6 sm:p-8">
          <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:gap-6">
            {/* Circular Editorial Portrait Placeholder with SG Monogram */}
            <div
              id="founder-photo"
              data-testid="founder-photo"
              aria-label={`${FOUNDER_PROFILE.name} portrait monogram`}
              className="bv-surface-subtle bv-border relative flex h-20 w-20 shrink-0 items-center justify-center rounded-full border ring-1 ring-black/[0.04]"
            >
              <span className="font-editorial-italic bv-ink text-3xl font-normal tracking-[-0.02em]">
                {FOUNDER_PROFILE.monogram}
              </span>
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              <h3 className="font-editorial-italic bv-ink text-2xl font-normal tracking-[-0.01em] sm:text-[28px]">
                {FOUNDER_PROFILE.name}
              </h3>
              <p className="bv-ink-secondary text-xs font-medium leading-relaxed sm:text-[13px]">
                {FOUNDER_PROFILE.badge}
              </p>
              <p className="bv-ink-muted text-xs leading-relaxed">
                <span className="bv-ink font-medium">{copy.parentsLabel}:</span>{' '}
                {FOUNDER_PROFILE.parents}
              </p>
              <p className="bv-ink-muted text-xs leading-relaxed">
                {FOUNDER_PROFILE.location.startsWith('📍')
                  ? FOUNDER_PROFILE.location
                  : `📍 ${FOUNDER_PROFILE.location}`}
              </p>
            </div>
          </div>

          <div className="bv-border mt-6 border-t pt-5">
            <p className="bv-ink-secondary text-sm leading-[1.75] sm:text-[15px]">
              {FOUNDER_PROFILE.bio}
            </p>
          </div>

          {isAboutActive && onExploreStudio && (
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                data-testid="about-explore-studio-btn"
                onClick={onExploreStudio}
                className="btn-vibe bv-btn-outline inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-4 text-[13px] font-medium whitespace-nowrap transition-all duration-200"
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.exploreStudioCta}</span>
              </button>
            </div>
          )}
        </article>
      </div>
    </section>
  );
}
