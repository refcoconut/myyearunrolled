import type { Entry } from '@zip.js/zip.js';

export interface ArchiveSource {
  kind: 'directory' | 'files' | 'zip' | 'entries' | 'http';
  label: string;
  paths(): string[];
  blob(path: string): Promise<Blob>;
  dirHandle?: FileSystemDirectoryHandle;
}

const SKIP_DIR = /^(direct_messages|direct-messages|grok_chat_media|moments|assets|node_modules|dist|\.)/i;

export function canPickDirectory(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

export async function pickDirectory(): Promise<ArchiveSource> {
  const handle: FileSystemDirectoryHandle = await (window as any).showDirectoryPicker({
    id: 'unrolled-archive',
    mode: 'read',
  });
  return fromDirectoryHandle(handle);
}

export async function fromDirectoryHandle(handle: FileSystemDirectoryHandle): Promise<ArchiveSource> {
  const files = new Map<string, FileSystemFileHandle>();
  async function walk(dir: FileSystemDirectoryHandle, prefix: string, depth: number) {
    for await (const [name, entry] of (dir as any).entries() as AsyncIterable<[string, FileSystemHandle]>) {
      const path = prefix ? `${prefix}/${name}` : name;
      if (entry.kind === 'directory') {
        if (depth < 4 && !SKIP_DIR.test(name)) await walk(entry as FileSystemDirectoryHandle, path, depth + 1);
      } else {
        files.set(path, entry as FileSystemFileHandle);
      }
    }
  }
  await walk(handle, '', 0);
  return {
    kind: 'directory',
    label: handle.name,
    dirHandle: handle,
    paths: () => [...files.keys()],
    blob: async (p) => {
      const h = files.get(p);
      if (!h) throw new Error(`Missing file: ${p}`);
      return h.getFile();
    },
  };
}

export function fromFileList(list: FileList | File[]): ArchiveSource {
  const files = new Map<string, File>();
  let label = 'archive';
  for (const f of Array.from(list)) {
    const rel = (f as any).webkitRelativePath || f.name;
    const parts = rel.split('/');
    if (parts.some((p: string) => SKIP_DIR.test(p))) continue;
    files.set(rel, f);
    label = parts[0] || label;
  }
  return {
    kind: 'files',
    label,
    paths: () => [...files.keys()],
    blob: async (p) => {
      const f = files.get(p);
      if (!f) throw new Error(`Missing file: ${p}`);
      return f;
    },
  };
}

export async function fromZip(file: File): Promise<ArchiveSource> {
  const { BlobReader, BlobWriter, ZipReader, configure } = await import('@zip.js/zip.js');
  configure({ useWebWorkers: true });
  const reader = new ZipReader(new BlobReader(file));
  const entries = await reader.getEntries();
  const map = new Map<string, Entry>();
  for (const e of entries) {
    if (e.directory) continue;
    const parts = e.filename.split('/');
    if (parts.some((p) => SKIP_DIR.test(p))) continue;
    map.set(e.filename, e);
  }
  return {
    kind: 'zip',
    label: file.name,
    paths: () => [...map.keys()],
    blob: async (p) => {
      const e = map.get(p);
      if (!e || e.directory) throw new Error(`Missing file: ${p}`);
      return (e as any).getData(new BlobWriter()) as Promise<Blob>;
    },
  };
}

export async function fromDrop(dt: DataTransfer): Promise<ArchiveSource> {
  const items = Array.from(dt.items).filter((i) => i.kind === 'file');
  if (!items.length) throw new Error('Nothing to open.');
  const item = items[0];

  if ('getAsFileSystemHandle' in item) {
    const h = await (item as any).getAsFileSystemHandle();
    if (h?.kind === 'directory') return fromDirectoryHandle(h);
    if (h?.kind === 'file') {
      const f: File = await h.getFile();
      return fromZip(f);
    }
  }
  const entry = (item as any).webkitGetAsEntry?.();
  if (entry?.isDirectory) return fromEntry(entry);
  const f = item.getAsFile();
  if (f) return fromZip(f);
  throw new Error('Could not read the dropped item.');
}

async function fromEntry(root: any): Promise<ArchiveSource> {
  const files = new Map<string, any>();
  const readAll = (dir: any) =>
    new Promise<any[]>((resolve, reject) => {
      const reader = dir.createReader();
      const out: any[] = [];
      const next = () =>
        reader.readEntries((batch: any[]) => {
          if (!batch.length) return resolve(out);
          out.push(...batch);
          next();
        }, reject);
      next();
    });
  async function walk(dir: any, prefix: string, depth: number) {
    for (const e of await readAll(dir)) {
      const path = prefix ? `${prefix}/${e.name}` : e.name;
      if (e.isDirectory) {
        if (depth < 4 && !SKIP_DIR.test(e.name)) await walk(e, path, depth + 1);
      } else files.set(path, e);
    }
  }
  await walk(root, '', 0);
  return {
    kind: 'entries',
    label: root.name,
    paths: () => [...files.keys()],
    blob: (p) =>
      new Promise((resolve, reject) => {
        const e = files.get(p);
        if (!e) return reject(new Error(`Missing file: ${p}`));
        e.file(resolve, reject);
      }),
  };
}

export async function fromDevServer(base = '/__dev-archive'): Promise<ArchiveSource | null> {
  try {
    const res = await fetch(`${base}/__list`);
    if (!res.ok) return null;
    const list: string[] = await res.json();
    return {
      kind: 'http',
      label: 'dev archive',
      paths: () => list,
      blob: async (p) => {
        const r = await fetch(`${base}/${p.split('/').map(encodeURIComponent).join('/')}`);
        if (!r.ok) throw new Error(`Missing file: ${p}`);
        return r.blob();
      },
    };
  } catch {
    return null;
  }
}
