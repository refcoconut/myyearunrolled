// Build step, run after `vite build` (see package.json "build"). For each language it writes
// the home page (dist/index.html, dist/he/index.html) and the archive guide
// (dist/download-twitter-archive/, dist/he/download-twitter-archive/), each with its search
// metadata, plus robots.txt and sitemap.xml.
//
// On the home page the rendered landing is for crawlers and link previews that do not run
// JavaScript: the same content the app shows, hidden by CSS until React replaces it. The guide is
// a plain page with no JavaScript at all.
//
// The site's address comes from SITE_URL, default https://myyearunrolled.com.

import fs from 'node:fs';
import path from 'node:path';
import { renderToString } from 'react-dom/server';
import { COPY, I18nContext, makeFmt } from '../i18n';
import { Guide } from '../guide/Guide';
import { Landing } from '../landing/Landing';
import { SITE_URL, seasonYear } from '../site';
import { StaticContext } from '../ui/Motion';
import { LANGS, PAGES, buildPage, pagePath, robots, sitemap } from './head';

const out = path.resolve(process.argv[2] ?? 'dist');
const site = (process.env.SITE_URL || SITE_URL).replace(/\/+$/, '');
const year = seasonYear();
const template = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
if (template.includes('data-prerender')) throw new Error(`${out}/index.html is already prerendered; run vite build first`);

const noop = () => {};
for (const page of PAGES) {
  for (const lang of LANGS) {
    const markup = renderToString(
      <StaticContext.Provider value={true}>
        <I18nContext.Provider value={{ lang, t: COPY[lang], f: makeFmt(lang, 'UTC') }}>
          {page === 'home' ? <Landing onSource={noop} onDemo={noop} onToggleLang={noop} error={null} /> : <Guide />}
        </I18nContext.Provider>
      </StaticContext.Provider>,
    );
    const file = path.join(out, pagePath(lang, page), 'index.html');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, buildPage(template, site, lang, markup, page, year));
    console.log(`prerendered ${path.relative(process.cwd(), file)} (${page}, ${lang})`);
  }
}
fs.writeFileSync(path.join(out, 'robots.txt'), robots(site));
fs.writeFileSync(path.join(out, 'sitemap.xml'), sitemap(site, new Date().toISOString().slice(0, 10)));
console.log(`wrote robots.txt and sitemap.xml for ${site}`);
