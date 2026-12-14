import { motion } from 'motion/react';
import { useContext, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { showEmoji } from '../../i18n';
import type { SlideCtx, SlideDef } from '../types';
import { bookFor } from '../../stats/books';
import { Count, GrowBar, Pop, Rise, Words } from '../../ui/Motion';
import {
  AudioLines,
  BookOpen,
  Clapperboard,
  Clock3,
  Code2,
  Crown,
  ExternalLink,
  Headphones,
  Heart,
  Image as ImageIcon,
  ImagePlay,
  Link2,
  Mic,
  Newspaper,
  Radio,
  ShoppingBag,
  TrendingUp,
  Trophy,
  Users,
  Video,
  type LucideIcon,
} from 'lucide-react';
import type { SiteCat } from '../../stats/sites';
import { Lightbox } from '../../ui/Lightbox';
import { PostCard, WhoContext, postUrl, useMediaUrl } from '../../ui/Post';
import { Sticker } from '../../ui/Shapes';
import { Icon } from '../../ui/Icon';
import { Chip, OverlayContext, Scroll, Slide, Small, fit, leadWith } from './kit';

function QuizPeople({ s, t, pal, answered, answer, isCard, cardVariant }: SlideCtx) {
  const [picked, setPicked] = useState<string | null>(null);
  const opts = s.quiz.people ?? [];
  const top = s.people[0]?.handle;
  const reveal = isCard ? cardVariant !== 'question' : answered;
  return (
    <Slide>
      <Rise className="kicker text-[3.6cqw]" style={{ color: pal.accent }}>
        {t.quizPeople.kicker}
      </Rise>
      <div className="display mt-[1.4cqh] text-[10cqw]">
        <Words text={isCard ? t.quizPeople.shareQ : t.quizPeople.q} />
      </div>
      <div className="mt-auto space-y-[2.2cqw]">
        {opts.map((h, i) => {
          const isTop = h === top;
          const isPicked = h === picked;
          const bg = reveal ? (isTop ? pal.accent : isPicked ? pal.accent2 : pal.soft) : pal.soft;
          const color = reveal && (isTop || isPicked) ? pal.bg : pal.ink;
          return (
            <motion.button
              key={h}
              data-interactive
              onClick={() => {
                if (reveal) return;
                setPicked(h);
                answer();
              }}
              className="flex w-full items-center justify-between rounded-[4cqw] border-0 px-[5cqw] py-[3.6cqw] text-start"
              style={{ background: bg, color }}
              initial={isCard ? false : { opacity: 0, x: i % 2 ? 30 : -30 }}
              animate={reveal && isPicked && !isTop ? { opacity: 1, x: [0, -10, 10, -6, 6, 0] } : { opacity: 1, x: 0, scale: reveal && isTop ? 1.04 : 1 }}
              transition={{ delay: reveal ? 0 : 0.4 + i * 0.12, type: 'spring', stiffness: 200, damping: 18 }}
            >
              <span className="truncate text-[6cqw] font-black" dir="ltr">
                @{h}
              </span>
              {reveal && isTop && <Icon as={Crown} className="text-[6cqw]" strokeWidth={2.2} />}
            </motion.button>
          );
        })}
        <div className="min-h-[10cqh] pt-[2cqh]">
          {reveal && picked && (
            <Rise className="display text-[7cqw]" style={{ color: picked === top ? pal.accent : pal.accent2 }}>
              {picked === top ? t.quizPeople.right : t.quizPeople.wrong(top ?? '')}
            </Rise>
          )}
          {isCard && (
            <div className="display text-[7cqw]" style={{ color: pal.accent }}>
              {reveal ? t.quizPeople.answer(top ?? '') : t.common.guess}
            </div>
          )}
        </div>
      </div>
    </Slide>
  );
}

function People({ s, t, f, pal }: SlideCtx) {
  const top = s.people.slice(0, 5);
  const p1 = top[0];
  return (
    <Slide>
      <div className="display text-[13cqw]">
        <Words text={t.people.title} />
      </div>
      <Rise delay={0.2} className="mt-[0.6cqh] text-[3.6cqw] opacity-80">
        {t.people.sub}
      </Rise>
      <div className="mt-[3.4cqh] space-y-[2.2cqh]">
        {top.map((p, i) => (
          <Rise key={p.handle} delay={0.5 + (top.length - i) * 0.25} className="flex items-center gap-[4cqw]">
            <span className="display num w-[13cqw] shrink-0 text-center" style={{ color: i === 0 ? pal.accent : pal.ink, fontSize: i === 0 ? '16cqw' : '11cqw', opacity: i === 0 ? 1 : 0.75 }}>
              {i + 1}
            </span>
            <div className="min-w-0">
              {/* Long handles shrink to fit rather than lose their end. */}
              <div className="truncate font-black" style={{ fontSize: fit(`@${p.handle}`, i === 0 ? 7.4 : 5.6, 66, 0.7) }} dir="ltr">
                @{p.handle}
              </div>
              <div className="num truncate text-[3.2cqw] opacity-75">{t.people.row(p.replies, p.mentions, p.reposts, p.quotes)}</div>
            </div>
          </Rise>
        ))}
      </div>
      {p1 && (
        <Rise delay={2.2} className="mt-auto rounded-[4cqw] p-[4cqw] text-[4.4cqw] font-bold leading-snug" style={{ background: pal.accent, color: pal.bg }}>
          {t.people.top1(p1.handle, f.n(p1.score))}
        </Rise>
      )}
    </Slide>
  );
}

function WordOfYear({ s, t, f, pal }: SlideCtx) {
  const w = s.words.wordOfYear!;
  const n = s.words.top[0]?.n ?? 0;
  const rest = s.words.top.slice(1, 9);
  return (
    <Slide>
      <Rise className="kicker text-[4cqw] opacity-85">{t.words.kicker}</Rise>
      <div className="flex min-h-[30cqh] items-center justify-center">
        <Pop rotate={-3} delay={0.3}>
          <div dir="auto" className="font-bubbles leading-none" style={{ color: pal.accent, fontSize: fit(w, 30, 86, 0.66) }}>
            {w}
          </div>
        </Pop>
      </div>
      <Rise delay={0.8} className="text-center text-[5cqw] font-bold">
        {t.words.used(f.n(n))}
      </Rise>
      <Rise delay={1.2} className="mt-[4cqh] text-[3.6cqw] font-bold opacity-80">
        {t.words.topTitle}
      </Rise>
      <div className="mt-[1.2cqh] flex flex-wrap gap-[2cqw]">
        {rest.map((x, i) => (
          <Pop key={x.key} delay={1.3 + i * 0.08} rotate={i % 2 ? 2 : -2}>
            <Chip bg={i < 3 ? pal.accent2 : pal.soft} color={i < 3 ? pal.bg : pal.ink}>
              <bdi>{x.key}</bdi>
              <span className="num ms-[1.6cqw] opacity-70">{f.n(x.n)}</span>
            </Chip>
          </Pop>
        ))}
      </div>
      <div className="mt-auto">
        <Rise delay={2} className="text-[3.6cqw] font-bold opacity-80">
          {t.words.emojiTitle}
        </Rise>
        {s.emoji.length ? (
          <div className="mt-[1cqh] flex gap-[3cqw] text-[11cqw] leading-none">
            {s.emoji.slice(0, 5).map((e, i) => (
              <Pop key={e.key} delay={2.2 + i * 0.12} rotate={i % 2 ? 8 : -8}>
                <span title={String(e.n)}>{showEmoji(e.key)}</span>
              </Pop>
            ))}
          </div>
        ) : (
          <Rise delay={2.2} className="mt-[1cqh] text-[4.6cqw] font-semibold">
            {t.words.noEmoji}
          </Rise>
        )}
      </div>
    </Slide>
  );
}

function Twelve({ s, t, f, pal }: SlideCtx) {
  const months = s.words.monthly.map((w, m) => ({ w, m })).filter((x) => x.w);
  return (
    <Slide>
      <div className="display text-[11cqw]">
        <Words text={t.twelve.title} />
      </div>
      <Rise delay={0.2} className="mt-[0.6cqh] text-[3.8cqw] opacity-80">
        {t.twelve.sub}
      </Rise>
      <div className="mt-[3cqh] grid grid-cols-2 gap-x-[5cqw] gap-y-[1.6cqh]">
        {months.map(({ w, m }, i) => (
          <Rise key={m} delay={0.4 + i * 0.12} y={20} className="flex items-baseline gap-[2.4cqw] border-b pb-[0.8cqh]" style={{ borderColor: `${pal.ink}33` }}>
            <span className="kicker w-[9cqw] shrink-0 text-[2.8cqw] opacity-70">{f.month(m, 'short').replace('.', '')}</span>
            <bdi className="truncate text-[5.2cqw] font-black" style={{ color: i % 3 === 0 ? pal.accent : pal.ink }}>
              {w}
            </bdi>
          </Rise>
        ))}
      </div>
      {s.words.rising.length > 0 && (
        <div className="mt-auto">
          <Rise delay={2} className="text-[3.6cqw] font-bold opacity-85">
            {t.twelve.rising}
          </Rise>
          <div className="mt-[1.2cqh] flex flex-wrap gap-[2cqw]">
            {s.words.rising.slice(0, 5).map((r, i) => (
              <Pop key={r.key} delay={2.2 + i * 0.1} rotate={i % 2 ? 3 : -3}>
                <Chip bg={pal.accent2} color={pal.bg}>
                  <bdi>{r.key}</bdi> <Icon as={TrendingUp} className="opacity-75" />
                </Chip>
              </Pop>
            ))}
          </div>
        </div>
      )}
    </Slide>
  );
}

function Volume({ s, t, f, lang, pal, seed, cardPost }: SlideCtx) {
  const novels = s.words.total / 90000;
  const pages = Math.round(s.words.total / 300);
  const book = bookFor(s.words.total, s.words.share, `${seed}:volume`);
  return (
    <Slide>
      <Rise className="kicker text-[4.4cqw] opacity-85">{t.volume.kicker}</Rise>
      <div className="display num mt-[1cqh]" style={{ color: pal.accent, fontSize: fit(f.n(s.words.total), 32, 88, 0.64) }}>
        <Count to={s.words.total} format={(n) => f.n(n)} />
      </div>
      <Rise delay={0.4} className="display text-[11cqw]">
        {t.volume.unit}
      </Rise>
      <Rise delay={1} className="mt-[2.4cqh] text-[5.4cqw] font-bold leading-snug">
        {book
          ? t.volume.compare(book.c.how, book.c.book.kind, book.c.book.title[lang], book.c.how === 'times' ? book.c.times : 0, book.c.how === 'times' ? f.n(book.c.times) : '')
          : novels >= 1
            ? t.volume.novels(f.n(novels, novels < 10 ? 1 : 0))
            : t.volume.pages(f.n(pages))}
      </Rise>
      {book && (
        <Rise delay={1.1} className="mt-[0.6cqh] text-[3.2cqw] font-medium opacity-70">
          {[t.volume.bookInfo(book.c.book.author[lang], f.n(book.c.book.words)), book.cross ? t.volume.compareNote(book.c.book.lang) : null].filter(Boolean).join(' · ')}
        </Rise>
      )}
      <Rise delay={1.3} className="mt-[1cqh] text-[4.2cqw] font-medium opacity-90">
        {t.volume.avg(f.n(s.words.avgChars))}
        {s.words.languages > 1 ? ` ${t.volume.langs(f.n(s.words.languages))}` : ''}
      </Rise>
      {s.words.longest.length > 0 && (
        <>
          <Rise delay={1.8} className="mb-[1.2cqh] mt-[3cqh] text-[3.6cqw] font-bold opacity-85">
            {t.volume.longest}
          </Rise>
          <Scroll hint={t.common.scrollMore}>
            <div className="space-y-[1.6cqh] pb-[2cqh]">
              {leadWith(s.words.longest, cardPost).map((p, i) => (
                <Rise key={p.id} delay={i === 0 ? 2 : 0}>
                  <PostCard post={p} pal={pal} size="sm" clamp={6} showPhoto={false} />
                </Rise>
              ))}
            </div>
          </Scroll>
        </>
      )}
    </Slide>
  );
}

function Photo({ path, i, pal, label, onOpen }: { path: string; i: number; pal: SlideCtx['pal']; label: string; onOpen?: () => void }) {
  const url = useMediaUrl(path);
  const img = url && <img src={url} alt="" className="h-full w-full object-cover" draggable={false} />;
  return (
    <Pop delay={0.3 + i * 0.09} rotate={((i * 37) % 9) - 4} className="aspect-square overflow-hidden rounded-[3cqw]" style={{ background: pal.soft, boxShadow: '0 2cqw 5cqw rgba(0,0,0,.25)' }}>
      {onOpen ? (
        <button data-interactive aria-label={label} onClick={onOpen} className="block h-full w-full cursor-zoom-in border-0 bg-transparent p-0">
          {img}
        </button>
      ) : (
        img
      )}
    </Pop>
  );
}

function mediaTypes(s: SlideCtx['s'], t: SlideCtx['t'], f: SlideCtx['f']): { icon: LucideIcon; text: string }[] {
  const m = s.media;
  const T = t.media.types;
  const rows: [number, LucideIcon, (n: number, num: string) => string][] = [
    [m.photo, ImageIcon, T.photo],
    [m.video, Video, T.video],
    [m.videoMinutes, Clock3, T.minutes],
    [m.gif, ImagePlay, T.gif],
    [m.spaces.hosted, Mic, T.hosted],
    [m.spaces.joined, AudioLines, T.joined],
    [m.broadcasts, Radio, T.live],
  ];
  return rows.filter(([n]) => n > 0).map(([n, icon, text]) => ({ icon, text: text(n, f.n(n)) }));
}

function Media({ s, t, f, pal, isCard }: SlideCtx) {
  const m = s.media;
  const pics = m.collage.slice(0, 9);
  const types = mediaTypes(s, t, f);
  const overlay = useContext(OverlayContext);
  const [open, setOpenAt] = useState<number | null>(null);
  const view = (i: number | null) => {
    setOpenAt(i);
    overlay.setOpen(i != null);
  };
  useEffect(() => () => overlay.setOpen(false), [overlay]);
  return (
    <Slide>
      <div className="display text-[11cqw]">
        <Words text={t.media.title} />
      </div>
      {pics.length ? (
        <>
          <div className="mt-[3cqh] grid grid-cols-3 gap-[2.6cqw]">
            {pics.map((p, i) => (
              <Photo key={p.post.id} path={p.photos[0]} i={i} pal={pal} label={t.media.viewer.open} onOpen={isCard ? undefined : () => view(i)} />
            ))}
          </div>
          {!isCard && (
            <Rise delay={1.4} className="mt-[1.6cqh] flex items-center gap-[1.4cqw] text-[3.2cqw] font-bold opacity-75">
              <Icon as={ImageIcon} /> {t.media.tapHint}
            </Rise>
          )}
        </>
      ) : (
        <div className="flex flex-1 items-center justify-center">
          <Pop rotate={-6}>
            <Sticker kind="flower" color={pal.accent} size="50cqw">
              <span className="display num text-[13cqw]" style={{ color: pal.bg }}>
                {f.n(m.photo + m.video + m.gif)}
              </span>
            </Sticker>
          </Pop>
        </div>
      )}
      <div className="mt-auto pt-[2cqh]">
        {types.length ? (
          <>
            <Rise delay={1.6} className="text-[3.6cqw] font-bold opacity-85">
              {t.media.typesTitle}
            </Rise>
            <div className="mt-[1.2cqh] flex flex-wrap gap-[2cqw]">
              {types.map((x, i) => (
                <Pop key={x.text} delay={1.7 + i * 0.08} rotate={i % 2 ? 2 : -2}>
                  <Chip bg={i === 0 ? pal.accent2 : pal.soft} color={i === 0 ? pal.bg : pal.ink}>
                    <Icon as={x.icon} />
                    <span className="num">{x.text}</span>
                  </Chip>
                </Pop>
              ))}
            </div>
          </>
        ) : (
          <Rise delay={1.6} className="text-[5.2cqw] font-bold">
            {t.media.none}
          </Rise>
        )}
        {!pics.length && m.photo > 0 && <Small className="mt-[1cqh]">{t.media.noLocal}</Small>}
      </div>
      {open != null && overlay.host && createPortal(<Lightbox items={m.collage} start={open} pal={pal} onClose={() => view(null)} />, overlay.host)}
    </Slide>
  );
}

function QuizPost({ s, t, f, pal, answered, answer, isCard, cardVariant }: SlideCtx) {
  const who = useContext(WhoContext);
  const [picked, setPicked] = useState<string | null>(null);
  const opts = s.quiz.posts ?? [];
  const topId = opts.slice().sort((a, b) => b.likes - a.likes)[0]?.id;
  const reveal = isCard ? cardVariant !== 'question' : answered;
  return (
    <Slide>
      <Rise className="kicker text-[3.6cqw]" style={{ color: pal.accent }}>
        {t.quizPost.kicker}
      </Rise>
      <div className="display mt-[1.2cqh] text-[9cqw]">
        <Words text={isCard ? t.quizPost.shareQ : t.quizPost.q} />
      </div>
      <div className="mt-[3cqh] space-y-[2.4cqw]">
        {opts.map((p, i) => {
          const isTop = p.id === topId;
          const isPicked = p.id === picked;
          return (
            <motion.div
              key={p.id}
              role="button"
              tabIndex={reveal ? -1 : 0}
              data-interactive
              onClick={() => {
                if (reveal) return;
                setPicked(p.id);
                answer();
              }}
              onKeyDown={(e) => {
                if (!reveal && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  setPicked(p.id);
                  answer();
                }
              }}
              className="block w-full cursor-pointer rounded-[4cqw] border-0 p-[3.6cqw] text-start"
              style={{
                background: reveal && isTop ? pal.accent : pal.soft,
                color: reveal && isTop ? pal.bg : pal.ink,
                outline: isPicked ? `0.6cqw solid ${pal.accent2}` : 'none',
              }}
              initial={isCard ? false : { opacity: 0, y: 30 }}
              animate={{ opacity: reveal && !isTop ? 0.65 : 1, y: 0, scale: reveal && isTop ? 1.03 : 1 }}
              transition={{ delay: reveal ? 0 : 0.4 + i * 0.15, type: 'spring', stiffness: 180, damping: 18 }}
            >
              <p dir="auto" className="post-text clamp-3 text-[4cqw] font-semibold leading-snug">
                {p.text}
              </p>
              {reveal && (
                <div className="num mt-[1.4cqw] flex items-center gap-[1.4cqw] text-[3.6cqw] font-black">
                  <Icon as={Heart} /> {f.n(p.likes)}
                  {isTop && <Icon as={Trophy} />}
                  {!isCard && (
                    <a
                      href={postUrl(who.handle, p.id)}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-interactive
                      onClick={(e) => e.stopPropagation()}
                      className="ms-auto flex items-center gap-[1cqw] text-[3cqw] font-bold no-underline opacity-85"
                      style={{ color: 'inherit' }}
                    >
                      <Icon as={ExternalLink} />
                      {t.common.openOnX}
                    </a>
                  )}
                </div>
              )}
            </motion.div>
          );
        })}
      </div>
      <div className="mt-auto min-h-[8cqh]">
        {reveal && picked && (
          <Rise className="display text-[7.4cqw]" style={{ color: picked === topId ? pal.accent : pal.accent2 }}>
            {picked === topId ? t.quizPost.right : t.quizPost.wrong}
          </Rise>
        )}
        {isCard && !reveal && (
          <div className="display text-[7.4cqw]" style={{ color: pal.accent }}>
            {t.common.guess}
          </div>
        )}
      </div>
    </Slide>
  );
}

function Reach({ s, t, f, pal, cardPost }: SlideCtx) {
  const top = s.reach.top[0];
  return (
    <Slide>
      <Rise className="kicker text-[4.4cqw] opacity-85">{t.reach.kicker}</Rise>
      <div className="display num mt-[1cqh]" style={{ color: pal.accent, fontSize: fit(f.n(s.reach.likes), 30, 88, 0.64) }}>
        <Count to={s.reach.likes} format={(n) => f.n(n)} />
      </div>
      <Rise delay={0.4} className="flex items-center gap-[1.6cqw] text-[6cqw] font-black">
        <Icon as={Heart} /> {t.reach.likes}
      </Rise>
      <Rise delay={0.8} className="mt-[1.4cqh] text-[5cqw] font-bold">
        <span className="num" style={{ color: pal.accent2 }}>
          {f.n(s.reach.reposts)}
        </span>{' '}
        {t.reach.reposts}
      </Rise>
      {s.reach.median > 0 && (
        <Rise delay={1.1} className="mt-[1cqh] text-[4cqw] opacity-85">
          {t.reach.median(f.n(s.reach.median))}
        </Rise>
      )}
      {top && (
        <>
          <Rise delay={1.5} className="mb-[1.2cqh] mt-[3cqh] text-[3.6cqw] font-bold opacity-85">
            {t.reach.top}
          </Rise>
          <Scroll hint={t.common.scrollMore}>
            <div className="space-y-[1.6cqh] pb-[2cqh]">
              {leadWith(s.reach.top, cardPost).map((p, i) => (
                <Rise key={p.id} delay={i === 0 ? 1.7 : 0}>
                  <PostCard post={p} pal={pal} size="sm" clamp={6} showPhoto={i === 0} />
                </Rise>
              ))}
            </div>
          </Scroll>
          <Small className="mt-[1.2cqh]">{t.reach.note}</Small>
        </>
      )}
    </Slide>
  );
}

function Likes({ s, t, f, pal }: SlideCtx) {
  const l = s.likesGiven!;
  const ratio = l.perPost;
  return (
    <Slide>
      <Rise className="kicker text-[4.4cqw] opacity-85">{t.likes.kicker}</Rise>
      <div className="display num mt-[1cqh]" style={{ color: pal.accent, fontSize: fit('≈' + f.n(l.count), 32, 88, 0.64) }}>
        ≈<Count to={l.count} format={(n) => f.n(n)} />
      </div>
      <Rise delay={0.4} className="display text-[11cqw]">
        {t.likes.unit}
      </Rise>
      {ratio != null && (
        <>
          <Rise delay={1} className="mt-[2.4cqh] text-[5.4cqw] font-bold leading-snug">
            {t.likes.ratio(f.n(ratio, ratio < 10 ? 1 : 0))}
          </Rise>
          <Rise delay={1.3} className="mt-[0.8cqh] text-[4.6cqw] font-medium">
            {ratio >= 4 ? t.likes.generous : ratio < 1 ? t.likes.selective : ''}
          </Rise>
        </>
      )}
      {l.topWords.length > 0 && (
        <div className="mt-[4cqh]">
          <Rise delay={1.7} className="text-[3.6cqw] font-bold opacity-85">
            {t.likes.words}
          </Rise>
          <div className="mt-[1.2cqh] flex flex-wrap gap-[2cqw]">
            {l.topWords.slice(0, 6).map((w, i) => (
              <Pop key={w.key} delay={1.9 + i * 0.08} rotate={i % 2 ? 3 : -3}>
                <Chip bg={i === 0 ? pal.accent2 : pal.soft} color={i === 0 ? pal.bg : pal.ink}>
                  <bdi>{w.key}</bdi>
                </Chip>
              </Pop>
            ))}
          </div>
        </div>
      )}
      <Small className="mt-auto">{t.likes.approx}</Small>
    </Slide>
  );
}

function Devices({ s, t, f, pal }: SlideCtx) {
  // Shares of every post: devices under 0.5% are left off the list, not out of the total.
  const total = s.totals.all || 1;
  const top = s.devices[0];
  const name = (k: string) => t.devices.names[k] ?? k;
  return (
    <Slide>
      <Rise className="kicker text-[4cqw] opacity-85">{t.devices.title}</Rise>
      <div className="display mt-[1cqh]" style={{ color: pal.accent, fontSize: fit(name(top.key), 20, 86, 0.6) }}>
        <Words text={name(top.key)} />
      </div>
      <Rise delay={0.5} className="text-[6cqw] font-bold">
        {t.devices.line(f.pct((top.n / total) * 100), name(top.key))}
      </Rise>
      <div className="mt-[3cqh] space-y-[1.8cqh]">
        {s.devices.map((d, i) => (
          <div key={d.key}>
            <div className="mb-[0.6cqh] flex justify-between text-[4cqw] font-bold">
              <span>{name(d.key)}</span>
              <span className="num">{f.pct((d.n / total) * 100)}</span>
            </div>
            <div className="h-[3cqw] w-full overflow-hidden rounded-full" style={{ background: pal.soft }}>
              <GrowBar ratio={d.n / total} color={i === 0 ? pal.accent : pal.ink} delay={0.6 + i * 0.15} className="h-full w-full rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </Slide>
  );
}

const CAT_ICON: Record<SiteCat, LucideIcon> = {
  video: Clapperboard,
  audio: Headphones,
  news: Newspaper,
  social: Users,
  reference: BookOpen,
  tech: Code2,
  shopping: ShoppingBag,
  other: Link2,
};

function prettyUrl(url: string): string {
  const bare = url.replace(/^https?:\/\//, '').replace(/^www\./, '');
  try {
    return decodeURI(bare);
  } catch {
    return bare;
  }
}

function Links({ s, t, f, pal, lang, isCard }: SlideCtx) {
  const L = s.links!;
  const name = (x: { en: string; he: string }) => (lang === 'he' ? x.he : x.en);
  const topCat = L.cats.find((c) => c.key !== 'other');
  const mostly = topCat && topCat.n / L.total >= 0.3 ? topCat.key : null;
  const max = L.top[0]?.n || 1;
  return (
    <Slide>
      <Rise className="kicker text-[4cqw] opacity-85">{t.links.kicker}</Rise>
      <div className="display num mt-[1cqh]" style={{ color: pal.accent, fontSize: fit(f.n(L.total), 26, 88, 0.64) }}>
        <Count to={L.total} format={(n) => f.n(n)} />
      </div>
      <Rise delay={0.4} className="display text-[9cqw]">
        {t.links.unit(L.total)}
      </Rise>
      <Rise delay={0.8} className="mt-[1.4cqh] text-[4.6cqw] font-bold leading-snug">
        {t.links.line(f.n(L.posts), f.n(L.sites))}
      </Rise>
      {mostly && (
        <Pop delay={1.1} rotate={-2} className="mt-[1.6cqh] self-start">
          <Chip bg={pal.accent2} color={pal.bg} className="text-[4.2cqw]">
            <Icon as={CAT_ICON[mostly]} />
            {t.links.mostly(t.links.cats[mostly])}
          </Chip>
        </Pop>
      )}
      <Rise delay={1.3} className="mt-[3cqh] text-[3.6cqw] font-bold opacity-85">
        {t.links.topSites}
      </Rise>
      <div className="mt-[1.2cqh] space-y-[1.4cqh]">
        {L.top.slice(0, 5).map((x, i) => (
          <div key={x.key}>
            <div className="mb-[0.5cqh] flex items-center justify-between gap-[2cqw] text-[3.8cqw] font-bold">
              <span className="flex min-w-0 items-center gap-[1.6cqw]">
                <Icon as={CAT_ICON[x.cat]} className="opacity-70" />
                <bdi className="truncate">{name(x)}</bdi>
              </span>
              <span className="num shrink-0">{f.n(x.n)}</span>
            </div>
            <div className="h-[2.4cqw] w-full overflow-hidden rounded-full" style={{ background: pal.soft }}>
              <GrowBar ratio={x.n / max} color={i === 0 ? pal.accent : pal.ink} delay={1.4 + i * 0.12} className="h-full w-full rounded-full" />
            </div>
          </div>
        ))}
      </div>
      {L.topUrl && !isCard && (
        <Rise delay={2.2} className="mt-auto pt-[2.4cqh]">
          <div className="text-[3.2cqw] font-bold opacity-80">{t.links.topUrl(t.common.times(L.topUrl.n, f.n(L.topUrl.n)))}</div>
          <a
            href={L.topUrl.url}
            target="_blank"
            rel="noopener noreferrer"
            data-interactive
            className="mt-[1cqh] flex items-center gap-[1.6cqw] rounded-[3cqw] px-[3cqw] py-[2cqw] text-[3.4cqw] font-bold no-underline transition-transform active:scale-[0.98]"
            style={{ background: pal.soft, color: pal.ink }}
          >
            <Icon as={Link2} />
            <bdi dir="ltr" className="min-w-0 flex-1 truncate">
              {prettyUrl(L.topUrl.url)}
            </bdi>
            <Icon as={ExternalLink} className="opacity-70" />
          </a>
        </Rise>
      )}
    </Slide>
  );
}

function Hashtags({ s, t, f, pal }: SlideCtx) {
  const tags = s.hashtags;
  const top = tags[0];
  const { uses, distinct } = s.hashtagTotals;
  const few = uses < 12;
  return (
    <Slide>
      <Rise className="kicker text-[4cqw] opacity-85">{t.hashtags.kicker}</Rise>
      <Rise delay={0.2} className="mt-[2.4cqh] text-[3.8cqw] font-bold opacity-80">
        {t.hashtags.top}
      </Rise>
      <div className="flex min-h-[22cqh] items-center justify-center">
        <Pop rotate={-3} delay={0.4}>
          <bdi className="font-bubbles block leading-none" style={{ color: pal.accent, fontSize: fit(`#${top.key}`, 20, 86, 0.62) }}>
            #{top.key}
          </bdi>
        </Pop>
      </div>
      <Rise delay={0.8} className="text-center text-[5cqw] font-bold">
        {t.common.times(top.n, f.n(top.n))}
      </Rise>
      <Rise delay={1.2} className="mt-[3cqh] text-[5cqw] font-bold leading-snug">
        {few ? (s.year === 'all' ? t.hashtags.fewAll(f.n(uses)) : t.hashtags.few(f.n(uses))) : t.hashtags.used(f.n(uses), f.n(distinct))}
      </Rise>
      {tags.length > 1 && (
        <>
          <Rise delay={1.6} className="mt-[3cqh] text-[3.6cqw] font-bold opacity-80">
            {t.hashtags.rest}
          </Rise>
          <div className="mt-[1.2cqh] flex flex-wrap gap-[2cqw]">
            {tags.slice(1).map((x, i) => (
              <Pop key={x.key} delay={1.7 + i * 0.08} rotate={i % 2 ? 2 : -2}>
                <Chip bg={i < 2 ? pal.accent2 : pal.soft} color={i < 2 ? pal.bg : pal.ink}>
                  <bdi>#{x.key}</bdi>
                  <span className="num ms-[1.2cqw] opacity-70">{f.n(x.n)}</span>
                </Chip>
              </Pop>
            ))}
          </div>
        </>
      )}
    </Slide>
  );
}

function Insights({ s, t, f, pal }: SlideCtx) {
  const lines = s.insights.map((ins) => {
    switch (ins.type) {
      case 'bestWindow':
        return { x: ins.ratio, text: t.insights.bestWindow(f.hour(ins.startHour), f.hour((ins.startHour + 3) % 24), f.mult(ins.ratio)) };
      case 'mediaBoost':
        return { x: ins.ratio, text: ins.ratio >= 1 ? t.insights.mediaUp(f.mult(ins.ratio)) : t.insights.mediaDown };
      case 'lengthSweetSpot':
        return { x: ins.ratio, text: t.insights.length[ins.bucket](f.mult(ins.ratio)) };
      case 'bestWeekday':
        return { x: ins.ratio, text: t.insights.bestWeekday(f.weekday(ins.weekday), f.mult(ins.ratio)) };
    }
  });
  return (
    <Slide>
      <div className="display text-[12cqw]">
        <Words text={t.insights.title} />
      </div>
      <Rise delay={0.2} className="mt-[0.6cqh] text-[3.8cqw] opacity-80">
        {t.insights.sub}
      </Rise>
      <div className="mt-[3.4cqh] space-y-[2.2cqh]">
        {lines.map((l, i) => (
          <Rise key={i} delay={0.6 + i * 0.4} className="flex items-center gap-[4cqw]">
            <Sticker kind={i % 2 ? 'blob' : 'circle'} color={i % 2 ? pal.accent2 : pal.accent} size="19cqw" className="shrink-0">
              <span dir="ltr" className="display num text-[5.4cqw]" style={{ color: pal.bg }}>
                ×{f.mult(l.x)}
              </span>
            </Sticker>
            <p className="text-[4.6cqw] font-bold leading-snug">{l.text}</p>
          </Rise>
        ))}
      </div>
      <Small className="mt-auto">{t.insights.tip}</Small>
    </Slide>
  );
}

export const SOCIAL_SLIDES: SlideDef[] = [
  { id: 'quiz-people', palette: 'electric', duration: 3500, interactive: true, quiz: true, enabled: (s) => !!s.quiz.people, render: (c) => <QuizPeople {...c} /> },
  { id: 'people', palette: 'plum', duration: 8500, card: true, enabled: (s) => s.people.length >= 3, render: (c) => <People {...c} /> },
  { id: 'word', palette: 'mint', duration: 8500, card: true, enabled: (s) => !!s.words.wordOfYear && (s.words.top[0]?.n ?? 0) >= 3, render: (c) => <WordOfYear {...c} /> },
  { id: 'twelve', palette: 'grape', duration: 9000, card: true, enabled: (s) => s.year !== 'all' && s.words.monthly.filter(Boolean).length >= 6, render: (c) => <Twelve {...c} /> },
  { id: 'hashtags', palette: 'lemon', duration: 7000, card: true, enabled: (s) => s.hashtagTotals.uses >= 3 && s.hashtags.length > 0, render: (c) => <Hashtags {...c} /> },
  {
    id: 'volume',
    palette: 'tangerine',
    duration: 8000,
    card: true,
    posts: (s) => s.words.longest,
    enabled: (s) => s.words.total >= 200,
    render: (c) => <Volume {...c} />,
  },
  {
    id: 'media',
    palette: 'lilac',
    duration: 8000,
    card: true,
    enabled: (s) => s.media.photo + s.media.video + s.media.gif + s.media.spaces.hosted + s.media.spaces.joined + s.media.broadcasts > 0,
    render: (c) => <Media {...c} />,
  },
  { id: 'quiz-post', palette: 'navy', duration: 4000, interactive: true, quiz: true, enabled: (s) => !!s.quiz.posts && s.quiz.posts.length >= 3, render: (c) => <QuizPost {...c} /> },
  { id: 'reach', palette: 'hot', duration: 8500, card: true, posts: (s) => s.reach.top, enabled: (s) => s.reach.likes > 0, render: (c) => <Reach {...c} /> },
  { id: 'likes', palette: 'butter', duration: 8000, card: true, enabled: (s) => !!s.likesGiven && s.likesGiven.count > 0, render: (c) => <Likes {...c} /> },
  { id: 'devices', palette: 'forest', duration: 7000, card: true, enabled: (s) => s.devices.length > 0 && s.totals.all >= 10, render: (c) => <Devices {...c} /> },
  { id: 'links', palette: 'plum', duration: 8000, card: true, enabled: (s) => !!s.links && s.links.posts >= 5, render: (c) => <Links {...c} /> },
  { id: 'insights', palette: 'electric', duration: 9000, card: true, enabled: (s) => s.insights.length > 0, render: (c) => <Insights {...c} /> },
];
