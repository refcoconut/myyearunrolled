// Search and link-preview metadata for the site's pages in both languages, plus robots.txt
// and the sitemap. Used at build time by prerender.tsx; pure string building so it can be tested.

import { CREATOR } from '../creator';
import { COPY, type Lang } from '../i18n';
import { GUIDE_PATH } from '../site';

export const LANGS: Lang[] = ['en', 'he'];
/** home: the app. guide: how to download the archive, a static page with no JavaScript. */
export type PageId = 'home' | 'guide';
export const PAGES: PageId[] = ['home', 'guide'];
const OG_LOCALE: Record<Lang, string> = { en: 'en_US', he: 'he_IL' };

/** The URL path of a page. English sits at the root and is the default. */
export function pagePath(lang: Lang, page: PageId = 'home'): string {
  return `/${lang === 'he' ? 'he/' : ''}${page === 'guide' ? GUIDE_PATH : ''}`;
}
export const pageUrl = (site: string, lang: Lang, page: PageId = 'home') => site + pagePath(lang, page);

function pageMeta(lang: Lang, page: PageId, year: number) {
  const t = COPY[lang];
  return page === 'guide'
    ? { title: `${t.guide.title} · ${t.appName}`, description: t.guide.description }
    : { title: t.seo.title(year), description: t.seo.description };
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function structuredData(site: string, lang: Lang, page: PageId, year: number) {
  const t = COPY[lang];
  const { title, description } = pageMeta(lang, page, year);
  const website = { '@type': 'WebSite', '@id': `${site}/#website`, name: t.appName, url: `${site}/`, inLanguage: LANGS };
  const author = {
    '@type': 'Person',
    name: CREATOR.name,
    alternateName: COPY.he.credit.author,
    url: CREATOR.x,
    sameAs: [CREATOR.x, CREATOR.bluesky, CREATOR.telegram],
  };
  const graph: object[] = [website];
  if (page === 'home') {
    graph.push(
      {
        '@type': 'WebApplication',
        name: t.appName,
        url: pageUrl(site, lang),
        description,
        inLanguage: lang,
        image: `${site}/og-${lang}.png`,
        applicationCategory: 'LifestyleApplication',
        operatingSystem: 'Any',
        browserRequirements: 'Requires JavaScript and a modern browser',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        isPartOf: { '@id': website['@id'] },
        author,
      },
      {
        '@type': 'FAQPage',
        inLanguage: lang,
        mainEntity: t.landing.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
      },
    );
  } else {
    graph.push({
      '@type': 'HowTo',
      name: t.guide.title,
      description,
      inLanguage: lang,
      url: pageUrl(site, lang, page),
      isPartOf: { '@id': website['@id'] },
      author,
      step: t.guide.steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, name: s.title, text: s.body })),
      headline: title,
    });
  }
  return { '@context': 'https://schema.org', '@graph': graph };
}

export function headTags(site: string, lang: Lang, page: PageId, year: number): string {
  const t = COPY[lang];
  const { title, description } = pageMeta(lang, page, year);
  const url = pageUrl(site, lang, page);
  const image = `${site}/og-${lang}.png`;
  const meta = (attr: 'name' | 'property', key: string, value: string) => `<meta ${attr}="${key}" content="${esc(value)}" />`;
  const json = JSON.stringify(structuredData(site, lang, page, year)).replace(/</g, '\\u003c');
  return [
    meta('name', 'robots', 'index, follow, max-image-preview:large'),
    `<link rel="canonical" href="${url}" />`,
    ...LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${pageUrl(site, l, page)}" />`),
    `<link rel="alternate" hreflang="x-default" href="${pageUrl(site, 'en', page)}" />`,
    meta('property', 'og:type', page === 'guide' ? 'article' : 'website'),
    meta('property', 'og:site_name', t.appName),
    meta('property', 'og:title', title),
    meta('property', 'og:description', description),
    meta('property', 'og:url', url),
    meta('property', 'og:locale', OG_LOCALE[lang]),
    ...LANGS.filter((l) => l !== lang).map((l) => meta('property', 'og:locale:alternate', OG_LOCALE[l])),
    meta('property', 'og:image', image),
    meta('property', 'og:image:type', 'image/png'),
    meta('property', 'og:image:width', '1200'),
    meta('property', 'og:image:height', '630'),
    meta('property', 'og:image:alt', t.seo.imageAlt),
    meta('name', 'twitter:card', 'summary_large_image'),
    meta('name', 'twitter:title', title),
    meta('name', 'twitter:description', description),
    meta('name', 'twitter:image', image),
    meta('name', 'twitter:image:alt', t.seo.imageAlt),
    meta('name', 'twitter:creator', CREATOR.xHandle),
    `<script type="application/ld+json">${json}</script>`,
  ]
    .map((line) => `    ${line}`)
    .join('\n');
}

/**
 * One page from the built index.html: its language, title, description and tags, the page's
 * HTML inside #root, and asset paths adjusted to the page's depth.
 *
 * home: the rendered landing is hidden by CSS until React replaces it, for crawlers and link
 * previews that do not run JavaScript. guide: the page itself, with the app's scripts removed.
 */
export function buildPage(template: string, site: string, lang: Lang, markup: string, page: PageId, year: number): string {
  const t = COPY[lang];
  const { title, description } = pageMeta(lang, page, year);
  const swap = (html: string, find: RegExp | string, value: string) => {
    if (!(typeof find === 'string' ? html.includes(find) : find.test(html))) throw new Error(`index.html has no ${find}`);
    return html.replace(find, () => value);
  };
  let html = template;
  html = swap(html, /<html[^>]*>/, `<html lang="${lang}" dir="${t.dir}">`);
  html = swap(html, /<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`);
  html = swap(html, /<meta name="description"[^>]*>/, `<meta name="description" content="${esc(description)}" />`);
  html = swap(html, /\s*<\/head>/, `\n${headTags(site, lang, page, year)}\n  </head>`);
  if (page === 'home') {
    html = swap(html, '<div id="root"></div>', `<div id="root"><div data-prerender>${markup}</div></div>`);
  } else {
    html = swap(html, '<div id="root"></div>', `<div id="root">${markup}</div>`);
    html = html.replace(/\s*<script type="module"[^>]*><\/script>/g, '').replace(/\s*<link rel="modulepreload"[^>]*>/g, '');
  }
  // Hebrew text needs the Hebrew subset of the font; an English page would load it for nothing.
  if (lang !== 'he') html = html.replace(/\s*<link rel="preload"[^>]*data-font="hebrew"[^>]*>/, '');
  const depth = pagePath(lang, page).split('/').filter(Boolean).length;
  if (depth) html = html.replace(/(src|href)="\.\//g, `$1="${'../'.repeat(depth)}`);
  return html;
}

export function robots(site: string): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`;
}

export function sitemap(site: string, lastmod: string): string {
  const urls = PAGES.flatMap((page) => {
    const alternates = [...LANGS.map((l) => [l, pageUrl(site, l, page)]), ['x-default', pageUrl(site, 'en', page)]]
      .map(([l, href]) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${href}" />`)
      .join('\n');
    return LANGS.map((l) => `  <url>\n    <loc>${pageUrl(site, l, page)}</loc>\n    <lastmod>${lastmod}</lastmod>\n${alternates}\n  </url>`);
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`;
}
