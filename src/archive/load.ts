import type { ArchiveLayout, DataKey } from './locate';
import { parseYtd } from './parseYtd';
import type { RawArchive } from '../worker/normalize';

export async function loadRaw(
  layout: ArchiveLayout,
  readText: (path: string) => Promise<string>,
  onStep?: (key: DataKey, done: number, total: number) => void,
  onSkip?: (key: DataKey, err: unknown) => void,
): Promise<RawArchive> {
  const keys = (Object.keys(layout.files) as DataKey[]).filter((k) => layout.files[k].length);
  const out: Record<string, any[]> = {};
  let done = 0;
  for (const key of keys) {
    const merged: any[] = [];
    let read = 0;
    let firstError: unknown = null;
    for (const path of layout.files[key]) {
      try {
        const data = parseYtd<any>(await readText(path));
        if (Array.isArray(data)) for (const item of data) merged.push(item);
        read++;
      } catch (e) {
        firstError ??= e;
        if (onSkip) onSkip(key, e);
        else console.warn(`[unrolled] skipped ${path}:`, (e as Error).message);
      }
    }
    // A broken part of the posts is skipped like any other file, and the result says so. Only when
    // no part of the posts can be read is there nothing to show.
    if (key === 'tweets' && !read) throw firstError;
    out[key] = merged;
    onStep?.(key, ++done, keys.length);
  }
  return {
    manifest: layout.manifest,
    tweets: out.tweets ?? [],
    likes: out.likes,
    account: out.account,
    profile: out.profile,
    follower: out.follower,
    following: out.following,
    block: out.block,
    mute: out.mute,
    grok: out.grok,
    notes: out.notes,
    noteRatings: out.noteRatings,
    communityTweets: out.communityTweets,
    handleChanges: out.handleChanges,
    savedSearches: out.savedSearches,
    spaces: out.spaces,
    broadcasts: out.broadcasts,
    mediaPaths: layout.mediaPaths,
    profileMediaPaths: layout.profileMediaPaths,
  };
}
