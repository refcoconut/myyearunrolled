import fs from 'node:fs';
import path from 'node:path';
import { locate } from '../src/archive/locate';
import { loadRaw } from '../src/archive/load';
import type { ArchiveSource } from '../src/archive/sources';
import { normalize } from '../src/worker/normalize';
import { computeYear, defaultYear } from '../src/stats/compute';

const [dirArg, yearArg, tzArg] = process.argv.slice(2);
const root = path.resolve(dirArg || process.env.ARCHIVE_DIR || '.');
const SKIP = /^(direct_messages|direct-messages|grok_chat_media|moments|assets|\.)/;

function walk(d: string, rel: string, out: string[]) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) {
      if (!SKIP.test(e.name)) walk(path.join(d, e.name), r, out);
    } else out.push(r);
  }
  return out;
}

const files = walk(root, '', []);
const source: ArchiveSource = {
  kind: 'directory',
  label: path.basename(root),
  paths: () => files,
  blob: async (p) => new Blob([fs.readFileSync(path.join(root, p))]),
};

const t0 = performance.now();
const layout = await locate(source);
const raw = await loadRaw(layout, async (p) => fs.readFileSync(path.join(root, p), 'utf8'));
const t1 = performance.now();
const ds = normalize(raw);
const t2 = performance.now();
const tz = tzArg || 'UTC';
const year = yearArg === 'all' ? 'all' : yearArg ? Number(yearArg) : defaultYear(ds, tz);
const stats = computeYear(ds, year, tz);
const t3 = performance.now();

const short = (s?: string | null) => (s ? s.replace(/\s+/g, ' ').slice(0, 60) : s);
console.log(JSON.stringify(
  {
    timing: { parseMs: Math.round(t1 - t0), normalizeMs: Math.round(t2 - t1), computeMs: Math.round(t3 - t2) },
    handle: ds.meta.handle,
    year: stats.year,
    tz,
    range: stats.range,
    totals: stats.totals,
    prev: stats.prev,
    changePct: stats.changePct && Math.round(stats.changePct),
    yearRank: stats.yearRank,
    activeDays: stats.activeDays,
    busiestDay: stats.busiestDay && { key: stats.busiestDay.key, count: stats.busiestDay.count },
    streak: stats.streak,
    silence: stats.silence,
    months: stats.months,
    peakHour: stats.peakHour,
    chronotype: stats.chronotype,
    lateNight: stats.lateNight,
    nightShare: +stats.nightShare.toFixed(3),
    people: stats.people.slice(0, 6).map((p) => `${p.handle}:${p.score}`),
    threads: stats.threads,
    words: { ...stats.words, longest: stats.words.longest.map((p) => short(p.text)) },
    emoji: stats.emoji,
    hashtags: stats.hashtags,
    media: { ...stats.media, collage: stats.media.collage.length },
    reach: { likes: stats.reach.likes, reposts: stats.reach.reposts, median: stats.reach.median, top: stats.reach.top.map((p) => p.likes) },
    likesGiven: stats.likesGiven,
    links: stats.links && { ...stats.links, top: stats.links.top.map((d) => `${d.key}:${d.n}`) },
    hashtagTotals: stats.hashtagTotals,
    sensitive: stats.sensitive,
    devices: stats.devices,
    insights: stats.insights,
    grok: stats.grok,
    notes: stats.notes,
    defense: stats.defense,
    network: stats.network,
    identity: stats.identity,
    persona: stats.persona,
    quiz: { people: stats.quiz.people, posts: stats.quiz.posts?.map((p) => p.likes) },
    avatar: !!ds.meta.avatarPath,
    mediaDir: ds.meta.mediaDir,
  },
  null,
  1,
));
