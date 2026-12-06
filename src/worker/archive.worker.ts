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
  | { type: 'demo'; tz: string; lang: 'en' | 'he' }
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
  | { type: 'error'; id?: number; message: string };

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
        );
        const tweetCount = raw.tweets.length + (raw.communityTweets?.length ?? 0);
        ds = normalize(raw, (p) => post({ type: 'progress', stage: 'normalizing', done: p, total: 1, posts: tweetCount }));
        ready(msg.tz);
        break;
      }
      case 'demo': {
        ds = normalize(makeSampleRaw(Date.now(), msg.lang));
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
    post({ type: 'error', id: 'id' in msg ? msg.id : undefined, message: err instanceof Error ? err.message : String(err) });
  }
};
