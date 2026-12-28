import type { CategoryId } from '../types';
import { sanitizeShareText } from '../utils/security';
import { stripLocalePrefix } from '../i18n/translations';

export const MAX_RECIPIENT_NAME_LENGTH = 25;

export type MoodId = 'love' | 'birthday' | 'sorry' | 'miss-you' | 'thank-you';

export type MoodSceneVariant = 'bouquet' | 'heart-tree' | 'sorry-orb';

export interface EvergreenMood {
  id: MoodId;
  label: string;
  emoji: string;
  route: string;
  templateId: string;
  categoryId: CategoryId;
  sceneVariant: MoodSceneVariant;
  presetMessage: string;
  seoTitle: string;
  seoDescription: string;
  glowColor: string;
  glowRgba: string;
  borderColor: string;
  pillActiveClass: string;
  auraGradient: string;
}

export const EVERGREEN_MOODS: readonly EvergreenMood[] = [
  {
    id: 'love',
    label: 'rose bouquet',
    emoji: '🌹',
    route: '/bouquet-for-gf',
    templateId: '001',
    categoryId: 'i-love-you',
    sceneVariant: 'bouquet',
    presetMessage: 'send a living 3D moment',
    seoTitle: 'rose bouquet — living 3D flowers | bloomvibe3d',
    seoDescription:
      'send a studio-lit 3D velvet rose bouquet with 360° touch rotation, crafted name, and instant gift box unboxing.',
    glowColor: '#f45b84',
    glowRgba: 'rgba(244, 91, 132, 0.34)',
    borderColor: 'rgba(244, 91, 132, 0.52)',
    pillActiveClass:
      'border-[#f45b84]/75 bg-[linear-gradient(135deg,rgba(244,91,132,0.22)_0%,rgba(168,48,88,0.16)_100%)] text-[#fff2f5] shadow-[0_0_20px_rgba(244,91,132,0.25)]',
    auraGradient:
      'radial-gradient(ellipse 70% 55% at 50% 45%, rgba(244, 91, 132, 0.2) 0%, rgba(120, 28, 62, 0.1) 50%, transparent 78%)',
  },
  {
    id: 'birthday',
    label: 'heart tree',
    emoji: '🌳',
    route: '/birthday-3d-bouquet',
    templateId: '101',
    categoryId: 'birthday-special',
    sceneVariant: 'heart-tree',
    presetMessage: "here's to a year that blooms",
    seoTitle: 'happy birthday — blooming heart tree | bloomvibe3d',
    seoDescription:
      'watch an organic blooming heart tree grow with falling petals and calligraphic Happy Birthday typography.',
    glowColor: '#e87e91',
    glowRgba: 'rgba(232, 126, 145, 0.38)',
    borderColor: 'rgba(232, 126, 145, 0.52)',
    pillActiveClass:
      'border-[#e87e91]/80 bg-[linear-gradient(135deg,rgba(247,220,213,0.28)_0%,rgba(232,126,145,0.2)_100%)] text-[#fff6f4] shadow-[0_0_22px_rgba(232,126,145,0.28)]',
    auraGradient:
      'radial-gradient(ellipse 70% 55% at 50% 45%, rgba(242, 220, 213, 0.22) 0%, rgba(232, 126, 145, 0.1) 52%, transparent 78%)',
  },
  {
    id: 'sorry',
    label: 'midnight note',
    emoji: '🌙',
    route: '/sorry-3d-rose',
    templateId: '080',
    categoryId: 'cute-apology',
    sceneVariant: 'sorry-orb',
    presetMessage: "i messed up, let's talk",
    seoTitle: 'midnight note — luminous 3D glass heart | bloomvibe3d',
    seoDescription:
      'a moody midnight-velvet 3D luminous glass heart and orb with drifting bokeh and an honest note.',
    glowColor: '#7eb2ff',
    glowRgba: 'rgba(126, 178, 255, 0.34)',
    borderColor: 'rgba(126, 178, 255, 0.52)',
    pillActiveClass:
      'border-[#7eb2ff]/78 bg-[linear-gradient(135deg,rgba(126,178,255,0.22)_0%,rgba(66,112,194,0.16)_100%)] text-[#eef5ff] shadow-[0_0_20px_rgba(126,178,255,0.28)]',
    auraGradient:
      'radial-gradient(ellipse 70% 55% at 50% 45%, rgba(126, 178, 255, 0.18) 0%, rgba(34, 68, 138, 0.1) 52%, transparent 78%)',
  },
  {
    id: 'miss-you',
    label: 'miss you',
    emoji: '🌌',
    route: '/miss-you-3d-card',
    templateId: '089',
    categoryId: 'miss-you',
    sceneVariant: 'bouquet',
    presetMessage: 'same sky, different city',
    seoTitle: 'miss you — minimalist 3d gift | bloomvibe3d',
    seoDescription:
      'send a quiet moonlit 3d keepsake to someone far away. personalized link, zero signup.',
    glowColor: '#7ab8f5',
    glowRgba: 'rgba(122, 184, 245, 0.34)',
    borderColor: 'rgba(122, 184, 245, 0.55)',
    pillActiveClass:
      'border-[#7ab8f5]/78 bg-[linear-gradient(135deg,rgba(122,184,245,0.24)_0%,rgba(66,133,214,0.18)_100%)] text-[#eef6ff] shadow-[0_0_20px_rgba(122,184,245,0.3)]',
    auraGradient:
      'radial-gradient(ellipse 70% 55% at 50% 45%, rgba(122, 184, 245, 0.18) 0%, rgba(44, 98, 174, 0.09) 48%, transparent 78%)',
  },
  {
    id: 'thank-you',
    label: 'thank you',
    emoji: '🤍',
    route: '/thank-you-3d-bouquet',
    templateId: '116',
    categoryId: 'love-letters',
    sceneVariant: 'bouquet',
    presetMessage: 'grateful for you, always',
    seoTitle: 'thank you — minimalist 3d bouquet | bloomvibe3d',
    seoDescription:
      'say thank you to someone who matters with a refined 3d bloom and personalized link.',
    glowColor: '#f5d6ba',
    glowRgba: 'rgba(245, 214, 186, 0.34)',
    borderColor: 'rgba(245, 214, 186, 0.58)',
    pillActiveClass:
      'border-[#f5d6ba]/78 bg-[linear-gradient(135deg,rgba(245,214,186,0.22)_0%,rgba(196,162,134,0.16)_100%)] text-[#fff8f0] shadow-[0_0_20px_rgba(245,214,186,0.28)]',
    auraGradient:
      'radial-gradient(ellipse 70% 55% at 50% 45%, rgba(245, 214, 186, 0.18) 0%, rgba(154, 118, 92, 0.09) 48%, transparent 78%)',
  },
] as const;

export const NEW_YEAR_ROUTE = '/new-year-2027';

export function isNewYearRoute(pathname: string): boolean {
  const normalized = stripLocalePrefix(pathname).toLowerCase() || '/';
  return normalized === NEW_YEAR_ROUTE;
}

export const DEFAULT_HOME_SEO = {
  title: 'bloomvibe3d — send a living 3D moment',
  description:
    'interactive 3D rose bouquets, blooming heart tree birthday art, midnight glass notes, and 2027 waterfront fireworks. crafted links with zero signup.',
  route: '/',
} as const;

export function getMoodById(id: MoodId | null): EvergreenMood | null {
  if (!id) return null;
  return EVERGREEN_MOODS.find((m) => m.id === id) ?? null;
}

export function getMoodByPathname(pathname: string): EvergreenMood | null {
  const normalized = stripLocalePrefix(pathname).toLowerCase() || '/';
  return EVERGREEN_MOODS.find((m) => m.route === normalized) ?? null;
}

/**
 * Sanitizes and strictly caps custom recipient names at 25 characters (for URLs & badges).
 */
export function sanitizeRecipientName(raw: string | null | undefined): string {
  return sanitizeShareText(raw, MAX_RECIPIENT_NAME_LENGTH);
}

/**
 * Live input sanitizer that strips HTML/scripts and caps at 25 chars while preserving
 * a trailing space as the user types multi-word names like "Priya Sharma".
 */
export function sanitizeRecipientInput(raw: string): string {
  return raw
    .replace(/<[^>]*>?/g, '')
    .replace(/[<>]/g, '')
    .replace(/\s{2,}/g, ' ')
    .slice(0, MAX_RECIPIENT_NAME_LENGTH);
}

export type SeasonalAction =
  | { kind: 'theme'; theme: 'newyear2027' }
  | { kind: 'mood'; moodId: MoodId };

export interface SeasonalSpotlight {
  id: string;
  badgeText: string;
  subtitle: string;
  emoji: string;
  accentClass: string;
  action: SeasonalAction;
}

/**
 * Pure 12-month calendar intelligence helper returning the spotlight occasion
 * for the visitor's local date.
 */
export function getSeasonalSpotlight(date: Date = new Date()): SeasonalSpotlight {
  const month = date.getMonth() + 1; // 1..12
  const day = date.getDate(); // 1..31
  const year = date.getFullYear();

  // Dec 26 – Jan 5: New Year Spotlight
  if ((month === 12 && day >= 26) || (month === 1 && day <= 5)) {
    const nyYear = month === 12 ? year + 1 : year;
    return {
      id: 'new-year',
      badgeText: `New Year ${nyYear} 🎆`,
      subtitle: 'Live Fireworks & Wish Hub',
      emoji: '🎆',
      accentClass:
        'border-[#FFE599]/50 bg-[#FFE599]/[0.12] text-[#FFF4CC] shadow-[0_0_18px_rgba(255,229,153,0.18)]',
      action: { kind: 'theme', theme: 'newyear2027' },
    };
  }

  // Feb 1 – Feb 20: Rose & Valentine Week
  if (month === 2 && day <= 20) {
    return {
      id: 'valentine',
      badgeText: 'Rose & Valentine Week 🌹',
      subtitle: 'Trending Love Bouquets',
      emoji: '🌹',
      accentClass:
        'border-[#f45b84]/55 bg-[#f45b84]/[0.14] text-[#ffe1e9] shadow-[0_0_18px_rgba(244,91,132,0.22)]',
      action: { kind: 'mood', moodId: 'love' },
    };
  }

  // May 1 – May 18: Mother's Day
  if (month === 5 && day <= 18) {
    return {
      id: 'mothers-day',
      badgeText: "Mother's Day 💐",
      subtitle: 'Warm Thank-You Blooms',
      emoji: '💐',
      accentClass:
        'border-[#f6a0bc]/55 bg-[#f6a0bc]/[0.14] text-[#ffebf2] shadow-[0_0_18px_rgba(246,160,188,0.2)]',
      action: { kind: 'mood', moodId: 'thank-you' },
    };
  }

  // Aug 1 – Aug 12: Friendship Day
  if (month === 8 && day <= 12) {
    return {
      id: 'friendship-day',
      badgeText: 'Friendship Day 🤝',
      subtitle: 'Bestie Bouquet Drops',
      emoji: '🤝',
      accentClass:
        'border-[#f5d6ba]/55 bg-[#f5d6ba]/[0.13] text-[#fff1df] shadow-[0_0_18px_rgba(245,214,186,0.2)]',
      action: { kind: 'mood', moodId: 'thank-you' },
    };
  }

  // Year-round evergreen daily hub
  return {
    id: 'daily-hub',
    badgeText: 'Daily Love & Birthday Hub ✨',
    subtitle: '365-Day Free 3D Gifts',
    emoji: '✨',
    accentClass:
      'border-[#f5d6ba]/40 bg-white/[0.06] text-[#f5e5d0] shadow-[0_0_14px_rgba(245,214,186,0.12)]',
    action: { kind: 'mood', moodId: 'birthday' },
  };
}
