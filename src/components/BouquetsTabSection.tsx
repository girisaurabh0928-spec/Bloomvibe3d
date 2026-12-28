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
import { TemplateCard } from './TemplateCard';
import { LiveVisitorBadge } from './LiveVisitorBadge';
import { MediumRectAdCard } from './AdsterraUnits';

const MiniGamesSection = lazy(() =>
  import('./MiniGamesSection').then((m) => ({ default: m.MiniGamesSection })),
);

const MAX_MOUNTED_CARDS = 6;
const CARD_ROW_STRIDE_PX = 442;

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
  paused,
  opensBump,
  senderStep,
  receiverStep,
  onOpenTemplateInstant,
  onHeroReady,
  onTriggerVibe,
  onQuickOpenChime,
  onOpenShare,
  onOpenCode,
  onLaunchCustomGift,
  onScrollToSection,
}: BouquetsTabSectionProps) {
  const [gridCols, setGridCols] = useState(() =>
    typeof window !== 'undefined' ? getGridColumns(window.innerWidth) : 4,
  );
  const [rowStride, setRowStride] = useState(CARD_ROW_STRIDE_PX);
  const [windowStart, setWindowStart] = useState(0);
  const virtualGridRef = useRef<HTMLDivElement | null>(null);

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
    let rafId = 0;

    const syncWindow = () => {
      rafId = 0;
      const cols = getGridColumns(window.innerWidth);
      setGridCols((prev) => (prev === cols ? prev : cols));

      const gridEl = virtualGridRef.current;
      if (!gridEl) return;

      const rect = gridEl.getBoundingClientRect();
      const firstCard = gridEl.querySelector('article');
      const measuredStride = firstCard ? firstCard.offsetHeight + 16 : CARD_ROW_STRIDE_PX;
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

    syncWindow();
    window.addEventListener('scroll', onScrollOrResize, { passive: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScrollOrResize);
      window.removeEventListener('resize', onScrollOrResize);
      window.cancelAnimationFrame(rafId);
    };
  }, [filteredTemplates.length]);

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
      {/* Ultra-Slim 2-Button Bar */}
      <section
        id="studio-preview"
        data-testid="hero-showcase-section"
        className="flex flex-col gap-2 pb-2 pt-1.5 sm:gap-2.5 sm:pt-2"
      >
        <div className="grid w-full grid-cols-2 gap-2 sm:mx-auto sm:flex sm:w-auto sm:items-center sm:justify-center sm:gap-3">
          <button
            type="button"
            data-testid="hero-explore-bouquets-btn"
            onClick={(e) => {
              onCategoryChange('all');
              onQueryChange('');
              onScrollToSection('templates', e);
            }}
            className="btn-vibe btn-rose-glow flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-center text-[11px] font-semibold leading-snug text-white sm:min-h-[40px] sm:w-auto sm:whitespace-nowrap sm:px-4 sm:text-sm"
          >
            <span aria-hidden="true" className="shrink-0">🌹</span>
            <span>Explore Bouquet for Partner</span>
          </button>

          <button
            type="button"
            data-testid="hero-play-game-btn"
            onClick={(e) => {
              onCategoryChange('uncatchable-no');
              onQueryChange('');
              onScrollToSection('templates', e);
            }}
            className="btn-vibe btn-code-glow flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-center text-[11px] font-semibold leading-snug text-[#f5d6ba] sm:min-h-[40px] sm:w-auto sm:whitespace-nowrap sm:px-4 sm:text-sm"
          >
            <span aria-hidden="true" className="shrink-0">🎮</span>
            <span>Play Question Game with Partner</span>
          </button>

          <div className="col-span-2 flex justify-center sm:col-span-1">
            <LiveVisitorBadge opensBump={opensBump} />
          </div>
        </div>
      </section>

      {/* Sticky Instant Number & Keyword Search Bar Right Below Two Buttons */}
      <div
        id="template-search-bar"
        className="glass-surface contain-layout-paint sticky top-[48px] z-30 mb-2.5 rounded-xl p-1.5 shadow-xl sm:top-[52px] sm:p-2"
      >
        <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
          <div className="relative min-w-0 flex-1">
            <label htmlFor="template-search" className="sr-only">
              Search templates by number or keyword
            </label>
            <input
              id="template-search"
              data-testid="template-search-input"
              type="text"
              enterKeyHint="search"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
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
              placeholder="🔍 Search bouquet #1, #2, #3... or keyword"
              className="min-h-[38px] w-full rounded-lg border border-white/12 bg-[#0d0910]/90 pl-3.5 pr-9 text-xs text-white placeholder-[#a5919c] outline-none transition focus:border-[#f45b84] focus:ring-2 focus:ring-[#f45b84]/25 sm:min-h-[40px] sm:text-sm"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={(e) => {
                  onTriggerVibe(e, 0.9);
                  onQueryChange('');
                }}
                className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-[#cbbcc3] hover:bg-white/10 hover:text-white"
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
              className="btn-vibe btn-rose-glow flex min-h-[38px] w-full shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold text-white sm:min-h-[40px] sm:w-auto sm:text-sm"
            >
              <span>🚀 Open Bouquet #{formatTemplateNumber(exactMatchedTemplate.id)}</span>
            </button>
          )}

          <span
            data-testid="template-count"
            className="font-mono-code hidden shrink-0 px-2 text-[11px] text-[#f5d6ba] sm:inline"
          >
            {filteredTemplates.length} / {TEMPLATES.length}
          </span>
        </div>
      </div>

      {/* Live #1 Glowing 3D Blooming Rose Bouquet */}
      <div className="contain-layout-paint pb-3 sm:pb-4">
        <Bouquet3DViewport
          template={heroTemplate}
          showControls
          showDedication={false}
          initialElapsed={0}
          paused={paused}
          onFirstFrameReady={onHeroReady}
          viewportClassName="h-[44dvh] sm:h-[48dvh]"
          className="shadow-2xl shadow-[#000]/60"
        />
      </div>

      {/* Slim Category Pills & Template Grid */}
      <section id="templates" className="scroll-mt-28 pt-1">
        {/* Slim Category Filter Pills */}
        <div
          role="tablist"
          aria-label="Template categories"
          className="no-scrollbar -mx-4 mb-3 flex gap-1 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 lg:justify-between"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeCategory === 'all'}
            onClick={(e) => {
              onTriggerVibe(e, 1);
              onCategoryChange('all');
            }}
            className={`btn-vibe min-h-[28px] shrink-0 whitespace-nowrap rounded-lg px-2 py-1 text-[11px] font-medium ${
              activeCategory === 'all'
                ? 'btn-rose-glow text-white'
                : 'border border-white/10 bg-[#1a1120]/80 text-[#d8c8d0] hover:border-white/25 hover:text-white'
            }`}
          >
            All ({TEMPLATES.length})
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
              className={`btn-vibe min-h-[28px] shrink-0 whitespace-nowrap rounded-lg px-2 py-1 text-[11px] font-medium ${
                activeCategory === cat.id
                  ? 'btn-rose-glow text-white'
                  : 'border border-white/10 bg-[#1a1120]/80 text-[#d8c8d0] hover:border-white/25 hover:text-white'
              }`}
            >
              {cat.shortLabel} ({cat.count})
            </button>
          ))}
        </div>

        {(activeCategory !== 'all' || query) && (
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-display text-sm font-semibold text-[#faf3f5]">
              {activeCategory === 'all'
                ? `Showing matches for "${query}"`
                : CATEGORIES.find((c) => c.id === activeCategory)?.label}
            </p>
            <p className="font-mono-code text-[11px] text-[#f5d6ba]">
              {filteredTemplates.length} matches
            </p>
          </div>
        )}

        {/* Template Grid (1 col mobile, 2 col tablet, 3 col laptop, 4 col wide desktop) */}
        {filteredTemplates.length === 0 ? (
          <div className="glass-surface rounded-2xl px-6 py-14 text-center">
            <p className="font-display text-xl font-semibold text-white">
              No templates matched &ldquo;{query}&rdquo;
            </p>
            <p className="mt-2 text-sm text-[#cbbcc3]">
              Try typing a bouquet number like 1, 2, 5, 12, or a keyword like Rose, Sakura, or Sorry.
            </p>
            <button
              type="button"
              onClick={(e) => {
                onTriggerVibe(e, 1);
                onQueryChange('');
                onCategoryChange('all');
              }}
              className="btn-vibe btn-rose-glow mt-5 min-h-[44px] rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
            >
              Show All 131 Templates
            </button>
          </div>
        ) : (
          <div ref={virtualGridRef} data-testid="virtual-template-grid-wrapper">
            {topSpacerHeight > 0 && (
              <div aria-hidden="true" style={{ height: `${topSpacerHeight}px` }} />
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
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
            <div className="space-y-4 py-4">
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
      <section id="how-it-works" className="section-perf-contain scroll-mt-24 pt-16">
        <div className="mb-8 text-center">
          <h2 className="font-display text-balance text-3xl font-semibold tracking-tight text-white">
            How the 10-step gift flow works
          </h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-[#cbbcc3] sm:text-base">
            Five effortless steps to send a custom keepsake, and five unforgettable moments when your partner opens it.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="glass-surface contain-layout-paint rounded-2xl p-6">
            <h3 className="font-display text-xl font-semibold text-[#ffd8e2]">
              Sender Journey (Steps 1–5)
            </h3>
            <ol className="mt-4 space-y-3">
              {SENDER_STEPS.map((label, i) => {
                const stepNum = i + 1;
                const active = senderStep >= stepNum;
                return (
                  <li
                    key={label}
                    className="flex items-center gap-3 border-b border-white/6 pb-3 last:border-b-0 last:pb-0"
                  >
                    <span
                      className={`font-mono-code flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-semibold ${
                        active
                          ? 'bg-[#f45b84] text-white'
                          : 'bg-white/6 text-[#b9a7b0]'
                      }`}
                    >
                      0{stepNum}
                    </span>
                    <span className="text-sm text-[#f1e6ec]">{label}</span>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="glass-surface contain-layout-paint rounded-2xl p-6">
            <h3 className="font-display text-xl font-semibold text-[#f5d6ba]">
              Receiver Journey (Steps 6–10)
            </h3>
            <ol className="mt-4 space-y-3">
              {RECEIVER_STEPS.map((label, i) => {
                const stepNum = i + 1;
                const active = receiverStep >= stepNum;
                return (
                  <li
                    key={label}
                    className="flex items-center gap-3 border-b border-white/6 pb-3 last:border-b-0 last:pb-0"
                  >
                    <span
                      className={`font-mono-code flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-semibold ${
                        active
                          ? 'bg-[#f5d6ba] text-[#140d18]'
                          : 'bg-white/6 text-[#b9a7b0]'
                      }`}
                    >
                      {String(stepNum + 5).padStart(2, '0')}
                    </span>
                    <span className="text-sm text-[#f1e6ec]">{label}</span>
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
