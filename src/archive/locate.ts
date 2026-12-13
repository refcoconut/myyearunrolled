import type { ArchiveSource } from './sources';
import { parseYtd } from './parseYtd';
import { log } from '../telemetry';

export type DataKey =
  | 'tweets'
  | 'likes'
  | 'account'
  | 'profile'
  | 'follower'
  | 'following'
  | 'block'
  | 'mute'
  | 'grok'
  | 'notes'
  | 'noteRatings'
  | 'communityTweets'
  | 'handleChanges'
  | 'savedSearches'
  | 'spaces'
  | 'broadcasts';

const MANIFEST_KEYS: Record<DataKey, string[]> = {
  tweets: ['tweets', 'tweet'],
  likes: ['like'],
  account: ['account'],
  profile: ['profile'],
  follower: ['follower'],
  following: ['following'],
  block: ['block'],
  mute: ['mute'],
  grok: ['grokChatItem'],
  notes: ['communityNote'],
  noteRatings: ['communityNoteRating'],
  communityTweets: ['communityTweet'],
  handleChanges: ['screenNameChange'],
  savedSearches: ['savedSearch'],
  spaces: ['spacesMetadata'],
  broadcasts: ['periscopeBroadcastMetadata'],
};

const FALLBACK_NAMES: Record<DataKey, RegExp> = {
  tweets: /^(tweets|tweet)(-part\d+)?\.js$/,
  likes: /^like(-part\d+)?\.js$/,
  account: /^account\.js$/,
  profile: /^profile\.js$/,
  follower: /^follower(-part\d+)?\.js$/,
  following: /^following(-part\d+)?\.js$/,
  block: /^block(-part\d+)?\.js$/,
  mute: /^mute(-part\d+)?\.js$/,
  grok: /^grok-chat-item(-part\d+)?\.js$/,
  notes: /^community-note(-part\d+)?\.js$/,
  noteRatings: /^community-note-rating(-part\d+)?\.js$/,
  communityTweets: /^community-tweet(-part\d+)?\.js$/,
  handleChanges: /^screen-name-change\.js$/,
  savedSearches: /^saved-search\.js$/,
  spaces: /^spaces-metadata\.js$/,
  broadcasts: /^periscope-broadcast-metadata\.js$/,
};

export interface ManifestInfo {
  accountId?: string;
  userName?: string;
  displayName?: string;
  generationDate?: string;
  isPartialArchive?: boolean;
}

export interface ArchiveLayout {
  dataDir: string;
  manifest: ManifestInfo;
  files: Record<DataKey, string[]>;
  /** Kinds of data the manifest lists, with records in them, whose files are not in what was opened. */
  missing: DataKey[];
  mediaPaths: string[];
  profileMediaPaths: string[];
}

const basename = (p: string) => p.slice(p.lastIndexOf('/') + 1);
const partNo = (p: string) => Number(/-part(\d+)\.js$/.exec(p)?.[1] ?? 0);
const dirname = (p: string) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/') + 1) : '');

export async function locate(source: ArchiveSource): Promise<ArchiveLayout> {
  const all = source.paths();
  const set = new Set(all);

  const manifestPath = all
    .filter((p) => basename(p) === 'manifest.js')
    .sort((a, b) => a.split('/').length - b.split('/').length)[0];

  let dataDir = manifestPath ? dirname(manifestPath) : '';
  let manifestRaw: any = null;
  if (manifestPath) {
    try {
      manifestRaw = parseYtd(await (await source.blob(manifestPath)).text());
    } catch (e) {
      log.warn('manifest.js unreadable', { error: e instanceof Error ? e.name : 'unknown' });
      manifestRaw = null;
    }
  }

  if (!manifestPath) {
    const t = all.find((p) => FALLBACK_NAMES.tweets.test(basename(p)));
    if (t) dataDir = dirname(t);
  }

  const resolve = (fileName: string): string | null => {
    const candidates = [dataDir + fileName.replace(/^data\//, ''), dataDir + fileName, fileName];
    for (const c of candidates) if (set.has(c)) return c;
    const b = basename(fileName);
    return all.find((p) => basename(p) === b && p.startsWith(dataDir)) ?? null;
  };

  const files = {} as Record<DataKey, string[]>;
  const missing: DataKey[] = [];
  for (const key of Object.keys(MANIFEST_KEYS) as DataKey[]) {
    let found: string[] = [];
    let listed: any[] = [];
    const types = manifestRaw?.dataTypes ?? {};
    for (const mk of MANIFEST_KEYS[key]) {
      const list: any[] = Array.isArray(types[mk]?.files) ? types[mk].files : [];
      if (list.length && !listed.length) listed = list;
      found = list.map((f) => (typeof f?.fileName === 'string' ? resolve(f.fileName) : null)).filter((x): x is string => !!x);
      if (found.length) {
        listed = list;
        break;
      }
    }
    // A file the manifest lists with records in it (count is a string, "0" for none) that is not
    // here: the archive was only partly extracted or copied. Its numbers will be short.
    if (listed.some((f) => typeof f?.fileName === 'string' && Number(f.count) !== 0 && !resolve(f.fileName))) missing.push(key);
    if (!found.length) {
      found = all.filter((p) => p.startsWith(dataDir) && !p.slice(dataDir.length).includes('/') && FALLBACK_NAMES[key].test(basename(p)));
    }
    found.sort((a, b) => partNo(a) - partNo(b) || a.localeCompare(b, 'en', { numeric: true }));
    files[key] = found;
  }

  if (!files.tweets.length) {
    throw new Error('NO_TWEETS');
  }

  const mediaDirName = (key: string, fallback: string[]): string[] => {
    const md: string | undefined = manifestRaw?.dataTypes?.[key]?.mediaDirectory;
    const names = md ? [md.replace(/^data\//, '')] : [];
    return [...names, ...fallback];
  };
  const collect = (dirs: string[]) => {
    for (const d of dirs) {
      const prefix = dataDir + d.replace(/\/$/, '') + '/';
      const hits = all.filter((p) => p.startsWith(prefix));
      if (hits.length) return hits;
    }
    return [];
  };

  const ui = manifestRaw?.userInfo ?? {};
  const ai = manifestRaw?.archiveInfo ?? {};
  return {
    dataDir,
    manifest: {
      accountId: ui.accountId,
      userName: ui.userName,
      displayName: ui.displayName,
      generationDate: ai.generationDate,
      isPartialArchive: ai.isPartialArchive,
    },
    files,
    missing,
    mediaPaths: collect(mediaDirName('tweetsMedia', ['tweets_media', 'tweet_media'])),
    profileMediaPaths: collect(mediaDirName('profileMedia', ['profile_media'])),
  };
}
