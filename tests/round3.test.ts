import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { normalize } from '../src/worker/normalize';
import { computeYear, postsOnDay, postsWithWord } from '../src/stats/compute';
import { OCT7_RANGE, inSkip } from '../src/stats/skip';
import { domainOf, normalizeUrl, siteOf } from '../src/stats/sites';
import { BOOKS, bookFor, compareWords, parseCsv, readBooks, type Book } from '../src/stats/books';
import { makeFmt } from '../src/i18n';
import { en } from '../src/i18n/en';
import { he } from '../src/i18n/he';
import { ME, rawArchive, tweet } from './helpers';

const TZ = 'Asia/Jerusalem';

describe('skipping 7–14 Oct 2023 (the first week of the war)', () => {
  const posts = [
    tweet({ at: '2023-10-01T09:00:00Z', text: 'calm morning coffee' }),
    tweet({ at: '2023-10-08T09:00:00Z', text: 'zebracorn first', likes: 500 }),
    tweet({ at: '2023-10-08T10:00:00Z', text: 'zebracorn second, a much longer post than any of the others in this whole test archive', likes: 400 }),
    tweet({
      at: '2023-10-08T11:00:00Z',
      text: 'zebracorn third https://t.co/a',
      urls: [{ url: 'https://t.co/a', expanded_url: 'https://www.ynet.co.il/news/1' }],
    }),
    tweet({ at: '2023-10-14T09:00:00Z', text: 'zebracorn fourth' }),
    tweet({ at: '2023-10-20T09:00:00Z', text: 'calm evening tea', likes: 3 }),
    tweet({ at: '2023-10-21T09:00:00Z', text: 'calm again' }),
  ];
  const ds = normalize(rawArchive(posts));
  const shown = computeYear(ds, 2023, TZ);
  const skipped = computeYear(ds, 2023, TZ, { skip: OCT7_RANGE });

  it('matches days by local date, inclusive at both ends', () => {
    expect(inSkip('2023-10-07', OCT7_RANGE)).toBe(true);
    expect(inSkip('2023-10-13', OCT7_RANGE)).toBe(true);
    expect(inSkip('2023-10-14', OCT7_RANGE)).toBe(true);
    expect(inSkip('2023-10-06', OCT7_RANGE)).toBe(false);
    expect(inSkip('2023-10-15', OCT7_RANGE)).toBe(false);
    expect(inSkip('2023-10-08', null)).toBe(false);
  });

  it('still counts the posts in every number', () => {
    expect(skipped.totals).toEqual(shown.totals);
    expect(skipped.words.total).toBe(shown.words.total);
    expect(skipped.reach.likes).toBe(shown.reach.likes);
    expect(skipped.sensitive).toEqual({ posts: 4, skipped: true });
    expect(shown.sensitive).toEqual({ posts: 4, skipped: false });
  });

  it('hides their content', () => {
    const inRange = (ts: number) => ts >= Date.UTC(2023, 9, 6, 21) && ts < Date.UTC(2023, 9, 14, 21);
    const lists = [
      ...skipped.reach.top,
      ...(skipped.reach.topRepost ? [skipped.reach.topRepost] : []),
      ...skipped.words.longest,
      ...(skipped.quiz.posts ?? []),
      ...skipped.media.collage.map((c) => c.post),
      ...(skipped.firstPost ? [skipped.firstPost] : []),
      ...(skipped.lastPost ? [skipped.lastPost] : []),
    ];
    expect(lists.length).toBeGreaterThan(0);
    expect(lists.filter((p) => inRange(p.ts))).toEqual([]);
    expect(skipped.words.top.map((w) => w.key)).not.toContain('zebracorn');
    expect(shown.words.top.map((w) => w.key)).toContain('zebracorn');
    expect(skipped.links).toBeNull();
    expect(shown.reach.top[0].text).toContain('zebracorn');
  });

  it('hides the busiest day when it falls in the range', () => {
    expect(shown.busiestDay?.key).toBe('2023-10-08');
    expect(skipped.busiestDay).toBeNull();
  });

  it('filters the dashboard queries', () => {
    expect(postsOnDay(ds, TZ, '2023-10-08')).toHaveLength(3);
    expect(postsOnDay(ds, TZ, '2023-10-08', OCT7_RANGE)).toEqual([]);
    expect(postsOnDay(ds, TZ, '2023-10-14', OCT7_RANGE)).toEqual([]);
    expect(postsWithWord(ds, TZ, 2023, 'zebracorn')).toHaveLength(4);
    expect(postsWithWord(ds, TZ, 2023, 'zebracorn', 60, OCT7_RANGE)).toEqual([]);
    expect(postsWithWord(ds, TZ, 2023, 'calm', 60, OCT7_RANGE)).toHaveLength(3);
  });
});

describe('links', () => {
  it('normalizes URLs for counting repeats', () => {
    expect(normalizeUrl('https://www.youtube.com/watch?v=abc&feature=share&utm_source=x#t=1')).toBe('https://youtube.com/watch?v=abc');
    expect(normalizeUrl('https://example.com/a/')).toBe('https://example.com/a');
    expect(normalizeUrl('https://example.com/')).toBe('https://example.com');
    expect(normalizeUrl('https://x.com/pal/status/1')).toBeNull();
    expect(normalizeUrl('not a url')).toBeNull();
  });

  it('folds hosts and finds known sites by parent domain', () => {
    expect(domainOf('https://youtu.be/abc')).toBe('youtube.com');
    expect(domainOf('https://m.ynet.co.il/x')).toBe('ynet.co.il');
    expect(domainOf('https://t.co/abc')).toBeNull();
    expect(siteOf('he.wikipedia.org')).toEqual({ key: 'wikipedia.org', en: 'Wikipedia', he: 'ויקיפדיה', cat: 'reference' });
    expect(siteOf('vm.tiktok.com').en).toBe('TikTok');
    expect(siteOf('podcasts.apple.com').cat).toBe('audio');
    expect(siteOf('example.org')).toEqual({ key: 'example.org', en: 'example.org', he: 'example.org', cat: 'other' });
  });

  it('counts sites, categories and the most shared link', () => {
    const link = (at: string, url: string) => tweet({ at, text: 'look https://t.co/l', urls: [{ url: 'https://t.co/l', expanded_url: url }] });
    const ds = normalize(
      rawArchive([
        link('2026-02-01T10:00:00Z', 'https://youtu.be/abc'),
        link('2026-02-02T10:00:00Z', 'https://www.youtube.com/watch?v=zzz'),
        link('2026-02-03T10:00:00Z', 'https://www.youtube.com/watch?v=zzz&si=track'),
        link('2026-02-04T10:00:00Z', 'https://www.haaretz.co.il/news/1'),
        link('2026-02-05T10:00:00Z', 'https://example.org/page'),
      ]),
    );
    const l = computeYear(ds, 2026, TZ).links!;
    expect(l).toMatchObject({ posts: 5, total: 5, sites: 3 });
    expect(l.top[0]).toMatchObject({ key: 'youtube.com', n: 3 });
    expect(l.cats[0]).toMatchObject({ key: 'video', n: 3 });
    expect(l.topUrl).toEqual({ url: 'https://youtube.com/watch?v=zzz', n: 2 });
  });
});

describe('media types', () => {
  const withMedia = (at: string, media: unknown[]) => {
    const t = tweet({ at, text: 'media' });
    (t.tweet as Record<string, unknown>).extended_entities = { media };
    return t;
  };
  const video = (ms: number) => ({ type: 'video', media_url_https: 'https://pbs.twimg.com/v.jpg', video_info: { duration_millis: String(ms) } });
  const ds = normalize(
    rawArchive(
      [
        withMedia('2026-03-01T10:00:00Z', [video(90_000)]),
        withMedia('2026-03-02T10:00:00Z', [video(45_000), { type: 'photo', media_url_https: 'https://pbs.twimg.com/p.jpg' }]),
        withMedia('2026-03-03T10:00:00Z', [{ type: 'animated_gif', media_url_https: 'https://pbs.twimg.com/g.jpg' }]),
      ],
      {
        spaces: [
          { spaces: { createdAt: '2026-04-01T18:00:00.000Z', endedAt: '2026-04-01T19:00:00.000Z', creatorUserId: ME, invitedUserIds: ['7', '8'] } },
          { spaces: { createdAt: '2026-04-02T18:00:00.000Z', creatorUserId: '7', hostUserIds: [ME] } },
          { spaces: { createdAt: '2026-04-03T18:00:00.000Z', creatorUserId: '7', hostUserIds: ['9'] } },
          { spaces: { createdAt: '2025-04-03T18:00:00.000Z', creatorUserId: ME } },
        ],
      },
    ),
  );

  it('sums video minutes and counts each type', () => {
    const m = computeYear(ds, 2026, TZ).media;
    expect(m).toMatchObject({ photo: 1, video: 2, gif: 1, videoMinutes: 2, postsWithMedia: 3, broadcasts: 0 });
  });

  it('counts Spaces hosted and joined in the year, keeping no participant ids', () => {
    expect(computeYear(ds, 2026, TZ).media.spaces).toEqual({ hosted: 2, joined: 1 });
    expect(Object.keys(ds.spaces![0]).sort()).toEqual(['durationMs', 'hosted', 'ts']);
    expect(ds.spaces![0].durationMs).toBe(3_600_000);
    expect(JSON.stringify(ds.spaces)).not.toContain('"7"');
  });
});

describe('books', () => {
  it('reads CSV with quotes, escaped quotes, CRLF and a BOM', () => {
    const rows = parseCsv('﻿a,b,c\r\n"x, y","say ""hi""",3\r\n\r\nlast,,"multi\nline"');
    expect(rows).toEqual([
      ['a', 'b', 'c'],
      ['x, y', 'say "hi"', '3'],
      ['last', '', 'multi\nline'],
    ]);
  });

  it('keeps only verified, well-formed rows', () => {
    const csv = [
      'id,lang,kind,title_he,title_en,author_he,author_en,words,verified,is_book,known_he',
      'a,en,book,,Alpha,,Ann Author,"100,000",yes,TRUE,TRUE',
      'b,en,book,,Beta,,,50000,no,TRUE',
      'c,he,series,גמא,,,,1 200,כן,,FALSE',
      'd,fr,book,,Delta,,,1000,yes,TRUE',
      'e,en,poem,,Eps,,,105,yes,FALSE',
      'f,en,book,,Zeta,,,,yes,TRUE',
      'g,arc,prayer,קדיש,Kaddish,,,75,yes,FALSE',
      'h,en,limerick,,Eta,,,40,yes,no',
    ].join('\n');
    const books = readBooks(csv);
    expect(books.map((b) => b.id)).toEqual(['a', 'c', 'e', 'g', 'h']);
    expect(books[0]).toEqual({
      id: 'a',
      lang: 'en',
      kind: 'book',
      title: { he: 'Alpha', en: 'Alpha' },
      author: { he: 'Ann Author', en: 'Ann Author' },
      words: 100_000,
      short: false,
      knownHe: true,
    });
    expect(books[1]).toMatchObject({ words: 1200, short: false, knownHe: false });
    expect(books[2]).toMatchObject({ kind: 'poem', short: true });
    expect(books[3]).toMatchObject({ lang: 'arc', kind: 'prayer', short: true });
    expect(books[4]).toMatchObject({ kind: 'text', short: true });
  });

  it('works without an is_book column (older files)', () => {
    const books = readBooks('id,lang,kind,title_en,words,verified\na,en,text,the Thing,500,yes');
    expect(books[0]).toMatchObject({ short: false, knownHe: false, author: { he: '', en: '' } });
  });

  it('uses every row when there is no verified column (trimmed copy)', () => {
    const books = readBooks('id,lang,kind,title_en,words,is_book\na,en,book,Alpha,500,TRUE\nb,en,poem,Beta,90,FALSE');
    expect(books.map((b) => b.id)).toEqual(['a', 'b']);
  });

  it('uses exactly the verified rows of books.csv', () => {
    const rows = parseCsv(readFileSync(new URL('../src/stats/books.csv', import.meta.url), 'utf8'));
    const head = rows[0].map((h) => h.trim());
    const v = head.indexOf('verified');
    const verified = rows.slice(1).filter((r) => v < 0 || r[v] === 'yes');
    expect(BOOKS.length).toBe(verified.length);
    expect(BOOKS.length).toBeGreaterThanOrEqual(30);
    expect(new Set(rows.slice(1).map((r) => r[0])).size).toBe(rows.length - 1);
    for (const b of BOOKS) expect(b.words).toBeGreaterThan(0);
    const kinds = new Set(verified.map((r) => r[head.indexOf('kind')]));
    expect([...kinds].every((k) => BOOKS.some((b) => b.kind === k))).toBe(true);
    expect(BOOKS.some((b) => b.short)).toBe(true);
    expect(BOOKS.some((b) => b.lang === 'he' && !b.short)).toBe(true);
    const known = (id: string) => BOOKS.find((b) => b.id === id)?.knownHe;
    expect([known('gatsby'), known('hp1'), known('treasure-island'), known('psalms'), known('tanakh')]).toEqual([true, true, true, true, true]);
    expect([known('he18'), known('kjv-bible')]).toEqual([false, false]);
  });

  const book = (id: string, lang: Book['lang'], kind: Book['kind'], words: number, short = false, knownHe = false): Book => ({
    id,
    lang,
    kind,
    title: { he: id, en: id },
    author: { he: '', en: '' },
    words,
    short,
    knownHe,
  });
  const A = book('a', 'en', 'book', 100_000);
  const S = book('s', 'en', 'series', 1_000_000);
  const H = book('h', 'he', 'text', 80_000);

  it('picks a nice ratio', () => {
    expect(compareWords(2_000_000, [A, S], 'x')).toEqual({ book: S, how: 'times', times: 2 });
    expect(compareWords(300_000, [A], 'x')).toEqual({ book: A, how: 'times', times: 3 });
    expect(compareWords(101_000, [A], 'x')).toEqual({ book: A, how: 'about' });
    expect(compareWords(130_000, [A], 'x')).toEqual({ book: A, how: 'more' });
    expect(compareWords(50_000, [A], 'x')).toEqual({ book: A, how: 'half' });
    expect(compareWords(33_000, [A], 'x')).toEqual({ book: A, how: 'third' });
    expect(compareWords(25_000, [A], 'x')).toEqual({ book: A, how: 'quarter' });
    expect(compareWords(70_000, [A], 'x')).toBeNull();
    expect(compareWords(5_000_000, [A], 'x')).toBeNull();
  });

  it('is stable for a seed', () => {
    const books = [A, { ...A, id: 'b' }, { ...A, id: 'c' }];
    expect(compareWords(200_000, books, 'seed-1')).toEqual(compareWords(200_000, books, 'seed-1'));
  });

  it('prefers the language the words were written in', () => {
    expect(bookFor(160_000, { he: 0.9, en: 0 }, 'x', [A, H])).toEqual({ c: { book: H, how: 'times', times: 2 }, cross: false });
    expect(bookFor(200_000, { he: 0, en: 0.9 }, 'x', [A, H])).toEqual({ c: { book: A, how: 'times', times: 2 }, cross: false });
    expect(bookFor(200_000, { he: 0.9, en: 0 }, 'x', [A])).toEqual({ c: { book: A, how: 'times', times: 2 }, cross: true });
    expect(bookFor(10, { he: 0.9, en: 0 }, 'x', [A])).toBeNull();
  });

  it('uses short texts only when no book fits, in your language first', () => {
    const anthem = book('anthem', 'he', 'anthem', 100, true);
    const speech = book('speech', 'en', 'speech', 100, true);
    const kaddish = book('kaddish', 'arc', 'prayer', 150, true);
    const novella = book('novella', 'he', 'book', 1000);
    expect(bookFor(500, { he: 1, en: 0 }, 'x', [anthem, novella])?.c).toEqual({ book: novella, how: 'half' });
    expect(bookFor(200, { he: 1, en: 0 }, 'x', [anthem, speech, novella])).toEqual({ c: { book: anthem, how: 'times', times: 2 }, cross: false });
    expect(bookFor(300, { he: 1, en: 0 }, 'x', [kaddish, speech])).toEqual({ c: { book: kaddish, how: 'times', times: 2 }, cross: true });
  });

  it('tries books well known in Hebrew first, for Hebrew writers only', () => {
    const gatsby = book('gatsby', 'en', 'book', 47_000, false, true);
    const psalms = book('psalms', 'he', 'text', 20_000, false, true);
    const classic = book('classic', 'he', 'book', 20_000);
    const hebrew = { he: 1, en: 0 };
    expect(bookFor(15_500, hebrew, 'x', [classic, gatsby])).toEqual({ c: { book: gatsby, how: 'third' }, cross: true });
    expect(bookFor(10_000, hebrew, 'x', [classic, psalms, gatsby])).toEqual({ c: { book: psalms, how: 'half' }, cross: false });
    expect(bookFor(20_000, hebrew, 'x', [classic, gatsby])).toEqual({ c: { book: classic, how: 'about' }, cross: false });
    const english = { he: 0, en: 1 };
    const animal = book('animal', 'en', 'book', 30_000);
    expect(bookFor(15_000, english, 'x', [psalms, animal])).toEqual({ c: { book: animal, how: 'half' }, cross: false });
  });

  it('phrases every kind in Hebrew and English', () => {
    const line = (l: 'he' | 'en', kind: Book['kind'], title: string, how: 'times' | 'half' | 'more' = 'times') =>
      (l === 'he' ? he : en).volume.compare(how, kind, title, 3, '3');
    expect(line('he', 'book', '1984')).toBe('זה כמו לכתוב את "1984" 3 פעמים.');
    expect(line('he', 'book', '1984', 'half')).toBe('זה בערך חצי מהספר "1984".');
    expect(line('he', 'book', '1984', 'more')).toBe('זה יותר מכל הספר "1984".');
    expect(line('he', 'series', 'הארי פוטר')).toBe('זה כמו לכתוב את כל ספרי הארי פוטר 3 פעמים.');
    expect(line('he', 'poem', 'אם')).toBe('זה כמו לכתוב את השיר "אם" 3 פעמים.');
    expect(line('he', 'poem', 'אינוויקטוס ("בלתי מנוצח")', 'half')).toBe('זה בערך חצי מהשיר "אינוויקטוס".');
    expect(line('he', 'song', 'שיר הרעות')).toBe('זה כמו לכתוב את שיר הרעות 3 פעמים.');
    expect(line('he', 'anthem', 'התקווה (המנון ישראל)')).toBe('זה כמו לכתוב את ההמנון "התקווה" 3 פעמים.');
    expect(line('he', 'speech', 'יש לי חלום')).toBe('זה כמו לכתוב את הנאום "יש לי חלום" 3 פעמים.');
    expect(line('he', 'speech', 'נאום גטיסברג', 'more')).toBe('זה יותר מנאום גטיסברג.');
    expect(line('he', 'document', 'מגילת העצמאות', 'half')).toBe('זה בערך חצי ממגילת העצמאות.');
    expect(line('he', 'prayer', 'קריאת שמע')).toBe('זה כמו לכתוב את קריאת שמע 3 פעמים.');
    expect(line('en', 'book', '1984', 'more')).toBe('That’s more than all of “1984”.');
    expect(line('en', 'series', 'Harry Potter')).toBe('That’s like writing the whole Harry Potter series 3 times.');
    expect(line('en', 'document', 'Balfour Declaration')).toBe('That’s like writing the Balfour Declaration 3 times.');
    expect(line('en', 'scripture', 'The Ten Commandments')).toBe('That’s like writing the Ten Commandments 3 times.');
    expect(line('en', 'speech', 'Gettysburg Address')).toBe('That’s like writing the Gettysburg Address 3 times.');
    expect(line('en', 'speech', "John F. Kennedy's Inaugural Address")).toBe("That’s like writing John F. Kennedy's Inaugural Address 3 times.");
    expect(line('en', 'speech', 'I Have a Dream')).toBe('That’s like writing the “I Have a Dream” speech 3 times.');
    expect(line('en', 'anthem', 'Hatikvah')).toBe('That’s like writing “Hatikvah” 3 times.');
    expect(he.volume.compareNote('arc')).toBe('לפי מספר המילים בטקסט הארמי.');
    expect(en.volume.bookInfo('David Fogel', '15,021')).toBe('David Fogel · 15,021 words');
  });
});

describe('dates in all-time views', () => {
  it('shows the year when asked', () => {
    const f = makeFmt('en', 'UTC');
    expect(f.day('2021-03-05')).not.toContain('2021');
    expect(f.day('2021-03-05', true)).toContain('2021');
    expect(f.dayRange('2021-03-01', '2021-03-05')).not.toContain('2021');
    expect(f.dayRange('2021-03-01', '2021-03-05', true)).toContain('2021');
    expect(f.dayRange('2021-12-30', '2022-01-02')).toContain('2022');
    expect(makeFmt('he', 'UTC').dayRange('2021-03-01', '2021-03-05', true)).toContain('2021');
  });
});
