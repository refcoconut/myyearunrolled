import { describe, expect, it } from 'vitest';
import { makeSampleRaw } from '../src/demo/sample';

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
