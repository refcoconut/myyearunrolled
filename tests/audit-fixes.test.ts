import { afterEach, describe, expect, it, vi } from 'vitest';
import { locate } from '../src/archive/locate';
import { loadRaw } from '../src/archive/load';
import { decodeEntities, normalize } from '../src/worker/normalize';
import { computeYear } from '../src/stats/compute';
import { incompleteNote } from '../src/i18n/incomplete';
import { COPY } from '../src/i18n';
import type { DatasetMeta } from '../src/stats/types';
import { memorySource, rawArchive, tweet, ytd } from './helpers';

const manifest = (dataTypes: Record<string, unknown>, archiveInfo: Record<string, unknown> = {}) =>
  `window.__THAR_CONFIG = ${JSON.stringify({
    userInfo: { accountId: '42', userName: 'me', displayName: 'Me' },
    archiveInfo: { generationDate: '2026-12-04T10:00:00.000Z', ...archiveInfo },
    dataTypes,
  })}`;

const withPhoto = (t: ReturnType<typeof tweet>) => {
  (t.tweet as any).extended_entities = { media: [{ type: 'photo', media_url_https: 'https://pbs.twimg.com/media/a.jpg', url: 'https://t.co/x' }] };
  return t;
};

/** A record that throws as soon as anything in it is read. */
const broken = (wrap: string) => ({
  [wrap]: new Proxy(
    {},
    {
      get() {
        throw new Error('unreadable');
      },
    },
  ),
});

describe('entity decoding', () => {
  it('decodes real characters and leaves impossible ones as written', () => {
    expect(decodeEntities('a &amp; b &#x1F600; &#65;')).toBe('a & b 😀 A');
    expect(decodeEntities('x &#99999999; y')).toBe('x &#99999999; y');
    expect(decodeEntities('&#x110000;')).toBe('&#x110000;');
  });
});

describe('one bad record does not cost the archive', () => {
  it('skips the record, keeps the rest, and says how many', () => {
    const bad: string[] = [];
    const ds = normalize(
      rawArchive([tweet({ at: '2026-03-01T10:00:00Z' }), broken('tweet'), tweet({ at: '2026-03-02T10:00:00Z' })], {
        likes: [{ like: { tweetId: '1', fullText: 'ok' } }, broken('like')],
      }),
      undefined,
      (kind) => bad.push(kind),
    );
    expect(ds.posts).toHaveLength(2);
    expect(ds.likes).toHaveLength(1);
    expect(bad.sort()).toEqual(['like', 'post']);
  });
});

describe('incomplete archives', () => {
  it('lists the kinds of data whose files are not there', async () => {
    const src = memorySource({
      'data/manifest.js': manifest({
        tweets: { files: [{ fileName: 'data/tweets.js', count: '1' }, { fileName: 'data/tweets-part1.js', count: '3' }] },
        like: { files: [{ fileName: 'data/like.js', count: '5' }] },
        block: { files: [{ fileName: 'data/block.js', count: '0' }] },
      }),
      'data/tweets.js': ytd('tweets', [1]),
    });
    const layout = await locate(src);
    // block.js is listed with nothing in it, so its absence costs nothing.
    expect(layout.missing.sort()).toEqual(['likes', 'tweets']);
  });

  it('reports nothing for a complete archive', async () => {
    const src = memorySource({
      'data/manifest.js': manifest({ tweets: { files: [{ fileName: 'data/tweets.js', count: '1' }] } }),
      'data/tweets.js': ytd('tweets', [1]),
    });
    expect((await locate(src)).missing).toEqual([]);
  });

  it('skips a broken part of the posts, and fails only when no part can be read', async () => {
    const files: Record<string, string> = {
      'data/manifest.js': manifest({ tweets: { files: [{ fileName: 'data/tweets.js' }, { fileName: 'data/tweets-part1.js' }] } }),
      'data/tweets.js': ytd('tweets', [1, 2]),
      'data/tweets-part1.js': 'not json',
    };
    const skipped: string[] = [];
    const raw = await loadRaw(await locate(memorySource(files)), async (p) => files[p], undefined, (k) => skipped.push(k));
    expect(raw.tweets).toEqual([1, 2]);
    expect(skipped).toEqual(['tweets']);

    files['data/tweets.js'] = 'not json either';
    await expect(loadRaw(await locate(memorySource(files)), async (p) => files[p], undefined, () => {})).rejects.toThrow();
  });

  it('tells the visitor which parts are missing, in both languages', () => {
    const meta = { incomplete: ['likes', 'follower', 'following'] } as DatasetMeta;
    expect(incompleteNote(meta, COPY.en, 'en')).toContain('(likes and followers)');
    expect(incompleteNote(meta, COPY.he, 'he')).toContain('לייקים ועוקבים');
    expect(incompleteNote({ partial: true } as DatasetMeta, COPY.en, 'en')).toBe(COPY.en.incomplete.partial);
    expect(incompleteNote({} as DatasetMeta, COPY.en, 'en')).toBeNull();
  });
});

describe('media insight', () => {
  // Insights need at least 30 posts.
  const insight = (withMedia: number, without: number) => {
    const at = (i: number, day: number) => `2026-0${(i % 9) + 1}-${String(day + Math.floor(i / 9)).padStart(2, '0')}T10:00:00Z`;
    const tweets = [];
    for (let i = 0; i < 16; i++) tweets.push(withPhoto(tweet({ at: at(i, 10), likes: withMedia })));
    for (let i = 0; i < 16; i++) tweets.push(tweet({ at: at(i, 20), likes: without }));
    const s = computeYear(normalize(rawArchive(tweets)), 2026, 'UTC');
    return s.insights.find((x) => x.type === 'mediaBoost') as { ratio: number } | undefined;
  };

  it('says nothing when one side averages next to zero likes', () => {
    expect(insight(3, 0)).toBeUndefined();
  });

  it('still compares two real averages', () => {
    expect(insight(10, 4)?.ratio).toBeCloseTo(2.5, 1);
  });
});

describe('then vs now', () => {
  const ds = () =>
    normalize(
      rawArchive(
        [
          tweet({ at: '2025-03-01T10:00:00Z' }),
          tweet({ at: '2025-12-20T10:00:00Z' }), // after the archive date (4 December): outside the same dates
          tweet({ at: '2026-02-01T10:00:00Z' }),
          tweet({ at: '2024-05-01T10:00:00Z' }),
        ],
        { likes: [] },
      ),
    );

  it('sets a running year against the same dates of the year before', () => {
    const s = computeYear(ds(), 2026, 'UTC');
    expect(s.range.partial).toBe(true);
    expect(s.prev?.all).toBe(2);
    expect(s.prev?.allSame).toBe(1);
  });

  it('uses the whole year once a year is over', () => {
    const s = computeYear(ds(), 2025, 'UTC');
    expect(s.range.partial).toBe(false);
    expect(s.prev?.allSame).toBe(s.prev?.all);
  });
});

describe('turning telemetry off', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.doUnmock('../src/telemetry/posthog');
  });

  async function loadWith(sink: Record<string, unknown>) {
    vi.resetModules();
    vi.stubEnv('VITE_POSTHOG_KEY', 'phc_test');
    vi.stubEnv('DEV', false);
    vi.stubGlobal('window', { addEventListener: () => {}, requestIdleCallback: (cb: () => void) => cb() });
    vi.doMock('../src/telemetry/posthog', () => ({ createSink: () => sink }));
    return import('../src/telemetry');
  }

  it('drops what was waiting for the SDK instead of sending it later', async () => {
    const track = vi.fn();
    const t = await loadWith({ track, exception: vi.fn(), log: vi.fn(), setContext: vi.fn() });
    t.track('recorded_before_turn_off');
    t.setTelemetryOptOut(true);
    t.setTelemetryOptOut(false); // turning it back on starts the SDK
    await vi.dynamicImportSettled();
    expect(track).not.toHaveBeenCalled();
  });

  it('stops the running SDK at once, and resumes it when turned back on', async () => {
    const sink = { track: vi.fn(), exception: vi.fn(), log: vi.fn(), setContext: vi.fn(), stop: vi.fn(), resume: vi.fn() };
    const t = await loadWith(sink);
    t.startTelemetry();
    await vi.dynamicImportSettled();
    t.setTelemetryOptOut(true);
    expect(sink.stop).toHaveBeenCalledTimes(1);
    t.track('while_off');
    expect(sink.track).not.toHaveBeenCalled();
    t.setTelemetryOptOut(false);
    expect(sink.resume).toHaveBeenCalledTimes(1);
  });
});
