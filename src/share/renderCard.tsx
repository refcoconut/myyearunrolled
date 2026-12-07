import { createRoot } from 'react-dom/client';
import { I18nContext, type I18n } from '../i18n';
import { MediaContext, WhoContext, type Who } from '../ui/Post';
import { StaticContext } from '../ui/Motion';
import { ShapeField } from '../ui/Shapes';
import { PALETTES } from '../ui/theme';
import type { SlideDef } from '../story/types';
import type { YearStats } from '../stats/types';
import { SITE_HOST } from '../site';

const W = 1080;
const H = 1920;

export interface CardEnv {
  i18n: I18n;
  media: (path?: string) => Promise<string | null>;
  who: Who;
  stats: YearStats;
  seed: string;
}

function CardFrame({ def, env }: { def: SlideDef; env: CardEnv }) {
  const pal = PALETTES[def.palette];
  const { t, f } = env.i18n;
  return (
    <div
      className="frame relative overflow-hidden"
      dir={t.dir}
      lang={env.i18n.lang}
      style={{ width: W, height: H, background: pal.bg, color: pal.ink, fontFamily: 'var(--font-sans)' }}
    >
      <ShapeField seed={def.id.length * 13 + 5} pal={pal} dim={def.id === 'summary'} />
      <div className="absolute inset-0 z-[2]">
        {def.render({
          s: env.stats,
          t,
          f,
          lang: env.i18n.lang,
          pal,
          answered: true,
          answer: () => {},
          seed: env.seed,
          isCard: true,
        })}
      </div>
      <div className="absolute inset-x-0 top-0 z-[3] flex items-center justify-between px-[6cqw] pt-[4.4cqw] text-[3cqw] font-black" style={{ color: pal.ink }}>
        {/* The site's address, so anyone who sees a shared card can find it. */}
        <span dir="ltr">
          <span className="kicker" style={{ textTransform: 'none' }}>
            {SITE_HOST}
          </span>
          <span className="opacity-80"> · {f.year(env.stats.year)}</span>
        </span>
        <span dir="ltr" className="opacity-80">
          @{env.who.handle}
        </span>
      </div>
    </div>
  );
}

let fontCss: Promise<string> | null = null;

async function settle(host: HTMLElement) {
  await document.fonts.ready;
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 60));
    const imgs = Array.from(host.querySelectorAll('img'));
    if (imgs.every((im) => im.complete)) break;
  }
  await Promise.all(Array.from(host.querySelectorAll('img')).map((im) => im.decode().catch(() => undefined)));
  await new Promise((r) => setTimeout(r, 180));
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
}

export async function renderCard(def: SlideDef, env: CardEnv): Promise<Blob> {
  const host = document.createElement('div');
  host.style.cssText = `position:fixed;left:-${W * 3}px;top:0;width:${W}px;height:${H}px;pointer-events:none;z-index:-1;`;
  document.body.appendChild(host);
  const root = createRoot(host);
  root.render(
    <StaticContext.Provider value={true}>
      <I18nContext.Provider value={env.i18n}>
        <MediaContext.Provider value={env.media}>
          <WhoContext.Provider value={env.who}>
            <CardFrame def={def} env={env} />
          </WhoContext.Provider>
        </MediaContext.Provider>
      </I18nContext.Provider>
    </StaticContext.Provider>,
  );
  try {
    await settle(host);
    const node = host.firstElementChild as HTMLElement;
    const { getFontEmbedCSS, toBlob } = await import('html-to-image');
    fontCss ??= getFontEmbedCSS(node).catch(() => '');
    const blob = await toBlob(node, { width: W, height: H, pixelRatio: 1, fontEmbedCSS: await fontCss, skipAutoScale: true });
    if (!blob) throw new Error('Could not render image');
    return blob;
  } finally {
    root.unmount();
    host.remove();
  }
}

export function cardName(def: SlideDef, stats: YearStats, i?: number): string {
  const n = i != null ? `${String(i + 1).padStart(2, '0')}-` : '';
  return `unrolled-${stats.year}-${n}${def.id}.png`;
}

export async function shareOrDownload(blob: Blob, filename: string, title: string) {
  const file = new File([blob], filename, { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] }) && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) {
    try {
      await nav.share({ files: [file], title });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  download(blob, filename);
}

export function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function saveAllCards(
  cards: { def: SlideDef; name: string }[],
  env: CardEnv,
  dirHandle: FileSystemDirectoryHandle | undefined,
  onStep: (done: number, total: number) => void,
): Promise<string> {
  let dir: FileSystemDirectoryHandle | null = null;
  const folderName = `Unrolled-${env.stats.year}`;
  if (dirHandle && 'requestPermission' in dirHandle) {
    try {
      const perm = await (dirHandle as any).requestPermission({ mode: 'readwrite' });
      if (perm === 'granted') dir = await dirHandle.getDirectoryHandle(folderName, { create: true });
    } catch {
      dir = null;
    }
  }
  const blobs: { name: string; blob: Blob }[] = [];
  for (let i = 0; i < cards.length; i++) {
    onStep(i, cards.length);
    const blob = await renderCard(cards[i].def, env);
    if (dir) {
      const fh = await dir.getFileHandle(cards[i].name, { create: true });
      const w = await (fh as any).createWritable();
      await w.write(blob);
      await w.close();
    } else blobs.push({ name: cards[i].name, blob });
  }
  onStep(cards.length, cards.length);
  if (dir) return `${dirHandle!.name}/${folderName}`;
  const { BlobReader, BlobWriter, ZipWriter } = await import('@zip.js/zip.js');
  const zip = new ZipWriter(new BlobWriter('application/zip'));
  for (const b of blobs) await zip.add(b.name, new BlobReader(b.blob), { level: 0 });
  const out = await zip.close();
  download(out, `unrolled-${env.stats.year}.zip`);
  return `unrolled-${env.stats.year}.zip`;
}
