/// <reference lib="webworker" />
import type { ArchiveLayout } from '../archive/locate';
import { loadRaw } from '../archive/load';
import { normalize } from './normalize';
import { availableYears, computeYear, defaultYear, postsOnDay, postsWithWord } from '../stats/compute';
import type { Dataset, YearKey } from '../stats/types';
import type { SkipRange } from '../stats/skip';
import { makeSampleRaw } from '../demo/sample';

export type WorkerIn =
  | { type: 'load'; layout: ArchiveLayout; blobs: Record<string, Blob>; tz: string }
  | { type: 'demo'; tz: string; lang: 'en' | 'he'; now: number }
  | { type: 'compute'; id: number; year: YearKey; tz: string; skip?: SkipRange | null }
  | { type: 'day'; id: number; tz: string; key: string; skip?: SkipRange | null }
  | { type: 'word'; id: number; tz: string; year: YearKey; word: string; skip?: SkipRange | null };

export interface ReadyInfo {
  meta: Dataset['meta'];
  years: number[];
  defaultYear: number;
  counts: { posts: number; likes: number };
}

export type WorkerOut =
  | { type: 'progress'; stage: 'parsing' | 'normalizing'; done: number; total: number; label?: string; posts?: number }
  | { type: 'ready'; info: ReadyInfo }
  | { type: 'result'; id: number; data: unknown }
  | { type: 'error'; id?: number; message: string; name?: string; stack?: string }
  | { type: 'log'; level: 'warn'; message: string; attrs?: Record<string, string> };

let ds: Dataset | null = null;
const post = (m: WorkerOut) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(m);

function ready(tz: string) {
  if (!ds) return;
  post({
    type: 'ready',
    info: {
      meta: ds.meta,
      years: availableYears(ds, tz),
      defaultYear: defaultYear(ds, tz),
      counts: { posts: ds.posts.length, likes: ds.likes.length },
    },
  });
}

self.onmessage = async (e: MessageEvent<WorkerIn>) => {
  const msg = e.data;
  try {
    switch (msg.type) {
      case 'load': {
        const raw = await loadRaw(
          msg.layout,
          (p) => {
            const b = msg.blobs[p];
            if (!b) throw new Error(`Missing ${p}`);
            return b.text();
          },
          (key, done, total) => post({ type: 'progress', stage: 'parsing', done, total, label: key }),
          // A part of the archive that could not be read is skipped. Report which kind of file, never its content.
          (key, err) => post({ type: 'log', level: 'warn', message: 'archive file skipped', attrs: { file: key, error: err instanceof Error ? err.name : 'unknown' } }),
        );
        const tweetCount = raw.tweets.length + (raw.communityTweets?.length ?? 0);
        ds = normalize(raw, (p) => post({ type: 'progress', stage: 'normalizing', done: p, total: 1, posts: tweetCount }));
        ready(msg.tz);
        break;
      }
      case 'demo': {
        ds = normalize(makeSampleRaw(msg.now, msg.lang));
        ds.meta.isDemo = true;
        ready(msg.tz);
        break;
      }
      case 'compute': {
        if (!ds) throw new Error('No archive loaded');
        post({ type: 'result', id: msg.id, data: computeYear(ds, msg.year, msg.tz, { skip: msg.skip }) });
        break;
      }
      case 'day': {
        if (!ds) throw new Error('No archive loaded');
        post({ type: 'result', id: msg.id, data: postsOnDay(ds, msg.tz, msg.key, msg.skip) });
        break;
      }
      case 'word': {
        if (!ds) throw new Error('No archive loaded');
        post({ type: 'result', id: msg.id, data: postsWithWord(ds, msg.tz, msg.year, msg.word, 60, msg.skip) });
        break;
      }
    }
  } catch (err) {
    const e = err instanceof Error ? err : null;
    post({ type: 'error', id: 'id' in msg ? msg.id : undefined, message: e ? e.message : String(err), name: e?.name, stack: e?.stack });
  }
};
