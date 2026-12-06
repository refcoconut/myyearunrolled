import csvText from './books.csv?raw';

export const BOOK_KINDS = ['book', 'series', 'text', 'speech', 'document', 'scripture', 'prayer', 'poem', 'anthem', 'song'] as const;
export type BookKind = (typeof BOOK_KINDS)[number];

export type BookLang = 'he' | 'en' | 'arc';

export interface Book {
  id: string;
  lang: BookLang;
  kind: BookKind;
  title: { he: string; en: string };
  author: { he: string; en: string };
  words: number;
  short: boolean;
  knownHe: boolean;
}

export const listOf = (lang: BookLang): 'he' | 'en' => (lang === 'en' ? 'en' : 'he');

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const s = text.replace(/^﻿/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((x) => x.trim()));
}

export function readBooks(text: string): Book[] {
  const [head, ...rows] = parseCsv(text);
  if (!head) return [];
  const col = (name: string) => head.findIndex((h) => h.trim().toLowerCase() === name);
  const c = {
    id: col('id'),
    lang: col('lang'),
    kind: col('kind'),
    he: col('title_he'),
    en: col('title_en'),
    authorHe: col('author_he'),
    authorEn: col('author_en'),
    words: col('words'),
    verified: col('verified'),
    isBook: col('is_book'),
    knownHe: col('known_he'),
  };
  const out: Book[] = [];
  for (const r of rows) {
    const get = (i: number) => (i >= 0 ? (r[i] ?? '').trim() : '');
    const words = Number(get(c.words).replace(/[,\s]/g, ''));
    const lang = get(c.lang).toLowerCase();
    const kindRaw = get(c.kind).toLowerCase();
    if (c.verified >= 0 && !/^(yes|y|true|1|כן)$/i.test(get(c.verified))) continue;
    if (!Number.isFinite(words) || words <= 0) continue;
    if (lang !== 'he' && lang !== 'en' && lang !== 'arc') continue;
    const kind: BookKind = (BOOK_KINDS as readonly string[]).includes(kindRaw) ? (kindRaw as BookKind) : 'text';
    const he = get(c.he);
    const en = get(c.en);
    if (!he && !en) continue;
    const ah = get(c.authorHe);
    const ae = get(c.authorEn);
    out.push({
      id: get(c.id) || en || he,
      lang,
      kind,
      title: { he: he || en, en: en || he },
      author: { he: ah || ae, en: ae || ah },
      words,
      short: /^(false|no|n|0|לא)$/i.test(get(c.isBook)),
      knownHe: /^(true|yes|y|1|כן)$/i.test(get(c.knownHe)),
    });
  }
  return out;
}

export const BOOKS: Book[] = readBooks(csvText);

export type Comparison =
  | { book: Book; how: 'times'; times: number }
  | { book: Book; how: 'about' | 'more' | 'half' | 'third' | 'quarter' };

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function compareWords(total: number, books: Book[], seed: string): Comparison | null {
  const scored: { c: Comparison; score: number }[] = [];
  for (const book of books) {
    const r = total / book.words;
    const near = (target: number, tol: number) => 1 - Math.abs(r - target) / tol;
    if (r >= 1.75 && r <= 10.5) {
      const times = Math.round(r);
      const s = near(times, 0.25);
      if (s > 0) scored.push({ c: { book, how: 'times', times }, score: s + (book.kind === 'series' ? 0.15 : 0) - (times - 2) * 0.04 });
    } else if (r >= 0.92 && r < 1.08) scored.push({ c: { book, how: 'about' }, score: near(1, 0.08) + 0.2 });
    else if (r >= 1.08 && r < 1.6) scored.push({ c: { book, how: 'more' }, score: 0.35 });
    else if (r >= 0.45 && r <= 0.55) scored.push({ c: { book, how: 'half' }, score: near(0.5, 0.05) });
    else if (r >= 0.3 && r <= 0.37) scored.push({ c: { book, how: 'third' }, score: near(1 / 3, 0.04) * 0.8 });
    else if (r >= 0.23 && r <= 0.27) scored.push({ c: { book, how: 'quarter' }, score: near(0.25, 0.02) * 0.7 });
  }
  if (!scored.length) return null;
  scored.sort((a, b) => b.score - a.score || (a.c.book.id < b.c.book.id ? -1 : 1));
  const best = scored[0].score;
  const top = scored.filter((x) => x.score >= best - 0.12).slice(0, 4);
  return top[hash(seed) % top.length].c;
}

export function bookFor(
  total: number,
  share: { he: number; en: number },
  seed: string,
  books: Book[] = BOOKS,
): { c: Comparison; cross: boolean } | null {
  const wrote = share.he >= 0.5 ? 'he' : share.en >= 0.5 ? 'en' : null;
  const order: ('he' | 'en')[] = wrote === 'he' ? ['he', 'en'] : ['en', 'he'];
  const groups: ((b: Book) => boolean)[] = [];
  if (wrote === 'he') groups.push((b) => !b.short && b.knownHe);
  for (const l of order) for (const short of [false, true]) groups.push((b) => listOf(b.lang) === l && b.short === short);
  for (const inGroup of groups) {
    const c = compareWords(total, books.filter(inGroup), seed);
    if (c) return { c, cross: c.book.lang !== wrote };
  }
  return null;
}
