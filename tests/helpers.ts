import type { ArchiveSource } from '../src/archive/sources';
import type { RawArchive } from '../src/worker/normalize';

export const ME = '42';

export function memorySource(files: Record<string, string>): ArchiveSource {
  return {
    kind: 'directory',
    label: 'memory',
    paths: () => Object.keys(files),
    blob: async (p) => {
      if (!(p in files)) throw new Error(`missing ${p}`);
      return new Blob([files[p]]);
    },
  };
}

export const ytd = (name: string, data: unknown) => `window.YTD.${name}.part0 = ${JSON.stringify(data, null, 2)}`;

export function twitterDate(iso: string): string {
  const d = new Date(iso);
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()];
  const mo = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()];
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${wd} ${mo} ${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())} +0000 ${d.getUTCFullYear()}`;
}

let nextId = 1_000_000;

export interface TweetOpts {
  at: string;
  text?: string;
  replyToUser?: string;
  replyToId?: string;
  replyToHandle?: string;
  likes?: number;
  reposts?: number;
  urls?: { url: string; expanded_url: string; display_url?: string }[];
}

export function tweet(o: TweetOpts) {
  const id = String(nextId++);
  return {
    tweet: {
      id_str: id,
      created_at: twitterDate(o.at),
      full_text: o.text ?? `post ${id}`,
      in_reply_to_user_id_str: o.replyToUser,
      in_reply_to_status_id_str: o.replyToId ?? (o.replyToUser ? '1' : undefined),
      in_reply_to_screen_name: o.replyToHandle,
      favorite_count: String(o.likes ?? 0),
      retweet_count: String(o.reposts ?? 0),
      entities: { urls: o.urls ?? [], user_mentions: [], hashtags: [] },
      source: '<a href="http://twitter.com/download/iphone" rel="nofollow">Twitter for iPhone</a>',
      lang: 'en',
    },
  };
}

export function rawArchive(tweets: unknown[], extra: Partial<RawArchive> = {}): RawArchive {
  return {
    manifest: { accountId: ME, userName: 'me', displayName: 'Me', generationDate: '2026-12-04T10:00:00.000Z' },
    tweets,
    ...extra,
  };
}
