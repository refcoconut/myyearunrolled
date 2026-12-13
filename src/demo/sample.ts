import type { RawArchive } from '../worker/normalize';

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const EPOCH = 1288834974657n;
let seq = 0n;
function snowflake(ts: number): string {
  seq = (seq + 1n) % 4096n;
  return String(((BigInt(Math.floor(ts)) - EPOCH) << 22n) | seq);
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function twitterDate(ts: number): string {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${DOW[d.getUTCDay()]} ${MON[d.getUTCMonth()]} ${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(
    d.getUTCSeconds(),
  )} +0000 ${d.getUTCFullYear()}`;
}

// X has always capped usernames at 15 characters. Every handle in the sample is longer, so none can be a real
// account (or a real person), while they still read like ordinary handles.
export const SAMPLE_SELF = 'unrolled_example';
export const PEOPLE = [
  'novawrites_daily',
  'kai_codes_all_day',
  'mira_ships_things',
  'the_real_odin_jr',
  'lior_bakes_bread',
  'sam_runs_marathon',
  'dana_draws_comics',
  'yoav_builds_apps',
  'pixel_pia_studio',
  'neta_reads_books',
  'tom_talks_podcast',
  'ari_on_air_radio',
];

const THEMES_EN = ['resolutions', 'snowboarding', 'launch', 'sourdough', 'marathon', 'festival', 'beach', 'olympics', 'podcast', 'pumpkin', 'elections', 'wrapped'];
const THEMES_HE = ['החלטות', 'סקי', 'השקה', 'מחמצת', 'מרתון', 'פסטיבל', 'ים', 'אולימפיאדה', 'פודקאסט', 'דלעת', 'בחירות', 'סיכום'];

const EN = {
  orig: [
    'Hot take: {t} is underrated and I will not be taking questions',
    'Day {n} of {t}. Still going strong 💪',
    'Nobody: … Me at 2am thinking about {t}',
    'Shipping something new today 🚀 {t} edition',
    'Unpopular opinion: coffee before {t} > {t} before coffee ☕',
    'Okay {t} season is officially here 🔥',
    'Writing a thread about {t} because apparently that is who I am now',
    'Just finished a book about {t}. Highly recommend 📚',
  ],
  reply: ['100% agree', 'This is so good 😂', 'Wait, really?', 'Counterpoint: {t}', 'Saving this', 'Thank you for sharing 🙏', 'Lol same', 'You are not wrong about {t}'],
  quote: ['This. Exactly this 👇', 'Required reading on {t}', 'The {t} discourse peaked here'],
  thread: ['Part {n}: more on {t}', 'Also: {t} changes everything', 'And finally, the {t} lesson'],
};
const HE = {
  orig: [
    'דעה לא פופולרית: {t} זה הדבר הכי טוב שיש',
    'יום {n} של {t}. ממשיכים 💪',
    'שתיים בלילה ואני עדיין חושב על {t}',
    'השקנו היום משהו חדש 🚀 גרסת {t}',
    'עונת ה{t} רשמית כאן 🔥',
    'סיימתי ספר על {t}. ממליץ בחום 📚',
  ],
  reply: ['מסכים לגמרי', 'חחח גדול 😂', 'רגע, באמת?', 'תודה ששיתפת 🙏', 'שומר את זה', 'לגמרי, במיוחד {t}'],
  quote: ['זה. בדיוק זה 👇', 'חובה לקרוא על {t}'],
  thread: ['חלק {n}: עוד על {t}', 'ובנוסף: {t} משנה הכל'],
};

export function makeSampleRaw(now: number, lang: 'en' | 'he' = 'en'): RawArchive {
  // Same seed and the same sequence of random draws in both languages, so switching
  // language changes only the words, never the numbers.
  seq = 0n;
  const r = rng(20260101);
  const bank = lang === 'he' ? HE : EN;
  const themes = lang === 'he' ? THEMES_HE : THEMES_EN;
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const me = { id: '1000000000000000001', handle: SAMPLE_SELF, name: lang === 'he' ? 'משתמש לדוגמה' : 'Sample User' };
  const genDate = new Date(now);
  const curYear = genDate.getUTCFullYear();
  const tweets: any[] = [];
  const likes: any[] = [];

  const hourW = [3, 2, 1.2, 0.6, 0.3, 0.3, 0.6, 1, 1.4, 1.6, 1.8, 2, 2.2, 2, 1.8, 1.8, 2, 2.4, 3, 3.6, 4, 4.2, 4, 3.5];
  const hourSum = hourW.reduce((a, b) => a + b, 0);
  const pickHour = () => {
    let x = r() * hourSum;
    for (let h = 0; h < 24; h++) if ((x -= hourW[h]) <= 0) return h;
    return 21;
  };
  const peopleW = PEOPLE.map((_, i) => 1 / (i + 1.3));
  const peopleSum = peopleW.reduce((a, b) => a + b, 0);
  const pickPerson = () => {
    let x = r() * peopleSum;
    for (let i = 0; i < PEOPLE.length; i++) if ((x -= peopleW[i]) <= 0) return PEOPLE[i];
    return PEOPLE[0];
  };

  const years: [number, number][] = [
    [curYear - 2, 0.55],
    [curYear - 1, 0.8],
    [curYear, 1],
  ];
  for (const [y, scale] of years) {
    const end = y === curYear ? now : Date.UTC(y, 11, 31, 23);
    const start = Date.UTC(y, 0, 1);
    const days = Math.floor((end - start) / 864e5);
    for (let d = 0; d <= days; d++) {
      const date = new Date(start + d * 864e5);
      const m = date.getUTCMonth();
      let rate = 4.2 * scale;
      if (m === 7 && date.getUTCDate() > 8) rate *= 0.15;
      if (r() < 0.04) rate *= 4;
      const n = Math.max(0, Math.round(rate * (0.4 + r() * 1.2)));
      for (let k = 0; k < n; k++) {
        const ts = start + d * 864e5 + pickHour() * 36e5 + Math.floor(r() * 36e5);
        if (ts > end) continue;
        const theme = themes[m];
        const t = r() < 0.6 ? theme : themes[Math.floor(r() * 12)];
        const fill = (s: string) => s.replace(/\{t\}/g, t).replace(/\{n\}/g, String(1 + Math.floor(r() * 90)));
        const id = snowflake(ts);
        const kindRoll = r();
        const base: any = {
          id_str: id,
          created_at: twitterDate(ts),
          favorite_count: '0',
          retweet_count: '0',
          source: r() < 0.7 ? '<a href="http://twitter.com/download/iphone">Twitter for iPhone</a>' : '<a href="https://mobile.twitter.com">Twitter Web App</a>',
          lang: lang === 'he' ? 'iw' : 'en',
          entities: { hashtags: [], user_mentions: [], urls: [] },
        };
        const viral = r() < 0.01 ? 40 + Math.floor(r() * 900) : 0;
        const likesFor = (mult: number) => String(Math.floor((r() ** 2.2) * 40 * mult) + viral);
        if (kindRoll < 0.15) {
          const who = pickPerson();
          base.full_text = `RT @${who}: ${fill(pick(bank.orig))}`;
          base.entities.user_mentions = [{ screen_name: who, id_str: '9' + who.length }];
        } else if (kindRoll < 0.6) {
          const who = pickPerson();
          base.full_text = `@${who} ${fill(pick(bank.reply))}`;
          base.in_reply_to_status_id_str = snowflake(ts - 60000);
          base.in_reply_to_user_id_str = '9' + who.length;
          base.in_reply_to_screen_name = who;
          base.entities.user_mentions = [{ screen_name: who, id_str: '9' + who.length }];
          base.favorite_count = likesFor(0.15);
        } else if (kindRoll < 0.67) {
          const who = pickPerson();
          base.full_text = `${fill(pick(bank.quote))} https://t.co/q${id.slice(-6)}`;
          base.entities.urls = [{ url: `https://t.co/q${id.slice(-6)}`, expanded_url: `https://twitter.com/${who}/status/${snowflake(ts - 3600000)}`, display_url: `twitter.com/${who}/status/…` }];
          base.favorite_count = likesFor(1);
        } else if (kindRoll < 0.74) {
          base.full_text = `@${me.handle} ${fill(pick(bank.thread))}`;
          base.in_reply_to_status_id_str = snowflake(ts - 120000);
          base.in_reply_to_user_id_str = me.id;
          base.in_reply_to_screen_name = me.handle;
          base.favorite_count = likesFor(0.6);
        } else {
          base.full_text = fill(pick(bank.orig));
          if (r() < 0.12) {
            const tag = themes[m];
            base.full_text += ` #${tag}`;
            base.entities.hashtags = [{ text: tag }];
          }
          if (r() < 0.15) {
            const url = `https://t.co/l${id.slice(-6)}`;
            const host = pick(['youtube.com', 'github.com', 'substack.com', 'nytimes.com', 'ynet.co.il']);
            base.full_text += ` ${url}`;
            base.entities.urls = [{ url, expanded_url: `https://${host}/x/${id.slice(-5)}`, display_url: `${host}/x/…` }];
          }
          if (r() < 0.18) {
            const murl = `https://t.co/m${id.slice(-6)}`;
            base.full_text += ` ${murl}`;
            const roll = r();
            const type = roll < 0.8 ? 'photo' : roll < 0.94 ? 'video' : 'animated_gif';
            base.extended_entities = {
              media: [
                {
                  type,
                  url: murl,
                  media_url_https: `https://pbs.twimg.com/media/S${id.slice(-8)}.jpg`,
                  ...(type === 'video' ? { video_info: { duration_millis: String(Math.round(8000 + r() * 90000)) } } : {}),
                },
              ],
            };
            base.favorite_count = likesFor(1.6);
          } else base.favorite_count = likesFor(1);
          base.retweet_count = String(Math.floor(Number(base.favorite_count) / (6 + r() * 10)));
        }
        tweets.push({ tweet: base });
      }
      const nl = Math.round(28 * scale * r());
      for (let k = 0; k < nl; k++) {
        const ts = start + d * 864e5 + Math.floor(r() * 864e5);
        likes.push({ like: { tweetId: snowflake(ts), fullText: fill2(pick(bank.orig), themes[m]) } });
      }
    }
  }

  const grok = Array.from({ length: 160 }, (_, i) => {
    const ts = Date.UTC(curYear, 0, 1) + r() * (now - Date.UTC(curYear, 0, 1));
    return { grokChatItem: { createdAt: new Date(ts).toISOString(), sender: { name: 'User' }, message: '', chatId: String(i) } };
  });
  const savedSearches = [
    { q: lang === 'he' ? 'פודקאסט עברי' : 'podcast recommendations', at: Date.UTC(curYear, 2, 14) },
    { q: lang === 'he' ? '#בונים_בפומבי' : '#buildinpublic', at: Date.UTC(curYear - 1, 9, 2) },
    { q: `from:${me.handle}`, at: Date.UTC(curYear - 2, 4, 20) },
  ].map((x) => ({ savedSearch: { savedSearchId: snowflake(x.at), query: x.q } }));
  const spaces = [Date.UTC(curYear, 1, 8, 19), Date.UTC(curYear, 5, 21, 20)].map((at, i) => ({
    spaces: { id: `demo${i}`, creatorUserId: me.id, hostUserIds: [me.id], createdAt: new Date(at).toISOString(), endedAt: new Date(at + (35 + i * 20) * 60000).toISOString() },
  }));
  const followers = Array.from({ length: 842 }, (_, i) => ({ follower: { accountId: String(5000 + i) } }));
  const following = Array.from({ length: 516 }, (_, i) => ({ following: { accountId: String(5000 + i * 3) } }));
  const ratings = Array.from({ length: 34 }, () => ({
    communityNoteRating: { createdAt: new Date(Date.UTC(curYear, Math.floor(r() * genDate.getUTCMonth() + 1), 3)).toISOString(), helpfulnessLevel: pick(['Helpful', 'Helpful', 'SomewhatHelpful', 'NotHelpful']) },
  }));

  return {
    manifest: { accountId: me.id, userName: me.handle, displayName: me.name, generationDate: new Date(now).toISOString() },
    tweets,
    likes,
    account: [{ account: { username: me.handle, accountDisplayName: me.name, createdAt: '2016-05-12T10:00:00.000Z' } }],
    follower: followers,
    following,
    block: Array.from({ length: 37 }, (_, i) => ({ blocking: { accountId: String(i) } })),
    mute: Array.from({ length: 12 }, (_, i) => ({ muting: { accountId: String(i) } })),
    grok,
    notes: [{ communityNote: { createdAt: new Date(Date.UTC(curYear, 3, 9)).toISOString() } }, { communityNote: { createdAt: new Date(Date.UTC(curYear, 8, 1)).toISOString() } }],
    noteRatings: ratings,
    handleChanges: [],
    savedSearches,
    spaces,
    mediaPaths: [],
    profileMediaPaths: [],
  };
}

function fill2(s: string, t: string) {
  return s.replace(/\{t\}/g, t).replace(/\{n\}/g, '7');
}
