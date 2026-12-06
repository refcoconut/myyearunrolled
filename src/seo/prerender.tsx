// Build step, run after `vite build` (see package.json "build"): writes the English page
// (dist/index.html) and the Hebrew page (dist/he/index.html) with their search metadata and the
// landing page already rendered to HTML, plus robots.txt and sitemap.xml.
//
// The rendered landing is for crawlers and link previews that do not run JavaScript. It is the
// same content the app shows; CSS keeps it hidden and React replaces it when the app starts.
//
// The site's address comes from SITE_URL, default https://myyearunrolled.com.

import fs from 'node:fs';
import path from 'node:path';
import { renderToString } from 'react-dom/server';
import { COPY, I18nContext, makeFmt } from '../i18n';
import { Landing } from '../landing/Landing';
import { StaticContext } from '../ui/Motion';
import { LANGS, buildPage, robots, sitemap } from './head';

const out = path.resolve(process.argv[2] ?? 'dist');
const site = (process.env.SITE_URL || 'https://myyearunrolled.com').replace(/\/+$/, '');
const template = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
if (template.includes('data-prerender')) throw new Error(`${out}/index.html is already prerendered; run vite build first`);

const noop = () => {};
for (const lang of LANGS) {
  const markup = renderToString(
    <StaticContext.Provider value={true}>
      <I18nContext.Provider value={{ lang, t: COPY[lang], f: makeFmt(lang, 'UTC') }}>
        <Landing onSource={noop} onDemo={noop} onToggleLang={noop} error={null} />
      </I18nContext.Provider>
    </StaticContext.Provider>,
  );
  const file = lang === 'en' ? path.join(out, 'index.html') : path.join(out, lang, 'index.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, buildPage(template, site, lang, markup));
  console.log(`prerendered ${path.relative(process.cwd(), file)} (${lang})`);
}
fs.writeFileSync(path.join(out, 'robots.txt'), robots(site));
fs.writeFileSync(path.join(out, 'sitemap.xml'), sitemap(site, new Date().toISOString().slice(0, 10)));
console.log(`wrote robots.txt and sitemap.xml for ${site}`);
