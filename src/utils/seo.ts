export interface SeoMetaInput {
  title: string;
  description: string;
  route?: string;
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

/**
 * Syncs document title, description, OpenGraph, Twitter, and canonical link dynamically
 * as users switch between clean evergreen SEO mood routes.
 */
export function applyRouteSeo({ title, description, route }: SeoMetaInput): void {
  if (typeof document === 'undefined') return;
  document.title = title;
  upsertMeta('meta[name="description"]', 'name', 'description', description);
  upsertMeta('meta[property="og:title"]', 'property', 'og:title', title);
  upsertMeta('meta[property="og:description"]', 'property', 'og:description', description);
  upsertMeta('meta[name="twitter:title"]', 'name', 'twitter:title', title);
  upsertMeta('meta[name="twitter:description"]', 'name', 'twitter:description', description);

  if (route && typeof window !== 'undefined') {
    const cleanRoute = route.startsWith('/') ? route : `/${route}`;
    const canonicalUrl = `${window.location.origin}${cleanRoute}`;
    upsertMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', canonicalUrl);
  }
}
