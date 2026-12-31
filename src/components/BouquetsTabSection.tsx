import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import {
  CATEGORIES,
  TEMPLATES,
  filterTemplates,
  formatTemplateNumber,
  getExactTemplateNumber,
  getTemplateById,
} from '../data/templates';
import type { BloomTemplate, CategoryId, SharePayload } from '../types';
import { Bouquet3DViewport } from './Bouquet3DViewport';
import { BloomingHeartTreeCanvas } from './BloomingHeartTreeCanvas';
import { MinimalOccasion3DViewport } from './MinimalOccasion3DViewport';
import { MidnightCareLetterExperience } from './MidnightCareLetterExperience';
import { buildShortShareUrl } from '../utils/shareLink';
import { ActionDock } from './ActionDock';
import { TemplateCard } from './TemplateCard';
import { MediumRectAdCard } from './AdsterraUnits';
import {
  EVERGREEN_MOODS,
  getMoodById,
  sanitizeRecipientName,
  type MoodId,
} from '../data/seasonalHub';
import { TRANSLATIONS, type LocaleCode } from '../i18n/translations';

const MiniGamesSection = lazy(() =>
  import('./MiniGamesSection').then((m) => ({ default: m.MiniGamesSection })),
);

const MAX_MOUNTED_CARDS = 6;
const CARD_ROW_STRIDE_PX = 496;

function getGridColumns(width: number): number {
  if (width >= 1280) return 4;
  if (width >= 1024) return 3;
  if (width >= 640) return 2;
  return 1;
}

const SENDER_STEPS = [
  'Browse 131 Templates',
  'Preview 3D Design',
  'Write or Inspire Note',
  'Test Receiver View',
  'Share Magic Link',
];

const RECEIVER_STEPS = [
  'Open Sealed Gift',
  'Tap Yes-Lock Prompt',
  'Watch 6s 3D Bloom',
  'Read Love Letter',
  'Replay or Send Back',
];

const FIRST_UNCATCHABLE = TEMPLATES.find((t) => t.kind === 'uncatchable') ?? TEMPLATES[0];

export interface BouquetsTabSectionProps {
  query: string;
  onQueryChange: (q: string) => void;
  activeCategory: CategoryId | 'all';
  onCategoryChange: (cat: CategoryId | 'all') => void;
  heroTemplate: BloomTemplate;
  activeMoodId: MoodId | null;
  recipientName: string;
  onRecipientNameChange: (name: string) => void;
  careNoteMessage: string;
  onCareNoteMessageChange: (msg: string) => void;
  autoOpenNote?: boolean;
  locale?: LocaleCode;
  onSelectMood: (moodId: MoodId) => void;
  paused: boolean;
  opensBump: number;
  senderStep: number;
  receiverStep: number;
  onOpenTemplateInstant: (tpl: BloomTemplate) => void;
  onHeroReady: () => void;
  onTriggerVibe: (event?: React.MouseEvent<HTMLElement>, pitch?: number) => void;
  onQuickOpenChime: () => void;
  onOpenShare: (template: BloomTemplate, event: React.MouseEvent<HTMLButtonElement>) => void;
  onOpenCode: (template: BloomTemplate, event: React.MouseEvent<HTMLButtonElement>) => void;
  onLaunchCustomGift: (template: BloomTemplate, payload: SharePayload) => void;
  onScrollToSection: (id: string, event: React.MouseEvent<HTMLElement>) => void;
}

export function BouquetsTabSection({
  query,
  onQueryChange,
  activeCategory,
  onCategoryChange,
  heroTemplate,
  activeMoodId,
  recipientName,
  onRecipientNameChange,
  careNoteMessage,
  onCareNoteMessageChange,
  autoOpenNote = false,
  locale = 'en',
  onSelectMood,
  paused,
  senderStep,
  receiverStep,
  onOpenTemplateInstant,
  onHeroReady,
  onTriggerVibe,
  onQuickOpenChime,
  onOpenShare,
  onOpenCode,
  onLaunchCustomGift,
}: BouquetsTabSectionProps) {
  const [gridCols, setGridCols] = useState(() =>
    typeof window !== 'undefined' ? getGridColumns(window.innerWidth) : 4,
  );
  const [rowStride, setRowStride] = useState(CARD_ROW_STRIDE_PX);
  const [windowStart, setWindowStart] = useState(0);
  const virtualGridRef = useRef<HTMLDivElement | null>(null);
  const activeMood = useMemo(() => getMoodById(activeMoodId), [activeMoodId]);
  const isHeartTreeHero = activeMood?.sceneVariant === 'heart-tree';
  const isNoteHero = activeMood?.sceneVariant === 'sorry-orb';
  const isBouquetHero = !isHeartTreeHero && !isNoteHero;

  const lastBouquetTemplateRef = useRef<BloomTemplate>(
    isBouquetHero ? heroTemplate : TEMPLATES[0],
  );
  if (isBouquetHero) {
    lastBouquetTemplateRef.current = heroTemplate;
  }
  const bouquetHeroTemplate = lastBouquetTemplateRef.current;

  const quickShareUrl = useMemo(() => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://bloomvibe3d.app';
    const cleanTo = sanitizeRecipientName(recipientName);
    const tplId = activeMood?.templateId ?? heroTemplate.id;
    return buildShortShareUrl(origin, tplId, '/', {
      toName: cleanTo || undefined,
    });
  }, [activeMood, heroTemplate.id, recipientName]);

  const filteredTemplates = useMemo(
    () => filterTemplates(TEMPLATES, query, activeCategory),
    [query, activeCategory],
  );

  const exactNumber = useMemo(() => getExactTemplateNumber(query, TEMPLATES.length), [query]);

  const exactIdQuery = useMemo(
    () => (exactNumber !== null ? String(exactNumber).padStart(3, '0') : null),
    [exactNumber],
  );

  const exactMatchedTemplate = useMemo(
    () => (exactIdQuery ? getTemplateById(exactIdQuery) ?? null : null),
    [exactIdQuery],
  );

  useEffect(() => {
    setWindowStart(0);
  }, [query, activeCategory]);

  // Virtual Windowed DOM (Max 6 Cards Mounted): recycle nodes cleanly as user scrolls
  useEffect(() => {
    if (paused) return undefined;
    let rafId = 0;

    const syncWindow = () => {
      rafId = 0;
      const cols = getGridColumns(window.innerWidth);
      setGridCols((prev) => (prev === cols ? prev : cols));

      const gridEl = virtualGridRef.current;
      if (!gridEl) return;

      const rect = gridEl.getBoundingClientRect();
      const firstCard = gridEl.querySelector('article');
      const measuredStride = firstCard ? firstCard.offsetHeight + 32 : CARD_ROW_STRIDE_PX;
      setRowStride((prev) => (Math.abs(prev - measuredStride) >= 2 ? measuredStride : prev));

      const totalRows = Math.max(1, Math.ceil(filteredTemplates.length / cols));
      const fullRowsInWindow = Math.max(1, Math.floor(MAX_MOUNTED_CARDS / cols));
      const maxRowStart = Math.max(0, totalRows - fullRowsInWindow);

      const anchorY = window.innerHeight * 0.25 - rect.top;
      const nextRow = Math.min(maxRowStart, Math.max(0, Math.floor(anchorY / measuredStride)));
      const nextStart = nextRow * cols;
      setWindowStart((prev) => (prev === nextStart ? prev : nextStart));
    };

    const onScrollOrResize = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(syncWindow);
      }
    };

    rafId = window.requestAnimationFrame(syncWindow);
    window.addEventListener('scroll', onScrollOrResize, { passive: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScrollOrResize);
      window.removeEventListener('resize', onScrollOrResize);
      window.cancelAnimationFrame(rafId);
    };
  }, [filteredTemplates.length, paused]);

  const renderedTemplates = useMemo(
    () => filteredTemplates.slice(windowStart, windowStart + MAX_MOUNTED_CARDS),
    [filteredTemplates, windowStart],
  );

  const totalRows = Math.ceil(filteredTemplates.length / gridCols);
  const startRow = Math.floor(windowStart / gridCols);
  const endRow = Math.min(totalRows, Math.ceil((windowStart + renderedTemplates.length) / gridCols));
  const topSpacerHeight = startRow * rowStride;
  const bottomSpacerHeight = Math.max(0, totalRows - endRow) * rowStride;

  return (
    <div className="contents">
      {/* Center Hero Stage — luxury editorial headline above obsidian showcase */}
      <section
        id="studio-preview"
        data-testid="hero-showcase-section"
        className="contain-layout-paint pb-6 pt-0 sm:pb-8"
      >
        <div className="mb-3.5 text-center sm:mb-4">
          <h1
            data-testid="editorial-hero-heading"
            className="font-editorial-italic bv-ink text-balance text-[32px] font-normal leading-[1.06] tracking-[-0.02em] sm:text-[44px]"
          >
            {recipientName.trim()
              ? `Curated for ${recipientName.trim()}`
              : isHeartTreeHero
                ? 'A living birthday wish'
                : isNoteHero
                  ? 'A quiet note, sealed'
                  : 'Send a living bouquet'}
          </h1>
        </div>

        <div className="relative">
          {/* Keep-Alive 3D Bouquet WebGL canvas: stays warm in VRAM with paused rAF when Note / Heart Tree / 2027 is active */}
          <div
            aria-hidden={!isBouquetHero}
            className={
              isBouquetHero
                ? 'visible relative z-10 translate-y-0 opacity-100 transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]'
                : 'pointer-events-none invisible absolute inset-x-0 top-0 -z-10 translate-y-1.5 opacity-0 transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)]'
            }
          >
            <Bouquet3DViewport
              template={bouquetHeroTemplate}
              showControls
              showDedication={false}
              craftedForName={isBouquetHero ? recipientName.trim() || undefined : undefined}
              initialElapsed={0}
              paused={paused || !isBouquetHero}
              onFirstFrameReady={onHeroReady}
              viewportClassName="h-[44dvh] min-h-[260px] sm:h-[48dvh] sm:max-h-[384px]"
            />
          </div>

          {isHeartTreeHero && (
            <div className="animate-tab-enter relative z-20">
              <BloomingHeartTreeCanvas
                craftedForName={recipientName.trim() || undefined}
                paused={paused}
                onFirstFrameReady={onHeroReady}
                viewportClassName="h-[44dvh] min-h-[260px] sm:h-[48dvh] sm:max-h-[384px]"
              />
            </div>
          )}

          {isNoteHero && (
            <div className="animate-tab-enter relative z-20">
              <MidnightCareLetterExperience
                recipientName={recipientName}
                onRecipientNameChange={onRecipientNameChange}
                noteMessage={careNoteMessage}
                onNoteMessageChange={onCareNoteMessageChange}
                autoOpenOnLoad={autoOpenNote}
                locale={locale}
                paused={paused}
                onFirstFrameReady={onHeroReady}
                onTriggerVibe={onTriggerVibe}
                viewportClassName="h-[520px] sm:h-[566px]"
              />
            </div>
          )}
        </div>

        {!isNoteHero && (
          <ActionDock
            recipientName={recipientName}
            onRecipientNameChange={onRecipientNameChange}
            shareUrl={quickShareUrl}
            shareTitle={activeMood?.seoTitle ?? 'BloomVibe'}
            shareText={activeMood?.presetMessage ?? 'send a living 3D moment'}
            analyticsId={activeMood?.templateId ?? heroTemplate.id}
            analyticsName={activeMood?.label ?? heroTemplate.name}
            locale={locale}
            className="mt-5"
          />
        )}

        {/* Quiet simple wish/mood selector row */}
        <div
          role="group"
          aria-label="Occasion moods"
          data-testid="daily-mood-hub"
          className="no-scrollbar mt-4 flex justify-start gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:justify-center sm:overflow-visible"
        >
          {EVERGREEN_MOODS.map((mood) => {
            const isSelected = activeMoodId === mood.id;
            return (
              <button
                key={mood.id}
                type="button"
                data-testid={`mood-chip-${mood.id}`}
                aria-pressed={isSelected}
                onClick={(e) => {
                  onTriggerVibe(e, 1.04);
                  onSelectMood(mood.id);
                }}
                className={`btn-vibe min-h-[34px] shrink-0 whitespace-nowrap rounded-full border px-4 text-[13px] font-medium tracking-[-0.01em] transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                  isSelected
                    ? 'bv-btn-primary border-transparent'
                    : 'bv-btn-outline'
                }`}
              >
                {TRANSLATIONS[locale].moods[mood.id]}
              </button>
            );
          })}
        </div>
      </section>

      {/* Luxury gallery discovery below the fold */}
      <section id="templates" className="bv-border scroll-mt-20 border-t pt-16">
        <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-editorial-italic bv-ink text-[34px] font-normal leading-[1.1] tracking-[-0.02em] sm:text-[44px]">
              Explore the collection
            </h2>
            <p className="bv-ink-secondary mt-2 text-xs sm:text-sm">
              Interactive botanical keepsakes, crafted to share in one quiet tap.
            </p>
          </div>
        </div>

        {/* Minimal inline search bar */}
        <div
          id="template-search-bar"
          className="mb-4 flex flex-wrap items-center gap-2 sm:flex-nowrap"
        >
          <div className="relative min-w-0 flex-1">
            <label htmlFor="template-search" className="sr-only">
              Search templates by number or keyword
            </label>
            <input
              id="template-search"
              data-testid="template-search-input"
              type="text"
              maxLength={140}
              enterKeyHint="search"
              value={query}
              onChange={(e) => onQueryChange(e.target.value.slice(0, 140))}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return;
                const target =
                  exactMatchedTemplate ??
                  (filteredTemplates.length === 1 ? filteredTemplates[0] : null);
                if (target) {
                  e.preventDefault();
                  onQuickOpenChime();
                  onOpenTemplateInstant(target);
                }
              }}
              placeholder="Search bouquet #1, #2, #3... or keyword"
              className="bv-surface bv-input min-h-[42px] w-full rounded-full border pl-4 pr-10 text-xs outline-none sm:text-sm"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={(e) => {
                  onTriggerVibe(e, 0.9);
                  onQueryChange('');
                }}
                className="bv-ink-secondary absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {exactMatchedTemplate && (
            <button
              type="button"
              data-testid="quick-open-bouquet-btn"
              onClick={(e) => {
                onTriggerVibe(e, 1.12);
                onOpenTemplateInstant(exactMatchedTemplate);
              }}
              className="btn-vibe bv-btn-primary flex min-h-[42px] w-full shrink-0 items-center justify-center whitespace-nowrap rounded-full px-4 text-xs font-medium sm:w-auto sm:text-sm"
            >
              Open #{formatTemplateNumber(exactMatchedTemplate.id)}
            </button>
          )}
        </div>

        {/* Clean Silicon Valley Category Pills (no counts) */}
        <div
          role="tablist"
          aria-label="Template categories"
          className="no-scrollbar -mx-4 mb-8 flex gap-2 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeCategory === 'all'}
            onClick={(e) => {
              onTriggerVibe(e, 1);
              onCategoryChange('all');
            }}
            className={`btn-vibe min-h-[34px] shrink-0 whitespace-nowrap rounded-full px-4 py-1 text-[13px] font-medium tracking-[-0.01em] transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              activeCategory === 'all'
                ? 'bv-btn-primary border border-transparent'
                : 'bv-btn-outline border'
            }`}
          >
            All
          </button>

          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={activeCategory === cat.id}
              onClick={(e) => {
                onTriggerVibe(e, 1.02);
                onCategoryChange(cat.id);
              }}
              className={`btn-vibe min-h-[34px] shrink-0 whitespace-nowrap rounded-full px-4 py-1 text-[13px] font-medium tracking-[-0.01em] transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                activeCategory === cat.id
                  ? 'bv-btn-primary border border-transparent'
                  : 'bv-btn-outline border'
              }`}
            >
              {cat.shortLabel}
            </button>
          ))}
        </div>

        {(activeCategory !== 'all' || query) && (
          <div className="mb-6">
            <h3 className="font-editorial-italic bv-ink text-2xl font-normal tracking-[-0.02em]">
              {activeCategory === 'all'
                ? `Selected for "${query}"`
                : CATEGORIES.find((c) => c.id === activeCategory)?.label}
            </h3>
          </div>
        )}

        {/* Template Grid (1 col mobile, 2 col tablet, 3 col laptop, 4 col wide desktop) */}
        {filteredTemplates.length === 0 ? (
          <div className="glass-surface rounded-[22px] px-6 py-14 text-center">
            <p className="font-editorial-italic bv-ink text-2xl font-normal tracking-[-0.02em]">
              No keepsakes matched &ldquo;{query}&rdquo;
            </p>
            <p className="bv-ink-secondary mt-2 text-sm">
              Try searching a keyword like Rose, Sakura, Peony, or Sorry.
            </p>
            <button
              type="button"
              onClick={(e) => {
                onTriggerVibe(e, 1);
                onQueryChange('');
                onCategoryChange('all');
              }}
              className="btn-vibe bv-btn-primary mt-5 min-h-[40px] rounded-full px-5 text-[13px] font-medium transition-all duration-200"
            >
              View Full Collection
            </button>
          </div>
        ) : (
          <div ref={virtualGridRef} data-testid="virtual-template-grid-wrapper">
            {topSpacerHeight > 0 && (
              <div aria-hidden="true" style={{ height: `${topSpacerHeight}px` }} />
            )}
            <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {renderedTemplates.map((template) => (
                <TemplateCard
                  key={template.id}
                  template={template}
                  highlighted={exactIdQuery === template.id}
                  onShare={onOpenShare}
                  onSeeCode={onOpenCode}
                />
              ))}
            </div>
            {bottomSpacerHeight > 0 && (
              <div aria-hidden="true" style={{ height: `${bottomSpacerHeight}px` }} />
            )}
            <div className="py-6">
              <MediumRectAdCard />
            </div>
          </div>
        )}
      </section>

      {/* 10 Interactive Mini-Games + Custom Question No-Escape Builder */}
      <Suspense
        fallback={
          <section
            id="mini-games"
            className="section-perf-contain min-h-[420px] pt-16"
            aria-hidden="true"
          />
        }
      >
        <MiniGamesSection
          onLaunchCustomYesLock={({
            toName,
            fromName,
            question,
            yesLabel,
            noLabel,
            successMessage,
          }) => {
            const customTemplate: BloomTemplate = {
              ...FIRST_UNCATCHABLE,
              kind: 'uncatchable',
              headline: question,
              subtitle: 'Go on — try tapping No if you think you can catch it.',
              yesLabel,
              noLabel,
              defaultMessage: successMessage,
            };
            onLaunchCustomGift(customTemplate, {
              templateId: customTemplate.id,
              toName,
              message: successMessage,
              fromName,
            });
          }}
        />
      </Suspense>

      {/* 10-Step Engagement Funnel Section */}
      <section id="how-it-works" className="section-perf-contain bv-border scroll-mt-24 border-t pt-16">
        <div className="mb-10 text-center">
          <h2 className="font-editorial-italic bv-ink text-balance text-[34px] font-normal tracking-[-0.02em] sm:text-[42px]">
            How it works
          </h2>
          <p className="bv-ink-secondary mx-auto mt-2 max-w-xl text-sm">
            Five simple steps to share a living keepsake, and five moments when they open it.
          </p>
        </div>

        <div className="grid gap-8 lg:grid-cols-2">
          <div className="glass-surface contain-layout-paint rounded-[22px] p-7">
            <h3 className="font-editorial-italic bv-ink text-xl font-normal tracking-[-0.02em]">
              Sender
            </h3>
            <ol className="mt-5 space-y-3">
              {SENDER_STEPS.map((label, i) => {
                const stepNum = i + 1;
                const active = senderStep >= stepNum;
                return (
                  <li
                    key={label}
                    className="bv-border flex items-center gap-3 border-b pb-3 last:border-b-0 last:pb-0"
                  >
                    <span
                      className={`font-mono-code flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-medium ${
                        active
                          ? 'bv-btn-primary'
                          : 'bv-surface-subtle bv-ink-muted border'
                      }`}
                    >
                      0{stepNum}
                    </span>
                    <span className="bv-ink text-sm">{label}</span>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="glass-surface contain-layout-paint rounded-[22px] p-7">
            <h3 className="font-editorial-italic bv-ink text-xl font-normal tracking-[-0.02em]">
              Receiver
            </h3>
            <ol className="mt-4 space-y-3">
              {RECEIVER_STEPS.map((label, i) => {
                const stepNum = i + 1;
                const active = receiverStep >= stepNum;
                return (
                  <li
                    key={label}
                    className="bv-border flex items-center gap-3 border-b pb-3 last:border-b-0 last:pb-0"
                  >
                    <span
                      className={`font-mono-code flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-medium ${
                        active
                          ? 'bv-btn-primary'
                          : 'bv-surface-subtle bv-ink-muted border'
                      }`}
                    >
                      {String(stepNum + 5).padStart(2, '0')}
                    </span>
                    <span className="bv-ink text-sm">{label}</span>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </section>
    </div>
  );
}
