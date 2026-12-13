// Recomputes the main numbers a second, slower way (one Intl call per post, day by day loops)
// and checks computeYear against it on the sample archive, in several time zones and years.
import { describe, expect, it } from 'vitest';
import { normalize } from '../src/worker/normalize';
import { computeYear } from '../src/stats/compute';
import { makeSampleRaw } from '../src/demo/sample';
import type { Dataset, Post, YearKey } from '../src/stats/types';

const NOW = Date.UTC(2026, 11, 4, 10);
// Whole, half and quarter hour offsets, both hemispheres, and a 30-minute DST shift (Lord Howe).
const ZONES = ['UTC', 'Asia/Jerusalem', 'America/Los_Angeles', 'Asia/Kathmandu', 'Australia/Lord_Howe', 'Pacific/Chatham'];

interface Local {
  y: number;
  m: number;
  d: number;
  h: number;
  wd: number;
  key: string;
}

function local(ts: number, tz: string): Local {
  const s = new Date(ts).toLocaleString('en-US', { timeZone: tz, hourCycle: 'h23', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit' });
  // e.g. "Thu, 12/04/2026, 13"
  const m = /^(\w{3}), (\d{2})\/(\d{2})\/(\d{4}), (\d{2})$/.exec(s);
  if (!m) throw new Error(`unexpected date string ${s}`);
  const [, wd, mo, d, y, h] = m;
  return {
    y: +y,
    m: +mo - 1,
    d: +d,
    h: +h % 24,
    wd: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(wd),
    key: `${y}-${mo}-${d}`,
  };
}

const addDays = (key: string, n: number) => new Date(Date.parse(key + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);

function oracle(ds: Dataset, year: YearKey, tz: string) {
  const loc = ds.posts.map((p) => local(p.ts, tz));
  const idx = ds.posts.map((_, i) => i).filter((i) => year === 'all' || loc[i].y === year);
  const posts = idx.map((i) => ds.posts[i]);
  const L = idx.map((i) => loc[i]);

  const kinds: Record<Post['kind'], number> = { original: 0, reply: 0, thread: 0, quote: 0, repost: 0 };
  for (const p of posts) kinds[p.kind]++;

  const months = Array(12).fill(0);
  const hours = Array(24).fill(0);
  const weekdays = Array(7).fill(0);
  const days = new Map<string, number>();
  for (const l of L) {
    months[l.m]++;
    hours[l.h]++;
    weekdays[l.wd]++;
    days.set(l.key, (days.get(l.key) ?? 0) + 1);
  }

  const gen = local(ds.meta.generatedAt, tz);
  const first = year === 'all' ? (L[0]?.key ?? gen.key) : `${year}-01-01`;
  const last = year === 'all' || gen.y === year ? gen.key : `${year}-12-31`;

  // Walk every day of the range.
  let streak = 0;
  let run = 0;
  let silence = 0;
  let gap = 0;
  let rangeDays = 0;
  for (let k = first; k <= last; k = addDays(k, 1)) {
    rangeDays++;
    if (days.has(k)) {
      run++;
      gap = 0;
    } else {
      run = 0;
      gap++;
    }
    streak = Math.max(streak, run);
    silence = Math.max(silence, gap);
  }

  let busiest: [string, number] | null = null;
  for (const [k, n] of [...days].sort((a, b) => (a[0] < b[0] ? -1 : 1))) if (!busiest || n > busiest[1]) busiest = [k, n];

  const self = new Set(ds.meta.selfHandles);
  const score = new Map<string, number>();
  const add = (h?: string) => {
    if (!h || self.has(h.toLowerCase())) return;
    score.set(h.toLowerCase(), (score.get(h.toLowerCase()) ?? 0) + 1);
  };
  for (const p of posts) {
    if (p.kind === 'reply') add(p.replyTo);
    if (p.kind === 'repost') add(p.rtOf);
    add(p.quoted);
    for (const m of p.mentions) if (m.toLowerCase() !== p.replyTo?.toLowerCase()) add(m);
  }
  const topScore = Math.max(0, ...score.values());

  const written = posts.filter((p) => p.kind !== 'repost');
  return {
    kinds,
    all: posts.length,
    written: written.length,
    months,
    hours,
    weekdays,
    activeDays: days.size,
    rangeDays,
    streak,
    silence,
    busiest,
    topScore,
    likes: written.reduce((s, p) => s + p.likes, 0),
    reposts: written.reduce((s, p) => s + p.reposts, 0),
    photos: written.reduce((s, p) => s + p.media.photo, 0),
    night: L.filter((l) => l.h >= 22 || l.h < 5).length,
  };
}

describe('stats agree with an independent recount', () => {
  for (const lang of ['en', 'he'] as const) {
    const ds = normalize(makeSampleRaw(NOW, lang));
    for (const tz of ZONES) {
      for (const year of [2024, 2025, 2026, 'all'] as YearKey[]) {
        it(`${lang} · ${tz} · ${year}`, () => {
          const s = computeYear(ds, year, tz);
          const o = oracle(ds, year, tz);
          expect(s.totals).toMatchObject({ ...o.kinds, all: o.all, written: o.written });
          expect(s.months).toEqual(o.months);
          expect(s.hours).toEqual(o.hours);
          expect(s.weekdays).toEqual(o.weekdays);
          expect(s.activeDays).toBe(o.activeDays);
          expect(s.range.days).toBe(o.rangeDays);
          expect(s.perDay).toBeCloseTo(o.all / o.rangeDays, 10);
          expect(s.streak?.length ?? 0).toBe(o.streak);
          expect(s.silence?.length ?? 0).toBe(o.silence >= 3 ? o.silence : 0);
          expect(s.busiestDay && [s.busiestDay.key, s.busiestDay.count]).toEqual(o.busiest);
          expect(s.people[0]?.score ?? 0).toBe(o.topScore);
          expect(s.reach.likes).toBe(o.likes);
          expect(s.reach.reposts).toBe(o.reposts);
          expect(s.media.photo).toBe(o.photos);
          expect(s.nightShare).toBeCloseTo(o.all ? o.night / o.all : 0, 10);
          if (s.calendar) expect(s.calendar.counts.reduce((a, b) => a + b, 0)).toBe(o.all);
          expect(s.grid.flat().reduce((a, b) => a + b, 0)).toBe(o.all);
          if (s.peakMonth != null) expect(s.months[s.peakMonth]).toBe(Math.max(...o.months));
          if (s.peakHour != null) expect(s.hours[s.peakHour]).toBe(Math.max(...o.hours));
        });
      }
    }
  }
});
