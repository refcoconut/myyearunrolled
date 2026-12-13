import { describe, expect, it } from 'vitest';
import { normalize, normalizePost } from '../src/worker/normalize';
import { computeYear, defaultYear, postsWithWord } from '../src/stats/compute';
import { tokenize } from '../src/stats/text';
import { BASIC_SLIDES } from '../src/story/slides/basics';
import { ME, rawArchive, tweet } from './helpers';

const days = (from: string, n: number, text = (i: number) => `note number ${i}`) =>
  Array.from({ length: n }, (_, i) => tweet({ at: new Date(Date.parse(from) + i * 864e5).toISOString(), text: text(i) }));

describe('words', () => {
  it('drops contractions typed with a curly apostrophe', () => {
    expect(tokenize('I don’t know, it’s what I’m saying: pizza')).toEqual(['saying', 'pizza']);
    expect(tokenize("I don't know, it's what I'm saying: pizza")).toEqual(['saying', 'pizza']);
  });

  it('finds the posts of a word, with Hebrew prefixes but not other words that end the same', () => {
    const ds = normalize(
      rawArchive([
        tweet({ at: '2026-03-01T10:00:00Z', text: 'art all day' }),
        tweet({ at: '2026-03-02T10:00:00Z', text: 'a fresh start' }),
        tweet({ at: '2026-03-03T10:00:00Z', text: 'so smart' }),
        tweet({ at: '2026-03-04T10:00:00Z', text: 'הגענו הביתה לבית' }),
        tweet({ at: '2026-03-05T10:00:00Z', text: 'שוב בבית' }),
        tweet({ at: '2026-03-06T10:00:00Z', text: 'ובבית שלנו' }),
      ]),
    );
    expect(postsWithWord(ds, 'UTC', 2026, 'art').map((p) => p.text)).toEqual(['art all day']);
    // ב and וב are folded prefixes; ל is not, as in the counts.
    expect(postsWithWord(ds, 'UTC', 2026, 'בית').map((p) => p.text)).toEqual(['ובבית שלנו', 'שוב בבית']);
  });
});

describe('mentions', () => {
  it('matches whole handles only', () => {
    const p = normalizePost(
      {
        tweet: {
          id_str: '5',
          created_at: 'Sun Mar 01 10:00:00 +0000 2026',
          full_text: '@dan @danielle see you @danielle',
          in_reply_to_status_id_str: '4',
          in_reply_to_user_id_str: '7',
          in_reply_to_screen_name: 'dan',
          entities: {
            urls: [],
            hashtags: [],
            user_mentions: [
              { screen_name: 'dan', id_str: '7' },
              { screen_name: 'danielle', id_str: '8' },
            ],
          },
        },
      },
      ME,
      new Set(),
    )!;
    expect(p.text).toBe('see you @danielle');
    expect(p.mentions).toEqual(['danielle']);
  });
});

describe('a year still running', () => {
  // Generated on 30 June 2026. 2025: ten posts in the first half, ten in the second. 2026: ten in the first half.
  const raw = rawArchive(
    [...days('2025-02-01T10:00:00Z', 10), ...days('2025-09-01T10:00:00Z', 10), ...days('2026-02-01T10:00:00Z', 10)],
    {
      manifest: { accountId: ME, userName: 'me', displayName: 'Me', generationDate: '2026-06-30T10:00:00.000Z' },
      grok: [
        ...['2025-03-01', '2025-03-02', '2025-10-01', '2025-10-02'].map((d) => ({ grokChatItem: { createdAt: `${d}T10:00:00Z`, sender: { name: 'User' } } })),
        ...['2026-03-01', '2026-03-02'].map((d) => ({ grokChatItem: { createdAt: `${d}T10:00:00Z`, sender: { name: 'User' } } })),
      ],
    },
  );
  const s = computeYear(normalize(raw), 2026, 'UTC');

  it('is compared with the same dates of the year before', () => {
    expect(s.range.partial).toBe(true);
    expect(s.prev?.all).toBe(20);
    expect(s.changePct).toBe(0);
    expect(s.grok?.prev).toBe(2);
  });

  it('keeps the full previous year when the year is over', () => {
    const full = computeYear(normalize({ ...raw, manifest: { ...raw.manifest, generationDate: '2027-03-10T10:00:00.000Z' } }), 2026, 'UTC');
    expect(full.range.partial).toBe(false);
    expect(full.changePct).toBe(-50);
  });
});

describe('the year the account was opened', () => {
  // Opened 1 July; posted every day from 2 July to 4 December except 10–19 September.
  const raw = rawArchive([...days('2026-07-02T10:00:00Z', 70), ...days('2026-09-20T10:00:00Z', 76)], {
    account: [{ account: { username: 'me', accountDisplayName: 'Me', createdAt: '2026-07-01T08:00:00.000Z' } }],
  });
  const s = computeYear(normalize(raw), 2026, 'UTC');

  it('starts the range when the account was opened', () => {
    expect(s.range.startKey).toBe('2026-07-01');
    // 1 July to 4 December (the generation date), inclusive.
    expect(s.range.days).toBe(157);
    expect(s.perDay).toBeCloseTo(146 / 157);
  });

  it('does not call the months before it a silence', () => {
    expect(s.silence).toMatchObject({ length: 10, startKey: '2026-09-10', endKey: '2026-09-19' });
  });
});

describe('other numbers', () => {
  it('ranks tied years together', () => {
    const ds = normalize(rawArchive([...days('2024-05-01T10:00:00Z', 5), ...days('2025-05-01T10:00:00Z', 5), ...days('2026-05-01T10:00:00Z', 2)]));
    expect(computeYear(ds, 2025, 'UTC').yearRank).toEqual({ rank: 1, of: 3 });
    expect(computeYear(ds, 2024, 'UTC').yearRank).toEqual({ rank: 1, of: 3 });
    expect(computeYear(ds, 2026, 'UTC').yearRank).toEqual({ rank: 3, of: 3 });
  });

  it('averages length over posts that have text', () => {
    const photoOnly = tweet({ at: '2026-03-03T10:00:00Z', text: 'https://t.co/p' });
    (photoOnly.tweet.entities as Record<string, unknown>).media = [{ url: 'https://t.co/p', type: 'photo', media_url_https: 'https://pbs.twimg.com/media/x.jpg' }];
    const ds = normalize(rawArchive([tweet({ at: '2026-03-01T10:00:00Z', text: 'abcd' }), tweet({ at: '2026-03-02T10:00:00Z', text: 'abcdefgh' }), photoOnly]));
    const s = computeYear(ds, 2026, 'UTC');
    expect(s.media.photo).toBe(1);
    expect(s.words.avgChars).toBe(6);
  });

  it('lists only searches saved before the year as earlier', () => {
    const snow = (iso: string) => String((BigInt(Date.parse(iso)) - 1288834974657n) << 22n);
    const ds = normalize(
      rawArchive(days('2024-05-01T10:00:00Z', 3).concat(days('2025-05-01T10:00:00Z', 3), days('2026-05-01T10:00:00Z', 3)), {
        savedSearches: [
          { savedSearch: { savedSearchId: snow('2024-02-01T00:00:00Z'), query: 'old' } },
          { savedSearch: { savedSearchId: snow('2025-02-01T00:00:00Z'), query: 'this' } },
          { savedSearch: { savedSearchId: snow('2026-02-01T00:00:00Z'), query: 'later' } },
        ],
      }),
    );
    const s = computeYear(ds, 2025, 'UTC');
    expect(s.searches?.inYear.map((x) => x.query)).toEqual(['this']);
    expect(s.searches?.earlier.map((x) => x.query)).toEqual(['old']);
  });

  it('unrolls the year that just ended for an archive from January or February', () => {
    const posts = [...days('2025-05-01T10:00:00Z', 3), ...days('2026-01-02T10:00:00Z', 3)];
    const at = (generationDate: string) => normalize(rawArchive(posts, { manifest: { accountId: ME, userName: 'me', displayName: 'Me', generationDate } }));
    expect(defaultYear(at('2026-01-10T10:00:00.000Z'), 'UTC')).toBe(2025);
    expect(defaultYear(at('2026-02-27T10:00:00.000Z'), 'UTC')).toBe(2025);
    expect(defaultYear(at('2026-03-02T10:00:00.000Z'), 'UTC')).toBe(2026);
    // A new account with nothing in the year before: its only year.
    expect(defaultYear(normalize(rawArchive(days('2026-01-02T10:00:00Z', 3), { manifest: { accountId: ME, userName: 'me', displayName: 'Me', generationDate: '2026-01-10T10:00:00.000Z' } })), 'UTC')).toBe(2026);
  });

  it('asks the month quiz only when one month is clearly first', () => {
    const quiz = BASIC_SLIDES.find((d) => d.id === 'quiz-month')!;
    const tied = computeYear(normalize(rawArchive([...days('2026-01-10T10:00:00Z', 3), ...days('2026-02-10T10:00:00Z', 3), ...days('2026-03-10T10:00:00Z', 1)])), 2026, 'UTC');
    const clear = computeYear(normalize(rawArchive([...days('2026-01-10T10:00:00Z', 3), ...days('2026-02-10T10:00:00Z', 2), ...days('2026-03-10T10:00:00Z', 1)])), 2026, 'UTC');
    expect(quiz.enabled(tied)).toBe(false);
    expect(quiz.enabled(clear)).toBe(true);
  });
});
