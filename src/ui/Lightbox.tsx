import { useContext, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Heart, Repeat2, X } from 'lucide-react';
import { useI18n } from '../i18n';
import type { CollageItem } from '../stats/types';
import type { Palette } from './theme';
import { Icon } from './Icon';
import { WhoContext, postUrl, useMediaUrl } from './Post';

export function Lightbox({ items, start, pal, onClose }: { items: CollageItem[]; start: number; pal: Palette; onClose: () => void }) {
  const { t, f, lang } = useI18n();
  const who = useContext(WhoContext);
  const [at, setAt] = useState({ item: start, photo: 0 });
  const item = items[at.item];
  const url = useMediaUrl(item?.photos[at.photo]);
  const rtl = lang === 'he';
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => closeRef.current?.focus({ preventScroll: true }), []);

  const step = (dir: 1 | -1) =>
    setAt(({ item: i, photo: p }) => {
      const n = items[i].photos.length;
      if (p + dir >= 0 && p + dir < n) return { item: i, photo: p + dir };
      const j = (i + dir + items.length) % items.length;
      return { item: j, photo: dir > 0 ? 0 : items[j].photos.length - 1 };
    });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const fwd = rtl ? 'ArrowLeft' : 'ArrowRight';
      const back = rtl ? 'ArrowRight' : 'ArrowLeft';
      if (e.key === 'Escape') onClose();
      else if (e.key === fwd) step(1);
      else if (e.key === back) step(-1);
      else return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [rtl, onClose, items]);

  if (!item) return null;
  const total = items.reduce((s, x) => s + x.photos.length, 0);
  const index = items.slice(0, at.item).reduce((s, x) => s + x.photos.length, 0) + at.photo + 1;
  const arrow = 'grid h-[10cqw] w-[10cqw] place-items-center rounded-full border-0 text-[5cqw] backdrop-blur-md transition-transform active:scale-90';
  const PrevIcon = rtl ? ChevronRight : ChevronLeft;
  const NextIcon = rtl ? ChevronLeft : ChevronRight;

  return (
    <div
      data-interactive
      role="dialog"
      aria-modal="true"
      aria-label={t.media.viewer.label}
      className="absolute inset-0 z-[30] flex flex-col"
      style={{ background: 'rgba(8,8,12,0.97)', color: '#fff' }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="flex items-center justify-between px-[4cqw] pt-[4cqw]">
        <span className="num text-[3.4cqw] font-bold opacity-80">{t.media.viewer.count(f.n(index), f.n(total))}</span>
        <button className={arrow} style={{ background: 'rgba(255,255,255,0.14)', color: '#fff' }} onClick={onClose} aria-label={t.common.close} ref={closeRef}>
          <Icon as={X} />
        </button>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-[3cqw] py-[2cqw]">
        {url ? <img src={url} alt="" className="max-h-full max-w-full rounded-[2cqw] object-contain" draggable={false} /> : <div className="h-[40cqw] w-[40cqw] animate-pulse rounded-[3cqw] bg-white/10" />}
        {total > 1 && (
          <>
            <button
              className={`${arrow} absolute start-[2cqw] top-1/2 -translate-y-1/2`}
              style={{ background: 'rgba(0,0,0,0.45)', color: '#fff' }}
              onClick={() => step(-1)}
              aria-label={t.media.viewer.prev}
            >
              <Icon as={PrevIcon} />
            </button>
            <button
              className={`${arrow} absolute end-[2cqw] top-1/2 -translate-y-1/2`}
              style={{ background: 'rgba(0,0,0,0.45)', color: '#fff' }}
              onClick={() => step(1)}
              aria-label={t.media.viewer.next}
            >
              <Icon as={NextIcon} />
            </button>
          </>
        )}
      </div>

      {item.photos.length > 1 && (
        <div className="flex justify-center gap-[1.4cqw] pb-[1.6cqw]">
          {item.photos.map((p, i) => (
            <span key={p} className="h-[1.6cqw] w-[1.6cqw] rounded-full" style={{ background: i === at.photo ? pal.accent : 'rgba(255,255,255,0.35)' }} />
          ))}
        </div>
      )}

      <div className="mx-[4cqw] mb-[4cqw] rounded-[4cqw] p-[3.6cqw]" style={{ background: 'rgba(255,255,255,0.08)' }}>
        <div className="flex items-center gap-[2cqw] text-[2.9cqw] opacity-80">
          <bdi dir="ltr" className="font-bold">
            @{who.handle}
          </bdi>
          <span>· {f.date(item.post.ts, true)}</span>
        </div>
        {item.post.text && (
          <p dir="auto" className="scrollbar-none mt-[1.4cqw] max-h-[18cqh] overflow-y-auto whitespace-pre-line text-[3.8cqw] font-medium leading-snug" data-scroll>
            {item.post.text}
          </p>
        )}
        <div className="mt-[2cqw] flex items-center gap-[4cqw] text-[3cqw] font-bold">
          <span className="num flex items-center gap-[1cqw] opacity-85">
            <Icon as={Heart} /> {f.n(item.post.likes)}
          </span>
          <span className="num flex items-center gap-[1cqw] opacity-85">
            <Icon as={Repeat2} /> {f.n(item.post.reposts)}
          </span>
          <a
            href={postUrl(who.handle, item.post.id)}
            target="_blank"
            rel="noopener noreferrer"
            className="ms-auto flex items-center gap-[1cqw] rounded-full px-[2.6cqw] py-[1.3cqw] no-underline"
            style={{ background: pal.accent, color: pal.bg }}
          >
            <Icon as={ExternalLink} />
            {t.common.openOnX}
          </a>
        </div>
      </div>
    </div>
  );
}
