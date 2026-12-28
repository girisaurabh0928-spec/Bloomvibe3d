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
import { LiveVisitorBadge } from './components/LiveVisitorBadge';
import {
  MAX_PARAM_LENGTH,
  isAutomatedBotClient,
  sanitizeCareNote,
  sanitizePlainText,
  sanitizeShareText,
  sanitizeThemeParam,
} from './utils/security';
import { DEFAULT_CARE_NOTE_MESSAGE } from './data/careNote';
import {
  DEFAULT_HOME_SEO,
  NEW_YEAR_ROUTE,
  getMoodById,
  getMoodByPathname,
  isNewYearRoute,
  sanitizeRecipientInput,
  sanitizeRecipientName,
  type MoodId,
} from './data/seasonalHub';
import { applyRouteSeo } from './utils/seo';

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
  const [activeMoodId, setActiveMoodId] = useState<MoodId | null>(() =>
    typeof window !== 'undefined' ? getMoodByPathname(window.location.pathname)?.id ?? null : null,
  );
  const [recipientName, setRecipientName] = useState(() =>
    typeof window !== 'undefined'
      ? sanitizeRecipientName(new URLSearchParams(window.location.search).get('to'))
      : '',
  );
  const [careNoteMessage, setCareNoteMessage] = useState(() => {
    if (typeof window === 'undefined') return DEFAULT_CARE_NOTE_MESSAGE;
    const incoming = sanitizeCareNote(new URLSearchParams(window.location.search).get('note'));
    return incoming || DEFAULT_CARE_NOTE_MESSAGE;
  });
  const [autoOpenNote, setAutoOpenNote] = useState(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(new URLSearchParams(window.location.search).get('note'));
  });
  const [activeTheme, setActiveTheme] = useState<'bouquets' | 'newyear2027'>(() => {
    if (typeof window === 'undefined') return 'bouquets';
    if (isNewYearRoute(window.location.pathname)) return 'newyear2027';
    return sanitizeThemeParam(new URLSearchParams(window.location.search).get('theme'));
  });
  const [showGlobalPreloader, setShowGlobalPreloader] = useState(true);
  const [newYearPresetIdx, setNewYearPresetIdx] = useState(0);
  const [newYearCustomWish, setNewYearCustomWish] = useState('');
  const [isNewYearReceiverLink, setIsNewYearReceiverLink] = useState(false);
  const [showNewYearFullReveal, setShowNewYearFullReveal] = useState(false);
  const [activeCategory, setActiveCategory] = useState<CategoryId | 'all'>(() => {
    if (typeof window === 'undefined') return 'all';
    const initialMood = getMoodByPathname(window.location.pathname);
    return initialMood ? initialMood.categoryId : 'all';
  });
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

  const activeMood = getMoodById(activeMoodId);
  const heroTemplate = (activeMood && getTemplateById(activeMood.templateId)) || TEMPLATES[0];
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

  // Sync SEO meta tags and browser history when mood or theme changes
  useEffect(() => {
    if (activeTheme === 'newyear2027') {
      applyRouteSeo({
        title: '2027 — waterfront fireworks & wish link | bloomvibe3d',
        description:
          'sleek interactive waterfront fireworks and 2027 wish links. minimal, personalized, zero signup.',
        route: NEW_YEAR_ROUTE,
      });
      return;
    }
    if (activeMood) {
      applyRouteSeo({
        title: activeMood.seoTitle,
        description: activeMood.seoDescription,
        route: activeMood.route,
      });
      return;
    }
    applyRouteSeo(DEFAULT_HOME_SEO);
  }, [activeTheme, activeMood]);

  // Listen to browser Back/Forward across clean evergreen mood routes & /new-year-2027
  useEffect(() => {
    const onPopState = () => {
      if (isNewYearRoute(window.location.pathname)) {
        setActiveTheme('newyear2027');
        return;
      }
      const mood = getMoodByPathname(window.location.pathname);
      setActiveMoodId(mood?.id ?? null);
      if (mood) {
        setActiveCategory(mood.categoryId);
        setActiveTheme('bouquets');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Zero-backend deep-link detection (?theme=newyear2027 OR ?t=...&gift=1...) with strict XSS/length/phishing sanitization
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const routeMood = getMoodByPathname(window.location.pathname);
    const routeTemplate = (routeMood && getTemplateById(routeMood.templateId)) || TEMPLATES[0];

    // Direct shared Digital Care Letter link (?note=...&to=...) opens Note tab & auto-unfolds after 1.2s
    const incomingNote = sanitizeCareNote(urlParams.get('note'));
    if (incomingNote) {
      const noteTo = sanitizeRecipientName(urlParams.get('to'));
      setActiveTheme('bouquets');
      setActiveMoodId('sorry');
      setActiveCategory('cute-apology');
      setCareNoteMessage(incomingNote);
      if (noteTo) setRecipientName(noteTo);
      setAutoOpenNote(true);
      setReceiverStep(1);
      return;
    }

    const safeTheme = sanitizeThemeParam(urlParams.get('theme'));
    if (safeTheme === 'newyear2027') {
      const presetIdx = parseNewYearPresetIndex(urlParams.get('ny'));
      const sanitizedWish = sanitizeShareText(
        urlParams.get('wish') ?? urlParams.get('msg'),
        MAX_PARAM_LENGTH,
      );
      const sanitizedTo = sanitizeRecipientName(urlParams.get('to'));
      const sanitizedFrom = sanitizeShareText(urlParams.get('from'), 60);
      setActiveTheme('newyear2027');
      setNewYearPresetIdx(presetIdx);
      setNewYearCustomWish(sanitizedWish);
      setRecipientName(sanitizedTo);
      setIsNewYearReceiverLink(true);
      setGiftState({
        template: routeTemplate,
        payload: {
          templateId: routeTemplate.id,
          toName: sanitizedTo,
          message: sanitizedWish || NEW_YEAR_PRESETS[presetIdx],
          fromName: sanitizedFrom,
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
    if (parsed) {
      const customQ = sanitizeShareText(urlParams.get('q'), MAX_PARAM_LENGTH);
      const customY = sanitizeShareText(urlParams.get('y'), 40);
      const customN = sanitizeShareText(urlParams.get('n'), 40);

      const baseMatched = getTemplateById(parsed.templateId) ?? routeTemplate;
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
      return;
    }

    // Even when opened on home without ?t=, support & sanitize ?wish= / ?msg= / ?to= / ?from= if provided
    const standaloneMsg = sanitizeShareText(
      urlParams.get('wish') ?? urlParams.get('msg'),
      MAX_PARAM_LENGTH,
    );
    const standaloneTo = sanitizeRecipientName(urlParams.get('to'));
    const standaloneFrom = sanitizeShareText(urlParams.get('from'), 60);
    if (standaloneMsg || standaloneTo || standaloneFrom) {
      setGiftState({
        template: routeTemplate,
        payload: {
          templateId: routeTemplate.id,
          toName: standaloneTo,
          message: standaloneMsg || routeMood?.presetMessage || routeTemplate.defaultMessage,
          fromName: standaloneFrom,
        },
        locked: false,
        skipSeal: false,
        isReceiverLink: true,
      });
      setReceiverStep(1);
    }
  }, []);

  const handleHeroReady = useCallback(() => {
    setPreloaderProgress(96);
    completePreloader();
  }, []);

  const handleQueryChange = useCallback((nextQuery: string) => {
    setQuery(sanitizePlainText(nextQuery, { maxLength: MAX_PARAM_LENGTH }));
  }, []);

  const handleRecipientNameChange = useCallback((rawName: string) => {
    setRecipientName(sanitizeRecipientInput(rawName));
  }, []);

  const handleSelectMood = useCallback((moodId: MoodId) => {
    const mood = getMoodById(moodId);
    if (!mood) return;
    setActiveTheme('bouquets');
    setShowNewYearFullReveal(false);
    setActiveMoodId(mood.id);
    setActiveCategory(mood.categoryId);
    setQuery('');
    if (typeof window !== 'undefined' && window.location.pathname !== mood.route) {
      window.history.pushState({}, '', mood.route);
    }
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
    if (!isAutomatedBotClient()) {
      setOpensBump((n) => n + 1);
    }
    const cleanTo = sanitizeRecipientName(recipientName);
    setGiftState({
      template: tpl,
      payload: {
        templateId: tpl.id,
        toName: cleanTo || (tpl.kind === 'uncatchable' ? 'You' : ''),
        message:
          activeMood && tpl.id === activeMood.templateId
            ? activeMood.presetMessage
            : tpl.defaultMessage,
        fromName: 'BloomVibe3D',
      },
      locked: false,
      skipSeal: tpl.kind !== 'uncatchable',
    });
  }, [recipientName, activeMood]);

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
      const safeQ = sanitizeShareText(custom?.question, MAX_PARAM_LENGTH);
      const safeY = sanitizeShareText(custom?.yesLabel, 40);
      const safeN = sanitizeShareText(custom?.noLabel, 40);
      const hasCustomQuestion = Boolean(safeQ || safeY || safeN);
      const tpl: BloomTemplate = hasCustomQuestion
        ? {
            ...baseTpl,
            kind: 'uncatchable',
            headline: safeQ || baseTpl.headline,
            yesLabel: safeY || baseTpl.yesLabel,
            noLabel: safeN || baseTpl.noLabel,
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

  const isNightTheme =
    activeTheme === 'newyear2027' || (activeTheme === 'bouquets' && activeMoodId === 'sorry');

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.dataset.theme = isNightTheme ? 'night' : 'day';
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', isNightTheme ? '#09090B' : '#FAF7F2');
    }
  }, [isNightTheme]);

  return (
    <div className="bv-bg min-h-[100dvh] overflow-x-hidden">
      <Suspense fallback={null}>
        <ParticleBurstOverlay />
      </Suspense>

      {/* Serene Minimal Header: BloomVibe italic serif wordmark | quiet status + discreet sound toggle */}
      <header className="glass-nav sticky top-0 z-40">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4 sm:h-16 sm:px-6">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              triggerVibe(e, 1.04);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-editorial-italic bv-ink shrink-0 whitespace-nowrap text-[26px] font-normal leading-none tracking-[-0.01em] sm:text-[30px]"
          >
            BloomVibe
          </a>

          <div className="flex shrink-0 items-center gap-2">
            <LiveVisitorBadge opensBump={opensBump} />
            <button
              type="button"
              onClick={handleToggleSound}
              aria-label={soundOn ? 'Mute chimes and music' : 'Enable chimes and music'}
              className="btn-vibe bv-btn-outline flex h-8 w-8 shrink-0 items-center justify-center rounded-full border"
            >
              {soundOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="mx-auto max-w-5xl px-4 pb-16 sm:px-6">
        {/* Minimal Segmented Control (Bouquet · Heart Tree · 2027 · Note) */}
        <div className="flex justify-center pb-4 pt-4 sm:pb-5 sm:pt-6">
          <div
            role="tablist"
            aria-label="Interactive experiences"
            data-testid="theme-switcher-pill"
            className="no-scrollbar bv-surface-subtle inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full border p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={
                activeTheme === 'bouquets' &&
                activeMoodId !== 'birthday' &&
                activeMoodId !== 'sorry'
              }
              data-testid="switch-bouquets-pill"
              onClick={(e) => {
                triggerVibe(e, 1.0);
                setActiveTheme('bouquets');
                setActiveMoodId('love');
                setActiveCategory('i-love-you');
                setShowNewYearFullReveal(false);
                if (typeof window !== 'undefined' && window.location.pathname !== '/') {
                  window.history.pushState({}, '', '/');
                }
              }}
              className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-full px-3.5 text-[12px] font-medium tracking-[-0.01em] transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] sm:px-4 sm:text-[13px] ${
                activeTheme === 'bouquets' &&
                activeMoodId !== 'birthday' &&
                activeMoodId !== 'sorry'
                  ? 'bv-btn-primary'
                  : 'bv-ink-secondary hover:opacity-90'
              }`}
            >
              Bouquet
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTheme === 'bouquets' && activeMoodId === 'birthday'}
              data-testid="switch-heart-tree-pill"
              onClick={(e) => {
                triggerVibe(e, 1.05);
                handleSelectMood('birthday');
              }}
              className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-full px-3.5 text-[12px] font-medium tracking-[-0.01em] transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] sm:px-4 sm:text-[13px] ${
                activeTheme === 'bouquets' && activeMoodId === 'birthday'
                  ? 'bv-btn-primary'
                  : 'bv-ink-secondary hover:opacity-90'
              }`}
            >
              Heart Tree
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
                if (typeof window !== 'undefined' && window.location.pathname !== NEW_YEAR_ROUTE) {
                  window.history.pushState({}, '', NEW_YEAR_ROUTE);
                }
              }}
              className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-full px-3.5 text-[12px] font-medium tracking-[-0.01em] transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] sm:px-4 sm:text-[13px] ${
                activeTheme === 'newyear2027'
                  ? 'bv-btn-primary'
                  : 'bv-ink-secondary hover:opacity-90'
              }`}
            >
              2027
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTheme === 'bouquets' && activeMoodId === 'sorry'}
              data-testid="switch-midnight-pill"
              onClick={(e) => {
                triggerVibe(e, 0.96);
                handleSelectMood('sorry');
              }}
              className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-full px-3.5 text-[12px] font-medium tracking-[-0.01em] transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] sm:px-4 sm:text-[13px] ${
                activeTheme === 'bouquets' && activeMoodId === 'sorry'
                  ? 'bv-btn-primary'
                  : 'bv-ink-secondary hover:opacity-90'
              }`}
            >
              Note
            </button>
          </div>
        </div>

        {(isNewYearInlineActive || secondaryTabReady) && (
          <div className={isNewYearInlineActive ? 'block' : 'hidden'} aria-hidden={!isNewYearInlineActive}>
            <Suspense
              fallback={
                <div className="bv-surface bv-ink-secondary flex h-[52dvh] min-h-[300px] items-center justify-center rounded-[20px] border text-xs font-medium tracking-[0.12em] uppercase min-[769px]:h-[64dvh]">
                  Preparing 2027 Sky…
                </div>
              }
            >
              <NewYear2027Scene
                initialPresetIndex={newYearPresetIdx}
                customWish={newYearCustomWish}
                recipientName={recipientName}
                onRecipientNameChange={handleRecipientNameChange}
                paused={!isNewYearInlineActive || anyModalOpen}
                onPresetChange={(idx) => {
                  setNewYearCustomWish('');
                  setNewYearPresetIdx(idx);
                }}
                onOpenCodeModal={(shareUrl, message) =>
                  setNewYearCodePayload({ shareUrl, message })
                }
                onPreviewGiftBox={(idx) => {
                  setNewYearPresetIdx(idx);
                  setIsNewYearReceiverLink(false);
                  setGiftState({
                    template: heroTemplate,
                    payload: {
                      templateId: heroTemplate.id,
                      toName: recipientName,
                      message: newYearCustomWish || NEW_YEAR_PRESETS[idx],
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
                <div className="bv-surface bv-ink-secondary flex h-[52dvh] min-h-[320px] items-center justify-center rounded-[20px] border text-xs font-medium tracking-[0.12em] uppercase sm:h-[60dvh]">
                  Loading 3D Experience…
                </div>
              }
            >
              <BouquetsTabSection
                query={query}
                onQueryChange={handleQueryChange}
                activeCategory={activeCategory}
                onCategoryChange={setActiveCategory}
                heroTemplate={heroTemplate}
                activeMoodId={activeMoodId}
                recipientName={recipientName}
                onRecipientNameChange={handleRecipientNameChange}
                careNoteMessage={careNoteMessage}
                onCareNoteMessageChange={setCareNoteMessage}
                autoOpenNote={autoOpenNote}
                onSelectMood={handleSelectMood}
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

      {/* Quiet auto-matching editorial footer */}
      <footer className="section-perf-contain bv-bg bv-border border-t pb-20">
        <div className="mx-auto flex max-w-5xl flex-col items-center gap-3 px-4 py-10 text-center sm:px-6">
          <button
            type="button"
            data-testid="footer-dfy-cta-btn"
            onClick={(e) => {
              triggerVibe(e, 1.05);
              setShowInquiry(true);
            }}
            className="bv-ink-secondary text-xs font-medium underline decoration-current/30 underline-offset-4 transition hover:opacity-100"
          >
            Want a custom interactive site? Inquire ($39 / ₹2,999)
          </button>

          <p className="bv-ink-muted text-[11px]">
            BloomVibe · © {new Date().getFullYear()}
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
            initialToName={recipientName}
            initialMessage={
              activeMood && shareTemplate.id === activeMood.templateId
                ? activeMood.presetMessage
                : undefined
            }
            routePath={activeMood?.route}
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
                ? 'tap anywhere to open 2027 ✨'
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
            customWish={newYearCustomWish}
            recipientName={recipientName}
            onRecipientNameChange={handleRecipientNameChange}
            isReceiverLink={isNewYearReceiverLink}
            onSendBackBouquet={() => {
              setShowNewYearFullReveal(false);
              setActiveTheme('bouquets');
              setShareTemplate(heroTemplate);
              setSenderStep(2);
            }}
            onPresetChange={(idx) => {
              setNewYearCustomWish('');
              setNewYearPresetIdx(idx);
            }}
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
