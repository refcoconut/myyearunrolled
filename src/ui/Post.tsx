import { createContext, useContext, useEffect, useState } from 'react';
import { CornerDownRight, ExternalLink, Heart, Repeat2 } from 'lucide-react';
import { Icon } from './Icon';
import { StaticContext } from './Motion';
import type { PostLite } from '../stats/types';
import { useI18n } from '../i18n';
import type { Palette } from './theme';

export const MediaContext = createContext<(path?: string) => Promise<string | null>>(async () => null);

export function useMediaUrl(path?: string): string | null {
  const resolve = useContext(MediaContext);
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    setUrl(null);
    if (path) resolve(path).then((u) => live && setUrl(u));
    return () => {
      live = false;
    };
  }, [path, resolve]);
  return url;
}

export interface Who {
  handle: string;
  displayName: string;
  avatarPath?: string;
}
export const WhoContext = createContext<Who>({ handle: 'you', displayName: 'You' });

export function Avatar({ size, ring, className }: { size: string; ring?: string; className?: string }) {
  const who = useContext(WhoContext);
  const url = useMediaUrl(who.avatarPath);
  const initial = [...(who.displayName || who.handle)][0]?.toUpperCase() ?? '?';
  return (
    <div
      className={`grid shrink-0 place-items-center overflow-hidden rounded-full font-black ${className ?? ''}`}
      style={{ width: size, height: size, boxShadow: ring ? `0 0 0 calc(${size} * 0.06) ${ring}` : undefined, background: 'rgba(255,255,255,0.15)', fontSize: `calc(${size} * 0.45)` }}
    >
      {url ? <img src={url} alt="" className="h-full w-full object-cover" draggable={false} /> : <span>{initial}</span>}
    </div>
  );
}

export function postUrl(handle: string, id: string) {
  return `https://x.com/${handle}/status/${id}`;
}

export function PostCard({
  post,
  pal,
  size = 'md',
  showStats = true,
  showPhoto = true,
  className,
  clamp = 6,
}: {
  post: PostLite;
  pal: Palette;
  size?: 'sm' | 'md';
  showStats?: boolean;
  showPhoto?: boolean;
  className?: string;
  clamp?: 3 | 4 | 6;
}) {
  const who = useContext(WhoContext);
  const isStatic = useContext(StaticContext);
  const { f, t } = useI18n();
  const photo = useMediaUrl(showPhoto ? post.photo : undefined);
  const fs = size === 'sm' ? 'text-[3.4cqw]' : 'text-[4cqw]';
  return (
    <div className={`rounded-[4cqw] p-[3.6cqw] ${className ?? ''}`} style={{ background: pal.soft, border: `0.3cqw solid ${pal.ink}22` }}>
      <div className="mb-[1.6cqw] flex items-center gap-[2cqw]">
        <Avatar size={size === 'sm' ? '6.5cqw' : '8cqw'} />
        <div className="min-w-0 flex-1 leading-tight">
          <div className="truncate text-[3.3cqw] font-bold">{who.displayName}</div>
          <div className="truncate text-[2.8cqw] opacity-70">
            <bdi dir="ltr">@{who.handle}</bdi> · {f.date(post.ts, true)}
          </div>
        </div>
        {!isStatic && (
          <a
            href={postUrl(who.handle, post.id)}
            target="_blank"
            rel="noopener noreferrer"
            data-interactive
            className="flex shrink-0 items-center gap-[1cqw] rounded-full px-[2.4cqw] py-[1.2cqw] text-[2.8cqw] font-bold no-underline transition-transform active:scale-95"
            style={{ background: `${pal.ink}1f`, color: pal.ink }}
            title={t.common.openOnX}
          >
            <Icon as={ExternalLink} />
            {t.common.openOnX}
          </a>
        )}
      </div>
      {post.replyTo && (
        <div className="mb-[0.8cqw] flex items-center gap-[1cqw] text-[2.8cqw] opacity-70" dir="ltr">
          <Icon as={CornerDownRight} /> @{post.replyTo}
        </div>
      )}
      <p dir="auto" className={`post-text clamp-${clamp} ${fs} font-medium leading-snug`}>
        {post.text || '…'}
      </p>
      {photo && <img src={photo} alt="" className="mt-[2cqw] max-h-[22cqh] w-full rounded-[2.4cqw] object-cover" draggable={false} />}
      {showStats && (
        <div className="num mt-[2cqw] flex gap-[4cqw] text-[3cqw] font-bold opacity-85">
          <span className="flex items-center gap-[1cqw]">
            <Icon as={Heart} /> {f.n(post.likes)}
          </span>
          <span className="flex items-center gap-[1cqw]">
            <Icon as={Repeat2} /> {f.n(post.reposts)}
          </span>
          <span className="sr-only">{t.common.likes(post.likes, f.n(post.likes))}</span>
        </div>
      )}
    </div>
  );
}
