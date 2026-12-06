import { describe, expect, it } from 'vitest';
import { normalize, normalizePost } from '../src/worker/normalize';
import { computeYear, defaultYear, availableYears } from '../src/stats/compute';
import { burstiness, computePersona } from '../src/stats/persona';
import { makeSampleRaw } from '../src/demo/sample';
import { slidesFor } from '../src/story/registry';
import { ME, rawArchive, tweet } from './helpers';

describe('normalizePost', () => {
  const norm = (t: ReturnType<typeof tweet>) => normalizePost(t, ME, new Set())!;

  it('detects every kind', () => {
    expect(norm(tweet({ at: '2026-03-01T10:00:00Z', text: 'hello' })).kind).toBe('original');
    expect(norm(tweet({ at: '2026-03-01T10:00:00Z', text: 'RT @someone: hi' })).kind).toBe('repost');
    expect(norm(tweet({ at: '2026-03-01T10:00:00Z', text: '@pal yes', replyToUser: '7', replyToHandle: 'pal' })).kind).toBe('reply');
    expect(norm(tweet({ at: '2026-03-01T10:00:00Z', text: 'part 2', replyToUser: ME })).kind).toBe('thread');
    const q = norm(tweet({ at: '2026-03-01T10:00:00Z', text: 'this https://t.co/q', urls: [{ url: 'https://t.co/q', expanded_url: 'https://x.com/pal/status/123' }] }));
    expect(q.kind).toBe('quote');
    expect(q.quoted).toBe('pal');
    expect(q.text).toBe('this');
  });

  it('strips leading reply mentions and decodes entities', () => {
    const p = norm(tweet({ at: '2026-03-01T10:00:00Z', text: '@a @b fish &amp; chips', replyToUser: '7', replyToHandle: 'a' }));
    expect(p.text).toBe('fish & chips');
    expect(p.replyTo).toBe('a');
  });

  it('expands t.co links and keeps them, without tracking params', () => {
    const p = norm(tweet({ at: '2026-03-01T10:00:00Z', text: 'read https://t.co/x', urls: [{ url: 'https://t.co/x', expanded_url: 'https://www.example.com/a/?utm_source=x', display_url: 'example.com/a' }] }));
    expect(p.text).toBe('read example.com/a');
    expect(p.links).toEqual(['https://example.com/a']);
  });
});

describe('computeYear', () => {
  const posts = [
    tweet({ at: '2025-12-31T23:30:00Z', text: 'happy new year' }),
    tweet({ at: '2026-01-02T09:00:00Z', text: 'one' }),
    tweet({ at: '2026-01-03T09:00:00Z', text: 'two', likes: 10 }),
    tweet({ at: '2026-01-04T09:00:00Z', text: 'three' }),
    tweet({ at: '2026-01-04T10:00:00Z', text: '@pal hey', replyToUser: '7', replyToHandle: 'pal' }),
    tweet({ at: '2026-01-20T09:00:00Z', text: 'RT @pal: something' }),
  ];
  const ds = normalize(rawArchive(posts));

  it('assigns posts to years by the chosen time zone', () => {
    expect(computeYear(ds, 2026, 'UTC').totals.all).toBe(5);
    expect(computeYear(ds, 2026, 'Asia/Jerusalem').totals.all).toBe(6);
    expect(availableYears(ds, 'UTC')).toEqual([2025, 2026]);
  });

  it('counts kinds, streaks and silences', () => {
    const s = computeYear(ds, 2026, 'UTC');
    expect(s.totals).toMatchObject({ original: 3, reply: 1, repost: 1, written: 4 });
    expect(s.streak).toMatchObject({ length: 3, startKey: '2026-01-02', endKey: '2026-01-04' });
    expect(s.busiestDay?.key).toBe('2026-01-04');
    expect(s.activeDays).toBe(4);
  });

  it('defaults to the year the archive was generated', () => {
    expect(defaultYear(ds, 'UTC')).toBe(2026);
  });
});

describe('persona', () => {
  const base = { original: 0, reply: 0, thread: 0, quote: 0, repost: 0, likesGiven: 0, nightShare: 0, dailyCounts: Array(30).fill(1) };

  it('needs a minimum number of posts', () => {
    expect(computePersona({ ...base, original: 5 })).toBeNull();
  });

  it('maps each axis to its letter', () => {
    expect(computePersona({ ...base, original: 100 })?.code).toBe('PCDS');
    expect(computePersona({ ...base, original: 20, reply: 80 })?.code).toBe('RCDS');
    expect(computePersona({ ...base, original: 50, repost: 50 })?.code).toBe('PADS');
    expect(computePersona({ ...base, original: 100, likesGiven: 2000 })?.code).toBe('PADS');
    expect(computePersona({ ...base, original: 100, nightShare: 0.4 })?.code).toBe('PCNS');
    expect(computePersona({ ...base, original: 100, dailyCounts: [60, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] })?.code).toBe('PCDB');
  });

  it('measures burstiness as the busiest 10% of active days', () => {
    expect(burstiness([1, 1, 1, 1, 1, 1, 1, 1, 1, 1])).toBeCloseTo(0.1);
    expect(burstiness([0, 0, 9, 1])).toBeCloseTo(0.9);
  });
});

describe('sample archive end-to-end', () => {
  const now = Date.UTC(2026, 11, 4, 10);
  for (const lang of ['en', 'he'] as const) {
    it(`produces a full story (${lang})`, () => {
      const ds = normalize(makeSampleRaw(now, lang));
      const s = computeYear(ds, 2026, 'Europe/London');
      expect(s.totals.all).toBeGreaterThan(500);
      expect(s.persona).not.toBeNull();
      expect(s.words.top.length).toBeGreaterThan(5);
      expect(s.quiz.people).toHaveLength(4);
      expect(s.quiz.people).toContain(s.people[0].handle);
      const ids = slidesFor(s).map((d) => d.id);
      expect(ids[0]).toBe('intro');
      expect(ids.at(-1)).toBe('summary');
      expect(ids).toContain('persona');
    });
  }

  it('is deterministic', () => {
    const a = computeYear(normalize(makeSampleRaw(now)), 2026, 'UTC');
    const b = computeYear(normalize(makeSampleRaw(now)), 2026, 'UTC');
    expect(a.totals).toEqual(b.totals);
    expect(a.words.wordOfYear).toEqual(b.words.wordOfYear);
  });

  it('computes all-time stats', () => {
    const s = computeYear(normalize(makeSampleRaw(now)), 'all', 'UTC');
    expect(s.availableYears.length).toBe(3);
    expect(s.totals.all).toBeGreaterThan(computeYear(normalize(makeSampleRaw(now)), 2026, 'UTC').totals.all);
  });
});
