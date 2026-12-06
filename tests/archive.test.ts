import { describe, expect, it } from 'vitest';
import { parseYtd } from '../src/archive/parseYtd';
import { locate } from '../src/archive/locate';
import { loadRaw } from '../src/archive/load';
import { memorySource, ytd } from './helpers';

const MANIFEST = `window.__THAR_CONFIG = ${JSON.stringify({
  userInfo: { accountId: '42', userName: 'me', displayName: 'Me' },
  archiveInfo: { generationDate: '2026-12-04T10:00:00.000Z' },
  dataTypes: {
    tweets: { mediaDirectory: 'data/tweets_media', files: [{ fileName: 'data/tweets-part1.js' }, { fileName: 'data/tweets.js' }] },
    like: { files: [{ fileName: 'data/like.js' }] },
  },
})}`;

describe('parseYtd', () => {
  it('strips the window.YTD prefix', () => {
    expect(parseYtd(ytd('tweets', [{ a: 1 }]))).toEqual([{ a: 1 }]);
  });
  it('handles a trailing semicolon and the manifest form', () => {
    expect(parseYtd('window.YTD.like.part0 = [1, 2];\n')).toEqual([1, 2]);
    expect(parseYtd<{ dataTypes: unknown }>(MANIFEST).dataTypes).toBeTruthy();
  });
  it('keeps "=" characters inside the JSON intact', () => {
    expect(parseYtd('window.YTD.x.part0 = [{"t":"a = b"}]')).toEqual([{ t: 'a = b' }]);
  });
});

describe('locate', () => {
  const archive = {
    'data/manifest.js': MANIFEST,
    'data/tweets.js': ytd('tweets', [1]),
    'data/tweets-part1.js': ytd('tweets', [2]),
    'data/like.js': ytd('like', [3]),
    'data/direct-messages.js': ytd('direct_messages', ['secret']),
    'data/tweets_media/1-a.jpg': '',
    'Your archive.html': '',
  };

  it('resolves multi-part files from the manifest, in order', async () => {
    const l = await locate(memorySource(archive));
    expect(l.files.tweets).toEqual(['data/tweets.js', 'data/tweets-part1.js']);
    expect(l.files.likes).toEqual(['data/like.js']);
    expect(l.mediaPaths).toEqual(['data/tweets_media/1-a.jpg']);
  });

  it('never lists files outside the whitelist (no DMs)', async () => {
    const l = await locate(memorySource(archive));
    expect(Object.values(l.files).flat()).not.toContain('data/direct-messages.js');
  });

  it('works when the parent folder was picked', async () => {
    const nested = Object.fromEntries(Object.entries(archive).map(([k, v]) => [`twitter-2026/${k}`, v]));
    const l = await locate(memorySource(nested));
    expect(l.files.tweets).toEqual(['twitter-2026/data/tweets.js', 'twitter-2026/data/tweets-part1.js']);
  });

  it('works when data/ itself was picked', async () => {
    const flat = Object.fromEntries(Object.entries(archive).map(([k, v]) => [k.replace(/^data\//, ''), v]));
    const l = await locate(memorySource(flat));
    expect(l.files.tweets).toEqual(['tweets.js', 'tweets-part1.js']);
  });

  it('falls back to file names when there is no manifest (old archives)', async () => {
    const l = await locate(memorySource({ 'data/tweet.js': ytd('tweet', []), 'data/like.js': ytd('like', []) }));
    expect(l.files.tweets).toEqual(['data/tweet.js']);
    expect(l.files.likes).toEqual(['data/like.js']);
  });

  it('throws NO_TWEETS for a folder that is not an archive', async () => {
    await expect(locate(memorySource({ 'notes.txt': 'hi' }))).rejects.toThrow('NO_TWEETS');
  });
});

describe('loadRaw', () => {
  it('concatenates parts and skips broken optional files', async () => {
    const files = {
      'data/manifest.js': MANIFEST,
      'data/tweets.js': ytd('tweets', [1]),
      'data/tweets-part1.js': ytd('tweets', [2]),
      'data/like.js': 'not json',
    };
    const src = memorySource(files);
    const raw = await loadRaw(await locate(src), async (p) => files[p as keyof typeof files]);
    expect(raw.tweets).toEqual([1, 2]);
    expect(raw.likes).toEqual([]);
  });

  it('handles very large files without spreading them onto the stack', async () => {
    const big = Array.from({ length: 300_000 }, (_, i) => i);
    const files = { 'data/manifest.js': MANIFEST, 'data/tweets.js': ytd('tweets', [1]), 'data/like.js': ytd('like', big) };
    const src = memorySource(files);
    const raw = await loadRaw(await locate(src), async (p) => files[p as keyof typeof files]);
    expect(raw.likes).toHaveLength(300_000);
  });
});

describe('zip source', () => {
  it('reads an archive zip, skipping DM folders', async () => {
    const { BlobReader, BlobWriter, ZipWriter, TextReader, configure } = await import('@zip.js/zip.js');
    configure({ useWebWorkers: false });
    const zw = new ZipWriter(new BlobWriter('application/zip'));
    await zw.add('twitter-2026/data/manifest.js', new TextReader(MANIFEST));
    await zw.add('twitter-2026/data/tweets.js', new TextReader(ytd('tweets', [1, 2, 3])));
    await zw.add('twitter-2026/data/direct_messages_media/x.jpg', new BlobReader(new Blob(['x'])));
    const zip = await zw.close();
    const { fromZip } = await import('../src/archive/sources');
    const src = await fromZip(new File([zip], 'archive.zip'));
    expect(src.paths()).not.toContain('twitter-2026/data/direct_messages_media/x.jpg');
    const layout = await locate(src);
    const raw = await loadRaw(layout, async (p) => (await src.blob(p)).text());
    expect(raw.tweets).toEqual([1, 2, 3]);
  });
});
