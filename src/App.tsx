import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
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
import { EditorialPreloader } from './components/EditorialPreloader';
import { MobileBottomAdStrip } from './components/AdsterraUnits';
import { LiveVisitorBadge } from './components/LiveVisitorBadge';
import { isSlowConnection } from './three/adaptiveDpi';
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
  NEW_YEAR_ROUTE,
  getMoodById,
  getMoodByPathname,
  isNewYearRoute,
  sanitizeRecipientInput,
  sanitizeRecipientName,
  type MoodId,
} from './data/seasonalHub';
import { applyRouteSeo } from './utils/seo';
import {
  ABOUT_ROUTE,
  TRANSLATIONS,
  buildLocalizedPath,
  detectBrowserLocale,
  detectLocaleFromPathname,
  isAboutRoute,
  type LocaleCode,
} from './i18n/translations';
import { EditorialFaqSection } from './components/EditorialFaqSection';
import { AboutFounderSection } from './components/AboutFounderSection';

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
  (window.location.search.includes('g=') ||
    window.location.search.includes('b=') ||
    window.location.search.includes('t=') ||
    window.location.search.includes('gift=1'))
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
  const [locale, setLocale] = useState<LocaleCode>(() =>
    typeof window !== 'undefined' ? detectBrowserLocale() : 'en',
  );
  const [isAboutActive, setIsAboutActive] = useState<boolean>(() =>
    typeof window !== 'undefined' ? isAboutRoute(window.location.pathname) : false,
  );
  const [activeMoodId, setActiveMoodId] = useState<MoodId | null>(() =>
    typeof window !== 'undefined' ? getMoodByPathname(window.location.pathname)?.id ?? null : null,
  );
  const [recipientName, setRecipientName] = useState(() =>
    typeof window !== 'undefined'
      ? sanitizeRecipientName(new URLSearchParams(window.location.search).get('to'))
      : '',
  );
  const hasCustomCareNoteRef = useRef(
    typeof window !== 'undefined' && Boolean(new URLSearchParams(window.location.search).get('note')),
  );
  const [careNoteMessage, setCareNoteMessage] = useState(() => {
    if (typeof window === 'undefined') return DEFAULT_CARE_NOTE_MESSAGE;
    const incoming = sanitizeCareNote(new URLSearchParams(window.location.search).get('note'));
    if (incoming) return incoming;
    return TRANSLATIONS[detectBrowserLocale()].careLetter.defaultMessage;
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
  const [showGlobalPreloader, setShowGlobalPreloader] = useState(() =>
    typeof navigator !== 'undefined' ? !isSlowConnection() : true,
  );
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
    !isAboutActive &&
    activeTheme === 'newyear2027' &&
    !showNewYearFullReveal &&
    !giftState?.isNewYearReveal;
  const isBouquetsActive = !isAboutActive && activeTheme === 'bouquets';

  // Signal shared background 3D grid canvas to auto-pause while any modal is open
  useEffect(() => {
    document.body.dataset.modalOpen = anyModalOpen ? 'true' : 'false';
    return () => {
      document.body.dataset.modalOpen = 'false';
    };
  }, [anyModalOpen]);

  // Defer inactive-tab preloading until browser idle (skipped on slow connections to save bandwidth)
  useEffect(() => {
    if (isSlowConnection()) return undefined;
    let cancelled = false;
    let idleId = 0;
    let timerId = 0;
    const warmSecondary = () => {
      if (cancelled || document.hidden) return;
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
      idleId = w.requestIdleCallback(warmSecondary, { timeout: 1500 });
    } else {
      timerId = window.setTimeout(warmSecondary, 1500);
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

  // Sync SEO meta tags, html lang/dir, hreflang links, and JSON-LD schemas
  useLayoutEffect(() => {
    const locCopy = TRANSLATIONS[locale];
    if (isAboutActive) {
      applyRouteSeo({
        title: locCopy.seo.aboutTitle,
        description: locCopy.seo.aboutDescription,
        route: ABOUT_ROUTE,
        locale,
      });
      return;
    }
    if (activeTheme === 'newyear2027') {
      applyRouteSeo({
        title:
          locale === 'en'
            ? '2027 — waterfront fireworks & wish link | bloomvibe3d'
            : locCopy.seo.homeTitle,
        description:
          locale === 'en'
            ? 'sleek interactive waterfront fireworks and 2027 wish links. minimal, personalized, zero signup.'
            : locCopy.seo.homeDescription,
        route: NEW_YEAR_ROUTE,
        locale,
      });
      return;
    }
    if (activeMood) {
      applyRouteSeo({
        title: locale === 'en' ? activeMood.seoTitle : locCopy.seo.homeTitle,
        description: locale === 'en' ? activeMood.seoDescription : locCopy.seo.homeDescription,
        route: activeMood.route,
        locale,
      });
      return;
    }
    applyRouteSeo({
      title: locCopy.seo.homeTitle,
      description: locCopy.seo.homeDescription,
      route: '/',
      locale,
    });
  }, [activeTheme, activeMood, locale, isAboutActive]);

  // Scroll smoothly to top when opening the dedicated /about view
  useEffect(() => {
    if (!isAboutActive || typeof window === 'undefined') return;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [isAboutActive]);

  // Listen to browser Back/Forward across clean evergreen mood routes, locales, /about & /new-year-2027,
  // and respond to browser languagechange events safely without URL redirects
  useEffect(() => {
    const syncLocaleAndNote = (nextLoc: LocaleCode) => {
      setLocale(nextLoc);
      if (!hasCustomCareNoteRef.current) {
        setCareNoteMessage(TRANSLATIONS[nextLoc].careLetter.defaultMessage);
      }
    };
    const onPopState = () => {
      const path = window.location.pathname;
      syncLocaleAndNote(detectBrowserLocale({ pathname: path }));
      if (isAboutRoute(path)) {
        setIsAboutActive(true);
        return;
      }
      setIsAboutActive(false);
      if (isNewYearRoute(path)) {
        setActiveTheme('newyear2027');
        return;
      }
      const mood = getMoodByPathname(path);
      setActiveMoodId(mood?.id ?? null);
      if (mood) {
        setActiveCategory(mood.categoryId);
        setActiveTheme('bouquets');
      }
    };
    const onLanguageChange = () => {
      syncLocaleAndNote(detectBrowserLocale({ pathname: window.location.pathname }));
    };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('languagechange', onLanguageChange);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('languagechange', onLanguageChange);
    };
  }, []);

  // Zero-backend deep-link detection (?theme=newyear2027 OR ?t=...&gift=1...) with strict XSS/length/phishing sanitization
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const routeMood = getMoodByPathname(window.location.pathname);
    const routeTemplate = (routeMood && getTemplateById(routeMood.templateId)) || TEMPLATES[0];

    // Direct shared Digital Care Letter link (/sorry-3d-rose, ?note=..., or /sorry-3d-rose?to=...) opens Note tab directly & auto-unfolds
    const incomingNote = sanitizeCareNote(urlParams.get('note'));
    const hasExplicitTemplateParam = Boolean(
      urlParams.get('g') || urlParams.get('b') || urlParams.get('t') || urlParams.get('gift'),
    );
    const safeThemeCheck = sanitizeThemeParam(urlParams.get('theme'));
    if (
      incomingNote ||
      (routeMood?.id === 'sorry' && !hasExplicitTemplateParam && safeThemeCheck !== 'newyear2027')
    ) {
      const noteTo = sanitizeRecipientName(urlParams.get('n') ?? urlParams.get('to'));
      setActiveTheme('bouquets');
      setActiveMoodId('sorry');
      setActiveCategory('cute-apology');
      if (incomingNote) setCareNoteMessage(incomingNote);
      if (noteTo) setRecipientName(noteTo);
      setAutoOpenNote(true);
      setReceiverStep(1);
      return;
    }

    const safeTheme = sanitizeThemeParam(urlParams.get('theme'));
    const isCompactNewYear =
      urlParams.get('t') === '2' &&
      urlParams.get('gift') !== '1' &&
      !urlParams.get('b') &&
      !urlParams.get('g');
    if (safeTheme === 'newyear2027' || isCompactNewYear) {
      const presetIdx = parseNewYearPresetIndex(urlParams.get('p') ?? urlParams.get('ny'));
      const sanitizedWish = sanitizeShareText(
        urlParams.get('m') ?? urlParams.get('wish') ?? urlParams.get('msg'),
        MAX_PARAM_LENGTH,
      );
      const sanitizedTo = sanitizeRecipientName(urlParams.get('n') ?? urlParams.get('to'));
      const sanitizedFrom = sanitizeShareText(urlParams.get('f') ?? urlParams.get('from'), 60);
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
      const customN = sanitizeShareText(urlParams.get('x'), 40);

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

    // Even when opened on home without ?t=/ ?b=/ ?g=, support & sanitize ?m=/?wish=/?msg=/?n=/?to=/?f=/?from=
    const standaloneMsg = sanitizeShareText(
      urlParams.get('m') ?? urlParams.get('wish') ?? urlParams.get('msg'),
      MAX_PARAM_LENGTH,
    );
    const standaloneTo = sanitizeRecipientName(urlParams.get('n') ?? urlParams.get('to'));
    const standaloneFrom = sanitizeShareText(urlParams.get('f') ?? urlParams.get('from'), 60);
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

  const handleCareNoteChange = useCallback((nextNote: string) => {
    hasCustomCareNoteRef.current = true;
    setCareNoteMessage(nextNote);
  }, []);

  const handleSelectMood = useCallback((moodId: MoodId) => {
    const mood = getMoodById(moodId);
    if (!mood) return;
    setIsAboutActive(false);
    setActiveTheme('bouquets');
    setShowNewYearFullReveal(false);
    setActiveMoodId(mood.id);
    setActiveCategory(mood.categoryId);
    setQuery('');
    if (typeof window !== 'undefined') {
      const pathLocale = detectLocaleFromPathname(window.location.pathname);
      const targetPath = buildLocalizedPath(mood.route, pathLocale);
      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, '', `${targetPath}${window.location.search}`);
      }
    }
  }, []);

  const handleNavigateAbout = useCallback((e?: React.MouseEvent<HTMLElement>) => {
    e?.preventDefault();
    setIsAboutActive(true);
    if (typeof window !== 'undefined') {
      const pathLocale = detectLocaleFromPathname(window.location.pathname);
      const targetPath = buildLocalizedPath(ABOUT_ROUTE, pathLocale);
      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, '', targetPath);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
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

  const isWineTheme = !isAboutActive && activeTheme === 'bouquets' && activeMoodId === 'sorry';
  const isNightTheme = !isAboutActive && activeTheme === 'newyear2027';

  useLayoutEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.dataset.theme = isWineTheme
      ? 'wine'
      : isNightTheme
        ? 'night'
        : 'day';
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute(
        'content',
        isWineTheme ? '#14060D' : isNightTheme ? '#09090B' : '#FAF7F2',
      );
    }
  }, [isWineTheme, isNightTheme]);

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

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <LiveVisitorBadge opensBump={opensBump} locale={locale} />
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

      <main id="top" className="mx-auto max-w-5xl px-4 pb-24 sm:px-6">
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
                !isAboutActive &&
                activeTheme === 'bouquets' &&
                activeMoodId !== 'birthday' &&
                activeMoodId !== 'sorry'
              }
              data-testid="switch-bouquets-pill"
              onClick={(e) => {
                triggerVibe(e, 1.0);
                setIsAboutActive(false);
                setActiveTheme('bouquets');
                setActiveMoodId('love');
                setActiveCategory('i-love-you');
                setShowNewYearFullReveal(false);
                const pathLocale =
                  typeof window !== 'undefined' ? detectLocaleFromPathname(window.location.pathname) : 'en';
                const targetPath = buildLocalizedPath('/', pathLocale);
                if (typeof window !== 'undefined' && window.location.pathname !== targetPath) {
                  window.history.pushState({}, '', `${targetPath}${window.location.search}`);
                }
              }}
              className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-full px-3.5 text-[12px] font-medium tracking-[-0.01em] transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] sm:px-4 sm:text-[13px] ${
                !isAboutActive &&
                activeTheme === 'bouquets' &&
                activeMoodId !== 'birthday' &&
                activeMoodId !== 'sorry'
                  ? 'bv-btn-primary'
                  : 'bv-ink-secondary hover:opacity-90'
              }`}
            >
              {TRANSLATIONS[locale].tabs.bouquet}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={!isAboutActive && activeTheme === 'bouquets' && activeMoodId === 'birthday'}
              data-testid="switch-heart-tree-pill"
              onClick={(e) => {
                triggerVibe(e, 1.05);
                handleSelectMood('birthday');
              }}
              className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-full px-3.5 text-[12px] font-medium tracking-[-0.01em] transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] sm:px-4 sm:text-[13px] ${
                !isAboutActive && activeTheme === 'bouquets' && activeMoodId === 'birthday'
                  ? 'bv-btn-primary'
                  : 'bv-ink-secondary hover:opacity-90'
              }`}
            >
              {TRANSLATIONS[locale].tabs.heartTree}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={!isAboutActive && activeTheme === 'newyear2027'}
              data-testid="switch-newyear-pill"
              onClick={(e) => {
                triggerVibe(e, 1.08);
                setIsAboutActive(false);
                setActiveTheme('newyear2027');
                setShowNewYearFullReveal(false);
                const pathLocale =
                  typeof window !== 'undefined' ? detectLocaleFromPathname(window.location.pathname) : 'en';
                const targetPath = buildLocalizedPath(NEW_YEAR_ROUTE, pathLocale);
                if (typeof window !== 'undefined' && window.location.pathname !== targetPath) {
                  window.history.pushState({}, '', `${targetPath}${window.location.search}`);
                }
              }}
              className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-full px-3.5 text-[12px] font-medium tracking-[-0.01em] transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] sm:px-4 sm:text-[13px] ${
                !isAboutActive && activeTheme === 'newyear2027'
                  ? 'bv-btn-primary'
                  : 'bv-ink-secondary hover:opacity-90'
              }`}
            >
              {TRANSLATIONS[locale].tabs.newYear2027}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={!isAboutActive && activeTheme === 'bouquets' && activeMoodId === 'sorry'}
              data-testid="switch-midnight-pill"
              onClick={(e) => {
                triggerVibe(e, 0.96);
                handleSelectMood('sorry');
              }}
              className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-full px-3.5 text-[12px] font-medium tracking-[-0.01em] transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] sm:px-4 sm:text-[13px] ${
                !isAboutActive && activeTheme === 'bouquets' && activeMoodId === 'sorry'
                  ? 'bv-btn-primary'
                  : 'bv-ink-secondary hover:opacity-90'
              }`}
            >
              {TRANSLATIONS[locale].tabs.note}
            </button>
          </div>
        </div>

        {(isNewYearInlineActive || secondaryTabReady) && (
          <div
            className={
              isNewYearInlineActive
                ? 'visible relative z-10 h-auto translate-y-0 opacity-100 transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]'
                : 'pointer-events-none invisible relative h-0 translate-y-1 overflow-hidden opacity-0'
            }
            aria-hidden={!isNewYearInlineActive}
          >
            <Suspense
              fallback={
                <div className="bv-surface bv-ink-secondary flex h-[44dvh] min-h-[260px] items-center justify-center rounded-[22px] border text-xs font-medium tracking-[0.12em] uppercase sm:h-[48dvh] sm:max-h-[384px]">
                  Preparing 2027 Sky…
                </div>
              }
            >
              <NewYear2027Scene
                initialPresetIndex={newYearPresetIdx}
                customWish={newYearCustomWish}
                recipientName={recipientName}
                onRecipientNameChange={handleRecipientNameChange}
                locale={locale}
                paused={!isNewYearInlineActive || anyModalOpen}
                viewportClassName="h-[44dvh] min-h-[260px] sm:h-[48dvh] sm:max-h-[384px]"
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
          <div
            className={
              isBouquetsActive
                ? 'visible relative z-10 h-auto translate-y-0 opacity-100 transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]'
                : 'pointer-events-none invisible relative h-0 translate-y-1 overflow-hidden opacity-0'
            }
            aria-hidden={!isBouquetsActive}
          >
            <Suspense
              fallback={
                <div className="bv-surface bv-ink-secondary flex h-[44dvh] min-h-[260px] items-center justify-center rounded-[22px] border text-xs font-medium tracking-[0.12em] uppercase sm:h-[48dvh] sm:max-h-[384px]">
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
                onCareNoteMessageChange={handleCareNoteChange}
                autoOpenNote={autoOpenNote}
                locale={locale}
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

        {/* Dedicated /about view (Founder card rendered ONLY on /about routes) */}
        {isAboutActive && (
          <div className="animate-tab-enter pb-8 pt-2">
            <AboutFounderSection
              locale={locale}
              isAboutActive
              onExploreStudio={() => {
                setIsAboutActive(false);
                const pathLocale =
                  typeof window !== 'undefined' ? detectLocaleFromPathname(window.location.pathname) : 'en';
                const targetPath = buildLocalizedPath('/', pathLocale);
                if (typeof window !== 'undefined' && window.location.pathname !== targetPath) {
                  window.history.pushState({}, '', `${targetPath}${window.location.search}`);
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          </div>
        )}

        {/* Editorial FAQ section below active 3D scenes & ad slots */}
        {!isAboutActive && <EditorialFaqSection locale={locale} />}
      </main>

      {/* Quiet auto-matching editorial footer */}
      <footer className="section-perf-contain bv-bg bv-border border-t pb-28">
        <div className="mx-auto flex max-w-5xl flex-col items-center gap-3 px-4 py-10 text-center sm:px-6">
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <button
              type="button"
              data-testid="footer-dfy-cta-btn"
              onClick={(e) => {
                triggerVibe(e, 1.05);
                setShowInquiry(true);
              }}
              className="bv-ink-secondary text-xs font-medium underline decoration-current/30 underline-offset-4 transition hover:opacity-100"
            >
              {TRANSLATIONS[locale].footer.inquire}
            </button>

            <a
              href={buildLocalizedPath(
                ABOUT_ROUTE,
                typeof window !== 'undefined' ? detectLocaleFromPathname(window.location.pathname) : 'en',
              )}
              data-testid="footer-about-link"
              onClick={(e) => {
                triggerVibe(e, 1.02);
                handleNavigateAbout(e);
              }}
              className="bv-ink-secondary text-xs font-medium underline decoration-current/30 underline-offset-4 transition hover:opacity-100"
            >
              {TRANSLATIONS[locale].footer.aboutFounder}
            </a>
          </div>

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
            onSendBack={() => {
              if (typeof window !== 'undefined') {
                window.location.assign(`${window.location.origin}/`);
                return;
              }
              setGiftState(null);
              setActiveTheme('bouquets');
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
            locale={locale}
            isReceiverLink={isNewYearReceiverLink}
            onSendBackBouquet={() => {
              if (typeof window !== 'undefined') {
                window.location.assign(`${window.location.origin}/`);
                return;
              }
              setShowNewYearFullReveal(false);
              setActiveTheme('bouquets');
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
          codeTemplate ||
            newYearCodePayload ||
            shareTemplate ||
            giftState ||
            showNewYearFullReveal ||
            showInquiry,
        )}
      />

      {showGlobalPreloader && (
        <EditorialPreloader onComplete={() => setShowGlobalPreloader(false)} />
      )}
    </div>
  );
}
