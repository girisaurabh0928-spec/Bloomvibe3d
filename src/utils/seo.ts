import {
  FOUNDER_PROFILE,
  LOCALE_MAP,
  SUPPORTED_LOCALES,
  TRANSLATIONS,
  buildLocalizedPath,
  type LocaleCode,
} from '../i18n/translations';

export interface SeoMetaInput {
  title: string;
  description: string;
  route?: string;
  locale?: LocaleCode;
}

function upsertMeta(selector: string, attr: 'name' | 'property', key: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertHreflang(hreflang: string, href: string): void {
  if (typeof document === 'undefined') return;
  let link = document.head.querySelector<HTMLLinkElement>(
    `link[rel="alternate"][hreflang="${hreflang}"]`,
  );
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'alternate');
    link.setAttribute('hreflang', hreflang);
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function upsertJsonLd(id: string, payload: unknown): void {
  if (typeof document === 'undefined') return;
  let script = document.head.querySelector<HTMLScriptElement>(`script#${id}[type="application/ld+json"]`);
  if (!script) {
    script = document.createElement('script');
    script.id = id;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(payload);
}

export function buildFaqSchemaJsonLd(locale: LocaleCode = 'en') {
  const faq = TRANSLATIONS[locale].faq;
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };
}

export function buildPersonSchemaJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: FOUNDER_PROFILE.name,
    birthDate: FOUNDER_PROFILE.birthDateIso,
    jobTitle: 'Founder & Independent Web Developer',
    description: FOUNDER_PROFILE.bio,
    affiliation: {
      '@type': 'CollegeOrUniversity',
      name: FOUNDER_PROFILE.university,
    },
    parent: [
      { '@type': 'Person', name: 'Mrs. Rajkumari Giri' },
      { '@type': 'Person', name: 'Mr. Ramesh Giri' },
    ],
    homeLocation: {
      '@type': 'Place',
      name: FOUNDER_PROFILE.location,
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Aadhar Tiwari ka Purva, Sudamapur',
        addressLocality: 'Raebareli',
        addressRegion: 'Uttar Pradesh',
        addressCountry: 'IN',
      },
    },
    founder: {
      '@type': 'Organization',
      name: 'BloomVibe3D',
      url: 'https://bloomvibe3d.app/',
    },
  };
}

/**
 * Syncs document title, description, html lang/dir, OpenGraph, Twitter, canonical,
 * 6-language hreflang alternates, FAQPage schema, and Person schema in <head>.
 */
export function applyRouteSeo({
  title,
  description,
  route = '/',
  locale = 'en',
}: SeoMetaInput): void {
  if (typeof document === 'undefined') return;
  const loc = LOCALE_MAP[locale] ?? LOCALE_MAP.en;
  document.documentElement.lang = loc.hreflang;
  document.documentElement.dir = loc.dir;
  document.title = title;

  upsertMeta('meta[name="description"]', 'name', 'description', description);
  upsertMeta('meta[property="og:title"]', 'property', 'og:title', 'A Special 3D Surprise For You ✨');
  upsertMeta(
    'meta[property="og:description"]',
    'property',
    'og:description',
    'Tap to open your interactive 3D gift & note',
  );
  upsertMeta('meta[name="twitter:title"]', 'name', 'twitter:title', 'A Special 3D Surprise For You ✨');
  upsertMeta(
    'meta[name="twitter:description"]',
    'name',
    'twitter:description',
    'Tap to open your interactive 3D gift & note',
  );

  if (typeof window !== 'undefined') {
    const localizedRoute = buildLocalizedPath(route, locale);
    const canonicalUrl = `${window.location.origin}${localizedRoute}`;
    upsertMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);

    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', canonicalUrl);

    for (const candidate of SUPPORTED_LOCALES) {
      upsertHreflang(
        candidate.hreflang,
        `${window.location.origin}${buildLocalizedPath(route, candidate.code)}`,
      );
    }
    upsertHreflang(
      'x-default',
      `${window.location.origin}${buildLocalizedPath(route, 'en')}`,
    );
  }

  upsertJsonLd('bv-faq-schema', buildFaqSchemaJsonLd(locale));
  upsertJsonLd('bv-person-schema', buildPersonSchemaJsonLd());
}
