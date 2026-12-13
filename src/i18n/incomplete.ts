import type { DatasetMeta } from '../stats/types';
import type { Copy } from './en';
import type { Lang } from './index';

type Part = keyof Copy['incomplete']['parts'];

// Each kind of archive file, by the name the story uses for what it feeds.
const PART: Record<string, Part> = {
  tweets: 'posts',
  communityTweets: 'posts',
  likes: 'likes',
  account: 'profile',
  profile: 'profile',
  handleChanges: 'profile',
  follower: 'network',
  following: 'network',
  block: 'blocks',
  mute: 'blocks',
  grok: 'grok',
  notes: 'notes',
  noteRatings: 'notes',
  savedSearches: 'searches',
  spaces: 'spaces',
  broadcasts: 'spaces',
};

/** What to tell the visitor when some of the archive is not there, or null when all of it is. */
export function incompleteNote(meta: DatasetMeta, t: Copy, lang: Lang): string | null {
  const parts = [...new Set((meta.incomplete ?? []).map((k) => PART[k]).filter(Boolean))].map((p) => t.incomplete.parts[p]);
  if (parts.length) return t.incomplete.missing(new Intl.ListFormat(lang === 'he' ? 'he' : 'en', { type: 'conjunction' }).format(parts));
  return meta.partial ? t.incomplete.partial : null;
}
