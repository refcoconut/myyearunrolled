import type { ArchiveSource } from '../archive/sources';
import { locate } from '../archive/locate';
import type { PostLite, YearKey, YearStats } from '../stats/types';
import type { SkipRange } from '../stats/skip';
import type { ReadyInfo, WorkerIn, WorkerOut } from './archive.worker';

export type { ReadyInfo };

type DistOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

export interface LoadProgress {
  stage: 'locating' | 'reading' | 'parsing' | 'normalizing';
  ratio: number;
  posts?: number;
}

export class ArchiveClient {
  private worker: Worker;
  private nextId = 1;
  private pending = new Map<number, { resolve: (v: any) => void; reject: (e: Error) => void }>();
  private onReady: ((i: ReadyInfo) => void) | null = null;
  private onFail: ((e: Error) => void) | null = null;
  private onProgress: ((p: LoadProgress) => void) | null = null;
  source: ArchiveSource | null = null;

  constructor() {
    this.worker = new Worker(new URL('./archive.worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (e: MessageEvent<WorkerOut>) => this.handle(e.data);
    this.worker.onerror = (e) => this.onFail?.(new Error(e.message || 'Worker crashed'));
  }

  private handle(m: WorkerOut) {
    if (m.type === 'progress') {
      const ratio = m.stage === 'parsing' ? 0.3 + 0.5 * (m.done / m.total) : 0.8 + 0.2 * m.done;
      this.onProgress?.({ stage: m.stage, ratio, posts: m.posts });
    } else if (m.type === 'ready') {
      this.onReady?.(m.info);
    } else if (m.type === 'result') {
      this.pending.get(m.id)?.resolve(m.data);
      this.pending.delete(m.id);
    } else if (m.type === 'error') {
      if (m.id != null && this.pending.has(m.id)) {
        this.pending.get(m.id)!.reject(new Error(m.message));
        this.pending.delete(m.id);
      } else this.onFail?.(new Error(m.message));
    }
  }

  private waitReady(): Promise<ReadyInfo> {
    return new Promise((resolve, reject) => {
      this.onReady = resolve;
      this.onFail = reject;
    });
  }

  async load(source: ArchiveSource, tz: string, onProgress?: (p: LoadProgress) => void): Promise<ReadyInfo> {
    this.source = source;
    this.onProgress = onProgress ?? null;
    onProgress?.({ stage: 'locating', ratio: 0.02 });
    const layout = await locate(source);
    const paths = Object.values(layout.files).flat();
    const blobs: Record<string, Blob> = {};
    let i = 0;
    for (const p of paths) {
      blobs[p] = await source.blob(p);
      onProgress?.({ stage: 'reading', ratio: 0.05 + 0.25 * (++i / paths.length) });
    }
    const done = this.waitReady();
    this.post({ type: 'load', layout, blobs, tz });
    return done;
  }

  demo(tz: string, lang: 'en' | 'he'): Promise<ReadyInfo> {
    const done = this.waitReady();
    this.post({ type: 'demo', tz, lang });
    return done;
  }

  private request<T>(msg: DistOmit<Extract<WorkerIn, { id: number }>, 'id'>): Promise<T> {
    const id = this.nextId++;
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.post({ ...(msg as any), id });
    });
  }

  compute(year: YearKey, tz: string, skip?: SkipRange | null): Promise<YearStats> {
    return this.request({ type: 'compute', year, tz, skip });
  }
  day(tz: string, key: string, skip?: SkipRange | null): Promise<PostLite[]> {
    return this.request({ type: 'day', tz, key, skip });
  }
  word(tz: string, year: YearKey, word: string, skip?: SkipRange | null): Promise<PostLite[]> {
    return this.request({ type: 'word', tz, year, word, skip });
  }

  private post(m: WorkerIn) {
    this.worker.postMessage(m);
  }

  private urls = new Map<string, Promise<string | null>>();
  mediaUrl(path: string | undefined): Promise<string | null> {
    if (!path || !this.source) return Promise.resolve(null);
    let u = this.urls.get(path);
    if (!u) {
      u = this.source
        .blob(path)
        .then((b) => URL.createObjectURL(b))
        .catch(() => null);
      this.urls.set(path, u);
    }
    return u;
  }

  dispose() {
    this.worker.terminate();
    for (const u of this.urls.values()) u.then((x) => x && URL.revokeObjectURL(x));
  }
}
