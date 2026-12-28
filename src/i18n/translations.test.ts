import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  FOUNDER_PROFILE,
  SUPPORTED_LOCALES,
  TRANSLATIONS,
  buildLocalizedPath,
  detectBrowserLocale,
  detectLocaleFromPathname,
  isAboutRoute,
  parseBrowserLanguageTag,
  stripLocalePrefix,
} from './translations';

describe('6-language global routing & SEO translations', () => {
  it('detects supported locale prefixes accurately including RTL Arabic and subroutes', () => {
    assert.equal(detectLocaleFromPathname('/'), 'en');
    assert.equal(detectLocaleFromPathname('/bouquet-for-gf'), 'en');
    assert.equal(detectLocaleFromPathname('/es'), 'es');
    assert.equal(detectLocaleFromPathname('/fr/'), 'fr');
    assert.equal(detectLocaleFromPathname('/pt/new-year-2027'), 'pt');
    assert.equal(detectLocaleFromPathname('/ar/about'), 'ar');
    assert.equal(detectLocaleFromPathname('/hi/sorry-3d-rose'), 'hi');
    assert.equal(detectLocaleFromPathname('/de'), 'en');
  });

  it('auto-detects navigator.language safely without overriding localized URLs or search crawlers', () => {
    assert.equal(parseBrowserLanguageTag('es-MX'), 'es');
    assert.equal(parseBrowserLanguageTag('fr-CA'), 'fr');
    assert.equal(parseBrowserLanguageTag('pt_BR'), 'pt');
    assert.equal(parseBrowserLanguageTag('ar-SA'), 'ar');
    assert.equal(parseBrowserLanguageTag('hi-IN'), 'hi');
    assert.equal(parseBrowserLanguageTag('de-DE'), null);

    // Explicit localized URL takes priority over browser language
    assert.equal(
      detectBrowserLocale({ pathname: '/ar', languages: ['en-US'], userAgent: 'Mozilla/5.0' }),
      'ar',
    );
    // Root path auto-adapts to browser language
    assert.equal(
      detectBrowserLocale({ pathname: '/', languages: ['es-ES'], userAgent: 'Mozilla/5.0' }),
      'es',
    );
    assert.equal(
      detectBrowserLocale({ pathname: '/birthday-3d-bouquet', language: 'ar-EG', userAgent: 'Mozilla/5.0' }),
      'ar',
    );
    assert.equal(
      detectBrowserLocale({ pathname: '/', languages: ['hi-IN'], userAgent: 'Mozilla/5.0' }),
      'hi',
    );
    // Unsupported browser locale defaults cleanly to English
    assert.equal(
      detectBrowserLocale({ pathname: '/', languages: ['ja-JP'], userAgent: 'Mozilla/5.0' }),
      'en',
    );
    // Search engine crawlers default cleanly to English on root routes
    assert.equal(
      detectBrowserLocale({
        pathname: '/',
        languages: ['es-ES'],
        userAgent: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
      }),
      'en',
    );
    // Search engine crawlers still see explicit localized routes
    assert.equal(
      detectBrowserLocale({
        pathname: '/fr',
        languages: ['en-US'],
        userAgent: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
      }),
      'fr',
    );
  });

  it('strips locale prefixes cleanly and builds localized routes consistently', () => {
    assert.equal(stripLocalePrefix('/es/new-year-2027'), '/new-year-2027');
    assert.equal(stripLocalePrefix('/ar'), '/');
    assert.equal(stripLocalePrefix('/hi/about/'), '/about');

    assert.equal(buildLocalizedPath('/', 'en'), '/');
    assert.equal(buildLocalizedPath('/', 'es'), '/es');
    assert.equal(buildLocalizedPath('/about', 'en'), '/about');
    assert.equal(buildLocalizedPath('/about', 'ar'), '/ar/about');
    assert.equal(buildLocalizedPath('/es/new-year-2027', 'fr'), '/fr/new-year-2027');

    assert.equal(isAboutRoute('/about'), true);
    assert.equal(isAboutRoute('/hi/about'), true);
    assert.equal(isAboutRoute('/new-year-2027'), false);
  });

  it('provides complete 5-question FAQs, New Year presets, Care Letters, and SEO titles across all 6 languages', () => {
    assert.equal(SUPPORTED_LOCALES.length, 6);
    for (const loc of SUPPORTED_LOCALES) {
      const bundle = TRANSLATIONS[loc.code];
      assert.equal(bundle.faq.items.length, 5);
      assert.equal(bundle.newYear.presets.length, 4);
      assert.equal(bundle.careLetter.presets.length, 3);
      assert.ok(bundle.careLetter.defaultMessage.length <= 220);
      assert.ok(bundle.seo.homeTitle.length > 20);
      assert.ok(bundle.seo.aboutTitle.includes('Saurabh Giri'));
    }
    assert.equal(FOUNDER_PROFILE.name, 'Saurabh Giri');
    assert.equal(FOUNDER_PROFILE.birthDateIso, '2009-03-28');
    assert.ok(FOUNDER_PROFILE.parents.includes('Mrs. Rajkumari Giri'));
    assert.ok(FOUNDER_PROFILE.parents.includes('Mr. Ramesh Giri'));
  });
});
