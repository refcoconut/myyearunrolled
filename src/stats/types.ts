import type { SiteCat } from './sites';

export type PostKind = 'original' | 'reply' | 'thread' | 'quote' | 'repost';
export type Device = 'iphone' | 'android' | 'ipad' | 'web' | 'other';

export interface Post {
  id: string;
  ts: number;
  text: string;
  kind: PostKind;
  replyTo?: string;
  parent?: string;
  rtOf?: string;
  quoted?: string;
  mentions: string[];
  hashtags: string[];
  links: string[];
  photos: string[];
  media: { photo: number; video: number; gif: number; videoMs: number };
  likes: number;
  reposts: number;
  device: Device;
  lang: string;
  community?: boolean;
}

export interface Like {
  ts: number | null;
  text: string;
}

export interface DatasetMeta {
  accountId: string;
  handle: string;
  displayName: string;
  selfHandles: string[];
  createdAt: number | null;
  generatedAt: number;
  bio?: string;
  avatarPath?: string;
  mediaDir?: string;
  /** X marked the archive as partial (manifest isPartialArchive). */
  partial?: boolean;
  /** Kinds of data that are missing from what was opened or could not be read, so their numbers are short. */
  incomplete?: string[];
  isDemo?: boolean;
  heShare?: number;
  has: { likes: boolean; grok: boolean; notes: boolean; network: boolean; blocks: boolean; searches: boolean };
}

export interface Dataset {
  meta: DatasetMeta;
  posts: Post[];
  likes: Like[];
  grok: number[];
  notes: number[];
  noteRatings: { ts: number; helpful: number }[];
  handleChanges: { ts: number; from: string; to: string }[];
  savedSearches: SavedSearch[];
  spaces: { ts: number; hosted: boolean; durationMs: number | null }[];
  broadcasts: number[];
  network: { followers: number; following: number; mutuals: number; blocks: number; mutes: number };
}

export type YearKey = number | 'all';

export interface PostLite {
  id: string;
  ts: number;
  text: string;
  kind: PostKind;
  likes: number;
  reposts: number;
  photo?: string;
  replyTo?: string;
}

export interface CollageItem {
  post: PostLite;
  photos: string[];
}

export interface LinkSite {
  key: string;
  en: string;
  he: string;
  cat: SiteCat;
  n: number;
}

export interface LinkStats {
  posts: number;
  total: number;
  sites: number;
  top: LinkSite[];
  cats: Counted<SiteCat>[];
  topUrl: { url: string; n: number } | null;
}

export interface SavedSearch {
  query: string;
  ts: number | null;
}

export interface Counted<T = string> {
  key: T;
  n: number;
}

export interface Person {
  handle: string;
  score: number;
  replies: number;
  mentions: number;
  reposts: number;
  quotes: number;
}

export type Chronotype = 'earlyBird' | 'officeHours' | 'primeTime' | 'nightOwl' | 'vampire';

export type Insight =
  | { type: 'bestWindow'; startHour: number; ratio: number }
  | { type: 'mediaBoost'; ratio: number }
  | { type: 'lengthSweetSpot'; bucket: 'short' | 'medium' | 'long'; ratio: number }
  | { type: 'bestWeekday'; weekday: number; ratio: number };

export interface Persona {
  code: string;
  axes: {
    voice: { letter: 'R' | 'P'; value: number };
    mode: { letter: 'C' | 'A'; value: number };
    clock: { letter: 'N' | 'D'; value: number };
    rhythm: { letter: 'S' | 'B'; value: number };
  };
}

export interface YearStats {
  year: YearKey;
  tz: string;
  availableYears: number[];
  meta: DatasetMeta;
  range: { startKey: string; endKey: string; days: number; partial: boolean; endTs: number };

  totals: { all: number; original: number; reply: number; thread: number; quote: number; repost: number; written: number };
  prev: null | {
    year: number;
    all: number;
    /** Posts that year from 1 January to the date this year's numbers end on (equal to all for a finished year). */
    allSame: number;
    written: number;
    reply: number;
    repost: number;
    peakHour: number | null;
    topPerson: string | null;
    wordOfYear: string | null;
    likesGiven: number;
    persona: string | null;
  };
  changePct: number | null;
  yearRank: { rank: number; of: number } | null;
  perYear: { year: number; n: number }[];
  activeDays: number;
  perDay: number;

  calendar: { year: number; counts: number[]; max: number } | null;
  busiestDay: { key: string; count: number; posts: PostLite[] } | null;
  streak: { length: number; startKey: string; endKey: string } | null;
  silence: { length: number; startKey: string; endKey: string } | null;
  months: number[];
  peakMonth: number | null;

  hours: number[];
  weekdays: number[];
  grid: number[][];
  peakHour: number | null;
  peakWeekday: number | null;
  chronotype: Chronotype | null;
  lateNight: number;
  nightShare: number;

  people: Person[];
  threads: number;

  words: {
    top: Counted[];
    wordOfYear: string | null;
    rising: { key: string; n: number; prev: number }[];
    monthly: (string | null)[];
    total: number;
    avgChars: number;
    longest: PostLite[];
    languages: number;
    share: { he: number; en: number };
  };
  emoji: Counted[];
  hashtags: Counted[];
  hashtagTotals: { uses: number; distinct: number };

  media: {
    photo: number;
    video: number;
    gif: number;
    videoMinutes: number;
    spaces: { hosted: number; joined: number };
    broadcasts: number;
    postsWithMedia: number;
    collage: CollageItem[];
  };

  reach: { likes: number; reposts: number; top: PostLite[]; topRepost: PostLite | null; median: number };
  likesGiven: { count: number; prev: number | null; perPost: number | null; topWords: Counted[] } | null;
  links: LinkStats | null;
  devices: Counted<string>[];
  insights: Insight[];

  grok: { count: number; prev: number | null; months: number[]; peakMonth: number | null } | null;
  searches: { inYear: SavedSearch[]; earlier: SavedSearch[]; all: SavedSearch[] } | null;
  notes: { written: number; rated: number; helpfulPct: number | null } | null;
  defense: { blocks: number; mutes: number } | null;
  network: { followers: number; following: number; mutuals: number } | null;
  identity: { handleChanges: { ts: number; from: string; to: string }[]; accountYears: number | null; createdAt: number | null };

  firstPost: PostLite | null;
  lastPost: PostLite | null;
  persona: Persona | null;

  sensitive: { posts: number; skipped: boolean };

  quiz: {
    people: string[] | null;
    posts: PostLite[] | null;
  };
}
