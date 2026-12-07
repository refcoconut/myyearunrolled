import { describe, expect, it } from 'vitest';
import { langFromPath, pathForLang } from '../src/i18n';
import { buildPage, headTags, pagePath, robots, sitemap } from '../src/seo/head';

const SITE = 'https://example.com';
const YEAR = 2026;
const TEMPLATE = `<!doctype html>
<html lang="en">
  <head>
    <meta name="description" content="old" />
    <link rel="icon" href="./favicon.svg" type="image/svg+xml" />
    <title>Old</title>
    <script type="module" crossorigin src="./assets/index-abc.js"></script>
    <link rel="modulepreload" crossorigin href="./assets/vendor-def.js">
    <link rel="stylesheet" crossorigin href="./assets/index-xyz.css">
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
      const tags = headTags(SITE, lang, 'home', YEAR);
      expect(tags).toContain(`<link rel="canonical" href="${SITE}${lang === 'he' ? '/he/' : '/'}" />`);
      expect(tags).toContain(`hreflang="en" href="${SITE}/"`);
      expect(tags).toContain(`hreflang="he" href="${SITE}/he/"`);
      expect(tags).toContain(`hreflang="x-default" href="${SITE}/"`);
      expect(tags).toContain(`content="${SITE}/og-${lang}.png"`);
    }
  });

  it('keeps the structured data valid JSON that cannot close its script tag', () => {
    const json = /<script type="application\/ld\+json">(.*)<\/script>/.exec(headTags(SITE, 'he', 'home', YEAR))![1];
    expect(json).not.toContain('<');
    const data = JSON.parse(json);
    expect(data['@graph'][1]).toMatchObject({ '@type': 'WebApplication', inLanguage: 'he', isAccessibleForFree: true });
  });

  it('builds the Hebrew page with its own language, title and asset paths', () => {
    const html = buildPage(TEMPLATE, SITE, 'he', '<h1>שלום $& $1</h1>', 'home', YEAR);
    expect(html).toContain('<html lang="he" dir="rtl">');
    expect(html).toContain('<title>Unrolled · סיכום שנת 2026 שלך ב-X (טוויטר)</title>');
    expect(html).not.toContain('content="old"');
    expect(html).toContain('src="../assets/index-abc.js"');
    expect(html).toContain('href="../favicon.svg"');
    expect(html).toContain('<div id="root"><div data-prerender><h1>שלום $& $1</h1></div></div>');
  });

  it('leaves the English page at the root', () => {
    const html = buildPage(TEMPLATE, SITE, 'en', '<h1>Hi</h1>', 'home', YEAR);
    expect(html).toContain('<html lang="en" dir="ltr">');
    expect(html).toContain('src="./assets/index-abc.js"');
  });

  it('points robots.txt at a sitemap that lists both pages', () => {
    expect(robots(SITE)).toContain(`Sitemap: ${SITE}/sitemap.xml`);
    const xml = sitemap(SITE, '2026-12-06');
    expect(xml.match(/<loc>/g)).toHaveLength(4);
    expect(xml).toContain(`<loc>${SITE}/he/</loc>`);
    expect(xml).toContain(`<loc>${SITE}/he/download-twitter-archive/</loc>`);
  });

  it('describes the home page as an app with its questions', () => {
    const data = JSON.parse(/<script type="application\/ld\+json">(.*)<\/script>/.exec(headTags(SITE, 'en', 'home', YEAR))![1]);
    const types = data['@graph'].map((n: { '@type': string }) => n['@type']);
    expect(types).toEqual(['WebSite', 'WebApplication', 'FAQPage']);
    expect(data['@graph'][2].mainEntity.length).toBeGreaterThan(3);
  });
});

describe('archive guide page', () => {
  it('lives one level below each home page', () => {
    expect(pagePath('en', 'guide')).toBe('/download-twitter-archive/');
    expect(pagePath('he', 'guide')).toBe('/he/download-twitter-archive/');
  });

  it('is plain HTML: no app script, styles kept at the right depth', () => {
    const html = buildPage(TEMPLATE, SITE, 'he', '<main>מדריך</main>', 'guide', YEAR);
    expect(html).not.toContain('<script type="module"');
    expect(html).not.toContain('modulepreload');
    expect(html).not.toContain('data-prerender');
    expect(html).toContain('<div id="root"><main>מדריך</main></div>');
    expect(html).toContain('href="../../assets/index-xyz.css"');
    expect(html).toContain(`<link rel="canonical" href="${SITE}/he/download-twitter-archive/" />`);
    expect(html).toContain(`hreflang="en" href="${SITE}/download-twitter-archive/"`);
  });

  it('describes its steps as a how-to', () => {
    const data = JSON.parse(/<script type="application\/ld\+json">(.*)<\/script>/.exec(headTags(SITE, 'en', 'guide', YEAR))![1]);
    const howTo = data['@graph'][1];
    expect(howTo['@type']).toBe('HowTo');
    expect(howTo.step[0]).toMatchObject({ '@type': 'HowToStep', position: 1 });
  });
});
