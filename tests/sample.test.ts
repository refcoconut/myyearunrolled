import { describe, expect, it } from 'vitest';
import { PEOPLE, SAMPLE_SELF, makeSampleRaw } from '../src/demo/sample';
import { normalize, normalizePost } from '../src/worker/normalize';
import { computeYear } from '../src/stats/compute';

const NOW = Date.UTC(2026, 11, 6, 12);
const HEBREW = /[֐-׿]/;
// Words of three or more Latin letters, ignoring handles, hashtags-free URLs and the like.
const latinWords = (text: string) =>
  text
    .replace(/https?:\/\/\S+/g, '')
    .replace(/@\w+/g, '')
    .replace(/\bRT\b/g, '')
    .match(/[A-Za-z]{3,}/g) ?? [];

describe('sample archive', () => {
  const en = makeSampleRaw(NOW, 'en');
  const he = makeSampleRaw(NOW, 'he');

  it('has the same posts, times and counts in both languages', () => {
    const shape = (r: typeof en) =>
      r.tweets.map((t: any) => [t.tweet.id_str, t.tweet.created_at, t.tweet.favorite_count, t.tweet.retweet_count, t.tweet.in_reply_to_screen_name ?? ''].join('|'));
    expect(shape(he)).toEqual(shape(en));
    expect(he.likes!.length).toBe(en.likes!.length);
    expect(he.likes!.map((l: any) => l.like.tweetId)).toEqual(en.likes!.map((l: any) => l.like.tweetId));
  });

  it('is generated the same way twice', () => {
    expect(makeSampleRaw(NOW, 'en').tweets).toEqual(en.tweets);
  });

  it('has no Hebrew in English', () => {
    const texts = [...en.tweets.map((t: any) => t.tweet.full_text), ...en.likes!.map((l: any) => l.like.fullText), en.manifest.displayName];
    expect(texts.filter((t) => HEBREW.test(t))).toEqual([]);
  });

  it('has no English words in Hebrew posts and likes', () => {
    const texts = [...he.tweets.map((t: any) => t.tweet.full_text), ...he.likes!.map((l: any) => l.like.fullText), he.manifest.displayName];
    expect(texts.flatMap(latinWords)).toEqual([]);
  });
});

describe('sample handles', () => {
  it('are all longer than X allows, so none can be a real account', () => {
    for (const h of [SAMPLE_SELF, ...PEOPLE]) {
      expect(h).toMatch(/^[A-Za-z0-9_]+$/);
      expect(h.length).toBeGreaterThan(15);
    }
  });

  it('are still read as people: replies, reposts, quotes and mentions', () => {
    const ds = normalize(makeSampleRaw(NOW, 'en'));
    const s = computeYear(ds, 2026, 'UTC');
    expect(s.totals.repost).toBeGreaterThan(0);
    expect(s.totals.quote).toBeGreaterThan(0);
    expect(s.totals.thread).toBeGreaterThan(0);
    expect(PEOPLE).toContain(s.people[0].handle);
    expect(s.people.every((p) => PEOPLE.includes(p.handle))).toBe(true);
    const top = s.people[0];
    expect(top.replies + top.reposts + top.quotes).toBe(top.score - top.mentions);
    expect(top.replies).toBeGreaterThan(0);
    expect(top.reposts).toBeGreaterThan(0);
  });

  it('are cut whole from the start of a reply', () => {
    const raw = { id_str: '5', created_at: 'Sun Mar 01 10:00:00 +0000 2026', full_text: '@kai_codes_all_day @mira_ships_things nice one', in_reply_to_status_id_str: '4', in_reply_to_user_id_str: '7', in_reply_to_screen_name: 'kai_codes_all_day' };
    expect(normalizePost({ tweet: raw }, '1', new Set())?.text).toBe('nice one');
  });
});
