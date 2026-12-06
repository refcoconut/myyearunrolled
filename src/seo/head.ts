// Search and link-preview metadata for the two language pages, plus robots.txt and the sitemap.
// Used at build time by prerender.tsx; pure string building so it can be tested.

import { CREATOR } from '../creator';
import { COPY, type Lang } from '../i18n';

export const LANGS: Lang[] = ['en', 'he'];
const OG_LOCALE: Record<Lang, string> = { en: 'en_US', he: 'he_IL' };

/** The page URL for a language. English is the site root and the default. */
export const pageUrl = (site: string, lang: Lang) => (lang === 'he' ? `${site}/he/` : `${site}/`);

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function structuredData(site: string, lang: Lang) {
  const t = COPY[lang];
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', '@id': `${site}/#website`, name: t.appName, url: `${site}/`, inLanguage: LANGS },
      {
        '@type': 'WebApplication',
        name: t.appName,
        url: pageUrl(site, lang),
        description: t.seo.description,
        inLanguage: lang,
        image: `${site}/og-${lang}.png`,
        applicationCategory: 'LifestyleApplication',
        operatingSystem: 'Any',
        browserRequirements: 'Requires JavaScript and a modern browser',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        isPartOf: { '@id': `${site}/#website` },
        author: {
          '@type': 'Person',
          name: CREATOR.name,
          alternateName: COPY.he.credit.author,
          url: CREATOR.x,
          sameAs: [CREATOR.x, CREATOR.bluesky, CREATOR.telegram],
        },
      },
    ],
  };
}

export function headTags(site: string, lang: Lang): string {
  const t = COPY[lang];
  const url = pageUrl(site, lang);
  const image = `${site}/og-${lang}.png`;
  const meta = (attr: 'name' | 'property', key: string, value: string) => `<meta ${attr}="${key}" content="${esc(value)}" />`;
  const json = JSON.stringify(structuredData(site, lang)).replace(/</g, '\\u003c');
  return [
    meta('name', 'robots', 'index, follow, max-image-preview:large'),
    `<link rel="canonical" href="${url}" />`,
    ...LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${pageUrl(site, l)}" />`),
    `<link rel="alternate" hreflang="x-default" href="${pageUrl(site, 'en')}" />`,
    meta('property', 'og:type', 'website'),
    meta('property', 'og:site_name', t.appName),
    meta('property', 'og:title', t.seo.title),
    meta('property', 'og:description', t.seo.description),
    meta('property', 'og:url', url),
    meta('property', 'og:locale', OG_LOCALE[lang]),
    ...LANGS.filter((l) => l !== lang).map((l) => meta('property', 'og:locale:alternate', OG_LOCALE[l])),
    meta('property', 'og:image', image),
    meta('property', 'og:image:type', 'image/png'),
    meta('property', 'og:image:width', '1200'),
    meta('property', 'og:image:height', '630'),
    meta('property', 'og:image:alt', t.seo.imageAlt),
    meta('name', 'twitter:card', 'summary_large_image'),
    meta('name', 'twitter:title', t.seo.title),
    meta('name', 'twitter:description', t.seo.description),
    meta('name', 'twitter:image', image),
    meta('name', 'twitter:image:alt', t.seo.imageAlt),
    meta('name', 'twitter:creator', CREATOR.xHandle),
    `<script type="application/ld+json">${json}</script>`,
  ]
    .map((line) => `    ${line}`)
    .join('\n');
}

/**
 * One language's page from the built index.html: its title, description and tags, the landing
 * page's HTML inside #root (React replaces it on start), and for /he/ asset paths one level up.
 */
export function buildPage(template: string, site: string, lang: Lang, markup: string): string {
  const t = COPY[lang];
  const swap = (html: string, find: RegExp | string, value: string) => {
    if (!(typeof find === 'string' ? html.includes(find) : find.test(html))) throw new Error(`index.html has no ${find}`);
    return html.replace(find, () => value);
  };
  let html = template;
  html = swap(html, /<html[^>]*>/, `<html lang="${lang}" dir="${t.dir}">`);
  html = swap(html, /<title>[\s\S]*?<\/title>/, `<title>${esc(t.seo.title)}</title>`);
  html = swap(html, /<meta name="description"[^>]*>/, `<meta name="description" content="${esc(t.seo.description)}" />`);
  html = swap(html, /\s*<\/head>/, `\n${headTags(site, lang)}\n  </head>`);
  html = swap(html, '<div id="root"></div>', `<div id="root"><div data-prerender>${markup}</div></div>`);
  if (lang === 'he') html = html.replace(/(src|href)="\.\//g, '$1="../');
  return html;
}

export function robots(site: string): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`;
}

export function sitemap(site: string, lastmod: string): string {
  const alternates = [...LANGS.map((l) => [l, pageUrl(site, l)]), ['x-default', pageUrl(site, 'en')]]
    .map(([l, href]) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${href}" />`)
    .join('\n');
  const urls = LANGS.map((l) => `  <url>\n    <loc>${pageUrl(site, l)}</loc>\n    <lastmod>${lastmod}</lastmod>\n${alternates}\n  </url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`;
}
