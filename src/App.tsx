import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { TEMPLATES, getTemplateById } from './data/templates';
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
import type { PreviewGiftCustom } from './components/ShareCustomizerModal';
import { RunningBoyPreloader } from './components/RunningBoyPreloader';
import { MobileBottomAdStrip } from './components/AdsterraUnits';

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

const BouquetsTabSection = lazy(() =>
  import('./components/BouquetsTabSection').then((m) => ({ default: m.BouquetsTabSection })),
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

export default function App() {
  const [query, setQuery] = useState('');
  const [activeTheme, setActiveTheme] = useState<'bouquets' | 'newyear2027'>(() =>
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('theme') === 'newyear2027'
      ? 'newyear2027'
      : 'bouquets',
  );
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
  const [opensBump, setOpensBump] = useState(0);
  const [secondaryTabReady, setSecondaryTabReady] = useState(false);

  const heroTemplate = TEMPLATES[0];
  const anyModalOpen = Boolean(
    codeTemplate || shareTemplate || giftState || showInquiry || showNewYearFullReveal,
  );
  const isNewYearInlineActive =
    activeTheme === 'newyear2027' && !showNewYearFullReveal && !giftState?.isNewYearReveal;
  const isBouquetsActive = activeTheme === 'bouquets';

  // Signal shared background 3D grid canvas to auto-pause while any modal is open
  useEffect(() => {
    document.body.dataset.modalOpen = anyModalOpen ? 'true' : 'false';
    return () => {
      document.body.dataset.modalOpen = 'false';
    };
  }, [anyModalOpen]);

  // Preload & pre-warm the inactive tab silently after initial load (requestIdleCallback / 800ms) for 0ms instant switching
  useEffect(() => {
    let cancelled = false;
    let idleId = 0;
    let timerId = 0;
    const warmSecondary = () => {
      if (cancelled) return;
      void Promise.all([
        import('./components/NewYear2027Scene'),
        import('./three/newYear2027DroneScene'),
        import('./components/BouquetsTabSection'),
        import('./three/bouquetScene'),
      ]).then(() => {
        if (!cancelled) {
          setSecondaryTabReady(true);
        }
      });
    };

    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    };
    if (typeof w.requestIdleCallback === 'function') {
      idleId = w.requestIdleCallback(warmSecondary, { timeout: 800 });
    } else {
      timerId = window.setTimeout(warmSecondary, 800);
    }

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      const wCancel = window as Window & { cancelIdleCallback?: (id: number) => void };
      if (idleId && typeof wCancel.cancelIdleCallback === 'function') {
        wCancel.cancelIdleCallback(idleId);
      }
    };
  }, []);

  // Pause inactive bouquet grid rAF loop without destroying WebGL shaders/buffers for 0ms tab switches
  useEffect(() => {
    if (!isBouquetsActive && !secondaryTabReady) return;
    void import('./three/sharedBouquetRenderer').then(({ sharedBouquetRenderer }) => {
      sharedBouquetRenderer.setThemePaused(!isBouquetsActive);
    });
  }, [isBouquetsActive, secondaryTabReady]);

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

  const handleQuickOpenChime = useCallback(() => {
    unlockAudio();
    playChime(1.1);
  }, []);

  const handleLaunchCustomGift = useCallback((template: BloomTemplate, payload: SharePayload) => {
    setGiftState({
      template,
      payload,
      locked: true,
    });
  }, []);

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

        {(isNewYearInlineActive || secondaryTabReady) && (
          <div className={isNewYearInlineActive ? 'block' : 'hidden'} aria-hidden={!isNewYearInlineActive}>
            <Suspense
              fallback={
                <div className="flex h-[46dvh] min-h-[250px] items-center justify-center rounded-2xl border border-white/[0.08] bg-[#050507] text-xs font-medium tracking-[0.22em] text-[#F5D791]/80 uppercase min-[769px]:h-auto min-[769px]:min-h-[66vh] min-[769px]:rounded-3xl">
                  Preparing Obsidian Sky…
                </div>
              }
            >
              <NewYear2027Scene
                initialPresetIndex={newYearPresetIdx}
                paused={!isNewYearInlineActive || anyModalOpen}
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
          </div>
        )}

        {(isBouquetsActive || secondaryTabReady) && (
          <div className={isBouquetsActive ? 'block' : 'hidden'} aria-hidden={!isBouquetsActive}>
            <Suspense
              fallback={
                <div className="mt-4 flex h-[44dvh] min-h-[260px] items-center justify-center rounded-2xl border border-white/10 bg-[#110a15] text-xs font-medium tracking-[0.2em] text-[#f5d6ba]/80 uppercase sm:h-[48dvh]">
                  Loading 3D Rose Bouquets…
                </div>
              }
            >
              <BouquetsTabSection
                query={query}
                onQueryChange={setQuery}
                activeCategory={activeCategory}
                onCategoryChange={setActiveCategory}
                heroTemplate={heroTemplate}
                paused={anyModalOpen || !isBouquetsActive}
                opensBump={opensBump}
                senderStep={senderStep}
                receiverStep={receiverStep}
                onOpenTemplateInstant={openTemplateInstant}
                onHeroReady={handleHeroReady}
                onTriggerVibe={triggerVibe}
                onQuickOpenChime={handleQuickOpenChime}
                onOpenShare={handleOpenShare}
                onOpenCode={handleOpenCode}
                onLaunchCustomGift={handleLaunchCustomGift}
                onScrollToSection={scrollToSection}
              />
            </Suspense>
          </div>
        )}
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
