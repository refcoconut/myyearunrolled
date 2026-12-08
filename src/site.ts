// The site's public address: shown on share cards and used for search metadata.
// The build can point the metadata elsewhere with SITE_URL (see src/seo/prerender.tsx).
export const SITE_URL = 'https://myyearunrolled.com';
export const SITE_HOST = new URL(SITE_URL).host;

/** The year people are looking back on: this year from November, the year before until then. */
export function seasonYear(now = new Date()): number {
  return now.getMonth() >= 10 ? now.getFullYear() : now.getFullYear() - 1;
}

/** The archive guide page, relative to either language's home page (/ and /he/). */
export const GUIDE_PATH = 'download-twitter-archive/';

/** The home page in a language: English at the root, Hebrew under /he/. */
export const homeUrl = (lang: 'en' | 'he') => `${SITE_URL}/${lang === 'he' ? 'he/' : ''}`;
