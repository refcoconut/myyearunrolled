import type { Dataset, Device, Like, Post, PostKind } from '../stats/types';
import { parseTwitterDate, snowflakeTs } from '../stats/time';
import type { ManifestInfo } from '../archive/locate';
import { normalizeUrl } from '../stats/sites';

export interface RawArchive {
  manifest: ManifestInfo;
  tweets: any[];
  likes?: any[];
  account?: any[];
  profile?: any[];
  follower?: any[];
  following?: any[];
  block?: any[];
  mute?: any[];
  grok?: any[];
  notes?: any[];
  noteRatings?: any[];
  communityTweets?: any[];
  handleChanges?: any[];
  savedSearches?: any[];
  spaces?: any[];
  broadcasts?: any[];
  mediaPaths?: string[];
  profileMediaPaths?: string[];
}

const ENTITY: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'" };
export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (m, e: string) => {
    const k = e.toLowerCase();
    if (ENTITY[k]) return ENTITY[k];
    if (!k.startsWith('#')) return m;
    const cp = k.startsWith('#x') ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10);
    // A number past the last Unicode character would throw: such text is left as it was written.
    return Number.isInteger(cp) && cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : m;
  });
}

const LIKE_BOILERPLATE = /\{learnmore\}|^You[’']re unable to view this (post|Tweet)|^This (post|Tweet) (is|was) (from|unavailable)/i;

// Handles are at most 15 characters on X. The patterns allow 20 so that the sample archive can use longer,
// impossible handles (see src/demo/sample.ts); a real handle in a real archive matches the same either way.
export const STATUS_URL = /^https?:\/\/(?:www\.|mobile\.)?(?:twitter|x)\.com\/([A-Za-z0-9_]{1,20})\/status(?:es)?\/(\d+)/i;

function deviceOf(source: string | undefined): Device {
  const s = source || '';
  if (/iPad/i.test(s)) return 'ipad';
  if (/iPhone|iOS/i.test(s)) return 'iphone';
  if (/Android/i.test(s)) return 'android';
  if (/Web|TweetDeck|Mac|Windows|Chrome|mobile\.twitter/i.test(s)) return 'web';
  return 'other';
}

const basename = (p: string) => p.slice(p.lastIndexOf('/') + 1);
const int = (v: unknown) => {
  const n = typeof v === 'number' ? v : parseInt(String(v ?? '0'), 10);
  return Number.isFinite(n) ? n : 0;
};

export function normalizePost(raw: any, accountId: string, mediaNames: Set<string>, community = false): Post | null {
  const t = raw?.tweet ?? raw;
  if (!t || (!t.full_text && !t.text)) return null;
  const id: string = t.id_str ?? String(t.id ?? '');
  const ts = parseTwitterDate(t.created_at) ?? snowflakeTs(id);
  if (!id || ts == null) return null;

  let text: string = t.full_text ?? t.text ?? '';
  const ent = t.entities ?? {};
  const urls: any[] = ent.urls ?? [];
  const media: any[] = t.extended_entities?.media ?? ent.media ?? [];

  let kind: PostKind = 'original';
  let rtOf: string | undefined;
  let replyTo: string | undefined;
  let parent: string | undefined;
  let quoted: string | undefined;
  const rt = /^RT @([A-Za-z0-9_]{1,20}):/.exec(text);
  if (rt) {
    kind = 'repost';
    rtOf = rt[1];
  } else if (t.in_reply_to_status_id_str || t.in_reply_to_user_id_str) {
    if (t.in_reply_to_user_id_str === accountId) {
      kind = 'thread';
      parent = t.in_reply_to_status_id_str || undefined;
    }
    else {
      kind = 'reply';
      replyTo = t.in_reply_to_screen_name || undefined;
    }
  }

  const links: string[] = [];
  for (const u of urls) {
    const exp: string = u.expanded_url ?? '';
    const q = STATUS_URL.exec(exp);
    if (q && q[1].toLowerCase() !== 'i') {
      if (kind === 'original') kind = 'quote';
      if (kind !== 'repost') quoted = q[1];
      if (u.url) text = text.split(u.url).join('');
    } else {
      if (u.url) text = text.split(u.url).join(u.display_url ?? exp ?? '');
      const link = exp && kind !== 'repost' ? normalizeUrl(exp) : null;
      if (link) links.push(link);
    }
  }

  const mediaCount = { photo: 0, video: 0, gif: 0, videoMs: 0 };
  const photos: string[] = [];
  for (const m of media) {
    if (m.url) text = text.split(m.url).join('');
    if (kind === 'repost') continue;
    if (m.source_user_id_str && m.source_user_id_str !== accountId) continue;
    if (m.type === 'video') {
      mediaCount.video++;
      mediaCount.videoMs += int(m.video_info?.duration_millis);
    }
    else if (m.type === 'animated_gif') mediaCount.gif++;
    else {
      mediaCount.photo++;
      const file = `${id}-${basename(m.media_url_https ?? m.media_url ?? '')}`;
      if (mediaNames.has(file) && photos.length < 4) photos.push(file);
    }
  }

  text = decodeEntities(text);
  if (kind === 'reply' || kind === 'thread') text = text.replace(/^(\s*@[A-Za-z0-9_]{1,20})+\s*/, '');
  text = text.replace(/[ \t]+\n/g, '\n').trim();

  const mentions: string[] = [];
  if (kind !== 'repost') {
    // Handles left in the text after the reply prefix was cut, matched whole: @dan is not in "@danielle".
    const inText = new Set([...text.matchAll(/@([A-Za-z0-9_]{1,20})(?![A-Za-z0-9_])/g)].map((x) => x[1].toLowerCase()));
    for (const m of ent.user_mentions ?? []) {
      if (!m?.screen_name || m.id_str === accountId) continue;
      if (inText.has(String(m.screen_name).toLowerCase())) mentions.push(m.screen_name);
    }
  }
  const hashtags = kind === 'repost' ? [] : (ent.hashtags ?? []).map((h: any) => String(h.text ?? '')).filter(Boolean);

  return {
    id,
    ts,
    text,
    kind,
    replyTo,
    parent,
    rtOf,
    quoted,
    mentions: [...new Set(mentions)],
    hashtags,
    links: [...new Set(links)],
    photos,
    media: mediaCount,
    likes: int(t.favorite_count),
    reposts: int(t.retweet_count),
    device: deviceOf(t.source),
    lang: t.lang ?? 'und',
    community: community || undefined,
  };
}

/**
 * `onBadRecord` hears of each record that could not be read and was left out (which kind only,
 * never its content), so one odd record never costs the rest of the archive.
 */
export function normalize(raw: RawArchive, onProgress?: (p: number) => void, onBadRecord?: (kind: 'post' | 'like') => void): Dataset {
  const account = raw.account?.[0]?.account ?? {};
  const accountId: string = raw.manifest.accountId ?? account.accountId ?? '';
  const handle: string = raw.manifest.userName ?? account.username ?? 'you';
  const displayName: string = raw.manifest.displayName ?? account.accountDisplayName ?? handle;

  const mediaPaths = raw.mediaPaths ?? [];
  const mediaDir = mediaPaths.length ? mediaPaths[0].slice(0, mediaPaths[0].lastIndexOf('/') + 1) : undefined;
  const mediaNames = new Set(mediaPaths.map(basename));

  const seen = new Set<string>();
  const posts: Post[] = [];
  const pushAll = (list: any[] | undefined, community: boolean) => {
    if (!list) return;
    const step = Math.max(1, Math.floor(list.length / 20));
    list.forEach((r, i) => {
      let p: Post | null = null;
      try {
        p = normalizePost(r, accountId, mediaNames, community);
      } catch {
        onBadRecord?.('post');
      }
      if (p && !seen.has(p.id)) {
        seen.add(p.id);
        posts.push(p);
      }
      if (onProgress && i % step === 0) onProgress(i / list.length);
    });
  };
  pushAll(raw.tweets, false);
  pushAll(raw.communityTweets, true);
  posts.sort((a, b) => a.ts - b.ts);

  const likes: Like[] = [];
  for (const l of raw.likes ?? []) {
    try {
      const x = l?.like ?? l ?? {};
      let text = decodeEntities(String(x.fullText ?? ''));
      if (LIKE_BOILERPLATE.test(text)) text = '';
      likes.push({ ts: snowflakeTs(x.tweetId), text });
    } catch {
      onBadRecord?.('like');
    }
  }

  const iso = (s: unknown) => {
    const t = Date.parse(String(s ?? ''));
    return Number.isNaN(t) ? null : t;
  };

  const grok = (raw.grok ?? [])
    .map((g: any) => g?.grokChatItem ?? g)
    .filter((g: any) => (g?.sender?.name ?? g?.sender) === 'User')
    .map((g: any) => iso(g.createdAt))
    .filter((x: number | null): x is number => x != null);

  const savedSearches = (raw.savedSearches ?? [])
    .map((x: any) => x?.savedSearch ?? x)
    .filter((x: any) => typeof x?.query === 'string' && x.query.trim())
    .map((x: any) => ({ query: String(x.query).trim(), ts: snowflakeTs(String(x.savedSearchId ?? '')) }))
    .sort((a: { ts: number | null }, b: { ts: number | null }) => (b.ts ?? 0) - (a.ts ?? 0));

  const spaces = (raw.spaces ?? [])
    .map((x: any) => x?.spaces ?? x)
    .map((x: any) => {
      const ts = iso(x?.createdAt);
      const end = iso(x?.endedAt);
      const hosted = String(x?.creatorUserId ?? '') === accountId || (Array.isArray(x?.hostUserIds) ? x.hostUserIds : []).map(String).includes(accountId);
      return { ts, hosted, durationMs: ts != null && end != null && end > ts ? end - ts : null };
    })
    .filter((x: { ts: number | null }): x is { ts: number; hosted: boolean; durationMs: number | null } => x.ts != null);

  const broadcasts = (raw.broadcasts ?? [])
    .map((x: any) => {
      const b = x?.broadcast ?? x?.periscopeBroadcastMetadata ?? x?.periscopeBroadcast ?? x ?? {};
      for (const k of ['createdAt', 'created_at', 'startedAt', 'startTime', 'start', 'beganAt', 'timestamp']) {
        const t = iso(b?.[k]);
        if (t != null) return t;
      }
      return null;
    })
    .filter((x: number | null): x is number => x != null);

  const notes = (raw.notes ?? [])
    .map((n: any) => iso((n?.communityNote ?? n)?.createdAt))
    .filter((x: number | null): x is number => x != null);

  const HELP: Record<string, number> = { Helpful: 1, SomewhatHelpful: 0.5, NotHelpful: 0 };
  const noteRatings = (raw.noteRatings ?? [])
    .map((r: any) => r?.communityNoteRating ?? r)
    .map((r: any) => ({ ts: iso(r?.createdAt), helpful: HELP[r?.helpfulnessLevel] ?? 0 }))
    .filter((r: any): r is { ts: number; helpful: number } => r.ts != null);

  const handleChanges = (raw.handleChanges ?? [])
    .map((c: any) => c?.screenNameChange?.screenNameChange ?? c?.screenNameChange ?? {})
    .map((c: any) => ({ ts: iso(c.changedAt), from: String(c.changedFrom ?? ''), to: String(c.changedTo ?? '') }))
    .filter((c: any): c is { ts: number; from: string; to: string } => c.ts != null)
    .sort((a: any, b: any) => a.ts - b.ts);

  const ids = (list: any[] | undefined, key: string) =>
    new Set((list ?? []).map((x) => String(x?.[key]?.accountId ?? '')).filter(Boolean));
  const followers = ids(raw.follower, 'follower');
  const following = ids(raw.following, 'following');
  let mutuals = 0;
  for (const f of following) if (followers.has(f)) mutuals++;

  const profile = raw.profile?.[0]?.profile ?? {};
  const avatarUrl: string = profile.avatarMediaUrl ?? '';
  const avatarName = accountId && avatarUrl ? `${accountId}-${basename(avatarUrl)}` : '';
  const avatarPath = (raw.profileMediaPaths ?? []).find((p) => basename(p) === avatarName);

  const selfHandles = new Set<string>([handle.toLowerCase(), String(account.username ?? '').toLowerCase()]);
  for (const c of handleChanges) {
    selfHandles.add(c.from.toLowerCase());
    selfHandles.add(c.to.toLowerCase());
  }
  selfHandles.delete('');

  let own = 0;
  let heb = 0;
  for (const p of posts) {
    if (p.kind === 'repost') continue;
    own++;
    if (p.lang === 'iw' || p.lang === 'he') heb++;
  }
  const heShare = own ? heb / own : 0;

  const generatedAt = iso(raw.manifest.generationDate) ?? (posts.length ? posts[posts.length - 1].ts : Date.now());

  return {
    meta: {
      accountId,
      handle,
      displayName,
      selfHandles: [...selfHandles],
      createdAt: iso(account.createdAt),
      generatedAt,
      bio: profile.description?.bio || undefined,
      avatarPath,
      mediaDir,
      partial: !!raw.manifest.isPartialArchive,
      heShare,
      has: {
        likes: !!raw.likes?.length,
        grok: !!raw.grok?.length,
        notes: !!(raw.notes?.length || raw.noteRatings?.length),
        network: !!(raw.follower?.length || raw.following?.length),
        blocks: !!(raw.block?.length || raw.mute?.length),
        searches: savedSearches.length > 0,
      },
    },
    posts,
    likes,
    grok,
    notes,
    noteRatings,
    handleChanges,
    savedSearches,
    spaces,
    broadcasts,
    network: {
      followers: followers.size,
      following: following.size,
      mutuals,
      blocks: raw.block?.length ?? 0,
      mutes: raw.mute?.length ?? 0,
    },
  };
}
