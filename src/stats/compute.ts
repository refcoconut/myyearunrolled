import type {
  Chronotype,
  CollageItem,
  Counted,
  Dataset,
  LinkStats,
  Insight,
  Person,
  Post,
  PostLite,
  YearKey,
  YearStats,
} from './types';
import { dayKey, dayNumber, dayOfYear, daysInYear, keyFromDayNumber, zoner, type ZonedParts } from './time';
import { applyMapping, countWords, emojisOf, isPrefixed, prefixMapping, topN, tokenize, wordCount } from './text';
import { computePersona } from './persona';
import { domainOf, siteOf, type SiteCat } from './sites';
import { OCT7_RANGE, inSkip, type SkipRange } from './skip';

export { OCT7_RANGE, inSkip, type SkipRange };

const partsCache = new WeakMap<Dataset, Map<string, ZonedParts[]>>();

export function postParts(ds: Dataset, tz: string): ZonedParts[] {
  let byTz = partsCache.get(ds);
  if (!byTz) partsCache.set(ds, (byTz = new Map()));
  let parts = byTz.get(tz);
  if (!parts) {
    const z = zoner(tz);
    parts = ds.posts.map((p) => z(p.ts));
    byTz.set(tz, parts);
  }
  return parts;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function seededShuffle<T>(arr: T[], seed: string): T[] {
  const out = arr.slice();
  let s = hash(seed) || 1;
  for (let i = out.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const cpLen = (s: string) => [...s].length;

function lite(p: Post, mediaDir?: string): PostLite {
  const chars = [...p.text];
  return {
    id: p.id,
    ts: p.ts,
    text: chars.length > 320 ? chars.slice(0, 317).join('') + '…' : p.text,
    kind: p.kind,
    likes: p.likes,
    reposts: p.reposts,
    photo: p.photos[0] && mediaDir ? mediaDir + p.photos[0] : undefined,
    replyTo: p.replyTo,
  };
}

const argmax = (arr: number[]): number | null => {
  let best = -1;
  let idx: number | null = null;
  arr.forEach((v, i) => {
    if (v > best && v > 0) {
      best = v;
      idx = i;
    }
  });
  return idx;
};

/** The smallest average (likes per post) a "×N the likes" comparison is made from. */
export const MIN_RATIO_BASE = 1;

function robustMean(values: number[], cap: number): number {
  if (!values.length) return 0;
  return values.reduce((s, v) => s + Math.min(v, cap), 0) / values.length;
}

const NON_LANG = /^(und|zxx|art|q\w+)$/;

export interface ComputeOptions {
  light?: boolean;
  skip?: SkipRange | null;
}

export function availableYears(ds: Dataset, tz: string): number[] {
  const parts = postParts(ds, tz);
  return [...new Set(parts.map((p) => p.y))].sort((a, b) => a - b);
}

export function defaultYear(ds: Dataset, tz: string): number {
  const years = availableYears(ds, tz);
  const gen = zoner(tz)(ds.meta.generatedAt);
  // Downloaded in January or February: the year that just ended is the one to unroll, not a few weeks of the new one.
  if (gen.m <= 1 && years.includes(gen.y - 1)) return gen.y - 1;
  if (years.includes(gen.y)) return gen.y;
  return years[years.length - 1] ?? gen.y;
}

export function computeYear(ds: Dataset, year: YearKey, tz: string, opts: ComputeOptions = {}): YearStats {
  const z = zoner(tz);
  const allParts = postParts(ds, tz);
  const years = availableYears(ds, tz);
  const gen = z(ds.meta.generatedAt);
  const selfHandles = new Set(ds.meta.selfHandles);
  const mediaDir = ds.meta.mediaDir;

  let startKey: string;
  let endKey: string;
  let days: number;
  let partial = false;
  const idx: number[] = [];
  if (year === 'all') {
    allParts.forEach((_, i) => idx.push(i));
    const first = allParts[0];
    startKey = first ? first.key : gen.key;
    endKey = gen.key;
    days = Math.max(1, dayNumber(endKey) - dayNumber(startKey) + 1);
  } else {
    allParts.forEach((p, i) => p.y === year && idx.push(i));
    startKey = dayKey(year, 0, 1);
    if (gen.y === year) {
      partial = true;
      endKey = gen.key;
      days = dayOfYear(gen.y, gen.m, gen.d) + 1;
    } else {
      endKey = dayKey(year, 11, 31);
      days = daysInYear(year);
    }
  }
  const posts = idx.map((i) => ds.posts[i]);
  const parts = idx.map((i) => allParts[i]);
  // In the year the account was opened, the days before it are not "days you could have posted":
  // start the range there (or at the first post, should the data disagree).
  if (year !== 'all' && ds.meta.createdAt != null) {
    const created = z(ds.meta.createdAt);
    if (created.y === year) {
      const firstKey = parts[0]?.key;
      startKey = firstKey && firstKey < created.key ? firstKey : created.key;
      days = Math.max(1, dayNumber(endKey) - dayNumber(startKey) + 1);
    }
  }
  // While this year is still running, compare it with the same stretch of the year before (1 Jan to the same date).
  const samePeriod = (p: ZonedParts) => !partial || p.m < gen.m || (p.m === gen.m && p.d <= gen.d);
  const inPrev = (ts: number | null) => {
    if (ts == null || typeof year !== 'number') return false;
    const p = z(ts);
    return p.y === year - 1 && samePeriod(p);
  };
  const inRange = (ts: number | null) => {
    if (ts == null) return false;
    if (year === 'all') return true;
    return z(ts).y === year;
  };

  const skip = opts.skip ?? null;
  const hiddenPost = new Set<Post>();
  let sensitivePosts = 0;
  parts.forEach((pt, i) => {
    if (inSkip(pt.key, OCT7_RANGE)) sensitivePosts++;
    if (inSkip(pt.key, skip)) hiddenPost.add(posts[i]);
  });
  const showable = (p: Post) => !hiddenPost.has(p);

  const totals = { all: posts.length, original: 0, reply: 0, thread: 0, quote: 0, repost: 0, written: 0 };
  for (const p of posts) totals[p.kind]++;
  totals.written = totals.all - totals.repost;
  const written = posts.filter((p) => p.kind !== 'repost');
  const writtenParts = parts.filter((_, i) => posts[i].kind !== 'repost');

  const perYearMap = new Map<number, number>();
  for (const p of allParts) perYearMap.set(p.y, (perYearMap.get(p.y) ?? 0) + 1);
  const perYear = years.map((y) => ({ year: y, n: perYearMap.get(y) ?? 0 }));

  const dayCounts = new Map<string, number>();
  const months = new Array(12).fill(0);
  const hours = new Array(24).fill(0);
  const weekdays = new Array(7).fill(0);
  const grid = Array.from({ length: 7 }, () => new Array(24).fill(0));
  let lateNight = 0;
  let night = 0;
  parts.forEach((pt) => {
    dayCounts.set(pt.key, (dayCounts.get(pt.key) ?? 0) + 1);
    months[pt.m]++;
    hours[pt.h]++;
    weekdays[pt.wd]++;
    grid[pt.wd][pt.h]++;
    if (pt.h >= 2 && pt.h < 5) lateNight++;
    if (pt.h >= 22 || pt.h < 5) night++;
  });

  let calendar: YearStats['calendar'] = null;
  if (year !== 'all') {
    const counts = new Array(daysInYear(year)).fill(0);
    parts.forEach((pt) => counts[dayOfYear(pt.y, pt.m, pt.d)]++);
    calendar = { year, counts, max: Math.max(0, ...counts) };
  }

  let busiestDay: YearStats['busiestDay'] = null;
  const [busyKey] = [...dayCounts.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0] ?? [];
  if (busyKey && !inSkip(busyKey, skip)) {
    const key = busyKey;
    const count = dayCounts.get(key)!;
    const onDay = posts.filter((_, i) => parts[i].key === key);
    const best = onDay
      .filter((p) => p.kind !== 'repost' && p.text.length > 0)
      .sort((a, b) => b.likes - a.likes || a.ts - b.ts)
      .slice(0, 40);
    busiestDay = { key, count, posts: (best.length ? best : onDay.slice(0, 40)).map((p) => lite(p, mediaDir)) };
  }

  const dayNums = [...dayCounts.keys()].map(dayNumber).sort((a, b) => a - b);
  let streak: YearStats['streak'] = null;
  if (dayNums.length) {
    let bestLen = 1;
    let bestStart = dayNums[0];
    let runStart = dayNums[0];
    for (let i = 1; i <= dayNums.length; i++) {
      if (i < dayNums.length && dayNums[i] === dayNums[i - 1] + 1) continue;
      const len = dayNums[i - 1] - runStart + 1;
      if (len > bestLen) {
        bestLen = len;
        bestStart = runStart;
      }
      if (i < dayNums.length) runStart = dayNums[i];
    }
    streak = { length: bestLen, startKey: keyFromDayNumber(bestStart), endKey: keyFromDayNumber(bestStart + bestLen - 1) };
  }

  let silence: YearStats['silence'] = null;
  {
    const bounds = [dayNumber(startKey) - 1, ...dayNums, dayNumber(endKey) + 1];
    let best = 0;
    let from = 0;
    for (let i = 1; i < bounds.length; i++) {
      const gap = bounds[i] - bounds[i - 1] - 1;
      if (gap > best) {
        best = gap;
        from = bounds[i - 1] + 1;
      }
    }
    if (best >= 3 && dayNums.length) silence = { length: best, startKey: keyFromDayNumber(from), endKey: keyFromDayNumber(from + best - 1) };
  }

  const peakHour = argmax(hours);
  const peakWeekday = argmax(weekdays);
  const peakMonth = argmax(months);

  let chronotype: Chronotype | null = null;
  if (posts.length) {
    const bands: [Chronotype, number[]][] = [
      ['earlyBird', [5, 6, 7, 8]],
      ['officeHours', [9, 10, 11, 12, 13, 14, 15, 16]],
      ['primeTime', [17, 18, 19, 20, 21]],
      ['nightOwl', [22, 23, 0, 1]],
      ['vampire', [2, 3, 4]],
    ];
    let best = -1;
    for (const [name, hs] of bands) {
      const intensity = hs.reduce((s, h) => s + hours[h], 0) / hs.length;
      if (intensity > best) {
        best = intensity;
        chronotype = name;
      }
    }
  }

  const people = new Map<string, Person>();
  const bump = (handle: string | undefined, field: 'replies' | 'mentions' | 'reposts' | 'quotes') => {
    if (!handle) return;
    const k = handle.toLowerCase();
    if (selfHandles.has(k)) return;
    let p = people.get(k);
    if (!p) people.set(k, (p = { handle, score: 0, replies: 0, mentions: 0, reposts: 0, quotes: 0 }));
    p[field]++;
    p.score++;
  };
  let threads = 0;
  const threadIds = new Set(posts.filter((p) => p.kind === 'thread').map((p) => p.id));
  for (const p of posts) {
    if (p.kind === 'reply') bump(p.replyTo, 'replies');
    if (p.kind === 'repost') bump(p.rtOf, 'reposts');
    if (p.quoted) bump(p.quoted, 'quotes');
    for (const m of p.mentions) if (m.toLowerCase() !== p.replyTo?.toLowerCase()) bump(m, 'mentions');
    if (p.kind === 'thread' && (!p.parent || !threadIds.has(p.parent))) threads++;
  }
  const topPeople = [...people.values()].sort((a, b) => b.score - a.score || (a.handle < b.handle ? -1 : 1)).slice(0, 10);

  const extraStop = new Set([...selfHandles, 'rt', 'amp']);
  const monthTokens: string[][] = Array.from({ length: 12 }, () => []);
  let totalWords = 0;
  let heWords = 0;
  let enWords = 0;
  let chars = 0;
  let withText = 0;
  const langs = new Set<string>();
  const emojiMap = new Map<string, number>();
  const tagMap = new Map<string, { display: string; n: number }>();
  written.forEach((p, i) => {
    const wc = wordCount(p.text);
    totalWords += wc;
    const len = cpLen(p.text);
    chars += len;
    if (len) withText++;
    const lang = p.lang === 'iw' ? 'he' : p.lang;
    if (lang === 'he') heWords += wc;
    else if (lang === 'en') enWords += wc;
    if (!NON_LANG.test(lang)) langs.add(lang);
    if (!showable(p)) return;
    const toks = tokenize(p.text, extraStop);
    for (const w of toks) monthTokens[writtenParts[i].m].push(w);
    for (const e of emojisOf(p.text)) emojiMap.set(e, (emojiMap.get(e) ?? 0) + 1);
    for (const h of p.hashtags) {
      const k = h.toLowerCase();
      const cur = tagMap.get(k);
      if (cur) cur.n++;
      else tagMap.set(k, { display: h, n: 1 });
    }
  });
  const yearRawMap = new Map<string, number>();
  for (const toks of monthTokens) for (const w of toks) yearRawMap.set(w, (yearRawMap.get(w) ?? 0) + 1);

  let prevRawMap: Map<string, number> | null = null;
  if (typeof year === 'number' && !opts.light && years.includes(year - 1)) {
    prevRawMap = new Map();
    allParts.forEach((p, i) => {
      if (p.y !== year - 1 || ds.posts[i].kind === 'repost' || inSkip(p.key, skip)) return;
      for (const w of tokenize(ds.posts[i].text, extraStop)) prevRawMap!.set(w, (prevRawMap!.get(w) ?? 0) + 1);
    });
  }
  const combined = new Map(yearRawMap);
  if (prevRawMap) for (const [w, n] of prevRawMap) combined.set(w, (combined.get(w) ?? 0) + n);
  const mapping = prefixMapping(combined);
  const wordMap = applyMapping(yearRawMap, mapping);
  const topWords = topN(wordMap, 12, 2);
  const totalTokens = [...wordMap.values()].reduce((s, n) => s + n, 0);

  let prev: YearStats['prev'] = null;
  let prevWordMap: Map<string, number> | null = null;
  if (typeof year === 'number' && !opts.light && years.includes(year - 1)) {
    const ps = computeYear(ds, year - 1, tz, { light: true, skip });
    prev = {
      year: year - 1,
      all: ps.totals.all,
      allSame: ps.totals.all, // set to the same dates below while this year is running
      written: ps.totals.written,
      reply: ps.totals.reply,
      repost: ps.totals.repost,
      peakHour: ps.peakHour,
      topPerson: ps.people[0]?.handle ?? null,
      wordOfYear: ps.words.wordOfYear,
      likesGiven: ps.likesGiven?.count ?? 0,
      persona: ps.persona?.code ?? null,
    };
    if (prev.all === 0) prev = null;
    if (prevRawMap) prevWordMap = applyMapping(prevRawMap, mapping);
  }

  let rising: YearStats['words']['rising'] = [];
  let monthly: (string | null)[] = new Array(12).fill(null);
  if (!opts.light) {
    if (prevWordMap) {
      const prevTotal = [...prevWordMap.values()].reduce((s, n) => s + n, 0) || 1;
      rising = [...wordMap.entries()]
        .filter(([, n]) => n >= 4)
        .map(([w, n]) => {
          const pn = prevWordMap!.get(w) ?? 0;
          const ratio = n / Math.max(1, totalTokens) / ((pn + 0.5) / prevTotal);
          return { key: w, n, prev: pn, score: n * Math.log(ratio), ratio };
        })
        .filter((x) => x.ratio >= 3)
        .sort((a, b) => b.score - a.score)
        .slice(0, 6)
        .map(({ key, n, prev: pv }) => ({ key, n, prev: pv }));
    }

    const candidates: { m: number; w: string; score: number }[] = [];
    monthTokens.forEach((toks, m) => {
      if (toks.length < 20) return;
      const mm = new Map<string, number>();
      for (const w of toks) mm.set(w, (mm.get(w) ?? 0) + 1);
      const folded = applyMapping(mm, mapping);
      const total = toks.length;
      for (const [w, n] of folded) {
        if (n < 3) continue;
        const ny = Math.max(n, wordMap.get(w) ?? n);
        const lift = n / total / (ny / Math.max(1, totalTokens));
        candidates.push({ m, w, score: n * Math.log(1 + lift) });
      }
    });
    candidates.sort((a, b) => b.score - a.score);
    const used = new Set<string>();
    for (const c of candidates) {
      if (monthly[c.m] || used.has(c.w)) continue;
      monthly[c.m] = c.w;
      used.add(c.w);
    }
  }

  let videoMs = 0;
  const media: YearStats['media'] = { photo: 0, video: 0, gif: 0, videoMinutes: 0, spaces: { hosted: 0, joined: 0 }, broadcasts: 0, postsWithMedia: 0, collage: [] };
  for (const p of written) {
    media.photo += p.media.photo;
    media.video += p.media.video;
    media.gif += p.media.gif;
    videoMs += p.media.videoMs ?? 0;
    if (p.media.photo + p.media.video + p.media.gif > 0) media.postsWithMedia++;
  }
  media.videoMinutes = Math.round(videoMs / 60000);
  for (const sp of ds.spaces ?? []) if (inRange(sp.ts)) media.spaces[sp.hosted ? 'hosted' : 'joined']++;
  media.broadcasts = (ds.broadcasts ?? []).filter(inRange).length;
  if (!opts.light && mediaDir) {
    const withPhotos = written.filter((p) => p.photos.length && showable(p));
    const picked = withPhotos
      .slice()
      .sort((a, b) => b.likes - a.likes || a.ts - b.ts)
      .slice(0, 16)
      .sort((a, b) => a.ts - b.ts);
    media.collage = picked.map((p): CollageItem => ({ post: lite(p, mediaDir), photos: p.photos.map((f) => mediaDir + f) }));
  }

  const reach = { likes: 0, reposts: 0, top: [] as PostLite[], topRepost: null as PostLite | null, median: 0 };
  for (const p of written) {
    reach.likes += p.likes;
    reach.reposts += p.reposts;
  }
  const shownWritten = written.filter(showable);
  const byLikes = shownWritten.slice().sort((a, b) => b.likes - a.likes || a.ts - b.ts);
  reach.top = byLikes.slice(0, 5).filter((p) => p.likes > 0).map((p) => lite(p, mediaDir));
  const byReposts = shownWritten.slice().sort((a, b) => b.reposts - a.reposts || a.ts - b.ts);
  reach.topRepost = byReposts[0] && byReposts[0].reposts > 0 ? lite(byReposts[0], mediaDir) : null;
  const broadcast = written.filter((p) => p.kind === 'original' || p.kind === 'quote');
  const sortedLikes = broadcast.map((p) => p.likes).sort((a, b) => a - b);
  reach.median = sortedLikes.length ? sortedLikes[Math.floor(sortedLikes.length / 2)] : 0;

  let likesGiven: YearStats['likesGiven'] = null;
  if (ds.meta.has.likes) {
    const liked = year === 'all' ? ds.likes : ds.likes.filter((l) => inRange(l.ts));
    let prevCount: number | null = null;
    if (typeof year === 'number' && years.includes(year - 1)) prevCount = ds.likes.filter((l) => inPrev(l.ts)).length;
    likesGiven = {
      count: liked.length,
      prev: prevCount,
      perPost: totals.written ? liked.length / totals.written : null,
      topWords: opts.light
        ? []
        : topN(countWords(liked.filter((l) => !skip || l.ts == null || !inSkip(z(l.ts).key, skip)).map((l) => l.text), extraStop), 8, 3),
    };
  }

  let links: LinkStats | null = null;
  {
    const siteMap = new Map<string, { site: ReturnType<typeof siteOf>; n: number }>();
    const urlMap = new Map<string, number>();
    const catMap = new Map<SiteCat, number>();
    let linkPosts = 0;
    let total = 0;
    for (const p of shownWritten) {
      if (!p.links?.length) continue;
      let counted = false;
      for (const url of p.links) {
        const d = domainOf(url);
        if (!d) continue;
        total++;
        counted = true;
        const site = siteOf(d);
        const cur = siteMap.get(site.key);
        if (cur) cur.n++;
        else siteMap.set(site.key, { site, n: 1 });
        urlMap.set(url, (urlMap.get(url) ?? 0) + 1);
        catMap.set(site.cat, (catMap.get(site.cat) ?? 0) + 1);
      }
      if (counted) linkPosts++;
    }
    if (total) {
      const [topUrl, topUrlN] = [...urlMap.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0];
      links = {
        posts: linkPosts,
        total,
        sites: siteMap.size,
        top: [...siteMap.values()]
          .sort((a, b) => b.n - a.n || (a.site.key < b.site.key ? -1 : 1))
          .slice(0, 6)
          .map(({ site, n }) => ({ ...site, n })),
        cats: topN(catMap, 8, 1),
        topUrl: topUrlN >= 2 ? { url: topUrl, n: topUrlN } : null,
      };
    }
  }
  const deviceMap = new Map<string, number>();
  for (const p of posts) deviceMap.set(p.device, (deviceMap.get(p.device) ?? 0) + 1);

  const insights: Insight[] = [];
  if (!opts.light && broadcast.length >= 30 && broadcast.some((p) => p.likes > 0)) {
    const sorted = broadcast.map((p) => p.likes).sort((a, b) => a - b);
    const cap = sorted[Math.floor(sorted.length * 0.95)] || 1;
    const overall = robustMean(sorted, cap) || 0.0001;
    const partOf = new Map<Post, ZonedParts>();
    written.forEach((p, i) => partOf.set(p, writtenParts[i]));
    const bParts = broadcast.map((p) => partOf.get(p) ?? z(p.ts));

    const win: number[][] = Array.from({ length: 8 }, () => []);
    broadcast.forEach((p, i) => win[Math.floor(bParts[i].h / 3)].push(p.likes));
    let bestW = -1;
    let bestR = 0;
    win.forEach((v, w) => {
      if (v.length < 8) return;
      const r = robustMean(v, cap) / overall;
      if (r > bestR) {
        bestR = r;
        bestW = w;
      }
    });
    if (bestW >= 0 && bestR >= 1.25) insights.push({ type: 'bestWindow', startHour: bestW * 3, ratio: bestR });

    const withM = broadcast.filter((p) => p.media.photo + p.media.video + p.media.gif > 0).map((p) => p.likes);
    const without = broadcast.filter((p) => p.media.photo + p.media.video + p.media.gif === 0).map((p) => p.likes);
    if (withM.length >= 8 && without.length >= 8) {
      // A ratio of two averages means something only when neither is close to zero: posts without
      // media that average 0 likes would otherwise turn 3 likes into "×30,000".
      const a = robustMean(withM, cap);
      const b = robustMean(without, cap);
      if (Math.min(a, b) >= MIN_RATIO_BASE) {
        const r = a / b;
        if (r >= 1.25 || r <= 0.8) insights.push({ type: 'mediaBoost', ratio: r });
      }
    }

    const buckets: Record<'short' | 'medium' | 'long', number[]> = { short: [], medium: [], long: [] };
    for (const p of broadcast) {
      const l = cpLen(p.text);
      buckets[l < 80 ? 'short' : l <= 180 ? 'medium' : 'long'].push(p.likes);
    }
    let bestB: 'short' | 'medium' | 'long' | null = null;
    let bestBR = 0;
    for (const k of ['short', 'medium', 'long'] as const) {
      if (buckets[k].length < 8) continue;
      const r = robustMean(buckets[k], cap) / overall;
      if (r > bestBR) {
        bestBR = r;
        bestB = k;
      }
    }
    if (bestB && bestBR >= 1.2) insights.push({ type: 'lengthSweetSpot', bucket: bestB, ratio: bestBR });

    const wd: number[][] = Array.from({ length: 7 }, () => []);
    broadcast.forEach((p, i) => wd[bParts[i].wd].push(p.likes));
    let bestD = -1;
    let bestDR = 0;
    wd.forEach((v, d) => {
      if (v.length < 6) return;
      const r = robustMean(v, cap) / overall;
      if (r > bestDR) {
        bestDR = r;
        bestD = d;
      }
    });
    if (bestD >= 0 && bestDR >= 1.25) insights.push({ type: 'bestWeekday', weekday: bestD, ratio: bestDR });
  }

  let grok: YearStats['grok'] = null;
  if (ds.meta.has.grok) {
    const gm = new Array(12).fill(0);
    let count = 0;
    for (const ts of ds.grok) {
      if (!inRange(ts)) continue;
      count++;
      gm[z(ts).m]++;
    }
    const prevG = typeof year === 'number' ? ds.grok.filter(inPrev).length : null;
    grok = count ? { count, prev: prevG, months: gm, peakMonth: argmax(gm) } : null;
  }

  let searches: YearStats['searches'] = null;
  if (ds.savedSearches.length) {
    searches = {
      inYear: ds.savedSearches.filter((x) => x.ts != null && inRange(x.ts)),
      earlier: typeof year === 'number' ? ds.savedSearches.filter((x) => x.ts != null && z(x.ts).y < year) : [],
      all: ds.savedSearches,
    };
  }

  let notes: YearStats['notes'] = null;
  if (ds.meta.has.notes) {
    const w = ds.notes.filter(inRange).length;
    const rated = ds.noteRatings.filter((r) => inRange(r.ts));
    const helpfulPct = rated.length ? (rated.reduce((s, r) => s + r.helpful, 0) / rated.length) * 100 : null;
    notes = w || rated.length ? { written: w, rated: rated.length, helpfulPct } : null;
  }

  const defense = ds.meta.has.blocks ? { blocks: ds.network.blocks, mutes: ds.network.mutes } : null;
  const network = ds.meta.has.network
    ? { followers: ds.network.followers, following: ds.network.following, mutuals: ds.network.mutuals }
    : null;

  const endTs = year === 'all' || gen.y === year ? ds.meta.generatedAt : Date.UTC(year, 11, 31, 12);
  const identity = {
    handleChanges: ds.handleChanges.filter((c) => inRange(c.ts)),
    accountYears: ds.meta.createdAt ? Math.floor((endTs - ds.meta.createdAt) / (365.2425 * 864e5)) : null,
    createdAt: ds.meta.createdAt,
  };

  const shownPosts = posts.filter(showable);
  const firstW = shownWritten[0] ?? shownPosts[0];
  const lastW = shownWritten[shownWritten.length - 1] ?? shownPosts[shownPosts.length - 1];

  const dailyCounts = [...dayCounts.values()];
  const persona = computePersona({
    original: totals.original,
    reply: totals.reply,
    thread: totals.thread,
    quote: totals.quote,
    repost: totals.repost,
    likesGiven: likesGiven?.count ?? null,
    nightShare: posts.length ? night / posts.length : 0,
    dailyCounts,
  });

  const seed = `${ds.meta.handle}:${year}`;
  let quizPeople: string[] | null = null;
  if (topPeople.length >= 3 && topPeople[0].score > (topPeople[1]?.score ?? 0)) {
    const others = seededShuffle(topPeople.slice(1, 7), seed).slice(0, 3);
    quizPeople = seededShuffle([topPeople[0], ...others], seed + 'p').map((p) => p.handle);
  }
  let quizPosts: PostLite[] | null = null;
  {
    const pool = shownWritten.filter((p) => p.kind !== 'reply' && cpLen(p.text) >= 12 && cpLen(p.text) <= 260);
    const top = pool.slice().sort((a, b) => b.likes - a.likes)[0];
    if (top && top.likes >= 3) {
      const rest = pool.filter((p) => p !== top && p.likes <= top.likes * 0.5);
      if (rest.length >= 2) {
        const sortedRest = rest.slice().sort((a, b) => b.likes - a.likes);
        const tricky = sortedRest[Math.min(sortedRest.length - 1, Math.floor(sortedRest.length * 0.05))];
        const random = seededShuffle(sortedRest.filter((p) => p !== tricky), seed)[0];
        quizPosts = seededShuffle([top, tricky, random].filter(Boolean), seed + 'q').map((p) => lite(p, mediaDir));
      }
    }
  }

  // Ties share a rank: two years with the same count are both "#1".
  const yearRank = typeof year === 'number' && perYear.length >= 2 ? { rank: perYear.filter((r) => r.n > totals.all).length + 1, of: perYear.length } : null;

  let prevSame: number | null = null;
  if (prev) {
    prevSame = 0;
    allParts.forEach((p) => p.y === prev!.year && samePeriod(p) && prevSame!++);
    prev.allSame = prevSame;
  }

  return {
    year,
    tz,
    availableYears: years,
    meta: ds.meta,
    range: { startKey, endKey, days, partial, endTs },
    totals,
    prev,
    changePct: prevSame != null && prevSame >= 5 ? ((totals.all - prevSame) / prevSame) * 100 : null,
    yearRank,
    perYear,
    activeDays: dayCounts.size,
    perDay: totals.all / days,
    calendar,
    busiestDay,
    streak,
    silence,
    months,
    peakMonth,
    hours,
    weekdays,
    grid,
    peakHour,
    peakWeekday,
    chronotype,
    lateNight,
    nightShare: posts.length ? night / posts.length : 0,
    people: topPeople,
    threads,
    words: {
      top: topWords,
      wordOfYear: topWords[0]?.key ?? null,
      rising,
      monthly,
      total: totalWords,
      avgChars: withText ? chars / withText : 0,
      longest: shownWritten
        .map((p) => ({ p, len: cpLen(p.text) }))
        .sort((a, b) => b.len - a.len || a.p.ts - b.p.ts)
        .slice(0, 5)
        .filter((x) => x.len > 0)
        .map((x) => lite(x.p, mediaDir)),
      languages: langs.size,
      share: { he: totalWords ? heWords / totalWords : 0, en: totalWords ? enWords / totalWords : 0 },
    },
    emoji: topN(emojiMap, 8, 1),
    hashtags: [...tagMap.values()]
      .sort((a, b) => b.n - a.n || (a.display < b.display ? -1 : 1))
      .slice(0, 8)
      .map((t): Counted => ({ key: t.display, n: t.n })),
    hashtagTotals: { uses: [...tagMap.values()].reduce((a, t) => a + t.n, 0), distinct: tagMap.size },
    media,
    reach,
    likesGiven,
    links,
    devices: topN(deviceMap, 5, 1).filter((d) => d.n / Math.max(1, posts.length) >= 0.005),
    insights,
    grok,
    searches,
    notes,
    defense,
    network,
    identity,
    firstPost: firstW ? lite(firstW, mediaDir) : null,
    lastPost: lastW && lastW !== firstW ? lite(lastW, mediaDir) : null,
    persona,
    sensitive: { posts: sensitivePosts, skipped: !!skip && sensitivePosts > 0 },
    quiz: { people: quizPeople, posts: quizPosts },
  };
}

export function postsOnDay(ds: Dataset, tz: string, key: string, skip?: SkipRange | null): PostLite[] {
  if (inSkip(key, skip)) return [];
  const parts = postParts(ds, tz);
  const out: PostLite[] = [];
  parts.forEach((p, i) => p.key === key && out.push(lite(ds.posts[i], ds.meta.mediaDir)));
  return out;
}

export function postsWithWord(ds: Dataset, tz: string, year: YearKey, word: string, limit = 60, skip?: SkipRange | null): PostLite[] {
  const parts = postParts(ds, tz);
  const w = word.toLowerCase();
  const out: PostLite[] = [];
  for (let i = ds.posts.length - 1; i >= 0 && out.length < limit; i--) {
    const p = ds.posts[i];
    if (p.kind === 'repost') continue;
    if (year !== 'all' && parts[i].y !== year) continue;
    if (inSkip(parts[i].key, skip)) continue;
    const toks = tokenize(p.text);
    if (toks.some((t) => t === w || isPrefixed(t, w))) out.push(lite(p, ds.meta.mediaDir));
  }
  return out;
}
