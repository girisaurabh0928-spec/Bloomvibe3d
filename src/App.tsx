import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, VolumeX, X } from 'lucide-react';
import {
  CATEGORIES,
  TEMPLATES,
  filterTemplates,
  formatTemplateNumber,
  getExactTemplateNumber,
  getTemplateById,
} from './data/templates';
import type { BloomTemplate, CategoryId, SharePayload } from './types';
import { parseShareParams } from './utils/shareLink';
import { isSoundEnabled, playChime, setSoundEnabled, unlockAudio } from './utils/audio';
import { ParticleBurstOverlay, triggerVibeBurst } from './components/ParticleBurstOverlay';
import { Bouquet3DViewport } from './components/Bouquet3DViewport';
import { CodeModal } from './components/CodeModal';
import { TemplateCard } from './components/TemplateCard';
import { ShareCustomizerModal, type PreviewGiftCustom } from './components/ShareCustomizerModal';
import { GiftExperienceModal } from './components/GiftExperienceModal';
import { MiniGamesSection } from './components/MiniGamesSection';
import { InquiryModal } from './components/InquiryModal';
import { AdSlot } from './components/AdSlot';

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

export default function App() {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<CategoryId | 'all'>('all');
  const [soundOn, setSoundOn] = useState(isSoundEnabled());
  const [codeTemplate, setCodeTemplate] = useState<BloomTemplate | null>(null);
  const [shareTemplate, setShareTemplate] = useState<BloomTemplate | null>(null);
  const [giftState, setGiftState] = useState<{
    template: BloomTemplate;
    payload: SharePayload;
    locked: boolean;
    skipSeal?: boolean;
    isReceiverLink?: boolean;
  } | null>(null);
  const [showInquiry, setShowInquiry] = useState(false);
  const [senderStep, setSenderStep] = useState(1);
  const [receiverStep, setReceiverStep] = useState(0);
  const [visibleCount, setVisibleCount] = useState(4);
  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);

  const heroTemplate = TEMPLATES[0];
  const anyModalOpen = Boolean(codeTemplate || shareTemplate || giftState || showInquiry);

  // Signal shared background 3D grid canvas to auto-pause while any modal is open
  useEffect(() => {
    document.body.dataset.modalOpen = anyModalOpen ? 'true' : 'false';
    return () => {
      document.body.dataset.modalOpen = 'false';
    };
  }, [anyModalOpen]);

  // Unlock Web Audio on first user interaction for iOS Safari
  useEffect(() => {
    const onFirstTap = () => {
      unlockAudio();
      window.removeEventListener('pointerdown', onFirstTap);
      window.removeEventListener('touchstart', onFirstTap);
    };
    window.addEventListener('pointerdown', onFirstTap, { passive: true });
    window.addEventListener('touchstart', onFirstTap, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', onFirstTap);
      window.removeEventListener('touchstart', onFirstTap);
    };
  }, []);

  // Zero-backend deep-link detection (?t=...&to=...&msg=...&from=...&q=...&y=...&n=...)
  useEffect(() => {
    const parsed = parseShareParams(window.location.search);
    if (!parsed) return;
    const urlParams = new URLSearchParams(window.location.search);
    const customQ = urlParams.get('q')?.trim();
    const customY = urlParams.get('y')?.trim();
    const customN = urlParams.get('n')?.trim();

    const baseMatched = getTemplateById(parsed.templateId) ?? TEMPLATES[0];
    const matched: BloomTemplate =
      customQ || customY || customN
        ? {
            ...baseMatched,
            kind: 'uncatchable',
            headline: customQ || baseMatched.headline,
            yesLabel: customY || baseMatched.yesLabel,
            noLabel: customN || baseMatched.noLabel,
          }
        : baseMatched;

    setGiftState({
      template: matched,
      payload: parsed,
      locked: matched.kind === 'uncatchable',
      isReceiverLink: true,
    });
    setReceiverStep(1);
  }, []);

  const triggerVibe = useCallback(
    (event?: React.MouseEvent<HTMLElement>, pitch = 1) => {
      unlockAudio();
      playChime(pitch);
      if (event) {
        const x = event.clientX || window.innerWidth / 2;
        const y = event.clientY || window.innerHeight / 2;
        triggerVibeBurst(x, y, 14, false);
      }
    },
    [],
  );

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

  // Sub-0.1s initial paint: reset to 4 DOM cards when query/category changes
  useEffect(() => {
    setVisibleCount(4);
  }, [query, activeCategory]);

  const renderedTemplates = useMemo(
    () => filteredTemplates.slice(0, visibleCount),
    [filteredTemplates, visibleCount],
  );
  const hasMoreTemplates = visibleCount < filteredTemplates.length;

  // Progressively mount 4 more template cards via IntersectionObserver sentinel as user scrolls
  useEffect(() => {
    const sentinel = loadMoreSentinelRef.current;
    if (!sentinel || !hasMoreTemplates) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      setVisibleCount(filteredTemplates.length);
      return undefined;
    }

    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => Math.min(prev + 4, filteredTemplates.length));
        }
      },
      { rootMargin: '80px 0px', threshold: 0.01 },
    );
    io.observe(sentinel);
    return () => io.disconnect();
  }, [hasMoreTemplates, filteredTemplates.length, visibleCount]);

  const openTemplateInstant = useCallback((tpl: BloomTemplate) => {
    setGiftState({
      template: tpl,
      payload: {
        templateId: tpl.id,
        toName: tpl.kind === 'uncatchable' ? 'You' : 'Someone Special',
        message: tpl.defaultMessage,
        fromName: 'BloomVibe3D',
      },
      locked: false,
      skipSeal: tpl.kind !== 'uncatchable',
    });
  }, []);

  const handleToggleSound = (e: React.MouseEvent<HTMLButtonElement>) => {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
    if (next) {
      unlockAudio();
      playChime(1.2);
      triggerVibeBurst(e.clientX, e.clientY, 10, false);
    }
  };

  const handleOpenShare = useCallback(
    (template: BloomTemplate, e: React.MouseEvent<HTMLButtonElement>) => {
      triggerVibe(e, 1.06);
      setShareTemplate(template);
      setSenderStep(2);
    },
    [triggerVibe],
  );

  const handleOpenCode = useCallback(
    (template: BloomTemplate, e: React.MouseEvent<HTMLButtonElement>) => {
      triggerVibe(e, 0.94);
      setCodeTemplate(template);
    },
    [triggerVibe],
  );

  const handlePreviewGiftFromCustomizer = useCallback(
    (payload: SharePayload, custom?: PreviewGiftCustom) => {
      const baseTpl = getTemplateById(payload.templateId) ?? TEMPLATES[0];
      const hasCustomQuestion = Boolean(
        custom?.question?.trim() || custom?.yesLabel?.trim() || custom?.noLabel?.trim(),
      );
      const tpl: BloomTemplate = hasCustomQuestion
        ? {
            ...baseTpl,
            kind: 'uncatchable',
            headline: custom?.question?.trim() || baseTpl.headline,
            yesLabel: custom?.yesLabel?.trim() || baseTpl.yesLabel,
            noLabel: custom?.noLabel?.trim() || baseTpl.noLabel,
          }
        : baseTpl;
      setShareTemplate(null);
      setGiftState({
        template: tpl,
        payload,
        locked: tpl.kind === 'uncatchable',
        isReceiverLink: true,
      });
    },
    [],
  );

  const handleCloseGift = useCallback(() => {
    setGiftState(null);
    if (window.location.search.includes('t=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const scrollToSection = (id: string, e: React.MouseEvent<HTMLElement>) => {
    e.preventDefault();
    triggerVibe(e, 1);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Insert lazy-loaded ad slots cleanly across the grid (#ad-slot-1 after row 1, #ad-slot-2..7 down the grid)
  const getAdSlotAfterIndex = (idx: number): number | null => {
    const breakpoints = [3, 11, 27, 47, 71, 95, 119];
    const slotOffset = breakpoints.indexOf(idx);
    return slotOffset >= 0 ? slotOffset + 1 : null;
  };

  return (
    <div className="min-h-[100dvh] overflow-x-hidden">
      <ParticleBurstOverlay />

      {/* Top Bar Contract: Brand | Nav Links | 1 Primary Action */}
      <header className="glass-nav sticky top-0 z-40">
        <div className="mx-auto flex h-12 max-w-7xl items-center justify-between gap-4 px-4 sm:h-[52px] sm:gap-8 sm:px-6">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              triggerVibe(e, 1.1);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-display shrink-0 whitespace-nowrap text-lg font-semibold tracking-tight text-[#faf3f5] sm:text-xl"
          >
            BloomVibe3D
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-6 text-xs font-medium text-[#d8c8d0] md:flex sm:text-sm"
          >
            <a
              href="#templates"
              onClick={(e) => scrollToSection('templates', e)}
              className="whitespace-nowrap shrink-0 transition hover:text-white"
            >
              Templates
            </a>
            <a
              href="#mini-games"
              onClick={(e) => scrollToSection('mini-games', e)}
              className="whitespace-nowrap shrink-0 transition hover:text-white"
            >
              Mini-Games
            </a>
            <button
              type="button"
              onClick={(e) => {
                triggerVibe(e, 1.06);
                setGiftState({
                  template: heroTemplate,
                  payload: {
                    templateId: heroTemplate.id,
                    toName: 'Someone Special',
                    message: heroTemplate.defaultMessage,
                    fromName: 'BloomVibe3D',
                  },
                  locked: false,
                  skipSeal: true,
                });
              }}
              className="whitespace-nowrap shrink-0 transition hover:text-white"
            >
              3D Studio
            </button>
            <button
              type="button"
              onClick={(e) => {
                triggerVibe(e, 1.05);
                setShowInquiry(true);
              }}
              className="whitespace-nowrap shrink-0 transition hover:text-white"
            >
              DFY Setup
            </button>
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleToggleSound}
              aria-label={soundOn ? 'Mute chimes and music' : 'Enable chimes and music'}
              className="btn-vibe flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-white/5 text-[#e9dce2] hover:bg-white/10"
            >
              {soundOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            </button>

            <button
              type="button"
              onClick={(e) => {
                triggerVibe(e, 1.12);
                setShareTemplate(heroTemplate);
                setSenderStep(2);
              }}
              className="btn-vibe btn-rose-glow min-h-[32px] whitespace-nowrap shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white"
            >
              Create Gift
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        {/* Ultra-Slim 2-Button Bar */}
        <section
          id="studio-preview"
          data-testid="hero-showcase-section"
          className="flex flex-col gap-2 pb-2 pt-2.5 sm:gap-2.5 sm:pt-3"
        >
          <div className="grid w-full grid-cols-2 gap-2 sm:mx-auto sm:flex sm:w-auto sm:items-center sm:justify-center sm:gap-3">
            <button
              type="button"
              data-testid="hero-explore-bouquets-btn"
              onClick={(e) => {
                setActiveCategory('all');
                setQuery('');
                scrollToSection('templates', e);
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
                setActiveCategory('uncatchable-no');
                setQuery('');
                scrollToSection('templates', e);
              }}
              className="btn-vibe btn-code-glow flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-center text-[11px] font-semibold leading-snug text-[#f5d6ba] sm:min-h-[40px] sm:w-auto sm:whitespace-nowrap sm:px-4 sm:text-sm"
            >
              <span aria-hidden="true" className="shrink-0">🎮</span>
              <span>Play Question Game with Partner</span>
            </button>
          </div>
        </section>

        {/* Sticky Instant Number & Keyword Search Bar Right Below Two Buttons */}
        <div
          id="template-search-bar"
          className="glass-surface sticky top-[48px] z-30 mb-2.5 rounded-xl p-1.5 shadow-xl sm:top-[52px] sm:p-2"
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
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return;
                  const target =
                    exactMatchedTemplate ??
                    (filteredTemplates.length === 1 ? filteredTemplates[0] : null);
                  if (target) {
                    e.preventDefault();
                    unlockAudio();
                    playChime(1.1);
                    openTemplateInstant(target);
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
                    triggerVibe(e, 0.9);
                    setQuery('');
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
                  triggerVibe(e, 1.12);
                  openTemplateInstant(exactMatchedTemplate);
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

        {/* Compact Live #1 Glowing 3D Bouquet */}
        <div className="pb-3 sm:pb-4">
          <Bouquet3DViewport
            template={heroTemplate}
            showControls
            showDedication={false}
            initialElapsed={0}
            paused={anyModalOpen}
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
                triggerVibe(e, 1);
                setActiveCategory('all');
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
                  triggerVibe(e, 1.02);
                  setActiveCategory(cat.id);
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
                  triggerVibe(e, 1);
                  setQuery('');
                  setActiveCategory('all');
                }}
                className="btn-vibe btn-rose-glow mt-5 min-h-[44px] rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
              >
                Show All 131 Templates
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {renderedTemplates.map((template, idx) => {
                  const adSlotNum = activeCategory === 'all' && !query ? getAdSlotAfterIndex(idx) : null;
                  return (
                    <Fragment key={template.id}>
                      <TemplateCard
                        template={template}
                        highlighted={exactIdQuery === template.id}
                        onShare={handleOpenShare}
                        onSeeCode={handleOpenCode}
                      />
                      {adSlotNum !== null && (
                        <div className="col-span-full py-4">
                          <AdSlot slotNumber={adSlotNum} />
                        </div>
                      )}
                    </Fragment>
                  );
                })}
              </div>

              {hasMoreTemplates && (
                <div
                  ref={loadMoreSentinelRef}
                  data-testid="grid-load-more-sentinel"
                  aria-hidden="true"
                  className="h-6 w-full"
                />
              )}
            </>
          )}
        </section>

        {/* 10 Interactive Mini-Games + Custom Question No-Escape Builder */}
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
            setGiftState({
              template: customTemplate,
              payload: {
                templateId: customTemplate.id,
                toName,
                message: successMessage,
                fromName,
              },
              locked: true,
            });
          }}
        />

        {/* 10-Step Engagement Funnel Section */}
        <section id="how-it-works" className="scroll-mt-24 pt-16">
          <div className="mb-8 text-center">
            <h2 className="font-display text-balance text-3xl font-semibold tracking-tight text-white">
              How the 10-step gift flow works
            </h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm text-[#cbbcc3] sm:text-base">
              Five effortless steps to send a custom keepsake, and five unforgettable moments when your partner opens it.
            </p>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="glass-surface rounded-2xl p-6">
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

            <div className="glass-surface rounded-2xl p-6">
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
      </main>

      {/* Footer with Global Client DFY CTA */}
      <footer className="border-t border-white/10 bg-[#0a070d]/90">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-6 px-4 py-10 text-center sm:px-6">
          <button
            type="button"
            data-testid="footer-dfy-cta-btn"
            onClick={(e) => {
              triggerVibe(e, 1.05);
              setShowInquiry(true);
            }}
            className="btn-vibe btn-rose-glow min-h-[50px] max-w-full rounded-2xl px-6 py-3 text-sm font-semibold text-white"
          >
            🚀 Want Your Own Viral Website &amp; AI Traffic Agent Setup? ($39 / ₹2,999)
          </button>

          <p className="text-xs text-[#9e8b95]">
            BloomVibe3D · Built for instant sharing across UK, Canada &amp; US · © {new Date().getFullYear()}
          </p>
        </div>
      </footer>

      {/* Active Modals */}
      {codeTemplate && (
        <CodeModal
          template={codeTemplate}
          onClose={() => setCodeTemplate(null)}
          onVibe={(e) => triggerVibe(e, 1.02)}
        />
      )}

      {shareTemplate && (
        <ShareCustomizerModal
          template={shareTemplate}
          onClose={() => setShareTemplate(null)}
          onPreviewGift={handlePreviewGiftFromCustomizer}
          onVibe={(e) => triggerVibe(e, 1.08)}
          onStepChange={setSenderStep}
        />
      )}

      {giftState && (
        <GiftExperienceModal
          template={giftState.template}
          payload={giftState.payload}
          isYesLocked={giftState.locked}
          skipSeal={giftState.skipSeal}
          isReceiverLink={giftState.isReceiverLink}
          onClose={handleCloseGift}
          onSendBack={(tpl) => {
            setGiftState(null);
            setShareTemplate(tpl);
            setSenderStep(2);
          }}
          onVibe={(e) => triggerVibe(e, 1.1)}
          onReceiverStep={setReceiverStep}
        />
      )}

      {showInquiry && (
        <InquiryModal
          onClose={() => setShowInquiry(false)}
          onVibe={(e) => triggerVibe(e, 1.04)}
        />
      )}
    </div>
  );
}
