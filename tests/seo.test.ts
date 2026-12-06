import { describe, expect, it } from 'vitest';
import { langFromPath, pathForLang } from '../src/i18n';
import { buildPage, headTags, robots, sitemap } from '../src/seo/head';

const SITE = 'https://example.com';
const TEMPLATE = `<!doctype html>
<html lang="en">
  <head>
    <meta name="description" content="old" />
    <link rel="icon" href="./favicon.svg" type="image/svg+xml" />
    <title>Old</title>
    <script type="module" crossorigin src="./assets/index-abc.js"></script>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`;

describe('language URLs', () => {
  it('reads Hebrew from the /he/ page only', () => {
    expect(langFromPath('/he/')).toBe('he');
    expect(langFromPath('/he')).toBe('he');
    expect(langFromPath('/myyearunrolled/he/index.html')).toBe('he');
    expect(langFromPath('/')).toBeNull();
    expect(langFromPath('/hello/')).toBeNull();
  });

  it('moves between the two pages, also under a sub-path', () => {
    expect(pathForLang('he', '/')).toBe('/he/');
    expect(pathForLang('en', '/he/')).toBe('/');
    expect(pathForLang('he', '/he/')).toBe('/he/');
    expect(pathForLang('en', '/index.html')).toBe('/');
    expect(pathForLang('he', '/myyearunrolled/')).toBe('/myyearunrolled/he/');
    expect(pathForLang('en', '/myyearunrolled/he')).toBe('/myyearunrolled/');
  });
});

describe('page metadata', () => {
  it('links both languages from each page', () => {
    for (const lang of ['en', 'he'] as const) {
      const tags = headTags(SITE, lang);
      expect(tags).toContain(`<link rel="canonical" href="${SITE}${lang === 'he' ? '/he/' : '/'}" />`);
      expect(tags).toContain(`hreflang="en" href="${SITE}/"`);
      expect(tags).toContain(`hreflang="he" href="${SITE}/he/"`);
      expect(tags).toContain(`hreflang="x-default" href="${SITE}/"`);
      expect(tags).toContain(`content="${SITE}/og-${lang}.png"`);
    }
  });

  it('keeps the structured data valid JSON that cannot close its script tag', () => {
    const json = /<script type="application\/ld\+json">(.*)<\/script>/.exec(headTags(SITE, 'he'))![1];
    expect(json).not.toContain('<');
    const data = JSON.parse(json);
    expect(data['@graph'][1]).toMatchObject({ '@type': 'WebApplication', inLanguage: 'he', isAccessibleForFree: true });
  });

  it('builds the Hebrew page with its own language, title and asset paths', () => {
    const html = buildPage(TEMPLATE, SITE, 'he', '<h1>שלום $& $1</h1>');
    expect(html).toContain('<html lang="he" dir="rtl">');
    expect(html).not.toContain('<title>Old</title>');
    expect(html).not.toContain('content="old"');
    expect(html).toContain('src="../assets/index-abc.js"');
    expect(html).toContain('href="../favicon.svg"');
    expect(html).toContain('<div id="root"><div data-prerender><h1>שלום $& $1</h1></div></div>');
  });

  it('leaves the English page at the root', () => {
    const html = buildPage(TEMPLATE, SITE, 'en', '<h1>Hi</h1>');
    expect(html).toContain('<html lang="en" dir="ltr">');
    expect(html).toContain('src="./assets/index-abc.js"');
  });

  it('points robots.txt at a sitemap that lists both pages', () => {
    expect(robots(SITE)).toContain(`Sitemap: ${SITE}/sitemap.xml`);
    const xml = sitemap(SITE, '2026-12-06');
    expect(xml.match(/<loc>/g)).toHaveLength(2);
    expect(xml).toContain(`<loc>${SITE}/he/</loc>`);
  });
});
