import { createContext, useContext } from 'react';
import { en, type Copy } from './en';
import { he } from './he';
import { safeTimeZone } from '../stats/time';

export type Lang = 'en' | 'he';
export type { Copy };

export const COPY: Record<Lang, Copy> = { en, he };

// The Hebrew page lives at <root>/he/, so search engines can index each language at its own URL.
const HE_PATH = /\/he\/?(index\.html)?$/;

/** 'he' on the Hebrew page's URL; null elsewhere, where the saved choice or browser decides. */
export function langFromPath(path: string): Lang | null {
  return HE_PATH.test(path) ? 'he' : null;
}

/** The URL path of the page for `lang`, next to `path`: /x/ and /x/he/. */
export function pathForLang(lang: Lang, path: string): string {
  const root = path.replace(HE_PATH, '/').replace(/[^/]*$/, '');
  return lang === 'he' ? `${root}he/` : root;
}

export function detectLang(): Lang {
  const fromUrl = typeof location !== 'undefined' ? langFromPath(location.pathname) : null;
  if (fromUrl) return fromUrl;
  try {
    const saved = localStorage.getItem('unrolled.lang');
    if (saved === 'en' || saved === 'he') return saved;
  } catch {
  }
  const langs = typeof navigator !== 'undefined' ? navigator.languages ?? [navigator.language] : [];
  return langs.some((l) => /^(he|iw)\b/i.test(l)) ? 'he' : 'en';
}

export function saveLang(l: Lang) {
  try {
    localStorage.setItem('unrolled.lang', l);
  } catch {
  }
}

export interface Fmt {
  lang: Lang;
  n: (x: number, digits?: number) => string;
  compact: (x: number) => string;
  pct: (x: number) => string;
  mult: (x: number) => string;
  hour: (h: number) => string;
  month: (m: number, style?: 'long' | 'short') => string;
  weekday: (d: number, style?: 'long' | 'short') => string;
  day: (key: string, withYear?: boolean) => string;
  dayRange: (a: string, b: string, withYear?: boolean) => string;
  date: (ts: number, withYear?: boolean) => string;
  year: (y: number | 'all') => string;
}

export function makeFmt(lang: Lang, tz: string): Fmt {
  const loc = lang === 'he' ? 'he-IL' : 'en-US';
  const zone = safeTimeZone(tz);
  const nf = new Intl.NumberFormat(loc);
  const cf = new Intl.NumberFormat(loc, { notation: 'compact', maximumFractionDigits: 1 });
  const hf = new Intl.DateTimeFormat(loc, { hour: 'numeric', timeZone: 'UTC', hourCycle: lang === 'he' ? 'h23' : 'h12' });
  const mfLong = new Intl.DateTimeFormat(loc, { month: 'long', timeZone: 'UTC' });
  const mfShort = new Intl.DateTimeFormat(loc, { month: 'short', timeZone: 'UTC' });
  const wfLong = new Intl.DateTimeFormat(loc, { weekday: 'long', timeZone: 'UTC' });
  const wfShort = new Intl.DateTimeFormat(loc, { weekday: 'short', timeZone: 'UTC' });
  const df = new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const dfy = new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const tsf = new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short', timeZone: zone });
  const tsfy = new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short', year: 'numeric', timeZone: zone });
  const keyDate = (key: string) => {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d, 12));
  };
  const hour = (h: number) => (lang === 'he' ? `${String(h).padStart(2, '0')}:00` : hf.format(new Date(Date.UTC(2020, 0, 5, h))));
  return {
    lang,
    n: (x, digits = 0) => new Intl.NumberFormat(loc, { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(x),
    compact: (x) => (x < 10000 ? nf.format(Math.round(x)) : cf.format(x)),
    pct: (x) => `${nf.format(Math.round(x))}%`,
    mult: (x) => new Intl.NumberFormat(loc, { maximumFractionDigits: 1, minimumFractionDigits: x < 10 ? 1 : 0 }).format(x),
    hour,
    month: (m, style = 'long') => (style === 'long' ? mfLong : mfShort).format(new Date(Date.UTC(2020, m, 15))),
    weekday: (d, style = 'long') => (style === 'long' ? wfLong : wfShort).format(new Date(Date.UTC(2020, 0, 5 + d))),
    day: (key, withYear = false) => (withYear ? dfy : df).format(keyDate(key)),
    dayRange: (a, b, withYear = false) => {
      const sameYear = a.slice(0, 4) === b.slice(0, 4);
      const fa = (sameYear ? df : dfy).format(keyDate(a));
      return `${fa} – ${(sameYear && !withYear ? df : dfy).format(keyDate(b))}`;
    },
    date: (ts, withYear = false) => (withYear ? tsfy : tsf).format(new Date(ts)),
    year: (y) => (y === 'all' ? COPY[lang].common.allTime : String(y)),
  };
}

export function variant<T>(list: T[], seed: string): T {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return list[Math.abs(h) % list.length];
}

export interface I18n {
  lang: Lang;
  t: Copy;
  f: Fmt;
}

export const I18nContext = createContext<I18n>({ lang: 'en', t: en, f: makeFmt('en', 'UTC') });
export const useI18n = () => useContext(I18nContext);

export function showEmoji(e: string): string {
  return [...e].length === 1 ? e + '️' : e;
}
