import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { completePreloader, setPreloaderProgress } from './utils/preloader';
import { trackEvent } from './utils/analytics';
import {
  generateNewYearEmbedHtml,
  generateNewYearShareCode,
} from './utils/newYearCodeGenerator';
import { NEW_YEAR_PRESETS, parseNewYearPresetIndex } from './data/newYear2027';
import { Bouquet3DViewport } from './components/Bouquet3DViewport';
import { TemplateCard } from './components/TemplateCard';
import type { PreviewGiftCustom } from './components/ShareCustomizerModal';
import { LiveVisitorBadge } from './components/LiveVisitorBadge';
import { RunningBoyPreloader } from './components/RunningBoyPreloader';
import {
  MediumRectAdCard,
  MobileBottomAdStrip,
} from './components/AdsterraUnits';

const ParticleBurstOverlay = lazy(() =>
  import('./components/ParticleBurstOverlay').then((m) => ({ default: m.ParticleBurstOverlay })),
);

let cachedBurstFn: ((x: number, y: number, count?: number, celebration?: boolean) => void) | null =
  null;
function fireSparkleBurst(x: number, y: number, count = 14, celebration = false): void {
  if (cachedBurstFn) {
    cachedBurstFn(x, y, count, celebration);
    return;
  }
  void import('./components/ParticleBurstOverlay').then((m) => {
    cachedBurstFn = m.triggerVibeBurst;
    m.triggerVibeBurst(x, y, count, celebration);
  });
}

const MiniGamesSection = lazy(() =>
  import('./components/MiniGamesSection').then((m) => ({ default: m.MiniGamesSection })),
);

const CodeModal = lazy(() =>
  import('./components/CodeModal').then((m) => ({ default: m.CodeModal })),
);
const ShareCustomizerModal = lazy(() =>
  import('./components/ShareCustomizerModal').then((m) => ({ default: m.ShareCustomizerModal })),
);
const GiftExperienceModal = lazy(() =>
  import('./components/GiftExperienceModal').then((m) => ({ default: m.GiftExperienceModal })),
);
if (
  typeof window !== 'undefined' &&
  (window.location.search.includes('t=') || window.location.search.includes('gift=1'))
) {
  void import('./components/GiftExperienceModal');
}
const InquiryModal = lazy(() =>
  import('./components/InquiryModal').then((m) => ({ default: m.InquiryModal })),
);
const NewYear2027Scene = lazy(() =>
  import('./components/NewYear2027Scene').then((m) => ({ default: m.NewYear2027Scene })),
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

export default function App() {
  const [query, setQuery] = useState('');
  const [activeTheme, setActiveTheme] = useState<'bouquets' | 'newyear2027'>('bouquets');
  const [showGlobalPreloader, setShowGlobalPreloader] = useState(true);
  const [newYearPresetIdx, setNewYearPresetIdx] = useState(0);
  const [showNewYearFullReveal, setShowNewYearFullReveal] = useState(false);
  const [activeCategory, setActiveCategory] = useState<CategoryId | 'all'>('all');
  const [soundOn, setSoundOn] = useState(isSoundEnabled());
  const [codeTemplate, setCodeTemplate] = useState<BloomTemplate | null>(null);
  const [newYearCodePayload, setNewYearCodePayload] = useState<{
    shareUrl: string;
    message: string;
  } | null>(null);
  const [shareTemplate, setShareTemplate] = useState<BloomTemplate | null>(null);
  const [giftState, setGiftState] = useState<{
    template: BloomTemplate;
    payload: SharePayload;
    locked: boolean;
    skipSeal?: boolean;
    isReceiverLink?: boolean;
    isNewYearReveal?: boolean;
  } | null>(null);
  const [showInquiry, setShowInquiry] = useState(false);
  const [senderStep, setSenderStep] = useState(1);
  const [receiverStep, setReceiverStep] = useState(0);
  const [gridCols, setGridCols] = useState(() =>
    typeof window !== 'undefined' ? getGridColumns(window.innerWidth) : 4,
  );
  const [rowStride, setRowStride] = useState(CARD_ROW_STRIDE_PX);
  const [windowStart, setWindowStart] = useState(0);
  const [opensBump, setOpensBump] = useState(0);
  const virtualGridRef = useRef<HTMLDivElement | null>(null);

  const heroTemplate = TEMPLATES[0];
  const anyModalOpen = Boolean(
    codeTemplate || shareTemplate || giftState || showInquiry || showNewYearFullReveal,
  );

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

  // Zero-backend deep-link detection (?theme=newyear2027 OR ?t=...&gift=1...)
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('theme') === 'newyear2027') {
      const presetIdx = parseNewYearPresetIndex(urlParams.get('ny'));
      setActiveTheme('newyear2027');
      setNewYearPresetIdx(presetIdx);
      setGiftState({
        template: TEMPLATES[0],
        payload: {
          templateId: TEMPLATES[0].id,
          toName: '',
          message: NEW_YEAR_PRESETS[presetIdx],
          fromName: '',
        },
        locked: false,
        skipSeal: false,
        isReceiverLink: true,
        isNewYearReveal: true,
      });
      completePreloader();
      return;
    }

    const parsed = parseShareParams(window.location.search);
    if (!parsed) return;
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
      skipSeal: false,
      isReceiverLink: true,
    });
    setReceiverStep(1);
  }, []);

  useEffect(() => {
    const prefetchTimer = window.setTimeout(() => {
      void import('./components/NewYear2027Scene');
    }, 180);
    return () => window.clearTimeout(prefetchTimer);
  }, []);

  const handleHeroReady = useCallback(() => {
    setPreloaderProgress(96);
    completePreloader();
  }, []);

  const triggerVibe = useCallback(
    (event?: React.MouseEvent<HTMLElement>, pitch = 1) => {
      unlockAudio();
      playChime(pitch);
      if (event) {
        const x = event.clientX || window.innerWidth / 2;
        const y = event.clientY || window.innerHeight / 2;
        fireSparkleBurst(x, y, 14, false);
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

  // Reset virtual scroll window to first 6 cards when query or category changes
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

  const openTemplateInstant = useCallback((tpl: BloomTemplate) => {
    setOpensBump((n) => n + 1);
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
      fireSparkleBurst(e.clientX, e.clientY, 10, false);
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
      trackEvent('code_viewed', {
        template_id: template.id,
        template_name: template.name,
      });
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
    if (window.location.search.includes('t=') || window.location.search.includes('gift=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const scrollToSection = (id: string, e: React.MouseEvent<HTMLElement>) => {
    e.preventDefault();
    triggerVibe(e, 1);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-[100dvh] overflow-x-hidden">
      <Suspense fallback={null}>
        <ParticleBurstOverlay />
      </Suspense>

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
        {/* Ultra-Luxury Minimalist Top Switcher Pill (Apple / Stripe inspired) */}
        <div className="flex justify-center pb-1.5 pt-2.5 sm:pt-3">
          <div
            role="tablist"
            aria-label="Experience theme switcher"
            data-testid="theme-switcher-pill"
            className="inline-flex items-center gap-1 rounded-full border border-white/[0.11] bg-[#0a090e]/88 p-1 shadow-[0_10px_32px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-xl"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTheme === 'bouquets'}
              data-testid="switch-bouquets-pill"
              onClick={(e) => {
                triggerVibe(e, 1.0);
                setActiveTheme('bouquets');
                setShowNewYearFullReveal(false);
              }}
              className={`min-h-[34px] whitespace-nowrap rounded-full px-3.5 text-xs font-medium tracking-[-0.01em] transition-all sm:px-4 sm:text-[13px] ${
                activeTheme === 'bouquets'
                  ? 'bg-white/[0.12] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]'
                  : 'text-[#a89ea6] hover:text-white'
              }`}
            >
              3D Rose Bouquets <span aria-hidden="true">🌹</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTheme === 'newyear2027'}
              data-testid="switch-newyear-pill"
              onClick={(e) => {
                triggerVibe(e, 1.08);
                setActiveTheme('newyear2027');
                setShowNewYearFullReveal(false);
              }}
              className={`min-h-[34px] whitespace-nowrap rounded-full px-3.5 text-xs font-medium tracking-[-0.01em] transition-all sm:px-4 sm:text-[13px] ${
                activeTheme === 'newyear2027'
                  ? 'bg-[linear-gradient(135deg,rgba(245,215,145,0.24)_0%,rgba(201,159,74,0.16)_100%)] text-[#FFF5DC] ring-1 ring-[#F5D791]/45 shadow-[0_0_18px_rgba(245,215,145,0.18)]'
                  : 'text-[#d9c9a4]/85 hover:text-[#FFF5DC]'
              }`}
            >
              New Year 2027 <span aria-hidden="true">🎆</span>
            </button>
          </div>
        </div>

        {activeTheme === 'newyear2027' && !showNewYearFullReveal && !giftState?.isNewYearReveal && (
          <Suspense
            fallback={
              <div className="flex h-[46dvh] min-h-[250px] items-center justify-center rounded-2xl border border-white/[0.08] bg-[#050507] text-xs font-medium tracking-[0.22em] text-[#F5D791]/80 uppercase min-[769px]:h-auto min-[769px]:min-h-[66vh] min-[769px]:rounded-3xl">
                Preparing Obsidian Sky…
              </div>
            }
          >
            <NewYear2027Scene
              initialPresetIndex={newYearPresetIdx}
              onPresetChange={setNewYearPresetIdx}
              onOpenCodeModal={(shareUrl, message) =>
                setNewYearCodePayload({ shareUrl, message })
              }
              onPreviewGiftBox={(idx) => {
                setNewYearPresetIdx(idx);
                setGiftState({
                  template: heroTemplate,
                  payload: {
                    templateId: heroTemplate.id,
                    toName: '',
                    message: NEW_YEAR_PRESETS[idx],
                    fromName: '',
                  },
                  locked: false,
                  skipSeal: false,
                  isReceiverLink: false,
                  isNewYearReveal: true,
                });
              }}
            />
          </Suspense>
        )}

        <div className={activeTheme === 'newyear2027' ? 'hidden' : 'contents'}>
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

            <div className="col-span-2 flex justify-center sm:col-span-1">
              <LiveVisitorBadge opensBump={opensBump} />
            </div>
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

        {/* Live #1 Glowing 3D Blooming Rose Bouquet */}
        <div className="pb-3 sm:pb-4">
          <Bouquet3DViewport
            template={heroTemplate}
            showControls
            showDedication={false}
            initialElapsed={0}
            paused={anyModalOpen}
            onFirstFrameReady={handleHeroReady}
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
                    onShare={handleOpenShare}
                    onSeeCode={handleOpenCode}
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
        </div>
      </main>

      {/* Footer with Global Client DFY CTA */}
      <footer className="section-perf-contain border-t border-white/10 bg-[#0a070d]/90 pb-20">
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

      {/* Active Modals (Deferred Lazy Chunks Loaded Only On Interaction) */}
      <Suspense
        fallback={
          giftState ? (
            <div className="fixed inset-0 z-[80] bg-[#07040a]/95" aria-hidden="true" />
          ) : null
        }
      >
        {codeTemplate && (
          <CodeModal
            template={codeTemplate}
            onClose={() => setCodeTemplate(null)}
            onVibe={(e) => triggerVibe(e, 1.02)}
          />
        )}

        {!codeTemplate && newYearCodePayload && (
          <CodeModal
            template={heroTemplate}
            headerLabel="2027 · Grand Finale Waterfront Show"
            modalTitle="Happy New Year 2027 — Embed & Share Code"
            tabLabels={['HTML Embed', 'Shareable URL']}
            customSnippets={[
              generateNewYearEmbedHtml(newYearCodePayload.shareUrl, newYearCodePayload.message),
              generateNewYearShareCode(newYearCodePayload.shareUrl, newYearCodePayload.message),
            ]}
            onClose={() => setNewYearCodePayload(null)}
            onVibe={(e) => triggerVibe(e, 1.02)}
          />
        )}

        {shareTemplate && (
          <ShareCustomizerModal
            template={shareTemplate}
            isOpen={Boolean(shareTemplate)}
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
            sealedSubtitle={
              giftState.isNewYearReveal
                ? 'Tap anywhere to unwrap your New Year 2027 surprise ✨'
                : undefined
            }
            onUnboxOverride={
              giftState.isNewYearReveal
                ? () => {
                    setGiftState(null);
                    setActiveTheme('newyear2027');
                    setShowNewYearFullReveal(true);
                  }
                : undefined
            }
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

        {showNewYearFullReveal && (
          <NewYear2027Scene
            initialPresetIndex={newYearPresetIdx}
            onPresetChange={setNewYearPresetIdx}
            fullScreenReveal
            onBackToBouquets={() => {
              setShowNewYearFullReveal(false);
            }}
          />
        )}

        {showInquiry && (
          <InquiryModal
            onClose={() => setShowInquiry(false)}
            onVibe={(e) => triggerVibe(e, 1.04)}
          />
        )}
      </Suspense>

      <MobileBottomAdStrip
        hidden={Boolean(
          codeTemplate || newYearCodePayload || shareTemplate || giftState || showInquiry,
        )}
      />

      {showGlobalPreloader && (
        <RunningBoyPreloader
          contained={false}
          label="DELIVERING YOUR 3D SURPRISE... 🌹"
          durationMs={1400}
          onComplete={() => setShowGlobalPreloader(false)}
        />
      )}
    </div>
  );
}
